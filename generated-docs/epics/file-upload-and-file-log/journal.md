# Journal — File upload and file log

## Epic setup (mock data)

- **Tier 2 — brief updated (Data-structure mismatches #13):** the API doesn't enumerate upload `MessageType` values or type the parsed `ValidationErrors.JsonArray` elements. Assumed `Success` / `Warning` / `Error` and a string-valued record keyed by column `Name` plus boolean `IsValid`; the app declares its own type under `web/src/types/` rather than importing from mocks. Covered by the existing check-these-first items on duplicate uploads and validation-results shape.

## Test generation

- **Tier 2 — brief updated (Data-structure mismatches #14):** Story 1's tests settle copy the design leaves open: "1 file" / "N files", "Couldn't load …" error wording with Try again, a per-badge intent marker, and numeric sorting for Records.

## Story 1: File log with sorting, paging and status badges

- The Files and File log placeholders are replaced by the real file log. Both roles see every file's name, process date, record count and coloured status label, newest first, with a file count, an empty message and an error message with Try again.
- Built the shared list pieces that later screens reuse: sortable column headings, the footer pager with Rows per page 5/10/20/50, status badges, and a date formatter that shows 'YYYY-MM-DD HH:mm' or the back-end's text if it can't be read.
- Added one shared way for screens to load data. If the back-end says the session has ended (401), the user goes straight to sign-in with a 'session ended' notice instead of seeing an error.
