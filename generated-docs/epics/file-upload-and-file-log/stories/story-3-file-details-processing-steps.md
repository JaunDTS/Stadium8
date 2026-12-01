# Story 3: File details panel with processing steps

| Field | Value |
|---|---|
| Epic | file-upload-and-file-log (File upload and file log) |
| Slug | story-3-file-details-processing-steps |
| Requirement IDs | R8, R11, R13, R14, BR6, BR9, NFR-F4 (brief-local numbering) |
| Roles | File Importer (Approver checked for absence) |
| Route | /files |
| Target file | web/src/app/(authenticated)/files/page.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

File Importers click a file name to open its File details, showing its process date, records, last activity and every processing step with its decision result and start and end times. A newly uploaded file opens there automatically. Approvers see file names as plain text and never get the details panel.

## Summary (technical)

Adds the File Importer-only File details panel beside the log. File names become link-style buttons for the File Importer and stay plain text for the Approver (BR6). Selecting one highlights the row and opens the panel: 'File details' eyebrow, file name as h2 (truncated with tooltip), status badge, close (×, 'Close file details') and a Process date / Records / Last activity strip ('—' when empty). It fetches GET /v1/file-process-logs/{Id} and renders a real 'Processing steps' table (Activity | Decision result | Start | End, '—' for an unfinished step's End) using the shared sortable header cells and pager from story 1 (see design choices), with loading and error-with-retry states. With nothing selected, the dashed 'Select a file' placeholder shows. After a successful upload (story 2) the panel opens for the new file.

## Resolved design choices

- **In-panel tables:** Processing steps gets the shared sortable headings and pager, like every other list (overrides the prototype's plain table).
- **Dates:** Process date, Last activity, Start and End use the shared "YYYY-MM-DD HH:mm" formatter, falling back to the back-end's text.

## Acceptance criteria

- **AC-1** (vitest): When a File Importer selects a file name, its row is highlighted and the File details panel shows the file name, its status label, Process date, Records and Last activity ('—' when there is none).
- **AC-2** (vitest): The panel lists the file's processing steps with Activity, Decision result, Start and End, and a step that hasn't finished shows '—' as its End.
- **AC-3** (vitest): With no file selected the panel area shows 'Select a file' / 'Its processing steps and validation results appear here.', and Close (×) returns to that placeholder.
- **AC-4** (playwright): After a successful upload, the File details panel opens for the newly uploaded file.
- **AC-5** (vitest): An Approver sees file names as plain text and never sees the File details panel, the placeholder or any processing steps.
- **AC-6** (vitest): If a file's processing steps can't be loaded, the panel shows an error message with a Try again option that reloads them.

## Manual test checklist

- As a File Importer, click a file name in the log: its row is highlighted and File details opens with its process date, records and last activity
- Check the Processing steps table: each step shows its activity, decision result, start and end; a step still running shows '—' for End
- Click a Processing steps column heading: the steps sort by it, and the pager shows under the table
- Click the × on File details: the panel goes back to 'Select a file'
- Upload a file: File details opens for the new file straight away
- Sign in as an Approver and open File log: file names can't be clicked and no details panel appears
