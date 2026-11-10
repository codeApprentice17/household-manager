# Household Manager — Project Context

## Project identity

**Current checkpoint:** 2026-11-10, after PR #5 merge and implementation of the approved purchase edit/delete increment on `feature/purchase-edit-delete`. The live `develop` head, feature branch, and verification evidence are recorded in the Resume checkpoint below; verify GitHub before relying on them.

- **Repository:** `codeApprentice17/household-manager`
- **Product:** Household Manager
- **Current release scope:** V1
- **Status:** The authentication and purchase creation/history first slice is delivered on `develop`; PR #5 documentation synchronization is also merged. The approved purchase edit/delete increment is implemented on `feature/purchase-edit-delete` and awaits full PR verification and Human PM merge authorization. No real Firebase project or deployment is configured.
- **Governance:** Governed by `codeApprentice17/personal-ai-organization`. The current written AI Organization standards are authoritative unless the Human PM explicitly approves a documented project-specific deviation.

## Cross-chat project handoff

**This file is the primary continuity record for Household Manager.** When continuing in a new chat:

1. Read this `PROJECT-CONTEXT.md` first, then `docs/v1-readiness-and-first-slice-plan.md` and the README.
2. Verify the live GitHub branch head, open PRs, and latest Actions results before making claims about implementation or test status. This file records the last known state; live GitHub is authoritative for whether runs have completed.
3. Start new work from the current `develop` head on a fresh short-lived branch targeting `develop`; do not resume merged feature branches.
4. Continue as **PM / SWE**, follow strict TDD, and obtain explicit Human PM approval for material scope, architecture, cost, merge, or release decisions.
5. Open a regular (non-draft) PR to `develop` when the approved slice is tentatively ready: implementation, focused tests, documentation, and `PROJECT-CONTEXT.md` are current and routine checks pass. The PR triggers full PR verification; passing checks and explicit Human PM merge authorization remain mandatory. Only `develop` can later be promoted to `main`.
6. Do not create a real Firebase project, configure billing, or deploy without explicit approval.

### Commit-level continuity requirement

- **Project operating rule:** Every substantive commit must include an update to this root `PROJECT-CONTEXT.md` in the **same commit**. The update must describe the resulting repository state, decisions or approvals changed, files/areas affected, verification evidence and limitations, and the next justified action as applicable.
- This applies to implementation, tests, documentation, configuration, CI, and maintenance commits. A separate follow-up documentation commit is not an acceptable substitute because an intermediate commit must remain independently understandable to a new chat.
- For a deliberately staged TDD RED commit, update the context in that same commit to identify the intended failing test, expected failure, and current RED state. The subsequent GREEN/refactor commit must update it again with the implementation and fresh evidence.
- Before creating a commit, check that the context accurately describes the exact resulting tree. After committing, verify that the commit includes both the work and `PROJECT-CONTEXT.md`.
- This is currently a **procedural project requirement**. No CI check has been verified that enforces the context-file update in every individual commit; do not claim automated enforcement.
- This project-level rule operationalizes the AI Organization's persistent continuity requirement more strictly. It does not amend the organization-wide standard.

### Resume checkpoint — 2026-11-10 (PR #5 merged; purchase edit/delete feature branch implemented)

