# Supabase setup (Al-Basheer Academy)

1. Create a Supabase project. In Authentication > Providers > Email, turn OFF "Confirm email" while testing (turn it back ON before launch).
2. SQL Editor > New query > paste `schema.sql` > Run.
3. (Optional, test data) paste `seed.sql` > Run. It creates a fake team, 6 players, sessions, fees and invite codes.
4. Sign up once on the site, then run the last (commented) line of `schema.sql` with your email to become admin.
5. Approve coaches: `update profiles set approved = true where contact = 'coach@email';` and set `teams.coach_id` to that profile's id.

## Access rules (RLS, deny by default)
- player: own player row, own attendance and fees, own team's sessions. Read only.
- parent: only players linked through an invite code. Read only.
- coach (approved): own team's players, sessions, attendance (read/write), fees (read), own coach notes.
- admin: everything. Only admins write fees, teams, players.
- Signup cannot create an admin. A "coach" signup stays unapproved (no access) until an admin approves.
- Only the public anon/publishable key goes in the website. Never put the service_role key in the repo.
