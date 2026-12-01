# Story 2: Role-specific navigation and the permission-denied screen

| Field | Value |
|---|---|
| Epic | sign-in-and-app-shell (Sign-in and app frame) |
| Slug | story-2-role-navigation-and-permission-denied |
| Requirement IDs | R7, R8, R9, BR1, BR2, BR3, NFR3 (brief-local numbering) |
| Roles | File Importer, Approver |
| Route | /transactions |
| Target file | web/src/app/(authenticated)/layout.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

The side navigation shows only the screens your role can use — Files for a File Importer; Transactions, Transaction records and File log for an Approver — with the current screen highlighted. Opening a screen your role can't use shows a clear "You don't have access" message in the frame, with a button back to your own first screen.

## Summary (technical)

Adds the role-specific side nav to the (authenticated) layout (role eyebrow, File Importer: Files; Approver: Transactions, Transaction records, File log in that order, current item aria-current="page", room left on Transactions for the later awaiting-decision badge) using local icon components. Adds role guarding to each screen address per BR2 so a disallowed address renders the Permission denied panel in place of the screen (and fetches none of its data). The panel names the screen, the actual required role, the user's own role and the ask-your-system-administrator line; its button sends a File Importer to Files ("Go to Files") and an Approver to Transactions.

## Acceptance criteria

- **AC-1** (vitest): A File Importer's side nav lists only "Files"; an Approver's lists "Transactions", "Transaction records" and "File log" in that order, under their role label
- **AC-2** (vitest): The nav item for the screen being shown is marked as the current page
- **AC-3** (playwright): Choosing a nav item opens that screen and moves the current-page marker to it
- **AC-4** (vitest): The Permission denied panel reads "You don't have access to {screen name}", names the role the screen needs and the user's own role, and tells them to ask their system administrator to grant it
- **AC-5** (playwright): A signed-in user who opens a screen address their role can't use (e.g. a File Importer opening Transactions, or an Approver opening Files) sees the Permission denied panel inside the frame, never that screen's content
- **AC-6** (playwright): The Permission denied button takes the user to their own first screen (File Importer → Files, Approver → Transactions)

## Manual test checklist

- Sign in as a File Importer → the side navigation shows only "Files", and it's highlighted
- Sign in as an Approver → the side navigation shows "Transactions", "Transaction records" and "File log", in that order
- As an Approver, click "Transaction records" → that screen opens and its nav item is highlighted
- As a File Importer, type the Transactions address into the address bar → you see "You don't have access to Transactions", that it needs the Approver role, that you're signed in as a File Importer, and to ask your system administrator
- On that message, click "Go to Files" → you land on Files
- As an Approver, type the Files address into the address bar → you see the permission-denied message, and its button takes you to Transactions

## Resolved design choices (user-approved, 2026-12-01)

- **Signed-in user with neither role** (orchestrator default, shown to the user): a "You don't have access to Transaction Management" message inside the frame, telling them to ask their system administrator for a role, with a Sign out action (Story 3's sign-out routine once it exists).
