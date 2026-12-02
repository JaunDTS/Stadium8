# Journal — Transaction records and CSV export

## Test generation (before Story 1)

- **Brief gap filled (Tier 2):** the CSV format didn't say how a line break inside a value is written. Decided: kept as a bare LF inside the quoted value; CRLF only between records; a trailing CRLF after the last record is allowed. Recorded in brief.md § Data Model.

## Story 1: Look up transaction records

- The Transaction records screen now shows every transaction with its status, rejection reason, who changed it and when, with no way to approve or reject anything. Empty decision details show a dash.
- The records table is wider than most screens. Instead of scrolling inside the table, the whole page scrolls sideways, so the last columns can be reached from any row.
