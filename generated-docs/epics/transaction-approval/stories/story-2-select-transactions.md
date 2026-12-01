# Story 2: Select transactions

| Field | Value |
|---|---|
| Epic | transaction-approval (Transaction approval) |
| Slug | story-2-select-transactions |
| Requirement IDs | R7, R14, R15, BR1, BR4, BR10, NFR2, NFR3 (brief-local numbering) |
| Roles | Approver |
| Route | /transactions |
| Target file | web/src/app/(authenticated)/transactions/page.tsx (use the route group/path the Sign-in and app frame epic actually created) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I am able to select one or many undecided transactions with options to "Approve" or "Reject" the selection.

## Summary (technical)

Adds row selection to the Transactions table — undecided (Imported) rows only, decided rows disabled with the "{Reference} is {Status} and cannot be decided again" label, row checkboxes labelled "Select {Reference}", and a header checkbox ("Select all undecided transactions on this page") that selects or clears every undecided row on the current page and is disabled when the page has none. Selected rows get the selected tint. Adds the selection bar (live region) with "Select transactions to approve or reject them." / "{N} transaction(s) selected", "Clear selection", and the "Approve {N}" / "Reject {N}" buttons, both disabled when nothing is selected. The selection is kept across filter, sort and page changes. The buttons appear here but are wired to their dialogs in stories 3 and 4. The selection bar is a shared piece the Transaction records epic reuses.

## Acceptance criteria

- **AC-1** (vitest): Only undecided (Imported) transactions can be ticked; Approved and Rejected rows have a disabled checkbox that says the transaction cannot be decided again
- **AC-2** (vitest): The header checkbox selects or clears every undecided transaction on the current page, and is disabled when the page has none
- **AC-3** (vitest): The selection bar reads "Select transactions to approve or reject them." with nothing selected and "{N} transaction(s) selected" otherwise, and the buttons read "Approve {N}" / "Reject {N}", both disabled when nothing is selected
- **AC-4** (playwright): The selection is kept when the Approver changes the filters or the page, and "Clear selection" empties it

## Manual test checklist

- Try to tick a transaction that is already Approved or Rejected → its checkbox is greyed out and can't be ticked
- Tick three undecided transactions → the bar reads "3 transactions selected" and the buttons read "Approve 3" and "Reject 3"
- Tick the checkbox in the table header → every undecided transaction on the page is ticked; tick it again → they are all cleared
- Tick a transaction, change the Reference filter, then clear it → the transaction is still ticked
- Move to page 2 and back → your ticks on page 1 are still there
- Click "Clear selection" → nothing is ticked and Approve / Reject are greyed out

Additional technical checks: 0

## Infrastructure reuse notes

- The shared API client (web/src/lib/api/client.ts) already supports a lastChangedUser option on post() that sets the LastChangedUser header — use it for approve/reject; never call fetch directly. A non-OK response throws, so the decision runner must catch per transaction and keep going.
- web/src/types/api.ts already defines DefaultResponse and the APIMessageType values — use them to decide whether a 200 decision response is actually an error.
- web/src/contexts/ToastContext.tsx (useToast, warning/success variants) is the toast system — reuse it for the results toast; the File upload epic's shared toast/inline-alert pieces sit on top of it. The partial-failure warning toast must not auto-dismiss (user decision) — use the toast system's persistent option or add one.
- Footer pager, single-column sortable header, status badge, toast and inline alert come from the File upload and file log epic as shared components — reuse, don't rebuild.
- App frame, role-guarded Transactions address, permission-denied screen, signed-in user (the FirstName LastName display name to send as LastChangedUser) and the side navigation come from the Sign-in and app frame epic — use its signed-in-user helper rather than re-reading userinfo.
- Build the filter row, filter chips, selection bar, amount formatter and transactions list API function as shared pieces: the Transaction records and CSV export epic reuses them. The filter row's File name filter is configurable per screen; Transactions shows Reference, Description and File name.
- The confirmation dialog and decision runner built in story 3 are shared: story 4 reuses them for rejection.
- Shadcn primitives already present: button, card, input, label. Add checkbox, dialog, textarea, table (and badge/alert/skeleton if the earlier epics haven't) one at a time via the Shadcn CLI.
