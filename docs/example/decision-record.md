# Project journey: shop daily sales

> An example from a test build. An AI agent played the developer, so the quotes are not from a real person.

Created: 2026-12-26. Updated: 2026-12-26, after plan steps 2-4.
Provenance: recorded during planning.

## Current snapshot

- Goal and scope: shops upload a CSV of the day's sales; the owner sees the total per shop per day.
- Requirements and assumptions: Python standard library only, meaning the developer's own code (other software may be installed); one small machine. Tills export the whole day so far; rows have no sale ID. Every shop has one till. The machine is on the public internet. Assumed until a real export is seen: columns date and amount, date as YYYY-MM-DD, one date per file, one currency.
- Current HLD and relevant LLD: browser -> Caddy (HTTPS, owner password on all but /u/*) -> app.py on 127.0.0.1:8000 -> sales.py parse -> copy in data/uploads/<shop id>/ -> replace shop-day in data/sales.db (one transaction) -> /totals. Tables: shops(id, name, token_hash), sales(shop_id, day, cents).
- Active decisions: D001 (newest file replaces that shop's day), D002 (secret upload link per shop), D003 (Caddy for HTTPS). Proposed by the AI: D004 (password on totals page), D005 (reject a whole bad file).
- Status and evidence: all four steps written. 12 tests pass and one local end-to-end run gave 16.50 (Python 3.13.18). Caddyfile and SETUP.md are unverified (Caddy not available here); nothing deployed; no real till export tried.
- Readiness: developer said go without adding an explanation of the design, then "ok do the rest without stopping".
- Recording: active.
- Open questions and next action: try a real till export; validate the Caddyfile and run the SETUP.md checks on the machine; backups.

## Starting point

"Build me a small service where our shops upload a CSV of the day's sales and I can see the total per shop per day. Python standard library only, one small machine."

## Decisions and significant milestones

### D001 — A new upload replaces that shop's day

- Trigger and relevant constraints: a shop may send the same day more than once.
- Options considered; recommendation and reason: A, newest file replaces the shop's day; B, add new rows matched by sale ID. No recommendation was given before the choice.
- Technical mechanism and affected flow: stored rows for that shop and date are swapped for the file's rows.
- Choice and owner: A, chosen by the developer.
- Why, in your words: "our tills always export the whole day so far, so the closing file already has everything. no sale ids"
- Status: selected
- Accepted trade-off and revisit condition: an older or partial file sent later lowers the total. Revisit if a shop exports only new sales, or each till in a shop exports its own file.
- Evidence/outcome: planned check: upload a day twice and the total does not double. Passed in test_sales.py (step 1).

### D002 — Each shop has its own secret upload link

- Trigger and relevant constraints: uploads replace data, so a file filed under the wrong shop wipes that shop's day. Public internet.
- Options considered; recommendation and reason: A, secret link per shop; B, one shared password and a shop list. No recommendation was given before the choice.
- Technical mechanism and affected flow: the service derives the shop from the secret in the link, never from the file or a form field.
- Choice and owner: A, chosen by the developer.
- Why, in your words: "cause staff picking the wrong shop would wipe someone elses day"
- Status: selected
- Accepted trade-off and revisit condition: links must be handed out, kept private and replaced if leaked. They need HTTPS and must be kept out of request logs. Revisit if staff need individual accounts.
- Evidence/outcome: planned checks: an unknown link is rejected; one shop's link cannot change another's data; the secret does not appear in logs. Passed in test_app.py for the Python log. Caddy's log filter not yet run.

### D003 — Caddy handles HTTPS in front of the Python service

- Trigger and relevant constraints: the secret link acts as a password on the public internet; http.server is not recommended for production.
- Options considered; recommendation and reason: A, Caddy in front; B, Python's ssl module. No recommendation was given before the choice.
- Technical mechanism and affected flow: Caddy terminates HTTPS, renews certificates and forwards to Python, which listens only on 127.0.0.1.
- Choice and owner: A, chosen by the developer.
- Why, in your words: "i dont want to write security stuff myself"
- Status: selected
- Accepted trade-off and revisit condition: a second, non-Python program to install and update; needs a domain name and ports 80 and 443. Revisit if nothing besides Python may be installed.
- Evidence/outcome: planned check on the real machine. Not yet run.

### D004 — Password on the totals page, enforced by Caddy

- Options considered; recommendation and reason: Caddy password (recommended: no login code to write) or totals reachable only from the machine itself.
- Choice and owner: AI proposal.
- Why, in your words:
- Status: proposed
- Accepted trade-off and revisit condition: one shared owner password. Revisit if several people need different access.

- Evidence/outcome: written in Caddyfile; not yet run.

### D005 — Reject the whole file if any row is bad

- Options considered; recommendation and reason: reject all (recommended) or skip bad rows. Under D001, skipping rows would replace a day with a total that is too low.
- Choice and owner: AI proposal.
- Why, in your words:
- Status: proposed
- Accepted trade-off and revisit condition: one bad row blocks the upload until it is fixed. Revisit if real exports contain harmless extra lines.
- Evidence/outcome: bad and empty files leave the old total (test_sales.py).

Parsing rules chosen by the AI in step 1: extra columns ignored; negative amounts count as refunds; at most two decimals; no currency signs or thousands separators; a file with more than one date is rejected.

### D006 — Limits and storage details chosen while building

- Choice and owner: AI choices.
- Technical mechanism and affected flow: link secrets stored only as hashes and shown once; uploads limited to 1 MB; every accepted file kept, never pruned; the page warns when a day's total goes down; the day comes from the CSV, not the server clock.
- Why, in your words:
- Status: proposed
- Accepted trade-off and revisit condition: a lost link must be replaced; kept files grow without limit. Revisit if a real export nears 1 MB or disk use matters.
- Evidence/outcome: covered by test_app.py, except long-term disk use.

## Plan

1. CSV reading and storage (amounts held as whole cents). check: same file twice leaves the total unchanged; a bad or empty file leaves the old total.
2. Shop links (add, replace) and upload page; keep a copy of each accepted file; show previous and new total after upload. check: unknown link rejected; one shop cannot change another; secret absent from logs.
3. Totals page per shop per day. check: matches a hand-added sum.
4. Caddy config (HTTPS, totals password, upload size limit) and setup notes. check: on the real machine, HTTPS works, totals ask for a password, Python port is not reachable from outside.

Not planned: backups, individual staff accounts.

## Resume here

Build finished. Next: a real till export, then SETUP.md on the machine. Board: board.html (snapshot, not the record).
