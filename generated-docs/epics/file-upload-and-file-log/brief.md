# Epic: File upload and file log

*Inherits roles, auth, data source, compliance, and styling from project.md.*

| Field | Value |
|---|---|
| Epic slug | `file-upload-and-file-log` |
| Depends on | `sign-in-and-app-shell` (Sign-in and app frame) — session cookie, signed-in user and role, app frame, role-specific navigation (File Importer "Files"; Approver "File log"), permission-denied screen |
| Screens touched | Files (File Importer) / File log (Approver); Shared list, feedback and component behaviour (pager, sort, status badges, toasts, inline alerts) — see `generated-docs/design/digest.md` |
| Requirement source | `generated-docs/epic-plan-proposal.md` inventory R16–R31 (renumbered R1–R16 below) |

---

## Goal

File Importers upload transaction files, see what went wrong with any rejected records, upload a corrected file, and track every file's processing; Approvers see the same file list read-only.

The File Importer works on a single **Files** screen: an upload card, a sortable and paged file log, and a File details panel showing the selected file's processing steps and — when records failed — its validation results with an "Upload rectified file" action. The Approver opens the same list as **File log**: file name, process date, record count and status only, with no upload, no details panel, no processing steps and no validation results (requirements §6.5 Access control).

This epic also delivers the **shared list and feedback behaviour** every later list reuses: the footer pager (5/10/20/50, default 20), single-column sort, text-plus-colour status badges, transient toasts and inline alerts.

---

## Data Model

Field names are the back-end's (`documentation/APIDefinition.txt`, TransactionManagement API — authoritative), cross-checked against the digest's Data Shapes. All calls go through the same-origin proxy and `web/src/lib/api/client.ts` with the browser-managed `session` cookie (project.md §Data Source, NFR-base-6).

### Entities

| Entity | Fields used by this epic | Source |
|---|---|---|
| **File** (file log entry, `FileLog`) | `Id` (int), `CurrentFileName`, `ProcessDate` (string), `RecordCount` (**string**), `CurrentStatus` (string, values not enumerated), `LastExecutedActivityName`, `IsActive` (boolean in schema). Also returned, not displayed: `SettingId`, `SettingName`, `ProcessInstanceId`, `CurrentFolder`, `FileHash`, `Direction`, `ProcessDefinitionId`, `ProcessName`, `BulkErrorFile`, `HasBulkErrorFile` | `GET /v1/file-logs` → `FileLogList.FileLog[]` |
| **File processing step** (`FileProcessLog`) | `FileName`, `ActivityName`, `DecisionResult`, `StartDate`, `EndDate` (may be empty while a step runs), `LastExecutedActivityName` | `GET /v1/file-process-logs/{LogId}` → `FileProcessLogList.FileLog[]` |
| **Upload outcome** (`DefaultResponse`) | `Id` (int — the new file log entry), `MessageType` (string), `Messages` (string[]) | `POST /v1/files/upload` (200 and 500 both return this shape) |
| **Validation result** (one failed record) | `Reference`, `TransactionDate`, `AccountNumber`, `Description`, `Amount`, `TransactionType`, `Currency` (all strings, as uploaded), `IsValid` (always false), `InvalidReason`. Delivered as **one JSON array string** that must be parsed client-side | `GET /v1/files/validation-errors?FileLogId=` → `ValidationErrors.ValidationErrors.JsonArray` |
| **Validation column definition** (`ColumnDefinition`) | `Name`, `HeaderText`, `Visible`, `CellAlignment`, `CellDisplay`, `Classes` | `GET /v1/files/validation-errors/columns?FileLogId=` → `ColumnList.ColumnList[]` |
| **File setting** (configuration, never shown) | `FileSettingId` (int), `FileSettingName` (string) — the single configured setting sent with every upload | Upload query values; `GET /v1/file-settings` lists settings (`FileSettingRead`: `Id`, `Name`, `IsActive`, …) |

### Endpoints

