# Requirements: Transaction Management

**Domain:** Financial transaction management **Target:** application **Created:** 2026-12-01 **Status:** final **Last finalised at:** 2026-12-01T08:54:37Z

## Export provenance

| Field | Value |
| --- | --- |
| Source document | `generated-docs/requirements/requirements-prototype.md` |
| Source sha256 | 182fb1a03018e92ed3e6d337b714b4dae76b0cec9aab12d44b57c3e6572d4dc4 |
| Source status / last finalised at | final / 2026-12-01T08:54:37Z |
| Exported at | 2026-12-01T10:56:40Z |
| Produced by | `/export-requirements` — re-projection of the prototype-target document to the application audience. The re-projection improvises nothing: every net-new byte it adds is either mechanical (paths, hash, timestamp) or a fixed literal. Before re-projection, the source's consultant-approved amendments were folded into the body; folded wording comes from those amendments, reshaped to fit its row or bullet — see `Amendments folded`. |
| Input recovery | none — this export adds no facts beyond the source document and its consultant-approved amendments. Cells tagged `[SRC: C-NNN]` are input-grounded and grounding-verified. Cells tagged `[SRC: <filename>]` carry folded amendment content. Untagged cells were consultant-resolved, filled deterministically from framework standard rules, or domain-defaulted, and carry no input citation. |
| Amendments folded | 3 amendment(s) from amendments-2026-12-01.md, amendments-2026-12-01-2.md, amendments-2026-12-01-3.md folded into the body before re-projection (folded 2; quote-mismatch-folded 0; absorbed-by-chain 1; collision-loser 0; spread edits 0). Requirement IDs minted by the fold: UI-23, UI-24. Minted IDs are export-local and absent from the source document. |
| Known residue | none — no prototype-mode framing survived the projection. |
| Gate outcome | accepted |
| Citation legend | `[SRC: C-NNN]` = input-grounded claim; resolves against `generated-docs/requirements/draft-claims.ndjson` (verbatim source quotes) — include that file in any handoff bundle. `Supports/Enables/Enforces/Serves → §…` in §6.1 Rationale = derived cross-reference into the named section of this document. `[SRC: <filename>]` = content folded from a consultant-approved amendment recorded in the named `documentation/` file, or a line edited to agree with one. It is consultant-approved, but it did not pass input-grounding verification and does not resolve against `draft-claims.ndjson`. |
| Backend contract pointers | §6.10 uses the placeholder base `../backend/requirements.md` until a backend requirements document exists — rebind the base path on handoff. One pointer per operation; this document never restates the contract. |

## In plain terms

**What we found**

- Transaction Management lets File Importers upload transaction files, fix validation errors and track each file's processing.
- Approvers vet the imported transactions from all files and approve or reject them individually or in bulk; a rejection needs one free-text reason, and a decision is final.
- Only two roles exist; the Approver also sees the file log without processing steps and uses the view-only transaction-record list.

**What it means for you**

- The back-end's File status values are not enumerated, so the file log shows each status as the back-end returns it.

---

## Contents

