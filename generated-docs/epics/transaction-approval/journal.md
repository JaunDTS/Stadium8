# Journal — Transaction approval

## Build setup (mock data)

- Brief updated (Tier 2): the spec doesn't define the approve/reject success response or the LastChangedUser value on an undecided transaction. Recorded both as inferred in the brief's data-structure notes; the mocks assume `MessageType: 'Success'` / "Transaction updated" and the importer's name. Confirm against the running back-end.

## Test generation

- Conventions the tests fix (no brief change needed): with nothing selected the buttons read plain "Approve" / "Reject" (disabled), per the digest copy; "Clear selection" is a button; the File name no-match chip follows the other filters ("File name: “{value}”", "Remove File name filter"); the shared confirmation is a Shadcn Dialog (`role="dialog"`), not the AlertDialog.

## Story 1: Find transactions from all files

- The Transactions screen is now real: one list of every transaction from every file, newest first, with Reference, Description and File name filters that narrow it as you type and go back to page 1. It has removable chips when nothing matches, a delayed loading skeleton with a still-loading message after 3 seconds, and an error with Try again.
- Updated the brief: the date/type display question is now marked settled (dates as YYYY-MM-DD HH:mm, types as the back-end sends them), and workflow W1 now names the user-requested File name filter.
- The filter row, filter chips, amount formatter, loading placeholder and transactions loader are built as shared pieces and recorded in the architecture registry for the Transaction records epic to reuse.
