# Story 1: Sign in and land in the app frame

| Field | Value |
|---|---|
| Epic | sign-in-and-app-shell (Sign-in and app frame) |
| Slug | story-1-sign-in-and-app-frame |
| Requirement IDs | R1, R2, R3, R4, R6, R7, R13, R14, R15, BR1, BR4, BR5, BR6, NFR1, NFR4 (brief-local numbering) |
| Roles | File Importer, Approver |
| Route | /sign-in |
| Target file | web/src/app/(authenticated)/layout.tsx |
| Page action | create_new |
| Infrastructure only | false |

## Plain summary

Staff sign in with their username and password and land on the first screen their role allows, inside a top bar that shows "Transaction Management", their name, their role and their initials. Anyone not signed in who opens the app, or any screen address, is sent to the sign-in screen instead.

## Summary (technical)

Adds same-origin rewrites in next.config.ts so the browser reaches the BffAuthentication API (/v1/auth/*) and the TransactionManagement API (/transactions-api/*) through the app, with backend origins server-side only and the HttpOnly session cookie never read by app code. Creates the sign-in screen (labelled Username / masked Password, no second-factor step) posting LoginRequest to /v1/auth/login, showing the 401 service message (fallback "Sign-in failed. Check your username and password.") plus the system-administrator hint, or the 400 "Username and password are required."; on success reads /v1/auth/userinfo and routes File Importer to Files and Approver to Transactions. Creates the server-gated (authenticated) route group whose layout confirms the session via userinfo on every load (401 or no cookie redirects to sign-in), renders the brand top bar (app name, FirstName LastName with Email fallback, role label from Roles[].Name / RolesString, initials avatar), replaces the template's public welcome page at / and its metadata, and creates placeholder addresses for Files, File log, Transactions and Transaction records whose content later epics build.

## Acceptance criteria

- **AC-1** (playwright): While signed out, opening the app root or any protected screen address typed straight into the address bar shows the sign-in screen, never the template welcome page or a partial screen
- **AC-2** (vitest): The sign-in screen shows labelled Username and Password fields (password masked) and a sign-in button, with no second-factor step
- **AC-3** (playwright): Signing in with valid credentials lands a File Importer on Files and an Approver on Transactions
- **AC-4** (vitest): A failed sign-in shows the service's own message (or the fallback wording when none is returned) plus the "contact your system administrator if it keeps happening" hint, never naming which field was wrong; a missing username or password shows "Username and password are required."
- **AC-5** (vitest): Once signed in, the top bar shows "Transaction Management", the user's name (email when no name is given), their role label and their initials avatar
- **AC-6** (none): The sign-in screen and signed-in frame meet the brief's load budgets (interactive within 3.0 s, meaningful content within 1.5 s, initial download within 300 KB compressed)

## Manual test checklist

- Open the app while signed out → you land on the sign-in page, not a welcome page
- While signed out, type the Transactions screen address into the address bar → you land on the sign-in page
- Sign in as a File Importer → you land on Files, and the top bar shows "Transaction Management", your name, "File Importer" and your initials
- Sign in as an Approver → you land on Transactions, and the top bar shows "Approver"
- Sign in with a wrong password → you see the sign-in service's message plus a hint to contact your system administrator, and it doesn't say which field was wrong
- Leave the password empty and sign in → you see "Username and password are required."
- Type in the Password field → the characters are hidden

## Resolved design choices (user-approved, 2026-12-01)

- **Sign-in screen layout:** the brand top bar with "Transaction Management" across the top (no user details, since nobody is signed in yet), and below it a centred card headed "Sign in" with "Username" and "Password" fields and a primary "Sign in" button. Any failure message appears as an inline error alert **above** the fields.
- **Logo:** no brand-mark square in the top bar; show just "Transaction Management" until a logo arrives.
- **Signed-in user with neither role** (orchestrator default, shown to the user): show a "You don't have access to Transaction Management" message inside the frame, telling them to ask their system administrator for a role, with a Sign out action.
