# Story 3: Sign out

| Field | Value |
|---|---|
| Epic | sign-in-and-app-shell (Sign-in and app frame) |
| Slug | story-3-sign-out |
| Requirement IDs | R4, R5, BR7 (brief-local numbering) |
| Roles | File Importer, Approver |
| Route | /files |
| Target file | web/src/app/(authenticated)/layout.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

A Sign out control in the top bar ends your session and returns you to the sign-in screen. Once signed out, the browser's Back button and any screen address lead back to sign-in, not into the app.

## Summary (technical)

Adds a user menu to the top bar, opened by clicking the initials avatar (Shadcn DropdownMenu), whose items show the user's email (muted) and a "Sign out" action — see Resolved design choices. Adds a shared sign-out routine (reused by the idle and 8-hour sign-outs in Story 4) that calls POST /v1/auth/logout, waits for and branches on the response, clears the session, and navigates to the sign-in screen with a signed-out notice. A failed logout keeps the user in the app with an error and a retry. Protected pages are served so a Back navigation after sign-out re-checks the session rather than showing a cached page.

## Acceptance criteria

- **AC-1** (playwright): Choosing Sign out (from the menu under the user's initials in the top bar) ends the session and lands the user on the sign-in screen with a "You have been signed out." notice
- **AC-2** (vitest): If the sign-in service doesn't confirm the sign-out, the user stays in the app and sees an error with a way to try again
- **AC-3** (playwright): After signing out, pressing the browser Back button returns the user to the sign-in screen, not the previously viewed screen
- **AC-4** (playwright): After signing out, opening any screen address leads to the sign-in screen

## Manual test checklist

- Click your initials in the top bar, then Sign out → you land on the sign-in page and see "You have been signed out."
- Sign in, sign out, then press the browser Back button → you're sent to sign-in, not back into the app
- After signing out, type the Files address into the address bar → you land on the sign-in page

## Resolved design choices (user-approved, 2026-12-01)

- **Sign out placement (user chose this over the recommended standalone button):** a menu that opens when the user clicks their initials avatar in the top bar. The menu shows their email (muted, non-interactive) and a "Sign out" item. The avatar trigger must be a keyboard-operable button with an accessible name (e.g. "Open user menu").
- **Sign-out notice** (orchestrator default, shown to the user): the sign-in screen shows "You have been signed out." after the user chooses Sign out. Story 4 adds the inactivity / 8-hour variants.
