# Story 1: Find transactions from all files

| Field | Value |
|---|---|
| Epic | transaction-approval (Transaction approval) |
| Slug | story-1-find-transactions |
| Requirement IDs | R1, R2, R3, R4, R5, R6, R17, R20, R21, BR8, NFR2, NFR4 (brief-local numbering) |
| Roles | Approver, File Importer |
| Route | /transactions |
| Target file | web/src/app/(authenticated)/transactions/page.tsx (use the route group/path the Sign-in and app frame epic actually created for the Transactions address) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I open Transactions and see every transaction from every imported file, newest first, with its status and who last changed it, when, and why. I can narrow the list by Reference, Description or File Name, and the screen tells me clearly when it's loading, when nothing matches my filters, and when there are no transactions yet.

## Summary (technical)

Replaces the Sign-in and app frame epic's role-guarded Transactions placeholder with the real screen. It fetches GET /v1/transactions through the shared API client and renders a real table (composed from Shadcn primitives) with the File upload epic's shared sortable header, footer pager (default 20, Date descending) and status badges. Dates use the app-wide "YYYY-MM-DD HH:mm" format (falling back to the back-end's text when a date can't be read — reuse the File upload epic's shared date formatter); transaction types are shown exactly as the back-end sends them. Last-change cells show changed-by, date and "Reason: {UserNote}" or "Awaiting decision"; account numbers are unmasked and amounts use two decimals with space thousands separators. It adds the client-side filter row with three filters — Reference, Description and File name (label "File name", placeholder "Filter by File name", clear label "Clear File name filter"; File name is a user-requested addition beyond the design) — each a case-insensitive, trimmed "contains" match that applies as the user types and returns to page 1. It also adds no-match chips for every active filter with "Clear all filters", the empty state, the timed loading skeleton (none under 300 ms, skeleton, then "Still loading transactions…" after 3 s) and an error state with retry. The filter row, chips, amount formatter and transactions API function are built as shared pieces because the Transaction records epic reuses them; the filter row's File name filter is configurable per screen.

## Resolved design choices

- Dates show as "YYYY-MM-DD HH:mm" like every other screen, falling back to the back-end's text when unreadable (user decision, matching the File upload epic's all-screens decision); transaction types are shown exactly as the back-end sends them (user decision at stories approval).
- A third "File name" filter is added beside Reference and Description, deliberately beyond the design (user decision at stories approval).

## Acceptance criteria

- **AC-1** (vitest): The Approver sees transactions from all files, newest Date first, with the columns, status badges, full account numbers, formatted amounts, dates as "YYYY-MM-DD HH:mm", transaction types exactly as the back-end sends them, and "Last change" details (who, when, "Reason: …" or "Awaiting decision") specified in the brief
- **AC-2** (playwright): Typing in Reference, Description and/or File name narrows the list as the user types (ignoring case and surrounding spaces, all active filters applied together) and returns to page 1; each field's clear button and "Clear all filters" restore the full list
- **AC-3** (vitest): When no transaction matches, the list shows "No transactions match the filters.", a removable chip for each active filter (Reference, Description, File name) and "Clear all filters"; when no transactions exist at all, it shows "No transactions yet." with no action button
- **AC-4** (vitest): While transactions load, a "Loading transactions" placeholder appears after 300 ms and a still-loading message after 3 seconds; if loading fails, an error message with a retry action is shown
- **AC-5** (playwright): A File Importer who opens the Transactions address directly sees the permission-denied screen and never any transaction data
- **AC-6** (playwright): The Transactions screen with a populated list has no automatically detectable accessibility violations

## Manual test checklist

- Sign in as an Approver and choose Transactions → you see transactions from all your imported files, newest first, each with its file name, full account number, amount and status
- Look at a decided transaction → its "Last change" shows who decided it and when, plus "Reason: …" for a rejected one; an undecided one shows "Awaiting decision"
- Type part of a Reference (in any letter case) → only matching transactions remain; add a Description filter → both apply together
- Type part of a file name in "File name" → only transactions from matching files remain; click its × → the filter clears
- Type something nothing matches → you see "No transactions match the filters." with a chip for each filter; click "Clear all filters" → the full list returns
- Sort by Amount and change rows per page → the list re-orders and pages as expected
- Sign in as a File Importer and type the Transactions address in the browser → you see the permission-denied screen, not the list

Additional technical checks: 2

## Infrastructure reuse notes

- The shared API client (web/src/lib/api/client.ts) already supports a lastChangedUser option on post() that sets the LastChangedUser header — use it for approve/reject; never call fetch directly. A non-OK response throws, so the decision runner must catch per transaction and keep going.
- web/src/types/api.ts already defines DefaultResponse and the APIMessageType values — use them to decide whether a 200 decision response is actually an error.
- web/src/contexts/ToastContext.tsx (useToast, warning/success variants) is the toast system — reuse it for the results toast; the File upload epic's shared toast/inline-alert pieces sit on top of it. The partial-failure warning toast must not auto-dismiss (user decision) — use the toast system's persistent option or add one.
- Footer pager, single-column sortable header, status badge, toast and inline alert come from the File upload and file log epic as shared components — reuse, don't rebuild.
- App frame, role-guarded Transactions address, permission-denied screen, signed-in user (the FirstName LastName display name to send as LastChangedUser) and the side navigation come from the Sign-in and app frame epic — use its signed-in-user helper rather than re-reading userinfo.
- Build the filter row, filter chips, selection bar, amount formatter and transactions list API function as shared pieces: the Transaction records and CSV export epic reuses them. The filter row's File name filter is configurable per screen; Transactions shows Reference, Description and File name.
- The confirmation dialog and decision runner built in story 3 are shared: story 4 reuses them for rejection.
- Shadcn primitives already present: button, card, input, label. Add checkbox, dialog, textarea, table (and badge/alert/skeleton if the earlier epics haven't) one at a time via the Shadcn CLI.
