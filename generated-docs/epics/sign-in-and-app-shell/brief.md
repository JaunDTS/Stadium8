# Epic Brief — Sign-in and app frame

*Inherits roles, auth, data source, compliance, and styling from project.md.*

| Field | Value |
|---|---|
| Epic slug | `sign-in-and-app-shell` |
| Depends on | — (first epic; every later epic builds inside this frame) |
| Screens touched (design digest) | App shell, Idle sign-out warning (dialog), Permission denied; plus a sign-in screen that has **no design** (see Notes & Caveats) |
| Requirement source | `generated-docs/epic-plan-proposal.md` (approved plan) — inventory IDs R1–R12, R14, R15, R59. R13 and R50 were dropped by the user. |

---

## Goal

Staff sign in, see who they're signed in as, move between the screens their role allows, get a clear message on screens they can't use, and are signed out safely when idle or done.

This epic delivers the frame every other epic lives in: the sign-in flow against the BffAuthentication API (`/v1/auth/login`, `/v1/auth/userinfo`, `/v1/auth/logout`), the same-origin route the browser uses to reach both back-end services, the brand top bar with the signed-in user's name, role label and initials avatar, the role-specific side navigation, the permission-denied screen, the idle-warning dialog, and idle / absolute sign-out. The screens the navigation points to (Files / File log, Transactions, Transaction records) are built by later epics; this epic only needs their addresses to exist and to be guarded by role.

---

## Data Model

Source: `documentation/AuthenticationAPIDefinition.txt` (authoritative for these shapes) and the digest's Data Shapes ("Signed-in user").

| Entity | Fields | Used for |
|---|---|---|
| **LoginRequest** (sent to `POST /v1/auth/login`) | `Username` (string), `Password` (string) | Sign-in form submission |
| **Signed-in user** (`UserInfoRead`, from `GET /v1/auth/userinfo`) | `Id` (int), `Email`, `FirstName`, `LastName`, `RolesString`, `Roles[]`, `LastChangedUser`, `LastChangedDate` | Header name / initials / role label, role-based navigation and access, session check on page load |
| **Role** (`RoleRead`, inside `Roles[]`) | `Id` (int), `Name`, `LastChangedUser`, `LastChangedDate` | Deciding File Importer vs Approver |
| **DefaultResponse** (login / logout 200, any 500) | `Id` (int), `MessageType` (string), `Messages` (string[]) | Login / logout confirmation; 500 error text |
| **ErrorResponse** (login 400) | `Error` (code, known value `INVALID_REQUEST`), `Message` (e.g. "Username and password are required.") | Missing-field sign-in failure |
| **Client session timing** (frontend only, never persisted to the back-end) | sign-in time, last-activity time | Idle (15 min) and absolute (8 h) sign-out, 60-second warning |

The `session` cookie is HttpOnly and is never read or stored by app code.

---

## Functional Requirements

Numbered locally R1–R15; the "Inventory ID" column traces each back to the approved plan. Name and text are verbatim from the plan's requirement inventory.

