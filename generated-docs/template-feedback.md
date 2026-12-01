# Template Feedback

## [template] `typecheck:src` fails on stale `.next/types` after a page is deleted
- Symptom: after removing the starter `web/src/app/page.tsx`, `npm run typecheck:src` failed with `.next/types/validator.ts: TS2307 Cannot find module '../../src/app/page.js'` (plus a follow-on TS2344), from route types a previous `next dev` run generated.
- Workaround applied: deleted `web/.next/types` and `web/.next/dev/types` (generated output; `next dev` / `next build` regenerate them), then re-ran the typecheck — it passed.
- Suggested fix: have `tsconfig.precommit.json` exclude `.next/**` (shipping-source typecheck doesn't need generated route types), or have the typecheck script clear `.next/types` first.
- Affected: `web/tsconfig.json` include of `.next/types/**/*.ts` and `.next/dev/types/**/*.ts`; `web/tsconfig.precommit.json`.
