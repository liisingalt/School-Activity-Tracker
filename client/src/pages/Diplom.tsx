import { useEffect } from "react";
import { useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, Heart } from "lucide-react";

const MONTH_NAMES_EST = [
  "Jaanuar", "Veebruar", "Märts", "Aprill", "Mai", "Juuni",
  "Juuli", "August", "September", "Oktoober", "November", "Detsember",
];

function monthLabel(param: string): string {
  const [y, m] = param.split("-").map(Number);
  return `${MONTH_NAMES_EST[m - 1]} ${y}`;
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
  studentsWithTenDays: number;
  teamStreak: number;
  personalBestNames: string[];
  personalBestDays: number;
  topKm: { name: string; km: number }[];
}

interface LotteryWinner {
  week_start: string;
  student_name: string;
  team_name: string;
  active_days: number;
}

interface MonthlyReport {
  month: string;
  teamStats: TeamStat[];
  lotteryWinners: LotteryWinner[];
}

export default function Diplom() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const teamId = params.get("team") ?? "";
  const month = params.get("month") ?? "";

  const { data, isLoading } = useQuery<MonthlyReport>({
    queryKey: ["/api/monthly-report", month],
    queryFn: () => fetch(`/api/monthly-report?month=${month}`).then(r => r.json()),
    enabled: !!month,
  });

  const team = data?.teamStats.find(t => t.id === teamId) ?? null;
  const lotteryWinners = (data?.lotteryWinners ?? []).filter(w => {
    return team ? w.team_name === team.name : false;
  });

  useEffect(() => {
    if (!isLoading && team) {
      const timer = setTimeout(() => {
        window.print();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isLoading, team]);

  const label = month ? monthLabel(month) : "";

  return (
    <>
      <style>{`
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          nav, header, .no-print { display: none !important; }
          body { background: white !important; font-size: 11pt; }
          .diplom-page { padding: 15mm !important; box-sizing: border-box; }
        }
        @media screen {
          .diplom-page {
            max-width: 210mm;
            margin: 0 auto;
            padding: 20px;
          }
        }
      `}</style>

      <div className="diplom-page min-h-screen bg-background">
        {/* Screen-only top bar */}
        <div className="no-print flex items-center justify-between mb-6 print:hidden">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Heart className="w-4 h-4 text-primary fill-primary" strokeWidth={0} />
            <span>Diplom – {label}</span>
          </div>
          <Button
            onClick={() => window.print()}
            className="gap-2"
            data-testid="button-print-diplom"
          >
            <Printer className="w-4 h-4" />
            Prindi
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
              <p className="text-base text-muted-foreground font-medium ml-10">{label}</p>
              <h2 className="text-3xl font-extrabold text-foreground mt-3" data-testid="diplom-team-name">
                {team.name}
              </h2>
              {team.totalStudents > 0 && (
                <p className="text-sm text-muted-foreground mt-0.5">{team.totalStudents} liiget</p>
              )}
            </div>

            {/* Sections */}
            <div className="grid grid-cols-2 gap-6">
              {/* Mitmekesisus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-purple-700 mb-1">Mitmekesisus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="diplom-diversity">{team.diversity}</span>
                  <span className="text-base text-muted-foreground">uut liikumisviisi</span>
                </div>
                {team.newActivityNames.length > 0 && (
                  <p className="text-sm text-foreground mt-1">
                    {team.newActivityNames.join(", ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Mitu uut liikumisviisi tuli tiimist selle kuu jooksul esmakordselt kirja.
                </p>
              </div>

              {/* Kaasatus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-700 mb-1">Kaasatus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="diplom-engagement">{team.engagementPct}%</span>
                  <span className="text-base text-muted-foreground">({team.studentsWithTenDays}/{team.totalStudents})</span>
                </div>
                <p className="text-xs text-muted-foreground italic mt-2">
                  Protsent liikmetest oli aktiivne vähemalt 10 päeval kuus.
                </p>
              </div>

              {/* Järjepidevus */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 mb-1">Järjepidevus</p>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-extrabold text-foreground" data-testid="diplom-streak">{team.teamStreak}</span>
                  <span className="text-base text-muted-foreground">päeva järjest (tiim)</span>
                </div>
                {team.personalBestNames.length > 0 && team.personalBestDays > 0 && (
                  <p className="text-sm text-foreground mt-1">
                    Isiklik rekord: <span className="font-semibold text-amber-700">{team.personalBestNames.join(", ")}</span>
                    {" – "}{team.personalBestDays} päeva järjest
                  </p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Pikim katkematu aktiivsuse jada – tiimi peale kokku ja parim isiklikult.
                </p>
              </div>

              {/* Top 3 km */}
              <div className="border border-border rounded-lg p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-green-700 mb-1">Top 3 km</p>
                {team.topKm.length > 0 ? (
                  <ol className="space-y-1 mt-1">
                    {team.topKm.map((s, idx) => (
                      <li key={s.name} className="flex items-baseline gap-2 text-sm">
                        <span className="text-xs text-muted-foreground w-4 text-right">{idx + 1}.</span>
                        <span className="font-semibold text-foreground">{s.name}</span>
                        <span className="text-muted-foreground">–</span>
                        <span className="font-bold text-green-700">{s.km.toLocaleString("et-EE")} km</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground italic mt-1">Kilomeetreid ei ole logitud</p>
                )}
                <p className="text-xs text-muted-foreground italic mt-2">
                  Selle kuu enim kilomeetreid logitud tiimi liikmed.
                </p>
              </div>
            </div>

            {/* Loosivõitjad */}
            <div className="border border-border rounded-lg p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground mb-2">Loosivõitjad – {label}</p>
              {lotteryWinners.length > 0 ? (
                <div className="space-y-1">
                  {lotteryWinners.map((w, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm py-1 border-b border-border last:border-0" data-testid={`diplom-lottery-${i}`}>
                      <span className="text-muted-foreground min-w-20">{formatWeekStart(w.week_start)}</span>
                      <span className="font-semibold text-foreground">{w.student_name}</span>
                      <span className="text-muted-foreground">– {w.active_days} päeva nädalas</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">Sellel kuul ei ole loosivõitjaid kirja pandud.</p>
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
