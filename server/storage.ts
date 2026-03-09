import { db } from "./db";
import {
  teams, students, activity_logs, activity_types, lottery_winners, settings, email_subscriptions,
  type Team, type InsertTeam, type Student, type InsertStudent,
  type ActivityLog, type InsertActivityLog, type ActivityType, type InsertActivityType,
  type LotteryWinner, type InsertLotteryWinner, type Setting,
  type EmailSubscription, type InsertEmailSubscription
} from "@shared/schema";
import { eq, and, gte, lte, sql, inArray, isNull, isNotNull } from "drizzle-orm";

export interface IStorage {
  // Teams
  getTeams(): Promise<Team[]>;
  getTeam(id: string): Promise<Team | undefined>;
  createTeam(team: InsertTeam): Promise<Team>;
  updateTeam(id: string, team: Partial<InsertTeam>): Promise<Team>;
  deleteTeam(id: string): Promise<void>;

  // Students
  getStudents(teamId?: string): Promise<Student[]>;
  getStudent(id: string): Promise<Student | undefined>;
  createStudent(student: InsertStudent): Promise<Student>;
  updateStudent(id: string, student: Partial<InsertStudent>): Promise<Student>;
  deleteStudent(id: string): Promise<void>;

  // Activity Logs
  getActivityLogs(filters?: { studentId?: string; dateFrom?: string; dateTo?: string; teamId?: string }): Promise<ActivityLog[]>;
  upsertActivityLog(log: InsertActivityLog): Promise<ActivityLog>;
  deleteActivityLog(id: string): Promise<void>;
  deleteActivityLogsForWeek(weekStart: string, weekEnd: string): Promise<void>;

  // Activity Types
  getActivityTypes(teamId?: string): Promise<ActivityType[]>;
  createActivityType(type: InsertActivityType): Promise<ActivityType>;
  mergeActivityTypes(sourceNames: string[], targetName: string): Promise<{ updatedLogs: number; updatedTypes: number; deletedDuplicates: number }>;

  // Lottery Winners
  getLotteryWinners(): Promise<(LotteryWinner & { student?: Student; team?: Team })[]>;
  createLotteryWinner(winner: InsertLotteryWinner): Promise<LotteryWinner>;
  deleteLotteryWinner(id: string): Promise<void>;

  // Settings
  getSetting(key: string): Promise<Setting | undefined>;
  setSetting(key: string, value: string): Promise<Setting>;
  getAllSettings(): Promise<Setting[]>;

  // Email Subscriptions
  createEmailSubscription(sub: InsertEmailSubscription): Promise<EmailSubscription>;
  getActiveEmailSubscriptions(): Promise<EmailSubscription[]>;
  getAllEmailSubscriptions(): Promise<EmailSubscription[]>;
  deleteEmailSubscription(id: string): Promise<void>;

  // Seed check
  isSeeded(): Promise<boolean>;
}

