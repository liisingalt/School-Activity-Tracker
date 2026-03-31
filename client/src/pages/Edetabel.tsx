import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Users, Shuffle, Star, Dices, BarChart3, Heart, ChevronLeft, ChevronRight, Mail, CheckCircle2, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import PublicNav from "@/components/PublicNav";

interface TeamData {
  id: string;
  name: string;
  weekPoints: number;
  activeStudents: number;
  totalStudents: number;
  activeDays: number;
  engagementPct: number;
  uniqueActivities: string[];
  allActivities: string[];
  weekNewActivities: string[];
  eligible: { display_name: string; points: number }[];
}

interface KmEntry {
  name: string;
  team: string;
  km: number;
}

interface LeaderboardData {
  teams: TeamData[];
  weekStart: string;
  weekEnd: string;
  month: string;
  topKmWeek: KmEntry[];
  topKmMonth: KmEntry[];
}

interface AwardEntry {
  id: string;
  student_name: string;
  team_name: string;
  week_start: string;
  drawn_at: string;
}

function joinWinners(names: string[]): string {
  if (names.length === 0) return "—";
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(", ") + " ja " + names[names.length - 1];
}

function formatEstDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatEstWeek(startStr: string, endStr: string): string {
  return `${formatEstDate(startStr)} – ${formatEstDate(endStr)}`;
}

const MONTHS_ET = [
  "jaanuar", "veebruar", "märts", "aprill", "mai", "juuni",
  "juuli", "august", "september", "oktoober", "november", "detsember"
];

