import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertTeamSchema, insertStudentSchema, insertActivityLogSchema, insertActivityTypeSchema, insertLotteryWinnerSchema } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {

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

  app.patch("/api/students/:id", async (req, res) => {
    try {
      const student = await storage.updateStudent(req.params.id, req.body);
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
      const results = [];
      for (const log of logs) {
        const parsed = insertActivityLogSchema.safeParse(log);
        if (parsed.success) {
          results.push(await storage.upsertActivityLog(parsed.data));
        }
      }
      res.json(results);
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  app.delete("/api/activity-logs/:id", async (req, res) => {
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

  app.post("/api/activity-types", async (req, res) => {
    try {
      const parsed = insertActivityTypeSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error });
      const type = await storage.createActivityType(parsed.data);
      res.status(201).json(type);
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
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      res.json({ csv: text });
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
    "Lapsevanem": "Õpetajad",
    "Kogukonna liige": "Õpetajad",
    "Kooli töötaja (sh lasteaed)": "Õpetajad",
  };

  const CATEGORY_TO_CLASS: Record<string, number> = {
    "1. klass": 1, "2. klass": 2, "3. klass": 3, "4. klass": 4,
    "5. klass": 5, "6. klass": 6, "7. klass": 7, "8. klass": 8, "9. klass": 9,
    "Kooli töötaja (sh lasteaed)": 0, "Lapsevanem": 0, "Kogukonna liige": 0,
  };

  app.get("/api/public/categories", async (_req, res) => {
    try {
      res.json([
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
      if (classNum > 0) {
        filtered = teamStudents.filter(s => s.class_number === classNum && s.is_active);
      } else {
        filtered = teamStudents.filter(s => s.class_number === 0 && s.is_active);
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

  app.post("/api/public/submit", async (req, res) => {
    try {
      const { name, category, date, activity_type, minutes, kilometers } = req.body;

      if (!name || !category || !date) {
        return res.status(400).json({ error: "Nimi, kategooria ja kuupäev on kohustuslikud" });
      }

      const parsedMinutes = minutes ? parseInt(String(minutes)) : null;
      const parsedKm = kilometers ? parseFloat(String(kilometers)) : null;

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
        source: "public",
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

  // ── Stats ──────────────────────────────────────────────────────────────────
  app.get("/api/stats", async (req, res) => {
    try {
      const allStudents = await storage.getStudents();
      const allLogs = await storage.getActivityLogs();
      const allTeams = await storage.getTeams();
      const activityTypes = await storage.getActivityTypes();

      res.json({
        studentCount: allStudents.length,
        logCount: allLogs.length,
        teamCount: allTeams.length,
        activityTypeCount: activityTypes.length,
      });
    } catch (e) {
      res.status(500).json({ error: String(e) });
    }
  });

  return httpServer;
}
