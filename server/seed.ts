import { storage } from "./storage";
import { db } from "./db";
import { activity_logs, students, settings, activity_types } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

const SEED_DATA = {
  teams: [
    {
      name: "Lasteaia laps",
      sort_order: 0,
      student_count: 0,
      students: [],
    },
    {
      name: "1.-2. klass",
      sort_order: 1,
      student_count: 5,
      students: [
        { full_name: "Eke Reinart", display_name: "Eke", class_number: 1 },
        { full_name: "Isabella Nõgu", display_name: "Isabella", class_number: 2 },
        { full_name: "Brandon Miil", display_name: "Brandon", class_number: 2 },
        { full_name: "Erlend Saarkoppel", display_name: "Erlend", class_number: 2 },
        { full_name: "Ranno Raud", display_name: "Ranno", class_number: 2 },
      ],
    },
    {
      name: "3.-4. klass",
      sort_order: 2,
      student_count: 6,
      students: [
        { full_name: "Daniel Ustinov", display_name: "Daniel", class_number: 3 },
        { full_name: "Sandra Šonšain", display_name: "Sandra", class_number: 3 },
        { full_name: "Seliise Soidla", display_name: "Seliise", class_number: 3 },
        { full_name: "Nete Maivel", display_name: "Nete", class_number: 4 },
        { full_name: "Oliver Kauge", display_name: "Oliver", class_number: 4 },
        { full_name: "Rasmus Tagaküla", display_name: "Rasmus", class_number: 4 },
      ],
    },
    {
      name: "5.-6. klass",
      sort_order: 3,
      student_count: 10,
      students: [
        { full_name: "Emilia Nõgu", display_name: "Emilia", class_number: 5 },
        { full_name: "Gleede Rõõm Kärner", display_name: "Gleede", class_number: 5 },
        { full_name: "Jannar Lest", display_name: "Jannar", class_number: 5 },
        { full_name: "Kaspar Martin Grubnik", display_name: "Kaspar", class_number: 5 },
        { full_name: "Niklas Johanson", display_name: "Niklas", class_number: 5 },
        { full_name: "Sofia Hammad", display_name: "Sofia", class_number: 5 },
        { full_name: "Johannes Põldoja", display_name: "Johannes", class_number: 6 },
        { full_name: "Martin Siig", display_name: "Martin", class_number: 6 },
        { full_name: "Oliver Nõgu", display_name: "Oliver", class_number: 6 },
        { full_name: "Tristan Timmu Preitof", display_name: "Tristan", class_number: 6 },
      ],
    },
    {
      name: "7.-8. klass",
      sort_order: 4,
      student_count: 10,
      students: [
        { full_name: "Adele Maivel", display_name: "Adele", class_number: 7 },
        { full_name: "Alisa Halkina", display_name: "Alisa", class_number: 7 },
        { full_name: "Mia-Cristella Vuori", display_name: "Mia-Cristella", class_number: 7 },
        { full_name: "Aleksandra Laks", display_name: "Aleksandra", class_number: 8 },
        { full_name: "Erik Nöör", display_name: "Erik", class_number: 8 },
        { full_name: "Frida-Johanna Laks", display_name: "Frida-Johanna", class_number: 8 },
        { full_name: "Marie Rebecca Aule", display_name: "Marie", class_number: 8 },
        { full_name: "Mia-Sylvia Laks", display_name: "Mia-Sylvia", class_number: 8 },
        { full_name: "Triinu Kärner", display_name: "Triinu", class_number: 8 },
        { full_name: "Casandra Sepp", display_name: "Casandra", class_number: 8 },
      ],
    },
    {
      name: "9. klass",
      sort_order: 5,
      student_count: 6,
      students: [
        { full_name: "Brenda Miil", display_name: "Brenda", class_number: 9 },
        { full_name: "Katre Antonov", display_name: "Katre", class_number: 9 },
        { full_name: "Ibrahim Saarkoppel", display_name: "Ibrahim", class_number: 9 },
        { full_name: "Joosep Tarvis", display_name: "Joosep", class_number: 9 },
        { full_name: "Markus Siig", display_name: "Markus", class_number: 9 },
        { full_name: "Madis Laas", display_name: "Madis", class_number: 9 },
      ],
    },
    {
      name: "Kooli töötaja (sh lasteaed)",
      sort_order: 6,
      student_count: 12,
      students: [],
    },
    {
      name: "Lapsevanem",
      sort_order: 7,
      student_count: 0,
      students: [],
    },
    {
      name: "Kogukonna liige",
      sort_order: 8,
      student_count: 0,
      students: [],
    },
  ],
};

