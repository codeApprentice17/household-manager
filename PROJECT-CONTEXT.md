# Household Manager — Project Context

> **Purpose:** Durable record of the approved product scope, architecture, constraints, and verification boundaries.
> **Last updated:** 2026-11-14
> **Documentation rule:** This file is not a live workflow tracker. Branch, pull-request, CI, deployment-progress, and review lifecycle belong in GitHub workflow records.

## Purpose and approved V1 scope

Household Manager V1 provides an authenticated user with a simple application for recording and managing their own household purchase history.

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

## Approved technology and operating environment

| Concern | Decision |
|---|---|
| Frontend | React + TypeScript + Vite |
| Authentication | Firebase Authentication (email/password) |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting |
| Unit testing | Vitest |
| Component behavior testing | React Testing Library |
| Integration testing | Firebase Emulator Suite |
| Browser testing | Playwright |

- Firebase project: `expense-tracker-7d9dd`.
- The project remains on the free Spark plan; no billing change or paid Firebase service is approved.
- Canonical production Hosting URL: `https://householdmanager.web.app`.
- Local development and automated integration tests use Firebase emulators. The isolated test project is `demo-household-manager`.
- No separate staging Firebase project is provisioned.
- Production deployment uses GitHub OIDC / Google Workload Identity Federation. The deployment identity uses no long-lived service-account key.
- The production deployment publishes Firebase Hosting and the checked-in Firestore Security Rules only. It does not deploy Firestore data or indexes.

## Approved data model and authorization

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

## Verification and acceptance boundaries

- Routine verification covers unit/component tests, TypeScript, the scoped production dependency audit, Firebase browser-bundle inspection, and the production build.
- GitHub Actions runs unit/component tests, TypeScript, the scoped production dependency audit, Firebase browser-bundle verification, and the production build on pushes to `develop`. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run those unit/static checks plus Playwright E2E against isolated Firebase Auth and Firestore emulators. PR checks run on open, update, reopen, and ready-for-review events, against the PR's current merge result. Routine CI is not repeated after a merge to `main`; the production deployment workflow verifies successful PR evidence for the exact promotion before building or deploying.
- The Playwright E2E suite covers account registration, purchase creation, second-account history isolation, persisted-history restoration after sign-in, purchase edit/cancel/update, and delete/cancel/confirm flows through the real browser UI against isolated Firebase Auth and Firestore emulators.
- The Playwright E2E suite runs in GitHub Actions for PRs targeting `develop` or `main`. It verifies only the listed UI journeys and emulator boundaries; it does not establish production-service behavior or untested features.
- Standalone emulator integration tests are optional. The Firestore Security Rules suite is retained for targeted unauthenticated/cross-user authorization and document-schema verification when rules, ownership boundaries, or relevant persistence contracts change. When AI verification needs this suite, run it through the manually dispatched GitHub Actions `CI` workflow; local execution may support diagnosis but does not replace Actions evidence. Other integration tests are used only to close a specific gap.
- The production Hosting smoke check verifies an HTTP response and the application page title. It does not establish that authenticated registration or purchase CRUD works against production.
- Technical verification, Human PM business acceptance, and production/release authorization are separate outcomes. The Human PM retains business acceptance and release authority.
- Firestore Security Rules independently enforce owner-only data access; passing UI tests alone is not sufficient evidence of authorization.

## Security and dependency risk

- Firebase `13.2.0` is a runtime dependency. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only dependencies; the CLI is isolated in `tools/firebase-emulator`.
- The approved runtime dependency exception covers `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`.
- Underlying advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). npm reports four high-severity package entries due to transitive effects; these are not four distinct underlying advisories.
- The Human PM explicitly accepted this narrowly scoped runtime dependency-graph risk. Browser authentication-service bundle inspection found no gRPC/Node transport modules, but this does not remove the dependency findings or establish safety for other runtime paths.
- `npm run audit:production` permits only the exact reviewed package versions, dependency paths, and advisory IDs. Any new finding, path, or version requires review. A passing audit must be reported as `ACCEPTED-EXCEPTION`, never as clean.
- The isolated Firebase CLI package audit has a separate development-only acceptance covering its current moderate transitive findings.
- Recheck upstream Firebase/gRPC releases and remove the exception when patched dependencies make that possible. The exception does not approve Node/server-side use of the vulnerable transport, dependency overrides, additional Firebase services, or new advisories.

## Governance and decision authority

- Follow the current AI Organization standards for progressive development, strict TDD, documentation, repository workflow, verification, and release.
- The project has no approved deviation from the organization-wide feature-delivery and release workflow.
- GitHub branch protection is intentionally disabled. Required checks, review, merge authorization, and release authorization are enforced procedurally; do not describe them as technically enforced.
- The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization.
- AI engineering owns routine authorized implementation and verification. It must challenge material assumptions, preserve evidence, and never infer human approval.
- Keep this context focused on durable project facts. Record workflow lifecycle in GitHub pull requests, Actions runs, releases, or other workflow records.


