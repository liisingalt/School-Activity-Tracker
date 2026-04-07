import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from "recharts";
import {
  getWeekStart, getWeekEnd, getWeekDays, formatDateForApi, formatMonthLabel, getMonthBounds, isLotteryEligible
} from "@/lib/weekUtils";
import { addMonths, subMonths, addWeeks, format } from "date-fns";
import { et } from "date-fns/locale";
import type { Team, Student, ActivityLog, LotteryWinner, ActivityType } from "@shared/schema";
import { Trophy, Users, Shuffle, Dices, ChevronLeft, ChevronRight, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import confetti from "canvas-confetti";

function joinWinners(names: string[]): string {
  if (names.length === 0) return "—";
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(", ") + " ja " + names[names.length - 1];
}

const TEAM_COLORS = [
  "hsl(130 45% 35%)",
  "hsl(145 50% 30%)",
  "hsl(115 40% 40%)",
  "hsl(160 35% 35%)",
  "hsl(100 45% 30%)",
  "hsl(175 40% 30%)",
];

function fireConfetti() {
  const count = 200;
  const defaults = { origin: { y: 0.7 } };

  function fire(particleRatio: number, opts: any) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
    });
  }

  fire(0.25, { spread: 26, startVelocity: 55 });
  fire(0.2, { spread: 60 });
  fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
  fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
  fire(0.1, { spread: 120, startVelocity: 45 });
}