async function runMigrations() {
  const existing = await db.select().from(settings).where(eq(settings.key, "km_min_cleared"));
  if (existing.length === 0) {
    console.log("Running one-time migration: clearing all km/min data...");
    await db.update(activity_logs).set({ kilometers: null, minutes: null });
    await db.insert(settings).values({ key: "km_min_cleared", value: "true" });
    console.log("Migration complete: km/min cleared.");
  }

  const v2 = await db.select().from(settings).where(eq(settings.key, "teams_created_v2"));
  if (v2.length === 0) {
    console.log("Running migration: creating missing teams and reassigning students...");
    let allTeams = await storage.getTeams();
    const requiredTeams = [
      { name: "Lapsevanem", student_count: 0 },
      { name: "Kogukonna liige", student_count: 0 },
    ];
    for (const rt of requiredTeams) {
      if (!allTeams.find(t => t.name === rt.name)) {
        await storage.createTeam(rt);
        console.log(`Created team: ${rt.name}`);
      }
    }
    allTeams = await storage.getTeams();
    const classToTeam: Record<number, string> = { 11: "Lapsevanem", 12: "Kogukonna liige" };
    for (const [classNum, teamName] of Object.entries(classToTeam)) {
      const team = allTeams.find(t => t.name === teamName);
      if (team) {
        await db.update(students).set({ team_id: team.id }).where(eq(students.class_number, Number(classNum)));
        console.log(`Moved class_number=${classNum} students to ${teamName}`);
      }
    }
    await db.insert(settings).values({ key: "teams_created_v2", value: "true" });
    console.log("Migration complete: teams created and students reassigned.");
  }

  const v3 = await db.select().from(settings).where(eq(settings.key, "team_renamed_opetajad_v3"));
  if (v3.length === 0) {
    console.log("Running migration: renaming 'Õpetajad' → 'Kooli töötaja (sh lasteaed)'...");
    await db.execute(sql`UPDATE teams SET name = 'Kooli töötaja (sh lasteaed)' WHERE name = 'Õpetajad'`);
    await db.insert(settings).values({ key: "team_renamed_opetajad_v3", value: "true" });
    console.log("Migration complete: team renamed.");
  }

  const v4 = await db.select().from(settings).where(eq(settings.key, "source_form_to_sheets_v4"));
  if (v4.length === 0) {
    console.log("Running migration: updating source='form' → source='sheets' for Sheets-imported records...");
    const result = await db.execute(sql`UPDATE activity_logs SET source='sheets' WHERE source='form'`);
    await db.insert(settings).values({ key: "source_form_to_sheets_v4", value: "true" });
    console.log("Migration complete: source updated.");
  }

  const v5 = await db.select().from(settings).where(eq(settings.key, "lasteaia_laps_team_v5"));
  if (v5.length === 0) {
    console.log("Running migration: creating 'Lasteaia laps' team and fixing class numbers...");
    let allTeams = await storage.getTeams();
    if (!allTeams.find(t => t.name === "Lasteaia laps")) {
      await storage.createTeam({ name: "Lasteaia laps", student_count: 0 });
      console.log("Created team: Lasteaia laps");
    }
    const workerTeam = allTeams.find(t => t.name === "Kooli töötaja (sh lasteaed)");
    if (workerTeam) {
      await db.execute(sql`UPDATE students SET class_number = 10 WHERE class_number = 0 AND team_id = ${workerTeam.id}`);
      console.log("Updated Kooli töötaja students: class_number 0 → 10");
    }
    await db.insert(settings).values({ key: "lasteaia_laps_team_v5", value: "true" });
    console.log("Migration complete: Lasteaia laps team created.");
  }

  const v6 = await db.select().from(settings).where(eq(settings.key, "team_sort_order_v6"));
  if (v6.length === 0) {
    console.log("Running migration: setting sort_order for all teams...");
    const sortMap: Record<string, number> = {
      "Lasteaia laps": 0,
      "1.-2. klass": 1,
      "3.-4. klass": 2,
      "5.-6. klass": 3,
      "7.-8. klass": 4,
      "9. klass": 5,
      "Kooli töötaja (sh lasteaed)": 6,
      "Lapsevanem": 7,
      "Kogukonna liige": 8,
    };
    for (const [name, order] of Object.entries(sortMap)) {
      await db.execute(sql`UPDATE teams SET sort_order = ${order} WHERE name = ${name}`);
    }
    await db.insert(settings).values({ key: "team_sort_order_v6", value: "true" });
    console.log("Migration complete: team sort_order set.");
  }

  const v7 = await db.select().from(settings).where(eq(settings.key, "backfill_activity_types_v7"));
  if (v7.length === 0) {
    console.log("Running migration: backfilling activity_types from activity_logs...");
    await db.execute(sql`
      INSERT INTO activity_types (id, team_id, activity_name, logged_at)
      SELECT
        gen_random_uuid(),
        s.team_id,
        al.activity_type,
        MIN(al.date)::timestamp
      FROM activity_logs al
      JOIN students s ON s.id = al.student_id
      WHERE al.activity_type IS NOT NULL
        AND al.activity_type != ''
        AND NOT EXISTS (
          SELECT 1 FROM activity_types at2
          WHERE at2.team_id = s.team_id
            AND LOWER(at2.activity_name) = LOWER(al.activity_type)
        )
      GROUP BY s.team_id, al.activity_type
    `);
    await db.insert(settings).values({ key: "backfill_activity_types_v7", value: "true" });
    console.log("Migration complete: activity_types backfilled from logs.");
  }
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
      sort_order: teamData.sort_order,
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
