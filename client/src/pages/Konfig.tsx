import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, Code2, Settings2, Users, Trophy, Upload, Table, X, Loader2, Link2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Team {
  id: string;
  name: string;
  student_count: number;
}
interface Student {
  id: string;
  full_name: string;
  display_name: string;
  class_number: number;
  team_id: string;
  is_active: boolean;
}
interface ImportedStudent {
  full_name: string;
  display_name: string;
  class_number: number;
  team_name: string;
}

function escStr(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

const CLASS_TO_TEAM_NAME: Record<string, string> = {
  "1": "1.-2. klass", "2": "1.-2. klass",
  "3": "3.-4. klass", "4": "3.-4. klass",
  "5": "5.-6. klass", "6": "5.-6. klass",
  "7": "7.-8. klass", "8": "7.-8. klass",
  "9": "9. klass",
  "10": "Kooli töötaja (sh lasteaed)", "11": "Lapsevanem", "12": "Kogukonna liige",
  "kooli töötaja": "Kooli töötaja (sh lasteaed)", "õpetaja": "Kooli töötaja (sh lasteaed)", "õpetajad": "Kooli töötaja (sh lasteaed)",
  "lapsevanem": "Lapsevanem", "lapsevanemad": "Lapsevanem",
  "kogukonna liige": "Kogukonna liige", "kogukond": "Kogukonna liige",
};
const CLASS_TO_NUM: Record<string, number> = {
  "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  "10": 10, "kooli töötaja": 10, "õpetaja": 10, "õpetajad": 10,
  "11": 11, "lapsevanem": 11, "lapsevanemad": 11,
  "12": 12, "kogukonna liige": 12, "kogukond": 12,
};

function resolveTeamAndClass(raw: string): { teamName: string; classNum: number } {
  const key = raw.trim().toLowerCase().replace(/\. klass$/, "").replace(/\.klass$/, "");
  const teamName = CLASS_TO_TEAM_NAME[key] || CLASS_TO_TEAM_NAME[raw.trim()] || raw.trim() || "Tundmatu";
  const classNum = CLASS_TO_NUM[key] ?? CLASS_TO_NUM[raw.trim()] ?? 0;
  return { teamName, classNum };
}

function parseCSV(text: string): ImportedStudent[] {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];

  const header = lines[0].split(/[,;\t]/).map(h => h.trim().replace(/^["']|["']$/g, "").toLowerCase());
  const colKlass = header.findIndex(h => h.includes("klass") || h.includes("kategooria") || h.includes("class") || h.includes("category"));
  const colNimi = header.findIndex(h => h.includes("nimi") && !h.includes("kuva") && !h.includes("display"));
  const colKuvatav = header.findIndex(h => h.includes("kuvatav") || h.includes("display") || h.includes("nick"));

  if (colKlass === -1 || colNimi === -1) return [];

  const students: ImportedStudent[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/[,;\t]/).map(c => c.trim().replace(/^["']|["']$/g, ""));
    const klassRaw = cols[colKlass] || "";
    const nimiRaw = cols[colNimi] || "";
    const kuvatavRaw = colKuvatav >= 0 ? (cols[colKuvatav] || "") : "";

    if (!nimiRaw.trim()) continue;

    const { teamName, classNum } = resolveTeamAndClass(klassRaw);
    const displayName = kuvatavRaw.trim() || nimiRaw.trim().split(" ")[0];
    students.push({ full_name: nimiRaw.trim(), display_name: displayName, class_number: classNum, team_name: teamName });
  }
  return students;
}

export default function Konfig() {
  const { toast } = useToast();
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });

  const [schoolName, setSchoolName] = useState("Minu Kool");
  const [lotteryMin, setLotteryMin] = useState(3);
  const [engagementMin, setEngagementMin] = useState(10);
  const [adminPassword, setAdminPassword] = useState("kool2025");
  const [includeDbStudents, setIncludeDbStudents] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const [csvText, setCsvText] = useState("");
  const [sheetsUrl, setSheetsUrl] = useState("");
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [importedStudents, setImportedStudents] = useState<ImportedStudent[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeDbStudents = students.filter(s => s.is_active);

  function handleParseCsv() {
    const parsed = parseCSV(csvText);
    if (parsed.length === 0) {
      toast({ title: "Ei leidnud andmeid", description: "Veendu, et CSV-s on veerud: Klass/kategooria, Nimi", variant: "destructive" });
      return;
    }
    setImportedStudents(parsed);
    toast({ title: `Loetud ${parsed.length} õpilast` });
  }

  async function handleFetchSheets() {
    if (!sheetsUrl.trim()) return;
    setSheetsLoading(true);
    try {
      const resp = await fetch("/api/fetch-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sheetsUrl }),
      });
      if (!resp.ok) throw new Error("Viga");
      const { csv } = await resp.json();
      setCsvText(csv);
      const parsed = parseCSV(csv);
      setImportedStudents(parsed);
      toast({ title: `Loetud ${parsed.length} õpilast Google Sheetist` });
    } catch {
      toast({ title: "Viga Google Sheeti laadimisel", variant: "destructive" });
    } finally {
      setSheetsLoading(false);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result as string;
      setCsvText(text);
      const parsed = parseCSV(text);
      setImportedStudents(parsed);
      toast({ title: `Loetud ${parsed.length} õpilast failist` });
    };
    reader.readAsText(file, "UTF-8");
  }

  function getTeamsForSeed(): { name: string; students: ImportedStudent[] }[] {
    const allStudents: ImportedStudent[] = [];

    if (includeDbStudents) {
      activeDbStudents.forEach(s => {
        const team = teams.find(t => t.id === s.team_id);
        if (team) allStudents.push({ full_name: s.full_name, display_name: s.display_name, class_number: s.class_number, team_name: team.name });
      });
    }

    importedStudents.forEach(s => allStudents.push(s));

    const teamNames = [...new Set([...teams.map(t => t.name), ...importedStudents.map(s => s.team_name)])];

    return teamNames.map(name => ({
      name,
      students: allStudents.filter(s => s.team_name === name),
    }));
  }

  function generateSeedTs() {
    const seedTeams = getTeamsForSeed();
    const teamBlocks = seedTeams.map(team => {
      const studentLines = team.students
        .map(s => `        { full_name: "${escStr(s.full_name)}", display_name: "${escStr(s.display_name)}", class_number: ${s.class_number} },`)
        .join("\n");
      return `    {
      name: "${escStr(team.name)}",
      student_count: ${team.students.length},
      students: [
${studentLines}
      ],
    },`;
    });

    return `import { storage } from "./storage";
import { db } from "./db";
import { activity_logs, students, settings } from "@shared/schema";
import { eq } from "drizzle-orm";

// ============================================================
// KOOLI KONFIGURATSIOON: ${escStr(schoolName)}
// ============================================================

const SEED_DATA = {
  teams: [
${teamBlocks.join("\n")}
  ],
};

async function runMigrations() {
  // Lisa siia tulevased migratsioonid
}

export async function seedDatabase() {
  const seeded = await storage.isSeeded();
  if (seeded) {
    console.log("Database already seeded, skipping...");
    await runMigrations();
    return;
  }

  console.log("Seeding database...");

  for (const teamData of SEED_DATA.teams) {
    const team = await storage.createTeam({
      name: teamData.name,
      student_count: teamData.student_count,
    });

    for (const studentData of teamData.students) {
      await storage.createStudent({
        team_id: team.id,
        full_name: studentData.full_name,
        display_name: studentData.display_name,
        class_number: studentData.class_number,
        is_active: true,
      });
    }
  }

  console.log("Database seeded successfully!");
}
`;
  }

  function generateRulesTs() {
    return `// ============================================================
// REEGLID: ${escStr(schoolName)}
// Muuda need väärtused vastavalt oma koolile
// Fail: server/routes.ts
// ============================================================

// Loosikandidaatide miinimumpunktid nädalas
// Otsing: ">= 3" (loosikandidaadi filter)
// Muuda 3 → ${lotteryMin}

// Kaasatuse künnis kuus (Kaasatuse karika arvutus)
// Otsing: ">= 10" (kaasatuse filter)
// Muuda 10 → ${engagementMin}

// Administraatori vaikeparool
// Otsing: "poide2025"
// Muuda → "${escStr(adminPassword)}"
`;
  }

  function generateEnvExample() {
    return `# Replit → Tools → Secrets
SESSION_SECRET=mingi-juhuslik-pikk-string-siin

# DATABASE_URL seadistatakse Replit poolt automaatselt
`;
  }

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      toast({ title: "Kopeeritud!" });
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const importedByTeam = importedStudents.reduce<Record<string, number>>((acc, s) => {
    acc[s.team_name] = (acc[s.team_name] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Code2 className="w-6 h-6" />
          Uue projekti konfiguraator
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Genereeri seed.ts kood uue kooli Repliti projekti jaoks
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings2 className="w-4 h-4" />
            Kooli seaded
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Kooli nimi</label>
            <Input value={schoolName} onChange={e => setSchoolName(e.target.value)} placeholder="Tallinna Kesklinna Kool" data-testid="input-school-name" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Admini vaikeparool</label>
            <Input value={adminPassword} onChange={e => setAdminPassword(e.target.value)} placeholder="kool2025" data-testid="input-admin-password" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Loosikandidaadi miinimum (p/nädalas)</label>
            <Input type="number" min={1} max={20} value={lotteryMin} onChange={e => setLotteryMin(parseInt(e.target.value) || 3)} data-testid="input-lottery-min" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Kaasatuse künnis (p/kuus)</label>
            <Input type="number" min={1} max={31} value={engagementMin} onChange={e => setEngagementMin(parseInt(e.target.value) || 10)} data-testid="input-engagement-min" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Impordi õpilased CSV-st või Google Sheetist
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Vajalikud veerud: <strong>Klass/kategooria</strong>, <strong>Nimi</strong> (ja valikuliselt <strong>Kuvatav nimi</strong>)
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Google Sheets URL (avalik leht)"
              value={sheetsUrl}
              onChange={e => setSheetsUrl(e.target.value)}
              data-testid="input-sheets-url"
            />
            <Button variant="outline" onClick={handleFetchSheets} disabled={sheetsLoading || !sheetsUrl.trim()} data-testid="button-fetch-sheets">
              {sheetsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
            </Button>
          </div>

          <div className="relative">
            <Textarea
              placeholder={"Kleebi siia CSV sisu:\nKlass/kategooria,Nimi,Kuvatav nimi\n1. klass,Mari Mets,Mari\n2. klass,Jaan Tamm,Jaan\nLapsevanem,Anna Vanem,Anna"}
              value={csvText}
              onChange={e => setCsvText(e.target.value)}
              className="font-mono text-xs h-36 resize-none"
              data-testid="textarea-csv-input"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} data-testid="button-upload-file">
              <Upload className="w-4 h-4 mr-1" /> Laadi CSV fail üles
            </Button>
            <input ref={fileInputRef} type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={handleFileUpload} />
            <Button size="sm" onClick={handleParseCsv} disabled={!csvText.trim()} data-testid="button-parse-csv">
              <Table className="w-4 h-4 mr-1" /> Parsi CSV
            </Button>
            {importedStudents.length > 0 && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { setImportedStudents([]); setCsvText(""); }} data-testid="button-clear-import">
                <X className="w-4 h-4 mr-1" /> Tühista import
              </Button>
            )}
          </div>

          {importedStudents.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {Object.entries(importedByTeam).map(([team, count]) => (
                  <Badge key={team} variant="secondary" className="text-xs" data-testid={`badge-imported-team-${team}`}>
                    {team} · {count}
                  </Badge>
                ))}
                <Badge className="text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                  Kokku {importedStudents.length} õpilast
                </Badge>
              </div>
              <div className="border rounded-md overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Klass</th>
                      <th className="text-left px-3 py-2 font-medium">Täisnimi</th>
                      <th className="text-left px-3 py-2 font-medium">Kuvatav nimi</th>
                      <th className="text-left px-3 py-2 font-medium">Tiim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importedStudents.map((s, i) => (
                      <tr key={i} className="border-t" data-testid={`row-imported-${i}`}>
                        <td className="px-3 py-1.5">{s.class_number}</td>
                        <td className="px-3 py-1.5">{s.full_name}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{s.display_name}</td>
                        <td className="px-3 py-1.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{s.team_name}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="w-4 h-4" />
            Praegused tiimid andmebaasist ({teams.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {teams.map(team => {
              const count = activeDbStudents.filter(s => s.team_id === team.id).length;
              return (
                <Badge key={team.id} variant="secondary" className="text-xs" data-testid={`badge-team-${team.id}`}>
                  {team.name} · {count} õpilast
                </Badge>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <input type="checkbox" id="include-db-students" checked={includeDbStudents} onChange={e => setIncludeDbStudents(e.target.checked)} className="w-4 h-4" data-testid="checkbox-include-students" />
            <label htmlFor="include-db-students" className="text-sm">
              Lisa praegused andmebaasi õpilased ({activeDbStudents.length}) seed.ts-i
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Code2 className="w-4 h-4" />
                1. server/seed.ts
              </h2>
              <p className="text-xs text-muted-foreground">
                Asenda uues projektis olemasolev seed.ts selle failiga
                {importedStudents.length > 0 && <span className="text-green-600 dark:text-green-400 ml-1">· sisaldab {importedStudents.length} imporditud õpilast</span>}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopy(generateSeedTs(), "seed")} data-testid="button-copy-seed">
              {copied === "seed" ? <Check className="w-4 h-4 mr-1 text-green-600" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied === "seed" ? "Kopeeritud!" : "Kopeeri"}
            </Button>
          </div>
          <Textarea readOnly value={generateSeedTs()} className="font-mono text-xs h-64 resize-none bg-muted" data-testid="textarea-seed-code" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Trophy className="w-4 h-4" />
                2. Reeglite muutmise juhend (server/routes.ts)
              </h2>
              <p className="text-xs text-muted-foreground">Otsi ja muuda need väärtused routes.ts-is</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopy(generateRulesTs(), "rules")} data-testid="button-copy-rules">
              {copied === "rules" ? <Check className="w-4 h-4 mr-1 text-green-600" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied === "rules" ? "Kopeeritud!" : "Kopeeri"}
            </Button>
          </div>
          <Textarea readOnly value={generateRulesTs()} className="font-mono text-xs h-40 resize-none bg-muted" data-testid="textarea-rules-code" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold">3. Secrets (Replit → Tools → Secrets)</h2>
              <p className="text-xs text-muted-foreground">Lisa need saladused uues Replitis</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopy(generateEnvExample(), "env")} data-testid="button-copy-env">
              {copied === "env" ? <Check className="w-4 h-4 mr-1 text-green-600" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied === "env" ? "Kopeeritud!" : "Kopeeri"}
            </Button>
          </div>
          <Textarea readOnly value={generateEnvExample()} className="font-mono text-xs h-20 resize-none bg-muted" data-testid="textarea-env-code" />
        </div>
      </div>

      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20">
        <CardContent className="pt-4 pb-3">
          <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-400 mb-2">Sammud uue projekti seadistamiseks</h3>
          <ol className="text-xs text-amber-700 dark:text-amber-500 space-y-1 list-decimal list-inside">
            <li>Tee <strong>Fork</strong> sellest Repliti projektist (3 punkti → Fork)</li>
            <li>Asenda uues projektis <strong>server/seed.ts</strong> genereeritud koodiga</li>
            <li>Muuda <strong>server/routes.ts</strong>-is reeglid vastavalt juhenditele</li>
            <li>Lisa <strong>Secrets</strong> alla SESSION_SECRET</li>
            <li>Loo <strong>uus PostgreSQL andmebaas</strong> (Tools → Database)</li>
            <li>Käivita projekt — andmebaas seeditakse automaatselt</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
