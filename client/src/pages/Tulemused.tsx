import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Heart, Search, Trophy, MapPin, ChevronLeft, ChevronRight, Dices } from "lucide-react";
import { cn } from "@/lib/utils";
import PublicNav from "@/components/PublicNav";
import WriteToAdmin from "@/components/WriteToAdmin";

interface DayData {
  km: number;
  minutes: number;
}

interface StudentResult {
  id: string;
  display_name: string;
  full_name: string;
  team_id: string;
  team_name: string;
  weekPoints: number;
  monthPoints: number;
  totalPoints: number;
  weekKm: number;
  weekMinutes: number;
  monthKm: number;
  monthMinutes: number;
  monthStreak: number;
  totalKm: number;
  yearPoints: number;
  yearKm: number;
  yearMinutes: number;
  yearStreak: number;
  activeDaysThisWeek: string[];
  dayData: Record<string, DayData>;
  activityTypes: string[];
  lotteryEligible: boolean;
  teamAwards: string[];
}

interface TopKmEntry {
  display_name: string;
  team_name: string;
  totalKm: number;
}

interface TeamOption {
  id: string;
  name: string;
  activityTypes?: string[];
}

interface ResultsData {
  students: StudentResult[];
  topByKm: TopKmEntry[];
  teams: TeamOption[];
  weekStart: string;
  weekEnd: string;
}

const DAY_LABELS = ["E", "T", "K", "N", "R", "L", "P"];

