# Story 5: Awaiting-decision count in the navigation

| Field | Value |
|---|---|
| Epic | transaction-approval (Transaction approval) |
| Slug | story-5-awaiting-decision-count |
| Requirement IDs | R19 (brief-local numbering) |
| Roles | Approver, File Importer |
| Route | /transactions |
| Target file | the Sign-in and app frame epic's side-navigation component (planned as web/src/components/app-shell/SideNav.tsx — use the actual file that epic created) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I see on the "Transactions" navigation item how many transactions are still waiting for a decision, from any screen. The number goes down as I approve or reject, and disappears when nothing is waiting.

## Summary (technical)

Adds the pill badge to the Approver's "Transactions" nav item in the Sign-in and app frame epic's side navigation, counting the Imported transactions from the same GET /v1/transactions list (no count endpoint exists), with the accessible label "{N} awaiting a decision" and hidden when the count is 0. The count is refreshed after every approve or reject so it stays in step with the Transactions list. If the count can't be loaded, the badge is simply left off rather than breaking the navigation.

## Acceptance criteria

- **AC-1** (vitest): The Approver's "Transactions" navigation item shows the number of transactions still awaiting a decision, announced as "{N} awaiting a decision"
- **AC-2** (vitest): The count is hidden when no transaction is awaiting a decision, and when the count can't be loaded the navigation still works without it
- **AC-3** (playwright): After the Approver approves or rejects transactions, the navigation count goes down by the number actually decided
- **AC-4** (playwright): The count is visible on the Approver's other screens (Transaction records, File log), not only on Transactions

## Manual test checklist

- Sign in as an Approver → the "Transactions" menu item shows a number matching the transactions marked Imported
- Open File log → the same number still shows on "Transactions"
- Approve two transactions → the number goes down by two
- Decide every remaining transaction → the number disappears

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