| # | Inventory ID | Name | Requirement |
|---|---|---|---|
| R1 | R1 | Sign in with username and password | A user signs in with a username and password; on success the authentication service sets a session cookie and the app decides where to go next. (requirements §1.6 'An authentication service sets a session cookie at sign-in' [C-023]; auth API POST /v1/auth/login; design Uncertainty: no sign-in screen is designed) |
| R2 | R2 | Failed sign-in shows a message that doesn't reveal which field was wrong | On failed credentials the sign-in service returns a deliberately generic message that does not reveal which field was incorrect; a missing username or password is reported as 'Username and password are required.' (auth API POST /v1/auth/login 401 / 400) |
| R3 | R3 | Every request carries the signed-in session through the app | Every request carries the session cookie; the browser reaches both back-end services through the app itself (same-origin), and app code never holds the session token. (requirements §1.6 [C-023]; project.md Authentication session mechanism; NFR-base-6) |
| R4 | R4 | Signed-out visitors are sent to sign-in | A visitor who is not signed in cannot see any screen; opening the app or any screen address directly leads to sign-in. (auth in scope per project.md Authentication; auth API userinfo 'verify session validity on page load') |
| R5 | R5 | Sign out | A signed-in user can sign out; the session is ended and the user leaves the app. (auth API POST /v1/auth/logout — 'the frontend must wait for this response before navigating away'; design Uncertainty: no sign-out control or landing is designed) |
| R6 | R6 | App header shows who is signed in | Every screen sits in a frame whose top bar shows the app name 'Transaction Management', the signed-in user's name, their role label and an initials avatar. (design digest — App shell) |
| R7 | R7 | The user's role comes from their signed-in account | Every user holds the File Importer role or the Approver role; no other role exists. The role is read from the signed-in user's information. (requirements §1.6 [C-024]; project.md Roles & Permissions) |
| R8 | R8 | Role-specific navigation | The side navigation shows only the screens the role can use — File Importer: Files; Approver: Transactions, Transaction records, File log. (design digest — App shell; requirements §6.5 Access control) |
| R9 | R9 | Permission-denied message on a screen the role can't use | Direct access to a screen the user's role cannot use shows a permission-denied message naming the missing role and a contact path for requesting access. (requirements UI-21; §6.4.5 permission-denied; design digest — Permission denied) |
| R10 | R10 | Sign out after 15 minutes of inactivity | The session ends after 15 minutes of inactivity. (requirements §6.6.1 idle session timeout — inferred) |
| R11 | R11 | Warning one minute before idle sign-out | The system warns the user 60 seconds before idle sign-out and lets them stay signed in or sign out. (requirements UI-22; §6.6.1 idle warning lead-time; design digest — Idle sign-out warning) |
| R12 | R12 | Sign out after 8 hours regardless of activity | The session ends 8 hours after sign-in regardless of activity. (requirements §6.6.1 absolute session timeout — inferred) |
| R13 | R14 | No second-factor prompt | No multi-factor prompt in this release. (requirements §6.6.1 MFA prompt scope — inferred) |
| R14 | R15 | The app loads quickly | Time to interactive ≤ 3.0 s (p95); time to meaningful content ≤ 1.5 s (p95); initial download ≤ 300 KB compressed. (requirements §6.6.2 — inferred) |
| R15 | R59 | Failed sign-in suggests contacting your system administrator if it keeps happening | A failed sign-in shows the sign-in service's own message plus a hint to contact your system administrator if it keeps happening. The locked-account message is added later, once the sign-in service reports locked accounts. (user decision at epic-plan approval, replacing R13; auth API POST /v1/auth/login 401) |

---

## Business Rules

- **BR1 — Two roles only.** A user is a File Importer or an Approver (requirements §1.6 [C-024]). The role is taken from the userinfo response (`Roles[].Name` / `RolesString`); the app never lets the user choose it.
- **BR2 — Screen access by role** (requirements §6.5; digest App shell):
  - File Importer: Files (upload, file log, processing steps, validation results).
  - Approver: Transactions, Transaction records, File log (the read-only variant of the Files screen).
  - Any other screen address opened directly shows the Permission denied screen in place of that screen — never the screen's data.
- **BR3 — Navigation matches access.** The side nav lists exactly the screens BR2 allows, in the designed order (Approver: Transactions, Transaction records, File log). The current item is marked as the current page.
- **BR4 — Session check on every page load.** Opening any screen first confirms the session through userinfo; no session (401) leads to sign-in, never to an empty or partial screen.
- **BR5 — Sign-in failures stay generic.** A 401 shows the service's own message (never a message naming the wrong field) plus the "contact your system administrator if it keeps happening" hint; a 400 shows "Username and password are required." No locked-account message and no MFA prompt in this release.
- **BR6 — Session token stays out of app code.** The `session` cookie is browser-managed (HttpOnly, Secure, SameSite=Strict); both services are reached through the app's same-origin route (NFR-base-6).
- **BR7 — Sign-out waits for the service.** Every sign-out (user-initiated, from the idle dialog, idle timeout, absolute timeout) calls `POST /v1/auth/logout` and waits for its response before leaving the app.
- **BR8 — Idle timing.** After 14 minutes without user activity the idle warning appears; if the user does nothing for the remaining 60 seconds, they are signed out. "Stay signed in" closes the dialog, restarts the idle clock and shows the toast "You are still signed in."
- **BR9 — Absolute timing.** 8 hours after sign-in the user is signed out regardless of activity; staying signed in from the idle dialog does not extend this limit.

---

## Key Workflows

