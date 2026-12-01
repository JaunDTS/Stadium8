# Architecture & Reuse Registry
> One line per durable thing. Edit the line when it changes; delete it when the thing is gone.
> No story narrative, no dates, no rationale.

## Shared utilities & components
| Export | Location | Capability |
|---|---|---|
| `apiClient`, `get`, `post`, `put`, `del` | `web/src/lib/api/client.ts` | Fetch wrapper; sends `/v1/auth/*` and `/v1/health` to the sign-in service's same-origin path and every other endpoint to `/transactions-api`; throws `APIError` |
| Endpoint functions (`loginUser`, `logoutUser`, `getUserInfo`, …) | `web/src/lib/api/endpoints.ts` | Typed wrappers for both OpenAPI specs (types in `web/src/types/api-generated.ts`) |
| `isAPIError`, `statusCodeOf`, `UNAUTHORIZED_DEFAULT_DETAIL` | `web/src/lib/api/error-messages.ts` | Narrow a rejection to `APIError`, read its status, tell the client's substituted 401 wording from a real service message |
| `appRoleOf`, `landingPathFor`, `displayNameOf`, `initialsOf`, `APP_ROLES`, `SCREEN_PATHS`, `SESSION_COOKIE_NAME` | `web/src/lib/auth/signed-in-user.ts` | Role (File Importer / Approver) from userinfo, each role's first screen, header name (Email fallback) and initials, screen addresses |
| `ScreenName`, `screensFor`, `landingScreenFor`, `pathOfScreen`, `roleRequiredFor`, `canUseScreen`, `screenAtPath`, `isPathOfScreen` | `web/src/lib/auth/signed-in-user.ts` | Screen-access table (BR2): each screen's address and allowed role, each role's nav screens in order, which screen an address belongs to |
| `requireSession` | `web/src/lib/auth/require-session.ts` | Server-side gate called by the `(authenticated)` layout: redirects to `/sign-in` when the `session` cookie is absent (never reads its value) |
| `AppFrame` | `web/src/components/app-shell/AppFrame.tsx` | Client frame for every signed-in screen: userinfo session check (401 → `/sign-in`), top bar, side nav, `main` landmark, no-role message (with Sign out), retry on a failed check, permission-denied panel in place of a screen the role can't use, reload on back/forward-cache restore |
| `SideNav` | `web/src/components/app-shell/SideNav.tsx` | `navigation` "Main": role eyebrow + one link per screen the role can use, current one `aria-current="page"`; nav label is a `flex-1` span so a trailing badge fits |
| `PermissionDenied` | `web/src/components/app-shell/PermissionDenied.tsx` | Panel naming the screen, its required role, the user's role, the administrator line, and a "Go to {first screen}" link |
| `TopBar` | `web/src/components/app-shell/TopBar.tsx` | Brand `banner` with app name; with `user`, adds name, role label and the `UserMenu` |
| `UserMenu` | `web/src/components/app-shell/UserMenu.tsx` | Initials avatar button ("Open user menu") opening a menu with the email and "Sign out"; failed sign-out shows `SignOutFailedAlert` beneath it |
| `signOut`, `endSession`, `leaveAppForSignIn`, `signedOutPathFor`, `signOutNoticeFor`, `SignOutReason`, `SIGN_OUT_REASON_PARAM` | `web/src/lib/auth/sign-out.ts` | The one sign-out routine (BR7): POST logout and wait (401 counts as already signed out), forget the sign-in time, then full-page `replace` to `/sign-in?signedOut=<reason>`; reasons `user` / `inactive` / `time-limit` → sign-in notice text |
| `recordSignInTime`, `signInTimeOrNow`, `forgetSignInTime`, `sessionTimingStateAt`, `SessionIdleSettings`, `DEFAULT_SESSION_IDLE_SETTINGS`, `ABSOLUTE_SIGN_OUT_AFTER_MS`, `USER_ACTIVITY_EVENTS` | `web/src/lib/auth/session-timing.ts` | Browser-only session clocks: idle warning one countdown before the idle timeout (defaults 15 min / 60 s, overridable per call), fixed 8 h absolute sign-out; sign-in time kept in `localStorage` (shared by tabs) |
| `parseSessionIdleSettings`, `readSessionIdleSettings` | `web/src/lib/auth/session-idle-settings.ts` | Server-only: reads `SESSION_IDLE_TIMEOUT_MINUTES` / `SESSION_INACTIVITY_COUNTDOWN_SECONDS` at request time; positive whole numbers, per-value default fallback, both defaults when the countdown isn't shorter than the timeout |
| `SessionTimingGuard` | `web/src/components/session/SessionTimingGuard.tsx` | Mounted by the `(authenticated)` layout with `idleSettings`: per-tab idle clock from user input, opens `IdleWarningDialog`, "Stay signed in" toast, runs `signOut('inactive' / 'time-limit')` with retry |
| `IdleWarningDialog` | `web/src/components/session/IdleWarningDialog.tsx` | The idle warning alert dialog (`open`, `countdownSeconds` default 60, `onStaySignedIn`, `onSignOut`): title states the countdown in seconds (≤ 60) or minutes + seconds, "Stay signed in" focused, Escape = stay, optional sign-out failure alert |
| `AlertDialog` family | `web/src/components/ui/alert-dialog.tsx` | Shadcn alert dialog (focus trap, focus restore, `role="alertdialog"`) |
| `useToast` / `ToastProvider`, `ToastContainer`, `Toast` | `web/src/contexts/ToastContext.tsx`, `web/src/components/toast/` | App-wide toasts (provider + container in the root layout): bottom-right, 360px, surface fill with severity stripe and icon, "Dismiss message", 6 s auto-dismiss |
| `useSignOut` | `web/src/components/app-shell/useSignOut.ts` | Hook over `signOut` for a control: ignores repeat requests while running, exposes `isSigningOut` / `signOutFailed` |
| `SignOutFailedAlert` | `web/src/components/app-shell/SignOutFailedAlert.tsx` | Inline "We couldn't sign you out…" error with a "Try again" button |
| `SignOutNotice` | `web/src/components/app-shell/SignOutNotice.tsx` | Sign-in screen `status` notice for the `signedOut` reason (render inside `Suspense`; it reads search params) |
| `useSignedInUser` / `SignedInUserProvider` | `web/src/components/app-shell/SignedInUserContext.tsx` | The signed-in `UserInfoRead` for any screen inside `AppFrame` (e.g. the acting-user name) |
| `Alert` (`variant="destructive"`) | `web/src/components/ui/alert.tsx` | The design's inline error alert: tint, border with 4px left stripe, normal text colour |

