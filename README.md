# Daily Challenge — Engineering Intelligence

A minimal, AI-powered daily learning platform for a software engineering team.
Every publishing day (Saturday–Wednesday) the app publishes an **Engineering
Intelligence briefing** — a teaching radar of 3–5 stories, one technical deep
dive (rotating through eight areas), and one production lesson — followed by a
short objective quiz: single-choice and multi-select (checkbox) questions.
Scoring is instant and deterministic, and everyone can see the public
leaderboard and per-challenge results.

## Stack

| Concern      | Choice                                                          |
| ------------ | --------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, RSC, Server Actions), React 19, TS strict |
| UI           | Tailwind CSS v4, shadcn/ui, lucide-react                         |
| Auth         | Neon Auth (Managed Better Auth, `@neon/auth`) — role from `ADMIN_EMAILS` |
| Database     | PostgreSQL (Neon) via Drizzle ORM                                |
| Validation   | Zod (shared between AI structured output, forms, and actions)    |
| AI           | Vercel AI SDK + **OpenRouter** (free models, env-configurable)   |
| Analytics    | PostHog (server-side, no PII in payloads)                        |
| Scheduling   | Vercel Cron → `GET /api/cron/generate-challenge`                 |

## Local development (zero external keys)

```bash
pnpm install
cp .env.example .env.local
# set: DATABASE_URL (any Postgres) and keep DEV_FALLBACKS=true
pnpm db:push     # create tables
pnpm db:seed     # seed recent briefings + scored submissions (mock AI)
pnpm dev
# `pnpm db:seed --reset` wipes demo data and re-seeds briefings on valid days
```

With `DEV_FALLBACKS=true`:

- **Mock auth** — a dev session switcher appears in the header (admin / two participants /
  signed out). Backed by an HMAC-signed cookie; impossible in production (see `src/lib/env.ts`).
- **Mock AI** — three deterministic canned articles and rule-based evaluations, so every UI
  path is exercisable offline.

The app is otherwise fully wired for the real services: add keys to `.env.local`
(`OPENROUTER_API_KEY`, `NEON_AUTH_COOKIE_SECRET`, PostHog key) and the mock
layers switch themselves off. `NEON_AUTH_BASE_URL` is written by
`neon env pull` / `neon deploy`; localhost is a pre-approved auth domain.

## How it works

### Briefing lifecycle

1. **Vercel Cron** (`30 0 * * *` UTC) calls `GET /api/cron/generate-challenge`
   (secured by `Authorization: Bearer $CRON_SECRET`). It generates the **next
   publishing day's** briefing via AI and stores it as `scheduled`. Idempotent,
   and skips generation when the next day is Thursday/Friday (the briefing
   publishes Saturday–Wednesday only).
2. On any read of today's/home page, `ensurePublishedChallenges()` flips
   `scheduled → published` when the date arrives — no second cron.
3. Submissions close at **23:59 UTC** of the publish date; results pages appear
   once the day has ended. On Thursday/Friday the home page shows the latest
   briefing with a "weekly break" notice.

### AI layer (`src/lib/ai/`)

- **Engineering radar, not random topics** (`radar.ts` + the generator prompt):
  a teaching briefing with a 40/40/20 topic mix (AI engineering / software
  engineering / frontend), a deep-dive that rotates through eight areas, a
  production lesson, and a no-repeat window over the last 7 briefings.
  With an `:online` model (OpenRouter web-search suffix) it selects real news;
  without one it teaches timeless concepts — it is instructed never to
  fabricate news or URLs.
- **Objective scoring** — quizzes are single-choice and multi-select questions,
  scored deterministically in code (`src/lib/submissions/service.ts`): exact
  pick for single choice; partial credit for checkboxes (correct picks earn a
  share, wrong picks cancel one). Zero AI calls, instant results. A
  `short_answer` format exists for admin-authored challenges (AI-evaluated).
- One OpenRouter account, three model slots: `AI_GENERATION_MODEL` (primary),
  `AI_FALLBACK_MODEL`, `AI_EVALUATION_MODEL`. Free models churn — swap them in
  `.env.local` without code changes.
- Structured-output robustness ladder (`generate.ts`):
  `generateObject` → plain-JSON prompt + extract → one repair round against the
  zod errors → whole ladder retried on the fallback model.
- In-process global rate limiter (`ratelimit.ts`) matching OpenRouter's free tier
  (~20 req/min, ~50 req/day, account-wide).

### Ranking (`src/lib/leaderboard/queries.ts`)

Owned entirely by SQL, deterministic: total score ↓ → completed challenges ↓ →
earliest submission ↑ → participant id ↑ (total, stable ordering).

## Roles

Add your email to the `ADMIN_EMAILS` env var (comma-separated). The role is
read **only** on the server from that list — never from client input. Admin
pages and every admin server action re-check it.

## Deployment (Vercel + Neon + Neon Auth)

1. Create a Neon project; copy the pooled connection string into `DATABASE_URL`.
2. Enable Managed Auth: set `auth: true` in `neon.ts`, run `neon deploy`, then
   `neon env pull` to get `NEON_AUTH_BASE_URL`.
3. Register the production origin as a trusted auth domain:
   `neon neon-auth domain add https://<your-domain>`.
4. Set env vars in Vercel: `DATABASE_URL`, `OPENROUTER_API_KEY`,
   `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (`openssl rand -base64 32`),
   `ADMIN_EMAILS`, `CRON_SECRET`, PostHog key (+ `NEXT_PUBLIC_POSTHOG_ENABLED=true`).
5. `vercel.json` registers the daily cron; the route authorizes with `CRON_SECRET`.
6. `DEV_FALLBACKS` must be unset on Vercel — enforced at startup.
7. Run `pnpm drizzle-kit push` against the Neon database once.

## Project layout

```
src/
  app/                    pages (RSC-first), server actions, cron + dev routes
  components/             UI: shadcn primitives + challenge/leaderboard/admin features
  db/                     Drizzle schema, client, seed
  lib/
    ai/                   generation + evaluation services, schemas, ladder, mock
    auth/                 single auth seam (dev cookie ↔ Neon Auth), guards
    challenges/           lifecycle service + queries
    submissions/          submission/evaluation transaction, streaks, results, profile
    leaderboard/          ranking SQL
    analytics/            PostHog server capture, event names
    env.ts dates.ts       config validation, UTC date helpers
```
