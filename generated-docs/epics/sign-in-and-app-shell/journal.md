# Journal — Sign-in and app frame

## Test generation (batched, all stories)

- Tier 2: The session check splits between server and browser. The server checks only that the cookie is present, and userinfo/logout run in the browser via the same-origin rewrite. All four stories' specs depend on it. Recorded in brief note 16.
- Tier 2: The screen addresses, the "Main" nav label and the Approver's "Go to Transactions" denied action were assumed by the Story 2 tests. Recorded in brief note 17.
- Tier 2: The failed-sign-out wording ("We couldn't sign you out" + Try again) was assumed by the Story 3 tests. Recorded in brief note 18.

## Story 1 — Sign in and land in the app frame

- Tier 2: The keyboard focus ring uses the brand's dark-teal Accent instead of the primary blue. The blue measured 2.74:1 against the card surface, below WCAG AA's 3:1 for focus indicators.
- Tier 2: The back-end addresses are now the server-only settings AUTH_API_BASE_URL and TRANSACTIONS_API_BASE_URL, read by the same-origin rewrites. project.md §Data Source still lists NEXT_PUBLIC_API_BASE_URL / NEXT_PUBLIC_AUTH_API_BASE_URL, and that row needs updating on main.
- Tier 2: While the sign-in check runs, the frame shows "Checking your sign-in…". A failure other than "not signed in" shows an inline error with Try again.
- Tier 2: Files, File log, Transactions and Transaction records exist as placeholder pages until later epics build them.
- Tier 2: A no-role user sees the no-access message without a Sign out button until Story 3 adds sign-out.
- Tier 2: Role names are matched without regard to case or surrounding spaces. Roles[].Name is checked first, then RolesString.

## Story 2 — Role navigation and permission denied

- Tier 2: The side navigation and the screen access rules come from one table: each screen's address, its one allowed role, and each role's menu order. A File Importer opening File log is denied, because File log is the Approver's view of the files.
- Tier 2: The app frame runs the permission check once for every screen. A blocked screen never loads and never fetches data.

## Story 3 — Sign out

- Tier 2: Sign out sits in a menu under the user's initials in the top bar. It ends the session with the sign-in service, waits for the answer, then reloads on the sign-in page with "You have been signed out."
- Tier 2: The no-access message for users with neither role has its own Sign out button, using the same routine.
- Tier 2: If the sign-in service doesn't confirm sign-out, the user stays in the app with an inline error and a Try again button.

## Story 4 — Idle warning and automatic sign-out

- Tier 2: The sign-in time is stored in the browser (localStorage) when sign-in succeeds, so every tab ends the session at the same 8-hour mark. It is cleared on sign-out. The idle clock stays per tab, as the brief planned.
- Tier 2: The idle warning's "Sign out" button is an ordinary sign-out ("You have been signed out."). The inactivity message is only for an unanswered warning, and the 8-hour message only for the absolute limit.
- Tier 2: This is the first story to use toasts, so the toast was restyled to the design (bottom-right, 360px, surface background with a severity stripe and icon, "Dismiss message", 6 s) and the old palette-colour debt cleared.

## Story 4 — fix cycle from manual testing (configurable idle timings)

- Your decision while testing: the idle timeout and the warning's countdown are server settings, SESSION_IDLE_TIMEOUT_MINUTES (default 15) and SESSION_INACTIVITY_COUNTDOWN_SECONDS (default 60). They're read on each request, so a restart applies them without a rebuild. The 8-hour limit stays fixed. Recorded in brief note 19 and the design digest's Your Decisions.
- Tier 2: The warning's title names the configured countdown: in seconds up to a minute, then minutes plus any leftover seconds ("1 minute 30 seconds").
- Tier 2: A single bad setting falls back to its own default. Both reset only when the countdown wouldn't be shorter than the timeout.

## Manual test

- Passed on 2026-12-01 (All good).
