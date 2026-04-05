import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  getWeekStart, getWeekEnd, getMonthBounds, formatDateForApi, getWeekDays, isSameDay
} from "@/lib/weekUtils";
import { parseISO } from "date-fns";
import type { Team, Student, ActivityLog } from "@shared/schema";
import { Trophy, Users, Dices, Shuffle, ChevronRight, Activity, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

function joinWinners(names: string[]): string {
  if (names.length === 0) return "—";
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(", ") + " ja " + names[names.length - 1];
}

interface TeamStats {
  team: Team;
  students: Student[];
  weekPoints: number;
  monthPoints: number;
  activeDays: number;
  activityPercent: number;
  engagementPercent: number;
  uniqueActivities: number;
  weekLogs: ActivityLog[];
  monthLogs: ActivityLog[];
}

function StatCard({
  title,
  icon: Icon,
  winner,
  loading,
  color,
}: {
  title: string;
  icon: React.ElementType;
  winner?: string;
  loading?: boolean;
  color: string;
}) {
  return (
    <Card className="hover-elevate cursor-default">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {title}
        </CardTitle>
        <span className={cn("flex items-center justify-center w-8 h-8 rounded-md", color)}>
          <Icon className="w-4 h-4 text-white" />
        </span>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-6 w-32" />
        ) : (
          <p className="text-xl font-bold text-foreground line-clamp-2 leading-tight" title={winner ?? "—"}>{winner ?? "—"}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const now = new Date();
  const weekStart = getWeekStart(now);
  const weekEnd = getWeekEnd(weekStart);
  const { start: monthStart, end: monthEnd } = getMonthBounds(now);

  const { data: teams = [], isLoading: teamsLoading } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
  });

  const { data: students = [], isLoading: studentsLoading } = useQuery<Student[]>({
    queryKey: ["/api/students"],
  });

  const { data: weekLogs = [], isLoading: weekLogsLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "week", formatDateForApi(weekStart), formatDateForApi(weekEnd)],
    queryFn: () =>
      fetch(`/api/activity-logs?date_from=${formatDateForApi(weekStart)}&date_to=${formatDateForApi(weekEnd)}`).then(r => r.json()),
  });

  const { data: monthLogs = [], isLoading: monthLogsLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "month", monthStart, monthEnd],
    queryFn: () =>
      fetch(`/api/activity-logs?date_from=${monthStart}&date_to=${monthEnd}`).then(r => r.json()),
  });

  const { data: activityTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/activity-types"],
  });

  const { data: allLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "all"],
    queryFn: () => fetch("/api/activity-logs").then(r => r.json()),
  });

  const isLoading = teamsLoading || studentsLoading || weekLogsLoading || monthLogsLoading;
  const weekDays = getWeekDays(weekStart);

  // Compute per-team stats
  const teamStats: TeamStats[] = teams.map((team) => {
    const teamStudents = students.filter(s => s.team_id === team.id && s.is_active);
    const studentIds = teamStudents.map(s => s.id);

    const tWeekLogs = weekLogs.filter(l => studentIds.includes(l.student_id));
    const tMonthLogs = monthLogs.filter(l => studentIds.includes(l.student_id));
    const tAllLogs = allLogs.filter(l => studentIds.includes(l.student_id));

    // Active days this month: count of unique days where >=1 student was active
    const activeDays = new Set(tMonthLogs.map(l => l.date)).size;

    // Days in month
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    // Activity%: active students / total students this week
    const activeStudentIds = new Set(tWeekLogs.map(l => l.student_id));
    const activityPercent = teamStudents.length > 0
      ? Math.round((activeStudentIds.size / teamStudents.length) * 100)
      : 0;

    // Kaasatus%: õpilased vähemalt 10 punktiga kuus (≈10 aktiivset päeva) / tiimi suurus
    const monthPointsByStudent: Record<string, number> = {};
    for (const log of tMonthLogs) {
      monthPointsByStudent[log.student_id] = (monthPointsByStudent[log.student_id] || 0) + log.points;
    }
    const studentsWithTen = Object.values(monthPointsByStudent).filter(p => p >= 10).length;
    const engagementPercent = team.student_count > 0
      ? Math.round((studentsWithTen / team.student_count) * 100)
      : 0;

    // Unique activities (all-time logs + activity_types table)
    const logTypes = tAllLogs.filter(l => l.activity_type).map(l => l.activity_type!);
    const tableTypes = activityTypes.filter((at: any) => at.team_id === team.id).map((at: any) => at.activity_name);
    const uniqueActs = new Set([...logTypes, ...tableTypes]).size;

    return {
      team,
      students: teamStudents,
      weekPoints: tWeekLogs.reduce((s, l) => s + l.points, 0),
      monthPoints: tMonthLogs.reduce((s, l) => s + l.points, 0),
      activeDays,
      activityPercent,
      engagementPercent,
      uniqueActivities: uniqueActs,
      weekLogs: tWeekLogs,
      monthLogs: tMonthLogs,
    };
  });

  // Winners (all tied at the top)
  const maxConsistencyDays = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.activeDays)) : 0;
  const topConsistency = maxConsistencyDays > 0 ? teamStats.filter(t => t.activeDays === maxConsistencyDays) : [];
  const maxEngagementPct = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.engagementPercent)) : 0;
  const topEngagement = maxEngagementPct > 0 ? teamStats.filter(t => t.engagementPercent === maxEngagementPct) : [];
  const maxDiversityCount = teamStats.length > 0 ? Math.max(...teamStats.map(t => t.uniqueActivities)) : 0;
  const topDiversity = maxDiversityCount > 0 ? teamStats.filter(t => t.uniqueActivities === maxDiversityCount) : [];

  // Lottery eligible this week
  const lotteryEligibleCount = (() => {
    const weekDayStrs = weekDays.map(d => formatDateForApi(d));
    const activeStudents = new Map<string, number>();
    for (const log of weekLogs) {
      if (weekDayStrs.includes(log.date)) {
        activeStudents.set(log.student_id, (activeStudents.get(log.student_id) || 0) + 1);
      }
    }
    return Array.from(activeStudents.values()).filter(count => count >= 3).length;
  })();

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Avaleht</h1>
          <p className="text-sm text-muted-foreground mt-1">Ülevaade kõigi tiimide tulemustest</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/kuukokkuvote" data-testid="link-kuukokkuvote">
            <button className="flex items-center gap-2 px-4 py-2 rounded-md border border-border bg-background hover:bg-muted transition-colors text-sm font-medium text-foreground">
              <Trophy className="w-4 h-4 text-amber-500" />
              Kuukokkuvõte
            </button>
          </Link>
          <Link href="/seinatabel" data-testid="link-seinatabel">
            <button className="flex items-center gap-2 px-4 py-2 rounded-md border border-border bg-background hover:bg-muted transition-colors text-sm font-medium text-foreground">
              <LayoutGrid className="w-4 h-4 text-blue-500" />
              Seinatabel
            </button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Järjepidevuse karikas"
          icon={Trophy}
          winner={isLoading ? undefined : (topConsistency.length > 0 ? joinWinners(topConsistency.map(t => t.team.name)) : "—")}
          loading={isLoading}
          color="bg-amber-500"
        />
        <StatCard
          title="Kaasatuse karikas"
          icon={Users}
          winner={isLoading ? undefined : (topEngagement.length > 0 ? joinWinners(topEngagement.map(t => t.team.name)) : "—")}
          loading={isLoading}
          color="bg-blue-500"
        />
        <StatCard
          title="Mitmekesisuse karikas"
          icon={Shuffle}
          winner={isLoading ? undefined : (topDiversity.length > 0 ? joinWinners(topDiversity.map(t => t.team.name)) : "—")}
          loading={isLoading}
          color="bg-purple-500"
        />
        <StatCard
          title="Loosikõlblikud sel nädalal"
          icon={Dices}
          winner={isLoading ? undefined : `${lotteryEligibleCount} õpilast`}
          loading={isLoading}
          color="bg-primary"
        />
      </div>

      {/* Summary Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Tiimide kokkuvõte</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="table-team-summary">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Tiim</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Punktid (nädal)</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Punktid (kuu)</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Päevad kuus</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Aktiivsus %</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Kaasatus %</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Liikumisviisid</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-border">
                      {Array.from({ length: 8 }).map((_, j) => (
                        <td key={j} className="py-3 px-4">
                          <Skeleton className="h-4 w-16" />
                        </td>
                      ))}
                    </tr>
                  ))
                  : teamStats.map((ts) => (
                    <tr
                      key={ts.team.id}
                      className="border-b border-border last:border-0 hover-elevate cursor-pointer transition-colors"
                      data-testid={`row-team-${ts.team.id}`}
                      onClick={() => window.location.href = `/tiimid`}
                    >
                      <td className="py-3 px-4 font-medium text-foreground">{ts.team.name}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-semibold text-primary">{ts.weekPoints}</span>
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">{ts.monthPoints}</td>
                      <td className="py-3 px-4 text-right text-muted-foreground">{ts.activeDays}</td>
                      <td className="py-3 px-4 text-right">
                        <ActivityBadge value={ts.activityPercent} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <ActivityBadge value={ts.engagementPercent} />
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">{ts.uniqueActivities}</td>
                      <td className="py-3 px-4">
                        <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ActivityBadge({ value }: { value: number }) {
  const color =
    value >= 80 ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
    value >= 50 ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" :
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium", color)}>
      {value}%
    </span>
  );
}