export const storage: IStorage = {
  async getTeams() {
    return db.select().from(teams);
  },

  async getTeam(id) {
    const [team] = await db.select().from(teams).where(eq(teams.id, id));
    return team;
  },

  async createTeam(team) {
    const [created] = await db.insert(teams).values(team).returning();
    return created;
  },

  async updateTeam(id, team) {
    const [updated] = await db.update(teams).set(team).where(eq(teams.id, id)).returning();
    return updated;
  },

  async deleteTeam(id) {
    await db.delete(teams).where(eq(teams.id, id));
  },

  async getStudents(teamId) {
    if (teamId) {
      return db.select().from(students).where(eq(students.team_id, teamId));
    }
    return db.select().from(students);
  },

  async getStudent(id) {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student;
  },

  async createStudent(student) {
    const [created] = await db.insert(students).values(student).returning();
    return created;
  },

  async updateStudent(id, student) {
    const [updated] = await db.update(students).set(student).where(eq(students.id, id)).returning();
    return updated;
  },

  async deleteStudent(id) {
    await db.delete(students).where(eq(students.id, id));
  },

  async getActivityLogs(filters) {
    let query = db.select().from(activity_logs);
    const conditions = [];

    if (filters?.studentId) {
      conditions.push(eq(activity_logs.student_id, filters.studentId));
    }
    if (filters?.dateFrom) {
      conditions.push(gte(activity_logs.date, filters.dateFrom));
    }
    if (filters?.dateTo) {
      conditions.push(lte(activity_logs.date, filters.dateTo));
    }
    if (filters?.teamId) {
      const teamStudents = await db.select({ id: students.id }).from(students).where(eq(students.team_id, filters.teamId));
      const ids = teamStudents.map(s => s.id);
      if (ids.length > 0) {
        conditions.push(inArray(activity_logs.student_id, ids));
      }
    }

    if (conditions.length > 0) {
      return (query as any).where(and(...conditions));
    }
    return query;
  },

  async upsertActivityLog(log) {
    const existing = await db.select()
      .from(activity_logs)
      .where(and(eq(activity_logs.student_id, log.student_id), eq(activity_logs.date, log.date)));

    if (existing.length > 0 && log.source === "manual") {
      const updateData: Record<string, any> = { activity_type: log.activity_type, points: log.points, source: log.source };
      if (log.minutes !== undefined) updateData.minutes = log.minutes;
      if (log.kilometers !== undefined) updateData.kilometers = log.kilometers;
      if (log.submitted_name !== undefined) updateData.submitted_name = log.submitted_name;
      const [updated] = await db.update(activity_logs)
        .set(updateData)
        .where(eq(activity_logs.id, existing[0].id))
        .returning();
      return updated;
    } else if (existing.length > 0) {
      const newLog = { ...log, points: 0 };
      const [created] = await db.insert(activity_logs).values(newLog).returning();
      return created;
    } else {
      const [created] = await db.insert(activity_logs).values(log).returning();
      return created;
    }
  },

  async deleteActivityLog(id) {
    await db.delete(activity_logs).where(eq(activity_logs.id, id));
  },

  async deleteActivityLogsForWeek(weekStart, weekEnd) {
    await db.delete(activity_logs)
      .where(and(gte(activity_logs.date, weekStart), lte(activity_logs.date, weekEnd)));
  },

  async getActivityTypes(teamId) {
    if (teamId) {
      return db.select().from(activity_types).where(eq(activity_types.team_id, teamId));
    }
    return db.select().from(activity_types);
  },

  async createActivityType(type) {
    const [created] = await db.insert(activity_types).values(type).returning();
    return created;
  },

  async mergeActivityTypes(sourceNames, targetName) {
    const lowerSources = sourceNames.map(n => n.toLowerCase());

    const logsResult = await db.execute(
      sql`UPDATE activity_logs SET activity_type = ${targetName} WHERE LOWER(activity_type) IN (${sql.join(lowerSources.map(s => sql`${s}`), sql`, `)})`
    );
    const updatedLogs = Number((logsResult as any).rowCount ?? 0);

    const typesResult = await db.execute(
      sql`UPDATE activity_types SET activity_name = ${targetName} WHERE LOWER(activity_name) IN (${sql.join(lowerSources.map(s => sql`${s}`), sql`, `)})`
    );
    const updatedTypes = Number((typesResult as any).rowCount ?? 0);

    const dupResult = await db.execute(
      sql`DELETE FROM activity_types WHERE id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY team_id, LOWER(activity_name) ORDER BY logged_at ASC) AS rn
          FROM activity_types
        ) sub WHERE sub.rn > 1
      )`
    );
    const deletedDuplicates = Number((dupResult as any).rowCount ?? 0);

    return { updatedLogs, updatedTypes, deletedDuplicates };
  },

  async getLotteryWinners() {
    const winners = await db.select().from(lottery_winners);
    const result = [];
    for (const w of winners) {
      const student = await storage.getStudent(w.student_id);
      let team: Team | undefined;
      if (student) {
        team = await storage.getTeam(student.team_id);
      }
      result.push({ ...w, student, team });
    }
    return result.sort((a, b) => new Date(b.drawn_at).getTime() - new Date(a.drawn_at).getTime());
  },

  async createLotteryWinner(winner) {
    const [created] = await db.insert(lottery_winners).values(winner).returning();
    return created;
  },

  async deleteLotteryWinner(id: string) {
    await db.delete(lottery_winners).where(eq(lottery_winners.id, id));
  },

  async getSetting(key) {
    const [setting] = await db.select().from(settings).where(eq(settings.key, key));
    return setting;
  },

  async setSetting(key, value) {
    const existing = await storage.getSetting(key);
    if (existing) {
      const [updated] = await db.update(settings)
        .set({ value, updated_at: new Date() })
        .where(eq(settings.key, key))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(settings).values({ key, value }).returning();
      return created;
    }
  },

  async getAllSettings() {
    return db.select().from(settings);
  },

  async createEmailSubscription(sub) {
    const [created] = await db.insert(email_subscriptions).values(sub).returning();
    return created;
  },

  async getActiveEmailSubscriptions() {
    return db.select().from(email_subscriptions).where(eq(email_subscriptions.is_active, true));
  },

  async getAllEmailSubscriptions() {
    return db.select().from(email_subscriptions);
  },

  async deleteEmailSubscription(id) {
    await db.delete(email_subscriptions).where(eq(email_subscriptions.id, id));
  },

  async isSeeded() {
    const result = await db.select({ count: sql<number>`count(*)` }).from(teams);
    return result[0].count > 0;
  },
};
