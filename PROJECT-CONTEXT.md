# Household Manager — Project Context

## Project identity

- **Repository:** `codeApprentice17/household-manager`
- **Product:** Household Manager
- **Current release scope:** V1
- **Status:** Requirements, core behavior, minimum technical design, test-impact baseline, AI-executed implementation mode, and first-slice file/module decomposition approved. Baseline conformance review complete. React/Vite scaffold, Firebase initialization, authentication service/state manager, application access gate, shared registration/sign-in form, and Firestore ownership/security-rule tests are established on `feature/v1-auth-purchase-basics`. Purchase data-access/UI behavior remains unimplemented.
- **Governance:** Governed by `codeApprentice17/personal-ai-organization`. The current written AI Organization standards are authoritative unless the Human PM explicitly approves a documented project-specific deviation.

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

- Baseline conformance review completed; findings and readiness gaps are recorded in `docs/v1-readiness-and-first-slice-plan.md` on working branch `feature/v1-auth-purchase-basics`. The initial source audit found the Firebase initialization file described in earlier continuity notes was not actually present; it has now been added and covered by unit tests.
- First-slice scope is registration/sign-in, authentication-state restoration, purchase creation/retrieval, and sign-out; editing/deletion remain later V1 slices.
- Detailed test-impact mapping is recorded in the readiness/first-slice plan. Purchase validation, authentication service, Firebase initialization, authentication state manager, application access gate, shared authentication form, and authentication page have focused RED/GREEN unit/component coverage. The form supports sign-in/registration switching, email/password input, pending-state protection, and user-facing Firebase error feedback. The Auth emulator suite now exercises the actual application form for registration and verifies the access gate switches to the purchase screen; sign-out returns to sign-in. Firestore Security Rules retain five emulator integration tests. The production-audit exception policy has six unit tests, and the browser-bundle exclusion policy has four unit tests. Latest local verification: 41 unit/component tests pass; all 10 Auth/Firestore emulator integration tests pass; typecheck passes; the scoped production audit policy reports only the approved exception; automated Firebase Auth browser-bundle verification passes; production build passes. The dedicated authentication-service bundle contains nine source files and no gRPC/Node transport or Firestore modules.
- AI-executed implementation within approved designs is the selected collaboration mode; Human PM retains material design and release authority.
- First-slice file/module decomposition was approved by the Human PM. The TypeScript/Vitest and React Testing Library harness, React/Vite scaffold, Firebase initialization, authentication service/state manager, application access gate, shared authentication form/page, purchase validation, dependency-audit policy, README, and CI workflow are present on the working branch. Routine pushes run unit/component tests, TypeScript checks, the scoped production dependency audit, Firebase Auth browser-bundle verification, and build; PRs to develop additionally run all Firebase Auth/Firestore emulator integration tests. The Firebase CLI is isolated in `tools/firebase-emulator` and installed only by the PR integration job, keeping routine pushes lean. The shared authentication form is component-tested and its registration flow is verified end-to-end against the Auth emulator through the actual application gate. Purchase data-access services, purchase UI/workflow, browser tests, and deployment remain incomplete. Latest local verification: 41 unit/component tests and 10 Auth/Firestore emulator integration tests pass; typecheck, scoped production audit (accepted exception only), both Firebase Auth browser-bundle checks, and build pass. GitHub Actions run [42907153514](https://github.com/codeApprentice17/household-manager/actions/runs/42907153514) **PASS** for implementation commit `f3f7bc7`, including unit/component tests, typecheck, scoped production audit, both Firebase Auth browser-bundle checks, and build.
- Branch-protection/ruleset configuration is UNVERIFIED; enforce required checks procedurally until verified.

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

### Not started / incomplete

- Purchase service/data-access behavior, purchase UI, and purchase workflow integration tests.
- Full PR CI gate is PARTIAL: unit/static/build and Auth/Firestore emulator integration tests are configured; browser/e2e checks remain.
- Complete vertical slice, staging verification, and deployment.
- Branch protection/ruleset verification.

### Next work

1. Implement purchase retrieval for the authenticated user and load/error/empty states through strict TDD, building on the established authentication gate.
2. Implement purchase creation and the entry form through strict TDD, including validation, persistence, and state update.
3. Add the approved browser workflow test and maintain the test-impact inventory.
4. Expand the README workflow trace as features are implemented, verify the full PR suite, and only then prepare the feature PR to `develop`.

## Decision authority and collaboration

The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization. AI roles should challenge material assumptions, make explicit recommendations, execute approved engineering work, and never infer human approval. Routine engineering verification is owned by AI engineering when authorized tools are available.
