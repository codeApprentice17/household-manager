# Household Manager V1 — Acceptance and Assurance Boundaries

This document records the durable V1 acceptance scope and technical verification boundaries. It is not a live tracker for branch, pull-request, CI-run, deployment-progress, or review status; consult the corresponding GitHub workflow records for those details.

The approved product scope, data model, and detailed behavior remain authoritative in the root `PROJECT-CONTEXT.md`.

## 1. Product acceptance scope

V1 provides an authenticated user with a simple application for recording and managing their own household purchase history.

### Authentication

- Register with email and password; successful registration automatically establishes the session.
- Sign in with an existing email/password account.
- Sign out, clear active purchase data from application memory, and return to the authentication screen.
- Restore the Firebase authentication session when the application is reopened.
- Keep purchase access restricted to the authenticated owner.

### Purchase management

- Create a purchase with required item name, positive price, store name, and purchase date.
- Default the purchase date to today while allowing edits.
- View saved purchases ordered newest purchase date first.
- Edit the four approved purchase fields while preserving the existing purchase identity.
- Delete a purchase only after explicit confirmation.
- Retain purchase history across application restarts.
- Keep the entry form visible above purchase history, including when history is empty.
- Show “No purchases yet” when no records exist.
- Preserve entered values after save failure; preserve the saved record after update/delete failure.

### Shopping list

- Add a planned item from a historical purchase, copying item name, price, and store as snapshots.
- Keep planned items separate from purchase history and persistent across reloads.
- Mark a planned item as purchased by opening the existing purchase form with all three values prefilled and purchase date defaulted to today.
- Allow edits to the prefilled values.
- Cancel leaves the planned item unchanged.
- Save the purchase and remove the planned item atomically; on failure retain the planned item and entered values.
- Keep the shopping list within the existing Purchases screen, between the entry form and purchase history.
- Enforce owner-only access to planned items in Firestore Security Rules.
- Detailed approved behavior and acceptance criteria: [Shopping List V1 Business Requirements](business-requirements/shopping-list-v1.md).

### Authorization

- Store purchases under `users/{userId}/purchases/{purchaseId}`.
- Enforce owner-only read/write/update/delete access in Firestore Security Rules.
- Do not treat frontend filtering or hidden UI controls as an authorization boundary.
- Test unauthenticated access denial and cross-user isolation.
- Store planned items under `users/{userId}/plannedItems/{plannedItemId}` and apply equivalent owner-only access and schema validation.

## 2. Verification model

| Layer | Purpose | Environment / execution |
|---|---|---|
| Unit/component | Mandatory, extensive coverage of validation, business rules, service behavior, state transitions, and accessible UI behavior | Vitest + React Testing Library; routine local and GitHub Actions CI |
| End-to-end (E2E) | Small, maintained E2E coverage of critical user journeys and real application/system boundaries | Playwright Chromium + Firebase emulators; GitHub Actions on PRs targeting `develop` or `main` |
| Standalone integration/security | Optional targeted verification for a specific gap not adequately covered by unit or E2E tests; especially direct negative Security Rules and schema checks | Firebase Emulator Suite; manually dispatched GitHub Actions workflow only when a specific gap warrants it |
| Static/build | TypeScript, dependency-policy audit, browser-bundle inspection, and production build | Routine local/GitHub Actions CI |

Routine GitHub Actions CI runs unit/component tests and applicable fast static/build/security checks on pushes to `develop`. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run those checks and the maintained Playwright E2E suite against isolated Firebase Auth and Firestore emulators. CI is not repeated on `main` after a merge; the production deployment workflow first validates successful PR verification evidence for the exact promotion. PR verification runs on open, update, reopen, and ready-for-review events. The suite is small and focused on critical journeys; it does not run on ordinary branch pushes. Standalone integration tests remain optional and require a documented verification rationale. When selected for AI verification, run them through the manually dispatched GitHub Actions workflow; local runs may support diagnosis. All automated Firebase tests use the isolated `demo-household-manager` project, never production data.

Use the repository's verified npm scripts and README setup instructions rather than copying commands from historical task records.

## 3. Production deployment boundaries

- Canonical Firebase Hosting URL: `https://householdmanager.web.app`.
- Firebase project: `expense-tracker-7d9dd`, on the free Spark plan.
- The deployment workflow uses GitHub OIDC / Workload Identity Federation and a dedicated deployer identity; no long-lived service-account key is stored in GitHub.
- The production deploy scope is limited to Firebase Hosting and Firestore Security Rules. It does not deploy Firestore data or indexes.
- No separate staging Firebase project is provisioned. Local development and integration verification use emulators.
- The live Hosting smoke check verifies the HTTP response and application page title. It does not exercise authenticated registration, sign-in, or purchase CRUD against production.
- Technical deployment verification does not constitute Human PM business acceptance. The Human PM evaluates the deployed workflows against the approved V1 behavior and retains acceptance/release authority.

## 4. Security and dependency constraints

The approved runtime dependency exception covers:

`firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`

Underlying advisories:

- `GHSA-m9gg-hp2v-232j` — high severity, CVSS 7.4.
- `GHSA-f596-whhp-79r4` — low severity.

npm reports four high-severity package entries due to the transitive effects; these are not four distinct underlying advisories. The approved audit policy permits only the exact reviewed package versions, dependency paths, and advisory IDs. Any new finding, path, or version requires review. A passing audit must be reported as `ACCEPTED-EXCEPTION`, never as a clean audit.

The isolated Firebase CLI package has a separate development-only acceptance for its current moderate transitive findings. Recheck upstream Firebase/gRPC releases and remove the exceptions when patched dependencies make that possible.

## 5. Explicitly deferred scope

The following capabilities remain outside approved V1 scope:

- Shared household access, invitations, roles, and multiple users sharing one household.
- Multiple accounts per household.
- Reusable item catalogs and store lists.
- Categories and notes.
- Search and filtering.
- Budgets and reporting.
- Password reset, email verification, MFA, and profile management.

Shopping-list behavior is approved for V1 and is no longer deferred. Changes to these boundaries require the appropriate Human PM decision before implementation.
