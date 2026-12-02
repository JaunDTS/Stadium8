# Story 2: Export selected records to CSV

| Field | Value |
|---|---|
| Epic | transaction-records-export (Transaction records and CSV export) |
| Slug | story-2-export-selected-records-to-csv |
| Requirement IDs | R4, R5, BR2, BR5, BR6, BR7, BR8, BR12, NFR3, NFR4 (brief-local numbering) |
| Roles | Approver |
| Route | /transaction-records |
| Target file | web/src/app/(authenticated)/transaction-records/page.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I tick one or many transaction records — whatever their status — and choose "Export {N} to CSV" to save them to one CSV file I can open in a spreadsheet. The selection then clears and a message tells me how many were exported and the file name.

## Summary (technical)

Adds row selection to the Transaction records table (every row selectable regardless of Status; header checkbox selects/clears the current page; selection survives filtering and paging) and the selection bar with a secondary export button: "Export {N} to CSV" whenever records are selected (whatever the filters), disabled "Export to CSV" while nothing is selected and no filter is active, and disabled "Exporting…" with a spinner while an export runs; the idle hint reads "Select transactions, or filter the list, to export them to CSV." (the filtered-export state itself is added by story 3). Builds the CSV in the browser from the already-loaded records (no extra back-end call): header row in the brief's column order, one row per selected record in the current sort order, Amount with two decimals and no thousands separator, RFC-style quoting with doubled quotes, UTF-8 with BOM, CRLF line endings, file name transaction-records-YYYYMMDD-HHMM.csv in local time. On success clears the selection and shows the "{N} transaction(s) exported to {filename}." toast; on failure shows a toast starting "Export failed: " with the real reason and keeps the selection.

## Acceptance criteria

- **AC-1** (vitest): Every record can be ticked whatever its status ("Select {Reference} for export"), the header checkbox ("Select all transaction records on this page") selects or clears every row on the current page, and the selection bar reads "{N} transaction(s) selected" with "Clear selection" (or "Select transactions, or filter the list, to export them to CSV." when nothing is selected)
- **AC-2** (vitest): The export button reads "Export to CSV" and is disabled while nothing is selected and no filter is active, is disabled while an export is running ("Exporting…"), reads "Export {N} to CSV" once records are selected whatever the filters, and a selection never brings up an approve or reject action
- **AC-3** (playwright): Records ticked on one page or under one filter stay selected after the user changes page or filters
- **AC-4** (playwright): Choosing "Export {N} to CSV" saves one file named transaction-records-YYYYMMDD-HHMM.csv holding the header row and only the selected records, one row each, in the list's current sort order, in the CSV format specified in the brief
- **AC-5** (vitest): After a successful export the selection clears and a message reads "{N} transaction(s) exported to {filename}."
- **AC-6** (vitest): When an export fails, a message starting "Export failed: " explains why and the selection is kept

## Manual test checklist

- On Transaction records with nothing ticked and both filters empty → the bar says "Select transactions, or filter the list, to export them to CSV." and the Export to CSV button is greyed out
- Tick an Approved, a Rejected and an Imported record → the bar says "3 transactions selected", the button reads "Export 3 to CSV", and no Approve or Reject button appears
- Tick a record, go to page 2 and tick another, then go back to page 1 → the first record is still ticked
- Choose "Export 3 to CSV" → your browser saves a file named transaction-records- followed by today's date and time, the ticks clear, and a message says "3 transactions exported to …"
- Open the saved file in a spreadsheet → one header row then the 3 records in the same order as on screen, amounts with two decimals, and descriptions with commas or accented letters each intact in their own cell
- Tick the header checkbox → every row on the current page is ticked; tick it again → they're all cleared

## Reuse notes

- Reuse the transaction-approval epic's selection bar, generalised with props (any-status selection, export action instead of Approve/Reject, this screen's copy) rather than forked.
- There is no CSV or file-download utility on main yet — add a small, pure CSV builder (e.g. under `web/src/lib/`) plus a browser Blob download helper. Story 3 reuses both unchanged; do not add a second CSV path.
