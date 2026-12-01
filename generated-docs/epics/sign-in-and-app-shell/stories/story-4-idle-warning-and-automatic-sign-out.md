# Story 4: Idle warning and automatic sign-out

| Field | Value |
|---|---|
| Epic | sign-in-and-app-shell (Sign-in and app frame) |
| Slug | story-4-idle-warning-and-automatic-sign-out |
| Requirement IDs | R10, R11, R12, BR7, BR8, BR9, NFR2 (brief-local numbering) |
| Roles | File Importer, Approver |
| Route | /files |
| Target file | web/src/app/(authenticated)/layout.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

After 14 minutes without activity a "You'll be signed out in 60 seconds" warning appears, letting you stay signed in or sign out; doing nothing signs you out. Everyone is also signed out 8 hours after signing in, whatever they're doing.

## Summary (technical)

Adds a session-timing guard mounted in the (authenticated) layout that tracks sign-in time and last activity (pointer, keyboard, scroll, touch; per tab) in the browser only. At 14 minutes idle it opens the Idle sign-out warning alert dialog (Shadcn AlertDialog; title, body, ghost "Sign out", primary "Stay signed in" focused, focus trapped and restored on close). "Stay signed in" closes it, restarts the idle clock and shows the toast "You are still signed in."; "Sign out" or 60 more idle seconds run Story 3's sign-out routine; 8 hours after sign-in the same routine runs regardless of activity, and staying signed in never extends that limit. The sign-in screen's notice says the user was signed out for inactivity or time limit.

## Acceptance criteria

- **AC-1** (vitest): The idle warning shows "You'll be signed out in 60 seconds", "You've been inactive for a while. Stay signed in to keep working.", and "Sign out" / "Stay signed in" buttons, with "Stay signed in" focused and focus kept inside the dialog while it's open
- **AC-2** (playwright): The warning appears after 14 minutes without activity, and activity before then keeps it from appearing
- **AC-3** (playwright): Choosing "Stay signed in" closes the warning, shows "You are still signed in." and restarts the 14-minute idle clock
- **AC-4** (playwright): Choosing "Sign out" in the warning signs the user out and lands them on the sign-in screen
- **AC-5** (playwright): With no response for 60 seconds after the warning appears, the user is signed out and lands on the sign-in screen
- **AC-6** (playwright): 8 hours after sign-in the user is signed out regardless of activity, even if they chose "Stay signed in" along the way

## Manual test checklist

- Leave the app untouched for 14 minutes → a "You'll be signed out in 60 seconds" warning appears with "Stay signed in" highlighted
- Click "Stay signed in" → the warning closes and you see "You are still signed in."
- Let the warning appear again and click "Sign out" → you land on the sign-in page
- Let the warning appear and do nothing for 60 seconds → you're signed out and land on the sign-in page
- While the warning is open, press Tab several times → focus stays on the warning's buttons

## Resolved design choices (user-approved, 2026-12-01)

- **Sign-out reason on the sign-in screen** (orchestrator default, shown to the user): after an idle sign-out, "You were signed out because you were inactive."; after the 8-hour limit, "You were signed out because your session reached its 8-hour limit."
