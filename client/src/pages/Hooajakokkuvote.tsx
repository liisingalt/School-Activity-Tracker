import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, Heart, FileText } from "lucide-react";
import { Link } from "wouter";

function getDefaultSchoolYear(): { from: string; to: string } {
  const now = new Date();
  const startYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${startYear}-09-01`, to: `${startYear + 1}-06-30` };
}

function formatWeekStart(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const months = ["jaan", "veebr", "märts", "apr", "mai", "juuni", "juuli", "aug", "sept", "okt", "nov", "dets"];
  return `${d.getDate()}. ${months[d.getMonth()]}`;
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
  allKm: { name: string; km: number }[];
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

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs text-muted-foreground italic mb-1">{children}</p>
  );
}

function TeamCard({ team, appliedFrom, appliedTo }: { team: TeamStat; appliedFrom: string; appliedTo: string }) {
  const hasActivity = team.totalStudents > 0;

  function handlePrintDiplom() {
    window.open(
      `/hooajadiplom?team=${encodeURIComponent(team.id)}&date_from=${appliedFrom}&date_to=${appliedTo}`,
      "_blank"
    );
  }

  return (
    <Card className="break-inside-avoid team-card">
      <CardHeader className="pb-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-foreground">{team.name}</CardTitle>
            {team.totalStudents > 0 && (
              <p className="text-xs text-muted-foreground">{team.totalStudents} liiget registreeritud</p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintDiplom}
            className="no-print shrink-0 gap-1 text-xs"
            data-testid={`button-print-hooajadiplom-${team.id}`}
          >
            <FileText className="w-3 h-3" />
            Prindi diplom
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pb-4 space-y-4">
        {!hasActivity ? (
          <p className="text-sm text-muted-foreground italic">Andmed puuduvad</p>
        ) : (
          <>
            {/* Mitmekesisus */}
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-purple-700 dark:text-purple-400">Mitmekesisus</span>
                <span className="text-xl font-bold text-foreground">{team.diversity}</span>
                <span className="text-xs text-muted-foreground">uut liikumisviisi</span>
              </div>
              <SectionLabel>Mitu uut liikumisviisi tuli tiimist sel perioodil esmakordselt kirja</SectionLabel>
              {team.newActivityNames.length > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {team.newActivityNames.slice(0, 5).join(", ")}{team.newActivityNames.length > 5 ? ` ja veel ${team.newActivityNames.length - 5}` : ""}
                </p>
              )}
              {team.diversity === 0 && (
                <p className="text-xs text-muted-foreground mt-0.5 italic">Seekord ei lisatud uusi liikumisviise</p>
              )}
            </div>

            {/* Kaasatus */}
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-blue-700 dark:text-blue-400">Kaasatus</span>
                <span className="text-xl font-bold text-foreground">{team.engagementPct}%</span>
                <span className="text-xs text-muted-foreground">({team.studentsWithThreshold}/{team.totalStudents})</span>
              </div>
              <SectionLabel>Mitu % liikmetest oli aktiivne vähemalt 50 päeval perioodil</SectionLabel>
            </div>

            {/* Järjepidevus */}
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-amber-700 dark:text-amber-400">Järjepidevus</span>
                <span className="text-xl font-bold text-foreground">{team.teamStreak}</span>
                <span className="text-xs text-muted-foreground">päeva järjest (tiim)</span>
              </div>
              <SectionLabel>Pikim katkematu aktiivsuse jada – tiimi peale kokku ja parim isiklikult</SectionLabel>
              {team.personalBestNames.length > 0 && team.personalBestDays > 0 && (
                <p className="text-xs text-foreground font-medium mt-0.5">
                  Isiklik rekord: <span className="text-amber-700 dark:text-amber-400">{team.personalBestNames.join(", ")}</span>
                  {" – "}{team.personalBestDays} päeva järjest
                </p>
              )}
              {team.teamStreak === 0 && (
                <p className="text-xs text-muted-foreground mt-0.5 italic">Perioodil puudusid järjestikused aktiivsuspäevad</p>
              )}
            </div>

            {/* Km kogujad */}
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-green-700 dark:text-green-400">Km kogujad</span>
              </div>
              <SectionLabel>Perioodil kaugemale läinud tiimi liikmed (km logitud)</SectionLabel>
              {team.allKm.length > 0 ? (
                <>
                  <ol className="mt-0.5 space-y-0.5">
                    {team.allKm.map((s, idx) => (
                      <li key={s.name} className="text-sm flex items-baseline gap-1.5">
                        <span className="text-xs text-muted-foreground w-4 text-right">{idx + 1}.</span>
                        <span className="font-medium text-foreground">{s.name}</span>
                        <span className="text-muted-foreground">–</span>
                        <span className="font-semibold text-green-700 dark:text-green-400">{s.km.toLocaleString("et-EE")} km</span>
                      </li>
                    ))}
                  </ol>
                  {team.totalKm !== undefined && (
                    <p className="text-xs text-muted-foreground mt-1 border-t border-border pt-1">
                      — Kokku: {team.totalKm.toLocaleString("et-EE")} km
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5 italic">Kilomeetreid ei ole logitud</p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function Hooajakokkuvote() {
  const defaults = getDefaultSchoolYear();
  const [dateFrom, setDateFrom] = useState(defaults.from);
  const [dateTo, setDateTo] = useState(defaults.to);
  const [appliedFrom, setAppliedFrom] = useState(defaults.from);
  const [appliedTo, setAppliedTo] = useState(defaults.to);

  const { data, isLoading } = useQuery<YearlyReport>({
    queryKey: ["/api/yearly-report", appliedFrom, appliedTo],
    queryFn: () => fetch(`/api/yearly-report?date_from=${appliedFrom}&date_to=${appliedTo}`).then(r => r.json()),
  });

  const label = data ? dateRangeLabel(data.yearFrom, data.yearTo) : dateRangeLabel(appliedFrom, appliedTo);

  function applyDates() {
    setAppliedFrom(dateFrom);
    setAppliedTo(dateTo);
  }

  return (
    <>
      <style>{`
        @page { margin: 15mm; }
        @media print {
          nav, header { display: none !important; }
          .no-print { display: none !important; }
          .print-header { display: flex !important; }
          body { background: white !important; }
          .print-page { padding: 0 !important; max-width: 100% !important; box-sizing: border-box; }
          .team-grid { display: block !important; }
          .team-card { break-after: page !important; page-break-after: always !important; margin-bottom: 0 !important; }
        }
        @media screen {
          .print-header { display: none; }
        }
      `}</style>

      <div className="print-page p-6 max-w-6xl mx-auto space-y-6">
        {/* Print-only header */}
        <div className="print-header items-center gap-3 mb-2">
          <Heart className="w-6 h-6 text-primary fill-primary" strokeWidth={0} />
          <div>
            <h1 className="text-xl font-bold">Pöide Kool – Liikumispunktid</h1>
            <p className="text-sm text-muted-foreground">Hooaja kokkuvõte: {label}</p>
          </div>
        </div>

        {/* Screen header */}
        <div className="no-print flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Hooaja kokkuvõte</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {label} – kõigi tiimide tulemused prindivalmis formaadis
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
          <Link href="/hooajaseinatabel">
            <Button variant="outline" size="sm" data-testid="link-hooajaseinatabel">Hooaja seinatabel</Button>
          </Link>
          <Link href="/seinatabel">
            <Button variant="outline" size="sm" data-testid="link-seinatabel">Kuu seinatabel</Button>
          </Link>
          <Link href="/kuukokkuvote">
            <Button variant="outline" size="sm" data-testid="link-kuukokkuvote">Kuu kaardivaade</Button>
          </Link>
        </div>

        {/* Print year label */}
        <div className="hidden print:block">
          <h2 className="text-xl font-bold text-center mb-4">{label}</h2>
        </div>

        {/* Team grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 team-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="pb-2 pt-4">
                  <Skeleton className="h-5 w-32" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {Array.from({ length: 4 }).map((_, j) => (
                    <Skeleton key={j} className="h-12 w-full" />
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 team-grid">
            {(data?.teamStats ?? []).map(team => (
              <TeamCard key={team.id} team={team} appliedFrom={appliedFrom} appliedTo={appliedTo} />
            ))}
          </div>
        )}

        {/* Lottery winners */}
        <div className="break-inside-avoid">
          <h2 className="text-base font-semibold text-foreground mb-1">
            Loosiauhinna võitjad – {label}
          </h2>
          <p className="text-xs text-muted-foreground italic mb-3">
            Loosiauhind – igal nädalal loositakse auhind nende hulgast, kes olid aktiivne vähemalt 3 päeval nädalas
          </p>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : data?.lotteryWinners && data.lotteryWinners.length > 0 ? (
            <div className="space-y-1">
              {data.lotteryWinners.map((w, i) => (
                <div
                  key={i}
                  className="py-1.5 border-b border-border last:border-0 text-sm"
                  data-testid={`lottery-winner-${i}`}
                >
                  <span className="text-muted-foreground">{formatWeekStart(w.week_start)} – </span>
                  <span className="font-medium text-foreground">{w.student_name}</span>
                  <span className="text-muted-foreground"> ({w.active_days} aktiivsuspäeva nädalas)</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              Sellel perioodil ei ole loosivõitjaid kirja pandud.
            </p>
          )}
        </div>

        {/* School-wide top km */}
        {(data?.topKmSchool?.length ?? 0) > 0 && (
          <div className="break-inside-avoid">
            <h2 className="text-base font-semibold text-foreground mb-1">
              Kogu kooli top 10 km – {label}
            </h2>
            <p className="text-xs text-muted-foreground italic mb-3">
              Kõige rohkem kilomeetreid logitud aktiivsed õpilased perioodil
            </p>
            <ol className="space-y-1">
              {data!.topKmSchool.map((s, i) => (
                <li
                  key={i}
                  className="text-sm flex items-baseline gap-2 py-1 border-b border-border last:border-0"
                  data-testid={`topkm-school-${i}`}
                >
                  <span className="text-xs text-muted-foreground w-5 text-right shrink-0">{i + 1}.</span>
                  <span className="font-medium text-foreground">{s.name}</span>
                  <span className="text-muted-foreground text-xs">({s.team})</span>
                  <span className="ml-auto font-semibold text-green-700 dark:text-green-400 whitespace-nowrap">
                    {s.km.toLocaleString("et-EE")} km
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </>
  );
}
