#!/usr/bin/env python3
"""Send the academy's approved email reminders through Resend.

The site has no server and never holds a mail key. This script is the sender: a scheduled task
runs it, it claims approved rows from notification_outbox, sends them, and writes back the
provider id or the error.

    # look at the queue and send nothing (this is the default)
    DATABASE_URL=... python3 scripts/send-notifications.py

    # send
    DATABASE_URL=... RESEND_API_KEY=... python3 scripts/send-notifications.py --send

Three gates stand between a row and a parent's inbox, and all three live in the database:

  * notification_sender_config.live must be true. It ships false, and it is the owner's switch.
  * the row must be status 'approved'.
  * the parent's consent must still be on, and on for that kind of reminder.

The wording comes from notification_templates, so what was approved is what gets sent.

Needs psql on PATH and DATABASE_URL; --send also needs RESEND_API_KEY. Neither key ever goes in
this repository.
"""

import argparse
import html
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

FIELD = "\x1f"
RECORD = "\x1e"
API = "https://api.resend.com/emails"
FROM = os.environ.get("NOTIF_FROM", "أكاديمية البشير لكرة القدم <no-reply@mail.karim-eg.site>")
REPLY_TO = os.environ.get("NOTIF_REPLY_TO", "karim.abdallah.eg@gmail.com")

QUEUE_SQL = """
select o.id, o.to_email, o.subject, o.kind
  from notification_outbox o
  join notification_settings ns on ns.parent_id = o.parent_id
 where o.status = 'approved'
   and ns.email_ok
   and coalesce(ns.email, '') <> ''
   and ((o.kind = 'session' and ns.sessions_ok) or (o.kind = 'fee' and ns.fees_ok))
 order by o.created_at
 limit {limit}
"""


def sql(dsn, query, variables=None):
    cmd = ["psql", dsn, "-X", "-q", "-A", "-t", "-F", FIELD, "-R", RECORD,
           "-v", "ON_ERROR_STOP=1"]
    for key, value in (variables or {}).items():
        cmd += ["-v", f"{key}={value}"]
    # the query goes in on stdin, not -c: psql only expands :'variables' on stdin
    done = subprocess.run(cmd, input=query, capture_output=True, text=True)
    if done.returncode != 0:
        sys.exit(f"database error: {done.stderr.strip()}")
    return done.stdout


def rows(dsn, query, variables=None):
    text = sql(dsn, query, variables).rstrip("\n")
    if not text.strip():
        return []
    return [row.split(FIELD) for row in text.split(RECORD)]


def render_html(body):
    style = ('font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.8;color:#111')
    parts = []
    for line in body.split("\n"):
        if line.strip():
            parts.append(f"<p>{html.escape(line)}</p>")
    return f'<div dir="rtl" style="{style}">' + "".join(parts) + "</div>"


def send(key, to_email, subject, body):
    payload = json.dumps({
        "from": FROM,
        "to": [to_email],
        "reply_to": REPLY_TO,
        "subject": subject,
        "html": render_html(body),
    }).encode()
    request = urllib.request.Request(API, data=payload, method="POST", headers={
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        # Cloudflare in front of the API rejects the default urllib agent with error 1010
        "User-Agent": "al-basheer-notifier/1.0",
    })
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response).get("id", ""), None
    except urllib.error.HTTPError as error:
        return None, error.read().decode("utf-8", "replace")[:400]
    except Exception as error:  # network, DNS, timeout
        return None, str(error)[:400]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--send", action="store_true", help="actually send; default is a dry run")
    parser.add_argument("--limit", type=int, default=25)
    args = parser.parse_args()

    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        sys.exit("DATABASE_URL is not set")

    live_row = rows(dsn, "select live from notification_sender_config where id = 1")
    is_live = bool(live_row) and live_row[0][0] == "t"

    if not args.send:
        queue = rows(dsn, QUEUE_SQL.format(limit=args.limit))
        print(f"sender live: {'yes' if is_live else 'no'}")
        for row in queue:
            print(f"  {row[3]:<8} {row[1]:<32} {row[2]}")
        print(f"queue: {len(queue)} row(s). dry run, nothing sent.")
        return

    key = os.environ.get("RESEND_API_KEY")
    if not key:
        sys.exit("RESEND_API_KEY is not set")

    if not is_live:
        print("sender live: no. nothing claimed, nothing sent.")
        return

    claimed = rows(dsn, f"select id, to_email, subject, body from notif_claim({args.limit})")
    sent = failed = 0
    for row_id, to_email, subject, body in claimed:
        provider_id, error = send(key, to_email, subject, body)
        if provider_id:
            sql(dsn, "select notif_mark_sent(:'id', :'rid')", {"id": row_id, "rid": provider_id})
            print(f"sent    {to_email}  {provider_id}")
            sent += 1
        else:
            sql(dsn, "select notif_mark_failed(:'id', :'err')", {"id": row_id, "err": error})
            print(f"failed  {to_email}  {error}")
            failed += 1
    print(f"claimed {len(claimed)}, sent {sent}, failed {failed}")


if __name__ == "__main__":
    main()
