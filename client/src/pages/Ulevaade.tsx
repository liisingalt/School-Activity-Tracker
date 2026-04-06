import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getWeekStart, getWeekEnd, getWeekDays, formatDateForApi, formatShortDate,
  getDayAbbr, isMonday, isLotteryEligible, formatWeekLabel
} from "@/lib/weekUtils";
import { addWeeks, subWeeks } from "date-fns";
import type { Team, Student, ActivityLog } from "@shared/schema";
import { ChevronLeft, ChevronRight, Printer, Dices } from "lucide-react";
import { cn } from "@/lib/utils";

function pointColor(points: number): string {
  if (points === 0) return "";
  if (points <= 2) return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
  if (points <= 4) return "bg-green-200 text-green-900 dark:bg-green-800/50 dark:text-green-300";
  return "bg-primary text-primary-foreground";
}

export default function Ulevaade() {
  const [weekOffset, setWeekOffset] = useState(0);

  const baseWeekStart = getWeekStart(new Date());
  const weekStart = addWeeks(baseWeekStart, weekOffset);
  const weekEnd = getWeekEnd(weekStart);
  const weekDays = getWeekDays(weekStart);

  const { data: teams = [], isLoading: teamsLoading } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [], isLoading: studentsLoading } = useQuery<Student[]>({ queryKey: ["/api/students"] });

  const { data: weekLogs = [], isLoading: logsLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "week", formatDateForApi(weekStart), formatDateForApi(weekEnd)],
    queryFn: () =>
      fetch(`/api/activity-logs?date_from=${formatDateForApi(weekStart)}&date_to=${formatDateForApi(weekEnd)}`).then(r => r.json()),
  });

  const thisMonth = new Date(weekStart.getFullYear(), weekStart.getMonth(), 1);
  const monthEnd = new Date(thisMonth.getFullYear(), thisMonth.getMonth() + 1, 0);

  const { data: monthLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "month", formatDateForApi(thisMonth), formatDateForApi(monthEnd)],
    queryFn: () =>
      fetch(`/api/activity-logs?date_from=${formatDateForApi(thisMonth)}&date_to=${formatDateForApi(monthEnd)}`).then(r => r.json()),
  });

  const now = new Date();
  const schoolYearStartYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const yearFrom = `${schoolYearStartYear}-09-01`;
  const yearTo = `${schoolYearStartYear + 1}-06-30`;

  const { data: yearLogs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "year", yearFrom, yearTo],
    queryFn: () =>
      fetch(`/api/activity-logs?date_from=${yearFrom}&date_to=${yearTo}`).then(r => r.json()),
  });

  const isLoading = teamsLoading || studentsLoading || logsLoading;
  const weekDayStrs = weekDays.map(formatDateForApi);

  const getStudentWeekPoints = (studentId: string) =>
    weekLogs.filter(l => l.student_id === studentId && weekDayStrs.includes(l.date)).length;

  const getStudentMonthPoints = (studentId: string) =>
    monthLogs.filter(l => l.student_id === studentId).length;

  const getStudentMonthMinutes = (studentId: string) =>
    monthLogs.filter(l => l.student_id === studentId && l.minutes).reduce((s, l) => s + (l.minutes || 0), 0);

  const getStudentMonthKm = (studentId: string) =>
    monthLogs.filter(l => l.student_id === studentId && l.kilometers).reduce((s, l) => s + (l.kilometers || 0), 0);

  const getStudentMonthStreak = (studentId: string) => {
    const dates = [...new Set(monthLogs.filter(l => l.student_id === studentId).map(l => l.date))].sort();
    if (dates.length === 0) return 0;
    let max = 1, cur = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1]);
      const next = new Date(dates[i]);
      const diff = (next.getTime() - prev.getTime()) / 86400000;
      if (diff === 1) { cur++; if (cur > max) max = cur; }
      else cur = 1;
    }
    return max;
  };

  const getStudentDayActive = (studentId: string, dateStr: string) =>
    weekLogs.some(l => l.student_id === studentId && l.date === dateStr);

  const getStudentDayLog = (studentId: string, dateStr: string) =>
    weekLogs.find(l => l.student_id === studentId && l.date === dateStr);

  const getStudentLogs = (studentId: string) =>
    weekLogs.filter(l => l.student_id === studentId);

  const getStudentWeekMinutes = (studentId: string) =>
    weekLogs.filter(l => l.student_id === studentId && l.minutes).reduce((s, l) => s + (l.minutes || 0), 0);

  const getStudentWeekKm = (studentId: string) =>
    weekLogs.filter(l => l.student_id === studentId && l.kilometers).reduce((s, l) => s + (l.kilometers || 0), 0);

  const getStudentYearDays = (studentId: string) =>
    new Set(yearLogs.filter(l => l.student_id === studentId).map(l => l.date)).size;

  const getStudentYearStreak = (studentId: string) => {
    const dates = [...new Set(yearLogs.filter(l => l.student_id === studentId).map(l => l.date))].sort();
    if (dates.length === 0) return 0;
    let max = 1, cur = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1]);
      const next = new Date(dates[i]);
      const diff = (next.getTime() - prev.getTime()) / 86400000;
      if (diff === 1) { cur++; if (cur > max) max = cur; }
      else cur = 1;
    }
    return max;
  };

  const getStudentYearMinutes = (studentId: string) =>
    yearLogs.filter(l => l.student_id === studentId && l.minutes).reduce((s, l) => s + (l.minutes || 0), 0);

  const getStudentYearKm = (studentId: string) =>
    yearLogs.filter(l => l.student_id === studentId && l.kilometers).reduce((s, l) => s + (l.kilometers || 0), 0);

  const hasAnyMinutes = weekLogs.some(l => l.minutes && l.minutes > 0);
  const hasAnyKm = weekLogs.some(l => l.kilometers && l.kilometers > 0);
  const hasAnyMonthMinutes = monthLogs.some(l => l.minutes && l.minutes > 0);
  const hasAnyMonthKm = monthLogs.some(l => l.kilometers && l.kilometers > 0);
  const hasAnyYearMinutes = yearLogs.some(l => l.minutes && l.minutes > 0);
  const hasAnyYearKm = yearLogs.some(l => l.kilometers && l.kilometers > 0);

  return (
    <>
      {/* Sticky week navigation bar */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border px-6 py-2 flex items-center gap-3 print:hidden">
        <div className="min-w-0">
          <span className="text-sm font-medium text-foreground">Nädala ülevaade</span>
          <span className="text-xs text-muted-foreground ml-2 hidden sm:inline">{formatWeekLabel(weekStart)}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setWeekOffset(o => o - 1)} data-testid="button-prev-week">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground min-w-28 text-center hidden xs:inline sm:hidden">
            {formatWeekLabel(weekStart)}
          </span>
          <Button
            size="sm"
            variant={weekOffset === 0 ? "default" : "outline"}
            onClick={() => setWeekOffset(0)}
            data-testid="button-current-week"
          >
            Jooksev nädal
          </Button>
          <Button size="icon" variant="outline" onClick={() => setWeekOffset(o => o + 1)} data-testid="button-next-week">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()} data-testid="button-print">
            <Printer className="w-4 h-4 mr-1" /> Prindi
          </Button>
        </div>
      </div>
    <div className="p-6 max-w-5xl mx-auto space-y-6 print:p-2">

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="py-6">
                <Skeleton className="h-40 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {teams.map(team => {
            const teamStudents = students.filter(s => s.team_id === team.id && s.is_active);
            const teamWeekPoints = teamStudents.reduce((sum, s) => sum + getStudentWeekPoints(s.id), 0);
            const teamMonthPoints = teamStudents.reduce((sum, s) => sum + getStudentMonthPoints(s.id), 0);

            return (
              <Card key={team.id} data-testid={`card-team-${team.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                    <div className="flex gap-2 text-xs text-muted-foreground">
                      <span>Nädal: <strong className="text-foreground">{teamWeekPoints}</strong></span>
                      <span>Kuu: <strong className="text-foreground">{teamMonthPoints}</strong></span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 px-4 font-medium text-muted-foreground min-w-28">{["Lapsevanem", "Kogukonna liige", "Kooli töötaja (sh lasteaed)"].includes(team.name) ? "Liige" : "Õpilane"}</th>
                        {weekDays.map(d => {
                          const isMon = isMonday(d);
                          return (
                            <th key={formatDateForApi(d)} className={cn(
                              "py-2 px-1 text-center font-medium text-muted-foreground w-10",
                              isMon && "text-primary"
                            )}>
                              <span className={isMon ? "text-primary" : ""}>{getDayAbbr(d)}</span>
                              <br />
                              <span className="text-muted-foreground/60 font-normal">{formatShortDate(d)}</span>
                            </th>
                          );
                        })}
                        <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12">Nädal</th>
                        {hasAnyMinutes && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Nädala minutid">Min</th>}
                        {hasAnyKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Nädala km">Km</th>}
                        <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12">Kuu</th>
                        {hasAnyMonthMinutes && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu minutid">Kuu min</th>}
                        {hasAnyMonthKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu km">Kuu km</th>}
                        <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Kuu pikim järjestikune jada">Kuu str</th>
                        <th className="py-2 px-2 text-center font-medium text-muted-foreground w-12" title="Õppeaasta aktiivseid päevi">Õ.a.</th>
                        <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta pikim järjestikune seeria">Õ.a. str</th>
                        {hasAnyYearKm && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta km kokku">Õ.a. km</th>}
                        {hasAnyYearMinutes && <th className="py-2 px-2 text-center font-medium text-muted-foreground w-14" title="Õppeaasta minutid kokku">Õ.a. min</th>}
                        <th className="py-2 px-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamStudents.map(student => {
                        const weekPts = getStudentWeekPoints(student.id);
                        const monthPts = getStudentMonthPoints(student.id);
                        const eligible = isLotteryEligible(getStudentLogs(student.id), weekStart);
                        return (
                          <tr key={student.id} className="border-b border-border last:border-0" data-testid={`row-student-${student.id}`}>
                            <td className="py-2 px-4 font-medium whitespace-nowrap">
                              {student.display_name}
                            </td>
                            {weekDays.map(d => {
                              const dateStr = formatDateForApi(d);
                              const active = getStudentDayActive(student.id, dateStr);
                              const dayLog = getStudentDayLog(student.id, dateStr);
                              const isPublic = dayLog?.source === "public";
                              const dayKm = dayLog?.kilometers ? Number(dayLog.kilometers) : 0;
                              const dayMin = dayLog?.minutes ? Number(dayLog.minutes) : 0;
                              const hasExtra = dayKm > 0 || dayMin > 0;
                              return (
                                <td key={dateStr} className="py-2 px-1 text-center">
                                  <div className="flex flex-col items-center gap-0">
                                    <span className={cn(
                                      "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-medium relative",
                                      active
                                        ? "bg-primary text-primary-foreground"
                                        : "text-muted-foreground/30"
                                    )}>
                                      {active ? "✓" : "·"}
                                      {isPublic && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-blue-400" title="Avalik sisestus" />}
                                    </span>
                                    {active && hasExtra && (
                                      <span className="text-[9px] leading-tight text-muted-foreground mt-0.5 whitespace-nowrap">
                                        {dayKm > 0 && <span>{dayKm.toFixed(1)}km</span>}
                                        {dayKm > 0 && dayMin > 0 && <br />}
                                        {dayMin > 0 && <span>{dayMin}min</span>}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 text-center">
                              <span className={cn(
                                "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold",
                                pointColor(weekPts)
                              )}>
                                {weekPts}
                              </span>
                            </td>
                            {hasAnyMinutes && (
                              <td className="py-2 px-2 text-center text-muted-foreground text-xs">
                                {getStudentWeekMinutes(student.id) > 0 ? getStudentWeekMinutes(student.id) : ""}
                              </td>
                            )}
                            {hasAnyKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground text-xs">
                                {getStudentWeekKm(student.id) > 0 ? getStudentWeekKm(student.id).toFixed(1) : ""}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center text-muted-foreground font-medium">
                              {monthPts}
                            </td>
                            {hasAnyMonthMinutes && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-month-min-${student.id}`}>
                                {getStudentMonthMinutes(student.id) > 0 ? getStudentMonthMinutes(student.id) : ""}
                              </td>
                            )}
                            {hasAnyMonthKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-month-km-${student.id}`}>
                                {getStudentMonthKm(student.id) > 0 ? getStudentMonthKm(student.id).toFixed(1) : ""}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-month-streak-${student.id}`}>
                              {getStudentMonthStreak(student.id) || ""}
                            </td>
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-days-${student.id}`}>
                              {getStudentYearDays(student.id) || ""}
                            </td>
                            <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-streak-${student.id}`}>
                              {getStudentYearStreak(student.id) || ""}
                            </td>
                            {hasAnyYearKm && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-km-${student.id}`}>
                                {getStudentYearKm(student.id) > 0 ? getStudentYearKm(student.id).toFixed(1) : ""}
                              </td>
                            )}
                            {hasAnyYearMinutes && (
                              <td className="py-2 px-2 text-center text-muted-foreground" data-testid={`text-year-min-${student.id}`}>
                                {getStudentYearMinutes(student.id) > 0 ? getStudentYearMinutes(student.id) : ""}
                              </td>
                            )}
                            <td className="py-2 px-2">
                              {eligible && (
                                <Dices className="w-3.5 h-3.5 text-primary mx-auto" data-testid={`icon-lottery-${student.id}`} />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {/* Team total row */}
                      <tr className="bg-muted/30 font-semibold border-t border-border">
                        <td className="py-2 px-4 text-xs text-muted-foreground">Kokku</td>
                        {weekDays.map(d => {
                          const dateStr = formatDateForApi(d);
                          const activeCnt = teamStudents.filter(s => getStudentDayActive(s.id, dateStr)).length;
                          return (
                            <td key={dateStr} className="py-2 px-1 text-center text-xs text-muted-foreground">
                              {activeCnt > 0 ? activeCnt : ""}
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-center text-xs font-semibold text-primary">
                          {teamWeekPoints}
                        </td>
                        {hasAnyMinutes && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentWeekMinutes(st.id), 0) || ""}
                          </td>
                        )}
                        {hasAnyKm && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentWeekKm(st.id), 0) > 0
                              ? teamStudents.reduce((s, st) => s + getStudentWeekKm(st.id), 0).toFixed(1)
                              : ""}
                          </td>
                        )}
                        <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                          {teamMonthPoints}
                        </td>
                        {hasAnyMonthMinutes && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentMonthMinutes(st.id), 0) || ""}
                          </td>
                        )}
                        {hasAnyMonthKm && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentMonthKm(st.id), 0) > 0
                              ? teamStudents.reduce((s, st) => s + getStudentMonthKm(st.id), 0).toFixed(1)
                              : ""}
                          </td>
                        )}
                        <td className="py-2 px-2 text-center text-xs text-muted-foreground"></td>
                        <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                          {teamStudents.reduce((s, st) => s + getStudentYearDays(st.id), 0) || ""}
                        </td>
                        <td className="py-2 px-2 text-center text-xs text-muted-foreground"></td>
                        {hasAnyYearKm && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentYearKm(st.id), 0) > 0
                              ? teamStudents.reduce((s, st) => s + getStudentYearKm(st.id), 0).toFixed(1)
                              : ""}
                          </td>
                        )}
                        {hasAnyYearMinutes && (
                          <td className="py-2 px-2 text-center text-xs text-muted-foreground">
                            {teamStudents.reduce((s, st) => s + getStudentYearMinutes(st.id), 0) || ""}
                          </td>
                        )}
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground print:hidden">
        <span className="flex items-center gap-1">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 font-semibold">1</span>
          1–2 punkti
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-200 dark:bg-green-800/50 text-green-900 dark:text-green-300 font-semibold">3</span>
          3–4 punkti
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-primary text-primary-foreground font-semibold">5</span>
          5+ punkti
        </span>
        <span className="flex items-center gap-1">
          <Dices className="w-3.5 h-3.5 text-primary" />
          Loosikõlblik (≥3 punkti)
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-flex w-2 h-2 rounded-full bg-blue-400" />
          Avalik sisestus
        </span>
      </div>
    </div>
    </>
  );
}