- Repository: `codeApprentice17/household-manager`.
- Current `develop` head: `a8fa057ae402eae17347de2b4b987117d1348b06`, the squash-merge commit for PR #5 ([project handoff synchronization](https://github.com/codeApprentice17/household-manager/pull/5)).
- PR #5's full PR verification passed unit/static/build, Firebase emulator integration, and browser workflow jobs in run [42924155844](https://github.com/codeApprentice17/household-manager/actions/runs/42924155844). Its post-merge push workflow [42924971911](https://github.com/codeApprentice17/household-manager/actions/runs/42924971911) passed unit/static/build checks.
- Current working branch: `feature/purchase-edit-delete`, based on PR #5's merge commit and targeting `develop`. Current branch head before this documentation synchronization: `c37f6e68caf58396ba38e5ba0f4136d13e40905e`.
- Approved edit/delete business flows and technical decomposition are implemented on the feature branch: edit loads existing values, reuses validation, updates the same document ID, re-sorts history after persistence succeeds, preserves edits on failure, and supports cancel. Delete uses a confirmation dialog identifying the item, removes history only after persistence succeeds, retains the record on failure, moves initial focus to Cancel, and supports Escape-to-cancel.
- Data access: `updatePurchase` uses Firestore `doc` + `updateDoc` and returns the existing ID with validated updated fields after a successful write; `deletePurchase` uses `doc` + `deleteDoc`. Both propagate failures. No read-after-write or new dependency is introduced.
- Form/screen: `PurchaseEntryForm` supports Add/Edit modes using the same validation and keyed remounting; `PurchasePage` owns edit selection, update/re-sort, pending deletion, confirmation, failure feedback, and duplicate-delete protection.
- Authorization: `firestore.rules` is unchanged. Existing Security Rules tests already prove owner update/delete and cross-user denial. New emulator-backed service tests verify owner update/delete, stable ID, and cross-user denial through the service methods; these emulator tests still require the PR verification gate.
- Browser coverage: a second Playwright workflow covers edit, cancel edit, update, delete confirmation, cancel deletion, and confirmed deletion. The new browser test also requires the PR verification gate.
- TDD evidence:
  - Service RED run [42925351260](https://github.com/codeApprentice17/household-manager/actions/runs/42925351260): 56 existing tests passed; four new service tests failed because the methods were absent. GREEN run [42925503641](https://github.com/codeApprentice17/household-manager/actions/runs/42925503641): 60 tests and all unit/static/build checks passed.
  - Form RED run [42925857187](https://github.com/codeApprentice17/household-manager/actions/runs/42925857187): 60 tests passed; three new form tests failed for missing edit mode. After correcting one assertion that incorrectly expected a React click handler to receive no event argument, GREEN run [42926122104](https://github.com/codeApprentice17/household-manager/actions/runs/42926122104) passed 63 tests and all static/build checks.
  - Screen RED run [42926362558](https://github.com/codeApprentice17/household-manager/actions/runs/42926362558): 63 tests passed; six new screen tests failed for missing edit/delete actions and state. GREEN run [42926553950](https://github.com/codeApprentice17/household-manager/actions/runs/42926553950) passed 69 tests and all static/build checks.
  - The emulator service-test commit push run [42926743255](https://github.com/codeApprentice17/household-manager/actions/runs/42926743255) passed 69 tests and static/build checks; emulator/browser jobs were skipped on push as designed.
  - The browser-spec commit push run [42926869325](https://github.com/codeApprentice17/household-manager/actions/runs/42926869325) passed 69 tests and static/build checks; emulator/browser jobs were skipped on push as designed.
  - Dialog accessibility RED run [42927074290](https://github.com/codeApprentice17/household-manager/actions/runs/42927074290): 69 tests passed; the new test failed because focus was not moved into the dialog. GREEN run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385) passed all 70 unit/component tests, TypeScript, production audit with the approved `ACCEPTED-EXCEPTION`, browser-bundle verification, and production build.
- Routine checks are green through run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385). Emulator integration and Playwright browser tests for this feature have not yet run; they are PR-only and must pass before merge.
- The production dependency exception remains active and must be reported as `ACCEPTED-EXCEPTION`, never as a clean audit.
- No real Firebase project, production credentials, hosting configuration, billing, deployment, or promotion to `main` is authorized. PR #5 is merged; the feature PR has not yet been opened and no merge approval has been requested.
## Purpose

Household Manager V1 provides an authenticated user with a simple application for recording and managing household purchase history.

## Approved V1 scope

### Authentication

- Register using email and password.
- Sign in using registered email and password.
- Sign out.
- Restore the Firebase authentication session when the application is reopened.
- Restrict purchase data access to the authenticated owner.

Password reset, email verification, profile management, roles, invitations, and MFA are outside the initial V1 scope unless a later requirement is approved.

### Purchase management

- Create a purchase with item name, positive price, store name, and purchase date.
- View saved purchases, newest purchase date first.
- Edit any of the four purchase fields.
- Delete a purchase after explicit confirmation.
- Retain purchase history across application restarts.
- Use one screen with the purchase-entry form above the purchase history.
- Show **“No purchases yet”** when history is empty while keeping the entry form visible.

### Deferred scope

Shopping lists, shared access, multiple accounts per household, reusable catalogs, store lists, categories, notes, search, filtering, budgets, and reporting are not part of V1.

## Approved technology

| Concern | Decision |
|---|---|
| Frontend | React + TypeScript + Vite |
| Authentication | Firebase Authentication (email/password) |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting |
| Unit testing | Vitest |
| Component behavior testing | React Testing Library |
| Integration testing | Firebase Emulator Suite |
| Browser testing | Playwright where appropriate |

No Firebase project, credentials, or deployment configuration has been created or approved yet. Keep the solution free/low-cost and avoid introducing paid services without explicit approval.

## Approved data model

Firestore ownership path:

`users/{userId}/purchases/{purchaseId}`

Purchase document:

| Field | Type | Meaning |
|---|---|---|
| Document ID | Firestore-generated ID | Stable purchase identity |
| `itemName` | String | Required item name |
| `priceCents` | Integer | Positive price in minor currency units |
| `store` | String | Required free-text store name |
| `purchaseDate` | Date-only string (`YYYY-MM-DD`) | Required purchase date |

Query purchase records by `purchaseDate` descending. Relative ordering for records with the same purchase date is unspecified. Enforce ownership in Firestore Security Rules; frontend filtering is not an authorization boundary.

## Approved architecture responsibilities

### Purchase capabilities

1. Purchase screen — entry form and history.
2. Purchase application logic — validation, purchase operations, and display ordering.
3. Purchase data access — storage-independent purchase operations.
4. Storage adapter — translates data-access operations into Firestore operations.
5. Purchase record — represents the approved purchase fields.

These are responsibility boundaries, not a requirement for one file per responsibility. Prefer the smallest readable structure that preserves the boundaries.

### Authentication capabilities

1. Authentication screen — shared registration/sign-in interface with a mode switch and shared email/password fields.
2. Authentication service — Firebase registration, sign-in, and sign-out operations.
3. Authentication state manager — exposes initialization, authenticated, and unauthenticated states.
4. Application access gate — shows loading, authentication, or purchase screens according to authentication state.

## Approved behavioral decisions

### Authentication

- Registration creates a Firebase account, automatically signs the user in, and proceeds to the purchase screen.
- Sign-in authenticates the user, establishes the session, and loads only that user's purchases.
- Sign-out ends the Firebase session, clears active purchase data from application memory, and returns to sign-in.
- On startup, the application waits for Firebase to resolve the current authentication state. It shows a loading state while unresolved, loads the user's purchases if authenticated, and shows sign-in otherwise.

### Purchase retrieval and display

- Retrieve only `users/{authenticatedUserId}/purchases`.
- Order by purchase date descending.
- Display records accurately.
- When history is empty, show “No purchases yet” and keep the entry form visible.
- Security Rules independently enforce ownership.

### Purchase creation

- Validate required item name, positive price, required store, and required purchase date.
- Purchase date defaults to today and is editable.
- Associate the saved record with the authenticated user's ownership path.
- After confirmed successful persistence, add the saved purchase to in-memory history without re-fetching the full collection.
- Clear the form only after successful save. Retain entered values on failure.

### Purchase editing

- Reuse the purchase-entry form in edit mode.
- Selecting Edit loads the selected record's values.
- Reuse creation validation.
- Update the existing record while preserving its document ID.
- Update and re-order in-memory history after successful persistence.
- On failure, preserve the saved record and retain the user's edits.
- Cancel discards unsaved changes, exits edit mode, and leaves saved data unchanged.

### Purchase deletion

- Require a confirmation dialog identifying the purchase by item name and explaining that deletion is permanent.
- Cancel leaves the record unchanged.
- Remove the record from displayed history only after successful persistence.
- If deletion fails, retain the record in history and communicate the error.
- Authorization must prevent deleting another user's record.

## Engineering and delivery standards

Follow the current AI Organization standards, including:

- Strict test-driven development: write and run a focused failing unit test for the intended behavior before implementing production behavior; then make the smallest change and verify it.
- Routine local development runs unit tests and fast static checks, not integration/browser tests on every edit.
- Pull requests targeting `develop` run the full applicable automated verification suite, including integration and browser tests, alongside unit/static checks. Use controlled test environments such as Firebase emulators, never production.
- After merging into `develop`, perform applicable staging verification.
- Only `develop` may be promoted to `main`, through a promotion PR and explicit release authorization.
- All feature, fix, test, documentation, configuration, CI, and maintenance branches target `develop`; working branches merge to `develop` by squash merge by default.
- Do not claim checks passed unless they actually ran. Preserve test evidence and report PASS, FAIL, BLOCKED, or NOT RUN accurately.
- Protect user data, enforce authorization at the database boundary, and test cross-user/unauthorized cases.
- Keep dependencies and architecture minimal; do not add speculative abstractions or paid services without approval.
- Keep documentation and this continuity record synchronized with approved material decisions.

### Dependency security status

- Firebase `13.2.0` is a runtime dependency. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only dependencies; the CLI is isolated in `tools/firebase-emulator`.
- `npm audit --omit=dev` reports four high-severity vulnerable package entries caused by two underlying `@grpc/grpc-js@1.9.16` advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). The affected package chain is `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`. These findings are not resolved and the production dependency tree is not vulnerability-free.
- The Human PM explicitly accepted this narrowly scoped runtime dependency-graph risk on 2026-11-10. The browser authentication-service bundle was separately inspected with source maps and contained no gRPC/Node transport modules; this reduces browser execution exposure but does not remove the npm dependency findings.
- `npm run audit:production` runs `npm audit --omit=dev` and allows only the exact reviewed package versions, dependency paths, and advisory IDs above. Any new package finding, advisory, path, or version fails the check and requires review. A passing result may report `ACCEPTED-EXCEPTION`; it must never be described as a clean audit.
- The isolated Firebase CLI package audit reports 14 moderate advisories in development-only transitive dependencies. The existing temporary development-only acceptance remains separate from the runtime exception.
- Recheck upstream Firebase/gRPC releases and both exceptions before release and whenever relevant dependency versions change. Prefer patched upstream releases; exceptions are temporary and revocable.

## Branch strategy and bootstrap

The default project branch flow is strict:

- `main`: production/release.
- `develop`: shared integration/staging.
- Short-lived working branches: PRs target `develop`.
- Only a `develop`-to-`main` promotion PR may introduce changes to `main`.

The Human PM explicitly approved a one-time empty-repository bootstrap exception: create the initial documentation-only commit on `main`, then create `develop` from that exact commit. This exception does not authorize future direct commits to `main`.

## Current progress

### Current engineering state

- Baseline conformance review is complete. The authentication foundation was merged into `develop` through [PR #1](https://github.com/codeApprentice17/household-manager/pull/1); GitHub Actions run [42909344883](https://github.com/codeApprentice17/household-manager/actions/runs/42909344883) passed both the unit/static/build job and Firebase Auth/Firestore emulator integration job.
- The now-merged `feature/purchase-history-retrieval` branch implemented authenticated-user purchase retrieval, newest purchase date first, loading/error/retry/empty/populated states, purchase creation with an entry form, and user sign-out.
- The purchase screen lacked a sign-out control even though sign-out was part of the approved behavior. A focused component test was added before implementing the control and sign-out failure feedback.
- Playwright Test `1.65.0` is pinned as a development dependency. `playwright.config.ts` runs one Chromium project against a Vite dev server. The end-to-end test in `tests/e2e/authentication-and-purchase.spec.ts` covers registration, purchase creation, second-user history isolation, sign-out, sign-in, and persisted history.
- The PR-only `browser-workflow` GitHub Actions job installs locked dependencies, Chromium, and the isolated Firebase CLI, then runs the test against local Auth/Firestore emulators using `demo-household-manager`. The ordinary push workflow remains unit/static/build only.
- Strict TDD evidence: the new purchase data-access and screen specifications were committed before implementation. GitHub Actions run [42910675377](https://github.com/codeApprentice17/household-manager/actions/runs/42910675377) demonstrated the expected RED state: seven new tests failed against the unimplemented scaffolds while the existing 41 tests passed. The earlier GREEN run [42911561536](https://github.com/codeApprentice17/household-manager/actions/runs/42911561536) passed 48 unit/component tests and static/build checks. The full first-slice PR gate [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381) then passed 56 unit/component tests, typecheck, the scoped production audit (approved exception only), Firebase browser-bundle verification, production build, 14 emulator tests, and one browser end-to-end test.
- The purchase data-access boundary uses Firestore under `users/{authenticatedUserId}/purchases`; retrieval orders by `purchaseDate` descending and creation writes only to the authenticated user's path. Firestore Security Rules remain the independent authorization boundary. The PR emulator suite passed four purchase retrieval/creation scenarios, five Auth scenarios, and five Firestore Security Rules scenarios, including owner-only access and cross-user denial.
- Firebase remains pinned at `13.2.0` under the previously approved narrow dependency exception. Playwright `1.65.0` is the newly approved, exact-pinned development dependency. No paid service, real Firebase project, or deployment is introduced by this increment.
- AI-executed implementation within approved designs remains the selected collaboration mode; Human PM retains material design, scope, acceptance, and release authority.
- GitHub branch protection is intentionally disabled by Human PM decision. Required PR checks, review, and merge authorization are enforced procedurally; this is the approved operating model, not a project deviation.
- **Process deviation to review:** PR #1 was merged with a regular merge commit, although the documented project default is squash merge. This was not an approved exception and has been surfaced to the Human PM. The documented squash default remains in force unless explicitly amended.

### Approved

- V1 business scope and deferred scope.
- Email/password authentication and per-user data isolation.
- Authentication flows, states, and acceptance behavior.
- Purchase CRUD behavior and acceptance criteria.
- Minimum architecture and responsibility boundaries.
- Technology stack and Firestore data model.
- Purchase retrieval, creation, editing, and deletion technical decompositions.
- Current AI Organization PR testing standard, including integration/browser checks at the PR boundary.
- One-time empty-repository bootstrap approach.
- Firebase `13.2.0` runtime dependency promotion with the narrowly scoped, temporary Firestore gRPC dependency exception and bundle/audit conditions recorded below.

### Accepted temporary development dependency risk (2026-11-10)

The Human PM initially approved temporary acceptance of development-only Firebase Firestore SDK/`@grpc/grpc-js` and isolated Firebase CLI advisories. That approval remains applicable to the Firebase CLI's current development-only dependency tree (14 moderate advisories). The original development-only Firebase SDK scope was superseded by the separate runtime decision below. This is temporary and revocable, not a permanent waiver.

### Accepted runtime dependency exception (2026-11-10)

After a fresh dependency review, the Human PM explicitly approved promoting the Firebase JavaScript SDK to runtime dependencies while the following Firestore dependency-graph findings remain:

- `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`.
- Underlying advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). npm reports four high-severity package entries due to the transitive effects; this is not four distinct underlying advisories.
- Firebase 13.2.0 still pins gRPC to `~1.9.0`; upgrading Firebase alone does not resolve the findings.
- Dedicated Vite browser bundles of the authentication service and Firebase initialization entry point were inspected with source maps. The service bundle previously transformed eleven modules across nine source files; the latest verification passes for both entry points and finds no `@grpc/grpc-js`, `@grpc/proto-loader`, gRPC Node transport, or Firestore modules. This supports the intended browser-only Auth execution path, but does not remove the package audit findings or prove every future build path safe.

**Conditions and exit criteria:**
- Keep Firebase pinned at `13.2.0` and the affected transitive versions at the reviewed lockfile versions until a fresh dependency review. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only.
- `npm run audit:production` must run `npm audit --omit=dev` and permit only the exact package versions, nodes, and advisory IDs above. Unexpected findings, paths, or versions fail the check. A pass must state `ACCEPTED-EXCEPTION`, never “clean”.
- Re-run browser-bundle inspection whenever Firebase imports, build configuration, or SDK versions materially change; verify the browser bundle excludes Node gRPC transport.
- Recheck upstream releases and remove the exception as soon as patched dependencies make it unnecessary. Reassess before release and whenever relevant dependency versions change.
- This approval is limited to the reviewed browser Firebase Auth usage and exact dependency graph. It does not approve Node/server-side use of the vulnerable gRPC transport, dependency overrides, additional Firebase services, or new advisories.

### Remaining work and constraints

- Purchase editing and deletion are implemented on `feature/purchase-edit-delete`; the 70-test routine unit/static/build gate passes. Emulator integration and browser workflow verification are pending the PR gate.
- Real Firebase project setup, hosting configuration, staging verification, and deployment remain separate approval checkpoints.
- GitHub branch protection remains intentionally disabled; procedural PR verification and explicit Human PM merge authorization are the approved controls.
- The old feature branches remain on GitHub. Do not reuse or delete them without a separate decision; `feature/verify-signout-red` is retained as historical RED evidence.

### Next work

1. Synchronize README, readiness plan, and this context with the feature-branch implementation and current test evidence.
2. Verify the synchronized documentation commit's routine checks, then open a regular (non-draft) PR from `feature/purchase-edit-delete` to `develop`.
3. Inspect all PR checks, especially the new emulator-backed update/delete service tests and Playwright edit/delete workflow. Resolve any failures before asking for merge authorization.
4. Obtain explicit Human PM approval before squash-merging the feature PR into `develop`; only `develop` may later be promoted to `main`.
5. Do not create a real Firebase project, configure billing, deploy, or promote to `main` without separate explicit approval.

## Decision authority and collaboration

The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization. AI roles should challenge material assumptions, make explicit recommendations, execute approved engineering work, and never infer human approval. Routine engineering verification is owned by AI engineering when authorized tools are available.
