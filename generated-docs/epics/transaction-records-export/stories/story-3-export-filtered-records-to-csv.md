# Story 3: Export filtered records to CSV

| Field | Value |
|---|---|
| Epic | transaction-records-export (Transaction records and CSV export) |
| Slug | story-3-export-filtered-records-to-csv |
| Requirement IDs | R5, R6, BR6, BR7, BR8, NFR3, NFR4 (brief-local numbering) |
| Roles | Approver |
| Route | /transaction-records |
| Target file | web/src/app/(authenticated)/transaction-records/page.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

As an Approver, I can also export without ticking anything, as long as I've filtered the list — the button then reads "Export {N} filtered to CSV" and saves every record that matches my filters, across all pages, to one CSV file. If I tick any records, only those are exported instead, and a message tells me how many were exported and the file name.

## Summary (technical)

Adds the third export-button state to the Transaction records selection bar from story 2. With nothing selected and at least one filter (Reference or Description) holding a non-blank (trimmed) value, the button reads "Export {N} filtered to CSV", where N is the number of records matching the filters across all pages (the full client-side filtered set, not the current page); a selection always takes precedence ("Export {N} to CSV", selected records only). Choosing the filtered export passes every matching record, in the list's current sort order, through story 2's CSV builder and browser download helper (same header, format and transaction-records-YYYYMMDD-HHMM.csv file name; no back-end call), shows "Exporting…" while running, then the "{N} transaction(s) exported to {filename}." toast on success or an "Export failed: <reason>" toast on failure. When the active filters match no records, the button stays disabled rather than offering an empty export.

## Acceptance criteria

- **AC-1** (vitest): With nothing ticked and a Reference or Description filter holding a non-blank value, the export button is enabled and reads "Export {N} filtered to CSV", where N counts every record matching the filters across all pages, not just the rows on the current page
- **AC-2** (vitest): Ticking any record while a filter is active switches the button to "Export {N} to CSV", counting only the ticked records; clearing the ticks brings back "Export {N} filtered to CSV"
- **AC-3** (vitest): With nothing ticked, clearing every filter (or leaving only spaces in them) returns the button to a disabled "Export to CSV", and a filter that matches no records also leaves it disabled
- **AC-4** (playwright): Choosing "Export {N} filtered to CSV" saves one file named transaction-records-YYYYMMDD-HHMM.csv holding the header row and every record that matches the filters — including those on other pages and none that don't match — one row each, in the list's current sort order, in the CSV format specified in the brief
- **AC-5** (vitest): After a successful filtered export a message reads "{N} transaction(s) exported to {filename}."
- **AC-6** (vitest): When a filtered export fails, a message starting "Export failed: " explains the actual reason

## Manual test checklist

- With nothing ticked, type part of a Reference in the filter → the button changes from greyed-out "Export to CSV" to "Export N filtered to CSV"
- Set "Rows per page" to 5 and type a filter that matches more than 5 records → the number on the button counts every matching record, not just the 5 on screen
- Choose "Export N filtered to CSV" → the button briefly shows "Exporting…", your browser saves a file named transaction-records- followed by today's date and time, and a message says "N transactions exported to …"
- Open the saved file in a spreadsheet → one header row, then every matching record (including the ones on later pages) in the same order as on screen, and no records that don't match the filter
- Keep the filter, tick two records → the button reads "Export 2 to CSV"; export → the file holds only those two records
- Untick everything and choose "Clear all filters" → the button goes back to a greyed-out "Export to CSV"
- Type a filter that matches nothing → you see "No transaction records match the filters." and the export button stays greyed out

## Resolved design choices (user-approved, 2026-12-02)

- **Story added by the user at the stories approval.** Filtered export is in scope; "export all" (nothing ticked, no filter) stays out of scope.
- **Empty filtered set** (orchestrator default, shown to the user): a filter that matches no records leaves the export button disabled — no empty file.

## Reuse notes

- Reuse story 2's CSV builder and download helper unchanged — feed it the full filtered, sorted record set instead of the selection.
