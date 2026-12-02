# Epic: Transaction approval

*Inherits roles, auth, data source, compliance, and styling from project.md.*

| Field | Value |
|---|---|
| Epic slug | `transaction-approval` |
| Depends on | `sign-in-and-app-shell` (Sign-in and app frame), `file-upload-and-file-log` (File upload and file log) |
| Screens touched | Transactions (Approver), Approve confirmation (dialog), Reject confirmation (dialog), App shell nav count badge on "Transactions" (see `generated-docs/design/digest.md`) |
| Source | Approved epic plan (`generated-docs/epic-plan-proposal.md`, inventory R32–R49, R51–R53); requirements F-09–F-15, F-17, BR-01–BR-04, BR-08–BR-10, UI-07–UI-13, UI-15, UI-20, §6.4.5, §6.6.2, §6.6.4, §6.9, §6.10 |

---

## Goal

Approvers find transactions from all files by Reference or Description, and approve or reject one or many in a single confirmed action, seeing exactly which ones failed and why.

The Approver opens one list of the transactions from every imported file, narrows it by Reference or Description, selects one or many undecided transactions, and approves them, or rejects them with one required reason. A confirmation dialog names every affected transaction first. The system then applies the decision to each transaction separately. The ones that succeed show their final status. Each one that fails, for example because another Approver decided it first, is listed with its own message, and the rest still go through. A decision is final. Every transaction shows who last changed it, when, and the rejection reason if there is one. The "Transactions" nav item shows how many transactions are still awaiting a decision.

---

## Data Model

From `documentation/APIDefinition.txt` (TransactionManagement API, base URL and same-origin proxy per project.md §Data Source) and the digest's Data Shapes.

**Transaction** (`TransactionRead`, read only in this epic apart from the decision):

| Field | Type | Notes |
|---|---|---|
| `Id` | integer | Sent as `TransactionId` on approve/reject |
| `FileLogId` | integer | The file the transaction came from |
| `FileName` | string | Shown in the "File" column |
| `Reference` | string | Filterable; names the transaction in dialogs, checkbox labels and failure lists |
| `TransactionDate` | string (date-time) | API example `'2025-04-30 15:00:00'`; default sort, descending |
| `AccountNumber` | string | Shown in full, unmasked (R20) |
| `Description` | string | Filterable |
| `Amount` | number | Unsigned; shown with two decimals and a space as the thousands separator |
| `TransactionType` | string | `C`/`D` in the upload file, `'Debit'` in the API example |
| `Currency` | string | Three-letter code, its own "Ccy" column |
| `Status` | string | `Imported` / `Approved` / `Rejected` |
| `UserNote` | string | The rejection reason |
| `LastChangedUser` | string | Who made the latest change |
| `LastChangedDate` | string (date-time) | When the latest change was made; only the latest change is kept |

**List response** (`TransactionReadList`): `{ Transactions: TransactionRead[] }`.

**Reject body** (`TransactionRejectWrite`): `{ UserNote: string }`.

**Decision response** (`DefaultResponse`): `{ Id, MessageType, Messages: string[] }`.

**Endpoints used by this epic:**

| Call | Method + path | Inputs |
|---|---|---|
| List all transactions | `GET /v1/transactions` | none (no filter, sort or paging parameters) |
| Approve one transaction | `POST /v1/transactions/approve` | query `TransactionId` (integer, required); header `LastChangedUser` (required) |
| Reject one transaction | `POST /v1/transactions/reject` | query `TransactionId` (integer, required); header `LastChangedUser` (required); body `TransactionRejectWrite` (required) |

Responses: 200 `DefaultResponse`; 401 Unauthorized; 500 `DefaultResponse`.

---

## Functional Requirements

