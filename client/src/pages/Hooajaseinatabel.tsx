import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer } from "lucide-react";
import { Link } from "wouter";

function formatWeek(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00");
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  const fmt = (dt: Date) => `${dt.getDate()}.${dt.getMonth() + 1}`;
  return `${fmt(d)}–${fmt(end)}`;
}

function yearLabel(yearFrom: string, yearTo: string): string {
  if (!yearFrom || !yearTo) return "";
  return `${yearFrom.slice(0, 4)}/${yearTo.slice(0, 4)}`;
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

function getCellValue(team: TeamStat, key: string): { main: string; sub?: string } {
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
          }
        : { main: "—" };
    default:
      return { main: "—" };
  }
}

export default function Hooajaseinatabel() {
  const { data, isLoading } = useQuery<YearlyReport>({
    queryKey: ["/api/yearly-report"],
    queryFn: () => fetch("/api/yearly-report").then(r => r.json()),
  });

  const teams = data?.teamStats.filter(
    t => t.teamStreak > 0 || t.personalBestDays > 0 || t.topKm.length > 0 || t.studentsWithThreshold > 0 || t.diversity > 0
  ) ?? [];

  const hasBottomData = (data?.topKmSchool?.length ?? 0) > 0 || (data?.lotteryWinners?.length ?? 0) > 0;
  const label = data ? yearLabel(data.yearFrom, data.yearTo) : "";

  return (
    <>
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          nav, header, .no-print { display: none !important; }
          body { background: white !important; }
          .print-page { padding: 10mm !important; max-width: 100% !important; box-sizing: border-box; }
          .print-header { display: flex !important; }
          table { font-size: 10px !important; }
          th, td { padding: 4px 6px !important; }
          .bottom-sections { margin-top: 6mm !important; }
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
              Õppeaasta {label} – kõigi klasside tulemused kõrvuti – prindiks maastikrežiimis A4
            </p>
          </div>
          <Button onClick={() => window.print()} className="gap-2" data-testid="button-print">
            <Printer className="w-4 h-4" />
            Prindi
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
        <div className="overflow-x-auto rounded-lg border border-border">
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
                          </td>
                        );
                      })}
                </tr>
              ))}
            </tbody>
          </table>

          {!isLoading && teams.length === 0 && (
            <div className="py-12 text-center text-muted-foreground text-sm italic">
              Sellel õppeaastal ei ole ühtegi tiimi andmeid
            </div>
          )}
        </div>

        {/* Top 10 km + Loosi võitjad */}
        {!isLoading && hasBottomData && (
          <div className="bottom-sections grid grid-cols-2 gap-6 mt-2" data-testid="section-bottom">

            {(data?.topKmSchool?.length ?? 0) > 0 && (
              <div data-testid="section-top-km">
                <h2 className="font-bold text-sm mb-2 text-foreground border-b border-border pb-1">
                  Kogu kooli top 10 km – õppeaasta {label}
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

            {(data?.lotteryWinners?.length ?? 0) > 0 && (
              <div data-testid="section-lottery">
                <h2 className="font-bold text-sm mb-2 text-foreground border-b border-border pb-1">
                  Loosi võitjad – õppeaasta {label}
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

        <div className="hidden print:block text-center text-sm text-muted-foreground mt-2">
          Õppeaasta {label} · Pöide Kool
        </div>
      </div>
    </>
  );
}
