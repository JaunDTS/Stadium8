# Story 4: Validation results and uploading a rectified file

| Field | Value |
|---|---|
| Epic | file-upload-and-file-log (File upload and file log) |
| Slug | story-4-validation-results-rectified-upload |
| Requirement IDs | R4, R5, R6, R13, R14, BR2, BR4, NFR-F3, NFR-F4 (brief-local numbering) |
| Roles | File Importer |
| Route | /files |
| Target file | web/src/app/(authenticated)/files/page.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

When a file has failed records, File details shows a Validation results table listing every failed record with its values and the reason it failed, using the back-end's own column labels. From there the File Importer uploads a rectified file, which is handled as a brand-new upload. While a file is still validating, or when every record passed, a short message says so instead.

## Summary (technical)

Extends the File details panel. It fetches GET /v1/files/validation-errors?FileLogId= and GET /v1/files/validation-errors/columns?FileLogId=, parses ValidationErrors.JsonArray (a JSON string) into rows, and renders a 'Validation results' block: heading with error badge '{N} record(s) failed', muted explanation, and a real table whose columns come from the column definitions (HeaderText labels, Visible=false omitted, CellAlignment right honoured, empty values '(empty)', invalid-reason column bold in the error colour and wrapping), scrolling sideways inside the panel (NFR-F3), with the shared sortable headers and pager. Without failed records it shows the info alert 'Validation is in progress.' while the file is validating, or the success alert 'All records passed validation.' otherwise. While the selected file is validating, it re-checks the file's status and results every few seconds until validation finishes, then stops. 'Upload rectified file' opens the file picker and runs the story-2 upload as a new file (BR4), which then becomes the selected file with its own outcome and results. Loading and error-with-retry states for both calls.

## Resolved design choices

- **Validation refresh:** while the selected file's status is still validating, re-check it automatically every few seconds; stop once validation finishes, the file is closed, or another file is selected.
- **In-panel tables:** Validation results gets the shared sortable headings and pager, like every other list (overrides the prototype's plain table).

## Acceptance criteria

- **AC-1** (vitest): For a file with failed records, File details shows 'Validation results' with a '{N} record(s) failed' label and lists every failed record together with its invalid reason.
- **AC-2** (vitest): The validation table's columns and headings are the ones the back-end defines: hidden columns are left out, right-aligned columns are right-aligned, and an empty value shows as '(empty)'.
- **AC-3** (vitest): For a file with no failed records, the panel shows 'Validation is in progress.' while the file is still validating, or 'All records passed validation.' once every record has passed.
- **AC-4** (playwright): 'Upload rectified file' opens the file picker. Uploading the chosen file adds a new entry to the file log, which becomes the selected file with its own outcome and validation results.
- **AC-5** (vitest): If the validation results or their column labels can't be loaded, the panel shows an error message with a Try again option that reloads them.
- **AC-6** (none): The validation table scrolls sideways inside the panel, so every column stays reachable however many columns the back-end returns.
- **AC-7** (vitest): While the selected file is still validating, the panel checks again by itself and shows the results once validation finishes, without the user reopening the file.

## Manual test checklist

- As a File Importer, upload a file with some bad records: File details shows 'Validation results' with how many records failed
- Check each failed record shows its values and the reason it failed, and the column headings match what the back-end defines
- Scroll the validation table sideways: you can reach every column without leaving the panel
- Open a file whose records all passed: you see 'All records passed validation.' instead of a table
- Open a file that's still validating: 'Validation is in progress.' changes to its results on its own once validation finishes
- Click 'Upload rectified file', choose a corrected file and upload it: it appears in the file log as a new file and opens with its own results
