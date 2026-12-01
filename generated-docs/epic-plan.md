# Epic Plan — Transaction Management

Every epic in this project, what it delivers, and what it builds on. Live status
(not started / in flight / done) is shown by `/status` and the dashboard.

> Plan only — edited during planning on `main`, never on an epic branch.

## Epics

| # | Epic | Delivers | Builds on |
|---|---|---|---|
| 1 | Sign-in and app frame (`sign-in-and-app-shell`) | Staff sign in, see who they're signed in as, move between the screens their role allows, get a clear message on screens they can't use, and are signed out safely when idle or done. | — |
| 2 | File upload and file log (`file-upload-and-file-log`) | File Importers upload transaction files, see what went wrong with any rejected records, upload a corrected file, and track every file's processing; Approvers see the same file list read-only. | Sign-in and app frame (`sign-in-and-app-shell`) |
| 3 | Transaction approval (`transaction-approval`) | Approvers find transactions from all files by Reference or Description, and approve or reject one or many in a single confirmed action, seeing exactly which ones failed and why. | Sign-in and app frame (`sign-in-and-app-shell`), File upload and file log (`file-upload-and-file-log`) |
| 4 | Transaction records and CSV export (`transaction-records-export`) | Approvers look up transaction records and their decision details without being able to change them, and export a selection to a CSV file. | Transaction approval (`transaction-approval`) |

## Coverage

Everything in the spec is assigned to an epic:

| What you asked for | Epic |
|---|---|
| Sign in with username and password (R1) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Failed sign-in shows a message that doesn't reveal which field was wrong (R2) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Every request carries the signed-in session through the app (R3) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Signed-out visitors are sent to sign-in (R4) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Sign out (R5) | Sign-in and app frame (`sign-in-and-app-shell`) |
| App header shows who is signed in (R6) | Sign-in and app frame (`sign-in-and-app-shell`) |
| The user's role comes from their signed-in account (R7) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Role-specific navigation (R8) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Permission-denied message on a screen the role can't use (R9) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Sign out after 15 minutes of inactivity (R10) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Warning one minute before idle sign-out (R11) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Sign out after 8 hours regardless of activity (R12) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Tell people their account is locked after 5 failed sign-ins (R13) | Dropped by your decision |
| No second-factor prompt (R14) | Sign-in and app frame (`sign-in-and-app-shell`) |
| The app loads quickly (R15) | Sign-in and app frame (`sign-in-and-app-shell`) |
| Upload a transactions file and see the outcome (R16) | File upload and file log (`file-upload-and-file-log`) |
| A failed upload shows the back-end's own message, including for a duplicate file (R17) | File upload and file log (`file-upload-and-file-log`) |
| Upload uses the one configured file setting without asking (R18) | File upload and file log (`file-upload-and-file-log`) |
| Validation results on the same screen as the upload (R19) | File upload and file log (`file-upload-and-file-log`) |
| Each failed record shows its values and its reason, labelled as the back-end defines (R20) | File upload and file log (`file-upload-and-file-log`) |
| Upload a corrected file again (R21) | File upload and file log (`file-upload-and-file-log`) |
| File log lists every uploaded file with its status (R22) | File upload and file log (`file-upload-and-file-log`) |
| Open a file's processing steps (R23) | File upload and file log (`file-upload-and-file-log`) |
| File status shown exactly as the back-end returns it (R24) | File upload and file log (`file-upload-and-file-log`) |
| Empty file log invites the first upload (R25) | File upload and file log (`file-upload-and-file-log`) |
| Approvers see the file log read-only, without processing steps (R26) | File upload and file log (`file-upload-and-file-log`) |
| Duplicate References are left to the back-end (R27) | File upload and file log (`file-upload-and-file-log`) |
| Every list pages, 5/10/20/50 rows, default 20 (R28) | File upload and file log (`file-upload-and-file-log`) |
| Every list sorts on any column, one at a time (R29) | File upload and file log (`file-upload-and-file-log`) |
| Statuses show text as well as colour (R30) | File upload and file log (`file-upload-and-file-log`) |
| Short-lived confirmation messages (R31) | File upload and file log (`file-upload-and-file-log`) |
| Approvers see transactions from all files with their status (R32) | Transaction approval (`transaction-approval`) |
| Filter transactions on Reference (R33) | Transaction approval (`transaction-approval`) |
| Filter transactions on Description (R34) | Transaction approval (`transaction-approval`) |
| No-match message shows the active filters and a clear-all (R35) | Transaction approval (`transaction-approval`) |
| Empty transaction list explains where transactions come from (R36) | Transaction approval (`transaction-approval`) |
| Loading placeholders, with a still-loading message after 3 seconds (R37) | Transaction approval (`transaction-approval`) |
| Select one or many transactions (R38) | Transaction approval (`transaction-approval`) |
| Approve the whole selection in one action (R39) | Transaction approval (`transaction-approval`) |
| Reject the whole selection in one action with a reason (R40) | Transaction approval (`transaction-approval`) |
| One reason applies to every transaction in a bulk rejection (R41) | Transaction approval (`transaction-approval`) |
| A rejection needs a reason (R42) | Transaction approval (`transaction-approval`) |
| Confirm before deciding, naming every affected transaction (R43) | Transaction approval (`transaction-approval`) |
| Each failed transaction is reported on its own; the rest still go through (R44) | Transaction approval (`transaction-approval`) |
| A decision is final (R45) | Transaction approval (`transaction-approval`) |
| Decisions apply to selected transactions, never a whole file (R46) | Transaction approval (`transaction-approval`) |
| No approval-authority restrictions (R47) | Transaction approval (`transaction-approval`) |
| Each transaction shows its latest decision details (R48) | Transaction approval (`transaction-approval`) |
| Decisions record who made them (R49) | Transaction approval (`transaction-approval`) |
| Ask Approvers to confirm their identity again before deciding (R50) | Dropped by your decision |
| Navigation shows how many transactions await a decision (R51) | Transaction approval (`transaction-approval`) |
| Account numbers shown in full (R52) | Transaction approval (`transaction-approval`) |
| A page of up to 50 transactions appears quickly (R53) | Transaction approval (`transaction-approval`) |
| View-only transaction records list with the same filters (R54) | Transaction records and CSV export (`transaction-records-export`) |
| Records list empty and no-match messages (R55) | Transaction records and CSV export (`transaction-records-export`) |
| Scroll sideways to every column from anywhere in the list (R56) | Transaction records and CSV export (`transaction-records-export`) |
| Export selected records to one CSV file (R57) | Transaction records and CSV export (`transaction-records-export`) |
| Export only once something is selected, and the list stays view-only (R58) | Transaction records and CSV export (`transaction-records-export`) |
| Failed sign-in suggests contacting your system administrator if it keeps happening (R59) | Sign-in and app frame (`sign-in-and-app-shell`) |

_59 requirements: 57 assigned, 2 dropped by your decision._

**Dropped by your decision (2026-12-01):**
- **Locked-account message after 5 failed sign-ins (R13):** the sign-in service doesn't report locked accounts; replaced by R59 (the service's message plus a "contact your system administrator" hint). Add it once the service reports locks.
- **Re-confirm identity before approving or rejecting (R50):** the sign-in service has no re-confirmation check; the approve and reject confirmation dialogs remain the safeguard. Revisit if the service adds one.

**Not applicable:** the assumed POPIA items (Profile page with personal-data deletion, privacy-policy link, purpose-and-consent statement) were marked as not applying to this internal tool, as recorded in `project.md`.
