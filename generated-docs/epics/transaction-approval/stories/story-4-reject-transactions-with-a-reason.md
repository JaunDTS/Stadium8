# Story 4: Reject transactions with a reason

| Field | Value |
|---|---|
| Epic | transaction-approval (Transaction approval) |
| Slug | story-4-reject-transactions-with-a-reason |
| Requirement IDs | R9, R10, R11, R12, R13, R18, BR2, BR3, BR5, BR6, BR9, NFR1 (brief-local numbering) |
| Roles | Approver |
| Route | /transactions |
| Target file | web/src/app/(authenticated)/transactions/page.tsx (use the route group/path the Sign-in and app frame epic actually created) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I choose "Reject" for my selection, enter one reason, and confirm. Every selected transaction is rejected with that same reason, which then shows on each row. I can't reject without a reason; if another Approver got to one first, it's listed with the reason it wasn't processed while the rest still go through.

## Summary (technical)

Wires "Reject {N}" to story 3's shared confirmation dialog in its reject variant, adding a required "Rejection reason" text area (red required marker, placeholder "Explain why these transactions are rejected" — a user decision overriding the design's no-placeholder — and hint "The same reason is recorded on all {N} transactions." / "The reason is recorded with the transaction."). The trimmed reason is checked on blur and on confirm; an empty one shows "Enter a rejection reason." (role="alert", field marked invalid) and on confirm moves focus to the field. A valid confirm runs story 3's shared decision runner against POST /v1/transactions/reject with the same trimmed UserNote body for every transaction and the LastChangedUser header, shows "Rejecting…", and reports results through the same alert and toast as approval (the partial-failure warning toast stays until dismissed).

## Resolved design choices

- The Rejection reason box shows the placeholder hint "Explain why these transactions are rejected", overriding the design's no-placeholder (user decision at stories approval).
- The partial-failure warning toast stays until dismissed, rather than disappearing after 6 seconds (user decision at stories approval).

## Acceptance criteria

- **AC-1** (vitest): Choosing "Reject {N}" opens a confirmation that names every selected transaction, has a required "Rejection reason" field showing the hint "Explain why these transactions are rejected" and the one-or-many recording note, opens with focus on Cancel, and Cancel or Esc closes it without changing anything
- **AC-2** (vitest): Leaving the reason empty (or only spaces) shows "Enter a rejection reason." when the field loses focus; confirming without a reason shows the same message, moves focus to the field and rejects nothing
- **AC-3** (vitest): While rejecting, the confirm button reads "Rejecting…", both buttons are disabled and Esc does not close the dialog
- **AC-4** (playwright): Confirming with a reason rejects every selected transaction with the same reason (without surrounding spaces), shows "{N} transaction(s) rejected." in a results message and a toast, and each rejected row shows Rejected and "Reason: {reason}"
- **AC-5** (playwright): When some transactions are refused during a rejection, the rest are still rejected, the warning-style results list each refused one with its own message, and the warning toast stays until dismissed

## Manual test checklist

- Tick two transactions and click "Reject 2" → the dialog lists both, the reason box shows "Explain why these transactions are rejected", and it says the same reason is recorded on all 2 transactions
- Click into "Rejection reason" and tab away without typing → you see "Enter a rejection reason."
- Click "Reject 2 transactions" with the reason still empty → the message shows, the cursor jumps to the reason field, and nothing is rejected
- Type a reason and confirm → you see "2 transactions rejected." and both rows show Rejected with "Reason:" and your text
- Click Cancel instead of confirming → the dialog closes and both transactions stay ticked and undecided
- Reject a selection that includes a transaction another Approver already decided → that one is listed as not changed with the back-end's message and the others are rejected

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
