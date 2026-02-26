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
