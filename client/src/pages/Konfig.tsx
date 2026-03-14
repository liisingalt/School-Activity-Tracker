import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, Code2, Settings2, Users, Trophy } from "lucide-react";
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

function escStr(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export default function Konfig() {
  const { toast } = useToast();
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });

  const [schoolName, setSchoolName] = useState("Minu Kool");
  const [lotteryMin, setLotteryMin] = useState(3);
  const [engagementMin, setEngagementMin] = useState(10);
  const [adminPassword, setAdminPassword] = useState("kool2025");
  const [includeStudents, setIncludeStudents] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const activeStudents = students.filter(s => s.is_active);

  function generateSeedTs() {
    const teamBlocks = teams.map(team => {
      const teamStudents = includeStudents
        ? activeStudents.filter(s => s.team_id === team.id)
        : [];
      const studentLines = teamStudents
        .map(s => `        { full_name: "${escStr(s.full_name)}", display_name: "${escStr(s.display_name)}", class_number: ${s.class_number} },`)
        .join("\n");
      return `    {
      name: "${escStr(team.name)}",
      student_count: ${team.student_count},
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
// Muuda SEED_DATA oma kooli andmetega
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
// Otsing: "weekPointsByStudent[s.id] || 0) >= 3"
// Muuda 3 → ${lotteryMin}
const LOTTERY_MIN_POINTS = ${lotteryMin};

// Kaasatuse künnise miinimumpunktid kuus (Järjepidevuse karika arvutus)
// Otsing: "p >= 10"
// Muuda 10 → ${engagementMin}
const ENGAGEMENT_MIN_POINTS = ${engagementMin};

// Administraatori parool (server/routes.ts → POST /api/login)
// Otsing: admin_password
// Vaikimisi seadistatav: settings tabelis key="admin_password"
// Esmane vaikeväärtus: "${escStr(adminPassword)}"
// Muuda server/routes.ts-is: || "poide2025" → || "${escStr(adminPassword)}"
`;
  }

  function generateEnvExample() {
    return `# .env või Replit Secrets
SESSION_SECRET=mingi-juhuslik-pikk-string-siin

# Andmebaas luuakse Replitis automaatselt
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

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Code2 className="w-6 h-6" />
          Uue projekti konfiguraator
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Genereeri kood, mille saad kopeerida uude Repliti projekti teise kooli jaoks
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
            <Input value={schoolName} onChange={e => setSchoolName(e.target.value)} placeholder="Näit. Tallinna Kesklinna Kool" data-testid="input-school-name" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Admini vaikeparool</label>
            <Input value={adminPassword} onChange={e => setAdminPassword(e.target.value)} placeholder="kool2025" data-testid="input-admin-password" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Loosikandidaadi miinimum (punkti nädalas)</label>
            <Input type="number" min={1} max={20} value={lotteryMin} onChange={e => setLotteryMin(parseInt(e.target.value) || 3)} data-testid="input-lottery-min" />
            <p className="text-xs text-muted-foreground">Praegu: ≥{lotteryMin}p nädalas → loosikandidaat</p>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Kaasatuse künnis (punkti kuus)</label>
            <Input type="number" min={1} max={31} value={engagementMin} onChange={e => setEngagementMin(parseInt(e.target.value) || 10)} data-testid="input-engagement-min" />
            <p className="text-xs text-muted-foreground">Praegu: ≥{engagementMin}p kuus → kaasatud</p>
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <input type="checkbox" id="include-students" checked={includeStudents} onChange={e => setIncludeStudents(e.target.checked)} className="w-4 h-4" data-testid="checkbox-include-students" />
            <label htmlFor="include-students" className="text-sm">
              Lisa praegused õpilased seed.ts-i ({activeStudents.length} aktiivset õpilast)
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="w-4 h-4" />
            Praegused tiimid ({teams.length})
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Need tiimid lähevad genereeritud seed.ts-i. Muuda neid /tiimid lehel.
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {teams.map(team => {
              const count = activeStudents.filter(s => s.team_id === team.id).length;
              return (
                <Badge key={team.id} variant="secondary" className="text-xs" data-testid={`badge-team-${team.id}`}>
                  {team.name} · {count} õpilast
                </Badge>
              );
            })}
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
              <p className="text-xs text-muted-foreground">Asenda uues projektis olemasolev seed.ts selle failiga</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopy(generateSeedTs(), "seed")} data-testid="button-copy-seed">
              {copied === "seed" ? <Check className="w-4 h-4 mr-1 text-green-600" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied === "seed" ? "Kopeeritud!" : "Kopeeri"}
            </Button>
          </div>
          <Textarea
            readOnly
            value={generateSeedTs()}
            className="font-mono text-xs h-64 resize-none bg-muted"
            data-testid="textarea-seed-code"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Trophy className="w-4 h-4" />
                2. Reeglite muutmise juhend (server/routes.ts)
              </h2>
              <p className="text-xs text-muted-foreground">Otsi ja muuda need väärtused routes.ts-is vastavalt</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopy(generateRulesTs(), "rules")} data-testid="button-copy-rules">
              {copied === "rules" ? <Check className="w-4 h-4 mr-1 text-green-600" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied === "rules" ? "Kopeeritud!" : "Kopeeri"}
            </Button>
          </div>
          <Textarea
            readOnly
            value={generateRulesTs()}
            className="font-mono text-xs h-48 resize-none bg-muted"
            data-testid="textarea-rules-code"
          />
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
          <Textarea
            readOnly
            value={generateEnvExample()}
            className="font-mono text-xs h-24 resize-none bg-muted"
            data-testid="textarea-env-code"
          />
        </div>
      </div>

      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20">
        <CardContent className="pt-4 pb-3">
          <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-400 mb-2">Sammud uue projekti seadistamiseks</h3>
          <ol className="text-xs text-amber-700 dark:text-amber-500 space-y-1 list-decimal list-inside">
            <li>Tee <strong>Fork</strong> sellest Repliti projektist (3 punkti → Fork)</li>
            <li>Asenda uues projektis <strong>server/seed.ts</strong> ülaltoodud koodiga</li>
            <li>Muuda <strong>server/routes.ts</strong>-is reeglid vastavalt juhenditele</li>
            <li>Lisa <strong>Secrets</strong> alla SESSION_SECRET (pikk juhuslik tekst)</li>
            <li>Loo <strong>uus PostgreSQL andmebaas</strong> (Tools → Database)</li>
            <li>Käivita projekt — andmebaas seeditakse automaatselt</li>
            <li>Muuda admin parool seadetes sisse logides</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
