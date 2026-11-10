# Household Manager — Project Context

## Project identity

- **Repository:** `codeApprentice17/household-manager`
- **Product:** Household Manager
- **Current release scope:** V1
- **Status:** Requirements, core behavior, minimum technical design, test-impact baseline, AI-executed implementation mode, and first-slice file/module decomposition approved. Baseline conformance review complete. React/Vite scaffold, component-test harness, Firebase Auth/Firestore emulator configuration, Firebase Authentication integration tests, and Firestore ownership/security-rule tests are established on `feature/v1-auth-purchase-basics`; application authentication and Firestore data-access behavior remain unimplemented.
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

- Production dependencies currently pass `npm audit --omit=dev --audit-level=moderate` with zero vulnerabilities.
- The root development dependency audit reports 5 high advisories in `@grpc/grpc-js` required transitively by the Firebase Firestore SDK. The isolated Firebase CLI package audit reports 14 moderate advisories in its transitive dependencies.
- Firebase SDK and Firebase CLI are development-only dependencies at this stage. The Human PM has temporarily accepted the current findings only in this development-only scope. Do not move the Firebase SDK into runtime dependencies without a fresh review and explicit approval. Do not suppress or misreport the findings.

## Branch strategy and bootstrap

The default project branch flow is strict:

- `main`: production/release.
- `develop`: shared integration/staging.
- Short-lived working branches: PRs target `develop`.
- Only a `develop`-to-`main` promotion PR may introduce changes to `main`.

The Human PM explicitly approved a one-time empty-repository bootstrap exception: create the initial documentation-only commit on `main`, then create `develop` from that exact commit. This exception does not authorize future direct commits to `main`.

## Current progress

### Current engineering state

- Baseline conformance review completed; findings and readiness gaps are recorded in `docs/v1-readiness-and-first-slice-plan.md` on working branch `feature/v1-auth-purchase-basics`.
- First-slice scope is registration/sign-in, authentication-state restoration, purchase creation/retrieval, and sign-out; editing/deletion remain later V1 slices.
- Detailed test-impact mapping is recorded in the readiness/first-slice plan. Purchase validation completed a verified RED/GREEN cycle. The React component-test harness passes. Firestore Security Rules completed a verified RED/GREEN cycle with five emulator integration tests. `npm ci`, `npm run test:unit` (5 tests), `npm run typecheck`, `npm run audit:production`, and `npm run build` pass locally. `npm run test:integration` passes all nine emulator integration tests (four Firebase Authentication SDK/emulator scenarios and five Firestore security scenarios).
- AI-executed implementation within approved designs is the selected collaboration mode; Human PM retains material design and release authority.
- First-slice file/module decomposition was approved by the Human PM. The TypeScript/Vitest and React Testing Library harness, React/Vite scaffold, committed npm lockfile, purchase validation implementation, README, and CI workflow are present on the working branch. Routine pushes run unit/component tests, TypeScript checks, production dependency audit, and build; PRs to develop additionally run all Firebase Auth/Firestore emulator integration tests. The Firebase CLI is isolated in `tools/firebase-emulator` and installed only by the PR integration job, keeping routine pushes lean. Auth integration tests verify the Firebase SDK/emulator boundary, not application service or UI behavior. Firebase Authentication application behavior, purchase data-access services, browser tests, and deployment remain incomplete. GitHub Actions run [42895717267](https://github.com/codeApprentice17/household-manager/actions/runs/42895717267) **PASS** for dependency installation, unit/component tests, TypeScript, production dependency audit, and build. The PR-only emulator integration job is configured but has not yet run because no PR is open.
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

### Accepted temporary dependency risk (2026-11-10)

The Human PM explicitly approved temporary acceptance of the current development-tooling dependency advisories so implementation can continue while upstream fixes and dependency updates are monitored. This approval is narrowly scoped to the current development-only Firebase Firestore SDK dependency (including its transitive `@grpc/grpc-js` advisory findings) and the isolated Firebase CLI tool package. The current production dependency audit remains clean.

**Conditions and exit criteria:**
- Keep the Firebase SDK and Firebase CLI in development-only dependency groups until runtime integration is ready for review.
- Do not suppress audit output, claim the development dependency tree is vulnerability-free, or broaden this approval to new findings or runtime exposure.
- Recheck advisories and upstream dependency versions before promoting Firebase SDK dependencies into the application runtime and before release.
- Prefer patched upstream releases when available; if a finding remains, present the exact advisory, affected code path/exposure, mitigation, and proposed exception to the Human PM for a fresh decision.
- This is a temporary, revocable risk acceptance, not a permanent waiver.

### Not started / incomplete

- Firebase Authentication application service/state tests and behavior, plus purchase service/data-access integration tests.
- Full PR CI gate is PARTIAL: unit/static/build and Auth/Firestore emulator integration tests are configured; browser/e2e checks remain.
- Complete vertical slice, staging verification, and deployment.
- Branch protection/ruleset verification.

### Next work

1. Implement application authentication service and state behavior through focused unit-test RED/GREEN/REFACTOR, using the passing Auth emulator suite as the integration baseline.
2. Add purchase retrieval/creation behavior and its service/data-access integration tests through strict TDD.
3. Add the approved browser workflow test and maintain the test-impact inventory.
4. Expand the README workflow trace as features are implemented, verify the full PR suite, and only then prepare the feature PR to `develop`.

## Decision authority and collaboration

The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization. AI roles should challenge material assumptions, make explicit recommendations, execute approved engineering work, and never infer human approval. Routine engineering verification is owned by AI engineering when authorized tools are available.
