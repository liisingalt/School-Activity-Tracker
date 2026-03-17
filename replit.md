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
- **Auth**: express-session with SESSION_SECRET

## Database Schema

- `teams` — 6 teams seeded (1.-2. klass, 3.-4. klass, 5.-6. klass, 7.-8. klass, 9. klass, Õpetajad)
- `students` — 37 students total with full_name, display_name, class_number, is_active
- `activity_logs` — multiple entries per student per day allowed (each with own activity_type/km), but only 1 point per day total (first entry gets points=1, subsequent get points=0). Manual source entries upsert first row. Optional `minutes`, `kilometers`, `submitted_name` fields
- `activity_types` — per-team activity types
- `lottery_winners` — weekly lottery winner history
- `settings` — key-value store for Google Sheets URL, webhook URL, admin_password, etc.
- `messages` — public-to-admin messages (class_name, sender_name, email?, message, is_read, created_at)

## Business Logic

- **Tracking week**: Monday → Sunday (E–P)
- **1 point = 1 active day** per student (max 1 per day)
- **Lottery eligible**: ≥3 points in current Mon–Sun week
- **Kaasatus %**: students with ≥10 monthly points / teams.student_count
- **Järjepidevus**: longest consecutive active days streak per team ALL-TIME (calculated by `calcLongestStreak()` in routes.ts from all logs)
- **Mitmekesisus**: unique activity_type values per team (all-time cumulative, not monthly)
- **Email subscriptions**: users subscribe with email + weekday; automated summary sent via Resend integration (setting key: email_from for sender address)
- **Future date blocking**: both /liikumine public form and /lisa admin grid block future dates (client-side max attribute + server-side validation)
- **School year summary**: /ulevaade shows per-student school year stats (Õ.a. active days, streak, km, min); school year = Sept 1 to June 30
- **Activity type merge**: POST /api/activity-types/merge with {source_names, target_name} updates all logs and type records; handles pre-existing target and deduplicates per team
- **Activity type rename**: PATCH /api/activity-types/:id with {activity_name} renames type + updates team-scoped logs; inline edit UI in /lisa
- **CSV auto-create**: import auto-creates missing activity types in activity_types table per team; expanded CLASS_TO_TEAM mapping supports lapsevanem, vilistlane, hoolekogu liige, jne
- **CSV smart dedup**: source="form" import merges km/min onto existing logs (adds values); skips identical duplicate entries
- **Teams**: 1.-2. klass, 3.-4. klass, 5.-6. klass, 7.-8. klass, 9. klass, Õpetajad (class 10), Lapsevanem (class 11), Kogukonna liige (class 12)
- **Ulevaade day cells**: show km and minutes below checkmark when available for that day
- **Tulemused school year**: /tulemused student cards show Õppeaasta kokkuvõte (yearPoints, yearStreak, yearKm, yearMinutes)
- **JSON body limit**: Express JSON limit set to 10mb to support large CSV imports (900+ rows)

## Authentication

- Admin pages protected by session-based auth (express-session)
- Default password: `poide2025` (can be changed via settings key `admin_password`)
- Public pages `/liikumine`, `/edetabel`, `/tulemused` require no auth
- Auth middleware protects all `/api/*` except `/api/public/*`, `/api/login`, `/api/auth/status`, `/api/logout`
- Iframe embedding allowed for public pages from `*.edu.ee` domains

## Pages

