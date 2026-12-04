# Backup to Google Sheets

A copy of the academy data in the owner's own Google Drive, refreshed every night. Nothing here
runs inside the website: the site keeps no Google access and no secret key, so a backup cannot
expose the database to the browser.

## Where it lives

A private spreadsheet named **نسخة احتياطية - أكاديمية البشير** in the academy owner's Google
account. Only he can open it. Its link is not stored in this repository.

## What is in it

| Sheet | One row per | Main columns |
| --- | --- | --- |
| ملخص | table | the row count of every other sheet, and when the run happened |
| اللعيبة | player | name, position, birth year, shirt number, team, invite code, when it was used |
| الفرق | team | team name, coach |
| الحصص | session | team, date and time (Cairo), pitch |
| الحضور | attendance record | session, team, player, present / late / absent |
| الاشتراكات | monthly fee | player, month, amount, paid or late, paid date |
| التقييمات | coach review | player, date, the seven skills, the average, the note |
| ملاحظات المدربين | private coach note | player, coach, date, note |
| أولياء الأمور | parent-player link | parent, email, player |
| الحسابات | login profile | role, name, email, approved or waiting |

Every sheet has its header frozen, Arabic right-to-left, and columns sized to fit.

## How a run works

1. Read the database, one query per sheet.
2. Overwrite each sheet from `A1` (the same spreadsheet every night, so the link never changes).
3. Update the timestamp and the counts on ملخص.
4. On Sunday, also create a dated copy: a new spreadsheet named `نسخة احتياطية - YYYY-MM-DD` with
   the same sheets, so there is a point-in-time copy of each week.

Rules for a run:

- Never write to the database, only read.
- Never put the spreadsheet link, the database password or any key in this repository, in a pull
  request, or in a chat message.
- The copy stays private to the owner's account. Do not share it, and do not move it to a shared
  drive.
- If a run fails, say so the same day rather than leaving a silently stale backup.

## Who runs it

The nightly run is an agent task, not a scheduled job inside the app: the site has no server, and a
GitHub Action would need the database's service key, which this project never uses. The task reads
the database and writes the sheets through the owner's connected Google account, so no credential
ever leaves the vault.
