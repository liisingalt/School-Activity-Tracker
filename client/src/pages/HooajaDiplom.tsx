import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, Heart } from "lucide-react";

function getDefaultSchoolYear(): { from: string; to: string } {
  const now = new Date();
  const startYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${startYear}-09-01`, to: `${startYear + 1}-06-30` };
}

function dateRangeLabel(from: string, to: string): string {
  if (!from || !to) return "";
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (fm === 9 && fd === 1 && tm === 6 && td === 30) return `${fy}/${ty}`;
  return `${fd}.${fm}.${fy}–${td}.${tm}.${ty}`;
}

function formatWeekStart(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const months = ["jaan", "veebr", "märts", "apr", "mai", "juuni", "juuli", "aug", "sept", "okt", "nov", "dets"];
  return `${d.getDate()}. ${months[d.getMonth()]}`;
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
  allKm?: { name: string; km: number }[];
  totalKm?: number;
}

interface LotteryWinner {
  week_start: string;
  student_name: string;
  team_name: string;
  active_days: number;
}

interface YearlyReport {
  yearFrom: string;
  yearTo: string;
  teamStats: TeamStat[];
  lotteryWinners: LotteryWinner[];
  topKmSchool: { name: string; team: string; km: number }[];
}

export default function HooajaDiplom() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const teamId = params.get("team") ?? "";

  const defaults = getDefaultSchoolYear();
  const urlFrom = params.get("date_from") || defaults.from;
  const urlTo = params.get("date_to") || defaults.to;

  const [dateFrom, setDateFrom] = useState(urlFrom);
  const [dateTo, setDateTo] = useState(urlTo);
  const [appliedFrom, setAppliedFrom] = useState(urlFrom);
  const [appliedTo, setAppliedTo] = useState(urlTo);

  const { data, isLoading } = useQuery<YearlyReport>({
    queryKey: ["/api/yearly-report", appliedFrom, appliedTo],
    queryFn: () => fetch(`/api/yearly-report?date_from=${appliedFrom}&date_to=${appliedTo}`).then(r => r.json()),
  });

  const team = data?.teamStats.find(t => t.id === teamId) ?? null;
  const lotteryWinners = (data?.lotteryWinners ?? []).filter(w =>
    team ? w.team_name === team.name : false
  );
  const label = data ? dateRangeLabel(data.yearFrom, data.yearTo) : dateRangeLabel(appliedFrom, appliedTo);

  useEffect(() => {
    if (!isLoading && team) {
      const timer = setTimeout(() => window.print(), 400);
      return () => clearTimeout(timer);
    }
  }, [isLoading, team]);

  function applyDates() {
    setAppliedFrom(dateFrom);
    setAppliedTo(dateTo);
  }

  return (
    <>
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        @media print {
          nav, header, .no-print { display: none !important; }
          body { background: white !important; font-size: 11pt; }
          .diplom-page { padding: 15mm !important; box-sizing: border-box; }
        }
        @media screen {
          .diplom-page { max-width: 210mm; margin: 0 auto; padding: 20px; }
        }
      `}</style>

      <div className="diplom-page min-h-screen bg-background">
        {/* Screen-only top bar */}
        <div className="no-print flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Heart className="w-4 h-4 text-primary fill-primary" strokeWidth={0} />
            <span>Hooaja diplom – {label}</span>
          </div>
          <Button onClick={() => window.print()} className="gap-2" data-testid="button-print-hooajadiplom">
            <Printer className="w-4 h-4" />
            Prindi
          </Button>
        </div>

        {/* Date range picker */}
        <div className="no-print flex items-center gap-2 flex-wrap bg-muted/40 rounded-lg px-4 py-3 mb-6">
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

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
            <div className="space-y-6 mt-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          </div>
        ) : !team ? (
          <div className="text-center py-20">
            <p className="text-lg text-muted-foreground">Tiimi ei leitud.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="border-b-2 border-foreground pb-4 mb-2">
              <div className="flex items-center gap-3 mb-1">
                <Heart className="w-7 h-7 text-primary fill-primary" strokeWidth={0} />
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                  Pöide Kool – Liikumispunktid
                </h1>
              </div>
              <p className="text-base text-muted-foreground font-medium ml-10">
                {label}
              </p>
              <h2 className="text-3xl font-extrabold text-foreground mt-3" data-testid="hooajadiplom-team-name">
                {team.name}
              </h2>
              {team.totalStudents > 0 && (
                <p className="text-sm text-muted-foreground mt-0.5">{team.totalStudents} liiget</p>
              )}
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-6">
              {/* Mitmekesisus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-purple-700 mb-1">Mitmekesisus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="hooajadiplom-diversity">{team.diversity}</span>
                  <span className="text-base text-muted-foreground">uut liikumisviisi</span>
                </div>
                {team.newActivityNames.length > 0 && (
                  <p className="text-sm text-foreground mt-1">
                    {team.newActivityNames.join(", ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Mitu uut liikumisviisi tuli tiimist sel perioodil esmakordselt kirja.
                </p>
              </div>

              {/* Kilomeetrid */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-green-700 mb-1">Kilomeetrid</p>
                {(team.allKm ?? team.topKm).length > 0 ? (
                  <>
                    <ol className="space-y-1 mt-1">
                      {(team.allKm ?? team.topKm).map((s, idx) => (
                        <li key={s.name} className="flex items-baseline gap-2 text-sm">
                          <span className="text-xs text-muted-foreground w-4 text-right">{idx + 1}.</span>
                          <span className="font-semibold text-foreground">{s.name}</span>
                          <span className="text-muted-foreground">–</span>
                          <span className="font-bold text-green-700">{s.km.toLocaleString("et-EE")} km</span>
                        </li>
                      ))}
                    </ol>
                    {team.totalKm != null && (
                      <div className="mt-2 pt-2 border-t border-border flex justify-between text-sm">
                        <span className="text-muted-foreground">Kokku</span>
                        <span className="font-bold text-foreground">{team.totalKm.toLocaleString("et-EE")} km</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground italic mt-1">Kilomeetreid ei ole logitud</p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Kõik tiimi liikmed, kes sel perioodil kilomeetreid logisid.
                </p>
              </div>

              {/* Järjepidevus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 mb-1">Järjepidevus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="hooajadiplom-streak">{team.teamStreak}</span>
                  <span className="text-base text-muted-foreground">päeva järjest (tiim)</span>
                </div>
                {team.personalBestNames.length > 0 && team.personalBestDays > 0 && (
                  <p className="text-sm text-foreground mt-1">
                    Isiklik rekord:{" "}
                    <span className="font-semibold text-amber-700">{team.personalBestNames.join(", ")}</span>
                    {" – "}{team.personalBestDays} päeva järjest
                  </p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Pikim katkematu aktiivsuse jada – tiimi peale kokku ja parim isiklikult.
                </p>
              </div>

              {/* Kaasatus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-700 mb-1">Kaasatus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="hooajadiplom-engagement">{team.engagementPct}%</span>
                  <span className="text-base text-muted-foreground">({team.studentsWithThreshold}/{team.totalStudents})</span>
                </div>
                <p className="text-xs text-muted-foreground italic mt-2">
                  Protsent liikmetest oli aktiivne vähemalt 50 päeval perioodil.
                </p>
              </div>
            </div>

            {/* Loosivõitjad */}
            <div className="border border-border rounded-lg p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground mb-2">
                Loosivõitjad – {label}
              </p>
              {lotteryWinners.length > 0 ? (
                <div className="space-y-1">
                  {lotteryWinners.map((w, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-sm py-1 border-b border-border last:border-0"
                      data-testid={`hooajadiplom-lottery-${i}`}
                    >
                      <span className="text-muted-foreground min-w-20">{formatWeekStart(w.week_start)}</span>
                      <span className="font-semibold text-foreground">{w.student_name}</span>
                      <span className="text-muted-foreground">– {w.active_days} päeva nädalas</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  Sellel perioodil ei ole loosivõitjaid kirja pandud.
                </p>
              )}
              <p className="text-xs text-muted-foreground italic mt-2">
                Igal nädalal loositakse auhind nende hulgast, kes olid aktiivsed vähemalt 3 päeval nädalas.
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