### W1 — Sign in
1. A signed-out visitor opens the app (or any screen address).
2. The app finds no session and shows the sign-in screen.
3. The user enters a username and password and submits.
4. On success, the app reads the signed-in user's information and opens the first screen their role allows (File Importer → Files; Approver → Transactions).
5. On failure, the sign-in screen shows the service's message plus the "contact your system administrator" hint (or "Username and password are required." when a field was missing); the user can try again.

### W2 — Move between screens
1. The signed-in user sees the top bar (app name, their name, role label, initials avatar) and the side nav for their role.
2. Choosing a nav item opens that screen; the item is shown as current.

### W3 — Open a screen the role can't use
1. A signed-in user opens an address their role can't use (e.g. a File Importer opening Transactions directly).
2. The Permission denied screen appears in the frame: "You don't have access to {screen name}", the required role, their own role, and the "ask your system administrator" line.
3. The user chooses the action button and lands on a screen their role allows.

### W4 — Idle warning and idle sign-out
1. The user is inactive for 14 minutes; the "You'll be signed out in 60 seconds" dialog appears with "Stay signed in" focused.
2a. "Stay signed in" → the dialog closes, the toast "You are still signed in." appears, and the idle clock restarts.
2b. "Sign out" → the user is signed out (W5).
2c. No response for 60 seconds → the user is signed out (W5).

### W5 — Sign out
1. The user signs out (from the frame, the idle dialog, or a timeout).
2. The app calls logout and waits for the response.
3. The user leaves the app and arrives at the sign-in screen; going back to any screen address leads to sign-in again.

### W6 — Absolute timeout
1. 8 hours after sign-in, the user is signed out (W5), whatever their activity.

---

## Feature NFRs

- **NFR1 — Load budgets** (R14): time to interactive ≤ 3.0 s p95, time to meaningful content ≤ 1.5 s p95, initial download ≤ 300 KB gzipped — measured on the signed-in frame and the sign-in screen.
- **NFR2 — Dialog accessibility:** the idle warning is an alert dialog; "Stay signed in" holds focus when it opens; focus is trapped while open and returns to where it was on close.
- **NFR3 — Navigation accessibility:** the current nav item is marked `aria-current="page"`; the Transactions nav item leaves room for the awaiting-decision badge added by the transaction-approval epic.
- **NFR4 — Sign-in form accessibility:** labelled fields, errors announced to assistive technology, and the password field masked.

---

## Out of Scope

- Locked-account message after 5 failed sign-ins (inventory R13 — dropped by the user; add once the sign-in service reports locked accounts).
- Step-up re-authentication before approve / reject (inventory R50 — dropped by the user).
- Multi-factor authentication (R13 above).
- User administration and granting roles (requirements §1.5).
- The content of the Files / File log, Transactions and Transaction records screens — built by the file-upload-and-file-log, transaction-approval and transaction-records-export epics.
- The Transactions nav count badge ("{N} awaiting a decision") — inventory R51, transaction-approval epic.
- Self-registration and password reset — no source asks for them and the auth API offers no endpoint for them.

---

## Notes & Caveats

