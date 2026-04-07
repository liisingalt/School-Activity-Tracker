import { db } from "./db";
import {
  teams, students, activity_logs, activity_types, lottery_winners, settings, email_subscriptions, messages, group_activity_logs,
  type Team, type InsertTeam, type Student, type InsertStudent,
  type ActivityLog, type InsertActivityLog, type ActivityType, type InsertActivityType,
  type LotteryWinner, type InsertLotteryWinner, type Setting,
  type EmailSubscription, type InsertEmailSubscription,
  type Message, type InsertMessage,
  type GroupActivityLog, type InsertGroupActivityLog,
} from "@shared/schema";
import { eq, and, gte, lte, sql, inArray, isNull, isNotNull, asc } from "drizzle-orm";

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
  updateActivityLog(id: string, data: Partial<{ date: string; activity_type: string | null; kilometers: number | null; minutes: number | null; submitted_name: string | null }>): Promise<ActivityLog>;
  deleteActivityLog(id: string): Promise<void>;
  deleteActivityLogsForWeek(weekStart: string, weekEnd: string): Promise<void>;

  // Activity Types
  getActivityTypes(teamId?: string): Promise<ActivityType[]>;
  createActivityType(type: InsertActivityType): Promise<ActivityType>;
  updateActivityTypeLoggedAt(id: string, loggedAt: Date): Promise<ActivityType>;
  mergeActivityTypes(sourceNames: string[], targetName: string): Promise<{ updatedLogs: number; updatedTypes: number; deletedDuplicates: number }>;
  renameActivityType(id: string, newName: string): Promise<{ updatedLogs: number }>;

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

  // Messages
  createMessage(msg: InsertMessage): Promise<Message>;
  getMessages(): Promise<Message[]>;
  markMessageRead(id: string): Promise<void>;
  deleteMessage(id: string): Promise<void>;

  // Group Activity Logs
  getGroupActivityLogs(): Promise<GroupActivityLog[]>;
  createGroupActivityLog(log: InsertGroupActivityLog): Promise<GroupActivityLog>;
  updateGroupActivityLog(id: string, data: Partial<{ date: string; activity_type: string | null; kilometers: number | null; minutes: number | null }>): Promise<GroupActivityLog>;
  deleteGroupActivityLog(id: string): Promise<void>;

  // Seed check
  isSeeded(): Promise<boolean>;
}

