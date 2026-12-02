# Story 1: Look up transaction records

| Field | Value |
|---|---|
| Epic | transaction-records-export (Transaction records and CSV export) |
| Slug | story-1-look-up-transaction-records |
| Requirement IDs | R1, R2, R3, BR1, BR3, BR4, BR9, BR10, BR11, NFR1, NFR2 (brief-local numbering) |
| Roles | Approver, File Importer |
| Route | /transaction-records |
| Target file | web/src/app/(authenticated)/transaction-records/page.tsx |
| Page action | create_new (replaces the app frame's placeholder page at this address, if present) |
| Infrastructure only | false |

## Plain summary

As an Approver, I open "Transaction records" from the side nav and see the transactions from every file with their status, rejection reason, who changed them and when. I can narrow the list by Reference or Description, sort and page through it, and scroll sideways to every column, but I can't approve or reject anything here. A File Importer who opens the address is told they don't have access.

## Summary (technical)

Creates the view-only Transaction records page at /transaction-records inside the signed-in app frame, loading all transactions from GET /v1/transactions through the shared transactions API function and applying client-side filtering (trimmed, case-insensitive contains on Reference and Description), single-column sorting (default TransactionDate descending) and paging (5/10/20/50, default 20, noun "records"). Renders a real Shadcn table with the 12 brief columns, status badges, "—" for empty decision cells, a "View only" heading badge, a role="search" filter row labelled "Filter transaction records", loading skeleton / still-loading message / error-with-retry / empty / no-match states, and a page-level horizontal scroll (no inner scroller, ~1530px minimum table width). Wires the Approver nav item "Transaction records" (eye icon) to this page and shows the shared Permission denied screen ("You don't have access to Transaction records") to a File Importer.

## Acceptance criteria

- **AC-1** (vitest): An Approver sees the transaction records from all files in the columns specified in the brief, newest Date first, with a status badge on each row, "—" in any empty Rejection reason, Changed by or Changed on cell, and a "View only" badge beside the heading
- **AC-2** (vitest): The Transaction records screen offers no approve, reject or edit control anywhere
- **AC-3** (playwright): The Reference and Description filters, column sorting and the pager behave as specified in the brief (contains-match as you type, one column at a time with ascending first then reversed, 5/10/20/50 rows with 20 by default and the noun "records"), and any filter, sort or page-size change returns the list to page 1
- **AC-4** (vitest): The list shows the brief's loading skeleton ("Loading transaction records") with a still-loading message after 3 seconds, an error with a retry when loading fails, "No transaction records yet." when there are none, and "No transaction records match the filters." with a chip per active filter and "Clear all filters" when nothing matches
- **AC-5** (playwright): When the window is narrower than the table, the page itself scrolls sideways (no scroller inside the table), so the Rejection reason, Changed by and Changed on columns can be reached from any row, including by keyboard
- **AC-6** (playwright): Only the Approver can open Transaction records — choosing "Transaction records" in the Approver's nav opens it as the current item, while a File Importer who opens its address sees "You don't have access to Transaction records" and no records

## Manual test checklist

- Sign in as an Approver and choose "Transaction records" in the side nav → you see transactions from all files, newest first, each with its status and decision details, and a "View only" badge beside the heading
- Look along any row → there's no Approve, Reject or edit button anywhere on the screen, and empty rejection reason / changed by / changed on cells show "—"
- Type part of a Reference (or Description) in the filter → only matching records remain and the list is back on page 1; type something that matches nothing → you see "No transaction records match the filters." with a chip for the filter and "Clear all filters"
- Click the Amount header, then click it again → the list sorts by Amount ascending, then descending; change "Rows per page" to 5 → you're on page 1 showing 5 records
- Scroll halfway down the list and scroll the page sideways → you can reach the Changed by and Changed on columns without going to the bottom first
- Sign in as a File Importer and type the Transaction records address into the browser → you see "You don't have access to Transaction records" and no records

## Resolved design choices (user-approved, 2026-12-02)

- **Who can open Transaction records** (orchestrator default, shown to the user, not objected to): Approvers only. A File Importer who opens the address sees the shared Permission denied screen ("You don't have access to Transaction records"). The design and project.md both give this screen to the Approver.

## Reuse notes

- Reuse the transaction-approval epic's transactions API function (GET /v1/transactions via `web/src/lib/api/client.ts`), its TransactionRead type, filter row + filter chips, sortable table header, status badge mapping (Imported → info, Approved → success, Rejected → error) and amount formatting. Where a piece is hard-wired to the Transactions screen, generalise it with props rather than forking it.
- Reuse the file-upload-and-file-log epic's shared footer pager (5/10/20/50, default 20, noun prop), single-column sort helper and toast/inline-alert pieces.
- Reuse the app frame's signed-in layout, role check and Permission denied screen; point the existing Approver nav item "Transaction records" (eye icon) at /transaction-records.
- Build the table from Shadcn table/checkbox/badge primitives; design tokens only, no hex literals.
