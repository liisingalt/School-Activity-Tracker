import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, date, uuid, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Teams
export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  student_count: integer("student_count").notNull().default(0),
  sort_order: integer("sort_order").notNull().default(99),
});

export const insertTeamSchema = createInsertSchema(teams).omit({ id: true });
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teams.$inferSelect;

// Students
export const students = pgTable("students", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  team_id: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  full_name: text("full_name").notNull(),
  display_name: text("display_name").notNull(),
  class_number: integer("class_number").notNull(),
  is_active: boolean("is_active").notNull().default(true),
});

export const insertStudentSchema = createInsertSchema(students).omit({ id: true });
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof students.$inferSelect;

// Activity Logs
export const activity_logs = pgTable("activity_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  student_id: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  activity_type: text("activity_type"),
  points: integer("points").notNull().default(1),
  source: text("source").notNull().default("manual"),
  minutes: integer("minutes"),
  kilometers: real("kilometers"),
  submitted_name: text("submitted_name"),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertActivityLogSchema = createInsertSchema(activity_logs).omit({ id: true, created_at: true });
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;
export type ActivityLog = typeof activity_logs.$inferSelect;

// Activity Types (per team)
export const activity_types = pgTable("activity_types", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  team_id: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  activity_name: text("activity_name").notNull(),
  first_logged_by: uuid("first_logged_by").references(() => students.id),
  logged_at: timestamp("logged_at").notNull().default(sql`now()`),
});

export const insertActivityTypeSchema = createInsertSchema(activity_types)
  .omit({ id: true })
  .extend({
    logged_at: z.preprocess(
      v => (v === null ? undefined : v),
      z.string()
        .regex(/^\d{4}-\d{2}(-\d{2})?$/, "Format: YYYY-MM or YYYY-MM-DD")
        .refine(s => !isNaN(new Date(s.length === 7 ? s + "-01" : s).getTime()), "Invalid calendar date")
        .transform(s => new Date(s.length === 7 ? s + "-01" : s))
        .optional()
    ),
  });
export type InsertActivityType = z.infer<typeof insertActivityTypeSchema>;
export type ActivityType = typeof activity_types.$inferSelect;

// Lottery Winners
export const lottery_winners = pgTable("lottery_winners", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  student_id: uuid("student_id").notNull().references(() => students.id),
  week_start: date("week_start").notNull(),
  drawn_at: timestamp("drawn_at").notNull().default(sql`now()`),
});

export const insertLotteryWinnerSchema = createInsertSchema(lottery_winners).omit({ id: true, drawn_at: true });
export type InsertLotteryWinner = z.infer<typeof insertLotteryWinnerSchema>;
export type LotteryWinner = typeof lottery_winners.$inferSelect;

// Settings (key-value store)
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`),
});

export type Setting = typeof settings.$inferSelect;

// Email Subscriptions
export const email_subscriptions = pgTable("email_subscriptions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  weekday: integer("weekday").notNull(),
  is_active: boolean("is_active").notNull().default(true),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertEmailSubscriptionSchema = createInsertSchema(email_subscriptions).omit({ id: true, created_at: true });
export type InsertEmailSubscription = z.infer<typeof insertEmailSubscriptionSchema>;
export type EmailSubscription = typeof email_subscriptions.$inferSelect;

// Messages (public → admin)
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  class_name: text("class_name").notNull(),
  sender_name: text("sender_name").notNull(),
  email: text("email"),
  message: text("message").notNull(),
  is_read: boolean("is_read").notNull().default(false),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, created_at: true, is_read: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Group Activity Logs
export const group_activity_logs = pgTable("group_activity_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  team_id: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  activity_type: text("activity_type"),
  kilometers: real("kilometers"),
  minutes: integer("minutes"),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertGroupActivityLogSchema = createInsertSchema(group_activity_logs).omit({ id: true, created_at: true });
export type InsertGroupActivityLog = z.infer<typeof insertGroupActivityLogSchema>;
export type GroupActivityLog = typeof group_activity_logs.$inferSelect;

// Legacy user table (kept for compatibility)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
