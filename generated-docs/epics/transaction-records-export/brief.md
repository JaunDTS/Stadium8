# Epic Brief — Transaction records and CSV export

*Inherits roles, auth, data source, compliance, and styling from project.md.*

| Field | Value |
|---|---|
| Epic slug | `transaction-records-export` |
| Depends on | `transaction-approval` (Transaction approval) |
| Screens touched | Transaction records (design digest § Screens → "Transaction records (view-only + CSV export)"); Permission denied (Transaction records variant); App shell nav item "Transaction records" |
| Sources | `documentation/requirements-application.md` (F-16, F-17, UI-16, UI-23, UI-24, G-07, Flow: View transaction records); `generated-docs/design/digest.md`; `documentation/APIDefinition.txt` (`GET /v1/transactions`, `TransactionRead`) |

---

## Goal

Approvers look up transaction records and their decision details without being able to change them, and export a selection, or the filtered list, to a CSV file.

The Transaction records screen is a separate, view-only list of the transactions from all imported files. It has the same Reference and Description filters as the Transactions screen and shows each record's latest decision details (status, rejection reason, who changed it and when). The Approver can select one or many records, decided or not, and export them to a single CSV file. With nothing selected and a filter active, the Approver can instead export every record that matches the filters. The screen has no approve or reject control (requirements G-07, F-16, F-17, UI-16, UI-23, UI-24).

---

## Data Model

This epic adds no back-end entities. It reads the existing transaction list and writes a CSV file in the browser.

**Transaction (read)** — `GET /v1/transactions` → `TransactionReadList { Transactions: TransactionRead[] }`. The call takes no file, filter, sort or paging parameter (requirements §7 operation note), so filtering, sorting and paging happen on the client.

| Field | Type (API) | Shown as column | Notes |
|---|---|---|---|
| Id | integer | — | Row identity for selection |
| FileLogId | integer | — | Not shown |
| FileName | string | File | Truncated with tooltip |
| Reference | string | Reference | Bold, tabular figures |
| TransactionDate | string (e.g. `2025-04-30 15:00:00`) | Date | Default sort column, descending |
| AccountNumber | string | Account | Shown unmasked (project.md § Compliance) |
| Description | string | Description | Truncated with tooltip |
| TransactionType | string (`C`/`D` in the file; `Debit` in the API example) | Type | |
| Currency | string (3-letter code) | Ccy | |
| Amount | number (unsigned) | Amount | Right-aligned; two decimals, space as thousands separator, no currency symbol |
| Status | string (`Imported` / `Approved` / `Rejected`) | Status | Text badge: Imported → info, Approved → success, Rejected → error |
| UserNote | string | Rejection reason | Wraps; "—" when empty |
| LastChangedUser | string | Changed by | "—" when empty |
| LastChangedDate | string | Changed on | "—" when empty |