function getWeekDates(weekStart: string): string[] {
  const dates: string[] = [];
  const start = new Date(weekStart + "T00:00:00");
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${day}`);
  }
  return dates;
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatEstWeek(startStr: string, endStr: string): string {
  return `${formatShortDate(startStr)} – ${formatShortDate(endStr)}`;
}

export default function Tulemused() {
  const [searchTerm, setSearchTerm] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);

  const { data: allData, isLoading } = useQuery<ResultsData>({
    queryKey: ["/api/public/results", "all", weekOffset],
    queryFn: () => fetch(`/api/public/results?week_offset=${weekOffset}`).then(r => r.json()),
  });

  const searchParam = searchTerm.trim().length >= 2 ? searchTerm.trim() : "";
  const { data: searchResults } = useQuery<ResultsData>({
    queryKey: ["/api/public/results", "search", searchParam, weekOffset],
    queryFn: () => fetch(`/api/public/results?search=${encodeURIComponent(searchParam)}&week_offset=${weekOffset}`).then(r => r.json()),
    enabled: searchParam.length >= 2,
  });

  const weekDates = allData ? getWeekDates(allData.weekStart) : [];
  const teams = allData?.teams || [];
  const allStudents = allData?.students || [];

  const hasAnyWeekKm = allStudents.some(s => s.weekKm > 0);
  const hasAnyWeekMin = allStudents.some(s => s.weekMinutes > 0);
  const hasAnyMonthMin = allStudents.some(s => s.monthMinutes > 0);
  const hasAnyMonthKm = allStudents.some(s => s.monthKm > 0);
  const hasAnyYearMin = allStudents.some(s => s.yearMinutes > 0);
  const hasAnyYearKm = allStudents.some(s => s.yearKm > 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background">
      <PublicNav />
      {/* Sticky week navigation bar */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-2 flex items-center justify-center gap-2">
        <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setWeekOffset(o => o - 1)} data-testid="button-prev-week">
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <span className="text-sm font-medium min-w-36 text-center" data-testid="text-week-range">
          {allData ? formatEstWeek(allData.weekStart, allData.weekEnd) : "..."}
        </span>
        <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setWeekOffset(o => o + 1)} data-testid="button-next-week">
          <ChevronRight className="w-4 h-4" />
        </Button>
        {weekOffset !== 0 && (
          <Button size="sm" variant="default" className="h-8 text-xs" onClick={() => setWeekOffset(0)} data-testid="button-current-week">
            Jooksev
          </Button>
        )}
      </div>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-green-700">
              <Heart className="w-4 h-4 text-white fill-white" strokeWidth={0} />
            </span>
            <h1 className="text-xl font-bold text-foreground" data-testid="text-title">Tulemused</h1>
          </div>
          <p className="text-sm text-muted-foreground" data-testid="text-subtitle">
            Pöide Kool — Liikumispunktide kogumine
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Search className="w-4 h-4" /> Otsi ennast
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Sisesta oma nimi..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              data-testid="input-search-name"
            />
            {searchParam.length >= 2 && searchResults && searchResults.students.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-results">
                Nime "{searchParam}" ei leitud. Proovi teisiti.
              </p>
            )}
            {searchParam.length >= 2 && searchResults && searchResults.students.length > 0 && (
              <div className="space-y-2">
                {searchResults.students.slice(0, 5).map(s => (
                  <SearchResultRow key={s.id} student={s} weekDates={weekDates} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {allData && allData.topByKm.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4" /> Kilomeetrite edetabel
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {allData.topByKm.map((entry, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border border-border",
                      i === 0 && "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800"
                    )}
                    data-testid={`card-top-km-${i}`}
                  >
                    <span className={cn(
                      "text-lg font-bold w-8 text-center",
                      i === 0 ? "text-amber-600" : i === 1 ? "text-gray-500" : i === 2 ? "text-orange-700" : "text-muted-foreground"
                    )}>
                      {i + 1}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{entry.display_name}</p>
                      <p className="text-xs text-muted-foreground">{entry.team_name}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-foreground">{entry.totalKm} km</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Card key={i}><CardContent className="py-6"><Skeleton className="h-40 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {teams.map(team => {
              const teamStudents = allStudents.filter(s => s.team_id === team.id);
              if (teamStudents.length === 0) return null;
              const teamWeekPoints = teamStudents.reduce((s, st) => s + st.weekPoints, 0);
              const teamMonthPoints = teamStudents.reduce((s, st) => s + st.monthPoints, 0);

              return (
                <Card key={team.id} data-testid={`card-team-${team.id}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                      <div className="flex gap-3 text-xs text-muted-foreground">
                        <span>Nädal: <strong className="text-foreground">{teamWeekPoints}</strong></span>
                        <span>Kuu: <strong className="text-foreground">{teamMonthPoints}</strong></span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 px-4 font-medium text-muted-foreground min-w-24">{["Lapsevanem", "Kogukonna liige", "Kooli töötaja (sh lasteaed)"].includes(team.name) ? "Liige" : "Õpilane"}</th>
                          {weekDates.map((date, i) => (
                            <th key={date} className="py-2 px-1 text-center font-medium text-muted-foreground w-12">
                              {DAY_LABELS[i]}
                              <br />
                              <span className="text-muted-foreground/60 font-normal">{formatShortDate(date)}</span>
                            </th>
                          ))}
                          <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12">Nädal</th>
                          {hasAnyWeekMin && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Nädala minutid">Min</th>}
                          {hasAnyWeekKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Nädala km">Km</th>}
                          <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12">Kuu</th>
                          {hasAnyMonthMin && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu minutid">Kuu min</th>}
                          {hasAnyMonthKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu km">Kuu km</th>}
                          <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu pikim järjestikune jada">Kuu str</th>
                          <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Õppeaasta aktiivseid päevi">Õ.a.</th>
                          {hasAnyYearMin && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta minutid">Õ.a. min</th>}
                          {hasAnyYearKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta km">Õ.a. km</th>}
                          <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta pikim järjestikune jada">Õ.a. str</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teamStudents
                          .sort((a, b) => b.monthKm - a.monthKm || a.display_name.localeCompare(b.display_name, "et"))
                          .map((student, idx) => (
                          <tr key={student.id} className="border-b border-border last:border-0" data-testid={`row-team-student-${student.id}`}>
                            <td className="py-2 px-4 font-medium whitespace-nowrap text-foreground">
                              <span className="text-muted-foreground font-normal mr-1">#{idx + 1}</span>
                              {student.display_name}
                              {student.lotteryEligible && (
                                <Dices className="w-3 h-3 inline ml-1 text-green-600" />
                              )}
                            </td>
                            {weekDates.map((date, i) => {
                              const isActive = student.activeDaysThisWeek.includes(date);
                              const day = student.dayData?.[date];
                              const dayKm = day?.km ? Math.round(day.km * 10) / 10 : 0;
                              const dayMin = day?.minutes || 0;
                              const hasExtra = dayKm > 0 || dayMin > 0;
                              return (
                                <td key={date} className="py-1 px-1 text-center">
                                  <div className="flex flex-col items-center gap-0">
                                    <span className={cn(
                                      "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-medium",
                                      isActive
                                        ? "bg-green-600 text-white"
                                        : "text-muted-foreground/30"
                                    )}>
                                      {isActive ? "✓" : "·"}
                                    </span>
                                    {isActive && hasExtra && (
                                      <span className="text-[9px] leading-tight text-muted-foreground mt-0.5 whitespace-nowrap text-center">
                                        {dayKm > 0 && <span className="block">{dayKm}km</span>}
                                        {dayMin > 0 && <span className="block">{dayMin}min</span>}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 text-center">
                              <span className={cn(
                                "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold",
                                student.weekPoints >= 5 ? "bg-green-700 text-white"
                                  : student.weekPoints >= 3 ? "bg-green-200 text-green-900 dark:bg-green-800/50 dark:text-green-300"
                                  : student.weekPoints > 0 ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                                  : "text-muted-foreground"
                              )}>
                                {student.weekPoints || ""}
                              </span>
                            </td>
                            {hasAnyWeekMin && (
                              <td className="py-2 px-2 text-center text-muted-foreground">
                                {student.weekMinutes > 0 ? student.weekMinutes : ""}
                              </td>
                            )}
                            {hasAnyWeekKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground">
                                {student.weekKm > 0 ? student.weekKm : ""}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center text-muted-foreground font-medium">
                              {student.monthPoints || ""}
                            </td>
                            {hasAnyMonthMin && (
                              <td className="py-2 px-2 text-center text-muted-foreground">
                                {student.monthMinutes > 0 ? student.monthMinutes : ""}
                              </td>
                            )}
                            {hasAnyMonthKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground">
                                {student.monthKm > 0 ? Math.round(student.monthKm * 10) / 10 : ""}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-month-streak-${student.id}`}>
                              {student.monthStreak > 0 ? student.monthStreak : ""}
                            </td>
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-points-${student.id}`}>
                              {student.yearPoints > 0 ? student.yearPoints : ""}
                            </td>
                            {hasAnyYearMin && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-min-${student.id}`}>
                                {student.yearMinutes > 0 ? student.yearMinutes : ""}
                              </td>
                            )}
                            {hasAnyYearKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-km-${student.id}`}>
                                {student.yearKm > 0 ? Math.round(student.yearKm * 10) / 10 : ""}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-streak-${student.id}`}>
                              {student.yearStreak > 0 ? student.yearStreak : ""}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-muted/30 font-semibold border-t border-border">
                          <td className="py-2 px-4 text-xs text-muted-foreground">Kokku</td>
                          {weekDates.map(date => {
                            const activeCnt = teamStudents.filter(s => s.activeDaysThisWeek.includes(date)).length;
                            return (
                              <td key={date} className="py-2 px-1 text-center text-xs text-muted-foreground">
                                {activeCnt > 0 ? activeCnt : ""}
                              </td>
                            );
                          })}
                          <td className="py-2 px-2 text-center text-xs font-semibold text-primary">{teamWeekPoints || ""}</td>
                          {hasAnyWeekMin && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.weekMinutes, 0) || ""}
                            </td>
                          )}
                          {hasAnyWeekKm && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.weekKm, 0) > 0
                                ? Math.round(teamStudents.reduce((s, st) => s + st.weekKm, 0) * 10) / 10
                                : ""}
                            </td>
                          )}
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">{teamMonthPoints || ""}</td>
                          {hasAnyMonthMin && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.monthMinutes, 0) || ""}
                            </td>
                          )}
                          {hasAnyMonthKm && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.monthKm, 0) > 0
                                ? Math.round(teamStudents.reduce((s, st) => s + st.monthKm, 0) * 10) / 10
                                : ""}
                            </td>
                          )}
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground"></td>
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + st.yearPoints, 0) || ""}
                          </td>
                          {hasAnyYearMin && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.yearMinutes, 0) || ""}
                            </td>
                          )}
                          {hasAnyYearKm && (
                            <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                              {teamStudents.reduce((s, st) => s + st.yearKm, 0) > 0
                                ? Math.round(teamStudents.reduce((s, st) => s + st.yearKm, 0) * 10) / 10
                                : ""}
                            </td>
                          )}
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground"></td>
                        </tr>
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 font-semibold">1</span>
            1–2 punkti
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-200 dark:bg-green-800/50 text-green-900 dark:text-green-300 font-semibold">3</span>
            3–4 punkti
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-700 text-white font-semibold">5</span>
            5+ punkti
          </span>
          <span className="flex items-center gap-1">
            <Dices className="w-3.5 h-3.5 text-green-600" />
            Loosikõlblik (≥3 punkti)
          </span>
        </div>

        <div className="flex flex-col items-center gap-2 pb-4 pt-2">
          <WriteToAdmin
            triggerVariant="ghost"
            triggerLabel="Kirjuta adminile"
            triggerClassName="text-sm text-muted-foreground"
            testId="button-write-to-admin-tulemused"
          />
          <span className="text-xs text-muted-foreground">Pöide Kool · Liikumispunktide kogumine</span>
        </div>
      </div>
    </div>
  );
}

function SearchResultRow({ student, weekDates }: { student: StudentResult; weekDates: string[] }) {
  return (
    <div className="p-3 rounded-lg border border-border space-y-2" data-testid={`card-student-result-${student.id}`}>
      <div className="flex items-center justify-between">
        <div>
          <span className="font-semibold text-sm text-foreground" data-testid={`text-student-name-${student.id}`}>{student.full_name}</span>
          <span className="text-xs text-muted-foreground ml-2">{student.team_name}</span>
        </div>
        {student.lotteryEligible ? (
          <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-0 text-xs" data-testid={`badge-lottery-${student.id}`}>
            <Dices className="w-3 h-3 mr-1" /> Loosikõlblik ✓
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-muted-foreground text-xs" data-testid={`badge-lottery-${student.id}`}>
            Veel {Math.max(0, 3 - student.weekPoints)} p loosiks
          </Badge>
        )}
      </div>
      <div className="flex gap-1">
        {weekDates.map((date, i) => {
          const isActive = student.activeDaysThisWeek.includes(date);
          const day = student.dayData?.[date];
          const dayKm = day?.km ? Math.round(day.km * 10) / 10 : 0;
          const dayMin = day?.minutes || 0;
          return (
            <div key={date} className="flex flex-col items-center gap-0.5 flex-1">
              <div className={cn(
                "w-full min-w-7 h-7 rounded-md flex items-center justify-center text-xs font-medium",
                isActive ? "bg-green-600 text-white" : "bg-muted/30 text-muted-foreground/40"
              )}>
                {DAY_LABELS[i]}
              </div>
              {isActive && (dayKm > 0 || dayMin > 0) && (
                <span className="text-[9px] text-muted-foreground text-center leading-tight">
                  {dayKm > 0 && <span className="block">{dayKm}km</span>}
                  {dayMin > 0 && <span className="block">{dayMin}min</span>}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>Nädal: <strong className="text-foreground">{student.weekPoints}</strong></span>
        <span>Kuu: <strong className="text-foreground">{student.monthPoints}</strong></span>
        {student.weekKm > 0 && <span>Nädala km: <strong className="text-foreground">{student.weekKm}</strong></span>}
        {student.weekMinutes > 0 && <span>Min: <strong className="text-foreground">{student.weekMinutes}</strong></span>}
        {student.teamAwards.length > 0 && student.teamAwards.map(a => (
          <span key={a} className="text-amber-600"><Trophy className="w-3 h-3 inline mr-0.5" />{a}</span>
        ))}
      </div>
    </div>
  );
}