| Call | Use | Notes |
|---|---|---|
| `GET /v1/file-logs?IsActive=Yes` and `?IsActive=No` | File log list (both roles) | `IsActive` query value is required; the log calls with both values and lists active and inactive files together (Notes #15) |
| `GET /v1/file-process-logs/{LogId}` | Processing steps (File Importer only) | `LogId` = File `Id` |
| `POST /v1/files/upload?FileSettingId=&FileSettingName=&FileName=` | Upload (File Importer only) | Request body is the raw file as `application/octet-stream` (not multipart form data) |
| `GET /v1/files/validation-errors?FileLogId=` | Failed records (File Importer only) | Returns only invalid records |
| `GET /v1/files/validation-errors/columns?FileLogId=` | Field names, labels, visibility and alignment for the validation table | Hidden columns omitted; right-aligned columns right-aligned |

### Upload file layout (reference only — the back-end parses it)

Sample `documentation/transactions_2026-04-15.csv`: columns `Reference,TransactionDate,AccountNumber,Description,Amount,TransactionType,Currency`; dates like `2026/04/15 08:12`; TransactionType `C`/`D`. The file chooser accepts `.csv,.txt` (design).

---

## Functional Requirements

Each requirement is the inventory entry verbatim; the inventory ID is shown for traceability.

- **R1 — Upload a transactions file and see the outcome** *(inventory R16)*: The File Importer can choose a local transactions file and upload it; the system sends it to the back-end and shows the returned outcome. (requirements F-01, UI-01, story C-054)
- **R2 — A failed upload shows the back-end's own message, including for a duplicate file** *(inventory R17)*: If an upload fails — for example because the file is a duplicate — the system shows the feedback message the back-end returned. (requirements F-02, UI-02, BR-05, §6.4.5 upload error)
- **R3 — Upload uses the one configured file setting without asking** *(inventory R18)*: The system uploads every file with the single configured file setting and offers no file-setting choice. (requirements F-03)
- **R4 — Validation results on the same screen as the upload** *(inventory R19)*: The File Importer can review an uploaded file's validation results without leaving the upload screen; every failed record is shown. (requirements F-04, UI-03, G-03)
- **R5 — Each failed record shows its values and its reason, labelled as the back-end defines** *(inventory R20)*: Each failed record shows its invalid reason and its values, with the fields and labels returned in the back-end's display definitions. (requirements F-05, UI-04, BR-06, §6.4.5 partial)
- **R6 — Upload a corrected file again** *(inventory R21)*: The File Importer can upload a rectified file; it is handled as a new upload and its new outcome and validation results are shown. (requirements F-06, story C-058)
- **R7 — File log lists every uploaded file with its status** *(inventory R22)*: The file log lists every uploaded file with its name, process date, record count and current status. (requirements F-07, UI-05)
- **R8 — Open a file's processing steps** *(inventory R23)*: Selecting a file in the file log shows its processing steps, each with activity, decision result, start time and end time. (requirements F-08, UI-06)
- **R9 — File status shown exactly as the back-end returns it** *(inventory R24)*: The back-end sets each File's status and the frontend shows it as returned; the values are not enumerated. (requirements §2.3 File lifecycle; 'In plain terms')
- **R10 — Empty file log invites the first upload** *(inventory R25)*: When no file has been uploaded, the file log says so and offers the upload action. (requirements §6.4.5 UI-05 empty; flow 'Review the file log' exception path)
- **R11 — Approvers see the file log read-only, without processing steps** *(inventory R26)*: The Approver can open the file log to see the file list and status only; processing steps and validation results stay hidden and no upload is offered. (requirements §6.5 Access control; design digest — File log variant)
- **R12 — Duplicate References are left to the back-end** *(inventory R27)*: The system leaves duplicate-Reference detection to the back-end and adds no client-side duplicate check. (requirements BR-07)
- **R13 — Every list pages, 5/10/20/50 rows, default 20** *(inventory R28)*: Every list paginates with page-size choices of 5, 10, 20 and 50 and a default of 20; page controls stay visible even when one page holds every entry. (requirements UI-17; design digest — Shared list behaviour)
- **R14 — Every list sorts on any column, one at a time** *(inventory R29)*: Every list sorts on any displayed field, one field at a time, ascending then descending; the active sort is indicated and persists for the session. (requirements UI-18)
- **R15 — Statuses show text as well as colour** *(inventory R30)*: Status values show a text label together with an intent colour; no status is conveyed by colour alone. (requirements UI-19)
- **R16 — Short-lived confirmation messages** *(inventory R31)*: The system confirms a completed action with a transient message that clears after 4 to 8 seconds. (requirements UI-14; design digest — Toasts)

---

## Business Rules

- **BR1:** The back-end checks every uploaded file for duplicates at file level; a duplicate upload fails and its feedback is shown (requirements BR-05).
- **BR2:** The back-end validates each record by its transaction type and records the outcome as `IsValid` and `InvalidReason`; the frontend shows each invalid record's `InvalidReason` (requirements BR-06).
- **BR3:** Duplicate References inside a file are the back-end's concern; the frontend adds no duplicate check (requirements BR-07).
- **BR4:** A rectified file is a new upload — it gets its own file log entry, outcome and validation results; nothing is edited in the app (requirements F-06; the file is rectified outside the app).
- **BR5:** Every upload uses the single configured file setting; the user never sees or chooses it (requirements F-03).
- **BR6:** Only the File Importer may upload, open processing steps or see validation results; the Approver reads the file list and status only (requirements §6.5).
- **BR7:** File status is displayed as the back-end returns it; the frontend never derives or renames it (requirements §2.3).
- **BR8:** "Upload" is unavailable until a file is chosen and while an upload is in flight (design).
- **BR9:** Changing sort or page size returns the list to page 1; a new upload becomes the selected file and the log returns to page 1 (design — Shared list behaviour, Files navigation).
- **BR10:** The file log's default sort is Process date, descending (design).

---

## Key Workflows

### W1 — Upload a file and review its validation results (File Importer)

1. The File Importer opens **Files**, chooses a local `.csv`/`.txt` file with "Choose file"; its name replaces "No file chosen".
2. They select "Upload"; the button shows "Uploading…" and is disabled while the upload runs.
3. The app sends the file with the configured file setting; the outcome appears in the inline upload alert (live region) and, on success, a transient toast.
4. If the upload failed (for example a duplicate file), the alert shows the back-end's message; the File Importer corrects the cause and uploads again.
5. Otherwise the new file becomes the selected file, the log returns to page 1, and the File details panel opens for it.
6. The panel shows the processing steps and — if records failed — the "Validation results" block listing every failed record with its reason, labelled by the back-end's column definitions. While still validating, an info alert shows; when every record passed, a success alert shows.
7. The File Importer rectifies the file outside the app and selects "Upload rectified file"; the picker opens and the new upload follows steps 2–6 as a new file.

### W2 — Review the file log (File Importer)

1. The File Importer opens **Files**; the file log lists every file (name, process date, records, status badge), sorted by Process date descending, 20 per page.
2. They sort by any column or change page / page size.
3. They select a file name; the File details panel shows its process date, records, last activity, processing steps and — for a failed file — its validation results.
4. Close (×) returns the panel to the "Select a file" placeholder.
5. With no files yet, the log shows "No files uploaded yet." and "Choose a file to upload", which opens the picker.

### W3 — View the file log read-only (Approver)

1. The Approver selects **File log** in the navigation.
2. The list shows every file with name, process date, records and status; file names are plain text.
3. They can sort and page; no upload card, details panel, processing steps or validation results appear.
4. With no files yet, the log shows "No files uploaded yet." / "Files appear here once a File Importer uploads them." with no action.

---

## Feature NFRs

- **NFR-F1:** The upload-result alert is announced to assistive technology (live region); toasts use a status live region and carry a "Dismiss message" control (design — Files, Toasts).
- **NFR-F2:** Sortable column headers are real table header cells exposing the active sort direction (`aria-sort`), with ↕ / ↑ / ↓ indicators (design; design-system table standard).
- **NFR-F3:** The validation-results table scrolls horizontally inside the panel so every back-end-defined column stays reachable regardless of how many columns the back-end returns (design).
- **NFR-F4:** Every async call on this screen (file log, processing steps, validation results, column definitions, upload) shows a user-visible error state with a retry affordance (NFR-base-5); back-end errors are reported, never swallowed (CLAUDE.md rule 3).
- **NFR-F5:** The pager, sort, status-badge, toast and inline-alert pieces are built as shared components, so the Transactions and Transaction records epics reuse them rather than re-implement them. `[INFERRED]` — follows from R13–R16 applying to "every list", first delivered in this epic.

---

## Out of Scope

- Editing or fixing records inside the app — files are rectified outside the app (requirements F-06, flow step 5).
- Choosing or managing file settings, file sources, file types, file locations, bulk file settings or process definitions — the API exposes these but no requirement uses them.
- Cancelling/deleting a file (`DELETE /v1/files`), retrying validation (`POST /v1/files/retry-validation`), and downloading a file, its data or its bulk-error file (`/v1/files/download`, `/v1/file-logs/data`, `/v1/files/bulk-errors/download`) — present in the API, not requested by any requirement.
- Client-side checks for duplicate files or duplicate References (R12, BR1, BR3).
- Transactions, decisions and transaction records — later epics (`transaction-approval`, `transaction-records-export`).
- Sign-in, the app frame, navigation and the permission-denied screen — delivered by `sign-in-and-app-shell`.

---

## Notes & Caveats

### Open questions (from the design digest's Uncertainties)

1. **Upload message wording — client text or back-end text?** R2 says a failed upload shows the back-end's own message, but the prototype's bold alert titles read as client copy ("Upload failed: this file has already been imported.", "{file name} was uploaded, but 3 records failed validation.", "{file name} was imported successfully."), and its success toast "1 file imported. {N} transaction(s) added." is simulated. Decide whether the title is fixed client copy with the back-end's `Messages` listed under it, or only the back-end's `Messages` appear; and whether the "MessageType: {type}" hint line stays visible to users. Related: the API returns `DefaultResponse` on both 200 and 500, so which `MessageType` values mean success, duplicate or validation failure is not documented — confirm how the app tells the outcomes apart.
2. **File status values — settled 2026-12-02 against the real back-end.** The statuses are `Running`, `Finished`, `Suspended`, `Faulted`, `Cancelled` (the prototype's "Import successful" / "Validation failed" / "Validating" were samples). Running = still processing (warning, re-checked automatically, "Validation is in progress."); Finished = success ("All records passed validation." when no failed records); Suspended = warning; Faulted = error; Cancelled = neutral; anything else neutral (R9, R15).
3. **When are validation results available?** The prototype shows results immediately after upload and an info alert "Validation is in progress." while validating. Confirm whether the back-end validates synchronously within the upload call, or whether the file log / details panel must be refreshed (or polled) to pick up the new status and results.
4. **Which file setting does upload use?** `FileSettingId` and `FileSettingName` are required on every upload and the user never chooses them (R3). Supply the ID and name — or confirm the app should look up the single active setting from `GET /v1/file-settings`.
5. **In-panel tables have no sorting or pager.** The Processing steps and Validation results tables are designed without sort or paging, while R13/R14 say "every list" pages and sorts and the design-system standard agrees. Decide whether these two in-panel tables stay as designed or get the shared pager and sort.
6. **Toast persistence.** The prototype auto-dismisses every toast after 6 seconds (within R16's 4–8 s), but the design-system standard says warning toasts persist until acknowledged. Decide which wins for warning/error toasts on this screen.
7. **Approver visibility.** Confirm the Approver must never see processing steps or validation results (R11) — the design shows Approver file names as plain text with no details panel. Hiding is in the UI; whether the back-end also refuses those calls for an Approver is not stated.
8. **Date display format.** Display formats for dates are out of scope in the requirements; the prototype shows "YYYY-MM-DD HH:mm" for Process date, Start and End, while the API returns plain strings. Confirm whether dates are shown exactly as the back-end returns them.

**Settled at the stories approval (2026-12-01)** — recorded in the design digest's Your Decisions: #1 short client heading plus the back-end's Messages, "MessageType" line hidden; #3 re-check a validating file automatically every few seconds; #4 look up the single active file setting from `GET /v1/file-settings`; #5 both in-panel tables get the shared sort and pager; #8 dates shown as "YYYY-MM-DD HH:mm", falling back to the back-end's text (project-wide).

### Data-structure mismatches

9. **Validation column definitions:** the API names the fields `Name`, `HeaderText`, `Visible`, `CellAlignment`, `CellDisplay`, `Classes`; the prototype's sample uses `Name`, `Label`, `Visible`, `Alignment`. Build against the API names. The API's response examples for both validation endpoints are unrelated placeholder data ("User Name"/"Age" columns; a "Bison" row), so the real column set is only known from the prototype sample (Reference, Transaction date, Account number, Description, Amount right-aligned, Type, Currency, Is valid hidden, Invalid reason) — verify against the running back-end.
10. **Validation results arrive as a JSON string** (`ValidationErrors.JsonArray`) that must be parsed, not as a structured array; empty values display as "(empty)" and the invalid-reason column renders bold in the error colour (design).
11. **Type quirks:** `RecordCount` is a string in the API (displayed right-aligned with tabular figures); `GET /v1/file-logs` requires `IsActive` as a string query value (`'Yes'`) while the `FileLog.IsActive` field is boolean.
12. **Upload body format:** the upload sends the raw file as `application/octet-stream` with `FileName` as a query value — not a multipart form. `uploadFile` in the endpoint functions already does this.
13. **Undocumented shapes the build assumes:** upload `MessageType` values are taken as `Success` / `Warning` / `Error` (prototype samples; the API doesn't enumerate them) — the app tells success from failure by the HTTP status, not by `MessageType`. Each parsed `JsonArray` element is a record of string values keyed by column `Name`, plus a boolean `IsValid`; the app declares this type under `web/src/types/` (the generated types only know `JsonArray` as a string), and the mocks match it.
15. **Real back-end shapes (confirmed 2026-12-02 from live responses):** `FileLog.ProcessDate` is UTC with no zone marker ("2026-12-02 06:13:07") — convert to local time; `FileProcessLog.StartDate` / `EndDate` are local wall-clock with milliseconds ("2026-12-02 08:13:06.817"); process-log entries arrive newest first; `ActivityName` can contain line breaks ("Is Data\nValid?"). `GET /v1/file-logs` needs `IsActive`; the log loads both `Yes` and `No` and lists them together, marking inactive files. The back-end stores each upload under its own `CurrentFileName` (e.g. "20261202_Transactions_5.csv") whatever `FileName` is sent, and detects duplicates during processing (the `ValidateFileDuplicate` step), not in the upload reply.
14. **Copy the design leaves open:** the file count is pluralised properly ("1 file", "6 files"), and load failures use the design system's house wording ("Couldn't load …") with a Try again button. Each status badge carries its intent (success / error / warning / neutral) so tests can check the colour without reading styles; Records sorts as a number even though the API sends it as text.

### Translate, don't copy — do NOT carry forward to production

13. **Prototype harness:** the "Prototype controls" strip ("Next upload outcome", "Use sample file", "Empty data", "Reset data", role switcher) is demo-only.
14. **Canned data and simulated outcomes:** sample files, processing steps ("Receive file", "Duplicate file check", "Validate records", "Import transactions"), validation rows, the client-decided duplicate / failed / success outcomes and the simulated delays are placeholders — every outcome, status, step and failed record comes from the back-end.
15. **Inline icons and remote fonts:** the file, upload-arrow, ×, tick, info/alert and empty-state icons are recreated as local icon components; Inter is served locally, never from the Google-hosted links.
16. **Inline styles and hard-coded hex:** status-badge colours, selected-row tint (12% primary + 3px left bar), striping, alert tints and toast styling map to design tokens and Shadcn components (project.md §Styling).
17. **Grid-of-divs tables:** the file log, processing-steps and validation tables are rebuilt as real tables with header cells and announced sort state.