- [1. Application context](#1-application-context)
- [1.5 Scope](#15-scope)
- [1.6 Assumptions & dependencies](#16-assumptions-dependencies)
- [1.7 Architectural implications](#17-architectural-implications)
- [1.8 Application character](#18-application-character)
- [2. Domain model](#2-domain-model)
  - [2.1 Concepts](#21-concepts)
  - [2.2 Relationships](#22-relationships)
  - [2.3 Aggregates & lifecycles](#23-aggregates-lifecycles)
    - [File](#file)
    - [Transaction](#transaction)
  - [2.4 Diagram (optional)](#24-diagram-optional)
  - [2.5 State-transition matrix](#25-state-transition-matrix)
    - [Transaction](#transaction-1)
- [3. Target users](#3-target-users)
  - [File Importer](#file-importer)
  - [Approver](#approver)
- [4. User goals & stories](#4-user-goals-stories)
  - [4.1 Goals catalogue](#41-goals-catalogue)
  - [4.2 Stories by persona](#42-stories-by-persona)
    - [File Importer](#file-importer-1)
    - [Approver](#approver-1)
- [5. Task flows](#5-task-flows)
  - [Flow: Upload a file and review its validation results](#flow-upload-a-file-and-review-its-validation-results)
  - [Flow: Review the file log](#flow-review-the-file-log)
  - [Flow: Approve or reject transactions](#flow-approve-or-reject-transactions)
  - [Flow: View transaction records](#flow-view-transaction-records)
- [6. Requirements](#6-requirements)
  - [6.1 Functional](#61-functional)
  - [6.2 Business rules](#62-business-rules)
  - [6.3 Validation rules](#63-validation-rules)
  - [6.4 UI feature needs](#64-ui-feature-needs)
    - [6.4.5 Edge, empty & error states](#645-edge-empty-error-states)
  - [6.5 Access control (RBAC)](#65-access-control-rbac)
  - [6.6 Non-functional (FE-only)](#66-non-functional-fe-only)
    - [6.6.1 Session UX](#661-session-ux)
    - [6.6.2 Frontend performance budgets](#662-frontend-performance-budgets)
    - [6.6.4 Compliance UI behaviour](#664-compliance-ui-behaviour)
    - [6.6.5 Accessibility](#665-accessibility)
  - [6.9 Audit-trail UI feature](#69-audit-trail-ui-feature)
  - [6.10 Consumed backend contracts](#610-consumed-backend-contracts)
    - [Under `target = application`](#under-target-application)
- [7. Data shapes consumed by the FE](#7-data-shapes-consumed-by-the-fe)
  - [Shape: File [SRC: C-220]](#shape-file-src-c-220)
  - [Shape: File processing step [SRC: C-234]](#shape-file-processing-step-src-c-234)
  - [Shape: Validation result [SRC: C-240]](#shape-validation-result-src-c-240)
  - [Shape: Transaction [SRC: C-250]](#shape-transaction-src-c-250)
- [9. Key terminology](#9-key-terminology)
- [10. Volumes](#10-volumes)
- [For downstream use](#for-downstream-use)

---

## 1. Application context

**Name:** Transaction Management [SRC: C-001]

**Purpose / business value:** File Importers import transaction files, and Approvers vet the imported transactions and approve or reject them. [SRC: C-002]

**Domain:** Financial transaction management — imported bank-account transactions, each with an amount, a transaction type and a currency. [SRC: C-003]

**Business goal:** Every uploaded file is successfully imported, and every imported transaction is vetted. [SRC: C-004]

---

## 1.5 Scope

| Bucket | Items |
| --- | --- |
| In | File upload with a back-end duplicate-file check [SRC: C-005], validation-results review for an uploaded file [SRC: C-006], file log with each file's processing steps [SRC: C-007], re-upload of rectified files [SRC: C-008], cross-file transaction list filtered on Reference and Description [SRC: C-009], bulk approval and rejection at transaction level with a free-text rejection reason [SRC: C-010], view-only transaction-record list with the same filters [SRC: C-011], transaction export of selected transaction records to a single CSV file from the view-only transaction-record list [SRC: amendments-2026-12-01-3.md] |
| Out | User and role administration [SRC: C-012], file-setting and file-location configuration, file cancellation, retry validation, original and bulk-error file downloads, process definitions [SRC: C-013], file-level approval or rejection [SRC: C-015], the method of rectifying a file and the fate of the original file on re-upload [SRC: C-016], data-protection masking, visibility restriction and retention [SRC: C-017], conformance to a named accessibility standard [SRC: C-018], approval-authority rules such as segregation of duties, amount thresholds and second approvers [SRC: C-019], the display format for transaction type and dates [SRC: C-020], delivery constraints and an open-issues list [SRC: C-021] |
| Deferred | None identified |

---

## 1.6 Assumptions & dependencies

> Abstract services, persona prerequisites, environment assumptions. Cells name capability categories, never a product or vendor. Omitted entirely when nothing applies (§0.1 content-conditional).

| Kind | Statement | Source |
| --- | --- | --- |
| Abstract service dependency | A back-end validates uploaded files, detects duplicate files and duplicate References, and records decisions. [SRC: C-022] | stated |
| Abstract service dependency | An authentication service sets a session cookie at sign-in, and every request carries it. [SRC: C-023] | stated |
| Persona prerequisite | Every user holds the File Importer role or the Approver role; no other role exists. [SRC: C-024] | stated |
| Persona prerequisite | Nothing prevents one person from importing a file and also approving its transactions. [SRC: C-025] | stated |
| Environment assumption | Every uploaded file follows the single supported transactions-file layout. [SRC: C-026] | stated |

---

## 1.7 Architectural implications

> **Application-build guidance.** Capability categories derived by the drafter from §6 functional requirements + §10 volumes + §6.7 reporting needs, against an inline catalogue of ≤15 categories (see `framework/agents/requirements-drafter.md > derive-architectural-implications`). Drafter seeds every row as a non-blocking suggestion; resolver Q&A refines. Recommendation column is **optional** and **non-deterministic** — a stack choice belongs in the code-generation step, not here.

| Capability category | Driving requirement(s) | Recommendation (optional) |
| --- | --- | --- |
| Client-side state management | → §6.1 F-12 "Approver can select one or many transactions" |  |
| Client-side search / filtering | → §6.1 F-10 "Approver can filter transactions on Reference"; → §6.1 F-11 "Approver can filter transactions on Description" |  |
| File upload / binary blob handling | → §6.1 F-01 "File Importer can choose a transactions file" | binary blob storage tier required |
| Multi-tab / multi-window sync | → §10 "Concurrency"; → §6.1 F-15 "The system reports each transaction that fails" |  |
| Audit-trail viewer | → §6.1 F-17 "A user can see each transaction's latest decision details" |  |
| Role-conditional rendering | → §6.1 F-13 "Approver can approve the selected transactions" |  |

---

## 1.8 Application character

> The persona/voice of the application's **own user-facing copy** — notifications, error messages, validation messages, confirmations, empty states. Governs tone and phrasing only; what feedback exists, when it appears, and how it is structured remain governed by the standard feedback rules and the design pipelines. This is the application's voice toward its end users — not an agent character, and not a §3 persona.

**Selected character:** Precise operations assistant — reports each outcome plainly and names the next step.
**Tone attributes:** precise, calm, factual, brief

| Copy surface | Guidance | Example |
| --- | --- | --- |
| Notifications | State the outcome and the count first. | "4 transactions approved." |
| Errors | Name what failed and repeat the back-end's reason unchanged. | "Upload failed: this file has already been imported." |
| Validation | Name the missing input and the fix in one sentence. | "Enter a rejection reason." |
| Confirmations | Name the action and the affected transactions. | "Reject 3 selected transactions?" |
| Empty states | Say what is missing and what to do next. | "No files uploaded yet. Upload a transactions file to start." |

---

## 2. Domain model

> The BA's framing of the business domain in **ubiquitous language**, implementation-free.

### 2.1 Concepts

| Concept | Persistence | Definition (ubiquitous language) |
| --- | --- | --- |
| File | persistent | A File is one uploaded transactions document in the single supported layout; the back-end imports its records as Transactions. [SRC: C-027] |
| File processing step | persistent | A File processing step is one processing activity the back-end runs on a File, with its decision result and start and end times. [SRC: C-028] |
| Validation result | persistent | A Validation result is the back-end's outcome for one File record that failed validation, with the reason it is invalid. [SRC: C-029] |
| Transaction | persistent | A Transaction is one financial entry imported from a File record and decided individually by an Approver. [SRC: C-030] |
| Decision | policy | A Decision is an Approver's final approval or rejection of one Transaction; it cannot be changed once made. [SRC: C-031] |
| Rejection reason | policy | A Rejection reason is the mandatory free-text explanation an Approver enters when rejecting a Transaction. [SRC: C-032] |

### 2.2 Relationships

- File **is processed in** File processing step [1:*]
- File **yields** Validation result [1:*, one per record that fails validation]
- File **contributes** Transaction [1:*]
- Decision **settles** Transaction [0..1:1]
- Rejection reason **justifies** Decision [1:1, rejections only]

### 2.3 Aggregates & lifecycles

#### File

| Field | Value |
| --- | --- |
| Member concepts | File, File processing step, Validation result |
| Lifecycle states | The back-end sets each File's status, and the frontend shows it as returned; the inputs do not enumerate the values. |
| Key invariants | (1) The back-end checks every uploaded File for duplicates at file level. (2) The back-end validates each record by its transaction type and records IsValid and InvalidReason. (3) The back-end detects a Transaction whose Reference already exists. |

#### Transaction

| Field | Value |
| --- | --- |
| Member concepts | Transaction, Decision, Rejection reason |
| Lifecycle states | Imported → Approved / Rejected |
| Key invariants | (1) Once Approved or Rejected, a Transaction's status cannot change. (2) Every rejection carries a Rejection reason. (3) When several Approvers act on one Transaction, the first action wins. (4) Decisions apply to single Transactions, never to a whole File. (5) No approval-authority restriction applies: the person who imported a File can approve its Transactions. |

### 2.4 Diagram (optional)

```mermaid
classDiagram
    class File
    File : +CurrentFileName
    File : +CurrentStatus
    File : +RecordCount
    class FileProcessingStep["File processing step"]
    FileProcessingStep : +ActivityName
    FileProcessingStep : +DecisionResult
    class ValidationResult["Validation result"]
    ValidationResult : +InvalidReason
    class Transaction
    Transaction : +Reference
    Transaction : +Amount
    Transaction : +Status
    class Decision
    Decision : +approve()
    Decision : +reject()
    class RejectionReason["Rejection reason"]
    RejectionReason : +UserNote
    File "1" --> "*" FileProcessingStep : is processed in
    File "1" --> "*" ValidationResult : yields
    File "1" --> "*" Transaction : contributes
    Decision "0..1" --> "1" Transaction : settles
    RejectionReason "1" --> "1" Decision : justifies
```

### 2.5 State-transition matrix

> Emitted only when ≥1 §2.3 aggregate has more than two lifecycle states. One sub-block per qualifying aggregate. Pre-condition cells may reference `→ §6.2 BR-NN`.

#### Transaction

| From → To | Trigger | Pre-condition | Visible effect |
| --- | --- | --- | --- |
| Imported → Approved | An Approver approves the Transaction, alone or within a bulk selection. [SRC: C-033] | Status is Imported, and no other Approver decided it first → §6.2 BR-03 "When several Approvers act on one Transaction" [SRC: C-034] | Status shows Approved, and approve and reject are no longer offered for it. |
| Imported → Rejected | An Approver rejects the Transaction with a reason, alone or within a bulk selection. [SRC: C-035] | Status is Imported, and a Rejection reason is entered → §6.2 BR-02 "When an Approver rejects a Transaction" [SRC: C-036] | Status shows Rejected with its reason, and approve and reject are no longer offered for it. |

---

## 3. Target users

> Target-user personas — the end users of the application being designed. Not to be confused with the Unicorn (LLM) or the Consultant (audience).

### File Importer

| Field | Value |
| --- | --- |
| Role / job title | Imports transaction files and resolves any validation errors raised on them. [SRC: C-037] |
| Expertise level | Knows the transactions-file layout; needs no knowledge of back-end processing. |
| Stakes | The job is done only when each file is successfully imported. [SRC: C-038] |
| Frequency of use | Daily — 3 to 5 files per day. [SRC: C-039] |
| Driving forces — wants | A clear reason for every record that failed validation. |
| Driving forces — fears | Not knowing why a file failed, or importing the same file twice. |

### Approver

| Field | Value |
| --- | --- |
| Role / job title | Vets the transactions of successfully imported files and approves or rejects them. [SRC: C-040] |
| Expertise level | Knows the business meaning of the transactions being vetted. |
| Stakes | The job is done only when every transaction has been vetted. [SRC: C-041] |
| Frequency of use | Daily, as files are imported. |
| Driving forces — wants | Decide one or many transactions in a single action. [SRC: C-042] |
| Driving forces — fears | Acting on a transaction that another Approver has already decided. |

---

## 4. User goals & stories

> Quality signals live on the goal (outcome-level), not the story (behaviour-level).

### 4.1 Goals catalogue

| ID | Goal statement | Quality signals | Goal kind | Layout pref (optional) | UX-pattern pref (optional) |
| --- | --- | --- | --- | --- | --- |
| G-01 | Get each uploaded file successfully imported [SRC: C-043] | Each uploaded file ends successfully imported; 3 to 5 files are handled per day. | top-level | Upload and the list of files with each file's status share one screen. [SRC: C-044] | None stated |
| G-02 | Vet every imported transaction [SRC: C-045] | Every imported transaction ends Approved or Rejected. | top-level | The transaction list with its filters is its own screen. [SRC: C-046] | None stated |
| G-03 | Resolve every validation error on a file [SRC: C-047] | Every failed record is visible with its reason. | sub-level | Validation results appear on the same screen as the upload. [SRC: C-048] | None stated |
| G-04 | Track the processing of uploaded files [SRC: C-049] | Each file's status and processing steps are visible. | sub-level | None stated | None stated |
| G-05 | Decide many transactions in one action [SRC: C-050] | One action approves or rejects the whole selection, and failures are reported individually. | interaction-level | None stated | None stated |
| G-06 | Find transactions by Reference or Description [SRC: C-051] | Only matching transactions remain listed. | interaction-level | None stated | None stated |
| G-07 | Look up transaction records without deciding them [SRC: C-052] | Transaction records are visible with the same filters and no decision action. | sub-level | A separate, view-only screen. [SRC: C-053] | None stated |

### 4.2 Stories by persona

#### File Importer

##### Story: As a File Importer, I want to upload a transactions file, so that its transactions are imported [SRC: C-054]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-01 "Get each uploaded file successfully imported" |
| Priority | Must |
| Objective | Upload a chosen file and see the outcome the back-end returns. |
| Context (frequency / expertise / stakes) | Daily, 3 to 5 files; the job is done when the file is successfully imported. |
| Linked task flow (optional) | → §5 Flow: Upload a file and review its validation results |
| Acceptance criteria | Given a chosen file, when the File Importer uploads it and the upload fails, then the feedback returned by the back-end is shown. [SRC: C-055] |

##### Story: As a File Importer, I want to review the validation results of my uploaded file, so that I can resolve its validation errors [SRC: C-056]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-03 "Resolve every validation error on a file" |
| Priority | Must |
| Objective | See which records failed validation and why. |
| Context (frequency / expertise / stakes) | After each upload; the file cannot be imported until its errors are resolved. |
| Linked task flow (optional) | → §5 Flow: Upload a file and review its validation results |
| Acceptance criteria | Given a file whose records failed validation, then each failed record is shown with its invalid reason. [SRC: C-057] |

##### Story: As a File Importer, I want to re-upload a rectified file, so that the file is successfully imported [SRC: C-058]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-01 "Get each uploaded file successfully imported" |
| Priority | Must |
| Objective | Upload the corrected file and see its new outcome. |
| Context (frequency / expertise / stakes) | Whenever a file fails validation; the file is corrected outside the app. |
| Linked task flow (optional) | → §5 Flow: Upload a file and review its validation results |
| Acceptance criteria | Given a file that failed validation, when the File Importer uploads the corrected file, then its new outcome and validation results are shown. [SRC: C-059] |

##### Story: As a File Importer, I want to view the file log with each file's processing steps, so that I can track what happened to each file [SRC: C-060]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-04 "Track the processing of uploaded files" |
| Priority | Must |
| Objective | See every uploaded file with its status, and the processing steps of any one file. |
| Context (frequency / expertise / stakes) | Daily, to confirm each file reached a successful import. |
| Linked task flow (optional) | → §5 Flow: Review the file log |
| Acceptance criteria | Given uploaded files, when the File Importer opens the file log, then each file shows its status, and selecting a file shows its processing steps. [SRC: C-061] |

#### Approver

##### Story: As an Approver, I want to view transactions from all files and filter them on Reference and Description, so that I can find the transactions to vet [SRC: C-062]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-06 "Find transactions by Reference or Description" |
| Priority | Must |
| Objective | Narrow the cross-file transaction list to the transactions of interest. |
| Context (frequency / expertise / stakes) | Daily; transactions from every imported file appear together. |
| Linked task flow (optional) | → §5 Flow: Approve or reject transactions |
| Acceptance criteria | Given transactions from several files, when the Approver filters on a Reference or a Description, then only matching transactions remain listed. [SRC: C-063] |

##### Story: As an Approver, I want to approve one or many selected transactions in one action, so that I can vet transactions quickly [SRC: C-064]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-05 "Decide many transactions in one action" |
| Priority | Must |
| Objective | Approve a whole selection at once and see which transactions failed. |
| Context (frequency / expertise / stakes) | Daily; another Approver can decide the same transaction first. |
| Linked task flow (optional) | → §5 Flow: Approve or reject transactions |
| Acceptance criteria | When the Approver approves a selection, then each successful transaction shows Approved, and each failure is reported individually with a message such as "Transaction already processed". [SRC: C-065] |

##### Story: As an Approver, I want to reject one or many selected transactions with a reason, so that every rejection is justified [SRC: C-066]

| Field | Value |
| --- | --- |
| Goal | → §4.1 G-05 "Decide many transactions in one action" |
| Priority | Must |
| Objective | Reject a whole selection at once with a free-text reason. |
| Context (frequency / expertise / stakes) | Daily; the reason is recorded with each rejected transaction. |
| Linked task flow (optional) | → §5 Flow: Approve or reject transactions |
| Acceptance criteria | When the Approver rejects without a reason, then the rejection does not proceed; with a reason, each transaction shows Rejected and keeps the reason. [SRC: C-067] |

##### Story: As an Approver, I want to look up transaction records in a view-only list, so that I can check decisions without changing them
| Field | Value |
| --- | --- |
| Goal | → §4.1 G-07 "Look up transaction records without deciding them" |
| Priority | Should |
| Objective | Find a transaction record and see its decision details. |
| Context (frequency / expertise / stakes) | Occasional lookups after decisions are made. |
| Linked task flow (optional) | → §5 Flow: View transaction records |
| Acceptance criteria | Given transaction records, when the user opens the view-only list, then the Reference and Description filters are offered and no approve or reject action appears. [SRC: C-068] |

---

## 5. Task flows

### Flow: Upload a file and review its validation results

| Field | Value |
| --- | --- |
| Actor | File Importer [SRC: C-069] |
| Trigger | A new transactions file is ready to import; 3 to 5 arrive per day. [SRC: C-070] |
| Steps | 1. (File Importer chooses a transactions file and uploads it; the system shows the upload outcome returned by the back-end) [SRC: C-071] 2. (The back-end runs the duplicate-file check; a duplicate upload fails and its feedback is shown) [SRC: C-072] 3. (The back-end validates each record by its transaction type; the file appears in the file log with its status) [SRC: C-073] 4. (File Importer reviews the validation results on the same screen; each failed record shows its invalid reason) [SRC: C-074] 5. (File Importer rectifies the file outside the app and uploads it again; the new outcome and results are shown) [SRC: C-075] |
| Decision points | Did the upload pass the duplicate-file check? Did any record fail validation? [SRC: C-076] |
| Exception paths | {upload fails → the back-end's feedback message is shown → File Importer corrects the cause and uploads again} [SRC: C-077]; {records fail validation → failed records are shown with their invalid reasons → File Importer rectifies the file and re-uploads it} [SRC: C-078] |
| Role-conditional behaviour | Only the File Importer runs this flow. [SRC: C-079] |

### Flow: Review the file log

| Field | Value |
| --- | --- |
| Actor | File Importer [SRC: C-080] |
| Trigger | The File Importer checks the status of uploaded files. [SRC: C-081] |
| Steps | 1. (File Importer opens the file log; every uploaded file shows with its status) [SRC: C-082] 2. (File Importer selects a file; its processing steps show with activity, decision result, start and end time) [SRC: C-083] 3. (File Importer opens the validation results of a failed file; failed records show with their reasons) [SRC: C-084] |
| Decision points | Does a file need rectifying and re-uploading? [SRC: C-085] |
| Exception paths | {no file uploaded yet → the empty file log names files and offers the upload action → File Importer uploads a file} |
| Role-conditional behaviour | The File Importer opens the file log; Approver access is set in → §6.5 Access control (RBAC). [SRC: C-086] |

### Flow: Approve or reject transactions

| Field | Value |
| --- | --- |
| Actor | Approver [SRC: C-087] |
| Trigger | A file is imported successfully, and its transactions await vetting. [SRC: C-088] |
| Steps | 1. (Approver opens the transaction list; transactions from all files show with their status) [SRC: C-089] 2. (Approver filters on Reference or Description; only matching transactions remain) [SRC: C-090] 3. (Approver selects one or many transactions; the selection is visible) [SRC: C-091] 4. (Approver chooses approve, or chooses reject and enters a free-text reason, then confirms; the confirmation names the affected transactions) [SRC: C-092] 5. (The system applies the decision per transaction; successes show Approved or Rejected, and each failure is reported with its message) [SRC: C-093] |
| Decision points | Approve or reject the selection? For a rejection, is a reason entered? [SRC: C-094] |
| Exception paths | {a selected transaction was already decided by another Approver → "Transaction already processed" is shown for it → Approver reviews the remaining results} [SRC: C-095]; {reject without a reason → the system asks for a reason → Approver enters one and confirms again} [SRC: C-096] |
| Role-conditional behaviour | Only the Approver approves or rejects transactions. [SRC: C-097] |

### Flow: View transaction records

| Field | Value |
| --- | --- |
| Actor | Approver |
| Trigger | A user needs to look up transaction records without deciding them. [SRC: C-098] |
| Steps | 1. (User opens the view-only transaction-record list; records show with their status and decision details) [SRC: C-099] 2. (User filters on Reference or Description; only matching records remain) [SRC: C-100] |
| Decision points | None — the flow offers no decision. |
| Exception paths | {no record matches the filters → the active filters and a clear-all action are shown → user clears or changes the filters} |
| Role-conditional behaviour | No approve or reject action is offered in this flow. [SRC: C-101] |

---

## 6. Requirements

### 6.1 Functional

| ID | Priority | Statement | Acceptance criteria (EARS) | Source | Rationale (optional) |
| --- | --- | --- | --- | --- | --- |
| F-01 | Must | File Importer can choose a transactions file and upload it. [SRC: C-102] | When the File Importer uploads a chosen file, the system shall send it to the back-end and show the returned outcome. [SRC: C-103] | stated |  |
| F-02 | Must | The system shows the back-end's feedback when an upload fails. [SRC: C-104] | If an upload fails, then the system shall show the feedback message returned by the back-end. [SRC: C-105] | stated |  |
| F-03 | Must | The upload uses the single supported file setting without asking the user. [SRC: C-106] | The system shall upload every file with the single configured file setting and offer no file-setting choice. [SRC: C-107] | stated |  |
| F-04 | Must | File Importer can review the validation results of an uploaded file. [SRC: C-108] | When the back-end returns validation results for a file, the system shall show every failed record with its invalid reason. [SRC: C-109] | stated |  |
| F-05 | Must | Validation results show the fields and labels defined by the back-end. [SRC: C-110] | When validation results are shown, the system shall present the fields and labels returned in the back-end's display definitions. [SRC: C-111] | stated |  |
| F-06 | Must | File Importer can upload a rectified file again. [SRC: C-112] | When the File Importer uploads a rectified file, the system shall handle it as a new upload and show its outcome. [SRC: C-113] | stated |  |
| F-07 | Must | File Importer can view the file log of uploaded files and their status. [SRC: C-114] | When the File Importer opens the file log, the system shall list every uploaded file with its current status. [SRC: C-115] | stated |  |
| F-08 | Must | File Importer can view the processing steps of a file. [SRC: C-116] | When the File Importer selects a file in the file log, the system shall show that file's processing steps. [SRC: C-117] | stated |  |
| F-09 | Must | Approver can view transactions from all files with their status. [SRC: C-118] | When the Approver opens the transaction list, the system shall show transactions from all files with their status. [SRC: C-119] | stated | An Approver's job is done when all transactions have been vetted. [SRC: C-120] |
| F-10 | Must | Approver can filter transactions on Reference. [SRC: C-121] | When the Approver enters a Reference filter, the system shall show only transactions whose Reference matches it. [SRC: C-122] | stated |  |
| F-11 | Must | Approver can filter transactions on Description. [SRC: C-123] | When the Approver enters a Description filter, the system shall show only transactions whose Description matches it. [SRC: C-124] | stated |  |
| F-12 | Must | Approver can select one or many transactions. [SRC: C-125] | The system shall let the Approver select one or many transactions for a single decision. [SRC: C-126] | stated |  |
| F-13 | Must | Approver can approve the selected transactions in one action. [SRC: C-127] | When the Approver confirms approval of a selection, the system shall set each selected transaction's status to Approved. [SRC: C-128] | stated |  |
| F-14 | Must | Approver can reject the selected transactions in one action with a free-text reason. [SRC: C-129] | When the Approver confirms rejection of a selection with a reason, the system shall set each transaction to Rejected and record the reason. [SRC: C-130] | stated |  |
| F-15 | Must | The system reports each transaction that fails in a bulk action individually. [SRC: C-131] | If a transaction in a bulk action fails, then the system shall report that transaction with its failure message, such as "Transaction already processed". [SRC: C-132] | stated |  |
| F-16 | Should | A user can view a view-only list of transaction records with the same filters. [SRC: C-133] | When a user opens the transaction-record list, the system shall show the records with the Reference and Description filters and no decision action. [SRC: C-134] | stated |  |
| F-17 | Should | A user can see each transaction's latest decision details. [SRC: C-135] | When a transaction is shown, the system shall show its Status, UserNote, LastChangedUser and LastChangedDate. [SRC: C-136] | stated |  |

### 6.2 Business rules

| ID | Statement (when / then) | Enforcement point | Acceptance criteria (EARS) | Source | Severity |
| --- | --- | --- | --- | --- | --- |
| BR-01 | When a Transaction is Approved or Rejected, then its status cannot be changed. [SRC: C-137] | cross-layer | If an Approver attempts to decide an Approved or Rejected Transaction, then the system shall leave its status unchanged. [SRC: C-138] | → §2.3 Transaction, invariant (1) | blocker |
| BR-02 | When an Approver rejects a Transaction, then a Rejection reason is required. [SRC: C-139] | cross-layer | If the Approver submits a rejection without a reason, then the system shall block the rejection and ask for a reason. [SRC: C-140] | → §2.3 Transaction, invariant (2) | blocker |
| BR-03 | When several Approvers act on one Transaction, then the first action wins. [SRC: C-141] | service | If a Transaction is already decided when an Approver's action arrives, then the system shall refuse that action and report "Transaction already processed". [SRC: C-142] | → §2.3 Transaction, invariant (3) | major |
| BR-04 | When an Approver decides, then the Decision applies to single Transactions only, never to a whole File. [SRC: C-143] | UI | The system shall offer approve and reject only for selected Transactions. [SRC: C-144] | → §2.3 Transaction, invariant (4) | major |
| BR-05 | When a File is uploaded, then the back-end checks it for duplicates at file level. [SRC: C-145] | service | If an uploaded File is a duplicate, then the system shall show the back-end's upload-failure feedback. [SRC: C-146] | → §2.3 File, invariant (1) | major |
| BR-06 | When a File's records are validated, then each record is validated by its transaction type, and its outcome is recorded as IsValid and InvalidReason. [SRC: C-147] | service | When validation completes, the system shall show each invalid record's InvalidReason in the validation results. [SRC: C-148] | → §2.3 File, invariant (2) | major |
| BR-07 | When an imported Transaction's Reference already exists, then the back-end handles the duplicate. [SRC: C-149] | service | The system shall leave duplicate-Reference detection to the back-end and add no client-side duplicate check. [SRC: C-150] | → §2.3 File, invariant (3) | minor |
| BR-08 | When some Transactions in a bulk action fail, then each failure is reported individually with a failure message. [SRC: C-151] | cross-layer | If any Transaction in a bulk action fails, then the system shall report it with its failure message while the remaining Transactions proceed. [SRC: C-152] | → §6.1 F-15 "The system reports each transaction that fails" | major |
| BR-09 | When an Approver rejects several Transactions in one action, then one Rejection reason applies to every Transaction in the selection. | cross-layer | When the Approver confirms a bulk rejection, the system shall record the same reason on every selected Transaction. | → §6.1 F-14 "Approver can reject the selected transactions" | major |
| BR-10 | When a user imported a File, then that user can still approve or reject its Transactions, and no amount threshold or second-approver rule applies. [SRC: C-153] | service | The system shall apply no importer-approver restriction, amount threshold or second-approval step to a Decision. [SRC: C-154] | → §2.3 Transaction, invariant (5) | minor |

### 6.3 Validation rules

> Field-level validation surfaced to the user as inline UI feedback (required-field markers, format hints, range/length errors). Backend enforcement of business invariants belongs to §6.2 BR-NN and the sibling backend doc; this section captures the *visible* validation surface only. The `Rule → Error message` pairing is **already** in EARS event-driven form by construction ("When the field violates {rule}, the system shall show {error message}"), so this section keeps its tabular shape.

| Field (→ §7) | Validation type | Rule | Error message |
| --- | --- | --- | --- |
| Transaction.UserNote [SRC: C-155] | business-rule-ref | Required when rejecting → §6.2 BR-02 "When an Approver rejects a Transaction" [SRC: C-156] | Enter a rejection reason. |

### 6.4 UI feature needs

> *What UI elements and behaviours the FE must provide.* Never layout, position, framework, component name, or visual design. Phrase behaviourally ("user can filter by status", "save action is available"); do not phrase visually ("filter chips in the toolbar"). Acceptance criteria stay observable-signal phrasing (EARS is reserved for §6.1/§6.2).

| ID | Priority | Feature need | Linked (G / story / BR) | Acceptance criteria |
| --- | --- | --- | --- | --- |
| UI-01 | Must | File Importer can choose a local transactions file and start its upload. [SRC: C-157] | → §4.1 G-01 "Get each uploaded file successfully imported" | After the upload, the outcome returned by the back-end is shown. [SRC: C-158] |
| UI-02 | Must | System shows the back-end's feedback message when an upload fails, including for a duplicate file. [SRC: C-159] | → §4.1 G-01 "Get each uploaded file successfully imported"; → §6.2 BR-05 "When a File is uploaded" | A failed upload shows the message the back-end returned. [SRC: C-160] |
| UI-03 | Must | File Importer can review the uploaded file's validation results without leaving the upload screen. [SRC: C-161] | → §4.1 G-03 "Resolve every validation error on a file" | The uploaded file's validation results are reachable on the same screen as the upload. [SRC: C-162] |
| UI-04 | Must | Each failed record shows its invalid reason and its values, labelled as the back-end defines. [SRC: C-163] | → §4.1 G-03 "Resolve every validation error on a file" | Every failed record the back-end returns is shown with its InvalidReason. [SRC: C-164] |
| UI-05 | Must | File Importer can see every uploaded file with its current status. [SRC: C-165] | → §4.1 G-04 "Track the processing of uploaded files" | Each file in the file log shows its name, process date, record count and status. [SRC: C-166] |
| UI-06 | Must | File Importer can open a file's processing steps, each with its activity, decision result, start time and end time. [SRC: C-167] | → §4.1 G-04 "Track the processing of uploaded files" | Opening a file shows each of its processing steps. [SRC: C-168] |
| UI-07 | Must | Approver can see transactions from all files, each with its status and file name. [SRC: C-169] | → §4.1 G-02 "Vet every imported transaction" | Transactions from every imported file appear in one list with their status. [SRC: C-170] |
| UI-08 | Must | Approver can filter transactions on Reference and on Description. [SRC: C-171] | → §4.1 G-06 "Find transactions by Reference or Description" | Entering a filter value leaves only matching transactions. [SRC: C-172] |
| UI-09 | Must | Approver can select one or many transactions for a single decision. [SRC: C-173] | → §4.1 G-05 "Decide many transactions in one action" | The current selection is visible before the Approver decides. [SRC: C-174] |
| UI-10 | Must | Approver can approve the whole selection in one action. [SRC: C-175] | → §4.1 G-05 "Decide many transactions in one action" | After approval, each successful transaction shows Approved. [SRC: C-176] |
| UI-11 | Must | Approver can reject the whole selection in one action after entering a free-text reason. [SRC: C-177] | → §4.1 G-05 "Decide many transactions in one action"; → §6.2 BR-02 "When an Approver rejects a Transaction" | The rejection does not proceed until a reason is entered; each rejected transaction then shows Rejected. [SRC: C-178] |
| UI-12 | Must | System asks for confirmation before a bulk approval or rejection, naming the affected transactions, with Cancel holding focus. | → §6.2 BR-01 "When a Transaction is Approved or Rejected" | The confirmation names the transactions and the decision, and Cancel holds focus. |
| UI-13 | Must | System reports each transaction that failed in a bulk action with its failure message. [SRC: C-179] | → §6.2 BR-08 "When some Transactions in a bulk action fail" | A transaction decided first by another Approver shows "Transaction already processed". [SRC: C-180] |
| UI-14 | Should | System confirms a completed action with a transient message that clears after 4 to 8 seconds. | → §4.1 G-05 "Decide many transactions in one action" | A completed bulk decision shows a transient confirmation naming the outcome. |
| UI-15 | Must | Approved and Rejected transactions offer no approve or reject action. | → §6.2 BR-01 "When a Transaction is Approved or Rejected" | A decided transaction shows its final status and no decision action. |
| UI-16 | Should | A user can look up transaction records in a view-only list with the Reference and Description filters. [SRC: C-181] | → §4.1 G-07 "Look up transaction records without deciding them" | The view-only list offers the two filters and no decision action. [SRC: C-182] |
| UI-17 | Must | Every list paginates, with page-size choices of 5, 10, 20 and 50 and a default of 20. | → §4.1 G-02 "Vet every imported transaction" | Page controls stay visible even when one page holds every entry. |
| UI-18 | Should | Every list sorts on any displayed field, one field at a time, ascending then descending. | → §4.1 G-06 "Find transactions by Reference or Description" | The active sort field is indicated and persists for the session. |
| UI-19 | Must | Status values show a text label together with an intent colour. | → §4.1 G-02 "Vet every imported transaction"; → §4.1 G-04 "Track the processing of uploaded files" | No status is conveyed by colour alone. |
| UI-20 | Should | The rejection-reason entry is checked when the Approver leaves it and again on submit. | → §6.2 BR-02 "When an Approver rejects a Transaction" | A missing reason shows its message once the entry loses focus. |
| UI-21 | Must | Direct access to a surface the user's role cannot use shows a permission-denied message naming the missing permission. | → §6.5 Access control (RBAC) | The denied surface names the missing role and a contact path for requesting access. |
| UI-22 | Should | The system warns the user one minute before idle sign-out. | → §6.6.1 Session UX | The warning appears 60 seconds before the idle timeout and lets the user stay signed in. |
| UI-23 |  | A user can scroll the view-only transaction-record list horizontally to reach every column at any vertical scroll position, and never has to scroll to the end of the list first. [SRC: amendments-2026-12-01.md] Horizontal scrolling happens at page level, not inside the list: the screen widens to fit every column and the page itself scrolls horizontally. [SRC: amendments-2026-12-01-2.md] | → §6.4 UI-16 "A user can look up transaction records" |  |
| UI-24 |  | A user can select one or many transaction records in the view-only list and export the selection to a single CSV file, with one row per selected transaction and one column for every field the screen displays: Reference, TransactionDate, FileName, AccountNumber, Description, TransactionType, Currency, Amount, Status, UserNote (the rejection reason), LastChangedUser and LastChangedDate. [SRC: amendments-2026-12-01-3.md] | → §6.4 UI-16 "A user can look up transaction records" | The export action is unavailable until at least one transaction is selected. Selecting records for export offers no approve or reject action; the list stays view-only. [SRC: amendments-2026-12-01-3.md] |

#### 6.4.5 Edge, empty & error states

> The UI behaviour the user sees in non-happy-path states. Captures empty datasets, partial loads, transient errors, offline degradation, loading affordances, and permission-denied surfaces. Behavioural phrasing only — describe what the user sees and can do, not where it sits on screen.

| Surface (→ story / flow / UI-NN) | Condition | Expected UI behaviour | Recovery action |
| --- | --- | --- | --- |
| → §5 Flow: Upload a file and review its validation results | error | The upload fails, for example for a duplicate file, and the back-end's feedback message is shown. [SRC: C-183] | The File Importer corrects the cause and uploads again. [SRC: C-184] |
| → §6.4 UI-04 "Each failed record shows its invalid reason" | partial | Some records of the file failed validation, and each is shown with its invalid reason. [SRC: C-185] | The File Importer rectifies the file and re-uploads it. [SRC: C-186] |
| → §6.4 UI-05 "File Importer can see every uploaded file" | empty | No file has been uploaded; the message names files and offers the upload action. | The File Importer uploads a file. |
| → §6.4 UI-07 "Approver can see transactions from all files" | empty | No transaction exists yet; the message names transactions and offers no creation action, because Approvers do not create transactions. | None needed; transactions appear once a file is imported. |
| → §6.4 UI-08 "Approver can filter transactions on Reference" | empty | No transaction matches the filters; the active filters and a clear-all action are shown. | The Approver clears or changes the filters. |
| → §6.4 UI-13 "System reports each transaction that failed" | partial | Some selected transactions fail; each failure shows its message, and the rest show their new status. [SRC: C-187] | The Approver reviews each reported failure. [SRC: C-188] |
| → §6.4 UI-07 "Approver can see transactions from all files" | loading | No indicator under 300 ms; a skeleton from 300 ms to 3 s; a skeleton plus a still-loading message beyond 3 s. | The user waits until the content replaces the skeleton. |
| → §6.4 UI-21 "Direct access to a surface the user's role" | permission-denied | A permission-denied message names the missing role and a contact path. | The user requests access through the named contact path. |

### 6.5 Access control (RBAC)

> Roles-×-resources matrix. Cell values use the action vocabulary below; blanks mean "no access".

**Action vocabulary:** `C` create · `R` read · `U` update · `D` delete · `X` execute / invoke · `A` approve · `—` no access. Suffix with a BR ref for conditional access (e.g. `U†BR-07` = update gated by BR-07).

| Role (→ §3) | File | File processing step | Validation result | Transaction | Flow: Upload a file and review its validation results | Flow: Review the file log | Flow: Approve or reject transactions | Flow: View transaction records |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| File Importer | C R [SRC: C-189] | R [SRC: C-190] | R [SRC: C-191] | — [SRC: C-192] | X [SRC: C-193] | X [SRC: C-194] | — [SRC: C-195] | — |
| Approver | R | — | — | R A†BR-01 "When a Transaction is Approved or Rejected" [SRC: C-196] | — [SRC: C-197] | X — file list and status only; processing steps stay hidden | X [SRC: C-198] | X |

### 6.6 Non-functional (FE-only)

> Frontend NFRs only. Backend availability / throughput / persistence concerns live in the sibling backend requirements doc. Inferred values carry `[AI-SUGGESTED]`.

#### 6.6.1 Session UX

> **Application-build guidance.** Session and authentication UX policy for the production application.

| Field | Value | Source |
| --- | --- | --- |
| Idle session timeout | 15 minutes | inferred |
| Absolute session timeout | 8 hours | inferred |
| Idle warning lead-time | 60 seconds | inferred |
| Re-auth scope | Approve and reject decisions require step-up re-authentication. | inferred |
| Account lockout messaging | After 5 failed sign-in attempts, the sign-in surface states that the account is locked and names who can unlock it. | inferred |
| MFA prompt scope | No multi-factor prompt in this release. | inferred |

#### 6.6.2 Frontend performance budgets

> **Application-build guidance.** Frontend performance budgets for the production application.

| Metric | Target | Source |
| --- | --- | --- |
| Time to interactive (p95) | ≤ 3.0 s | inferred |
| Initial bundle size budget | ≤ 300 KB gzipped | inferred |
| Render budget for largest list/table | ≤ 100 ms to render one page of up to 50 transactions | inferred |
| Time to meaningful content | ≤ 1.5 s (p95) | inferred |

#### 6.6.4 Compliance UI behaviour

- No on-screen masking of account numbers and no restriction on viewing payment descriptions is required in this release. [SRC: C-199]

#### 6.6.5 Accessibility

- No named accessibility standard or conformance level is required in this release. [SRC: C-200]

### 6.9 Audit-trail UI feature

> Emitted only when §6.6.4 compliance or input documents call for user-visible audit history. Backend audit logging is out of scope; this section specifies the *viewer UI* only.

| Entity (→ §7) | Audited fields | Retention surface | Viewer access (→ §6.5) |
| --- | --- | --- | --- |
| → §7 Shape: Transaction | Status, UserNote, LastChangedUser, LastChangedDate [SRC: C-201] | Latest change only; the inputs state no multi-entry history. [SRC: C-202] | Approver, who reads Transactions per → §6.5 Access control (RBAC) [SRC: C-203] |

### 6.10 Consumed backend contracts

> FE-facing only: the backend operations this frontend consumes. 

#### Under `target = application`

> Pointer base `../backend/requirements.md` is a placeholder until a backend requirements document exists; rebind the base path on handoff. Pointers only — this document never restates the contract.

| Operation | Backend contract pointer | Notes |
| --- | --- | --- |
| `GET /v1/file-logs` — list file log entries [SRC: C-204] | → ../backend/requirements.md#operation-get-v1-file-logs-list-file-log-entries | Serves → §6.1 F-07 "File Importer can view the file log". The request requires the IsActive query value. [SRC: C-205] |
| `GET /v1/file-process-logs/{LogId}` — list a file's processing steps [SRC: C-206] | → ../backend/requirements.md#operation-get-v1-file-process-logs-logid-list-a-file-s-processing-steps | Serves → §6.1 F-08 "File Importer can view the processing steps". Returns the steps of one file log entry. [SRC: C-207] |
| `POST /v1/files/upload` — upload a file [SRC: C-208] | → ../backend/requirements.md#operation-post-v1-files-upload-upload-a-file | Serves → §6.1 F-01 "File Importer can choose a transactions file" and → §6.1 F-02 "The system shows the back-end's feedback when". Sends the file as binary with FileName, FileSettingId and FileSettingName; the response carries MessageType and Messages. [SRC: C-209] |
| `GET /v1/files/validation-errors` — list a file's invalid records [SRC: C-210] | → ../backend/requirements.md#operation-get-v1-files-validation-errors-list-a-file-s-invalid-records | Serves → §6.1 F-04 "File Importer can review the validation results". Returns only the invalid records of one file, as one JSON array string. [SRC: C-211] |
| `GET /v1/files/validation-errors/columns` — list the validation-result display definitions [SRC: C-212] | → ../backend/requirements.md#operation-get-v1-files-validation-errors-columns-list-the-validation-result-display-definitions | Serves → §6.1 F-05 "Validation results show the fields and labels defined". Returns each displayed field's name, label, visibility, alignment and display kind. [SRC: C-213] |
| `GET /v1/transactions` — list all transactions with their status [SRC: C-214] | → ../backend/requirements.md#operation-get-v1-transactions-list-all-transactions-with-their-status | Serves → §6.1 F-09 "Approver can view transactions from all files". Also serves → §6.1 F-16 "A user can view a view-only list" and → §6.1 F-17 "A user can see each transaction's latest decision details". Takes no file or filter parameter. [SRC: C-215] |
| `POST /v1/transactions/approve` — approve one transaction [SRC: C-216] | → ../backend/requirements.md#operation-post-v1-transactions-approve-approve-one-transaction | Serves → §6.1 F-13 "Approver can approve the selected transactions". Decides one TransactionId per call and requires the acting user's name. [SRC: C-217] |
| `POST /v1/transactions/reject` — reject one transaction [SRC: C-218] | → ../backend/requirements.md#operation-post-v1-transactions-reject-reject-one-transaction | Serves → §6.1 F-14 "Approver can reject the selected transactions". Decides one TransactionId per call; the request body carries the UserNote reason. [SRC: C-219] |

---

## 7. Data shapes consumed by the FE

> Shape of data the FE reads and writes: the payloads exchanged with the backend, whose authoritative definition lives in the sibling backend requirements document. Persistence design — indexes, FK constraints, storage layout — is the backend doc's concern, not this section's. Field set taken from the API schemas and the transactions-file layout.

### Shape: File [SRC: C-220]

| Field | Type | Required | UI-display | Notes |
| --- | --- | --- | --- | --- |
| Id [SRC: C-221] | integer | yes | hidden | Identifies the file log entry. |
| CurrentFileName [SRC: C-222] | string | yes | table-col | Name of the uploaded file. |
| ProcessDate [SRC: C-223] | string (date-time) | yes | table-col | When the back-end processed the file. |
| RecordCount [SRC: C-224] | string | no | table-col | Number of records in the file; the API types it as text. |
| CurrentStatus [SRC: C-225] | string | yes | chip | Processing status set by the back-end; values per → §2.3 File. |
| LastExecutedActivityName [SRC: C-226] | string | no | detail | Last processing activity run on the file. |
| IsActive [SRC: C-227] | boolean | yes | hidden | Marks an active file log entry. |
| FileName [SRC: C-228] | string | yes | form-input | Upload input: the chosen file's name. |
| File content [SRC: C-229] | binary | yes | form-input | Upload input: the chosen file, sent as binary. |
| FileSettingId [SRC: C-230] | integer | yes | hidden | Upload input: the single configured file setting; the user never chooses it. |
| FileSettingName [SRC: C-231] | string | yes | hidden | Upload input: the name of the single configured file setting. |
| MessageType [SRC: C-232] | string | no | detail | Upload response: the kind of feedback returned. |
| Messages [SRC: C-233] | list of string | no | detail | Upload response: the feedback messages shown to the File Importer. |

**Domain concept:** → §2.1 File
**Source:** backend-contract
**Enums:** CurrentStatus — not enumerated in the inputs; see → §2.3 File.

### Shape: File processing step [SRC: C-234]

| Field | Type | Required | UI-display | Notes |
| --- | --- | --- | --- | --- |
| FileName [SRC: C-235] | string | no | detail | Name of the file the step ran on. |
| ActivityName [SRC: C-236] | string | yes | table-col | The processing activity. |
| DecisionResult [SRC: C-237] | string | no | table-col | The result of the activity's decision. |
| StartDate [SRC: C-238] | string (date-time) | yes | table-col | When the step started. |
| EndDate [SRC: C-239] | string (date-time) | no | table-col | When the step ended. |

**Domain concept:** → §2.1 File processing step
**Source:** backend-contract
**Enums:** none

### Shape: Validation result [SRC: C-240]

| Field | Type | Required | UI-display | Notes |
| --- | --- | --- | --- | --- |
| Reference [SRC: C-241] | string | no | table-col | Record value as uploaded. |
| TransactionDate [SRC: C-242] | string | no | table-col | Record value as uploaded. |
| AccountNumber [SRC: C-243] | string | no | table-col | Record value as uploaded. |
| Description [SRC: C-244] | string | no | table-col | Record value as uploaded. |
| Amount [SRC: C-245] | string | no | table-col | Record value as uploaded. |
| TransactionType [SRC: C-246] | string | no | table-col | Record value as uploaded. |
| Currency [SRC: C-247] | string | no | table-col | Record value as uploaded. |
| IsValid [SRC: C-248] | boolean | yes | hidden | False for every returned record, because the back-end returns invalid records only. |
| InvalidReason [SRC: C-249] | string | yes | table-col | Why the record failed validation. |

**Domain concept:** → §2.1 Validation result
**Source:** backend-contract
**Enums:** none. Displayed fields and their labels follow the back-end's display definitions.

### Shape: Transaction [SRC: C-250]

| Field | Type | Required | UI-display | Notes |
| --- | --- | --- | --- | --- |
| Id [SRC: C-251] | integer | yes | hidden | Identifies the transaction in approve and reject calls. |
| FileLogId [SRC: C-252] | integer | yes | hidden | Links the transaction to its file log entry. |
| FileName [SRC: C-253] | string | yes | table-col | Name of the source file. |
| Reference [SRC: C-254] | string | yes | table-col | Filterable. |
| TransactionDate [SRC: C-255] | string (date-time) | yes | table-col | When the transaction occurred. |
| AccountNumber [SRC: C-256] | string | yes | table-col | Shown unmasked, per → §6.6.4 Compliance UI behaviour. |
| Description [SRC: C-257] | string | yes | table-col | Filterable. |
| Amount [SRC: C-258] | number | yes | table-col | Unsigned value; TransactionType gives the direction. |
| TransactionType [SRC: C-259] | string | yes | table-col | Credit or debit code, shown as the back-end returns it. |
| Currency [SRC: C-260] | string | yes | table-col | Three-letter currency code. |
| Status [SRC: C-261] | string | yes | chip | Imported, Approved or Rejected. |
| UserNote [SRC: C-262] | string | no | form-input | The Rejection reason, entered on reject and shown with the Decision. |
| LastChangedUser [SRC: C-263] | string | no | detail | Name of the user who made the latest change. |
| LastChangedDate [SRC: C-264] | string (date-time) | no | detail | Time of the latest change. |

**Domain concept:** → §2.1 Transaction
**Source:** backend-contract
**Enums:** Status — Imported, Approved, Rejected. TransactionType — C or D in the file and Debit in the API examples; the display choice is out of scope (→ §1.5 Scope).

---

## 9. Key terminology

> **Inconsistency register, not a glossary.** Record only terms where the consultant uses an alternate label or the inputs disagree — the canonical, complete domain glossary is produced separately by the GLOSSARY methodology (`generated-docs/analyse-requirements/GLOSSARY/`). Omitted entirely when no inconsistency applies (§0.1 content-conditional).

| Term | Definition | Inconsistency flag |
| --- | --- | --- |
| File log | The screen that lists uploaded files with their status; the File Importer also opens each file's processing steps there, and the Approver sees the list without them. | inputs_disagree — the brief names a screen, while the API uses "file log" for one per-file record. |
| Rejection reason | → §2.1 Rejection reason | consultant_uses_alternate — the brief says "valid reason", and the API stores it as UserNote. |
| Transaction | → §2.1 Transaction | consultant_uses_alternate — the resolutions also say "records". |
| Validation result | → §2.1 Validation result | consultant_uses_alternate — the inputs also say "validation errors". |
| TransactionType | The credit or debit code of a Transaction. | inputs_disagree — the file uses C and D, while the API example uses Debit. |
| TransactionDate | The date and time of a Transaction. | inputs_disagree — the file uses 2026/04/15 08:12, while the API example uses 2025-04-30 15:00:00. |

---

## 10. Volumes

> Volumes drive UI pattern selection only — pagination thresholds, virtualization choices, list-vs-card density, chart-type suitability. Capacity planning, infrastructure sizing, and load testing belong to the backend doc.

| Metric | Value | Source |
| --- | --- | --- |
| Data volume | 20 to 50 transactions per file [SRC: C-265] | stated |
| Frequency | 3 to 5 files per day [SRC: C-266] | stated |
| Concurrency | 2 to 5 concurrent users, including at least 2 Approvers able to act on the same transaction | inferred |

---

## For downstream use

> Nothing below this heading is a requirement. This section is framework-internal reference material retained for the agents that read this document.

## 0.1 Document scope

This document is the application-audience projection of the source requirements. §1.7, §6.6.1 and §6.6.2 are advisory application-build guidance; §6.10 carries pointers into the sibling backend requirements document.
