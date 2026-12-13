# Homeschool Town

A personal web application for managing homeschool schedules, courses, assignments, grading, and transcripts for parents and students.

## Features

- **Parent & Student Portals** — Separate authenticated views for parents and students with role-based access and multi-student filtering.
- **Courses & Lesson Planning** — Manage school years, courses, lessons, due dates, progress tracking, and course resources.
- **Calendar & Rescheduling** — Month, week, day, and agenda views with custom events and bulk rescheduling tools.
- **Online Assessments & Grading** — Students take quizzes and tests online; parents review answers, adjust points, add comments, grant retakes, and submit grades.
- **Gradebook, Reports & Transcripts** — Weighted grade categories, configurable grading scales, inline grade editing, CSV export, progress reports, and printable transcripts.
- **Notes, Alerts & Library** — Tagged study/parent notes with export, activity alerts, and an eTextbook library/reader.

## Tech Stack

- **Framework:** Next.js 15 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS 4
- **Database:** PostgreSQL 16, Drizzle ORM
- **Testing:** Vitest (unit), Playwright (end-to-end)

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- Docker (for local PostgreSQL via Docker Compose)

### Setup

All commands run from `apps/web`:

```bash
cd apps/web
npm install
```

1. **Start PostgreSQL** (listens on `127.0.0.1:5433`):

   ```bash
   npm run db:up
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env.local
   ```

   Update `SESSION_SECRET` in `.env.local` if running outside local development.

3. **Run migrations and seed sample data:**

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. **Start the dev server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

### Sample Seed Accounts

After running `npm run db:seed`, you can sign in with:

| Role | Email | Password |
| --- | --- | --- |
| Parent | `parent@example.com` | `password123` |
| Student | `student@example.com` | `student123` |
| Student 2 | `student2@example.com` | `student123` |

## Useful Scripts

From `apps/web`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm run test` | Run unit tests with Vitest |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run db:up` | Start local Postgres container |
| `npm run db:generate` | Generate Drizzle SQL migrations |
| `npm run db:migrate` | Apply pending database migrations |
| `npm run db:seed` | Reset and populate sample fixture data |

## Project Structure

```text
apps/web/
├── drizzle/        # SQL migrations and Drizzle metadata
├── public/         # Static assets
├── src/
│   ├── app/        # Next.js App Router pages and route handlers
│   ├── auth/       # Password hashing and cookie session handling
│   ├── components/ # Client and server UI components
│   ├── db/         # Drizzle schema, DB client, and seed script
│   ├── domain/     # Pure domain logic (grading, calendar, reports, etc.)
│   └── server/     # Server actions and data queries
└── tests/
    ├── unit/       # Vitest unit tests
    └── e2e/        # Playwright end-to-end specs
```
