# Transaction Management

An internal staff tool for importing bank-transaction files and vetting the transactions they contain. File Importers upload transaction files, fix validation errors and track each file's processing. Approvers vet the imported transactions from all files and approve or reject them individually or in bulk; a rejection needs one free-text reason, and a decision is final.

| Field | Value |
|---|---|
| Project slug | `transaction-management` |
| Created | 2026-12-01T11:57:07Z |
| Intake source | docs + design (`documentation/requirements-application.md` is the primary spec; two OpenAPI specs; design digest at `generated-docs/design/digest.md`) |
| Backend connectivity | verified (reachability-only) |

---

## Roles & Permissions

**Template:** `custom`

| Permission | File Importer | Approver |
|---|---|---|
| View main dashboard | ✓ | ✓ |

- Every user holds the File Importer role or the Approver role; no other role exists (requirements §1.6).
- Nothing prevents one person from importing a file and also approving its transactions; no segregation-of-duties, amount-threshold or second-approver rule applies (requirements §1.6, BR-10).
- The resource-level access the spec defines (requirements §6.5 Access control) is added to this matrix per epic as stories surface each action.
- `[INFERRED]` The signed-in user's role comes from the auth API's `GET /v1/auth/userinfo` response (`Roles[]` / `RolesString`), and the back-end role names are assumed to be exactly "File Importer" and "Approver" — the auth spec's only example role is "Viewer", so the real names are unconfirmed.

> Permissions extend during BUILD as new stories surface new actions. Additions are recorded here as they come up, with your approval. Removing a permission, or changing who the roles are, stops for you to review.

---

## Authentication

| Field | Value |
|---|---|
| Method | `server-side` |
| Auth login endpoint (if server-side) | `POST http://localhost:10010/v1/auth/login` |
| Auth userinfo endpoint (if server-side) | `GET http://localhost:10010/v1/auth/userinfo` |
| Auth logout endpoint (if server-side) | `POST http://localhost:10010/v1/auth/logout` |
| Custom auth notes (if custom) | — |
| Session mechanism | Browser-managed `session` cookie (HttpOnly, Secure, SameSite=Strict) set by the BffAuthentication login call; every request to both services carries it. Frontend code never holds the token. |
| Signed-in user shape | `Id`, `Email`, `FirstName`, `LastName`, `RolesString`, `Roles[]` (`Id`, `Name`) from userinfo |
| Session timeouts | `[INFERRED]` Idle timeout 15 minutes with a warning 60 seconds before sign-out; absolute timeout 8 hours — carried from requirements §6.6.1, which itself marks these values as inferred |
| Step-up re-authentication | Not in this release (user decision). The auth service has no re-confirmation endpoint; the approve/reject confirmation dialogs are the safeguard. Revisit if the service adds one. |
| Lockout / MFA | No locked-account message in this release (user decision). The sign-in service returns the same generic failure for every case and never reports a lock, so a failed sign-in shows the service's own message plus a hint to contact your system administrator if it keeps happening; add a locked-account message once the service reports locks. No MFA prompt in this release. |

> Auth method is never inferred — the user must confirm explicitly per [authentication-intake.md](.claude/policies/authentication-intake.md).

---

## Data Source & Backend Integration

| Field | Value |
|---|---|
| Data source | `existing-api` |
| Backend status | `running` |
| Mock layer required | no |

### Backend connectivity (when applicable)

