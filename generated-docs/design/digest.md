# Design Digest — Transaction Management

An internal staff tool for importing bank-transaction files and vetting the transactions they contain. A **File Importer** uploads a transactions file, reviews its validation results, and tracks each file's processing in a file log. An **Approver** filters the transactions from all files and approves or rejects one or many at once (a rejection needs a reason, and a decision is final). The Approver also has a view-only transaction-record list with CSV export, plus a read-only file log. The design is a clickable light-mode prototype, a brand design system with light and dark token sets, and a written requirements spec.

| Field | Value |
|---|---|
| Read from | `documentation/Requirements Prototype.html` (a self-unpacking bundle; its embedded markup, styles and screen logic were decoded and read), `documentation/design-system.html` (colour, type, effect tokens and component standards), `documentation/requirements-application.md` (behaviour, roles, data shapes), `documentation/APIDefinition.txt` and `documentation/AuthenticationAPIDefinition.txt` (backend contracts, read for data shapes), `documentation/transactions_2026-04-15.csv` (a sample upload file) |
| Artifact verdict | design. The prototype decoded cleanly into readable markup and screen logic, and the design system gives an explicit palette and type scale. |
| Interpreter confidence | high for screens, copy and palette. Medium for anything the prototype only simulates: upload/back-end message text, file status values, processing-step names. Sign-in has no designed screen at all. |
| Last updated | 2026-12-01T11:52:03Z |

---

## Your Decisions

<!--
THESE OVERRIDE EVERYTHING BELOW. Written and maintained by the ORCHESTRATOR only —
the interpreter carries this section through untouched, never edits or re-words it,
and never re-raises a question answered here.

Append one bullet per decision, newest last. Three things land here:
  1. An answer to something the design files don't say ("what's your brand colour?",
     "where should this button go?") — settled at an approval.
  2. A change the user asked for mid-epic that DELIBERATELY differs from the design
     (e.g. while manual-testing: "move the filter to the right"). Not bug fixes —
     only changes that would be undone by rebuilding the screen from the design.
  3. Behaviour an already-built app deliberately has, where the design says
     otherwise (a project that had a design before this workflow read it).

A question answered here is CLOSED — it does not also appear under Uncertainties. If a
later design contradicts a decision, the decision STANDS and the conflict is raised
with the user; strike an entry only when the user says the new design wins.

ALWAYS WRITE THIS SECTION, even when empty — use the "nothing yet" line below, so the
orchestrator never has to create it and every reader can count on finding it.
-->

- **Sign-in screen — brand top bar with "Transaction Management", then a centred card headed "Sign in" with Username / Password fields and a "Sign in" button; failure messages appear above the fields** *(sign-in-and-app-shell, 2026-12-01)*
  Answers the Uncertainty "No sign-in screen is designed."
- **App shell — Sign out lives in a menu opened by clicking your initials in the top bar (shows your email + "Sign out")** *(sign-in-and-app-shell, 2026-12-01)*
  Answers "no sign-out control in the header". Chosen over a standalone Sign out button.
- **App shell — no logo square; the top bar shows just "Transaction Management" until a logo arrives** *(sign-in-and-app-shell, 2026-12-01)*
  Answers the Uncertainty "No logo." Overrides the design's empty outlined brand-mark placeholder.
- **Sign-out landing — the sign-in screen says why: "You have been signed out." / "You were signed out because you were inactive." / "You were signed out because your session reached its 8-hour limit."** *(sign-in-and-app-shell, 2026-12-01)*
  Answers where the user lands after sign-out (idle dialog "Sign out" was inert in the prototype).
- **Signed in with no recognised role — "You don't have access to Transaction Management" in the frame, ask your system administrator for a role, with Sign out** *(sign-in-and-app-shell, 2026-12-01)*
- **Idle sign-out — the idle timeout and the warning's countdown are settings: `SESSION_IDLE_TIMEOUT_MINUTES` (default 15) and `SESSION_INACTIVITY_COUNTDOWN_SECONDS` (default 60); the warning appears that many seconds before the timeout** *(sign-in-and-app-shell, 2026-12-01)*
  Your call while testing; replaces the fixed 15-minute / 60-second values.
- **Files — upload alert: a short client heading ("Upload failed" or "{file name} was uploaded"), with the back-end's own Messages listed under it** *(file-upload-and-file-log, 2026-12-01)*
  Answers the "Upload alert wording: client text or back-end text?" uncertainty; the prototype's longer simulated titles are not used.
- **Files — the "MessageType: {type}" hint line is hidden from users** *(file-upload-and-file-log, 2026-12-01)*
  Overrides the prototype, which shows it under each upload message.
- **Files — upload uses the single active file setting, looked up from the back-end automatically (no fixed ID configured)** *(file-upload-and-file-log, 2026-12-01)*
  Answers "Which file setting does upload use?".
