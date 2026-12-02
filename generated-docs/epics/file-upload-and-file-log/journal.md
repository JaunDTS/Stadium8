# Journal — File upload and file log

## Epic setup (mock data)

- **Tier 2 — brief updated (Data-structure mismatches #13):** the API doesn't enumerate upload `MessageType` values or type the parsed `ValidationErrors.JsonArray` elements. Assumed `Success` / `Warning` / `Error` and a string-valued record keyed by column `Name` plus boolean `IsValid`; the app declares its own type under `web/src/types/` rather than importing from mocks. Covered by the existing check-these-first items on duplicate uploads and validation-results shape.

## Test generation

- **Tier 2 — brief updated (Data-structure mismatches #14):** Story 1's tests settle copy the design leaves open: "1 file" / "N files", "Couldn't load …" error wording with Try again, a per-badge intent marker, and numeric sorting for Records.

## Story 1: File log with sorting, paging and status badges

- The Files and File log placeholders are replaced by the real file log. Both roles see every file's name, process date, record count and coloured status label, newest first, with a file count, an empty message and an error message with Try again.
- Built the shared list pieces that later screens reuse: sortable column headings, the footer pager with Rows per page 5/10/20/50, status badges, and a date formatter that shows 'YYYY-MM-DD HH:mm' or the back-end's text if it can't be read.
- Added one shared way for screens to load data. If the back-end says the session has ended (401), the user goes straight to sign-in with a 'session ended' notice instead of seeing an error.

## Story 2: Upload a transactions file and see the outcome

- Uploading looks up the back-end's single active file setting at the moment you press Upload. If there's no active setting, or more than one, or it's missing its ID or name, the upload alert says so and asks you to contact your system administrator; the app never guesses.
- The inline alert now has success, warning and info styles next to the existing error style, each with a tinted fill token in globals.css, so later screens can reuse them.
- A 401 from the settings lookup or the upload sends the user to sign-in with the 'session ended' notice, closing the upload part of the cross-epic 401 debt.

## Story 3: File details panel with processing steps

- File Importers can click a file name to open its File details beside the log: name, status, process date, records, last activity and a sortable, paged Processing steps table. A step still running shows '—' for End. Approvers still see plain file names and no panel.
- The Files screen loads the file log in one place and shares it between the log table and the details panel; a just-uploaded file opens in File details as soon as the refreshed log includes it.

## Story 4: Validation results and uploading a rectified file

- While a file is still validating, the Files screen re-checks it every 5 seconds in the background — its status in the file log, its processing steps and its validation results. The current view stays on screen during each check, and one last check runs when validation finishes.
- The shared data loader gained a quiet 'refresh' alongside its 'Try again' reload; a refresh keeps the current results on screen until the new ones arrive.
- For a file that passed, the validation results show the design's second line, '{N} transactions were imported and sent for approval.', using the file's record count; the line is left out when the count isn't a number.

## Epic-end code review

- Fixed by the review: a failed or slow background re-check no longer hides File details or stops re-checking; a 200 reply whose MessageType is 'Error' (e.g. a duplicate) shows as a failed upload; cancelling the file picker keeps the already-chosen file.
- Fixed in the follow-up: after a successful upload the file log returns to its default order (newest process date first) and page 1, so the new file is at the top; a finished file that wasn't imported successfully but lists no failed records says 'No failed records were reported for this file.' instead of claiming every record passed; keyboard users can Tab to a truncated file name in File details to see it in full.

## Epic-end browser tests

- Playwright's bundled Chromium couldn't be installed (a stalled download holding the install lock for 10+ minutes); at the user's direction the epic's specs ran in the installed Google Chrome (`PLAYWRIGHT_CHANNEL=chrome`).
- First run: 5 of 6 passed. Story 3's "File details opens after upload" timed out because 'Choose file' was a label wrapping a hidden file input, so its button role resolved to an unclickable input. Fixed by making 'Choose file' a real button that opens the hidden input; all 6 pass on the re-run.

## Manual test — fix cycle 1

- Reported: against the real back-end, after a successful upload (green alert and toast shown) the new file wasn't listed in the file log until the page was refreshed.
- Fixed (two likely causes, both addressed): the shared API client now asks for fresh data on every request instead of accepting a browser-cached copy; after an upload the Files screen quietly re-checks the file log every 2 s (up to 30 s) until the new file appears, then selects it.

## Manual test — fix cycle 2 (contract correction from live back-end responses)

- Reported: wrong statuses; processing steps looked wrong and their order differed between files; file-log Process date 2 hours behind; uploads renamed by the back-end; duplicate uploads not reported.
- Real contract (user-pasted responses): statuses Running / Finished / Suspended / Faulted / Cancelled; ProcessDate is UTC without a zone marker; step times are local with milliseconds and arrive newest first; activity names can contain line breaks; duplicates are detected during processing and set inactive, which the active-only log hid.
- User decisions: status meanings (Running amber + re-checked, Finished green, Suspended amber, Faulted red, Cancelled grey); list active and inactive files together with an 'Inactive' label. Both recorded in the design digest.
- Mocks and tests corrected first, then the app: status map, UTC ProcessDate shown in local time, millisecond-precise step sorting, steps always open oldest first per file, one-line activity names, merged active + inactive file log.
- Not app bugs (for the back-end team): the back-end stores each upload under its own CurrentFileName regardless of the FileName sent, and catches duplicates only during processing (ValidateFileDuplicate), not in the upload reply.
- The quality gate's auto-fix bumped two dev-only packages in the lockfile (cross-spawn 7.0.6 → 7.1.2, ws 8.21.0 → 8.23.1).

## Manual test — passed

- Round 3 after the contract fix: the user confirmed everything checks out (2026-12-02).