1. **No sign-in screen is designed** (digest Uncertainty). The sign-in screen is built from the design system's tokens and components with no layout or copy to match. Field labels ("Username", "Password"), the button text, and where the "contact your system administrator" hint sits all need your confirmation when the screen is first shown.
2. **No sign-out control or sign-out landing is designed** (digest Uncertainty). The prototype's header has no sign-out button; "Sign out" exists only in the idle dialog. The plan is a sign-out control in the top bar (beside the avatar) that returns the user to the sign-in screen. Confirm where the control goes and whether the sign-in screen should show a "You have been signed out" message, especially after an idle or 8-hour sign-out.
3. **Back-end role names are unconfirmed** (digest Uncertainty). The design uses "File Importer" and "Approver", but the auth API's only example role is "Viewer". The build assumes userinfo returns exactly "File Importer" / "Approver". It is also undefined what a user with neither role, or with both, should see.
4. **Which name the header shows is unconfirmed** (digest Uncertainty). The prototype shows a full name and initials. The plan is `FirstName LastName`, with initials from those two, falling back to `Email` when they are empty. The userinfo example response shows only `Username: demo`, which doesn't match its own schema; check the real response at runtime. This choice also sets the acting-user name the transaction-approval epic sends as `LastChangedUser`.
5. **A failed sign-in may arrive with no message.** The API says a 401 carries a "deliberately generic message", but its 401 response has no documented body. If none comes back, the screen needs fallback text. Suggested: "Sign-in failed. Check your username and password." plus the administrator hint. Confirm the wording.
6. **Permission-denied copy is written for the File Importer case.** Line 1 is fixed as "This screen needs the **Approver** role", and the button is "Go to Files", which suits a File Importer. The heading's screen names include "Files", which implies an Approver can be denied the full Files screen while still having the read-only File log. The build will name the actual required role and send the button to the user's own first screen (File Importer → "Go to Files", Approver → Transactions). Confirm, along with whether "your system administrator" is enough of a contact path or a named contact or address should be given.
7. **Session timeouts are inferred values** (15 min idle, 60 s warning, 8 h absolute). They come from requirements §6.6.1, which itself marks them inferred. The front end enforces them. If the back-end ends sessions on a different schedule, the next request gets a 401 and the user goes to sign-in.
8. **What counts as "activity", and multiple tabs.** Not defined in any source. The plan treats pointer, keyboard, scroll and touch input as activity. Each browser tab keeps its own idle clock unless you want tabs kept in step.
9. **Secure cookie over plain http.** Both services answer on `http://localhost`. The `Secure` session cookie relies on browsers treating localhost as a secure context, so verify sign-in end to end at runtime (project.md §Data Source).
10. **Auth paths.** The TransactionManagement spec's cookie description refers to unversioned `/auth/*` paths. The auth spec's `/v1/auth/*` paths are authoritative.
11. **Translate, don't copy: prototype harness.** The prototype's "Prototype controls" strip (role switcher, "Show idle warning", "Reset data" and the rest) is demo-only. Do NOT carry it forward to production. The role comes from userinfo and the idle warning from the real idle clock.
12. **Translate, don't copy: canned people.** The named sample users, their role labels and their initials are placeholder data. Do NOT carry them forward. Use the signed-in user from userinfo.
13. **Translate, don't copy: inert handlers.** In the prototype, "Sign out" in the idle dialog only closes the dialog, and "Go to Files" on Permission denied is a placeholder. Both become real actions: logout followed by sign-in, and real navigation.
14. **Translate, don't copy: icons, fonts and brand mark.** The inline nav icons (file, list-with-tick, eye), the lock icon and the × become local icon components. The prototype's Google-hosted Inter links become a locally served font. The header's empty outlined square is a placeholder because no logo is supplied (digest Uncertainty). Keep or drop the mark when you confirm the logo question.
15. **Translate, don't copy: inline styles.** The prototype's inline colours and sizes (brand `#629BBA` bar, `#12171A` on-brand text, 220px nav, 14% nav tint) express intent only. Build the frame with the `globals.css` tokens and Shadcn primitives, never hex literals in components.
16. **Where the session check runs (BUILD decision).** The `(authenticated)` layout's server gate only checks that the `session` cookie is present (absent → redirect to `/sign-in`). The userinfo session check (401 → sign-in), and the logout call, run in the browser through the same-origin `/v1/auth/*` rewrite. This keeps the HttpOnly cookie out of app code, and lets the E2E specs stand in for the sign-in service with `page.route()`. A server-side userinfo call couldn't be intercepted and would reach the live backend.
17. **Screen addresses (BUILD decision).** Files `/files`, File log `/file-log`, Transactions `/transactions`, Transaction records `/transaction-records`. The side navigation is labelled "Main". On Permission denied, an Approver's action is a "Go to Transactions" link.
18. **Failed sign-out wording (BUILD assumption).** When the logout call fails, an inline alert reads "We couldn't sign you out. …" with a "Try again" button. Confirm the wording.
19. **Idle timings are settings (your decision while testing).** `SESSION_IDLE_TIMEOUT_MINUTES` (default 15) sets how long with no activity before sign-out. `SESSION_INACTIVITY_COUNTDOWN_SECONDS` (default 60) sets how long the warning counts down; it appears that long before the timeout. Both are server-side and read at request time by the `(authenticated)` layout, then passed to the browser, so changing them needs a restart, not a rebuild. A missing or invalid value (not a whole number, or zero or less) falls back to its own default. A countdown that isn't shorter than the timeout resets both to 15 min / 60 s. The 8-hour absolute limit stays fixed.
