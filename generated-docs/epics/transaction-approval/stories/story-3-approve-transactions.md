# Story 3: Approve transactions

| Field | Value |
|---|---|
| Epic | transaction-approval (Transaction approval) |
| Slug | story-3-approve-transactions |
| Requirement IDs | R8, R12, R13, R16, R18, BR3, BR5, BR7, BR9, NFR1, NFR2 (brief-local numbering) |
| Roles | Approver |
| Route | /transactions |
| Target file | web/src/app/(authenticated)/transactions/page.tsx (use the route group/path the Sign-in and app frame epic actually created) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I choose "Approve" for my selection. Every selected transaction is approved; if another Approver got to one first, it's listed with the reason it wasn't processed while the rest still go through.

## Summary (technical)

Wires "Approve {N}" to a new shared confirmation dialog (title "Approve {N} selected transaction(s)?", lists Reference, Description and amount + currency per transaction, Cancel focused, Esc closes except while applying, focus trapped) and a new shared decision runner that calls POST /v1/transactions/approve once per transaction, one at a time, carrying the signed-in user's name (FirstName LastName, the same name the header shows) as LastChangedUser, and treats any error response or error-type MessageType as a failure for that transaction alone. While applying, the confirm button reads "Approving…" and both buttons are disabled. Afterwards it closes the dialog, clears the selection, shows the decision-results alert (dismissible, live region; success, or warning with "These transactions were not changed:" and "{Reference} — {message}") plus a matching toast, and reloads the list. A warning (partial-failure) toast stays until the Approver dismisses it. The dialog and runner are reused by story 4.

## Resolved design choices

- The partial-failure warning toast stays until dismissed, rather than disappearing after 6 seconds (user decision at stories approval).

## Acceptance criteria

- **AC-1** (vitest): Choosing "Approve {N}" opens a confirmation that names every selected transaction with its description and amount, opens with focus on Cancel, and Cancel or Esc closes it without changing anything
- **AC-2** (vitest): While approving, the confirm button reads "Approving…", both buttons are disabled and Esc does not close the dialog
- **AC-3** (playwright): Confirming approves every selected transaction, then closes the dialog, clears the selection, shows "{N} transaction(s) approved." in a results message and a toast, and the list shows the new statuses with the Approver's name as the last change
- **AC-4** (playwright): When some transactions are refused (e.g. "Transaction already processed"), the rest are still approved, the warning-style results list each refused one under "These transactions were not changed:" with its own message, and the warning toast stays until dismissed

## Manual test checklist

- Tick three transactions and click "Approve 3" → a dialog lists the three transactions with their descriptions and amounts
- Press Esc → the dialog closes, nothing changes and they are still ticked
- Click "Approve 3" and confirm → you see "3 transactions approved.", the rows now show Approved with your name and the time, and they can no longer be ticked
- Open the app as a second Approver in another browser, approve one transaction there, then approve a selection that includes it in the first browser → that one is listed as not changed with the back-end's message, the others are approved, and the warning message stays until you close it

Additional technical checks: 1

## Infrastructure reuse notes

- The shared API client (web/src/lib/api/client.ts) already supports a lastChangedUser option on post() that sets the LastChangedUser header — use it for approve/reject; never call fetch directly. A non-OK response throws, so the decision runner must catch per transaction and keep going.
- web/src/types/api.ts already defines DefaultResponse and the APIMessageType values — use them to decide whether a 200 decision response is actually an error.
- web/src/contexts/ToastContext.tsx (useToast, warning/success variants) is the toast system — reuse it for the results toast; the File upload epic's shared toast/inline-alert pieces sit on top of it. The partial-failure warning toast must not auto-dismiss (user decision) — use the toast system's persistent option or add one.
- Footer pager, single-column sortable header, status badge, toast and inline alert come from the File upload and file log epic as shared components — reuse, don't rebuild.
- App frame, role-guarded Transactions address, permission-denied screen, signed-in user (the FirstName LastName display name to send as LastChangedUser) and the side navigation come from the Sign-in and app frame epic — use its signed-in-user helper rather than re-reading userinfo.
- Build the filter row, filter chips, selection bar, amount formatter and transactions list API function as shared pieces: the Transaction records and CSV export epic reuses them. The filter row's File name filter is configurable per screen; Transactions shows Reference, Description and File name.
- The confirmation dialog and decision runner built in story 3 are shared: story 4 reuses them for rejection.
- Shadcn primitives already present: button, card, input, label. Add checkbox, dialog, textarea, table (and badge/alert/skeleton if the earlier epics haven't) one at a time via the Shadcn CLI.
