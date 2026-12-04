# Email reminders

Session and subscription reminders by email. Two rules shape everything here:

1. Nothing is sent to a parent who has not agreed in the site, and the agreement is stored with its date.
2. Nothing is sent until the owner has approved the exact wording and the recipient list.

## Consent

`notification_settings` holds one row per parent: the email we will use, whether email reminders are
on, which kinds they want (sessions, subscription), when they agreed, and where the agreement came
from (`site`). A parent can turn it off at any time from their dashboard, and turning it off clears
the agreement date.

The consent lives in the database, not in the browser: a page cannot grant it and a parent cannot be
subscribed by anyone else. An admin can read it, and only the parent can write their own row.

## The outbox

Every reminder is a row in `notification_outbox` before it exists as an email:

| status | meaning |
| --- | --- |
| `draft` | written, waiting for the owner's approval |
| `approved` | the owner approved this exact wording and recipient |
| `sent` | handed to the provider, with `sent_at` |
| `skipped` | not sent: consent withdrawn, or no email on file |
| `failed` | the provider refused it, with the reason in `error` |

A run creates drafts only. Moving a draft to `approved` is the owner's decision, and the sender
records `sent_at` or `error`. That way the answer to "did we email this parent, and when" is one
query, not a guess.

## Who sends

The site has no server, and it must never hold a mail key: the browser only ever has the publishable
key. Two workable senders, in the order this project would take them:

1. **An agent task** (recommended now). A scheduled agent reads the `approved` rows, sends them
   through a transactional provider, and writes back `sent_at` or `error`. The provider key lives in
   the vault, never in the repository, and the same task can also refresh the Google Sheets backup.
2. **A Supabase Edge Function on a schedule.** No agent needed, but the provider key then lives in
   Supabase secrets, and the function needs a small amount of code plus a cron entry. Worth it only
   if the sending has to happen without an agent.

The provider: Resend's free plan is 3,000 emails a month and 100 a day, which is far more than an
academy this size needs. Without a verified domain it can only send from `onboarding@resend.dev` to
the account owner's own address, which is enough to test and not enough for parents. Sending to
parents needs a domain whose DNS records we can edit, or another provider with the same free tier.

## Wording rules

- Arabic, plain, and short. Name the academy in the first line.
- A subscription reminder says the month is due, without an amount unless the owner asks for it, and
  never a threat. Money wording is the one most likely to upset a parent.
- Every email ends with one line saying how to stop the reminders, and the site does the stopping.
- No attachments, no links that collect data, no marketing.

## The sender

`supabase/migrations/007_notification_sender.sql` adds the sending half, and
`scripts/send-notifications.py` is the thing that runs it.

Wording lives in `notification_templates`, one row per kind (`session`, `fee`), with `{{player}}`,
`{{team}}`, `{{date}}`, `{{time}}` and `{{place}}` filled in at enqueue time. What is approved in
that table is what a parent receives, so a wording change is a row edit, not a code change.

Two functions create the rows, and both check consent themselves:

- `notif_enqueue_sessions(hours)` for sessions starting inside the window (24 hours by default).
- `notif_enqueue_fees(period)` for unpaid fees of the current month.

Each row carries a `ref_key` (`session:<id>`, `fee:<id>`) with a unique index on
`(parent_id, ref_key)`, so running either function twice in a day does not duplicate anything.

### What gets a reminder

| kind | created by | when |
| --- | --- | --- |
| `session` | `notif_enqueue_sessions(24)` | a session starts within the window |
| `absence` | `notif_enqueue_absences(24)` | a session just happened and the player was marked absent |
| `fee_due` | `notif_enqueue_fee_due(5)` | the coming month starts within the window and is not paid yet |
| `fee` | `notif_enqueue_fees()` | a fee is already overdue |

Each one is written once per event (`ref_key`), so the same absence or the same month never sends
twice. `fee_due` deliberately comes before the due date: a parent hears about the month before it
turns late, not after.

### Three gates

A row reaches a parent's inbox only if all three hold, and all three are checked in the database,
not in the script:

1. `notification_sender_config.live` is true. It ships `false`. This is the owner's switch, and
   nothing at all is claimed while it is off.
2. The row is `approved`.
3. The parent's `notification_settings` still has `email_ok`, and the switch for that kind.

`notif_claim()` marks rows `sending` and bumps `attempts`, so two runs cannot send the same row.
A run that dies mid-send leaves rows in `sending`; the next run gives them back after 20 minutes,
and after three attempts a row becomes `failed` with the provider's reason in `error`.

### Running it

    # what would go out, and nothing else (this is the default)
    DATABASE_URL=... python3 scripts/send-notifications.py

    # send
    DATABASE_URL=... RESEND_API_KEY=... python3 scripts/send-notifications.py --send

`DATABASE_URL` and `RESEND_API_KEY` come from the vault at run time. Neither is ever written into
this repository, and the browser bundle only ever has the publishable key.

The scheduler is an agent task, because the site has no server to run a cron job: it wakes on a
schedule, runs the dry run, and then the send, and reports what went out with the provider id for
each email. The rows themselves are the record: `status = 'sent'`, `sent_at` and `resend_id` answer
"did this parent get it, and when" with one query.

Before the switch is turned on for the first time, the dry run's queue is shown to the owner: who
would receive which reminder. That list is the recipient list he approves. Turning `live` on after
that is the only step between a draft and a parent's inbox.