## Conventions
- The browser only calls same-origin paths; `web/next.config.ts` rewrites `/v1/auth/*` + `/v1/health` → `AUTH_API_BASE_URL` and `/transactions-api/*` → `TRANSACTIONS_API_BASE_URL` (server-side env vars, never `NEXT_PUBLIC_*`).
- Runtime settings the browser needs are server env vars read by a server component during a dynamic render and passed down as props (e.g. the idle settings from the `(authenticated)` layout), never `NEXT_PUBLIC_*`, so a restart changes them without a rebuild. New ones are documented in `web/.env.example`.
- Signed-in screens live under `web/src/app/(authenticated)/`: its server layout redirects to `/sign-in` when no `session` cookie is present (value never read), then `AppFrame` confirms the session. Screens render their content only — `AppFrame` owns the `main` landmark.
- Role guarding is central: `AppFrame` maps the address to a screen (`screenAtPath`) and swaps in `PermissionDenied` when the role can't use it, so screens don't guard themselves. A new role-guarded screen is added to the screen-access table in `signed-in-user.ts`.
- Every sign-out (menu, no-role message, idle dialog, timeouts) goes through `signOut(reason)` / `useSignOut`; a new reason is a new entry in `SIGN_OUT_NOTICES` in `sign-out.ts`, which the sign-in screen's `SignOutNotice` then shows. `AppFrame` reloads a page restored from the back/forward cache so Back re-checks the session.
- Icons are `lucide-react` components (bundled locally, `aria-hidden` when decorative).
- Tokens (light theme only, no `.dark` block): `brand` is for identity surfaces only (top bar, brand mark, empty states); the brand Accent is `link`; Shadcn's `accent` is the subtle hover wash; the focus `ring` is the Accent colour; status colours are `success` / `warning` / `info` / `destructive`, each with a `-foreground`, plus `destructive-tint` for alert fills.
- Type scale follows the design system (`text-sm` = 13px body); Inter is loaded once in the root layout through `next/font/google` (`--font-inter`).

## Cross-epic debt
- `/files`, `/file-log`, `/transactions` and `/transaction-records` are placeholder pages until the file-upload-and-file-log, transaction-approval and transaction-records-export epics build them.
- AppFrame checks the session (userinfo) only when it mounts, and client-side navigation doesn't re-run it. A session ended elsewhere keeps showing signed-in screens until the next API call returns 401. Later epics' data calls must treat a 401 as "go to sign-in" (route it through `signOut`'s sign-in redirect), so the gap closes on the first fetch.
- When a back-end service is down, the same-origin proxy answers 500, not a network error, so the sign-in screen shows "Sign-in is unavailable right now" rather than "We couldn't reach the sign-in service". Decide whether proxy 500/502/504 should count as unreachable.
- The Dockerfile's `AUTH_API_BASE_URL` / `TRANSACTIONS_API_BASE_URL` build args default to localhost, so an image built without them proxies to the container itself. Pass both when building a deployable image.
