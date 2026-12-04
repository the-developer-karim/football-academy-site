# Al-Basheer Football Academy (أكاديمية البشير لكرة القدم) - phase 1

A bilingual front end for a football academy: Arabic by default with an English toggle, right-to-left and left-to-right. It has a home page, sign up with account type, sign in, and a dashboard per role.

## Files

- `src/App.tsx` - the app shell, the routes (`/`, `/login`, `/signup`, `/dashboard`) and the three dashboards.
- `src/i18n.ts` - every Arabic and English string, keyed.
- `src/data.ts` - the demo team, players, sessions and attendance.
- `src/style.css` - page styles. Uses logical properties (`margin-inline-start`, `padding-block`) so the layout flips with the language.
- `src/photos/pitch.jpg` - the placeholder hero image.
- `src/brand/` - Al-Basheer logo files (transparent PNG used in the header, navy PNG, outlined SVG). `public/favicon.svg` is the favicon.

## Roles

- Player: own profile only - team, position, birth year, shirt number, coach, attendance, next session.
- Parent: only the players linked to the account, each with attendance, next session and subscription status.
- Coach: the team summary and the full roster of their team.

Each dashboard states its scope in plain words at the top.

## Demo limits

- There is no backend and no real authentication. Signing in shows a role picker that opens the chosen dashboard; nothing typed is stored or checked. Real accounts, linking parents to players and server-side permission checks come in phase 2.
- All players, attendance figures and subscription statuses are fictional demo data.
- The hero image is a placeholder. The logo is the approved Al-Basheer logo (`src/brand/`).

## Running it

The app is React and TypeScript and uses the `@instinct/files` component kit (`FileCard`, `Header`, `Group`, `Rows`, `TextField`, `FileRouter`, ...). It expects that kit and its build step; there is no package.json or bundler config in this folder.