export const storage: IStorage = {
  async getTeams() {
    return db.select().from(teams).orderBy(asc(teams.sort_order));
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

    if (existing.length > 0 && (log.source === "manual" || log.source === "nadal")) {
      // Manual/nadal overwrite: replace values but always keep points=1
      const updateData: Record<string, any> = {
        activity_type: log.activity_type,
        points: 1,
        source: log.source,
      };
      if (log.minutes !== undefined) updateData.minutes = log.minutes;
      if (log.kilometers !== undefined) updateData.kilometers = log.kilometers;
      if (log.submitted_name !== undefined) updateData.submitted_name = log.submitted_name;
      const [updated] = await db.update(activity_logs)
        .set(updateData)
        .where(eq(activity_logs.id, existing[0].id))
        .returning();
      return updated;
    } else if (existing.length > 0 && (log.source === "form" || log.source === "public")) {
      // Form/public import: accumulate km and minutes, but skip exact duplicates
      const ex = existing[0];
      const inKm = log.kilometers !== undefined && log.kilometers !== null ? Number(log.kilometers) : 0;
      const inMin = log.minutes !== undefined && log.minutes !== null ? Number(log.minutes) : 0;
      const exKm = ex.kilometers !== null ? Number(ex.kilometers) : 0;
      const exMin = ex.minutes !== null ? Number(ex.minutes) : 0;

      // Skip if exact same values (duplicate guard — regardless of source)
      const sameKm = inKm === exKm;
      const sameMin = inMin === exMin;
      const sameActivity = (!log.activity_type && !ex.activity_type) || log.activity_type === ex.activity_type;
      if (sameKm && sameMin && sameActivity) {
        return ex;
      }

      // Accumulate km/min only when new value differs from existing
      const updateData: Record<string, any> = {
        points: 1, // Always 1 point per day
      };
      if (inKm > 0 && inKm !== exKm) updateData.kilometers = exKm + inKm;
      if (inMin > 0 && inMin !== exMin) updateData.minutes = exMin + inMin;
      if (log.activity_type && !sameActivity) updateData.activity_type = log.activity_type;

      if (Object.keys(updateData).length > 1) { // more than just points
        const [updated] = await db.update(activity_logs)
          .set(updateData)
          .where(eq(activity_logs.id, ex.id))
          .returning();
        return updated;
      }
      return ex;
    } else if (existing.length > 0) {
      // Any other source with existing entry: just update, keep points=1
      return existing[0];
    } else {
      // New entry: always points=1
      const [created] = await db.insert(activity_logs).values({ ...log, points: 1 }).returning();
      return created;
    }
  },

  async updateActivityLog(id, data) {
    const [updated] = await db.update(activity_logs).set(data).where(eq(activity_logs.id, id)).returning();
    return updated;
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
    const [created] = await db.insert(activity_types).values({
      team_id: type.team_id,
      activity_name: type.activity_name,
      ...(type.first_logged_by !== undefined ? { first_logged_by: type.first_logged_by } : {}),
      ...(type.logged_at !== undefined ? { logged_at: type.logged_at } : {}),
    }).returning();
    return created;
  },

  async updateActivityTypeLoggedAt(id, loggedAt) {
    const [updated] = await db.update(activity_types).set({ logged_at: loggedAt }).where(eq(activity_types.id, id)).returning();
    if (!updated) throw new Error("Activity type not found");
    return updated;
  },

  async mergeActivityTypes(sourceNames, targetName) {
    const lowerSources = sourceNames.map(n => n.toLowerCase());

    const logsResult = await db.execute(
      sql`UPDATE activity_logs SET activity_type = ${targetName} WHERE LOWER(activity_type) IN (${sql.join(lowerSources.map(s => sql`${s}`), sql`, `)})`
    );
    const updatedLogs = Number((logsResult as any).rowCount ?? 0);

    const allTypes = await db.select().from(activity_types);
    const toProcess = allTypes.filter(t => lowerSources.includes(t.activity_name.toLowerCase()));

    const byTeam: Record<string, typeof toProcess> = {};
    for (const t of toProcess) {
      if (!byTeam[t.team_id]) byTeam[t.team_id] = [];
      byTeam[t.team_id].push(t);
    }

    let updatedTypes = 0;
    let deletedDuplicates = 0;
    for (const teamId of Object.keys(byTeam)) {
      const records = byTeam[teamId];
      const existingTarget = allTypes.find(t => t.team_id === teamId && t.activity_name.toLowerCase() === targetName.toLowerCase() && !lowerSources.includes(t.activity_name.toLowerCase()));

      if (existingTarget) {
        for (const rec of records) {
          await db.delete(activity_types).where(eq(activity_types.id, rec.id));
          deletedDuplicates++;
        }
      } else {
        const [keep, ...rest] = records;
        await db.update(activity_types).set({ activity_name: targetName }).where(eq(activity_types.id, keep.id));
        updatedTypes++;
        for (const dup of rest) {
          await db.delete(activity_types).where(eq(activity_types.id, dup.id));
          deletedDuplicates++;
        }
      }
    }

    return { updatedLogs, updatedTypes, deletedDuplicates };
  },

  async renameActivityType(id, newName) {
    const [existing] = await db.select().from(activity_types).where(eq(activity_types.id, id));
    if (!existing) throw new Error("Activity type not found");
    const oldName = existing.activity_name;
    const teamId = existing.team_id;
    await db.update(activity_types).set({ activity_name: newName }).where(eq(activity_types.id, id));
    const logsResult = await db.execute(
      sql`UPDATE activity_logs SET activity_type = ${newName}
          WHERE activity_type = ${oldName}
          AND student_id IN (SELECT id FROM students WHERE team_id = ${teamId})`
    );
    const updatedLogs = Number((logsResult as any).rowCount ?? 0);
    return { updatedLogs };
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

  async createMessage(msg) {
    const [created] = await db.insert(messages).values(msg).returning();
    return created;
  },

  async getMessages() {
    return db.select().from(messages).orderBy(sql`${messages.created_at} DESC`);
  },

  async markMessageRead(id) {
    await db.update(messages).set({ is_read: true }).where(eq(messages.id, id));
  },

  async deleteMessage(id) {
    await db.delete(messages).where(eq(messages.id, id));
  },

  async isSeeded() {
    const result = await db.select({ count: sql<number>`count(*)` }).from(teams);
    return result[0].count > 0;
  },

  async getGroupActivityLogs() {
    return db.select().from(group_activity_logs).orderBy(sql`${group_activity_logs.created_at} DESC`);
  },

  async createGroupActivityLog(log) {
    const [created] = await db.insert(group_activity_logs).values(log).returning();
    return created;
  },

  async updateGroupActivityLog(id, data) {
    const [updated] = await db.update(group_activity_logs).set(data).where(eq(group_activity_logs.id, id)).returning();
    return updated;
  },

  async deleteGroupActivityLog(id) {
    await db.delete(group_activity_logs).where(eq(group_activity_logs.id, id));
  },
};