function formatEstMonth(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${MONTHS_ET[d.getMonth()]} ${d.getFullYear()}`;
}

export default function Edetabel() {
  const [weekOffset, setWeekOffset] = useState(0);

  const { data: leaderboard, isLoading: lbLoading } = useQuery<LeaderboardData>({
    queryKey: ["/api/public/leaderboard", weekOffset],
    queryFn: () => fetch(`/api/public/leaderboard?week_offset=${weekOffset}`).then(r => r.json()),
  });
  const { data: awards = [], isLoading: awLoading } = useQuery<AwardEntry[]>({
    queryKey: ["/api/public/awards"],
  });

  const isLoading = lbLoading || awLoading;
  const teams = leaderboard?.teams || [];
  const sortedByWeek = [...teams].sort((a, b) => b.weekPoints - a.weekPoints);
  const allEligible = teams.flatMap(t => t.eligible.map(e => ({ ...e, team: t.name })));

  const maxConsistencyDays = teams.length > 0 ? Math.max(...teams.map(t => t.activeDays)) : 0;
  const topConsistency = maxConsistencyDays > 0 ? teams.filter(t => t.activeDays === maxConsistencyDays) : [];
  const maxEngagementPct = teams.length > 0 ? Math.max(...teams.map(t => t.engagementPct)) : 0;
  const topEngagement = maxEngagementPct > 0 ? teams.filter(t => t.engagementPct === maxEngagementPct) : [];
  const maxDiversityCount = teams.length > 0 ? Math.max(...teams.map(t => t.uniqueActivities.length)) : 0;
  const topDiversity = maxDiversityCount > 0 ? teams.filter(t => t.uniqueActivities.length === maxDiversityCount) : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background">
      <PublicNav />
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-green-700">
              <Heart className="w-4 h-4 text-white fill-white" strokeWidth={0} />
            </span>
            <h1 className="text-xl font-bold text-foreground" data-testid="text-title">Edetabel</h1>
          </div>
          <p className="text-sm text-muted-foreground" data-testid="text-subtitle">
            Pöide Kool — Liikumispunktide kogumine
          </p>
          <div className="flex items-center justify-center gap-2 mt-2">
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={() => setWeekOffset(o => o - 1)}
              data-testid="button-prev-week"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            {leaderboard ? (
              <span className="text-sm font-medium min-w-36 text-center" data-testid="text-week-range">
                {formatEstWeek(leaderboard.weekStart, leaderboard.weekEnd)}
              </span>
            ) : (
              <span className="text-sm min-w-36 text-center text-muted-foreground">...</span>
            )}
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={() => setWeekOffset(o => o + 1)}
              disabled={weekOffset >= 0}
              data-testid="button-next-week"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            {weekOffset !== 0 && (
              <Button
                size="sm"
                variant="default"
                className="h-8 text-xs"
                onClick={() => setWeekOffset(0)}
                data-testid="button-current-week"
              >
                Jooksev
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Card key={i}><CardContent className="py-6"><Skeleton className="h-20 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-green-700" />
                  <CardTitle className="text-base">Nädala seis</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {sortedByWeek.map((team, i) => {
                  const maxPts = sortedByWeek[0]?.weekPoints || 1;
                  const pct = maxPts > 0 ? (team.weekPoints / maxPts) * 100 : 0;
                  return (
                    <div key={team.id} className="flex items-center gap-3" data-testid={`row-team-${team.id}`}>
                      <span className={cn(
                        "w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold shrink-0",
                        i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : "bg-muted text-muted-foreground"
                      )}>
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium truncate">{team.name}</span>
                          <span className="text-sm font-bold text-green-700 dark:text-green-400 shrink-0 ml-2">
                            {team.weekPoints} p
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-600 dark:bg-green-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {team.activeStudents}/{team.totalStudents} aktiivset
                          {(team.allActivities || team.uniqueActivities).length > 0 && (
                            <span className="ml-2">· {(team.allActivities || team.uniqueActivities).length} spordiala kokku</span>
                          )}
                        </p>
                        {team.weekNewActivities && team.weekNewActivities.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {team.weekNewActivities.map(a => (
                              <Badge key={a} variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-normal bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" data-testid={`badge-activity-${team.id}-${a}`}>
                                ✦ {a}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="border-amber-200 dark:border-amber-800">
                <CardContent className="pt-4 pb-3 text-center">
                  <Trophy className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Järjepidevus</p>
                  <p className="text-sm font-semibold mt-1" data-testid="text-consistency-winner">
                    {topConsistency.length > 0 ? joinWinners(topConsistency.map(t => t.name)) : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">{maxConsistencyDays > 0 ? `${maxConsistencyDays} päeva kuus` : ""}</p>
                </CardContent>
              </Card>
              <Card className="border-blue-200 dark:border-blue-800">
                <CardContent className="pt-4 pb-3 text-center">
                  <Users className="w-6 h-6 text-blue-500 mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Kaasatus</p>
                  <p className="text-sm font-semibold mt-1" data-testid="text-engagement-winner">
                    {topEngagement.length > 0 ? joinWinners(topEngagement.map(t => t.name)) : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">{maxEngagementPct > 0 ? `${maxEngagementPct}%` : ""}</p>
                </CardContent>
              </Card>
              <Card className="border-purple-200 dark:border-purple-800">
                <CardContent className="pt-4 pb-3 text-center">
                  <Shuffle className="w-6 h-6 text-purple-500 mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Mitmekesisus</p>
                  <p className="text-sm font-semibold mt-1" data-testid="text-diversity-winner">
                    {topDiversity.length > 0 ? joinWinners(topDiversity.map(t => t.name)) : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">{maxDiversityCount > 0 ? `${maxDiversityCount} uut spordiala sel kuul` : ""}</p>
                  {topDiversity.length > 0 && topDiversity.some(t => t.uniqueActivities.length > 0) && (
                    <div className="mt-1.5 space-y-1">
                      {topDiversity.map(t => t.uniqueActivities.length > 0 && (
                        <div key={t.id}>
                          {topDiversity.length > 1 && (
                            <p className="text-[9px] text-muted-foreground/70 mb-0.5">{t.name}:</p>
                          )}
                          <div className="flex flex-wrap gap-1 justify-center">
                            {t.uniqueActivities.slice(0, 8).map(a => (
                              <Badge key={a} variant="secondary" className="text-[9px] px-1 py-0 h-3.5 font-normal">
                                {a}
                              </Badge>
                            ))}
                            {t.uniqueActivities.length > 8 && (
                              <span className="text-[9px] text-muted-foreground">+{t.uniqueActivities.length - 8}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {leaderboard && (
              <p className="text-xs text-center text-muted-foreground capitalize" data-testid="text-month">
                Karikad: {formatEstMonth(leaderboard.month)}
              </p>
            )}

            {leaderboard && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-green-700" />
                    <CardTitle className="text-base">Kilomeetrite esikümme</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground mb-2">Nädala TOP 3 km</p>
                      {leaderboard.topKmWeek?.length > 0 ? (
                        <ol className="space-y-1.5">
                          {leaderboard.topKmWeek.map((e, i) => (
                            <li key={i} className="flex items-center gap-2 text-sm" data-testid={`km-week-${i}`}>
                              <span className={cn(
                                "w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0",
                                i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : "bg-muted text-muted-foreground"
                              )}>{i + 1}</span>
                              <span className="flex-1 min-w-0">
                                <span className="font-medium truncate block">{e.name}</span>
                                <span className="text-[10px] text-muted-foreground">{e.team}</span>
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
                      {leaderboard.topKmMonth?.length > 0 ? (
                        <ol className="space-y-1.5">
                          {leaderboard.topKmMonth.map((e, i) => (
                            <li key={i} className="flex items-center gap-2 text-sm" data-testid={`km-month-${i}`}>
                              <span className={cn(
                                "w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0",
                                i === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : "bg-muted text-muted-foreground"
                              )}>{i + 1}</span>
                              <span className="flex-1 min-w-0">
                                <span className="font-medium truncate block">{e.name}</span>
                                <span className="text-[10px] text-muted-foreground">{e.team}</span>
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
            )}

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Dices className="w-5 h-5 text-green-700" />
                  <CardTitle className="text-base">Loosikandidaadid</CardTitle>
                </div>
                <p className="text-xs text-muted-foreground">≥3 punkti sel nädalal</p>
              </CardHeader>
              <CardContent>
                {allEligible.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {allEligible.map((e, i) => (
                      <Badge key={i} variant="outline" className="text-xs" data-testid={`badge-eligible-${i}`}>
                        {e.display_name} · {e.team} · {e.points}p
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-3">
                    Veel pole loosikandidaate
                  </p>
                )}
              </CardContent>
            </Card>

            {awards.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500" />
                    <CardTitle className="text-base">Loosivõitjad</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {awards.map((w, i) => (
                    <div key={w.id} className="flex items-center gap-3 text-sm" data-testid={`winner-${i}`}>
                      <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-medium">{w.student_name}</span>
                      <span className="text-muted-foreground text-xs">{w.team_name}</span>
                      <span className="text-muted-foreground text-xs ml-auto">{formatEstDate(w.week_start)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <SubscribeForm />

            <p className="text-center text-xs text-muted-foreground pt-2">
              Pöide Kool &middot; Liikumispunktide kogumine
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const WEEKDAYS = [
  { value: "1", label: "Esmaspäev" },
  { value: "2", label: "Teisipäev" },
  { value: "3", label: "Kolmapäev" },
  { value: "4", label: "Neljapäev" },
  { value: "5", label: "Reede" },
  { value: "6", label: "Laupäev" },
  { value: "7", label: "Pühapäev" },
];

function SubscribeForm() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [weekday, setWeekday] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubscribe = async () => {
    if (!email.includes("@") || submitting) return;
    setSubmitting(true);
    try {
      await apiRequest("POST", "/api/public/subscribe", { email, weekday: Number(weekday) });
      setDone(true);
      toast({ title: "Kokkuvõte tellitud!" });
    } catch {
      toast({ title: "Viga tellimisel", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Card>
        <CardContent className="py-6 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-500 mx-auto mb-2" />
          <p className="text-sm font-medium">Kokkuvõte tellitud!</p>
          <p className="text-xs text-muted-foreground mt-1">Saadame iganädalase kokkuvõtte aadressile {email}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-primary" />
          <CardTitle className="text-sm">Telli iganädalane kokkuvõte</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Saame sulle igal valitud päeval e-postiga nädala tulemuste kokkuvõtte.</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="email"
            placeholder="sinu@email.ee"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="flex-1"
            data-testid="input-subscribe-email"
          />
          <Select value={weekday} onValueChange={setWeekday}>
            <SelectTrigger className="w-full sm:w-40" data-testid="select-subscribe-weekday">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEEKDAYS.map(d => (
                <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={handleSubscribe}
            disabled={submitting || !email.includes("@")}
            className="shrink-0"
            data-testid="button-subscribe"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Telli"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