Two services. The browser reaches both **through the Next.js app via a same-origin proxy/rewrite**, never directly (user's decision).

| Aspect | TransactionManagement API | BffAuthentication API |
|---|---|---|
| Base URL | `http://localhost:10005/transactions-api` — note the `/transactions-api` path prefix, which the spec's server URL (`http://localhost:10005`) omits; confirmed by the user | `http://localhost:10010` |
| Base-URL env var | `TRANSACTIONS_API_BASE_URL=http://localhost:10005/transactions-api` (server-only; the destination of the same-origin `/transactions-api/*` rewrite) | `AUTH_API_BASE_URL=http://localhost:10010` (server-only; the destination of the same-origin `/v1/auth/*` and `/v1/health` rewrites) |
| Auth scheme | cookie | cookie (issues the `session` cookie) |
| Auth header | `Cookie` (browser-managed). Write operations (approve, reject) also require a `LastChangedUser` header carrying the acting user's name | `Cookie` (browser-managed) |
| Auth value format | `session={opaque-token}` — never held by frontend code | `session={opaque-token}` |
| Credential env vars | none | none |
| Smoke-test endpoint | `GET /v1/transactions` (unauthenticated; 401 scored as reachable) | `GET /v1/health` (200) |
| Smoke-test mode | reachability-only | reachability-only |
| Smoke-test status | verified | verified |
| Smoke-test verified at | 2026-12-01 | 2026-12-01 |
| Smoke-test script | `generated-docs/specs/api-smoke-test.sh` | `generated-docs/specs/api-smoke-test-auth.sh` |
| Smoke-test notes | Reachability only — the credentialed round-trip is deferred to runtime. Attempt 1 without the `/transactions-api` prefix returned 404; attempt 2 with it succeeded. | Reachability only. `POST /v1/auth/login` is never probed (side effects). |
| CORS / proxy notes | No `Access-Control-Allow-Origin` header returned — irrelevant because the browser goes through the same-origin Next.js proxy/rewrite | Same. The spec's server description says HTTPS but the URL is plain http; both services answered on plain http. The `Secure` cookie over `http://localhost` relies on browsers treating localhost as a secure context — verify at runtime. |

### API specs

| Path | Source |
|---|---|
| `documentation/APIDefinition.txt` | user-provided — TransactionManagement, OpenAPI 3.0.3 YAML saved as `.txt`. Its `SessionCookie` description references unversioned `/auth/*` paths; the auth spec's `/v1/auth/*` paths are authoritative. |
| `documentation/AuthenticationAPIDefinition.txt` | user-provided — BffAuthentication, OpenAPI 3.0.3 YAML saved as `.txt` |
| `generated-docs/specs/api-spec.yaml` | generated — canonical merged spec, produced during BUILD |

---

## Compliance

**Applicable domains:** `popia` `[INFERRED]` — keyword triggers in `documentation/`: file upload, user names / email (`LastChangedUser`, `FirstName`, `LastName`, `Email`), and an audit trail of decisions (requirements §6.9). No domain was selected in the intake checklist.
**Region (if Personal data applies):** `ZA` `[INFERRED]` — every sample transaction is in `ZAR`, and the brand palette was extracted from a South African government site (`pic.gov.za`).

### Compliance Requirements

- POPIA purpose statement + consent mechanism, right to erasure via a Profile page, and a privacy-policy link on data-collection forms — reviewed and marked not applicable to this internal staff tool (user decision, 2026-12-01): the only personal data touched is the signed-in staff member's own name/email, held by the separate sign-in service, and user administration is out of scope (requirements §1.5).
- `[INFERRED]` Personal data encrypted at rest and in transit — standard POPIA obligation; both services currently answer on plain http in local development.
- `[INFERRED]` PCI-DSS not applied — the sources mention debit/credit transaction types and payment descriptions, but the app handles bank-account transactions, never card data (no PAN, CVV or card entry).
- The spec states that data-protection masking, visibility restriction and retention are out of scope (requirements §1.5), and that no on-screen masking of account numbers and no restriction on viewing payment descriptions is required in this release (requirements §6.6.4). Account numbers are shown unmasked.
- Each transaction's latest decision (Status, UserNote, LastChangedUser, LastChangedDate) is visible to the Approver as the audit trail; only the latest change is kept (requirements §6.9).

---

## Styling & Branding

| Field | Value |
|---|---|
| Primary brand color | `#629BBA` (light and dark) — on-primary text `#12171A` |
| Accent / secondary | Accent `#305264` (dark `#496B7E`); Secondary `#4B585F` (dark `#333F46`) — on-accent / on-secondary text `#F5F9FB` |
| Background (light) | `#FFFFFF` |
| Background (dark, if applicable) | `#0A1014` |
| Surface | `#F0F4F7` (dark `#141C20`) |
| Text / Text muted | `#212529` / `#4F575B` (dark `#E9EFF3` / `#99A0A4`) |
| Status colours | Success `#15803D`; Warning `#B45309`; Error `#B91C1C` (dark `#C42A26`); Info `#0369A1` (dark `#0A6CA4`) — on-status text `#F5F9FB` |
| Brand (identity only) | `#629BBA` — header / logo strip / brand mark / empty state only; never a button, link, badge, focus ring or text |
| Font family (headings) | Inter, sans-serif — weight 600 (the design system calls Inter an interim font fallback, not the brand's own face) |
| Font family (body) | Inter, sans-serif — weight 400 |
| Theme | `[INFERRED]` light only — the prototype is light only (`color-scheme: light`); the design system also defines a dark token set, but dark mode is not confirmed in scope |
| Source | design digest palette (`documentation/design-system.html` token source; the prototype's light tokens match it exactly) |

> Component-specific styling (button radii, card shadows, etc.) emerges during BUILD. This section captures only palette intent and typography per [styling-centralisation.md](.claude/policies/styling-centralisation.md).

---

## Baseline NFRs

- **NFR-base-1:** Accessibility — WCAG 2.1 Level AA baseline. `[INFERRED]` template baseline; the spec names no accessibility standard (requirements §6.6.5), but the design system states all text/background pairs pass AA.
- **NFR-base-2:** Performance — First Contentful Paint < 2.5s on a mid-tier mobile network. `[INFERRED]` template baseline; the spec's own (inferred) budgets are TTI ≤ 3.0 s p95, meaningful content ≤ 1.5 s p95, initial bundle ≤ 300 KB gzipped (requirements §6.6.2).
- **NFR-base-3:** Responsive design — mobile (≥360px) / tablet (≥768px) / desktop (≥1280px) breakpoints. `[INFERRED]` template baseline; the design is a desktop staff tool whose nav and content wrap on narrow widths.
- **NFR-base-4:** Browser support — latest two versions of Chrome / Edge / Firefox / Safari. `[INFERRED]` template baseline; no browser list in the sources.
- **NFR-base-5:** Error UX — user-visible error states with retry affordance for all async operations. `[INFERRED]` template baseline; consistent with the spec's edge, empty and error states (requirements §6.4.5).
- **NFR-base-6:** Same-origin Next.js proxy/rewrite required — the browser reaches both the TransactionManagement API and the BffAuthentication API through the Next.js app, never directly, so the `session` cookie and CORS stay same-origin.

---

## Design Source

| Field | Value |
|---|---|
| Digest | `generated-docs/design/digest.md` |
| Palette source | `documentation/design-system.html` (colour, type and effect tokens; light primary/background/text extracted from the brand site, the rest system-derived); the prototype's own token block matches the light set |
| Read from | `documentation/Requirements Prototype.html` (self-unpacking bundle, decoded), `documentation/design-system.html`, `documentation/requirements-application.md`, `documentation/APIDefinition.txt`, `documentation/AuthenticationAPIDefinition.txt`, `documentation/transactions_2026-04-15.csv` |
| Attached files | No image, logo or icon files (the header brand mark is an empty placeholder square); Inter font embedded in both HTML files; `documentation/transactions_2026-04-15.csv` (20-row sample upload file) |

### Screens

| Screen | Key details |
|---|---|
| App shell | Brand-colour top bar with app name, user name + role label and initials avatar; role-specific left nav (File Importer: Files; Approver: Transactions with awaiting-decision count badge, Transaction records, File log) |
| Files (File Importer) / File log (Approver) | Upload card (File Importer only), sortable paged file log, and a File details panel with processing steps and validation results (File Importer only); Approver sees a read-only list |
| Transactions (Approver) | Reference/Description filters, selection bar with Approve / Reject, sortable paged table with status badges and last-change details; decided rows not selectable |
| Transaction records | View-only list with the same filters, row selection and "Export to CSV"; page-level horizontal scroll; defined CSV format |
| Approve confirmation (dialog) | Names every selected transaction; Cancel holds focus; applies the decision one transaction at a time |
| Reject confirmation (dialog) | As Approve plus a required "Rejection reason" text area recorded on every selected transaction |
| Idle sign-out warning (dialog) | Shown 60 seconds before idle sign-out; "Stay signed in" / "Sign out" |
| Permission denied | Shown in place of a screen the role can't use; names the required role; "Go to Files" |
| Shared list, feedback and component behaviour | Footer pager on every list (5/10/20/50, default 20), single-column sort, toasts, inline alerts, text-plus-colour status badges |

> The app is **rebuilt in our stack** (Shadcn + design tokens) to match the design as described in the digest — not copied from any source markup. Prototype constructs that must NOT carry forward to production — placeholder/fake data, remote CDN icons, placeholder handlers, inline styles — are listed in the digest's "Translate, Don't Copy" section and flagged in the per-epic brief.md "Notes & Caveats" when an epic touches that screen.
