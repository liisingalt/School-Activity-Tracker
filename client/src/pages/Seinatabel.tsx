import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { Link } from "wouter";

const MONTH_NAMES_EST = [
  "Jaanuar", "Veebruar", "Märts", "Aprill", "Mai", "Juuni",
  "Juuli", "August", "September", "Oktoober", "November", "Detsember",
];

function getMonthParam(offset: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabel(param: string): string {
  const [y, m] = param.split("-").map(Number);
  return `${MONTH_NAMES_EST[m - 1]} ${y}`;
}

function formatWeek(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00");
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  const fmt = (dt: Date) => `${dt.getDate()}.${dt.getMonth() + 1}`;
  return `${fmt(d)}–${fmt(end)}`;
}

interface TeamStat {
  id: string;
  name: string;
  totalStudents: number;
  diversity: number;
  newActivityNames: string[];
  engagementPct: number;
  studentsWithTenDays: number;
  teamStreak: number;
  personalBestNames: string[];
  personalBestDays: number;
  topKm: { name: string; km: number }[];
  totalKm?: number;
}

interface MonthlyReport {
  month: string;
  teamStats: TeamStat[];
  lotteryWinners: { week_start: string; student_name: string; team_name: string; active_days: number }[];
  topKmSchool: { name: string; team: string; km: number }[];
}

const ROWS: { key: string; label: string; sub?: string }[] = [
  { key: "diversity", label: "Mitmekesisus", sub: "uut liikumisviisi" },
  { key: "engagement", label: "Kaasatus", sub: "% liikmetest ≥10 aktiivpäeva" },
  { key: "teamStreak", label: "Järjepidevus (tiim)", sub: "päeva järjest" },
  { key: "personalBest", label: "Parim isiklik streak", sub: "päeva järjest" },
  { key: "topKm", label: "Top km", sub: "kõige rohkem km logitud" },
];

function getCellValue(team: TeamStat, key: string): { main: string; sub?: string; extra?: string } {
  switch (key) {
    case "diversity":
      return {
        main: `${team.diversity}`,
        sub: team.newActivityNames.length > 0
          ? team.newActivityNames.slice(0, 3).join(", ") + (team.newActivityNames.length > 3 ? ` +${team.newActivityNames.length - 3}` : "")
          : undefined,
      };
    case "engagement":
      return {
        main: `${team.engagementPct}%`,
        sub: `${team.studentsWithTenDays}/${team.totalStudents}`,
      };
    case "teamStreak":
      return {
        main: team.teamStreak > 0 ? `${team.teamStreak} p` : "—",
      };
    case "personalBest":
      return team.personalBestDays > 0
        ? {
            main: `${team.personalBestDays} p`,
            sub: team.personalBestNames.join(", "),
          }
        : { main: "—" };
    case "topKm":
      return team.topKm.length > 0
        ? {
            main: `${team.topKm[0].km.toLocaleString("et-EE")} km`,
            sub: team.topKm[0].name,
            extra: team.totalKm !== undefined ? `— Kokku: ${team.totalKm.toLocaleString("et-EE")} km` : undefined,
          }
        : { main: "—" };
    default:
      return { main: "—" };
  }
}

export default function Seinatabel() {
  const [monthOffset, setMonthOffset] = useState(0);
  const monthParam = getMonthParam(monthOffset);
  const label = monthLabel(monthParam);
  const isCurrentMonth = monthOffset === 0;

  const { data, isLoading } = useQuery<MonthlyReport>({
    queryKey: ["/api/monthly-report", monthParam],
    queryFn: () => fetch(`/api/monthly-report?month=${monthParam}`).then(r => r.json()),
  });

  const teams = data?.teamStats.filter(
    t => t.teamStreak > 0 || t.personalBestDays > 0 || t.topKm.length > 0 || t.studentsWithTenDays > 0 || t.diversity > 0
  ) ?? [];

  const hasBottomData = (data?.topKmSchool?.length ?? 0) > 0 || (data?.lotteryWinners?.length ?? 0) > 0;

  return (
    <>
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          nav, header, .no-print { display: none !important; }
          body { background: white !important; }
          .print-page { padding: 10mm !important; max-width: 100% !important; box-sizing: border-box; }
          .print-header { display: flex !important; margin-bottom: 2mm !important; }
          .print-header h1 { font-size: 11px !important; line-height: 1.2 !important; margin: 0 !important; }
          .print-header p { font-size: 9px !important; line-height: 1.2 !important; margin: 0 !important; }
          table { font-size: 10px !important; }
          th, td { padding: 4px 6px !important; }
          .bottom-sections { margin-top: 3mm !important; gap: 4mm !important; }
          .bottom-sections td { padding-top: 2px !important; padding-bottom: 2px !important; }
          .bottom-sections h2 { font-size: 10px !important; margin-bottom: 1mm !important; padding-bottom: 1mm !important; }
        }
        @media screen {
          .print-header { display: none; }
        }
      `}</style>

      <div className="print-page p-6 max-w-screen-2xl mx-auto space-y-4">
        {/* Print-only header */}
        <div className="print-header items-center gap-3 mb-2">
          <div>
            <h1 className="text-lg font-bold">Pöide Kool – Liikumispunktid</h1>
            <p className="text-sm text-muted-foreground">Seinatabel: {label}</p>
          </div>
        </div>

        {/* Screen header */}
        <div className="no-print flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Seinatabel</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Kõigi klasside tulemused kõrvuti – prindiks maastikrežiimis A4
            </p>
          </div>
          <Button onClick={() => window.print()} className="gap-2" data-testid="button-print">
            <Printer className="w-4 h-4" />
            Prindi
          </Button>
        </div>

        {/* Navigation links */}
        <div className="no-print flex flex-wrap gap-2 text-sm">
          <Link href="/kuukokkuvote">
            <Button variant="outline" size="sm" data-testid="link-kuukokkuvote">Kuu kaardivaade</Button>
          </Link>
          <Link href="/hooajaseinatabel">
            <Button variant="outline" size="sm" data-testid="link-hooajaseinatabel">Hooaja seinatabel</Button>
          </Link>
          <Link href="/hooajakokkuvote">
            <Button variant="outline" size="sm" data-testid="link-hooajakokkuvote">Hooaja kaardivaade</Button>
          </Link>
        </div>

        {/* Month navigation */}
        <div className="no-print flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setMonthOffset(o => o - 1)}
            data-testid="button-prev-month"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span
            className="text-lg font-semibold text-foreground min-w-36 text-center"
            data-testid="text-month-label"
          >
            {label}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setMonthOffset(o => o + 1)}
            disabled={isCurrentMonth}
            data-testid="button-next-month"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Pivot table */}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm border-collapse" data-testid="table-seinatabel">
            <thead>
              <tr className="bg-muted/60 border-b border-border">
                <th className="text-left py-3 px-4 font-semibold text-foreground w-44 shrink-0">
                  Mõõdik
                </th>
                {isLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <th key={i} className="py-3 px-4">
                        <Skeleton className="h-4 w-20 mx-auto" />
                      </th>
                    ))
                  : teams.map(team => (
                      <th
                        key={team.id}
                        className="text-center py-3 px-3 font-semibold text-foreground text-xs leading-tight min-w-24"
                        data-testid={`col-team-${team.id}`}
                      >
                        {team.name}
                        <div className="text-muted-foreground font-normal mt-0.5">
                          {team.totalStudents} liiget
                        </div>
                      </th>
                    ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row, rowIdx) => (
                <tr
                  key={row.key}
                  className={rowIdx % 2 === 0 ? "bg-background" : "bg-muted/20"}
                  data-testid={`row-metric-${row.key}`}
                >
                  {/* Row header */}
                  <td className="py-3 px-4 border-r border-border">
                    <div className="font-medium text-foreground text-sm">{row.label}</div>
                    {row.sub && (
                      <div className="text-xs text-muted-foreground mt-0.5">{row.sub}</div>
                    )}
                  </td>

                  {/* Data cells */}
                  {isLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <td key={i} className="py-3 px-3 text-center">
                          <Skeleton className="h-5 w-12 mx-auto" />
                        </td>
                      ))
                    : teams.map(team => {
                        const cell = getCellValue(team, row.key);
                        return (
                          <td
                            key={team.id}
                            className="py-3 px-3 text-center align-top"
                            data-testid={`cell-${row.key}-${team.id}`}
                          >
                            <div className="font-bold text-foreground text-base leading-tight">
                              {cell.main}
                            </div>
                            {cell.sub && (
                              <div className="text-xs text-muted-foreground mt-0.5 leading-tight">
                                {cell.sub}
                              </div>
                            )}
                            {cell.extra && (
                              <div className="text-xs text-muted-foreground mt-1 pt-1 border-t border-border leading-tight">
                                {cell.extra}
                              </div>
                            )}
                          </td>
                        );
                      })}
                </tr>
              ))}
            </tbody>
          </table>

          {!isLoading && teams.length === 0 && (
            <div className="py-12 text-center text-muted-foreground text-sm italic">
              Sellel kuul ei ole ühtegi tiimi andmeid
            </div>
          )}
        </div>

        {/* Top 10 km + Loosi võitjad */}
        {!isLoading && hasBottomData && (
          <div className="bottom-sections grid grid-cols-2 gap-6 mt-2" data-testid="section-bottom">

            {/* Top 10 km */}
            {(data?.topKmSchool?.length ?? 0) > 0 && (
              <div data-testid="section-top-km">
                <h2 className="font-bold text-sm mb-2 text-foreground border-b border-border pb-1">
                  Kogu kooli top 10 km
                </h2>
                <table className="w-full text-xs">
                  <tbody>
                    {data!.topKmSchool.map((s, i) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-muted/20" : ""} data-testid={`row-topkm-${i}`}>
                        <td className="py-1 px-2 font-semibold text-muted-foreground w-7">{i + 1}.</td>
                        <td className="py-1 px-2 font-medium text-foreground">{s.name}</td>
                        <td className="py-1 px-2 text-muted-foreground text-xs">{s.team}</td>
                        <td className="py-1 px-2 font-bold text-right text-foreground whitespace-nowrap">
                          {s.km.toLocaleString("et-EE")} km
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Loosi võitjad */}
            {(data?.lotteryWinners?.length ?? 0) > 0 && (
              <div data-testid="section-lottery">
                <h2 className="font-bold text-sm mb-2 text-foreground border-b border-border pb-1">
                  Loosi võitjad
                </h2>
                <table className="w-full text-xs">
                  <tbody>
                    {data!.lotteryWinners.map((w, i) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-muted/20" : ""} data-testid={`row-lottery-${i}`}>
                        <td className="py-1 px-2 text-muted-foreground whitespace-nowrap w-20">
                          {formatWeek(w.week_start)}
                        </td>
                        <td className="py-1 px-2 font-medium text-foreground">{w.student_name}</td>
                        <td className="py-1 px-2 text-muted-foreground">{w.team_name}</td>
                        <td className="py-1 px-2 text-right text-muted-foreground whitespace-nowrap">
                          {w.active_days} p
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        )}

        {/* Month label for print */}
        <div className="hidden print:block text-center text-sm text-muted-foreground mt-2">
          {label} · Pöide Kool
        </div>
      </div>
    </>
  );
}
