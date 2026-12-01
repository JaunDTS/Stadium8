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
| `AppFrame` | `web/src/components/app-shell/AppFrame.tsx` | Client frame for every signed-in screen: userinfo session check (401 → `/sign-in`), top bar, side nav, `main` landmark, no-role message, retry on a failed check, permission-denied panel in place of a screen the role can't use |
| `SideNav` | `web/src/components/app-shell/SideNav.tsx` | `navigation` "Main": role eyebrow + one link per screen the role can use, current one `aria-current="page"`; nav label is a `flex-1` span so a trailing badge fits |
| `PermissionDenied` | `web/src/components/app-shell/PermissionDenied.tsx` | Panel naming the screen, its required role, the user's role, the administrator line, and a "Go to {first screen}" link |
| `TopBar` | `web/src/components/app-shell/TopBar.tsx` | Brand `banner` with app name; with `user`, adds name, role label and initials avatar |
| `useSignedInUser` / `SignedInUserProvider` | `web/src/components/app-shell/SignedInUserContext.tsx` | The signed-in `UserInfoRead` for any screen inside `AppFrame` (e.g. the acting-user name) |
| `Alert` (`variant="destructive"`) | `web/src/components/ui/alert.tsx` | The design's inline error alert: tint, border with 4px left stripe, normal text colour |

## Conventions
- The browser only calls same-origin paths; `web/next.config.ts` rewrites `/v1/auth/*` + `/v1/health` → `AUTH_API_BASE_URL` and `/transactions-api/*` → `TRANSACTIONS_API_BASE_URL` (server-side env vars, never `NEXT_PUBLIC_*`).
- Signed-in screens live under `web/src/app/(authenticated)/`: its server layout redirects to `/sign-in` when no `session` cookie is present (value never read), then `AppFrame` confirms the session. Screens render their content only — `AppFrame` owns the `main` landmark.
- Role guarding is central: `AppFrame` maps the address to a screen (`screenAtPath`) and swaps in `PermissionDenied` when the role can't use it, so screens don't guard themselves. A new role-guarded screen is added to the screen-access table in `signed-in-user.ts`.
- Icons are `lucide-react` components (bundled locally, `aria-hidden` when decorative).
- Tokens (light theme only, no `.dark` block): `brand` is for identity surfaces only (top bar, brand mark, empty states); the brand Accent is `link`; Shadcn's `accent` is the subtle hover wash; the focus `ring` is the Accent colour; status colours are `success` / `warning` / `info` / `destructive`, each with a `-foreground`, plus `destructive-tint` for alert fills.
- Type scale follows the design system (`text-sm` = 13px body); Inter is loaded once in the root layout through `next/font/google` (`--font-inter`).

## Cross-epic debt
- Toast colours in `web/src/types/toast.ts` still use Tailwind palette utilities (`bg-green-50` etc.); move them to the status tokens when toasts are first used.
- `/files`, `/file-log`, `/transactions` and `/transaction-records` are placeholder pages until the file-upload-and-file-log, transaction-approval and transaction-records-export epics build them.