- **R1 — Approvers see transactions from all files with their status:** The Approver sees transactions from every imported file in one list, each with its status and file name. (requirements F-09, UI-07)
- **R2 — Filter transactions on Reference:** When the Approver enters a Reference filter, only transactions whose Reference matches remain listed. (requirements F-10, UI-08)
- **R3 — Filter transactions on Description:** When the Approver enters a Description filter, only transactions whose Description matches remain listed. (requirements F-11, UI-08)
- **R4 — No-match message shows the active filters and a clear-all:** When no transaction matches the filters, the active filters and a clear-all action are shown. (requirements §6.4.5 UI-08 empty)
- **R5 — Empty transaction list explains where transactions come from:** When no transaction exists yet, the message names transactions and offers no creation action. (requirements §6.4.5 UI-07 empty)
- **R6 — Loading placeholders, with a still-loading message after 3 seconds:** No indicator under 300 ms; a skeleton from 300 ms to 3 s; a skeleton plus a still-loading message beyond 3 s. (requirements §6.4.5 UI-07 loading)
- **R7 — Select one or many transactions:** The Approver can select one or many transactions for a single decision; the current selection is visible before deciding. (requirements F-12, UI-09)
- **R8 — Approve the whole selection in one action:** When the Approver confirms approval of a selection, each selected transaction is set to Approved. (requirements F-13, UI-10, story C-064)
- **R9 — Reject the whole selection in one action with a reason:** When the Approver confirms rejection of a selection with a free-text reason, each transaction is set to Rejected and the reason is recorded. (requirements F-14, UI-11, story C-066)
- **R10 — One reason applies to every transaction in a bulk rejection:** When the Approver confirms a bulk rejection, the same reason is recorded on every selected transaction. (requirements BR-09)
- **R11 — A rejection needs a reason:** A rejection without a reason is blocked with 'Enter a rejection reason.'; the reason is checked when the field loses focus and again on submit. (requirements BR-02, §6.3 Transaction.UserNote, UI-20)
- **R12 — Confirm before deciding, naming every affected transaction:** The system asks for confirmation before a bulk approval or rejection, naming the affected transactions and the decision, with Cancel holding focus. (requirements UI-12)
- **R13 — Each failed transaction is reported on its own; the rest still go through:** If a transaction in a bulk action fails — e.g. another Approver decided it first ('Transaction already processed') — it is reported individually with its message while the remaining transactions proceed. (requirements F-15, BR-03, BR-08, UI-13, §6.4.5 partial)
- **R14 — A decision is final:** Once a transaction is Approved or Rejected its status cannot change, and it offers no approve or reject action. (requirements BR-01, UI-15)
- **R15 — Decisions apply to selected transactions, never a whole file:** Approve and reject are offered only for selected transactions, never for a whole file. (requirements BR-04)
- **R16 — No approval-authority restrictions:** No importer-approver restriction, amount threshold or second-approval step applies to a decision. (requirements BR-10)
- **R17 — Each transaction shows its latest decision details:** When a transaction is shown, its Status, UserNote (rejection reason), LastChangedUser and LastChangedDate are shown; only the latest change is kept. (requirements F-17, §6.9 Audit-trail UI feature)
- **R18 — Decisions record who made them:** Approve and reject each decide one transaction per call and carry the acting user's name. (requirements §6.10 approve/reject contracts; project.md LastChangedUser header)
- **R19 — Navigation shows how many transactions await a decision:** The Approver's 'Transactions' navigation item shows the number of transactions still Imported, hidden when zero. (design digest — App shell)
- **R20 — Account numbers shown in full:** No on-screen masking of account numbers and no restriction on viewing payment descriptions is required in this release. (requirements §6.6.4)
- **R21 — A page of up to 50 transactions appears quickly:** Render one page of up to 50 transactions within 100 ms. (requirements §6.6.2 render budget — inferred)

Local-to-inventory mapping: R1–R21 = inventory R32–R49 and R51–R53, in order (inventory R50 was dropped; see Notes & Caveats).

---

## Business Rules

