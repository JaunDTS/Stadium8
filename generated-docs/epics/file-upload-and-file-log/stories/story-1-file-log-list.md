# Story 1: File log with sorting, paging and status badges

| Field | Value |
|---|---|
| Epic | file-upload-and-file-log (File upload and file log) |
| Slug | story-1-file-log-list |
| Requirement IDs | R7, R9, R10, R11, R13, R14, R15, BR7, BR9, BR10, NFR-F2, NFR-F4, NFR-F5 (brief-local numbering) |
| Roles | File Importer, Approver |
| Route | /files (File Importer), /file-log (Approver) |
| Target file | web/src/app/(authenticated)/files/page.tsx (+ web/src/app/(authenticated)/file-log/page.tsx) |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

Both roles open the file list and see every uploaded file with its name, process date, records and status, newest first. File Importers see it as Files and Approvers as File log. You can sort on any column, choose 5, 10, 20 or 50 rows per page, and each status shows as a coloured label with its text.

## Summary (technical)

Replaces the Files and File log placeholders from the sign-in-and-app-shell epic with the real file log: one role-aware screen component rendered by both the /files (File Importer) and /file-log (Approver) pages, which that epic creates and role-guards. It fetches GET /v1/file-logs?IsActive=Yes and renders a real table (File name | Process date | Records right-aligned, tabular | Status badge) with the role-specific title and subtitle, the '{N} file(s)' count, and empty and error-with-retry states. Builds the shared, reusable list pieces (NFR-F5): a sortable header cell (aria-sort, arrow indicators, one column at a time, asc then desc, default Process date desc, sort kept for the session), a footer pager (5/10/20/50, default 20, always visible, '{from}–{to} of {count} {noun}', Previous/Next, 'Page p of pages', sort or page-size change resets to page 1) and a text-plus-colour status badge that shows CurrentStatus exactly as returned, coloured by intent with a neutral fallback. Builds the shared date formatter (see design choices).

## Resolved design choices

- **Dates (all screens):** show as "YYYY-MM-DD HH:mm"; if the back-end value can't be read as a date, show the back-end's text unchanged. Build this as a shared formatter later epics reuse.

## Acceptance criteria

- **AC-1** (vitest): A File Importer sees the page titled 'Files' and an Approver sees 'File log'. Each lists every file with its file name, process date, record count and status, newest process date first, with a '{N} file(s)' count.
- **AC-2** (vitest): Each file's status shows as a text label, worded exactly as the back-end returns it. 'Finished' is coloured as success, 'Faulted' as error, 'Running' and 'Suspended' as warning, 'Cancelled' and any other value as neutral. Active and inactive files are listed together (an inactive file carries an 'Inactive' label), and Process date (UTC from the back-end) shows in local time.
- **AC-3** (playwright): Clicking a column heading sorts by it ascending, and clicking again sorts descending. The active column shows its direction, only one column sorts at a time, and changing the sort returns to page 1.
- **AC-4** (playwright): The pager shows '{from}–{to} of {count} files', 'Rows per page' (5, 10, 20, 50; default 20), Previous / Next and 'Page {p} of {pages}'. It stays visible even when one page holds every file, and changing rows per page returns to page 1.
- **AC-5** (vitest): With no files, the log shows 'No files uploaded yet.'. The File Importer also sees 'Upload a transactions file to start.', and the Approver sees 'Files appear here once a File Importer uploads them.' with no action button.
- **AC-6** (vitest): If the file list can't be loaded, an error message with a Try again option appears, and trying again reloads the list.

## Manual test checklist

- Sign in as a File Importer and open Files: you see every uploaded file with name, process date, records and status, newest first
- Sign in as an Approver and open File log: you see the same list under the title 'File log'
- Look at the Status column: each status shows its words as well as a colour
- Click 'File name', then click it again: the list sorts A–Z, then Z–A, and the arrow on the heading flips
- Change 'Rows per page' to 5: you see at most 5 files, the pager summary updates, and you're back on page 1
- With only a few files, check the pager is still shown under the list

## Reuse notes

- Replace the placeholder content of web/src/app/(authenticated)/files/page.tsx and file-log/page.tsx; don't add routes. Role guarding is central (`AppFrame` swaps in `PermissionDenied`), so the screens don't guard themselves.
- Get the signed-in user and role from `useSignedInUser` + `appRoleOf`; don't call userinfo again.
- `getFileLogs` / `getFileProcessLogs` and the other file endpoints already exist in web/src/lib/api/endpoints.ts.
- A 401 from any data call means the session ended: send the user to sign-in through `signOut`'s sign-in redirect (architecture registry, cross-epic debt). Build this once as a shared helper the later epics reuse.
- Existing Shadcn primitives: alert, alert-dialog, button, card, dropdown-menu, input, label. Add table, select, badge and tooltip with the Shadcn CLI, one at a time. Build the pager, sortable header cell and status badge under web/src/components/ for later epics to reuse.
- Icons are lucide-react. Colours come from globals.css tokens only.