- `/` — Dashboard with 4 stat cards and team summary table (admin, requires login)
- `/lisa` — 3-tab data entry: manual grid (full names shown, inline edit/delete, "Kõik"/"Eemalda" per day column, default spordiala/km selectors), photo/AI analysis, Google Sheets import (supports Nimi, Klass, Kuupäev, Tegevus, Kilomeetrid, Minutid columns; auto-creates new students from class column) + activity type management per team + activity type merge/unify tool (admin)
- `/tiimid` — Team and student management (admin)
- `/ulevaade` — Weekly overview table with color-coded points, minutes/km columns, print support (admin)
- `/auhinnad` — Award charts (3 karikad) + animated lottery with confetti + test draw mode (proovikate) + delete past winners + lottery week selector (admin)
- `/seaded` — Google Sheets sync settings, webhook config, Resend email settings (sender address), subscriber management, CSV export, week reset (admin)
- `/liikumine` — **Public** self-entry landing page (no admin navbar). Category-first flow: pick class/category → select name from filtered dropdown → date → km → spordiala → minutes. Embeddable via iframe.
- `/edetabel` — **Public** leaderboard page showing weekly team standings (with NEW activity type badges per team — only shows activities first seen that week), karikad (mitmekesisus shows all-time activity names), loosikandidaadid, loosivõitjad. Week navigation (prev/next). Email subscription form. Embeddable via iframe.
- **Student class change**: PATCH /api/students/:id auto-remaps team_id when class_number changes (CLASS_TO_TEAM_NAME mapping in routes.ts). EditForm shows target team hint ("Rühm: X"). Invalidates both /api/students and /api/teams queries. Activity logs stay with student (tied to student_id, not team_id).
- **CSV import class mapping**: Non-numeric categories get correct class_number: Õpetajad→10, Lapsevanem→11, Kogukonna liige→12 (instead of defaulting to 0).
- **/liikumine Õpetajad filter**: Shows both class_number=0 and class_number=10 students for "Kooli töötaja (sh lasteaed)" category.
- `/tulemused` — **Public** results page: search by name (individual stats: points/km weekly/monthly/total, day circles, lottery status, team awards), top 6 km leaderboard, class/team view table (with team activity types displayed as badges). Week navigation (prev/next). Embeddable via iframe.

## Key Files

- `shared/schema.ts` — All Drizzle ORM schemas
- `server/db.ts` — Database connection
- `server/storage.ts` — Storage interface and implementation
- `server/routes.ts` — All API endpoints + AI photo analysis + auth
- `server/seed.ts` — Full seed data for all 37 students
- `client/src/lib/weekUtils.ts` — Estonian week utilities (Mon–Sun)
- `client/src/App.tsx` — Main app with auth, top navbar routing, public pages
- `client/src/pages/Login.tsx` — Admin login page
- `client/src/pages/Edetabel.tsx` — Public leaderboard page

## API Endpoints

### Auth
- `POST /api/login` — Admin login with password
- `GET /api/auth/status` — Check session auth state
- `POST /api/logout` — Clear session

### Admin (require auth)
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
- `DELETE /api/lottery-winners/:id` — Delete past lottery winner
- `GET /api/settings` / `PUT /api/settings/:key`
- `POST /api/analyze-photo` — Anthropic Claude vision analysis
- `POST /api/fetch-sheets` — Server-side Google Sheets CSV fetch (with fallback gviz URL)
- `GET /api/stats` — Aggregate counts

### Public (no auth)
- `GET /api/public/categories` — Category list for public form
- `GET /api/public/names?category=X` — Student names filtered by category/class
- `GET /api/public/activity-suggestions` — Activity type autocomplete
- `POST /api/public/submit` — Public self-entry with fuzzy name matching
- `GET /api/public/leaderboard` — Current week/month team standings, eligible students, karikad
- `GET /api/public/awards` — Recent lottery winners

## Embedding

Public pages can be embedded on external sites (e.g., poide.edu.ee) using iframe:
```html
<iframe src="https://YOUR_APP_URL/liikumine" width="100%" height="800" frameborder="0"></iframe>
<iframe src="https://YOUR_APP_URL/edetabel" width="100%" height="900" frameborder="0"></iframe>
<iframe src="https://YOUR_APP_URL/tulemused" width="100%" height="900" frameborder="0"></iframe>
```

All three public pages include a shared navigation bar (PublicNav component) for switching between them.
