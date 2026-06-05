import type { Express } from "express";
import { createServer, type Server } from "http";
import { spawn } from "child_process";
import { z } from "zod";
import { storage } from "./storage";
import { insertTeamSchema, insertStudentSchema, insertActivityLogSchema, insertActivityTypeSchema, insertLotteryWinnerSchema, insertMessageSchema, insertGroupActivityLogSchema } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";
import { Resend } from "resend";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "poide2025";

function calcLongestStreak(logs: { date: string }[]): number {
  const dates = [...new Set(logs.map(l => l.date))].sort();
  if (dates.length === 0) return 0;
  let maxStreak = 1;
  let currentStreak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1] + "T00:00:00");
    const curr = new Date(dates[i] + "T00:00:00");
    const diffMs = curr.getTime() - prev.getTime();
    if (diffMs === 86400000) {
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else {
      currentStreak = 1;
    }
  }
  return maxStreak;
}

// Resend integration — credentials fetched dynamically
async function getResendClient(): Promise<{ client: Resend; fromEmail: string } | null> {
  try {
    const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
    const xReplitToken = process.env.REPL_IDENTITY
      ? "repl " + process.env.REPL_IDENTITY
      : process.env.WEB_REPL_RENEWAL
      ? "depl " + process.env.WEB_REPL_RENEWAL
      : null;
    if (!xReplitToken || !hostname) return null;

    const data = await fetch(
      `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=resend`,
      { headers: { Accept: "application/json", "X-Replit-Token": xReplitToken } }
    ).then(r => r.json());

    const conn = data.items?.[0];
    if (!conn?.settings?.api_key) return null;

    const fromSetting = await storage.getSetting("email_from");
    const fromEmail = fromSetting?.value || conn.settings.from_email || "onboarding@resend.dev";

    return { client: new Resend(conn.settings.api_key), fromEmail };
  } catch {
    return null;
  }
}