## Process quality record

The test-first CI-trigger change was verified RED in GitHub Actions run [#43657754196](https://github.com/codeApprentice17/household-manager/actions/runs/43657754196): the updated policy tests failed because the workflow still allowed all branch pushes and the README still described every-branch CI. The failure was in the intended policy assertions; dependency installation and the test runner completed successfully.

- **GREEN — 2026-11-14:** PR verification run [#43657879599](https://github.com/codeApprentice17/household-manager/actions/runs/43657879599) passed: 17 test files / 94 unit-component tests; TypeScript; production dependency audit (`ACCEPTED-EXCEPTION`); Firebase browser-bundle verification; production build; and both Playwright E2E journeys against isolated emulators. Optional standalone integration tests were skipped as designed.

- **2026-11-14:** Approved CI trigger optimization: routine push CI runs on `develop` only; PRs targeting `develop` or `main` retain unit/static/E2E verification, and production deployment continues to require successful PR verification evidence for the exact promotion. The repository test contracts were updated first, observed RED against the previous workflow/documentation, and then the workflow and documentation were changed.

- **2026-11-14:** During the CI policy update, the workflow implementation was committed before the corresponding unit-test workflow contracts were updated. This reversed the strict test-first sequence. The initial PR Actions run exposed the stale assertions; the corrective sequence updated the tests first, confirmed the unit/static suite passed, and then verified the PR E2E suite successfully. No application behavior was changed. Future workflow changes must update and run the relevant test contracts before changing the workflow implementation.

## Testing and CI policy

- Routine push-triggered CI runs unit/component tests and applicable fast static/build/security checks on `develop` only. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run unit/static checks and the maintained Playwright E2E suite in GitHub Actions, against isolated Firebase emulators. E2E runs on open, update, reopen, and ready-for-review events. CI does not run again on `main` after promotion because the production deployment workflow validates successful PR evidence for the exact promotion before deployment.
- The Playwright E2E suite is a small critical-journey suite. It verifies account registration, purchase creation, second-account history isolation, persisted-history restoration after sign-in, purchase edit/cancel/update, and delete/cancel/confirm flows through the real browser UI against isolated Firebase Auth and Firestore emulators. GitHub Actions executes the suite for PRs targeting `develop` or `main`.
- Standalone Firebase emulator integration tests remain optional. The Firestore Security Rules suite provides targeted negative authorization and document-schema coverage not fully represented by the UI E2E journeys; when needed for AI verification, run it through the manually dispatched GitHub Actions `CI` workflow on the relevant branch. Local execution may support diagnosis but does not replace Actions evidence. Other integration tests are run only when they close a specific gap.
- The README describes the user actions, real emulator boundaries, and limits verified by the E2E suite. The V1 readiness plan defines the risk-based test layers and execution milestones; keep both documents synchronized when verification policy or E2E coverage changes.
 routine push CI will run on `develop` only; PRs targeting `develop` or `main` will retain unit/static/E2E verification, and production deployment will continue to require successful PR verification evidence for the exact promotion. The repository test contracts are being updated before the workflow configuration.

- **2026-11-14:** During the CI policy update, the workflow implementation was committed before the corresponding unit-test workflow contracts were updated. This reversed the strict test-first sequence. The initial PR Actions run exposed the stale assertions; the corrective sequence updated the tests first, confirmed the unit/static suite passed, and then verified the PR E2E suite successfully. No application behavior was changed. Future workflow changes must update and run the relevant test contracts before changing the workflow implementation.

## Testing and CI policy

- Routine push-triggered CI runs unit/component tests and applicable fast static/build/security checks on `develop` only. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run unit/static checks and the maintained Playwright E2E suite in GitHub Actions, against isolated Firebase emulators. E2E runs on open, update, reopen, and ready-for-review events. CI does not run again on `main` after promotion because the production deployment workflow validates successful PR evidence for the exact promotion before deployment.
- The Playwright E2E suite is a small critical-journey suite. It verifies account registration, purchase creation, second-account history isolation, persisted-history restoration after sign-in, purchase edit/cancel/update, and delete/cancel/confirm flows through the real browser UI against isolated Firebase Auth and Firestore emulators. GitHub Actions executes the suite for PRs targeting `develop` or `main`.
- Standalone Firebase emulator integration tests remain optional. The Firestore Security Rules suite provides targeted negative authorization and document-schema coverage not fully represented by the UI E2E journeys; when needed for AI verification, run it through the manually dispatched GitHub Actions `CI` workflow on the relevant branch. Local execution may support diagnosis but does not replace Actions evidence. Other integration tests are run only when they close a specific gap.
- The README describes the user actions, real emulator boundaries, and limits verified by the E2E suite. The V1 readiness plan defines the risk-based test layers and execution milestones; keep both documents synchronized when verification policy or E2E coverage changes.