export default function Auhinnad() {
  const [monthDate, setMonthDate] = useState(new Date());
  const { start: monthStart, end: monthEnd } = getMonthBounds(monthDate);
  const [lotteryWeekOffset, setLotteryWeekOffset] = useState(0);
  const baseLotteryWeek = getWeekStart(new Date());
  const weekStart = addWeeks(baseLotteryWeek, lotteryWeekOffset);
  const weekEnd = getWeekEnd(weekStart);
  const weekDayStrs = getWeekDays(weekStart).map(formatDateForApi);

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });
  const { data: monthLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "month", monthStart, monthEnd],
    queryFn: () => fetch(`/api/activity-logs?date_from=${monthStart}&date_to=${monthEnd}`).then(r => r.json()),
  });
  const { data: weekLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "lottery-week", formatDateForApi(weekStart), formatDateForApi(weekEnd)],
    queryFn: () => fetch(`/api/activity-logs?date_from=${formatDateForApi(weekStart)}&date_to=${formatDateForApi(weekEnd)}`).then(r => r.json()),
  });
  const { data: winners = [], refetch: refetchWinners } = useQuery<any[]>({
    queryKey: ["/api/lottery-winners"],
  });
  const { data: activityTypes = [] } = useQuery<ActivityType[]>({ queryKey: ["/api/activity-types"] });
  const { data: allLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "all"],
    queryFn: () => fetch("/api/activity-logs").then(r => r.json()),
  });
  const { data: leaderboard } = useQuery<{ teams: Array<{ id: string; weekNewActivities: string[]; allActivities: string[] }> }>({
    queryKey: ["/api/public/leaderboard"],
    queryFn: () => fetch("/api/public/leaderboard").then(r => r.json()),
  });

  const { toast } = useToast();

  const createWinnerMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/lottery-winners", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lottery-winners"] });
    },
  });

  const deleteWinnerMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/lottery-winners/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lottery-winners"] });
      toast({ title: "Võitja kustutatud" });
    },
  });

  // Compute stats
  const activeStudents = students.filter(s => s.is_active);

  const getTeamStats = (team: Team) => {
    const teamStudents = activeStudents.filter(s => s.team_id === team.id);
    const studentIds = teamStudents.map(s => s.id);
    const tLogs = monthLogs.filter(l => studentIds.includes(l.student_id));
    const tAllLogs = allLogs.filter(l => studentIds.includes(l.student_id));

    // Active days this month: count of unique days where >=1 student was active
    const activeDays = new Set(tLogs.map(l => l.date)).size;

    // Kaasatus: õpilased vähemalt 10 punktiga kuus (≈10 aktiivset päeva)
    const pointsByStudent: Record<string, number> = {};
    tLogs.forEach(l => { pointsByStudent[l.student_id] = (pointsByStudent[l.student_id] || 0) + l.points; });
    const studentsWithTen = Object.values(pointsByStudent).filter(p => p >= 10).length;
    const engagementPct = team.student_count > 0 ? (studentsWithTen / team.student_count) * 100 : 0;

    // Unique activities: based on activity_types.logged_at (when each type was added to the system)
    const teamTypes = activityTypes.filter((t: ActivityType) => t.team_id === team.id);
    const firstLoggedAtByName: Record<string, string> = {};
    teamTypes.forEach((t: ActivityType) => {
      const dateStr = t.logged_at ? String(t.logged_at).substring(0, 10) : "";
      if (!firstLoggedAtByName[t.activity_name] || dateStr < firstLoggedAtByName[t.activity_name]) {
        firstLoggedAtByName[t.activity_name] = dateStr;
      }
    });
    const uniqueActs = Object.entries(firstLoggedAtByName)
      .filter(([, d]) => d >= monthStart && d <= monthEnd)
      .map(([name]) => name);

    // Week new activities and all activities from leaderboard API
    const lbTeam = leaderboard?.teams.find(t => t.id === team.id);
    const weekNewActivities = new Set(lbTeam?.weekNewActivities || []);
    const allActivities = lbTeam?.allActivities || [];

    return { team, activeDays, engagementPct, uniqueActivities: uniqueActs, studentsWithTen, weekNewActivities, allActivities };
  };

  const teamStats = teams.map(getTeamStats);
  const maxConsistencyDays = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.activeDays)) : 0;
  const topConsistency = maxConsistencyDays > 0 ? teamStats.filter(t => t.activeDays === maxConsistencyDays) : [];
  const topConsistencyIds = new Set(topConsistency.map(t => t.team.id));

  const maxEngagementPct = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.engagementPct)) : 0;
  const topEngagement = maxEngagementPct > 0 ? teamStats.filter(t => t.engagementPct === maxEngagementPct) : [];
  const topEngagementIds = new Set(topEngagement.map(t => t.team.id));

  const maxDiversityCount = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.uniqueActivities.length)) : 0;
  const topDiversity = maxDiversityCount > 0 ? teamStats.filter(t => t.uniqueActivities.length === maxDiversityCount) : [];
  const topDiversityIds = new Set(topDiversity.map(t => t.team.id));

  // KM stats
  const getStudentKm = (logs: ActivityLog[]) => {
    const kmByStudent: Record<string, number> = {};
    logs.forEach(l => {
      if (l.kilometers && l.kilometers > 0) {
        kmByStudent[l.student_id] = (kmByStudent[l.student_id] || 0) + l.kilometers;
      }
    });
    return kmByStudent;
  };

  // Need week logs for km - use weekLogs (lottery week), but for km award we want current week
  // Use monthLogs for month km, weekLogs for week km
  const weekKmByStudent = getStudentKm(weekLogs);
  const monthKmByStudent = getStudentKm(monthLogs);

  const kmEntryList = (kmMap: Record<string, number>) =>
    Object.entries(kmMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, km]) => {
        const s = activeStudents.find(st => st.id === id);
        const t = teams.find(te => te.id === s?.team_id);
        return { name: s?.display_name || id, team: t?.name || "", km: Math.round(km * 10) / 10 };
      });

  const topKmWeek = kmEntryList(weekKmByStudent);
  const topKmMonth = kmEntryList(monthKmByStudent);
  const kmMonthWinner = topKmMonth[0] || null;

  // Lottery eligible students
  const eligibleStudents = activeStudents.filter(s => {
    const sLogs = weekLogs.filter(l => l.student_id === s.id && weekDayStrs.includes(l.date));
    return sLogs.length >= 3;
  });

  return (
    <>
      {/* Sticky month navigation bar */}
      <div className="sticky top-0 z-20 bg-background border-b border-border px-6 py-2 flex items-center gap-3">
        <div className="min-w-0">
          <span className="text-sm font-medium text-foreground">Auhindade arvestus</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setMonthDate(d => subMonths(d, 1))} data-testid="button-prev-month">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-medium min-w-32 text-center capitalize">
            {formatMonthLabel(monthDate)}
          </span>
          <Button size="icon" variant="outline" onClick={() => setMonthDate(d => addMonths(d, 1))} data-testid="button-next-month">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    <div className="p-6 max-w-5xl mx-auto space-y-6">

      {/* Award Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Järjepidevuse karikas */}
        <AwardSection
          title="Järjepidevuse karikas"
          icon={<Trophy className="w-5 h-5 text-amber-500" />}
          winner={topConsistency.length > 0 ? joinWinners(topConsistency.map(t => t.team.name)) : "—"}
          color="amber"
          chart={
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={teamStats} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="team.name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${v} päeva kuus`, "Aktiivsed päevad"]} />
                <Bar dataKey="activeDays" radius={[3, 3, 0, 0]}>
                  {teamStats.map((entry, index) => (
                    <Cell
                      key={entry.team.id}
                      fill={topConsistencyIds.has(entry.team.id) ? "hsl(var(--primary))" : TEAM_COLORS[index % TEAM_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          }
          data-testid="section-consistency"
        />

        {/* Kaasatuse karikas */}
        <AwardSection
          title="Kaasatuse karikas"
          icon={<Users className="w-5 h-5 text-blue-500" />}
          winner={topEngagement.length > 0 ? joinWinners(topEngagement.map(t => t.team.name)) : "—"}
          color="blue"
          chart={
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={teamStats} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="team.name" tick={{ fontSize: 10 }} />
                <YAxis unit="%" tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, "Kaasatus"]} />
                <Bar dataKey="engagementPct" radius={[3, 3, 0, 0]}>
                  {teamStats.map((entry, index) => (
                    <Cell
                      key={entry.team.id}
                      fill={topEngagementIds.has(entry.team.id) ? "hsl(145 50% 35%)" : TEAM_COLORS[index % TEAM_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          }
          data-testid="section-engagement"
        />

        {/* Mitmekesisuse karikas */}
        <AwardSection
          title="Mitmekesisuse karikas"
          icon={<Shuffle className="w-5 h-5 text-purple-500" />}
          winner={topDiversity.length > 0 ? joinWinners(topDiversity.map(t => t.team.name)) : "—"}
          color="purple"
          chart={
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={teamStats} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="team.name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${v}`, "Uued liikumisviisid sel kuul"]} />
                <Bar dataKey="uniqueActivities.length" radius={[3, 3, 0, 0]}>
                  {teamStats.map((entry, index) => (
                    <Cell
                      key={entry.team.id}
                      fill={topDiversityIds.has(entry.team.id) ? "hsl(270 50% 45%)" : TEAM_COLORS[index % TEAM_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          }
          data-testid="section-diversity"
        />
      </div>

      {/* Km auhind */}
      <Card data-testid="section-km-award">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-green-600" />
            <CardTitle className="text-sm font-semibold">Kilomeetrite karikas</CardTitle>
          </div>
          {kmMonthWinner && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-md border text-sm font-medium mt-2 bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800">
              <Star className="w-4 h-4 shrink-0" />
              <span data-testid="text-km-winner">{kmMonthWinner.name}</span>
              <span className="text-muted-foreground text-xs">· {kmMonthWinner.team} · {kmMonthWinner.km} km</span>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">Nädala TOP 3 km</p>
              {topKmWeek.length > 0 ? (
                <ol className="space-y-1.5">
                  {topKmWeek.map((e, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm" data-testid={`admin-km-week-${i}`}>
                      <span className={cn(
                        "w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0",
                        i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : "bg-muted text-muted-foreground"
                      )}>{i + 1}</span>
                      <span className="flex-1 min-w-0">
                        <span className="font-medium">{e.name}</span>
                        <span className="text-[10px] text-muted-foreground ml-1">· {e.team}</span>
                      </span>
                      <span className="text-xs font-bold text-green-700 dark:text-green-400 shrink-0">{e.km} km</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-muted-foreground">—</p>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">Kuu TOP 3 km</p>
              {topKmMonth.length > 0 ? (
                <ol className="space-y-1.5">
                  {topKmMonth.map((e, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm" data-testid={`admin-km-month-${i}`}>
                      <span className={cn(
                        "w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0",
                        i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : "bg-muted text-muted-foreground"
                      )}>{i + 1}</span>
                      <span className="flex-1 min-w-0">
                        <span className="font-medium">{e.name}</span>
                        <span className="text-[10px] text-muted-foreground ml-1">· {e.team}</span>
                      </span>
                      <span className="text-xs font-bold text-green-700 dark:text-green-400 shrink-0">{e.km} km</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-muted-foreground">—</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Types by Team */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Liikumisviisid tiimiti</CardTitle>
          <p className="text-xs text-muted-foreground">★ – sel nädalal esimest korda kasutatud</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {teamStats.map(ts => (
              ts.allActivities.length > 0 && (
                <div key={ts.team.id}>
                  <p className="text-xs font-medium text-muted-foreground mb-1">{ts.team.name}</p>
                  <div className="flex flex-wrap gap-1">
                    {ts.allActivities.map(act => {
                      const isNew = ts.weekNewActivities.has(act);
                      return (
                        <Badge
                          key={act}
                          variant={isNew ? "default" : "secondary"}
                          className={isNew ? "text-xs bg-green-600 hover:bg-green-700 text-white" : "text-xs"}
                          data-testid={`badge-activity-${ts.team.id}-${act}`}
                        >
                          {isNew ? `★ ${act}` : act}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )
            ))}
            {teamStats.every(t => t.allActivities.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Pole liikumisviise registreeritud
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Loosiauhind */}
      <LotterySection
        eligibleStudents={eligibleStudents}
        students={students}
        teams={teams}
        weekStart={weekStart}
        weekOffset={lotteryWeekOffset}
        onWeekChange={setLotteryWeekOffset}
        winners={winners}
        onWinner={(studentId) => createWinnerMutation.mutate({ student_id: studentId, week_start: formatDateForApi(weekStart) })}
        onDeleteWinner={(id) => deleteWinnerMutation.mutate(id)}
      />
    </div>
    </>
  );
}

function AwardSection({
  title, icon, winner, color, chart, "data-testid": testId
}: {
  title: string;
  icon: React.ReactNode;
  winner?: string;
  color: string;
  chart: React.ReactNode;
  "data-testid"?: string;
}) {
  const colorMap: Record<string, string> = {
    amber: "bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800",
    blue: "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800",
    purple: "bg-purple-50 border-purple-200 dark:bg-purple-900/20 dark:border-purple-800",
  };

  return (
    <Card data-testid={testId}>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        </div>
        {winner && (
          <div className={cn("flex items-center gap-2 px-3 py-2 rounded-md border text-sm font-medium mt-2", colorMap[color])}>
            <Star className="w-4 h-4 shrink-0" />
            {winner}
          </div>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        {chart}
      </CardContent>
    </Card>
  );
}

function LotterySection({
  eligibleStudents, students, teams, weekStart, weekOffset, onWeekChange, winners, onWinner, onDeleteWinner
}: {
  eligibleStudents: Student[];
  students: Student[];
  teams: Team[];
  weekStart: Date;
  weekOffset: number;
  onWeekChange: (offset: number) => void;
  winners: any[];
  onWinner: (studentId: string) => void;
  onDeleteWinner: (id: string) => void;
}) {
  const [spinning, setSpinning] = useState(false);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [winner, setWinner] = useState<Student | null>(null);
  const [isTestDraw, setIsTestDraw] = useState(false);
  const [testSaved, setTestSaved] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const runLottery = (testMode: boolean) => {
    if (eligibleStudents.length === 0) return;
    setWinner(null);
    setSpinning(true);
    setIsTestDraw(testMode);
    setTestSaved(false);

    let elapsed = 0;
    const duration = 3000;
    const fast = 80;
    const slow = 300;

    const spin = () => {
      const remaining = duration - elapsed;
      const delay = remaining < 800 ? slow : fast;
      const random = eligibleStudents[Math.floor(Math.random() * eligibleStudents.length)];
      setCurrentName(random.display_name);
      elapsed += delay;

      if (elapsed >= duration) {
        clearTimeout(intervalRef.current!);
        const finalWinner = eligibleStudents[Math.floor(Math.random() * eligibleStudents.length)];
        setCurrentName(finalWinner.display_name);
        setWinner(finalWinner);
        setSpinning(false);
        if (!testMode) {
          onWinner(finalWinner.id);
        }
        fireConfetti();
        return;
      }
      intervalRef.current = setTimeout(spin, delay);
    };

    intervalRef.current = setTimeout(spin, fast);
  };

  const saveTestWinner = () => {
    if (winner) {
      onWinner(winner.id);
      setTestSaved(true);
    }
  };

  const reset = () => {
    setWinner(null);
    setCurrentName(null);
    setSpinning(false);
    setIsTestDraw(false);
    setTestSaved(false);
    if (intervalRef.current) clearTimeout(intervalRef.current);
  };

  const getTeamName = (student: Student) =>
    teams.find(t => t.id === student.team_id)?.name || "—";

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dices className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Loosiauhind</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => onWeekChange(weekOffset - 1)} data-testid="button-lottery-prev-week">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-xs text-muted-foreground min-w-28 text-center">
              {format(weekStart, "d. MMM", { locale: et })} – {format(getWeekEnd(weekStart), "d. MMM", { locale: et })}
            </span>
            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => onWeekChange(weekOffset + 1)} data-testid="button-lottery-next-week">
              <ChevronRight className="w-4 h-4" />
            </Button>
            {weekOffset !== 0 && (
              <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => onWeekChange(0)}>Jooksev</Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary" className="text-sm">{eligibleStudents.length} loosikõlblikku</Badge>
          <span className="text-xs text-muted-foreground">≥3 punkti esmaspäevast pühapäevani</span>
        </div>

        {eligibleStudents.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {eligibleStudents.map(s => (
              <Badge key={s.id} variant="outline" className="text-xs" data-testid={`badge-eligible-${s.id}`}>
                {s.display_name} · {getTeamName(s)}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Keegi pole veel loosikõlblik (vajatakse ≥3 punkti)</p>
        )}

        <div className="flex flex-col items-center gap-4 py-6">
          <div className={cn(
            "w-64 h-20 flex items-center justify-center rounded-xl border-2 text-xl font-bold transition-all",
            spinning ? "border-primary bg-primary/5 text-primary animate-pulse" : "",
            winner && !isTestDraw ? "border-green-500 bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-400 dark:border-green-600" : "",
            winner && isTestDraw ? "border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-600" : "",
            !winner && !spinning ? "border-border text-muted-foreground" : ""
          )} data-testid="lottery-display">
            {winner
              ? `${winner.display_name}!`
              : spinning
              ? currentName || "..."
              : eligibleStudents.length > 0
              ? "Vajuta loos!"
              : "Pole loosijaid"}
          </div>

          {winner && isTestDraw && !testSaved && (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium" data-testid="text-test-draw-notice">
              Proovikate — ei salvestatud
            </p>
          )}
          {winner && isTestDraw && testSaved && (
            <p className="text-xs text-green-600 dark:text-green-400 font-medium" data-testid="text-test-saved-notice">
              Võitja salvestatud!
            </p>
          )}

          <div className="flex flex-wrap gap-3 justify-center">
            {!winner ? (
              <>
                <Button
                  size="lg"
                  onClick={() => runLottery(false)}
                  disabled={spinning || eligibleStudents.length === 0}
                  data-testid="button-start-lottery"
                  className="px-8"
                >
                  <Dices className="w-5 h-5 mr-2" />
                  Käivita loos!
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => runLottery(true)}
                  disabled={spinning || eligibleStudents.length === 0}
                  data-testid="button-test-lottery"
                >
                  Proovikate
                </Button>
              </>
            ) : (
              <div className="flex flex-wrap gap-3 justify-center">
                {isTestDraw && !testSaved && (
                  <Button size="lg" onClick={saveTestWinner} data-testid="button-save-test-winner">
                    Salvesta võitja
                  </Button>
                )}
                <Button size="lg" variant="outline" onClick={reset} data-testid="button-restart-lottery">
                  Uus katsetus
                </Button>
              </div>
            )}
          </div>
        </div>

        {winners.length > 0 && (
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-3">Varasemad võitjad</p>
            <div className="space-y-2">
              {winners.slice(0, 10).map((w: any, i: number) => {
                const student = students.find(s => s.id === w.student_id) || w.student;
                return (
                  <div key={w.id} className="flex items-center gap-3 text-sm" data-testid={`winner-${i}`}>
                    <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-medium">{student?.display_name || "—"}</span>
                    <span className="text-muted-foreground text-xs">{w.team?.name || (student ? getTeamName(student as any) : "—")}</span>
                    <span className="text-muted-foreground text-xs ml-auto">{w.week_start}</span>
                    {confirmDeleteId === w.id ? (
                      <div className="flex gap-1 ml-2">
                        <Button size="sm" variant="destructive" className="h-6 px-2 text-xs" onClick={() => { onDeleteWinner(w.id); setConfirmDeleteId(null); }} data-testid={`button-confirm-delete-winner-${i}`}>
                          Kustuta
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setConfirmDeleteId(null)} data-testid={`button-cancel-delete-winner-${i}`}>
                          Tühista
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 ml-2 text-muted-foreground hover:text-destructive" onClick={() => setConfirmDeleteId(w.id)} data-testid={`button-delete-winner-${i}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