async function buildWeeklySummaryHtml(): Promise<string> {
  const teams = await storage.getTeams();
  const students = await storage.getStudents();
  const now = new Date();
  const dayOfWeek = now.getDay();
  const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - diff);
  const wsStr = weekStart.toISOString().slice(0, 10);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const weStr = weekEnd.toISOString().slice(0, 10);

  const allLogs = await storage.getActivityLogs({ dateFrom: wsStr, dateTo: weStr });

  const teamRows = teams.map(team => {
    const teamStudentIds = new Set(students.filter(s => s.team_id === team.id).map(s => s.id));
    const teamLogs = allLogs.filter(l => teamStudentIds.has(l.student_id));
    const points = teamLogs.reduce((s, l) => s + l.points, 0);
    const km = teamLogs.reduce((s, l) => s + (l.kilometers || 0), 0);
    const activeStudents = new Set(teamLogs.map(l => l.student_id)).size;
    return { name: team.name, points, km: km.toFixed(1), activeStudents };
  }).sort((a, b) => b.points - a.points);

  const topStudents = (() => {
    const studentKm: Record<string, { name: string; km: number }> = {};
    for (const log of allLogs) {
      if (!log.kilometers) continue;
      const s = students.find(st => st.id === log.student_id);
      if (!s) continue;
      if (!studentKm[s.id]) studentKm[s.id] = { name: s.display_name, km: 0 };
      studentKm[s.id].km += log.kilometers;
    }
    return Object.values(studentKm).sort((a, b) => b.km - a.km).slice(0, 5);
  })();

  const winners = await storage.getLotteryWinners();
  const weekWinner = winners.find(w => w.week_start === wsStr);

  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
      <h2 style="color:#16a34a">🏃 Pöide Kool — Nädala kokkuvõte</h2>
      <p style="color:#666">${wsStr} – ${weStr}</p>
      
      <h3>Tiimide seis</h3>
      <table style="width:100%;border-collapse:collapse">
        <tr style="background:#f0fdf4"><th style="text-align:left;padding:8px">Tiim</th><th style="padding:8px">Punktid</th><th style="padding:8px">km</th><th style="padding:8px">Aktiivseid</th></tr>
        ${teamRows.map((t, i) => `<tr style="background:${i % 2 === 0 ? '#fff' : '#f9fafb'}"><td style="padding:8px">${i === 0 ? '🏆 ' : ''}${t.name}</td><td style="text-align:center;padding:8px">${t.points}</td><td style="text-align:center;padding:8px">${t.km}</td><td style="text-align:center;padding:8px">${t.activeStudents}</td></tr>`).join("")}
      </table>

      ${topStudents.length > 0 ? `
        <h3>Top km</h3>
        <ol>${topStudents.map(s => `<li>${s.name} — ${s.km.toFixed(1)} km</li>`).join("")}</ol>
      ` : ""}

      ${weekWinner ? `<h3>🎲 Loosivõitja</h3><p>${weekWinner.student?.display_name || "—"} (${weekWinner.team?.name || "—"})</p>` : ""}
      
      <hr style="margin-top:30px;border:none;border-top:1px solid #e5e7eb">
      <p style="font-size:12px;color:#9ca3af">Automaatne kokkuvõte Pöide Kooli liikumispunktide süsteemist</p>
    </div>
  `;
}

async function sendTestEmail(email: string) {
  const resend = await getResendClient();
  if (!resend) return { ok: false, error: "Resend ei ole ühendatud" };
  try {
    await resend.client.emails.send({
      from: resend.fromEmail,
      to: email,
      subject: "Pöide Kool — Test e-mail",
      html: "<p>Testi e-mail. Resend on ühendatud! ✅</p>",
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

async function sendWeeklySummaries() {
  const resend = await getResendClient();
  if (!resend) return;

  const now = new Date();
  const isoWeekday = now.getDay() === 0 ? 7 : now.getDay();

  const subs = await storage.getActiveEmailSubscriptions();
  const todaySubs = subs.filter(s => s.weekday === isoWeekday);
  if (todaySubs.length === 0) return;

  const html = await buildWeeklySummaryHtml();

  for (const sub of todaySubs) {
    try {
      await resend.client.emails.send({
        from: resend.fromEmail,
        to: sub.email,
        subject: "Pöide Kool — Nädala kokkuvõte",
        html,
      });
    } catch (e) {
      console.error(`Failed to send email to subscriber:`, e);
    }
  }
}

let emailCheckInterval: ReturnType<typeof setInterval> | null = null;
let lastEmailSendDate = "";

function startEmailScheduler() {
  emailCheckInterval = setInterval(async () => {
    const today = new Date().toISOString().slice(0, 10);
    if (today === lastEmailSendDate) return;
    try {
      await sendWeeklySummaries();
      lastEmailSendDate = today;
    } catch (e) {
      console.error("Email scheduler error:", e);
    }
  }, 60 * 60 * 1000);

  setTimeout(async () => {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== lastEmailSendDate) {
      try {
        await sendWeeklySummaries();
        lastEmailSendDate = today;
      } catch (e) {
        console.error("Email scheduler initial check error:", e);
      }
    }
  }, 10000);
}

/** Run drizzle-kit push with stdin explicitly closed so it never waits for
 *  interactive input.  When there are no pending changes the process exits 0
 *  and prints "No changes detected".  When there are pending changes it prints
 *  the SQL statements and then fails (EOF on stdin causes the prompt library to
 *  throw), letting us collect the SQL before the error.
 */
function runDrizzleKitDiff(): Promise<{ sql: string[]; error: string | null }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];

    const child = spawn("npx", ["drizzle-kit", "push"], {
      stdio: ["ignore", "pipe", "pipe"],
      cwd: process.cwd(),
    });

    child.stdout.on("data", (d: Buffer) => chunks.push(d));
    child.stderr.on("data", (d: Buffer) => errChunks.push(d));

    const timer = setTimeout(() => {
      child.kill();
      resolve({ sql: [], error: "drizzle-kit timed out after 30 s" });
    }, 30_000);

    child.on("close", (code) => {
      clearTimeout(timer);
      const output = Buffer.concat(chunks).toString() + Buffer.concat(errChunks).toString();

      if (/no changes detected/i.test(output)) {
        return resolve({ sql: [], error: null });
      }

      const sqlStatements: string[] = [];
      let current = "";
      for (const raw of output.split("\n")) {
        const line = raw.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><~]/g, "").trim();
        if (!current && /^(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE)\b/i.test(line)) {
          current = line;
        } else if (current) {
          if (line === "" || line === ";") {
            sqlStatements.push(current.endsWith(";") ? current : current + ";");
            current = "";
          } else {
            current += " " + line;
          }
        }
      }
      if (current) sqlStatements.push(current.endsWith(";") ? current : current + ";");

      if (sqlStatements.length > 0) {
        return resolve({ sql: sqlStatements, error: null });
      }

      const errorDetail = code !== 0 ? `drizzle-kit exited with code ${code}` : null;
      resolve({ sql: [], error: errorDetail });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ sql: [], error: `Failed to spawn drizzle-kit: ${err.message}` });
    });
  });
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {

  startEmailScheduler();

  // ── DB Diff (Replit deployment check) ─────────────────────────────────────
  app.get("/__replit_db_diff", async (_req, res) => {
    const result = await runDrizzleKitDiff();
    if (result.error) {
      return res.status(500).json({ sql: [], error: result.error });
    }
    res.json({ sql: result.sql });
  });

  // ── Auth ──────────────────────────────────────────────────────────────────
  app.post("/api/login", async (req, res) => {
    try {
      const { password } = req.body;
      const setting = await storage.getSetting("admin_password");
      const correctPassword = setting?.value || DEFAULT_ADMIN_PASSWORD;

      if (password === correctPassword) {
        req.session.isAdmin = true;
        res.json({ success: true });
      } else {
        res.status(401).json({ error: "Vale parool" });
      }
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/auth/status", (req, res) => {
    res.json({ isAdmin: !!req.session.isAdmin });
  });

  app.post("/api/logout", (req, res) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  // ── Teams ──────────────────────────────────────────────────────────────────
  app.get("/api/teams", async (req, res) => {
    try {
      const data = await storage.getTeams();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/teams/:id", async (req, res) => {
    try {
      const team = await storage.getTeam(req.params.id);
      if (!team) return res.status(404).json({ error: "Not found" });
      res.json(team);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/teams", async (req, res) => {
    try {
      const parsed = insertTeamSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const team = await storage.createTeam(parsed.data);
      res.status(201).json(team);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/teams/:id", async (req, res) => {
    try {
      const team = await storage.updateTeam(req.params.id, req.body);
      res.json(team);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/teams/:id", async (req, res) => {
    try {
      await storage.deleteTeam(req.params.id);
      res.status(204).send();
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Students ───────────────────────────────────────────────────────────────
  app.get("/api/students", async (req, res) => {
    try {
      const teamId = req.query.team_id as string | undefined;
      const data = await storage.getStudents(teamId);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/students", async (req, res) => {
    try {
      const parsed = insertStudentSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const student = await storage.createStudent(parsed.data);
      res.status(201).json(student);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  const CLASS_TO_TEAM_NAME: Record<number, string> = {
    0: "Lasteaia laps", 1: "1.-2. klass", 2: "1.-2. klass",
    3: "3.-4. klass", 4: "3.-4. klass", 5: "5.-6. klass", 6: "5.-6. klass",
    7: "7.-8. klass", 8: "7.-8. klass", 9: "9. klass",
    10: "Kooli töötaja (sh lasteaed)", 11: "Lapsevanem", 12: "Kogukonna liige",
  };

  app.patch("/api/students/:id", async (req, res) => {
    try {
      const data = { ...req.body };
      if (data.class_number !== undefined) {
        const cn = Number(data.class_number);
        if (isNaN(cn) || cn < 0 || cn > 12) {
          return res.status(400).json({ error: "Klassinumber peab olema 0–12" });
        }
        data.class_number = cn;
        const targetTeamName = CLASS_TO_TEAM_NAME[cn];
        if (targetTeamName) {
          const allTeams = await storage.getTeams();
          const targetTeam = allTeams.find(t => t.name === targetTeamName);
          if (targetTeam) {
            data.team_id = targetTeam.id;
          }
        }
      }
      const student = await storage.updateStudent(req.params.id, data);
      res.json(student);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/students/:id", async (req, res) => {
    try {
      await storage.deleteStudent(req.params.id);
      res.status(204).send();
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Activity Logs ──────────────────────────────────────────────────────────
  app.get("/api/activity-logs", async (req, res) => {
    try {
      const { student_id, date_from, date_to, team_id } = req.query;
      const logs = await storage.getActivityLogs({
        studentId: student_id as string,
        dateFrom: date_from as string,
        dateTo: date_to as string,
        teamId: team_id as string,
      });
      res.json(logs);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/activity-logs", async (req, res) => {
    try {
      const parsed = insertActivityLogSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const log = await storage.upsertActivityLog(parsed.data);
      res.status(201).json(log);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/activity-logs/bulk", async (req, res) => {
    try {
      const { logs } = req.body;
      if (!Array.isArray(logs)) return res.status(400).json({ error: "logs must be an array" });
      const today = new Date().toISOString().slice(0, 10);
      const results = [];
      for (const log of logs) {
        const parsed = insertActivityLogSchema.safeParse(log);
        if (parsed.success) {
          if (parsed.data.date && parsed.data.date > today) continue;
          results.push(await storage.upsertActivityLog(parsed.data));
        }
      }
      res.json(results);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/activity-logs/:id", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const { date, activity_type, kilometers, minutes, submitted_name } = req.body;
      const data: Record<string, any> = {};
      if (date !== undefined) data.date = date;
      if (activity_type !== undefined) data.activity_type = activity_type || null;
      if (kilometers !== undefined) {
        const km = String(kilometers).replace(",", ".");
        data.kilometers = km === "" || km === "null" ? null : parseFloat(km);
      }
      if (minutes !== undefined) {
        const min = String(minutes);
        data.minutes = min === "" || min === "null" ? null : parseInt(min);
      }
      if (submitted_name !== undefined) data.submitted_name = submitted_name || null;
      const updated = await storage.updateActivityLog(req.params.id, data);
      if (!updated) return res.status(404).json({ error: "Not found" });
      res.json(updated);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/activity-logs/:id", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      await storage.deleteActivityLog(req.params.id);
      res.status(204).send();
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/activity-logs/week/:weekStart/:weekEnd", async (req, res) => {
    try {
      await storage.deleteActivityLogsForWeek(req.params.weekStart, req.params.weekEnd);
      res.status(204).send();
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Admin: all logs with joined student+team info ─────────────────────────
  app.get("/api/logs", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const [allLogs, allStudents, allTeams, groupLogs] = await Promise.all([
        storage.getActivityLogs({}),
        storage.getStudents(),
        storage.getTeams(),
        storage.getGroupActivityLogs(),
      ]);

      const studentMap = new Map(allStudents.map(s => [s.id, s]));
      const teamMap = new Map(allTeams.map(t => [t.id, t]));

      const individualEntries = allLogs.map(log => {
        const student = studentMap.get(log.student_id);
        const team = student ? teamMap.get(student.team_id) : undefined;
        return {
          id: log.id,
          created_at: log.created_at,
          student_id: log.student_id,
          name: student?.display_name || log.submitted_name || "Tundmatu",
          submitted_name: log.submitted_name,
          team_name: team?.name || null,
          date: log.date,
          activity_type: log.activity_type || null,
          kilometers: log.kilometers ?? null,
          minutes: log.minutes ?? null,
          source: log.source,
          is_group: false,
        };
      });

      const groupEntries = groupLogs.map(log => {
        const team = teamMap.get(log.team_id);
        return {
          id: log.id,
          created_at: log.created_at,
          student_id: null,
          name: team?.name || "Tundmatu grupp",
          submitted_name: null,
          team_name: team?.name || null,
          date: log.date,
          activity_type: log.activity_type || null,
          kilometers: log.kilometers ?? null,
          minutes: log.minutes ?? null,
          source: "grupp",
          is_group: true,
        };
      });

      const result = [...individualEntries, ...groupEntries]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      res.json(result);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Group Activity Logs ────────────────────────────────────────────────────
  app.post("/api/group-activity-logs", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const parsed = insertGroupActivityLogSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      const created = await storage.createGroupActivityLog(parsed.data);
      res.status(201).json(created);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/group-activity-logs/:id", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const patchSchema = z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        activity_type: z.string().nullable().optional(),
        kilometers: z.number().nullable().optional(),
        minutes: z.number().int().nullable().optional(),
      });
      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      const existing = await storage.getGroupActivityLogs().then(logs => logs.find(l => l.id === req.params.id));
      if (!existing) return res.status(404).json({ error: "Not found" });
      const updated = await storage.updateGroupActivityLog(req.params.id, parsed.data);
      res.json(updated);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/group-activity-logs/:id", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const existing = await storage.getGroupActivityLogs().then(logs => logs.find(l => l.id === req.params.id));
      if (!existing) return res.status(404).json({ error: "Not found" });
      await storage.deleteGroupActivityLog(req.params.id);
      res.status(204).end();
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Activity Types ─────────────────────────────────────────────────────────
  app.get("/api/activity-types", async (req, res) => {
    try {
      const teamId = req.query.team_id as string | undefined;
      const data = await storage.getActivityTypes(teamId);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  const loggedAtSchema = z.object({
    logged_at: z.string()
      .regex(/^\d{4}-\d{2}(-\d{2})?$/, "Format: YYYY-MM or YYYY-MM-DD")
      .refine(s => !isNaN(new Date(s.length === 7 ? s + "-01" : s).getTime()), "Invalid calendar date")
      .transform(s => new Date(s.length === 7 ? s + "-01" : s)),
  });

  app.post("/api/activity-types", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const parsed = insertActivityTypeSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const type = await storage.createActivityType(parsed.data);
      res.status(201).json(type);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/activity-types/:id", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const { id } = req.params;
      const { activity_name } = req.body;
      if (!activity_name || typeof activity_name !== "string" || !activity_name.trim()) {
        return res.status(400).json({ error: "activity_name is required" });
      }
      const result = await storage.renameActivityType(id, activity_name.trim());
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/activity-types/:id/logged-at", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const { id } = req.params;
      const parsed = loggedAtSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      try {
        const result = await storage.updateActivityTypeLoggedAt(id, parsed.data.logged_at);
        res.json(result);
      } catch (storageErr) {
        const msg = String(storageErr);
        if (msg.includes("not found")) return res.status(404).json({ error: "Activity type not found" });
        throw storageErr;
      }
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/activity-types/merge", async (req, res) => {
    try {
      const { source_names, target_name } = req.body;
      if (!Array.isArray(source_names) || source_names.length === 0 || typeof target_name !== "string" || !target_name.trim()) {
        return res.status(400).json({ error: "source_names (non-empty array) and target_name (non-empty string) are required" });
      }
      const result = await storage.mergeActivityTypes(source_names, target_name.trim());
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Lottery Winners ────────────────────────────────────────────────────────
  app.get("/api/lottery-winners", async (req, res) => {
    try {
      const data = await storage.getLotteryWinners();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/lottery-winners", async (req, res) => {
    try {
      const parsed = insertLotteryWinnerSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const winner = await storage.createLotteryWinner(parsed.data);
      res.status(201).json(winner);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/lottery-winners/:id", async (req, res) => {
    try {
      await storage.deleteLotteryWinner(req.params.id);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Settings ───────────────────────────────────────────────────────────────
  app.get("/api/settings", async (req, res) => {
    try {
      const data = await storage.getAllSettings();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.put("/api/settings/:key", async (req, res) => {
    try {
      const { value } = req.body;
      const setting = await storage.setSetting(req.params.key, value);
      res.json(setting);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Email Subscriptions (admin) ─────────────────────────────────────────
  app.get("/api/email-subscriptions", async (req, res) => {
    try {
      const subs = await storage.getAllEmailSubscriptions();
      res.json(subs);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/email-subscriptions/:id", async (req, res) => {
    try {
      await storage.deleteEmailSubscription(req.params.id);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/email/test", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: "Email is required" });
      const result = await sendTestEmail(email);
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── AI Photo Analysis ──────────────────────────────────────────────────────
  app.post("/api/analyze-photo", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body;

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 8192,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mimeType || "image/jpeg",
                  data: imageBase64,
                },
              },
              {
                type: "text",
                text: `This table tracks student activity. The columns are days of the week in Estonian (Esmaspäev, Teisipäev, Kolmapäev, Neljapäev, Reede, Laupäev, Pühapäev). Extract all students and their active days. Return ONLY valid JSON with this structure: { "team": string or null, "students": [ { "name": string, "activeDays": string[] } ] } where activeDays contains the Estonian day names where the student has a mark (X, checkmark, tick, or any mark).`,
              },
            ],
          },
        ],
        system: "You are analyzing an Estonian school weekly activity table. Extract which students have marks (X, checkmark, tick, or any mark) for which days. Return only valid JSON with no extra text or markdown formatting.",
      });

      const content = response.content[0];
      if (content.type === "text") {
        try {
          const parsed = JSON.parse(content.text);
          res.json(parsed);
        } catch {
          // Try to extract JSON from the text
          const match = content.text.match(/\{[\s\S]*\}/);
          if (match) {
            res.json(JSON.parse(match[0]));
          } else {
            res.status(422).json({ error: "Could not parse AI response", raw: content.text });
          }
        }
      } else {
        res.status(422).json({ error: "Unexpected AI response format" });
      }
    } catch (e) {
      console.error("Photo analysis error:", e);
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Google Sheets CSV fetch ────────────────────────────────────────────────
  app.post("/api/fetch-sheets", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) return res.status(400).json({ error: "URL puudub" });

      const response = await fetch(url, {
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0",
        },
      });

      if (!response.ok) {
        const sheetIdMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
        const gidMatch = url.match(/gid=(\d+)/);
        if (sheetIdMatch) {
          const pubUrl = `https://docs.google.com/spreadsheets/d/${sheetIdMatch[1]}/gviz/tq?tqx=out:csv&gid=${gidMatch?.[1] || "0"}`;
          const pubResp = await fetch(pubUrl, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
          if (pubResp.ok) {
            const text = await pubResp.text();
            return res.json({ csv: text });
          }
        }
        throw new Error(`Google Sheets vastas veaga ${response.status}. Veenduge, et tabel on avalikult jagatud (File → Share → Anyone with the link).`);
      }
      const text = await response.text();
      res.json({ csv: text });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Public Subscribe (no auth) ─────────────────────────────────────────
  app.post("/api/public/subscribe", async (req, res) => {
    try {
      if (req.body.website) return res.json({ success: true });
      const { email, weekday } = req.body;
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ error: "Kehtiv e-posti aadress on nõutud" });
      }
      const wd = Number(weekday);
      if (isNaN(wd) || wd < 1 || wd > 7) {
        return res.status(400).json({ error: "Nädalapäev peab olema 1-7 (E-P)" });
      }
      const sub = await storage.createEmailSubscription({ email: email.trim().toLowerCase(), weekday: wd, is_active: true });
      res.json(sub);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Public API (no auth) ────────────────────────────────────────────────
  const CATEGORY_TO_TEAM: Record<string, string> = {
    "1. klass": "1.-2. klass",
    "2. klass": "1.-2. klass",
    "3. klass": "3.-4. klass",
    "4. klass": "3.-4. klass",
    "5. klass": "5.-6. klass",
    "6. klass": "5.-6. klass",
    "7. klass": "7.-8. klass",
    "8. klass": "7.-8. klass",
    "9. klass": "9. klass",
    "Lasteaia laps": "Lasteaia laps",
    "Lapsevanem": "Lapsevanem",
    "Kogukonna liige": "Kogukonna liige",
    "Kooli töötaja (sh lasteaed)": "Kooli töötaja (sh lasteaed)",
  };

  const CATEGORY_TO_CLASS: Record<string, number> = {
    "1. klass": 1, "2. klass": 2, "3. klass": 3, "4. klass": 4,
    "5. klass": 5, "6. klass": 6, "7. klass": 7, "8. klass": 8, "9. klass": 9,
    "Lasteaia laps": 0, "Kooli töötaja (sh lasteaed)": 10, "Lapsevanem": 11, "Kogukonna liige": 12,
  };

  app.get("/api/public/categories", async (_req, res) => {
    try {
      res.json([
        "Lasteaia laps",
        "1. klass", "2. klass", "3. klass", "4. klass",
        "5. klass", "6. klass", "7. klass", "8. klass", "9. klass",
        "Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige",
      ]);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/public/names", async (req, res) => {
    try {
      const category = req.query.category as string;
      if (!category || !CATEGORY_TO_TEAM[category]) {
        return res.status(400).json({ error: "Tundmatu kategooria" });
      }

      const teamName = CATEGORY_TO_TEAM[category];
      const allTeams = await storage.getTeams();
      const team = allTeams.find(t => t.name === teamName);
      if (!team) return res.json([]);

      const teamStudents = await storage.getStudents(team.id);
      const classNum = CATEGORY_TO_CLASS[category];

      let filtered;
      if (teamName === "Kooli töötaja (sh lasteaed)") {
        filtered = teamStudents.filter(s => s.class_number === 10 && s.is_active);
      } else if (classNum > 0) {
        filtered = teamStudents.filter(s => s.class_number === classNum && s.is_active);
      } else {
        filtered = teamStudents.filter(s => s.is_active);
      }

      res.json(filtered.map(s => ({ id: s.id, full_name: s.full_name, display_name: s.display_name })));
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/public/activity-suggestions", async (_req, res) => {
    try {
      const types = await storage.getActivityTypes();
      const unique = [...new Set(types.map(t => t.activity_name))];
      const defaults = [
        "Jooksmine", "Kõndimine", "Jalgrattasõit", "Ujumine", "Suusatamine",
        "Uisutamine", "Tantsimine", "Jalgpall", "Korvpall", "Võrkpall",
        "Võimlemine", "Jooga", "Matkamine", "Rulluisutamine", "Tõukerattasõit",
      ];
      const all = [...new Set([...unique, ...defaults])];
      res.json(all);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/public/week-entries", async (req, res) => {
    try {
      const { name, category, week_start, week_end } = req.query as Record<string, string>;
      if (!name || !category || !week_start || !week_end) {
        return res.status(400).json({ error: "name, category, week_start and week_end are required" });
      }

      const teamName = CATEGORY_TO_TEAM[category];
      if (!teamName) return res.status(400).json({ error: "Tundmatu kategooria" });

      const allTeams = await storage.getTeams();
      const team = allTeams.find(t => t.name === teamName);
      if (!team) return res.json([]);

      const teamStudents = await storage.getStudents(team.id);
      if (teamStudents.length === 0) return res.json([]);

      const Fuse = (await import("fuse.js")).default;
      const fuse = new Fuse(teamStudents, {
        keys: ["full_name", "display_name"],
        threshold: 0.35,
      });
      const results = fuse.search(name.trim());
      if (results.length === 0) return res.json([]);

      const matched = results[0].item;
      const logs = await storage.getActivityLogs({
        studentId: matched.id,
        dateFrom: week_start,
        dateTo: week_end,
      });

      res.json(logs.map(l => ({
        date: l.date,
        kilometers: l.kilometers ?? null,
        minutes: l.minutes ?? null,
        activity_type: l.activity_type ?? null,
      })));
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.post("/api/public/submit", async (req, res) => {
    try {
      if (req.body.website) return res.json({ success: true, message: "Aitäh! Liikumine on kirja pandud." });
      const { name, category, date, activity_type, minutes, kilometers, source: rawSource } = req.body;
      const source = rawSource === "nadal" ? "nadal" : "public";

      if (!name || !category || !date) {
        return res.status(400).json({ error: "Nimi, kategooria ja kuupäev on kohustuslikud" });
      }

      const parsedMinutes = minutes ? parseInt(String(minutes)) : null;
      const parsedKm = kilometers ? parseFloat(String(kilometers).replace(",", ".")) : null;

      if (parsedMinutes !== null && (isNaN(parsedMinutes) || parsedMinutes < 0 || parsedMinutes > 1440)) {
        return res.status(400).json({ error: "Minutid peavad olema 0–1440" });
      }
      if (parsedKm !== null && (isNaN(parsedKm) || parsedKm < 0 || parsedKm > 1000)) {
        return res.status(400).json({ error: "Kilomeetrid peavad olema 0–1000" });
      }

      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(date)) {
        return res.status(400).json({ error: "Kuupäev peab olema formaadis AAAA-KK-PP" });
      }

      const today = new Date().toISOString().slice(0, 10);
      if (date > today) {
        return res.status(400).json({ error: "Tuleviku kuupäevi ei saa sisestada" });
      }
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      if (date < thirtyDaysAgo.toISOString().slice(0, 10)) {
        return res.status(400).json({ error: "Kuupäev ei saa olla rohkem kui 30 päeva minevikus" });
      }

      const teamName = CATEGORY_TO_TEAM[category];
      if (!teamName) {
        return res.status(400).json({ error: "Tundmatu kategooria" });
      }

      const allTeams = await storage.getTeams();
      const team = allTeams.find(t => t.name === teamName);
      if (!team) {
        return res.status(400).json({ error: "Tiimi ei leitud" });
      }

      const teamStudents = await storage.getStudents(team.id);
      const allStudents = await storage.getStudents();

      const Fuse = (await import("fuse.js")).default;

      let matched: typeof teamStudents[0] | null = null;

      if (teamStudents.length > 0) {
        const fuse = new Fuse(teamStudents, {
          keys: ["full_name", "display_name"],
          threshold: 0.35,
        });
        const results = fuse.search(name.trim());
        if (results.length > 0) {
          matched = results[0].item;
        }
      }

      const logData = {
        date,
        activity_type: activity_type || null,
        points: 1,
        source,
        minutes: parsedMinutes,
        kilometers: parsedKm,
        submitted_name: name.trim(),
      };

      if (matched) {
        await storage.upsertActivityLog({
          ...logData,
          student_id: matched.id,
        });

        if (activity_type && activity_type.trim()) {
          const existingTypes = await storage.getActivityTypes(team.id);
          if (!existingTypes.some(t => t.activity_name.toLowerCase() === activity_type.toLowerCase())) {
            await storage.createActivityType({
              team_id: team.id,
              activity_name: activity_type.trim(),
              first_logged_by: matched.id,
            });
          }
        }

        res.json({
          success: true,
          matched: true,
          student: { display_name: matched.display_name, full_name: matched.full_name },
          message: `Aitäh, ${matched.display_name}! Sinu liikumine on kirja pandud.`,
        });
      } else {
        // No name match: create a new student in the team so the data is persisted
        const newStudent = await storage.createStudent({
          team_id: team.id,
          full_name: name.trim(),
          display_name: name.trim().split(" ")[0],
          class_number: CATEGORY_TO_CLASS[category] ?? 0,
          is_active: true,
        });

        await storage.upsertActivityLog({
          ...logData,
          student_id: newStudent.id,
        });

        res.json({
          success: true,
          matched: false,
          message: `Aitäh, ${newStudent.display_name}! Sinu liikumine on kirja pandud. Admin vaatab nime üle.`,
          submitted_name: name,
          category,
        });
      }
    } catch (e) {
      console.error("Public submit error:", e);
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Public Leaderboard API ──────────────────────────────────────────────
  app.get("/api/public/leaderboard", async (req, res) => {
    try {
      const allTeams = await storage.getTeams();
      const allStudents = await storage.getStudents();
      const activeStudents = allStudents.filter(s => s.is_active);

      const weekOffset = parseInt(req.query.week_offset as string || "0", 10) || 0;

      const now = new Date();
      const day = now.getDay();
      let daysBack: number;
      if (day === 1) daysBack = 0;
      else if (day === 2) daysBack = 1;
      else if (day === 3) daysBack = 2;
      else if (day === 4) daysBack = 3;
      else if (day === 5) daysBack = 4;
      else if (day === 6) daysBack = 5;
      else daysBack = 6;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - daysBack + (weekOffset * 7));
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const fmt = (d: Date) => d.toISOString().split("T")[0];
      const weekStartStr = fmt(weekStart);
      const weekEndStr = fmt(weekEnd);

      const weekLogs = await storage.getActivityLogs({ dateFrom: weekStartStr, dateTo: weekEndStr });

      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const monthLogs = await storage.getActivityLogs({ dateFrom: fmt(monthStart), dateTo: fmt(monthEnd) });

      const allLogs = await storage.getActivityLogs();
      const allActivityTypes = await storage.getActivityTypes();

      const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      const teamData = allTeams.map(team => {
        const teamStudents = activeStudents.filter(s => s.team_id === team.id);
        const studentIds = teamStudents.map(s => s.id);
        const teamWeekLogs = weekLogs.filter(l => studentIds.includes(l.student_id));
        const teamMonthLogs = monthLogs.filter(l => studentIds.includes(l.student_id));
        const teamAllLogs = allLogs.filter(l => studentIds.includes(l.student_id));

        const streak = new Set(teamMonthLogs.map(l => l.date)).size;

        const pointsByStudent: Record<string, number> = {};
        teamMonthLogs.forEach(l => { pointsByStudent[l.student_id] = (pointsByStudent[l.student_id] || 0) + l.points; });
        const studentsWithTen = Object.values(pointsByStudent).filter(p => p >= 10).length;
        const engagementPct = team.student_count > 0 ? (studentsWithTen / team.student_count) * 100 : 0;

        // uniqueActivities: based on activity_types.logged_at (when the type was added to the system)
        const teamActivityTypes = allActivityTypes.filter(at => at.team_id === team.id);
        const firstLoggedAtByName: Record<string, Date> = {};
        teamActivityTypes.forEach(at => {
          const d = new Date(at.logged_at);
          if (!firstLoggedAtByName[at.activity_name] || d < firstLoggedAtByName[at.activity_name]) {
            firstLoggedAtByName[at.activity_name] = d;
          }
        });
        const uniqueActivities = Object.entries(firstLoggedAtByName)
          .filter(([, d]) => d >= monthStart && d < nextMonthStart)
          .map(([name]) => name);

        const allActivities = Object.keys(firstLoggedAtByName);

        const weekLogTypes = new Set(teamWeekLogs.filter(l => l.activity_type).map(l => l.activity_type!));
        const preWeekLogs = teamAllLogs.filter(l => l.date < weekStartStr);
        const preWeekTypes = new Set(preWeekLogs.filter(l => l.activity_type).map(l => l.activity_type!));
        const weekNewActivities = [...weekLogTypes].filter(a => !preWeekTypes.has(a));

        const weekPointsByStudent: Record<string, number> = {};
        teamWeekLogs.forEach(l => { weekPointsByStudent[l.student_id] = (weekPointsByStudent[l.student_id] || 0) + l.points; });

        const eligible = teamStudents.filter(s => (weekPointsByStudent[s.id] || 0) >= 3).map(s => ({
          display_name: s.display_name,
          points: weekPointsByStudent[s.id] || 0,
        }));

        const weekPointsTotal = teamWeekLogs.reduce((sum, l) => sum + l.points, 0);

        return {
          id: team.id,
          name: team.name,
          weekPoints: weekPointsTotal,
          activeStudents: Object.keys(weekPointsByStudent).length,
          totalStudents: teamStudents.length,
          activeDays: streak,
          engagementPct: Math.round(engagementPct * 10) / 10,
          uniqueActivities,
          allActivities,
          weekNewActivities,
          eligible,
        };
      });

      // Top 3 km by individual students for the week
      const weekKmByStudent: Record<string, number> = {};
      weekLogs.forEach(l => {
        if (l.kilometers && l.kilometers > 0) {
          weekKmByStudent[l.student_id] = (weekKmByStudent[l.student_id] || 0) + l.kilometers;
        }
      });
      const studentMap: Record<string, { name: string; team: string }> = {};
      activeStudents.forEach(s => {
        const team = allTeams.find(t => t.id === s.team_id);
        studentMap[s.id] = { name: s.display_name, team: team?.name || "" };
      });
      const topKmWeek = Object.entries(weekKmByStudent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, km]) => ({ name: studentMap[id]?.name || id, team: studentMap[id]?.team || "", km: Math.round(km * 10) / 10 }));

      // Top 3 km by individual students for the month
      const monthKmByStudent: Record<string, number> = {};
      monthLogs.forEach(l => {
        if (l.kilometers && l.kilometers > 0) {
          monthKmByStudent[l.student_id] = (monthKmByStudent[l.student_id] || 0) + l.kilometers;
        }
      });
      const topKmMonth = Object.entries(monthKmByStudent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, km]) => ({ name: studentMap[id]?.name || id, team: studentMap[id]?.team || "", km: Math.round(km * 10) / 10 }));

      res.json({
        teams: teamData,
        weekStart: weekStartStr,
        weekEnd: weekEndStr,
        month: fmt(monthStart),
        topKmWeek,
        topKmMonth,
      });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/public/awards", async (_req, res) => {
    try {
      const winners = await storage.getLotteryWinners();
      res.json(winners.slice(0, 20).map(w => ({
        id: w.id,
        student_name: w.student?.display_name || "—",
        team_name: w.team?.name || "—",
        week_start: w.week_start,
        drawn_at: w.drawn_at,
      })));
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Monthly Report API ───────────────────────────────────────────────────
  app.get("/api/monthly-report", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const fmt = (d: Date) => d.toISOString().split("T")[0];
      const monthParam = req.query.month as string;

      let monthStart: Date;
      let monthEnd: Date;
      if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
        const [year, mon] = monthParam.split("-").map(Number);
        monthStart = new Date(year, mon - 1, 1);
        monthEnd = new Date(year, mon, 0);
      } else {
        const now = new Date();
        monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      }
      const monthStartStr = fmt(monthStart);
      const monthEndStr = fmt(monthEnd);

      const allTeams = await storage.getTeams();
      const allStudents = await storage.getStudents();
      const activeStudents = allStudents.filter(s => s.is_active);
      const allLogs = await storage.getActivityLogs();
      const allActivityTypes = await storage.getActivityTypes();
      const monthLogs = allLogs.filter(l => l.date >= monthStartStr && l.date <= monthEndStr);

      const teamStats = allTeams.map(team => {
        const teamStudents = activeStudents.filter(s => s.team_id === team.id);
        const studentIds = teamStudents.map(s => s.id);
        const teamMonthLogs = monthLogs.filter(l => studentIds.includes(l.student_id));

        // Diversity: kasuta activity_types.logged_at (mitte raw log dates)
        // Arvestab ka admin-lisatud alasid, millel pole activity_logs rida
        const teamTypes = allActivityTypes.filter(at => at.team_id === team.id);
        const nextMonthStart = new Date(monthEnd.getFullYear(), monthEnd.getMonth() + 1, 1);
        const firstLoggedAtByName: Record<string, Date> = {};
        teamTypes.forEach(at => {
          const d = new Date(at.logged_at);
          if (!firstLoggedAtByName[at.activity_name] || d < firstLoggedAtByName[at.activity_name]) {
            firstLoggedAtByName[at.activity_name] = d;
          }
        });
        const newActivityNames = Object.entries(firstLoggedAtByName)
          .filter(([, d]) => d >= monthStart && d < nextMonthStart)
          .map(([name]) => name);

        // Engagement: % of members with ≥10 active DAYS (not points)
        const activeDaysByStudent: Record<string, Set<string>> = {};
        teamMonthLogs.forEach(l => {
          if (!activeDaysByStudent[l.student_id]) activeDaysByStudent[l.student_id] = new Set();
          activeDaysByStudent[l.student_id].add(l.date);
        });
        const studentsWithTenDays = Object.values(activeDaysByStudent).filter(s => s.size >= 10).length;
        const engagementPct = teamStudents.length > 0
          ? Math.round((studentsWithTenDays / teamStudents.length) * 100)
          : 0;

        // Consistency: longest team streak (any member active each day)
        const teamStreak = calcLongestStreak(teamMonthLogs);

        // Personal best streak within this month — collect ALL tied top names
        let personalBestNames: string[] = [];
        let personalBestDays = 0;
        teamStudents.forEach(s => {
          const sLogs = teamMonthLogs.filter(l => l.student_id === s.id);
          const sStreak = calcLongestStreak(sLogs);
          if (sStreak > personalBestDays) {
            personalBestDays = sStreak;
            personalBestNames = [s.display_name];
          } else if (sStreak === personalBestDays && sStreak > 0) {
            personalBestNames.push(s.display_name);
          }
        });

        // Top 3 km — include all tied entries at the 3rd-place threshold
        const kmByStudent: Record<string, { name: string; km: number }> = {};
        teamMonthLogs.forEach(l => {
          if (l.kilometers && l.kilometers > 0) {
            if (!kmByStudent[l.student_id]) {
              const stu = teamStudents.find(s => s.id === l.student_id);
              kmByStudent[l.student_id] = { name: stu?.display_name || "—", km: 0 };
            }
            kmByStudent[l.student_id].km += l.kilometers;
          }
        });
        const kmSorted = Object.values(kmByStudent)
          .sort((a, b) => b.km - a.km);
        // Tie detection uses raw (unrounded) totals; round only for display
        const thirdPlaceRawKm = kmSorted.length >= 3 ? kmSorted[2].km : null;
        const topKmRaw = thirdPlaceRawKm !== null
          ? kmSorted.filter((s, idx) => idx < 3 || s.km === thirdPlaceRawKm)
          : kmSorted;
        const topKm = topKmRaw.map(s => ({ name: s.name, km: Math.round(s.km * 10) / 10 }));

        const totalKmRaw = Object.values(kmByStudent).reduce((sum, s) => sum + s.km, 0);
        const totalKm = totalKmRaw > 0 ? Math.round(totalKmRaw * 10) / 10 : undefined;

        return {
          id: team.id,
          name: team.name,
          totalStudents: teamStudents.length,
          diversity: newActivityNames.length,
          newActivityNames,
          engagementPct,
          studentsWithTenDays,
          teamStreak,
          personalBestNames,
          personalBestDays,
          topKm,
          totalKm,
        };
      });

      // Kogu kooli top 10 km selles kuus (ainult aktiivsed õpilased)
      const activeStudentIds = new Set(activeStudents.map(s => s.id));
      const kmByStudentAll: Record<string, { name: string; team: string; km: number }> = {};
      monthLogs.forEach(l => {
        if (l.kilometers && l.kilometers > 0 && activeStudentIds.has(l.student_id)) {
          if (!kmByStudentAll[l.student_id]) {
            const stu = activeStudents.find(s => s.id === l.student_id);
            const team = allTeams.find(t => t.id === stu?.team_id);
            kmByStudentAll[l.student_id] = {
              name: stu?.display_name || "—",
              team: team?.name || "—",
              km: 0,
            };
          }
          kmByStudentAll[l.student_id].km += l.kilometers;
        }
      });
      const topKmSchool = Object.values(kmByStudentAll)
        .sort((a, b) => b.km - a.km)
        .slice(0, 10)
        .map(s => ({ name: s.name, team: s.team, km: Math.round(s.km * 10) / 10 }));

      // Lottery winners for this month
      const allWinners = await storage.getLotteryWinners();
      const monthWinners = allWinners
        .filter(w => w.week_start >= monthStartStr && w.week_start <= monthEndStr)
        .sort((a, b) => a.week_start.localeCompare(b.week_start));

      const lotteryWinners = monthWinners.map(w => {
        const weekEndDate = new Date(w.week_start + "T00:00:00");
        weekEndDate.setDate(weekEndDate.getDate() + 6);
        const weekEndStr = fmt(weekEndDate);
        const weekLogs = allLogs.filter(l => l.student_id === w.student_id && l.date >= w.week_start && l.date <= weekEndStr);
        const activeDays = new Set(weekLogs.map(l => l.date)).size;
        return {
          week_start: w.week_start,
          student_name: w.student?.display_name || "—",
          team_name: w.team?.name || "—",
          active_days: activeDays,
        };
      });

      res.json({ month: monthStartStr, teamStats, lotteryWinners, topKmSchool });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Yearly Report ────────────────────────────────────────────────────────
  app.get("/api/yearly-report", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const fmt = (d: Date) => d.toISOString().split("T")[0];
      const now = new Date();
      const syStartYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
      const defaultYearFrom = `${syStartYear}-09-01`;
      const defaultYearTo = `${syStartYear + 1}-06-30`;
      const yearFrom = (req.query.date_from as string) || defaultYearFrom;
      const yearTo = (req.query.date_to as string) || defaultYearTo;
      const yearStart = new Date(yearFrom + "T00:00:00");
      const yearEndDate = new Date(yearTo + "T00:00:00");
      yearEndDate.setDate(yearEndDate.getDate() + 1);
      const yearEndExclusive = yearEndDate;

      const allTeams = await storage.getTeams();
      const allStudents = await storage.getStudents();
      const activeStudents = allStudents.filter(s => s.is_active);
      const allLogs = await storage.getActivityLogs();
      const allActivityTypes = await storage.getActivityTypes();
      const yearLogs = allLogs.filter(l => l.date >= yearFrom && l.date <= yearTo);

      const teamStats = allTeams.map(team => {
        const teamStudents = activeStudents.filter(s => s.team_id === team.id);
        const studentIds = teamStudents.map(s => s.id);
        const teamYearLogs = yearLogs.filter(l => studentIds.includes(l.student_id));

        // Diversity: activity types whose logged_at falls within this school year
        const teamTypes = allActivityTypes.filter(at => at.team_id === team.id);
        const firstLoggedAtByName: Record<string, Date> = {};
        teamTypes.forEach(at => {
          const d = new Date(at.logged_at);
          if (!firstLoggedAtByName[at.activity_name] || d < firstLoggedAtByName[at.activity_name]) {
            firstLoggedAtByName[at.activity_name] = d;
          }
        });
        // yearEndExclusive is computed above from yearTo
        const newActivityNames = Object.entries(firstLoggedAtByName)
          .filter(([, d]) => d >= yearStart && d < yearEndExclusive)
          .map(([name]) => name);

        // Engagement: % of members with ≥50 active DAYS in the school year
        const activeDaysByStudent: Record<string, Set<string>> = {};
        teamYearLogs.forEach(l => {
          if (!activeDaysByStudent[l.student_id]) activeDaysByStudent[l.student_id] = new Set();
          activeDaysByStudent[l.student_id].add(l.date);
        });
        const studentsWithThreshold = Object.values(activeDaysByStudent).filter(s => s.size >= 50).length;
        const engagementPct = teamStudents.length > 0
          ? Math.round((studentsWithThreshold / teamStudents.length) * 100)
          : 0;

        // Consistency: longest team streak in school year
        const teamStreak = calcLongestStreak(teamYearLogs);

        // Personal best streak in school year — all tied top names
        let personalBestNames: string[] = [];
        let personalBestDays = 0;
        teamStudents.forEach(s => {
          const sLogs = teamYearLogs.filter(l => l.student_id === s.id);
          const sStreak = calcLongestStreak(sLogs);
          if (sStreak > personalBestDays) {
            personalBestDays = sStreak;
            personalBestNames = [s.display_name];
          } else if (sStreak === personalBestDays && sStreak > 0) {
            personalBestNames.push(s.display_name);
          }
        });

        // Top 3 km — include all tied entries at the 3rd-place threshold
        const kmByStudent: Record<string, { name: string; km: number }> = {};
        teamYearLogs.forEach(l => {
          if (l.kilometers && l.kilometers > 0) {
            if (!kmByStudent[l.student_id]) {
              const stu = teamStudents.find(s => s.id === l.student_id);
              kmByStudent[l.student_id] = { name: stu?.display_name || "—", km: 0 };
            }
            kmByStudent[l.student_id].km += l.kilometers;
          }
        });
        const kmSorted = Object.values(kmByStudent).sort((a, b) => b.km - a.km);
        const thirdPlaceRawKm = kmSorted.length >= 3 ? kmSorted[2].km : null;
        const topKmRaw = thirdPlaceRawKm !== null
          ? kmSorted.filter((s, idx) => idx < 3 || s.km === thirdPlaceRawKm)
          : kmSorted;
        const topKm = topKmRaw.map(s => ({ name: s.name, km: Math.round(s.km * 10) / 10 }));
        const allKm = kmSorted.map(s => ({ name: s.name, km: Math.round(s.km * 10) / 10 }));

        const totalKmRaw = Object.values(kmByStudent).reduce((sum, s) => sum + s.km, 0);
        const totalKm = totalKmRaw > 0 ? Math.round(totalKmRaw * 10) / 10 : undefined;

        return {
          id: team.id,
          name: team.name,
          totalStudents: teamStudents.length,
          diversity: newActivityNames.length,
          newActivityNames,
          engagementPct,
          studentsWithThreshold,
          teamStreak,
          personalBestNames,
          personalBestDays,
          topKm,
          allKm,
          totalKm,
        };
      });

      // Kogu kooli top 10 km sel õppeaastal (ainult aktiivsed õpilased)
      const activeStudentIds = new Set(activeStudents.map(s => s.id));
      const kmByStudentAll: Record<string, { name: string; team: string; km: number }> = {};
      yearLogs.forEach(l => {
        if (l.kilometers && l.kilometers > 0 && activeStudentIds.has(l.student_id)) {
          if (!kmByStudentAll[l.student_id]) {
            const stu = activeStudents.find(s => s.id === l.student_id);
            const team = allTeams.find(t => t.id === stu?.team_id);
            kmByStudentAll[l.student_id] = {
              name: stu?.display_name || "—",
              team: team?.name || "—",
              km: 0,
            };
          }
          kmByStudentAll[l.student_id].km += l.kilometers;
        }
      });
      const topKmSchool = Object.values(kmByStudentAll)
        .filter(s => s.km > 0)
        .sort((a, b) => b.km - a.km)
        .map(s => ({ name: s.name, team: s.team, km: Math.round(s.km * 10) / 10 }));

      // Lottery winners for this school year
      const allWinners = await storage.getLotteryWinners();
      const yearWinners = allWinners
        .filter(w => w.week_start >= yearFrom && w.week_start <= yearTo)
        .sort((a, b) => a.week_start.localeCompare(b.week_start));

      const lotteryWinners = yearWinners.map(w => {
        const weekEndDate = new Date(w.week_start + "T00:00:00");
        weekEndDate.setDate(weekEndDate.getDate() + 6);
        const weekEndStr = fmt(weekEndDate);
        const weekLogs = allLogs.filter(l => l.student_id === w.student_id && l.date >= w.week_start && l.date <= weekEndStr);
        const activeDays = new Set(weekLogs.map(l => l.date)).size;
        return {
          week_start: w.week_start,
          student_name: w.student?.display_name || "—",
          team_name: w.team?.name || "—",
          active_days: activeDays,
        };
      });

      res.json({ yearFrom, yearTo, teamStats, lotteryWinners, topKmSchool });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Public Results API ───────────────────────────────────────────────────
  app.get("/api/public/results", async (req, res) => {
    try {
      const searchQuery = (req.query.search as string || "").trim().toLowerCase();
      const filterTeamId = req.query.team_id as string | undefined;
      const weekOffset = parseInt(req.query.week_offset as string || "0", 10) || 0;

      const allTeams = await storage.getTeams();
      const allStudents = await storage.getStudents();
      const activeStudents = allStudents.filter(s => s.is_active);

      const now = new Date();
      const day = now.getDay();
      let daysBack: number;
      if (day === 1) daysBack = 0;
      else if (day === 2) daysBack = 1;
      else if (day === 3) daysBack = 2;
      else if (day === 4) daysBack = 3;
      else if (day === 5) daysBack = 4;
      else if (day === 6) daysBack = 5;
      else daysBack = 6;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - daysBack + weekOffset * 7);
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const fmt = (d: Date) => d.toISOString().split("T")[0];
      const weekStartStr = fmt(weekStart);
      const weekEndStr = fmt(weekEnd);

      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const allLogs = await storage.getActivityLogs();
      const allActivityTypes = await storage.getActivityTypes();
      const weekLogs = allLogs.filter(l => l.date >= weekStartStr && l.date <= weekEndStr);
      const monthLogs = allLogs.filter(l => l.date >= fmt(monthStart) && l.date <= fmt(monthEnd));

      const teamMap = new Map(allTeams.map(t => [t.id, t]));

      const teamMonthLogs: Record<string, typeof allLogs> = {};
      const teamAllLogs: Record<string, typeof allLogs> = {};
      for (const t of allTeams) {
        const studentIds = activeStudents.filter(s => s.team_id === t.id).map(s => s.id);
        teamMonthLogs[t.id] = monthLogs.filter(l => studentIds.includes(l.student_id));
        teamAllLogs[t.id] = allLogs.filter(l => studentIds.includes(l.student_id));
      }
      const teamActiveDays: Record<string, number> = {};
      const teamEngagement: Record<string, number> = {};
      const teamDiversity: Record<string, number> = {};
      const teamActivityTypes: Record<string, string[]> = {};
      for (const t of allTeams) {
        const tLogs = teamMonthLogs[t.id];
        const tAllLogs = teamAllLogs[t.id];
        teamActiveDays[t.id] = calcLongestStreak(tLogs);
        const ptsByStudent: Record<string, number> = {};
        tLogs.forEach(l => { ptsByStudent[l.student_id] = (ptsByStudent[l.student_id] || 0) + l.points; });
        teamEngagement[t.id] = t.student_count > 0 ? Object.values(ptsByStudent).filter(p => p >= 10).length / t.student_count * 100 : 0;
        const logTypes = tAllLogs.filter(l => l.activity_type).map(l => l.activity_type!);
        const tableTypes = allActivityTypes.filter(at => at.team_id === t.id).map(at => at.activity_name);
        const types = [...new Set([...logTypes, ...tableTypes])];
        teamDiversity[t.id] = types.length;
        teamActivityTypes[t.id] = types;
      }
      const bestConsistencyId = allTeams.reduce((best, t) => teamActiveDays[t.id] > teamActiveDays[best.id] ? t : best, allTeams[0]).id;
      const bestEngagementId = allTeams.reduce((best, t) => teamEngagement[t.id] > teamEngagement[best.id] ? t : best, allTeams[0]).id;
      const bestDiversityId = allTeams.reduce((best, t) => teamDiversity[t.id] > teamDiversity[best.id] ? t : best, allTeams[0]).id;

      let filteredStudents = activeStudents;
      if (searchQuery) {
        filteredStudents = filteredStudents.filter(s =>
          s.full_name.toLowerCase().includes(searchQuery) ||
          s.display_name.toLowerCase().includes(searchQuery)
        );
      }
      if (filterTeamId) {
        filteredStudents = filteredStudents.filter(s => s.team_id === filterTeamId);
      }

      const syStartYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
      const yearFrom = `${syStartYear}-09-01`;
      const yearTo = `${syStartYear + 1}-06-30`;
      const schoolYearLogs = allLogs.filter(l => l.date >= yearFrom && l.date <= yearTo);

      const studentResults = filteredStudents.map(s => {
        const sWeekLogs = weekLogs.filter(l => l.student_id === s.id);
        const sMonthLogs = monthLogs.filter(l => l.student_id === s.id);
        const sAllLogs = allLogs.filter(l => l.student_id === s.id);
        const sYearLogs = schoolYearLogs.filter(l => l.student_id === s.id);

        const weekPoints = sWeekLogs.reduce((sum, l) => sum + l.points, 0);
        const monthPoints = sMonthLogs.reduce((sum, l) => sum + l.points, 0);
        const totalPoints = sAllLogs.reduce((sum, l) => sum + l.points, 0);
        const weekKm = sWeekLogs.reduce((sum, l) => sum + (l.kilometers || 0), 0);
        const monthKm = sMonthLogs.reduce((sum, l) => sum + (l.kilometers || 0), 0);
        const totalKm = sAllLogs.reduce((sum, l) => sum + (l.kilometers || 0), 0);
        const activeDaysThisWeek = [...new Set(sWeekLogs.filter(l => l.points > 0).map(l => l.date))];
        const activityTypes = [...new Set(sAllLogs.filter(l => l.activity_type).map(l => l.activity_type!))];
        const weekMinutes = sWeekLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);
        // Per-day km/min for table display
        const dayData: Record<string, { km: number; minutes: number }> = {};
        for (const log of sWeekLogs) {
          if (!dayData[log.date]) dayData[log.date] = { km: 0, minutes: 0 };
          dayData[log.date].km += Number(log.kilometers || 0);
          dayData[log.date].minutes += Number(log.minutes || 0);
        }

        const monthMinutes = sMonthLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);
        const monthStreak = calcLongestStreak(sMonthLogs);

        const yearPoints = new Set(sYearLogs.map(l => l.date)).size;
        const yearKm = sYearLogs.reduce((sum, l) => sum + (l.kilometers || 0), 0);
        const yearMinutes = sYearLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);
        const yearStreak = calcLongestStreak(sYearLogs);

        const teamAwards: string[] = [];
        if (s.team_id === bestConsistencyId && teamActiveDays[bestConsistencyId] > 0) teamAwards.push("Järjepidevus");
        if (s.team_id === bestEngagementId && teamEngagement[bestEngagementId] > 0) teamAwards.push("Kaasatus");
        if (s.team_id === bestDiversityId && teamDiversity[bestDiversityId] > 0) teamAwards.push("Mitmekesisus");

        return {
          id: s.id,
          display_name: s.display_name,
          full_name: s.full_name,
          team_id: s.team_id,
          team_name: teamMap.get(s.team_id)?.name || "—",
          weekPoints,
          monthPoints,
          totalPoints,
          weekKm: Math.round(weekKm * 10) / 10,
          weekMinutes,
          monthKm: Math.round(monthKm * 10) / 10,
          monthMinutes,
          monthStreak,
          totalKm: Math.round(totalKm * 10) / 10,
          yearPoints,
          yearKm: Math.round(yearKm * 10) / 10,
          yearMinutes,
          yearStreak,
          activeDaysThisWeek,
          dayData,
          activityTypes,
          lotteryEligible: weekPoints >= 3,
          teamAwards,
        };
      });

      const topByKm = activeStudents
        .map(s => {
          const totalKm = allLogs.filter(l => l.student_id === s.id).reduce((sum, l) => sum + (l.kilometers || 0), 0);
          return { display_name: s.display_name, team_name: teamMap.get(s.team_id)?.name || "—", totalKm: Math.round(totalKm * 10) / 10 };
        })
        .filter(s => s.totalKm > 0)
        .sort((a, b) => b.totalKm - a.totalKm)
        .slice(0, 6);

      res.json({
        students: studentResults,
        topByKm,
        teams: allTeams.map(t => ({ id: t.id, name: t.name, activityTypes: teamActivityTypes[t.id] || [] })),
        weekStart: weekStartStr,
        weekEnd: weekEndStr,
      });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Diplomid ───────────────────────────────────────────────────────────────
  app.get("/api/diplomid", async (req, res) => {
    if (!req.session.isAdmin) return res.status(401).json({ error: "Unauthorized" });
    try {
      const allTeams = await storage.getTeams();
      const allStudents = await storage.getStudents();
      const activeStudents = allStudents.filter(s => s.is_active);

      const now = new Date();
      const syStartYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
      const yearFrom = `${syStartYear}-09-01`;
      const yearTo = `${syStartYear + 1}-06-30`;

      const allYearLogs = await storage.getActivityLogs({ dateFrom: yearFrom, dateTo: yearTo });

      const teamMap = new Map(allTeams.map(t => [t.id, t]));

      const results = activeStudents
        .map(s => {
          const sLogs = allYearLogs.filter(l => l.student_id === s.id);
          const yearPoints = new Set(sLogs.map(l => l.date)).size;
          if (yearPoints === 0) return null;

          const yearKm = sLogs.reduce((sum, l) => sum + (l.kilometers || 0), 0);
          const yearMinutes = sLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);
          const yearStreak = calcLongestStreak(sLogs);
          const team = teamMap.get(s.team_id);

          return {
            id: s.id,
            full_name: s.full_name,
            display_name: s.display_name,
            class_number: s.class_number,
            team_id: s.team_id,
            team_name: team?.name || "—",
            team_sort_order: team?.sort_order ?? 99,
            yearPoints,
            yearKm: Math.round(yearKm * 10) / 10,
            yearMinutes,
            yearStreak,
            schoolYear: `${syStartYear}/${syStartYear + 1}`,
          };
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (a!.team_sort_order !== b!.team_sort_order) return a!.team_sort_order - b!.team_sort_order;
          return a!.full_name.localeCompare(b!.full_name, "et");
        });

      res.json(results);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Stats ──────────────────────────────────────────────────────────────────
  app.get("/api/stats", async (req, res) => {
    try {
      const allStudents = await storage.getStudents();
      const allLogs = await storage.getActivityLogs();
      const allTeams = await storage.getTeams();
      const activityTypes = await storage.getActivityTypes();

      const uniqueActivityNames = new Set(activityTypes.map(t => t.activity_name.toLowerCase()));

      res.json({
        studentCount: allStudents.length,
        logCount: allLogs.length,
        teamCount: allTeams.length,
        activityTypeCount: uniqueActivityNames.size,
      });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  // ── Messages (public → admin) ───────────────────────────────────────────────
  app.post("/api/public/message", async (req, res) => {
    try {
      if (req.body.website) return res.json({ success: true });
      const parsed = insertMessageSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Vigased andmed", details: parsed.error.flatten() });
      const msg = await storage.createMessage(parsed.data);
      res.json(msg);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.get("/api/messages", async (req, res) => {
    try {
      const msgs = await storage.getMessages();
      res.json(msgs);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.patch("/api/messages/:id/read", async (req, res) => {
    try {
      await storage.markMessageRead(req.params.id);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/messages/:id", async (req, res) => {
    try {
      await storage.deleteMessage(req.params.id);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  return httpServer;
}