- **BR1 — A decision is final (BR-01):** An Approved or Rejected transaction keeps its status. Its row checkbox is disabled, and no approve or reject action is offered for it.
- **BR2 — A rejection needs a reason (BR-02):** A rejection is blocked until a reason is entered. The reason is checked on its trimmed value, and the trimmed reason is the one recorded.
- **BR3 — The first decision wins (BR-03):** If a transaction was already decided when an Approver's action arrives, the back-end refuses it and that transaction is reported with the back-end's message, e.g. "Transaction already processed".
- **BR4 — Decisions apply to selected transactions only (BR-04):** Approve and reject act only on the selected transactions. There is no whole-file decision.
- **BR5 — Partial failure doesn't stop the batch (BR-08):** Each transaction in a bulk action is decided in its own call. A failure is reported for that transaction alone, and the rest still go through.
- **BR6 — One reason for a bulk rejection (BR-09):** A bulk rejection records the same reason on every selected transaction.
- **BR7 — No approval-authority limits (BR-10):** The person who imported a file can approve or reject its transactions. No amount threshold or second-approver rule applies.
- **BR8 — Approver only (requirements §6.5):** Only the Approver can see and use the Transactions screen and make decisions. A File Importer who opens it directly gets the permission-denied screen from the Sign-in and app frame epic.
- **BR9 — Every decision names who made it (§6.10):** Each approve or reject call carries the signed-in user's name in the `LastChangedUser` header.
- **BR10 — Selection holds only undecided transactions:** Only Imported transactions can be selected. The selection survives filtering and paging. The header checkbox selects or clears every undecided row on the current page.

---

## Key Workflows

**W1 — Find transactions**
1. The Approver opens "Transactions" from the nav. The list shows transactions from every file, newest Date first, with a footer pager (default 20 rows).
2. The Approver types in "Reference", "Description" and/or "File name" (a user-requested third filter beyond the design). The list narrows as they type (case-insensitive "contains" on the trimmed value) and returns to page 1.
3. If nothing matches, the list says "No transactions match the filters.", shows a chip for each active filter, and offers "Clear all filters".

**W2 — Approve a selection**
1. The Approver ticks one or many undecided rows. The selection bar shows "{N} transaction(s) selected", and the buttons read "Approve {N}" / "Reject {N}".
2. The Approver chooses "Approve {N}". The Approve confirmation dialog lists every selected transaction (Reference, Description, amount + currency), and Cancel holds focus.
3. The Approver confirms. The button shows "Approving…" and both buttons are disabled while the decision is applied to each transaction one call at a time.
4. The dialog closes and the selection clears. A results alert and a toast report "{N} transaction(s) approved.", plus " {M} transaction(s) failed." if any failed, followed by the failures listed as "**{Reference}** — {message}".
5. The list shows the new statuses and last-change details. The nav badge count goes down.

**W3 — Reject a selection**
1. As W2 steps 1–2, using "Reject {N}". The dialog adds a required "Rejection reason" text area.
2. If the Approver leaves the text area empty, or confirms without a reason, they see "Enter a rejection reason.", and on confirm focus moves to the text area.
3. With a reason entered, the Approver confirms ("Rejecting…"). Every selected transaction is rejected with the same trimmed reason.
4. Results are reported as in W2 steps 4–5. Each rejected row shows "Reason: {UserNote}" in its "Last change" cell.

**W4 — Another Approver decided first**
1. During W2 or W3, the back-end refuses one transaction because it was already decided.
2. That transaction is listed under "These transactions were not changed:" with the back-end's message ("Transaction already processed"). The other transactions are decided normally, and the alert and toast use the warning style.

**W5 — Cancel**
1. In either dialog, "Cancel" or Esc closes it without changing anything. Esc is ignored while the decision is being applied.

---

## Feature NFRs

- **NFR1 — Dialog focus and keyboard:** Both confirmation dialogs open with focus on Cancel, close on Esc (except while applying), and keep focus inside the dialog.
- **NFR2 — Announced state:** The selection-bar text and the decision results are announced through live regions. Sort state is exposed with `aria-sort`, and the loading skeleton is marked `aria-busy` and labelled "Loading transactions".
- **NFR3 — Accessible names on row checkboxes:** Row checkboxes are labelled "Select {Reference}". On a decided row the label is "{Reference} is {Status} and cannot be decided again", and the header checkbox is labelled "Select all undecided transactions on this page".
- **NFR4 — Render budget:** One page of up to 50 transactions renders within 100 ms (R21). Filtering applies as the user types without noticeable lag.

---

## Out of Scope

