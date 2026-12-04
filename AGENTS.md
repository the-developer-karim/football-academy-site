# AGENTS.md

How a person or an AI agent should work in this repository. Read this before changing anything.

## What this is

The website of أكاديمية البشير لكرة القدم (Al-Basheer Football Academy): a single-page app for the
academy owner, coaches and parents. Arabic first (RTL) with an English toggle. Everything a parent or
coach sees comes from the academy database, and every access rule is enforced in the database, not in
the browser.

## Stack

- Vite + React + TypeScript (`tsc --noEmit` runs as part of the build, so type errors fail it)
- react-router-dom with HashRouter (Pages serves static files, so routes live after `#`)
- supabase-js for sign-in and data, with Postgres row level security doing the permission work
- Plain CSS in `src/style.css`, no CSS framework, no UI library
- Deployed with GitHub Pages from the `docs/` folder on `main`

## Layout

```
src/
  App.tsx        app shell, header + hamburger menu, home, sign in / sign up, dashboard, coach roster
  Admin.tsx      admin panel tabs: overview, teams, players, sessions, fees, progress, coaches
  Attendance.tsx one-tap session attendance for coaches at /attendance
  Progress.tsx   progress view (KPI cards, charts) and the coach review form
  Code.tsx       the player invite code chip (tap to copy)
  api.ts         all Supabase reads and writes
  i18n.ts        every user-facing string, Arabic + English
  supabase.ts    project URL and the publishable key (public by design)
  style.css      all styles
supabase/
  schema.sql           tables, functions and row level security policies
  migrations/00N_*.sql incremental changes, applied in order
  seed.sql             demo data
docs/            the built site served by Pages (generated, committed)
```

## Data model

| table | what it holds |
| --- | --- |
| `profiles` | one row per login: `role` is `player`, `parent`, `coach` or `admin`, plus `approved` |
| `teams` | team name and `coach_id` |
| `players` | name, position, birth year, jersey number, team, personal invite `code`, `code_used_by` / `code_used_at`, `profile_id` when the player has his own login |
| `parent_players` | which parent account is linked to which player |
| `sessions`, `attendance` | training sessions and who attended |
| `fees` | monthly subscription per player: amount and `paid` / `late` |
| `evaluations` | one coach review: date, seven skills 1-10, note |
| `coach_notes` | private coach notes, never shown to parents |
| `admin_emails` | signup allowlist: an email here becomes admin when it signs up |

## Access rules

- Row level security is the only permission layer. The browser holds nothing but the publishable key.
- Helper functions in the database: `can_see_player()`, `can_see_team()`, `coach_of_player()`, `is_admin()`.
- A parent sees only the children linked to them. A coach sees their own team's players and can write
  reviews for them as themselves. An admin sees everything.
- Never disable row level security or widen a policy to make a screen work. Add the policy with the
  right predicate, and test it as a parent, a coach, another team's coach, and an anonymous visitor.

## Build and deploy

```bash
npm install
npm run dev      # local dev server
npm run build    # type-checks and writes the built site into docs/
```

Pages serves `main` → `/docs`. After a merge, wait for the Pages build to finish before testing the
live site, and hard refresh: `index.html` is cached for about ten minutes. The real launch will move
to Vercel later; Pages is the preview.

## Rules

- **Every change is a new branch and a new pull request.** Never commit to `main`. Never push into a
  pull request someone else opened.
- The owner has authorized the agent working on this repository to merge the pull requests it opens
  **in this repository only**. That authorization does not extend to any other repository, and it is
  not permission to send anything to parents or coaches on his behalf.
- **Commit the rebuilt `docs/` folder with the source change in the same pull request.** `docs/index.html`
  points at hashed asset names, so a stale `docs/` ships the old app.
- **Never commit secrets.** No tokens, no database password, no service role key, no `.env` with
  credentials. The publishable key in `src/supabase.ts` is the only key that belongs in the repository,
  and the service role key is never used by the site.
- Schema changes go in `supabase/migrations/` as a numbered file, are applied to the database in the
  same change, and the policy tests are re-run.
- Every user-facing string goes through `src/i18n.ts`, Arabic and English both.
- Check the phone layout at 390px and the desktop layout at 1280px before merging. Mobile first.
- Palette: navy `#0b1730`, gold `#f2c14e`, off-white background `#f6f7fb`. Rounded cards, no new fonts.

## Where things stand

- Demo data is loaded in the database; the site is a preview, not the real launch.
- Email confirmation is switched off in Supabase. It must be on before the academy uses this with real
  parents, because the admin allowlist trusts the email address at signup.
- A Google Sheets backup of the data runs nightly into the owner's private Drive; see `BACKUP.md`.
- Email reminders have a sender: consent, an outbox, the approved wording in `notification_templates`, and
  `scripts/send-notifications.py`. Sending stays off until `notification_sender_config.live` is turned on; see
  `EMAIL.md`.
- Parents and coaches see progress charts; the coach review form is the source of that data.
- Schools are a label the academy admin puts on teams and players, in the Schools tab of the admin panel:
  name, contact, and who pays (the school, the parents, or both). `school_overview` counts teams,
  players, sessions, attendance and fees per school. Nothing else depends on a school existing, and
  every other page works exactly as before whether or not a team is attached to one.
