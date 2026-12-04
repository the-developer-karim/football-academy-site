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
