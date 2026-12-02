# Template Feedback

## [template] `typecheck:src` fails on stale `.next/types` after a page is deleted
- Symptom: after removing the starter `web/src/app/page.tsx`, `npm run typecheck:src` failed with `.next/types/validator.ts: TS2307 Cannot find module '../../src/app/page.js'` (plus a follow-on TS2344), from route types a previous `next dev` run generated.
- Workaround applied: deleted `web/.next/types` and `web/.next/dev/types` (generated output; `next dev` / `next build` regenerate them), then re-ran the typecheck — it passed.
- Suggested fix: have `tsconfig.precommit.json` exclude `.next/**` (shipping-source typecheck doesn't need generated route types), or have the typecheck script clear `.next/types` first.
- Affected: `web/tsconfig.json` include of `.next/types/**/*.ts` and `.next/dev/types/**/*.ts`; `web/tsconfig.precommit.json`.

## [template] Shadcn CLI fails behind a TLS-inspecting proxy
- Symptom: `(cd web && npx shadcn add dropdown-menu --yes --overwrite)` failed with "Request to https://ui.shadcn.com/r/styles/new-york-v4/dropdown-menu.json failed, reason: unable to get local issuer certificate".
- Workaround applied: re-ran with `NODE_OPTIONS=--use-system-ca` inside the subshell so Node trusts the operating system's certificate store; the install then worked (and, as CLAUDE.md §1 warns, emitted `cn` / `radix-ui` imports and dependencies, which were corrected to `@/lib/utils` / `@radix-ui/react-dropdown-menu`).
- Suggested fix: mention the `NODE_OPTIONS=--use-system-ca` fallback next to the Shadcn CLI command in CLAUDE.md §1 (it also applies to `npm install`).
- Affected: CLAUDE.md §1 (Shadcn CLI instructions).

## security-validator: a layout's sign-in redirect is missed when the path is a constant

- **Where:** `.github/scripts/security-validator.js` → `fileIsSessionGate`
- **What happened:** The `(authenticated)` layout gated on `cookies().has('session')` and then called `redirect(SCREEN_PATHS.signIn)`. The validator only recognises a redirect whose target is a string literal (`'/sign-in'`), or one of the named `require*` helpers, so it reported every page under the group as "Protected page missing session validation" (6 RBAC errors).
- **Workaround:** Moved the check into a `requireSession()` helper, which the validator recognises by name.
- **Suggestion:** Treat `redirect(<identifier>)` together with a `cookies()` presence check as a gate, or resolve simple constant targets.

## [template] Vitest's 5 s default timeout is too short for full-page tests in a whole-suite run
- Symptom: `(cd web && npm test)` failed 9 tests with "Test timed out in 5000ms", among them transaction-approval tests that had passed before. Each took 1–3 s alone but over 5 s when all 13 workers on a 14-core Windows machine ran full-page React Testing Library renders at once. With `--maxWorkers=6` they all passed.
- Workaround applied: set `testTimeout: 15_000` in `web/vitest.config.ts`, with a comment saying why.
- Suggested fix: ship a wider `testTimeout` (or a capped `maxWorkers`) in the template's `vitest.config.ts`, since every screen test renders a whole page.
- Affected: `web/vitest.config.ts`.

## [template] Ad-hoc Playwright runs reuse a stale dev server whose CSS predates later token changes
- Symptom: `(cd web && PLAYWRIGHT_CHANNEL=chrome npm run test:e2e -- <spec>)` failed the axe `color-contrast` check on the side-nav count pill (dark #212529 text on #305264). The dev server already listening on :3000 (reused because `reuseExistingServer` is on for local runs) served a stylesheet with no `--link-foreground` token and no `.text-link-foreground` rule, though `web/src/app/globals.css` defines both and the production build's CSS includes them. The same failure hit the earlier transaction-records specs, so it isn't tied to one story.
- Workaround applied: none. The server on :3000 wasn't started by the agent, so it was left running. The epic-end run uses `E2E_PROD=1` against a fresh production build, which has the rule.
- Suggested fix: for ad-hoc runs, don't reuse a dev server started before the latest source changes (or warn when one is reused), or clear `.next/dev` before starting `next dev`.
- Affected: `web/playwright.config.ts` (`reuseExistingServer`), the Turbopack dev cache under `web/.next/dev`.