- **File details — a file that is still validating is re-checked automatically every few seconds until validation finishes** *(file-upload-and-file-log, 2026-12-01)*
  Answers "When does the File Importer see validation results?".
- **File details — Processing steps and Validation results both get the shared sortable headings and pager, like every other list** *(file-upload-and-file-log, 2026-12-01)*
  Overrides the prototype's plain in-panel tables; follows the design-system standard.
- **All screens — dates show as "YYYY-MM-DD HH:mm", falling back to the back-end's text when a date can't be read** *(file-upload-and-file-log, 2026-12-01)*
  Answers the date half of "Date and type display formats"; transaction type display is still open.
- **Reject confirmation — the "Rejection reason" box shows the hint text "Explain why these transactions are rejected"** *(transaction-approval, 2026-12-01)*
  Overrides the design's empty (no-placeholder) text area; answers the open rejection-reason placeholder question.
- **Transactions — the warning toast for a partly failed approve or reject stays until dismissed** *(transaction-approval, 2026-12-01)*
  Overrides the prototype's 6-second auto-dismiss, following the design-system standard that warnings persist.
- **Transactions — transaction types are shown exactly as the back-end sends them; dates follow the all-screens "YYYY-MM-DD HH:mm" decision above** *(transaction-approval, 2026-12-01)*
  Answers the type half of "Date and type display formats" (not the prototype's raw "C"/"D").
- **Transactions — a third "File name" filter sits beside Reference and Description** *(transaction-approval, 2026-12-01)*
  Label "File name", placeholder "Filter by File name", clear label "Clear File name filter"; same matching as the other filters. Goes beyond the design, which has only Reference and Description.
- **Files — the back-end's file statuses are Running, Finished, Suspended, Faulted and Cancelled: Running = still processing (warning colour, re-checked automatically, "Validation is in progress."); Finished = done (success colour; "All records passed validation." when no failed records); Suspended = warning, needs attention; Faulted = error; Cancelled = neutral** *(file-upload-and-file-log, 2026-12-02)*
  Answers "File status values are not enumerated." Replaces the prototype's sample statuses ("Import successful", "Validation failed", "Validating"); told to us while testing against the real back-end.
- **Files / File log — list every uploaded file, active and inactive together; an inactive file carries an "Inactive" label next to its status** *(file-upload-and-file-log, 2026-12-02)*
  Your call while testing: the back-end sets duplicate uploads aside as inactive, and an active-only list hid them.

---

## Screens

<!--
Copy in quotes is verbatim from the prototype. `{…}` marks a value the screen fills in
(a count, a name, a date); `{N} transaction(s)` means the prototype pluralises:
"1 transaction" / "2 transactions".
-->

### App shell (shared by every screen)

- **Purpose:** A frame around every screen that shows who is signed in and lets them move between the screens their role allows.
- **Layout:** A full-width top bar in the brand colour (`#629BBA`, text `#12171A`). On its left is a 24px square brand-mark placeholder (rounded, outlined in `#12171A`) and the app name. On its right is the user's name with their role label underneath, then a 32px round avatar showing their initials (`#12171A` circle, `#F5F9FB` text). Below the bar, a left side nav (surface `#F0F4F7`, about 220px, 1px right border) sits beside the main content area (padding 28px 32px 56px, sections 24px apart). Nav and content wrap on narrow widths. The current nav item has a 14% primary tint and a 3px primary bar on its left edge, and is marked `aria-current="page"`.
- **Fields:** none.
- **Validation:** none.
- **Navigation:**
  - File Importer nav has one item: "Files" (file icon) → Files screen.
  - Approver nav has three items, in this order: "Transactions" (list-with-tick icon) → Transactions; "Transaction records" (eye icon) → Transaction records; "File log" (file icon) → the File log variant of the Files screen.
  - The "Transactions" item shows a pill badge with the number of transactions still in Imported status, hidden when that number is 0. Its accessible label is "{N} awaiting a decision".
- **Copy:** App name "Transaction Management". Role labels "File Importer" / "Approver". The role label also appears as a small uppercase eyebrow at the top of the nav.

### Files (File Importer) / File log (Approver)

- **Purpose:** The File Importer uploads a transactions file, sees the outcome, reviews failed records, and tracks every file's processing steps. The Approver sees the same file list read-only, with no upload and no processing steps.
- **Layout:**
  - **Page heading block:** h1 + muted subtitle.
  - **Upload card (File Importer only):** a card holding a heading, a description, then one row with a "Choose file" ghost button (file input accepts `.csv,.txt`), the chosen file name, and a primary "Upload" button. Under the row sits a live-region slot for an inline upload-result alert.
  - **Two columns that wrap:** the File log table (flex ~480px) and a File details panel (flex ~520px, File Importer only).
  - **File log table** columns: File name | Process date | Records (right-aligned, tabular figures) | Status (colour badge). Every column is sortable (↕ when unsorted, ↑/↓ on the active column, `aria-sort` set). Default sort is Process date, descending. Rows are striped, and the selected file's row gets a 12% primary tint and a 3px primary left bar. For the File Importer, each file name is a link-style button that opens that file's details. For the Approver it is plain text. A footer holds the pager.
  - **File details panel (File Importer only):**
    - Header: an eyebrow, the file name as h2 (truncated, with a tooltip), a status badge, and a close (×) icon button.
    - A three-column key/value strip: Process date / Records / Last activity.
    - A "Processing steps" table: Activity | Decision result | Start | End. Headers are plain (not sortable), and there is no pager.
    - When the file has failed records, a "Validation results" block. Its heading has an error badge beside it, a muted explanation sits under the heading, and below that is a horizontally scrollable table. The table's columns come from the back-end's column definitions: hidden columns are omitted, and right-aligned columns are right-aligned. The invalid-reason column renders in the error colour, bold, wrapping. Empty values show as "(empty)". A primary "Upload rectified file" button (re-opens the file picker) follows the table.
    - In place of validation results: an info alert while the file is still validating, or a success alert when every record passed.
  - **When no file is selected (File Importer, files exist):** a dashed-border placeholder panel sits in the details column.
- **Fields:**
  - File chooser: visible control "Choose file" (ghost button that wraps the visually hidden file input). Next to it, the chosen file's name, or muted "No file chosen" when none.
  - Pager page-size select: label "Rows per page", options "5", "10", "20", "50", default 20.
- **Validation:**
  - "Upload" is disabled until a file is chosen, and while an upload is in flight.
  - Upload outcomes are shown in the inline alert. The back-end's MessageType is shown as hint text: "MessageType: {type}". The prototype simulates three outcomes. Their wording is listed under Copy; whether it is client-owned is an open question (see Uncertainties).
- **Navigation:**
  - Clicking a file name (File Importer) opens its File details. Close (×) → back to the placeholder.
  - "Upload rectified file" and the empty-state "Choose a file to upload" both open the file picker.
  - A new upload becomes the selected file and the log returns to page 1.
- **Copy:**
  - Page title: File Importer "Files"; Approver "File log".
  - Subtitle: File Importer "Upload transactions files, review their validation results and track each file’s processing." (curly apostrophe); Approver "Every uploaded file with its current status."
  - Upload card heading "Upload a transactions file"; description "Files use the standard transactions-file layout. The back-end checks for duplicate files and validates every record by its transaction type."
  - Buttons "Choose file", "Upload", in-flight "Uploading…" (with spinner). Dismiss icon label "Dismiss upload message".
  - Simulated upload alerts (bold title + message lines):
    - Duplicate, error alert: title "Upload failed: this file has already been imported." Message "The back-end found a file identical to {file name}. Check that you chose the right file."
    - Failed validation, warning alert: title "{file name} was uploaded, but 3 records failed validation." Message "Review the validation results below, rectify the file and upload it again."
    - Success alert: title "{file name} was imported successfully." Message "{N} transactions are ready for approval." (singular "1 transaction is ready for approval."). A toast also shows "1 file imported. {N} transaction(s) added."
  - Log section heading "File log", with a muted count "{N} file(s)".
  - Column headers "File name", "Process date", "Records", "Status".
  - Pager: summary "{from}–{to} of {count} files" (or "0 files"), "Rows per page", buttons "Previous" / "Next", label "Page {p} of {pages}".
  - Empty log: bold "No files uploaded yet.", then File Importer "Upload a transactions file to start." with primary button "Choose a file to upload", or Approver "Files appear here once a File Importer uploads them." (no button).
  - Details panel: eyebrow "File details"; close label "Close file details"; key labels "Process date", "Records", "Last activity" (shows "—" when there is no last activity).
  - Steps heading "Processing steps"; columns "Activity", "Decision result", "Start", "End". An unfinished step's End shows "—".
  - Validation block heading "Validation results"; badge "{N} record(s) failed"; explanation "Each record below failed validation. Rectify the file outside the app, then upload it again."; button "Upload rectified file".
  - Validating alert: "Validation is in progress." / "Validation results appear here once the back-end finishes."
  - All-valid alert: "All records passed validation." / "{N} transactions were imported and sent for approval." (singular "1 transaction was imported and sent for approval.")
  - Placeholder panel: "Select a file" / "Its processing steps and validation results appear here."
  - Sample file-status badges and their colour intent: "Import successful" → success, "Validation failed" → error, "Validating" → warning, any other value → neutral.

### Transactions (Approver — decide)

- **Purpose:** The Approver finds transactions from all imported files and approves or rejects one or many in a single action.
- **Layout:**
  - **Top:** heading + muted subtitle.
  - **Filter row** (`role="search"`, label "Filter transactions"): two search fields side by side, each 240–340px wide, with a magnifier icon and a clear (×) button that appears only when the field has text. A ghost "Clear all filters" button appears when either filter is set.
  - **Selection bar:** a rounded strip. Its surface is `#F0F4F7` with nothing selected, and a 12% primary tint on white once anything is selected. It holds a live status text, a "Clear selection" link (when anything is selected), a primary Approve button and a destructive Reject button. Both buttons are disabled until something is selected.
  - **Decision-results alert** (after a decision): a dismissible inline alert, success when everything worked and warning when some transactions failed. It lists each failure.
  - **Table:** horizontally scrollable inside its card, ~1360px minimum width. Columns: checkbox | Reference (bold, tabular) | Date | File (truncated with tooltip) | Account | Description (truncated with tooltip) | Type | Ccy | Amount (right-aligned) | Status (badge) | Last change.
    - Every data column is sortable; default sort is Date, descending.
    - The "Last change" cell stacks three lines: changed-by user (bold), the date (muted), and "Reason: {UserNote}" when there is one. It shows muted "Awaiting decision" when nothing has changed.
    - Row checkboxes are disabled on decided (Approved/Rejected) rows. The header checkbox selects or clears every undecided row on the current page, and is disabled when the page has none.
    - Selection survives filtering and paging.
    - Selected rows get a 12% primary tint and a 3px left primary bar.
  - **Loading:** an 8-row pulsing skeleton (`aria-busy`).
  - The footer pager matches the Files screen.
- **Fields:**
  - Label "Reference", placeholder "Filter by Reference", clear button label "Clear Reference filter".
  - Label "Description", placeholder "Filter by Description", clear button label "Clear Description filter".
  - Filtering is case-insensitive "contains" on the trimmed value. It applies as the user types and resets to page 1.
  - Row checkbox labels: "Select {Reference}". On a decided row: "{Reference} is {Status} and cannot be decided again". Header checkbox: "Select all undecided transactions on this page".
- **Validation:** Approve/Reject are disabled with no selection. Decided rows cannot be selected. A transaction another Approver decided first fails with "Transaction already processed" (listed per transaction; the others still go through).
- **Navigation:**
  - Approve → Approve confirmation dialog. Reject → Reject confirmation dialog.
  - "Clear selection" empties the selection.
  - "Clear all filters" (in the filter row or the no-match state) empties both filters. Removing a filter chip clears that one filter.
- **Copy:**
  - Title "Transactions". Subtitle "Transactions from all imported files. Select one or many, then approve or reject them in one action. A decision is final."
  - Selection bar text: "Select transactions to approve or reject them." when nothing is selected, otherwise "{N} transaction(s) selected". Link "Clear selection".
  - Buttons: "Approve" / "Approve {N}" (with tick icon); "Reject" / "Reject {N}" (with × icon).
  - Column headers "Reference", "Date", "File", "Account", "Description", "Type", "Ccy", "Amount", "Status", "Last change".
  - Last-change texts "Awaiting decision" and "Reason: {UserNote}".
  - Decision-results alert: title "{N} transaction(s) approved." or "{N} transaction(s) rejected.", with " {M} transaction(s) failed." appended when any failed. When there are failures, a line "These transactions were not changed:" then a bulleted list "**{Reference}** — {message}" (e.g. "Transaction already processed"). Dismiss label "Dismiss decision results". The same title is also shown as a toast (warning style when any failed).
  - Status badges: "Imported" → info, "Approved" → success, "Rejected" → error.
  - Amounts show two decimals with a space as the thousands separator (e.g. "1 284 500.00"). There is no currency symbol in the table; the currency code is its own column.
  - Empty: "No transactions yet." / "Transactions appear here once a file is imported successfully."
  - No match: "No transactions match the filters.", then chips "Reference: “{value}”" / "Description: “{value}”" (curly quotes) with remove labels "Remove Reference filter" / "Remove Description filter", then a ghost button "Clear all filters".
  - Loading label "Loading transactions".
  - Pager noun "transactions" (e.g. "1–20 of 25 transactions").

### Transaction records (view-only + CSV export)

- **Purpose:** Anyone with access looks up transactions and their decision details without being able to decide them. They can select records and export them to one CSV file.
- **Layout:**
  - The heading row puts the h1 beside a neutral "View only" badge, with a muted subtitle under it.
  - The filter row matches the Transactions screen (`role="search"`, label "Filter transaction records").
  - The selection bar matches too, but has a single **secondary** (`#4B585F`) "Export to CSV" button with a download icon, and no Approve or Reject.
  - **Table:** ~1530px minimum width, with no inner horizontal scroller. On this screen the whole page widens to fit every column and the page itself scrolls sideways, so every column is reachable at any vertical position.
  - Columns: checkbox | Reference | Date | File | Account | Description | Type | Ccy | Amount | Status | Rejection reason (wraps) | Changed by | Changed on. Every data column is sortable; default sort is Date, descending. Empty decision cells show "—".
  - Every row is selectable, decided or not. The header checkbox selects or clears every row on the current page.
  - Loading skeleton, empty, no-match and pager behave as on Transactions.
- **Fields:** The filters match Transactions (same labels, placeholders, clear labels; ids differ). Row checkbox label "Select {Reference} for export". Header checkbox "Select all transaction records on this page".
- **Validation:** The export button is disabled until at least one record is selected, and while an export is running. No approve or reject control exists anywhere on this screen.
- **Navigation:** Export saves a CSV file, then clears the selection and shows a toast. The screen does not navigate anywhere.
- **Copy:**
  - Title "Transaction records", badge "View only". Subtitle "Look up transactions and their decision details. No decisions can be made here."
  - Selection bar text: "Select transactions to export them to CSV." when nothing is selected, otherwise "{N} transaction(s) selected". Link "Clear selection".
  - Button "Export to CSV" / "Export {N} to CSV" / in-flight "Exporting…" (with spinner).
  - Column headers "Reference", "Date", "File", "Account", "Description", "Type", "Ccy", "Amount", "Status", "Rejection reason", "Changed by", "Changed on".
  - Export toast "{N} transaction(s) exported to {filename}."; failure toasts start "Export failed: " (e.g. "Export failed: this view cannot save files.").
  - Empty: "No transaction records yet." / "Records appear here once a file is imported successfully."
  - No match: "No transaction records match the filters." + the same chips + "Clear all filters".
  - Loading label "Loading transaction records".
  - Pager noun "records".
  - **CSV file format (as the prototype writes it):**
    - One header row, in this order: `Reference,TransactionDate,FileName,AccountNumber,Description,TransactionType,Currency,Amount,Status,UserNote,LastChangedUser,LastChangedDate`.
    - Then one row per selected record, in the list's current sort order.
    - Amount has two decimals and no thousands separator.
    - Values containing `"`, `,` or a line break are quoted, with `"` doubled.
    - UTF-8 with a byte-order mark, CRLF line endings.
    - File name `transaction-records-YYYYMMDD-HHMM.csv`.

### Approve confirmation (dialog)

- **Purpose:** Confirm a bulk approval, naming every affected transaction.
- **Layout:** A centred modal (480px wide, surface `#F0F4F7`, 1px `#4F575B` border, 8px radius, large shadow) over a 50% black backdrop. It holds a title, a muted explanation, a scrollable bordered list (one line per selected transaction: Reference bold, Description muted and truncated, amount + currency), and right-aligned actions. **Cancel holds focus when the dialog opens.** Esc closes it, except while the decision is being applied.
- **Fields:** none.
- **Validation:** Both buttons are disabled while the decision is being applied.
- **Navigation:** "Cancel" / Esc close the dialog with no change. Confirm applies the decision to each transaction one at a time, closes the dialog, clears the selection, and shows the decision-results alert and a toast on Transactions.
- **Copy:** Title "Approve {N} selected transaction?" (N = 1) / "Approve {N} selected transactions?". Explanation "Each transaction is approved individually. The decision is final and cannot be changed." List amount "{amount} {Currency}" (e.g. "12 450.00 ZAR"). Buttons "Cancel" and primary "Approve {N} transaction(s)" → in-flight "Approving…" (with spinner).

### Reject confirmation (dialog)

- **Purpose:** Confirm a bulk rejection and capture one mandatory reason that is recorded on every selected transaction.
- **Layout:** Same as the Approve dialog, plus a labelled multi-line text area (at least 88px tall, resizable vertically) between the list and the actions. Under the text area: a hint line, then an error slot (`role="alert"`). **Cancel holds focus when the dialog opens.** The confirm button is destructive red.
- **Fields:** Label "Rejection reason" with a red "*" required marker. The text area has **no placeholder**. Hint "The same reason is recorded on all {N} transactions." when more than one is selected, or "The reason is recorded with the transaction." for one.
- **Validation:** The reason is required (checked on the trimmed value). The check runs when the text area loses focus and again on confirm. Error text "Enter a rejection reason." comes with an error icon and a red field border, and the field is marked `aria-invalid`. On a failed confirm, focus moves to the text area.
- **Navigation:** "Cancel" / Esc close the dialog with no change. A valid confirm rejects each transaction with the trimmed reason, then shows the same results alert and toast as Approve.
- **Copy:** Title "Reject {N} selected transaction?" / "Reject {N} selected transactions?". Explanation "Each transaction is rejected individually. The decision is final and cannot be changed." Buttons "Cancel" and destructive "Reject {N} transaction(s)" → in-flight "Rejecting…".

### Idle sign-out warning (dialog)

- **Purpose:** Warn the user 60 seconds before idle sign-out and let them stay signed in.
- **Layout:** The same modal shell as the other dialogs, marked as an alert dialog. Actions are right-aligned, and "Stay signed in" holds focus.
- **Fields:** none.
- **Validation:** none.
- **Navigation:** "Stay signed in" closes the dialog and shows the toast "You are still signed in." "Sign out" signs the user out. The prototype only closes the dialog, so where the user lands afterwards is not designed (see Uncertainties).
- **Copy:** Title "You'll be signed out in 60 seconds". Body "You've been inactive for a while. Stay signed in to keep working." Buttons "Sign out" (ghost), "Stay signed in" (primary).

### Permission denied

- **Purpose:** Shown in place of a screen when the user's role can't use it, for example a File Importer opening the Transactions or Transaction records address directly.
- **Layout:** A single bordered panel (max 560px), left-aligned: a 36px lock icon in accent `#305264`, the heading, two lines of text, then a primary button.
- **Fields:** none.
- **Validation:** none.
- **Navigation:** "Go to Files" → Files screen.
- **Copy:** Heading "You don't have access to {screen name}", where the screen name is "Transactions", "Transaction records" or "Files". Line 1 "This screen needs the **Approver** role. You are signed in as a {role label}." Line 2 (muted) "To request access, ask your system administrator to grant you the {required role} role." Button "Go to Files".

### Shared list, feedback and component behaviour (all screens)

- **Lists:**
  - Every list has a footer pager that stays visible even on a single page. It holds a "{from}–{to} of {count} {noun}" summary, a "Rows per page" select (5/10/20/50, default 20), "Previous" / "Next", and "Page {p} of {pages}".
  - Changing filters, sort or page size returns to page 1.
  - Sorting is on one column at a time. The first click on a column sorts ascending, the next click toggles.
- **Toasts:**
  - Fixed bottom-right (24px inset), 360px wide.
  - Surface fill, 1px `#4F575B` border, 4px left stripe in the severity colour, large shadow, check icon.
  - A dismiss button labelled "Dismiss message".
  - Live region (`role="status"`).
  - Auto-dismiss after 6 seconds.
- **Inline alerts:** 8% severity tint over the surface colour, a 1px severity border with a 4px left stripe, and a severity icon. The text stays in the normal text colour.
- **Statuses:** every status is a text badge plus an intent colour, never colour alone.

---

## Palette & Typography

<!--
Values are verbatim from documentation/design-system.html (the token source), and the
prototype's own token block matches the light set exactly. "extracted" = the design
system says it was taken from the brand's website (pic.gov.za); "system-derived" = the
design system generated it.
-->

| Token | Light | Dark | Where found |
|---|---|---|---|
| Primary | `#629BBA` | `#629BBA` | design-system.html (light: extracted from brand site's primary button; dark: system-derived) — prototype primary buttons, focus rings, selection tint |
| Secondary | `#4B585F` | `#333F46` | design-system.html (system-derived) — prototype "Export to CSV" button |
| Accent | `#305264` | `#496B7E` | design-system.html (system-derived) — prototype links, active sort arrow, nav count pill, lock icon |
| Background | `#FFFFFF` | `#0A1014` | design-system.html (light extracted; dark system-derived) |
| Surface | `#F0F4F7` | `#141C20` | design-system.html (system-derived) — prototype cards, nav, inputs, table body, modals |
| Text | `#212529` | `#E9EFF3` | design-system.html (light extracted; dark system-derived) |
| Text muted | `#4F575B` | `#99A0A4` | design-system.html (system-derived) |
| Brand (identity only) | `#629BBA` | `#629BBA` | design-system.html (extracted) — described as identity-only: "header / logo strip / brand mark / empty state; never a button, link, badge, focus ring or text". Prototype header bar uses it |
| Success | `#15803D` | `#15803D` | design-system.html (system-derived house status) |
| Warning | `#B45309` | `#B45309` | design-system.html (system-derived house status) |
| Error | `#B91C1C` | `#C42A26` | design-system.html (system-derived house status) |
| Info | `#0369A1` | `#0A6CA4` | design-system.html (system-derived house status) |
| On primary / on brand | `#12171A` | `#12171A` | design-system.html — text on primary and brand fills |
| On secondary / accent / success / warning / error / info | `#F5F9FB` | `#F5F9FB` | design-system.html — text on those fills (badges are white-ish text on solid status colour) |

- **Shadows:**
  - light: sm `0 1px 2px 0 rgba(33, 37, 41, 0.05)`, md `0 4px 6px -1px rgba(33, 37, 41, 0.08)`, lg `0 10px 15px -3px rgba(33, 37, 41, 0.10)`
  - dark: sm `0 1px 2px 0 rgba(0, 0, 0, 0.10)`, md `0 4px 6px -1px rgba(0, 0, 0, 0.16)`, lg `0 10px 15px -3px rgba(0, 0, 0, 0.20)`
- **Motion:** transition-fast `100ms`, transition-base `160ms`, transition-slow `240ms`, easing-standard `cubic-bezier(0.4, 0, 0.2, 1)`. The prototype uses 160ms for hover and focus transitions.
- **Font (headings):** `'Inter', sans-serif`, weight 600. The design system calls Inter an "interim font fallback" rather than the brand's own face.
- **Font (body):** `'Inter', sans-serif`, weight 400.
- **Type scale (design system):** text-xs `0.6875rem`, text-sm `0.8125rem`, text-base `0.9375rem`, text-lg `1rem`, text-xl `1.125rem`, text-2xl `1.375rem`, text-3xl `1.625rem`, text-4xl `2rem`. Line heights: tight `1.2`, base `1.45`, loose `1.65`.
- **Sizes as the prototype applies them:**
  - Body 13px / 1.45. h1 26px / 1.2 / 600 (the permission-denied h1 is 22px). h2 18px / 600 (dialog titles 16px). h3 15px / 600.
  - Field labels 12px / 600; hints and errors 11px; eyebrows 11px / 600, uppercase, letter-spacing .04em.
  - Table headers 11px / 600, uppercase, muted. Badges 11px / 600, pill-shaped.
- **Radii as the prototype applies them:** buttons and inputs 4px, page-size select 3px, tables and alerts 6px, cards, panels and dialogs 8px, badges and chips fully rounded.
- **Interaction tints as the prototype applies them:**
  - Focus: a 2px primary outline with a 2px offset. Text inputs instead get a primary border and a `0 0 0 3px rgba(98,155,186,.25)` glow.
  - Hover wash `rgba(0,0,0,.04)`.
  - Input and ghost-button border `rgba(0,0,0,.20)`.
  - Disabled controls 50% opacity.
- **Contrast notes (design system):** All text/background pairs pass AA in both modes. The design system records that primary as a fill is 2.75:1 against surface (below 3:1) and was left unchanged because it is an extracted brand colour.
- **Theme:** The design system defines both light and dark token sets; dark is derived from the light brand hues. The prototype is **light only** (`color-scheme: light`).

---

## Data Shapes

<!-- Field names are the back-end's (from requirements §7 and the API definitions); the prototype's sample data uses the same names. -->

- **File (file log entry):** Id (int), CurrentFileName, ProcessDate (date-time), RecordCount (string in the API), CurrentStatus (string; values not enumerated — prototype samples "Validating", "Validation failed", "Import successful"), LastExecutedActivityName, IsActive (the list call requires `IsActive`, example `'Yes'`).
- **File upload request / response:** request is the file as binary, with FileName, FileSettingId and FileSettingName as query values. There is one configured file setting and the user never chooses it. Response: MessageType (string), Messages (list of string), Id.
- **File processing step:** FileName, ActivityName, DecisionResult, StartDate, EndDate (may be empty while running). Prototype sample activities: "Receive file", "Duplicate file check", "Validate records", "Import transactions".
- **Validation result (one failed record):** Reference, TransactionDate, AccountNumber, Description, Amount, TransactionType, Currency (all strings, as uploaded), IsValid (always false), InvalidReason. The API returns these as **one JSON array string** (`ValidationErrors.JsonArray`).
- **Validation column definition:** the API names the fields Name, HeaderText, Visible, CellAlignment, CellDisplay and Classes. The prototype's sample uses Name, Label, Visible and Alignment. The sample columns are: Reference "Reference", TransactionDate "Transaction date", AccountNumber "Account number", Description "Description", Amount "Amount" (right), TransactionType "Type", Currency "Currency", IsValid "Is valid" (hidden), InvalidReason "Invalid reason".
- **Transaction:**
  - Fields: Id, FileLogId, FileName, Reference, TransactionDate (date-time), AccountNumber (shown unmasked), Description, Amount (number, unsigned), TransactionType ("C"/"D" in the file, "Debit" in an API example), Currency (three-letter code), Status ("Imported" / "Approved" / "Rejected"), UserNote (the rejection reason), LastChangedUser, LastChangedDate.
  - Approve and reject each act on one TransactionId per call and require the acting user's name (`LastChangedUser` header). Reject also sends a UserNote body.
- **Signed-in user (from the auth API):** Id, Email, FirstName, LastName, RolesString, Roles[] (Id, Name). The prototype header shows a full name, a role label and initials.
- **Upload file layout (sample CSV):** columns `Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency`, dates like `2026/04/15 08:12`, TransactionType `C`/`D`.

---

## Assets

- No image, logo or icon files ship with the design. The header's brand mark is an empty outlined square placeholder.
- Icons in the prototype are small inline line drawings (16px, 1.5–1.8 stroke) for: file, list-with-tick, eye, upload arrow, download arrow, magnifier, ×, tick, info/alert circle, lock, and empty-state outlines (48px).
- The Inter font is embedded in both HTML files (as font data). The prototype also references Google-hosted Inter files.
- `documentation/transactions_2026-04-15.csv`: a 20-row sample transactions file in the upload layout.

---

## Translate, Don't Copy

- **Prototype harness is not part of the product.** The prototype's top "Prototype controls" strip (role switcher, "Next upload outcome", "Use sample file", "Empty data", "Show idle warning", "Reset data") exists only to drive the demo.
- **Canned data → real data.** The named people, sample files, transactions, processing steps, validation rows, and the simulated upload outcomes and delays are all placeholder data and timing.
- **Simulated outcomes → real outcomes.** The prototype decides on the client which upload succeeds, fails or is a duplicate, and which transaction was "already processed". In the real product those outcomes come from the back-end.
- **Inline icons and remote font links → local assets.** Icons and fonts are recreated locally; nothing is hotlinked.
- **Inline styles and hard-coded hex → design tokens and standard components.** The prototype's inline colours, sizes and utility classes express visual intent. They are not markup to carry over.
- **Grid-of-divs tables → real tables.** The prototype builds tables from divs with ARIA table roles. The design system's standards ask for real header cells and announced sort state.
- **Inert handlers → real actions.** "Sign out" in the idle dialog, the CSV download path, and the permission-denied "Go to Files" are placeholders for real behaviour.

---

## Uncertainties

- **No sign-in screen is designed.** The auth API has a username/password login, logout and a "who am I" call, and the requirements mention a locked-account message after 5 failed attempts and step-up re-authentication before approve/reject. The prototype has no sign-in, locked-account, re-authentication or sign-out-landing surface, and no sign-out control in the header (only inside the idle dialog). What should these look like and say?
- **How is the user's role known?** The design uses two roles, "File Importer" and "Approver". The auth API returns `Roles[]` / `RolesString`, but its only example role is "Viewer". Which role names does the back-end actually return?
- **Which display name goes in the header and in the "acting user" header?** The prototype shows a full name and initials. The auth API exposes FirstName/LastName and Email, and the login example uses `Username`.
- **Upload alert wording: client text or back-end text?** The requirements say a failed upload shows the back-end's own messages. The prototype's alert titles look written by the client, e.g. "Upload failed: this file has already been imported." and "{file name} was uploaded, but 3 records failed validation.". Should the bold title be fixed client copy with the back-end's Messages listed under it, or should only the back-end's Messages appear? Also, is the "MessageType: {type}" hint line meant to stay visible to users?
- **File status values are not enumerated.** The prototype's "Import successful", "Validation failed" and "Validating", and their colours, are samples. Which statuses does the back-end really return, and which colour should each get? (The prototype shows anything unknown as a neutral badge.)
- **When does the File Importer see validation results?** After an upload the prototype shows them immediately, and while validating it shows "Validation is in progress." It's unclear whether the real back-end validates synchronously, or whether the file log needs refreshing to pick up a new status.
- **Which file setting does upload use?** The upload needs FileSettingId and FileSettingName, and the design never asks the user. Which ID and name should be used?
- **Processing steps and validation-results tables have no sorting or pager.** The design-system standard says every table is sortable and paginated, but these two in-panel tables have neither. Should they stay as shown?
- **The rejection-reason field has no placeholder**, but the design-system standard says every field has one. Should it get one, and with what text?
- **The prototype auto-dismisses warning toasts after 6s**, for example the "… transactions failed." toast. The design-system standard says warnings persist until acknowledged. Which should win?
- **Loading beyond 3 seconds.** The requirements call for a skeleton plus a still-loading message after 3s. The prototype shows only the skeleton, so the message's wording isn't designed.
- **Dark mode.** The design system defines a dark token set, but the prototype is light only. Is dark mode in scope?
- **Brand typeface.** Inter is labelled an "interim font fallback" and no brand face is named. Should Inter stay, or is there a licensed brand font?
- **No logo.** The header shows an empty square placeholder. Is there a logo to use, or should the mark be dropped?
- **Date and type display formats.** The requirements put the display format for dates and transaction type out of scope. The prototype shows dates as "YYYY-MM-DD HH:mm" and the type as the raw "C"/"D". The sample file uses "2026/04/15 08:12", and one API example uses "Debit". Should values be shown exactly as the back-end returns them?
- **Approver's file log.** Approver file names are plain text and there is no details panel. Confirm that the Approver must never see processing steps or validation results.
- **Transaction-records access.** Only the Approver has this screen in the nav, and the File Importer gets "permission denied". The requirements' wording sometimes says "a user". Confirm it is Approver-only.
