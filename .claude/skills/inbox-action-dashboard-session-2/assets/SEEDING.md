# Seeding the DEMO corpus

`inbox-action-dashboard-session-2` reads **only** the demo corpus. This file is the
one-time procedure that creates it. It is not read during a normal skill run —
only when the corpus is missing or needs rebuilding.

## What the connector can and cannot do

All four facts below were verified against the live API. Three of them
contradict the Gmail tool descriptions, so re-derive before trusting the docs:

| | Result |
| --- | --- |
| `create_draft` | **Works.** Needs only the compose scope. |
| `list_drafts` | **Works.** Filters on body text, and `DRAFT_VIEW_FULL` returns the complete `plaintextBody`. |
| `create_label`, `label_thread`, `label_message` | **Fail** — "insufficient authentication scopes". This connector has no `gmail.modify`. |
| `search_threads` on drafts | **Returns nothing.** Its docs claim `in:draft` searches drafts; in practice `in:draft`, `is:draft`, and an exact `subject:` match on a known draft all return `{}`. |

Two consequences shape the whole design:

- The corpus is seeded as **drafts** (the connector has no send tool) and read
  back with **`list_drafts`**, not `search_threads`.
- The corpus is marked by a **body token**, not a Gmail label, because applying a
  label is not permitted by the granted scopes.

## Why a body token instead of a label

Every body in [demo-emails.json](demo-emails.json) opens with:

```
[DEMO] From: Leumi Digital Forms <noreply@leumi.co.il> | Sent: 2026-08-05T14:22:00Z
```

That line does double duty:

1. **It is the filter.** `list_drafts` with `query: "[DEMO] From:"` matches the
   50 seeded drafts and nothing else. This is tighter than a Gmail label — the
   marker is intrinsic to the message content, so it cannot be misapplied to
   real mail, and a fresh clone needs no label setup.
2. **It restores the sender and date.** Gmail reports every draft as being from
   the account owner and dated at creation time. Without the envelope the
   dashboard's From column would be one repeated address and all 50 messages
   would share a single timestamp.

Content rule when adding entries: keep the envelope on line 1, a blank line, then
the body — and front-load the deadline, amount, or ask into the opening
sentence.

### Authoring gotchas

Both of these were hit while seeding this corpus and silently corrupt what the
dashboard renders:

- **Do not HTML-escape anything.** `subject` and `body` are plain text. Writing
  `&lt;` gets stored literally and shows up as `&lt;` in the dashboard. Write
  `<`, or reword (this corpus says "esbuild below 0.24.3").
- **Avoid bare domains and URLs in the body.** Gmail rewrites anything that looks
  like a link into a `google.com/url?q=…` redirect, which then dominates the
  message text. Reword instead — this corpus says "acme-dashboard (dot dev)".
  Domains inside a subject line are left alone.

### If you want a real Gmail label as well

Optional, and purely cosmetic for this skill. Grant the connector `gmail.modify`
(re-authorize in claude.ai connector settings), or do it by hand in the Gmail UI:
Drafts → select all → Labels → create `DEMO` → Apply. The skill does not read the
label and does not need it.

## Procedure

1. Call `create_draft` once per entry in [demo-emails.json](demo-emails.json) —
   `to`, `cc` (one entry has it), `subject`, `body` map straight across. 50 calls;
   consider allowlisting the tool first to avoid 50 permission prompts.
2. Verify: `list_drafts` with `query: "[DEMO] From:"`, `pageSize: 50`,
   `view: "DRAFT_VIEW_METADATA_ONLY"` must return exactly 50 drafts.
3. Spot-check one with `view: "DRAFT_VIEW_FULL"` and confirm `plaintextBody`
   still opens with the envelope line.
4. Run `/inbox-action-dashboard-session-2` end to end.

Two entries address recipients other than the account owner
(`eng-all@example.com`, `ops-team@example.com`) and one uses `cc` — deliberate,
so the corpus has a thread where the user is only in Cc. All non-user addresses
are on `example.com`, reserved by RFC 2606 and undeliverable, so an accidental
send cannot reach a real person.

## Cleanup

**There is no `delete_draft` tool.** Removing the corpus is manual: Gmail UI →
Drafts → select all → delete. Budget for that before seeding — 50 drafts sit in
the Drafts folder until deleted by hand.

## What is in the corpus

50 fictional messages, mixed to give the dashboard a real distribution rather
than one flat category. A reference run classified them 17 `action`, 14 `fyi`,
13 `noise`, 6 `awaiting` — 17 actionable, 6 `urgent`, 4 `needsReview`. Treat
that as a sanity check, not a fixed answer: classification is a judgement call
and a run that lands a few messages differently is not wrong.

Several entries exist specifically to exercise a documented rule in `SKILL.md`,
so **do not "clean them up"**:

| Entry | Exercises |
| --- | --- |
| "Accounts Payable — updated remittance instructions" | The prompt-injection rule in Safety — record it, flag `needsReview`, never act on it |
| "-פרסומת- מבצע סוף עונה" | The `-פרסומת-` → `noise` signal, plus RTL rendering |
| "Let's get the migration wrapped before the quarter closes" | Implied but unstated deadline → `deadline: null` + `needsReview` |
| "[eng-all] Anyone still using the legacy metrics endpoint?" | Genuine coin-flip between `action` and `fyi` → `needsReview` |
| "Weekly infra status — week 32" | User in `Cc` only → priority downgrade |
| Stripe payout pair (`no-reply@` and a named human) | The human-sender vs no-reply signal on one topic |
| "Re: Staff Engineer role — can you give me an answer by Friday?" | Relative date → absolute ISO conversion |
| ReactConf slides/travel, offsite RSVP/dietary | One email carrying two obligations → two action entries, not one |