- Step-up re-authentication before approve or reject (inventory R50, dropped by the user; see Notes & Caveats).
- The view-only Transaction records list and CSV export, which belong to the "Transaction records and CSV export" epic.
- Deciding a whole file, and changing or reversing a decision.
- A history of earlier changes. Only the latest change (LastChangedUser, LastChangedDate, UserNote) is kept and shown.
- Masking account numbers, or restricting who can view payment descriptions.

---

## Notes & Caveats

**Out of this release**

- **Step-up re-authentication (inventory R50) is not in this release.** The user dropped it at epic-plan approval, so the Approve and Reject confirmation dialogs are the safeguard. Revisit if the sign-in service adds a re-confirmation check (see project.md §Authentication).

**Open questions (from the design digest's Uncertainties)**

- **Rejection-reason placeholder.** The design gives the "Rejection reason" text area no placeholder, but the design-system standard says every field has one. Should it get one, and with what text? Until you decide, build it without a placeholder, as designed.
- **Warning-toast persistence.** The prototype auto-dismisses the "… transaction(s) failed." warning toast after 6 seconds, and the inventory's R31 (File upload epic) says confirmations clear after 4–8 seconds. The design-system standard says warnings stay until acknowledged. Which should win for the partial-failure toast? The inline results alert stays until dismissed either way, so the failure list is never lost.
- **Still-loading message wording.** R6 calls for a still-loading message after 3 seconds, but the prototype shows only the skeleton, so the wording isn't designed. `[INFERRED]` Proposed: "Still loading transactions…". Confirm or replace.
- **Date and transaction-type display (settled).** Dates show as "YYYY-MM-DD HH:mm" like every other screen, falling back to the back-end's text when a date can't be read. Transaction types are shown exactly as the back-end sends them (user decisions recorded in the design digest).
- **Name sent as `LastChangedUser`.** Which name is sent: FirstName + LastName from userinfo, the email address, or the sign-in username? The Sign-in and app frame epic settles the header display name, and this epic should send the same value. `[INFERRED]` FirstName + LastName.

**Data-structure notes**

- **No server-side filtering, sorting, paging or count.** `GET /v1/transactions` takes no parameters and returns every transaction. `[INFERRED]` Filtering, sorting and paging run in the browser over the full list, and the nav badge counts the `Imported` rows in that same list. After a decision, the list and badge are refreshed from the back-end.
- **How a refused decision is reported is not specified.** The approve and reject contracts document only 200, 401 and 500 with a `DefaultResponse` (`MessageType`, `Messages[]`). It is unconfirmed whether "Transaction already processed" comes back as a 500, or as a 200 whose `MessageType` signals an error. `[INFERRED]` Treat any non-success response, or a `MessageType` that signals an error, as a failure for that transaction, and show its `Messages` text. Verify against the running back-end in BUILD.
- **Successful decision response.** The spec doesn't say what approve/reject return on success. `[INFERRED]` A `DefaultResponse` with a non-error `MessageType` (mocked as `'Success'`, `Messages: ['Transaction updated']`); only an error response or error-type `MessageType` counts as a failure.
- **Last change on an undecided transaction.** The spec doesn't say what `LastChangedUser` / `LastChangedDate` hold for an `Imported` transaction (mocked as the importer's name). `[INFERRED]` "Last change" still shows "Awaiting decision" for every `Imported` row, whatever those fields contain.
- **Decisions are one call per transaction.** There is no bulk endpoint, so a bulk decision means N calls. The prototype applies them one at a time, and the dialog stays in its in-flight state until all have returned.

**Do NOT carry forward to production (from the digest's "Translate, Don't Copy")**

- **Canned data and simulated outcomes:** the prototype's sample transactions, named people, delays, and its client-side choice of which transaction is "already processed" are all placeholders. Real data and refusals come from the back-end.
- **Prototype harness:** the "Prototype controls" strip (role switcher, "Empty data", "Reset data", and so on) is not part of the product.
- **Grid-of-divs table:** rebuild the transactions table as a real table with header cells and announced sort state, composed from Shadcn primitives.
- **Inline icons, remote font links, inline styles and hard-coded hex:** recreate the tick, ×, magnifier, list-with-tick and empty-state icons locally, and use design tokens (project.md §Styling & Branding) instead of literal colours.