**CSV export row** (client-generated, from the design digest's CSV file format):

- Header row, in this order: `Reference,TransactionDate,FileName,AccountNumber,Description,TransactionType,Currency,Amount,Status,UserNote,LastChangedUser,LastChangedDate`.
- One row per exported record (the selected records, or every record matching the filters when nothing is selected), in the list's current sort order.
- Amount has two decimals and no thousands separator.
- A value containing `"`, `,` or a line break is wrapped in double quotes, with each `"` doubled.
- Formula protection (user decision at the epic-end review): any text value (every column except Amount) that starts with `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading apostrophe `'` before quoting, so spreadsheet programs show it as text instead of running it. This is the one exception to writing values exactly as the back-end returns them.
- UTF-8 with a byte-order mark, CRLF line endings between records (a trailing CRLF after the last record is allowed). A line break inside a value is kept as-is (a bare LF) inside the quoted value. (filled in during BUILD — the source didn't say)
- File name `transaction-records-YYYYMMDD-HHMM.csv`.

---

## Functional Requirements

- **R1 — View-only transaction records list with the same filters:** The Approver can open a view-only list of transaction records with the Reference and Description filters and their decision details; no approve or reject action is offered. (requirements F-16, UI-16, G-07, flow 'View transaction records')
- **R2 — Records list empty and no-match messages:** When no record matches the filters, the active filters and a clear-all action are shown; when no records exist yet, the list says so. (requirements flow 'View transaction records' exception path; design digest — Transaction records)
- **R3 — Scroll sideways to every column from anywhere in the list:** The screen widens to fit every column and the page itself scrolls horizontally, so every column is reachable at any vertical position. (requirements UI-23)
- **R4 — Export selected records to one CSV file:** The user can select one or many records and export them to a single CSV file — one row per record, with columns Reference, TransactionDate, FileName, AccountNumber, Description, TransactionType, Currency, Amount, Status, UserNote, LastChangedUser, LastChangedDate. (requirements UI-24; §1.5 Scope; design digest CSV format)
- **R5 — Export only once something is selected or filtered, and the list stays view-only:** The export action is unavailable while no record is selected and no filter is active; selecting records offers no approve or reject action. (requirements UI-24 acceptance criteria; scope extended at the stories approval)
- **R6 — Export the filtered list when nothing is selected:** When at least one filter is active and no record is selected, the user can export every record that matches the filters, across all pages, to a single CSV file in the same format as a selected export. (added at the stories approval)

---

## Business Rules

- **BR1:** The Transaction records screen never offers an approve, reject or edit control. It carries a neutral "View only" badge beside the heading.
- **BR2:** Every record can be selected for export, whatever its status (Imported, Approved or Rejected). The header checkbox selects or clears every row on the current page.
- **BR3:** The Reference and Description filters are case-insensitive "contains" matches on the trimmed value. They apply as the user types. Changing a filter, the sort or the page size returns the list to page 1.
- **BR4:** Sorting is on one column at a time. Every data column can be sorted, and the default sort is Date, descending. The first click on a column sorts ascending and the next click reverses it.
- **BR5:** `[INFERRED]` The selection survives filtering and paging, as on the Transactions screen. The digest says the selection bar "matches" Transactions but doesn't restate this rule for this screen.
- **BR6:** The export button has three states. With one or more records selected it reads "Export {N} to CSV" (N = selected records), whatever the filters. With nothing selected and at least one filter (Reference or Description) holding a non-blank value, it reads "Export {N} filtered to CSV" (N = records matching the filters, across all pages). With nothing selected and no active filter it reads "Export to CSV" and is disabled. It is also disabled while an export is running, when it reads "Exporting…" with a spinner.
- **BR7:** A selected export writes only the selected records, regardless of the filters. A filtered export (nothing selected, a filter active) writes every record matching the filters, across all pages. Either way, the file has one row per record, in the list's current sort order, using the CSV format and file name rule in § Data Model.
- **BR8:** After a successful export, any selection is cleared and a toast shows "{N} transaction(s) exported to {filename}.". A failed export shows a toast starting "Export failed: " followed by the reason, and keeps the selection.
- **BR9:** An empty decision cell (Rejection reason, Changed by, Changed on) shows "—" on screen.
- **BR10:** Only the Approver can open Transaction records. A File Importer who opens its address sees the Permission denied screen: "You don't have access to Transaction records". (Pending confirmation, see Notes & Caveats.)
- **BR11:** The pager stays visible even on a single page. It offers "Rows per page" 5 / 10 / 20 / 50 (default 20) and uses the noun "records".
- **BR12:** While nothing is selected, the selection bar shows the hint "Select transactions, or filter the list, to export them to CSV."

---

## Key Workflows

### W1 — Look up transaction records

1. The Approver chooses "Transaction records" (eye icon) in the left nav.
2. While the records load, the list shows an 8-row pulsing skeleton labelled "Loading transaction records".
3. The records from all files appear, sorted by Date (newest first), each with its status badge and decision details.
4. The Approver types in the Reference or Description filter. Only matching records remain, and the list returns to page 1.
5. If nothing matches, the list shows "No transaction records match the filters.", a chip for each active filter and a "Clear all filters" button. The Approver removes a chip or clears all filters.
6. The Approver scrolls the page sideways to reach the Rejection reason, Changed by and Changed on columns from any vertical position.

### W2 — Export a selection to CSV

1. On Transaction records, the Approver ticks one or more rows ("Select {Reference} for export") or the header checkbox ("Select all transaction records on this page").
2. The selection bar shows "{N} transaction(s) selected", and the button becomes "Export {N} to CSV".
3. The Approver chooses "Export {N} to CSV". The button shows "Exporting…".
4. The browser saves `transaction-records-YYYYMMDD-HHMM.csv`, holding the selected records in the current sort order.
5. The selection clears and a toast confirms "{N} transaction(s) exported to {filename}.".

### W3 — No records yet

1. The Approver opens Transaction records before any file has been imported successfully.
2. The list shows "No transaction records yet." / "Records appear here once a file is imported successfully." The export button stays disabled.

### W4 — Export the filtered list to CSV

1. On Transaction records, with no row ticked, the Approver types in the Reference or Description filter.
2. The button becomes "Export {N} filtered to CSV", where N is the number of records matching the filters across all pages.
3. The Approver chooses "Export {N} filtered to CSV". The button shows "Exporting…".
4. The browser saves `transaction-records-YYYYMMDD-HHMM.csv`, holding every matching record in the current sort order.
5. A toast confirms "{N} transaction(s) exported to {filename}.".
6. If the Approver ticks any row, the button switches back to "Export {N} to CSV" and exports only the ticked records (W2).

---

## Feature NFRs

- **NFR1:** The records table uses real table header cells and announces its sort state (`aria-sort`). The filter row is a `role="search"` region labelled "Filter transaction records".
- **NFR2:** The page-level horizontal scroll can be reached by keyboard, and every column stays reachable without first scrolling to the end of the list (requirements UI-23).
- **NFR3:** Opening the CSV file in a spreadsheet keeps non-ASCII characters intact (UTF-8 with byte-order mark) and keeps values containing commas, quotes or line breaks in one cell.
- **NFR4:** `[INFERRED]` The CSV file is built in the browser from the records already loaded. Exporting adds no extra back-end call, because the API has no export endpoint.

---

## Out of Scope

- Approving, rejecting or editing any transaction from this screen. Decisions are made on the Transactions screen (epic `transaction-approval`).
- Exporting with no selection and no active filter (for example "export all").
- Any export format other than CSV (Excel, PDF).
- A server-side export endpoint.
- Masking account numbers or restricting who can see payment descriptions (requirements §1.5, §6.6.4).
- Showing a decision history beyond each transaction's latest change (requirements §6.9).

---

## Notes & Caveats

- **Open question: is Transaction records Approver-only?** The design shows this screen only in the Approver's nav, and a File Importer gets "permission denied". The requirements sometimes say "a user" (F-16, F-17, UI-16, UI-24), but the flow names the Approver as actor. This brief assumes Approver-only (BR10). Please confirm.
- **Depends on `transaction-approval` for shared building blocks.** The filter row, chips, footer pager, sortable table header, selection bar, status badges, amount formatting and transactions API function are expected to come from the Transaction approval epic. This epic should reuse them, not rebuild them. The Permission denied screen and app-shell nav are also expected to exist already, and this epic adds the "Transaction records" variant and nav entry.
- **No export endpoint in the API.** `documentation/APIDefinition.txt` has no transaction-export operation. The CSV is generated in the browser from `GET /v1/transactions` data (NFR4). The prototype's CSV download path is a placeholder. Rebuild it as a real browser file download.
- **"Rejection reason" column vs `UserNote` content.** The column is headed "Rejection reason", but the API example puts a `UserNote` of "Reviewed and approved" on a transaction. If the back-end ever stores a note on approved or imported transactions, should it appear under "Rejection reason"? `[INFERRED]` The brief shows `UserNote` as returned, whatever the status.
- **Date, type and value formats in the CSV.** The digest specifies only the CSV Amount format (two decimals, no thousands separator). `[INFERRED]` Every other CSV value (TransactionDate, TransactionType, LastChangedDate and so on) is written exactly as the back-end returns it. The on-screen date and type display format is an open design question (digest Uncertainties: "Date and type display formats").
- **CSV file-name timestamp.** `[INFERRED]` `YYYYMMDD-HHMM` in the file name uses the user's local time at the moment of export. The design doesn't say which time zone.
- **Failure-toast wording.** "Export failed: this view cannot save files." is a prototype sample tied to its demo harness. Only the "Export failed: " prefix is design intent. The real message should describe the actual failure.
- **Loading beyond 3 seconds.** The requirements call for a still-loading message after 3 s. The prototype shows only the skeleton, so the message's wording isn't designed.
- **Translate, don't copy: canned data becomes real data.** The prototype's sample records, people, files and the "Prototype controls" strip (role switcher, "Empty data", "Reset data") are demo scaffolding. Records come only from `GET /v1/transactions`.
- **Translate, don't copy: tables from divs become real tables.** The prototype builds the records table from divs with ARIA table roles. Rebuild it as a real table (Shadcn table) with real header cells and announced sort state.
- **Translate, don't copy: inline styles and hard-coded hex become tokens.** The secondary "Export to CSV" button (`#4B585F`), the selection-bar tint, the striped rows and the badges use design tokens and Shadcn primitives, not the prototype's inline colours.
- **Translate, don't copy: inline icons become local icon components.** Use local icon components for the eye (nav), download arrow (export), magnifier, × and empty-state outline icons. Nothing is hotlinked.
