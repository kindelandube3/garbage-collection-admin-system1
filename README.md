# invcflow — Garbage Collection Admin System

*Smarter Waste Management. Cleaner Communities.*

An enterprise Next.js 15 + Supabase PostgreSQL web platform for garbage collection companies to manage customers by operating area, run monthly ZMW billing, record payments, dispatch fleets and drivers, track waste disposal, and send WhatsApp notifications.

- **GitHub Repository:** https://github.com/kindelandube3/garbage-collection-admin-system1
- **Google Stitch V2 Design Presentation (Public):** https://stitch.google.com/projects/5158615246505304407
- **Database Backend:** Supabase PostgreSQL (19 tables via `supabase/migrations/0001_initial_schema.sql` & `0003_enterprise_saas_platform.sql`, connected via `.env.local`)
- **Staff User Guide:** [`docs/STAFF-USER-GUIDE.md`](docs/STAFF-USER-GUIDE.md)
- **Design System Spec:** [`DESIGN.md`](DESIGN.md) & [`docs/brand-sheet.md`](docs/brand-sheet.md)

---

## Tech Stack & Main Design Choices

| Layer | Technology | Why We Chose It |
| --- | --- | --- |
| **Framework** | Next.js 15 (App Router) + React 19 + TypeScript | Unified full-stack web app with server-side Route Handlers (`/api/*`) and Edge middleware |
| **Styling & Brand** | Tailwind CSS 4 + CSS custom properties (`src/app/globals.css`, `src/lib/theme.ts`) | Centralized Ocean Environmental tokens (`#123B50`, `#087E8B`, `#42B7C5`, `#D9EEF0`), `Inter`, `JetBrains Mono`, and `Instrument Serif` |
| **Database** | Supabase PostgreSQL (`supabase/migrations/`) | Relational integrity across 19 tables with Row Level Security (RLS) enabled |
| **Architecture** | `UI → API Route → Service → Repository → Supabase` | Clean separation of concerns; UI never queries Supabase or WhatsApp directly |
| **Authentication & RBAC** | `scrypt` password hashing + HMAC-SHA256 HTTP-only cookie (`gc_admin_session`) + `requireApiSession()` | Server-verified `companyId` and 6 staff roles (`admin`, `finance`, `operations`, `supervisor`, `support`, `fleet_manager`) |
| **WhatsApp Provider** | Pluggable `whatsappProvider.ts` (`mock` default + Meta Cloud API sandbox interface) | Safe development without messaging real customers; enforces `STOP` opt-outs and logs delivery statuses |
| **Testing & CI** | Node built-in test runner (`npm test`) + GitHub Actions (`.github/workflows/ci.yml`) | Zero extra test framework overhead; runs automatically on pull requests |

---

## Project Structure

```text
src/
├── app/            # Next.js App Router pages & backend API routes (/api/*)
├── components/     # BrandLogo, RoleNavBar, RolePageShell, and reusable ui/* primitives
├── services/       # Business logic (billing maths, payment guards, WhatsApp queue, dispatch rules)
├── repositories/   # Server-only Supabase data access (filtered by session.companyId)
└── lib/            # Theme tokens, ZMW currency formatter, auth helpers, Supabase server client
supabase/
└── migrations/     # 0001_initial_schema.sql, 0003_enterprise_saas_platform.sql
scripts/            # Idempotent synthetic seed scripts (seed.mjs, seed-enterprise.mjs)
tests/              # Automated unit tests for billing, payments, 5-day reminders, and STOP opt-out
docs/               # Brand sheet, DB schema, Walkthrough (T2), Security (T4), Pilot (T5), Staff & Demo guides (T6/T7)
```

---

## Getting Started

### 1. Prerequisites
- Node.js 20+ and npm
- A Supabase project (development/staging only — never connect development to production)

### 2. Environment Variables
Copy `.env.example` to `.env.local` and supply your development values:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Yes | Display name (`invcflow`) |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only Supabase key (never exposed to browser) |
| `AUTH_SECRET` | Yes | 32+ character secret for signing HTTP-only session cookies |
| `WHATSAPP_MODE` | Yes | `mock` (safe default for dev/testing) or `meta` (Meta sandbox) |
| `WHATSAPP_ACCESS_TOKEN` | Optional | Meta Cloud API system user token (only when `WHATSAPP_MODE=meta`) |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | Meta WhatsApp test phone number ID |
| `WHATSAPP_VERIFY_TOKEN` | Optional | Webhook verification token for `/api/webhooks/whatsapp` |
| `WHATSAPP_TEST_RECIPIENT_NUMBER` | Optional | Intern's own test phone number for Meta sandbox testing |

> **Security rule:** Never commit `.env` or `.env.local`. Only placeholder variable names belong in `.env.example`.

### 3. Install Dependencies
```bash
npm install
```
*(On Windows PowerShell where `npm.ps1` is restricted, use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, etc.)*

### 4. Apply Database Migrations & Seed Synthetic Data
1. In Supabase **SQL Editor**, run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) followed by [`supabase/migrations/0003_enterprise_saas_platform.sql`](supabase/migrations/0003_enterprise_saas_platform.sql).
2. Load idempotent synthetic data (1 demo company, 3 areas, 2 plans, 50 customers, staff, trucks, drivers, schedules, dispatches, and notices):
   ```bash
   npm run seed
   npm run seed:enterprise
   ```

### 5. Run Locally & Run Tests
```bash
# Start development server (http://localhost:3000)
npm run dev

# Run automated unit tests (T1)
npm test

# Run ESLint and production build check
npm run lint
npm run build
```

---

## Documentation Index

- **Database Schema:** [`docs/database-schema.md`](docs/database-schema.md)
- **Brand Sheet & Stitch Handoff:** [`docs/brand-sheet.md`](docs/brand-sheet.md), [`docs/STITCH_DELIVERY_REPORT.md`](docs/STITCH_DELIVERY_REPORT.md)
- **Staff User Guide (`T6`):** [`docs/STAFF-USER-GUIDE.md`](docs/STAFF-USER-GUIDE.md)
- **End-to-End Walkthrough (`T2`):** [`docs/T2-end-to-end-walkthrough.md`](docs/T2-end-to-end-walkthrough.md)
- **Backups & Security Checklist (`T4`):** [`docs/T4-backups-and-security-checklist.md`](docs/T4-backups-and-security-checklist.md)
- **One-Area Pilot Notes (`T5`):** [`docs/T5-pilot-notes.md`](docs/T5-pilot-notes.md)
- **Supervisor Live Demo Guide (`T7`):** [`docs/T7-supervisor-demo-guide.md`](docs/T7-supervisor-demo-guide.md)
- **Full Delivery Report:** [`docs/FINAL_DELIVERY_REPORT.md`](docs/FINAL_DELIVERY_REPORT.md)
