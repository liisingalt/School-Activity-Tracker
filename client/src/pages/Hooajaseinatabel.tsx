import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer } from "lucide-react";
import { Link } from "wouter";

function getDefaultSchoolYear(): { from: string; to: string } {
  const now = new Date();
  const startYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${startYear}-09-01`, to: `${startYear + 1}-06-30` };
}

function formatWeek(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00");
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  const fmt = (dt: Date) => `${dt.getDate()}.${dt.getMonth() + 1}`;
  return `${fmt(d)}–${fmt(end)}`;
}

function dateRangeLabel(from: string, to: string): string {
  if (!from || !to) return "";
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (fm === 9 && fd === 1 && tm === 6 && td === 30) return `${fy}/${ty}`;
  return `${fd}.${fm}.${fy}–${td}.${tm}.${ty}`;
}

interface TeamStat {
  id: string;
  name: string;
  totalStudents: number;
  diversity: number;
  newActivityNames: string[];
  engagementPct: number;
  studentsWithThreshold: number;
  teamStreak: number;
  personalBestNames: string[];
  personalBestDays: number;
  topKm: { name: string; km: number }[];
  totalKm?: number;
}

interface YearlyReport {
  yearFrom: string;
  yearTo: string;
  teamStats: TeamStat[];
  lotteryWinners: { week_start: string; student_name: string; team_name: string; active_days: number }[];
  topKmSchool: { name: string; team: string; km: number }[];
}

const ROWS: { key: string; label: string; sub?: string }[] = [
  { key: "diversity", label: "Mitmekesisus", sub: "uut liikumisviisi" },
  { key: "engagement", label: "Kaasatus", sub: "% liikmetest ≥50 aktiivpäeva" },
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
        sub: `${team.studentsWithThreshold}/${team.totalStudents}`,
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

export default function Hooajaseinatabel() {
  const defaults = getDefaultSchoolYear();
  const [dateFrom, setDateFrom] = useState(defaults.from);
  const [dateTo, setDateTo] = useState(defaults.to);
  const [appliedFrom, setAppliedFrom] = useState(defaults.from);
  const [appliedTo, setAppliedTo] = useState(defaults.to);

  const { data, isLoading } = useQuery<YearlyReport>({
    queryKey: ["/api/yearly-report", appliedFrom, appliedTo],
    queryFn: () => fetch(`/api/yearly-report?date_from=${appliedFrom}&date_to=${appliedTo}`).then(r => r.json()),
  });

  const teams = data?.teamStats ?? [];
  const label = data ? dateRangeLabel(data.yearFrom, data.yearTo) : dateRangeLabel(appliedFrom, appliedTo);

  function applyDates() {
    setAppliedFrom(dateFrom);
    setAppliedTo(dateTo);
  }

  return (
    <>
      <style>{`
        @page { size: A4 landscape; margin: 10mm; }
        @media print {
          nav, header, .no-print { display: none !important; }
          body, html { background: white !important; overflow: visible !important; height: auto !important; max-height: none !important; }
          div, main, section, article { overflow: visible !important; height: auto !important; max-height: none !important; }
          .print-page { padding: 0 !important; max-width: 100% !important; box-sizing: border-box; }
          .print-header { display: flex !important; }
          table { font-size: 10px !important; }
          th, td { padding: 4px 6px !important; }
          .table-wrapper { overflow: visible !important; }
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
            <p className="text-sm text-muted-foreground">Hooaja seinatabel: {label}</p>
          </div>
        </div>

        {/* Screen header */}
        <div className="no-print flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Hooaja seinatabel</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {label} – kõigi klasside tulemused kõrvuti – prindiks maastikrežiimis A4
            </p>
          </div>
          <Button onClick={() => window.print()} className="gap-2" data-testid="button-print">
            <Printer className="w-4 h-4" />
            Prindi
          </Button>
        </div>

        {/* Date range picker */}
        <div className="no-print flex items-center gap-2 flex-wrap bg-muted/40 rounded-lg px-4 py-3">
          <span className="text-sm font-medium text-foreground">Periood:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="border border-border rounded px-2 py-1 text-sm bg-background"
            data-testid="input-date-from"
          />
          <span className="text-muted-foreground text-sm">–</span>
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="border border-border rounded px-2 py-1 text-sm bg-background"
            data-testid="input-date-to"
          />
          <Button size="sm" onClick={applyDates} data-testid="button-load-data">
            Lae andmed
          </Button>
        </div>

        {/* Navigation links */}
        <div className="no-print flex flex-wrap gap-2 text-sm">
          <Link href="/hooajakokkuvote">
            <Button variant="outline" size="sm" data-testid="link-hooajakokkuvote">Hooaja kaardivaade</Button>
          </Link>
          <Link href="/seinatabel">
            <Button variant="outline" size="sm" data-testid="link-seinatabel">Kuu seinatabel</Button>
          </Link>
          <Link href="/kuukokkuvote">
            <Button variant="outline" size="sm" data-testid="link-kuukokkuvote">Kuu kaardivaade</Button>
          </Link>
        </div>

        {/* Pivot table */}
        <div className="overflow-x-auto rounded-lg border border-border table-wrapper">
          <table className="w-full text-sm border-collapse" data-testid="table-hooajaseinatabel">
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
                  <td className="py-3 px-4 border-r border-border">
                    <div className="font-medium text-foreground text-sm">{row.label}</div>
                    {row.sub && (
                      <div className="text-xs text-muted-foreground mt-0.5">{row.sub}</div>
                    )}
                  </td>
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
              Sellel perioodil ei ole ühtegi tiimi andmeid
            </div>
          )}
        </div>

        {/* Kõigi km edetabel */}
        {!isLoading && (data?.topKmSchool?.length ?? 0) > 0 && (() => {
          const all = data!.topKmSchool;
          const half = Math.ceil(all.length / 2);
          const leftItems = all.slice(0, half);
          const rightItems = all.slice(half);

          function KmRow({ s, rank }: { s: { name: string; team: string; km: number }; rank: number }) {
            return (
              <tr className={rank % 2 === 0 ? "bg-muted/20" : ""} data-testid={`row-topkm-${rank - 1}`}>
                <td className="py-1 px-2 font-semibold text-muted-foreground w-7">{rank}.</td>
                <td className="py-1 px-2 font-medium text-foreground">{s.name}</td>
                <td className="py-1 px-2 text-muted-foreground text-xs">{s.team}</td>
                <td className="py-1 px-2 font-bold text-right text-foreground whitespace-nowrap">
                  {s.km.toLocaleString("et-EE")} km
                </td>
              </tr>
            );
          }

          return (
            <div className="mt-2" data-testid="section-bottom">
              <h2 className="font-bold text-sm mb-2 text-foreground border-b border-border pb-1">
                Kilomeetrid – {label}
              </h2>
              <div className="grid grid-cols-2 gap-x-4" data-testid="section-top-km">
                <table className="w-full text-xs">
                  <tbody>
                    {leftItems.map((s, i) => (
                      <KmRow key={i} s={s} rank={i + 1} />
                    ))}
                  </tbody>
                </table>
                <table className="w-full text-xs">
                  <tbody>
                    {rightItems.map((s, i) => (
                      <KmRow key={i} s={s} rank={half + i + 1} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        <div className="hidden print:block text-center text-sm text-muted-foreground mt-2">
          {label} · Pöide Kool
        </div>
      </div>
    </>
  );
}
