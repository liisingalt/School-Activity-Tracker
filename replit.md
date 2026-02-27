# Liikumispunktide Kogumine

An Estonian school activity tracking admin dashboard.

## Overview

Full-stack app for tracking student physical activity points across 6 school teams. All UI is in Estonian.

## Tech Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + Node.js
- **Database**: PostgreSQL (via Drizzle ORM)
- **AI**: Anthropic Claude (via Replit AI Integrations) for photo analysis
- **Charts**: Recharts
- **Fuzzy matching**: Fuse.js
- **Date handling**: date-fns with Estonian locale
- **Confetti**: canvas-confetti

## Database Schema

- `teams` — 6 teams seeded (1.-2. klass, 3.-4. klass, 5.-6. klass, 7.-8. klass, 9. klass, Õpetajad)
- `students` — 37 students total with full_name, display_name, class_number, is_active
- `activity_logs` — one point per student per day, upserted (no duplicates); optional `minutes`, `kilometers`, `submitted_name` fields
- `activity_types` — per-team activity types
- `lottery_winners` — weekly lottery winner history
- `settings` — key-value store for Google Sheets URL, webhook URL, etc.

## Business Logic

- **Tracking week**: Tuesday → Monday (Estonian arvestusnädal)
- **1 point = 1 active day** per student (max 1 per day)
- **Lottery eligible**: ≥3 points in current Tue–Mon week
- **Kaasatus %**: students with ≥10 monthly points / teams.student_count
- **Järjepidevus**: distinct active days per team per month
- **Mitmekesisus**: unique activity_type values per team

## Pages

- `/` — Dashboard with 4 stat cards and team summary table
- `/sisesta` — 3-tab data entry: manual grid, photo/AI analysis, Google Sheets import
- `/tiimid` — Team and student management (add/edit/delete/toggle active)
- `/ulevaade` — Weekly overview table with color-coded points, minutes/km columns, print support
- `/auhinnad` — Award charts (3 karikad) + animated lottery with confetti
- `/seaded` — Google Sheets sync settings, webhook config, CSV export, week reset
- `/liikumine` — **Public** self-entry landing page (no admin navbar). Category-first flow: pick class/category → select name from filtered dropdown (or enter custom name) → date → km → spordiala → minutes. Fuzzy-matches names to students. Unmatched names auto-create new students. Combines both liikumispunktid and liikumiskilomeetrid forms into one.

## Key Files

- `shared/schema.ts` — All Drizzle ORM schemas
- `server/db.ts` — Database connection
- `server/storage.ts` — Storage interface and implementation
- `server/routes.ts` — All API endpoints + AI photo analysis
- `server/seed.ts` — Full seed data for all 37 students
- `client/src/lib/weekUtils.ts` — Estonian week utilities (Tue–Mon)
- `client/src/App.tsx` — Main app with top navbar routing

## API Endpoints

- `GET/POST /api/teams` — Team CRUD
- `PATCH/DELETE /api/teams/:id`
- `GET/POST /api/students` — Student CRUD (with ?team_id filter)
- `PATCH/DELETE /api/students/:id`
- `GET /api/activity-logs` — With date_from/date_to/team_id/student_id filters
- `POST /api/activity-logs` — Upsert single log
- `POST /api/activity-logs/bulk` — Bulk upsert
- `DELETE /api/activity-logs/week/:weekStart/:weekEnd` — Reset week
- `GET/POST /api/activity-types` — Activity types
- `GET/POST /api/lottery-winners`
- `GET /api/settings` / `PUT /api/settings/:key`
- `POST /api/analyze-photo` — Anthropic Claude vision analysis
- `POST /api/fetch-sheets` — Server-side Google Sheets CSV fetch
- `GET /api/stats` — Aggregate counts
- `GET /api/public/categories` — Category list for public form
- `GET /api/public/names?category=X` — Student names filtered by category/class
- `GET /api/public/activity-suggestions` — Activity type autocomplete
- `POST /api/public/submit` — Public self-entry with fuzzy name matching
