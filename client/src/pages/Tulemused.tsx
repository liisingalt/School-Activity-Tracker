import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Heart, Search, Trophy, Users, Dices, Award, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import PublicNav from "@/components/PublicNav";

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
  monthKm: number;
  totalKm: number;
  yearPoints: number;
  yearKm: number;
  yearMinutes: number;
  yearStreak: number;
  activeDaysThisWeek: string[];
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

function formatEstDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatEstWeek(startStr: string, endStr: string): string {
  return `${formatEstDate(startStr)} – ${formatEstDate(endStr)}`;
}

function DayCircles({ activeDays, weekDates }: { activeDays: string[]; weekDates: string[] }) {
  return (
    <div className="flex gap-1.5">
      {weekDates.map((date, i) => {
        const isActive = activeDays.includes(date);
        return (
          <div
            key={date}
            className={cn(
              "w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium border",
              isActive
                ? "bg-green-600 border-green-700 text-white"
                : "bg-muted/30 border-border text-muted-foreground"
            )}
            data-testid={`day-circle-${date}`}
          >
            {DAY_LABELS[i]}
          </div>
        );
      })}
    </div>
  );
}

function StudentCard({ student, weekDates }: { student: StudentResult; weekDates: string[] }) {
  const pointsNeeded = Math.max(0, 3 - student.weekPoints);
  return (
    <Card data-testid={`card-student-result-${student.id}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold text-foreground" data-testid={`text-student-name-${student.id}`}>{student.full_name}</h3>
            <p className="text-sm text-muted-foreground">{student.team_name}</p>
          </div>
          {student.lotteryEligible ? (
            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-0" data-testid={`badge-lottery-${student.id}`}>
              <Dices className="w-3 h-3 mr-1" /> Loosikõlblik ✓
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-muted-foreground" data-testid={`badge-lottery-${student.id}`}>
              Veel {pointsNeeded} p loosiks
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Punktid</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-week-points-${student.id}`}>{student.weekPoints}</p>
                <p className="text-[10px] text-muted-foreground">nädal</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-month-points-${student.id}`}>{student.monthPoints}</p>
                <p className="text-[10px] text-muted-foreground">kuu</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-total-points-${student.id}`}>{student.totalPoints}</p>
                <p className="text-[10px] text-muted-foreground">kokku</p>
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Kilomeetrid</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-week-km-${student.id}`}>{student.weekKm}</p>
                <p className="text-[10px] text-muted-foreground">nädal</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-month-km-${student.id}`}>{student.monthKm}</p>
                <p className="text-[10px] text-muted-foreground">kuu</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-total-km-${student.id}`}>{student.totalKm}</p>
                <p className="text-[10px] text-muted-foreground">kokku</p>
              </div>
            </div>
          </div>
        </div>

        {(student.yearPoints > 0 || student.yearKm > 0 || student.yearMinutes > 0) && (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Õppeaasta kokkuvõte</p>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-year-days-${student.id}`}>{student.yearPoints}</p>
                <p className="text-[10px] text-muted-foreground">päevi</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground" data-testid={`text-year-streak-${student.id}`}>{student.yearStreak}</p>
                <p className="text-[10px] text-muted-foreground">streak</p>
              </div>
              {student.yearKm > 0 && (
                <div>
                  <p className="text-lg font-bold text-foreground" data-testid={`text-year-km-${student.id}`}>{student.yearKm}</p>
                  <p className="text-[10px] text-muted-foreground">km</p>
                </div>
              )}
              {student.yearMinutes > 0 && (
                <div>
                  <p className="text-lg font-bold text-foreground" data-testid={`text-year-min-${student.id}`}>{student.yearMinutes}</p>
                  <p className="text-[10px] text-muted-foreground">min</p>
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <p className="text-xs text-muted-foreground font-medium mb-1">Selle nädala päevad</p>
          <DayCircles activeDays={student.activeDaysThisWeek} weekDates={weekDates} />
        </div>

        {student.teamAwards.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground font-medium mb-1">Tiimi auhinnad</p>
            <div className="flex gap-1 flex-wrap">
              {student.teamAwards.map(award => (
                <Badge key={award} className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-0 text-xs">
                  <Trophy className="w-3 h-3 mr-1" /> {award}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {student.activityTypes.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground font-medium mb-1">Spordialad</p>
            <div className="flex gap-1 flex-wrap">
              {student.activityTypes.map(t => (
                <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Tulemused() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [weekOffset, setWeekOffset] = useState(0);

  const searchParam = searchTerm.trim().length >= 2 ? searchTerm.trim() : "";
  const { data: searchResults, isLoading: searchLoading } = useQuery<ResultsData>({
    queryKey: ["/api/public/results", "search", searchParam, weekOffset],
    queryFn: () => fetch(`/api/public/results?search=${encodeURIComponent(searchParam)}&week_offset=${weekOffset}`).then(r => r.json()),
    enabled: searchParam.length >= 2,
  });

  const { data: teamResults, isLoading: teamLoading } = useQuery<ResultsData>({
    queryKey: ["/api/public/results", "team", selectedTeamId, weekOffset],
    queryFn: () => fetch(`/api/public/results?team_id=${selectedTeamId}&week_offset=${weekOffset}`).then(r => r.json()),
    enabled: !!selectedTeamId,
  });

  const { data: topData, isLoading: topLoading } = useQuery<ResultsData>({
    queryKey: ["/api/public/results", "top", weekOffset],
    queryFn: () => fetch(`/api/public/results?week_offset=${weekOffset}`).then(r => r.json()),
  });

  const weekDates = topData ? getWeekDates(topData.weekStart) : [];
  const teams = topData?.teams || [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background">
      <PublicNav />
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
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
          <div className="flex items-center justify-center gap-2 mt-2">
            <Button
              size="icon"
              variant="outline"
              className="h-7 w-7"
              onClick={() => setWeekOffset(o => o - 1)}
              data-testid="button-prev-week"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-xs text-muted-foreground min-w-36 text-center" data-testid="text-week-range">
              {topData ? `Nädal: ${formatEstWeek(topData.weekStart, topData.weekEnd)}` : "..."}
            </span>
            <Button
              size="icon"
              variant="outline"
              className="h-7 w-7"
              onClick={() => setWeekOffset(o => o + 1)}
              data-testid="button-next-week"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            {weekOffset !== 0 && (
              <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => setWeekOffset(0)} data-testid="button-current-week">
                Jooksev
              </Button>
            )}
          </div>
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
            {searchParam.length >= 2 && searchLoading && (
              <div className="space-y-2">
                <Skeleton className="h-32 w-full" />
              </div>
            )}
            {searchParam.length >= 2 && searchResults && searchResults.students.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-results">
                Nime "{searchParam}" ei leitud. Proovi teisiti.
              </p>
            )}
            {searchParam.length >= 2 && searchResults && searchResults.students.length > 0 && (
              <div className="space-y-3">
                {searchResults.students.slice(0, 5).map(s => (
                  <StudentCard key={s.id} student={s} weekDates={weekDates} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="w-4 h-4" /> Kilomeetrite edetabel
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : topData && topData.topByKm.length > 0 ? (
              <div className="space-y-2">
                {topData.topByKm.map((entry, i) => (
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
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-km">
                Kilomeetreid pole veel sisestatud.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4" /> Klassi vaade
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
              <SelectTrigger data-testid="select-team">
                <SelectValue placeholder="Vali klass / tiim" />
              </SelectTrigger>
              <SelectContent>
                {teams.map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedTeamId && teamLoading && (
              <div className="space-y-2">
                <Skeleton className="h-24 w-full" />
              </div>
            )}

            {selectedTeamId && teamResults && teamResults.students.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Selles tiimis pole veel tulemusi.
              </p>
            )}

            {selectedTeamId && (() => {
              const selectedTeam = teams.find(t => t.id === selectedTeamId);
              const teamTypes = selectedTeam?.activityTypes || [];
              return teamTypes.length > 0 ? (
                <div className="space-y-1.5" data-testid="team-activity-types">
                  <p className="text-xs font-medium text-muted-foreground">Spordialad ({teamTypes.length})</p>
                  <div className="flex flex-wrap gap-1">
                    {teamTypes.map(a => (
                      <Badge key={a} variant="secondary" className="text-xs font-normal" data-testid={`badge-team-activity-${a}`}>
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null;
            })()}

            {selectedTeamId && teamResults && teamResults.students.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground">Nimi</th>
                      {DAY_LABELS.map((d, i) => (
                        <th key={i} className="py-2 px-1 text-center font-medium text-muted-foreground text-xs w-8">{d}</th>
                      ))}
                      <th className="py-2 px-2 text-right font-medium text-muted-foreground text-xs">Pts</th>
                      <th className="py-2 px-2 text-right font-medium text-muted-foreground text-xs">Km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamResults.students
                      .sort((a, b) => b.weekPoints - a.weekPoints || b.totalKm - a.totalKm)
                      .map(s => (
                      <tr key={s.id} className="border-b border-border last:border-0" data-testid={`row-team-student-${s.id}`}>
                        <td className="py-2 px-2 font-medium whitespace-nowrap text-foreground">
                          <div>
                            <span className="text-sm">{s.display_name}</span>
                            {s.lotteryEligible && (
                              <Dices className="w-3 h-3 inline ml-1 text-green-600" />
                            )}
                          </div>
                        </td>
                        {weekDates.map((date, i) => {
                          const isActive = s.activeDaysThisWeek.includes(date);
                          return (
                            <td key={date} className="py-2 px-1 text-center">
                              <div className={cn(
                                "w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[10px] font-medium",
                                isActive
                                  ? "bg-green-600 text-white"
                                  : "bg-muted/30 text-muted-foreground/40"
                              )}>
                                {isActive ? "✓" : "·"}
                              </div>
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-right">
                          <span className={cn(
                            "font-semibold text-xs",
                            s.weekPoints >= 3 ? "text-green-600" : "text-muted-foreground"
                          )}>
                            {s.weekPoints}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right">
                          <span className="text-xs text-muted-foreground">{s.totalKm > 0 ? `${s.totalKm}` : "—"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
