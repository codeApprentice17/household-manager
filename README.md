# Household Manager

Household Manager is a personal household purchase-history application. V1 includes email/password authentication, owner-scoped purchase creation/history, editing, and deletion.

**Production Hosting:** [https://householdmanager.web.app](https://householdmanager.web.app)  
**Firebase project:** `expense-tracker-7d9dd` (free Spark plan; no billing change). Production deployment publishes Hosting and Firestore Security Rules only; Firestore data and indexes are not deployed. The approved Firebase Firestore/gRPC dependency exception remains `ACCEPTED-EXCEPTION`, not a clean audit.




## Requirements

- Node.js 22.12 or newer
- Java 21 or newer (only for Firebase Emulator Suite tests)
- npm (included with Node.js)

## Setup

Install the application and routine development dependencies:

```sh
npm ci
```

Install the separate Firebase CLI tool package once when you need to run emulator integration tests:

```sh
npm ci --prefix tools/firebase-emulator
```

The Firebase CLI is isolated from the main package so unit-only branch-push CI does not install the emulator CLI; the PR E2E steps install it only when needed.

## Development and verification

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run test:unit` | Run unit and component tests once |
| `npm run test:unit:watch` | Run unit and component tests in watch mode |
| `npm run test:integration` | Start local Firebase Auth/Firestore emulators and run all emulator integration tests |
| `npm run test:e2e` | Run Playwright browser workflow tests against an already-running local app and emulators |
| `npm run test:e2e:integration` | Start local Firebase emulators and run the Playwright browser workflow |
| `npm run typecheck` | Run TypeScript checks without emitting files |
| `npm run audit:production` | Audit production dependencies; permits only the explicitly approved, version-locked Firebase gRPC exception and fails on other findings |
| `npm run verify:firebase-browser-bundle` | Build the Auth service and Firebase initialization entry points with source maps; verify Node gRPC/Firestore modules are excluded |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

On pushes to `develop`, GitHub Actions runs the unit/component suite, TypeScript checks, scoped production dependency audit, Firebase Auth browser-bundle verification, and production build. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run the same unit/static checks plus the Playwright E2E suite against isolated Firebase Auth and Firestore emulators. The production deployment workflow does not trigger a duplicate CI run after a merge to `main`; it first verifies successful unit/static/E2E PR evidence for the exact promotion commit, then builds, deploys, and smoke-checks production. PR verification runs when the PR is opened, updated with new commits, reopened, or marked ready for review. Browser and emulator downloads are cached; the Firebase CLI and Chromium are installed only for PR runs. The standalone emulator integration suite remains optional and is run only when it closes a specific verification gap, especially for direct Firestore authorization and data-contract checks. All automated Firebase tests use the isolated `demo-household-manager` project.


## End-to-end user journeys

The Playwright suite exercises the real application UI against the local Firebase Auth and Firestore emulators. It currently verifies these user-visible journeys:

1. **Create an account and manage a purchase.** A user can register with an email address and password, reach the Purchases screen, create a purchase with its item name, price, store, and date, and see the saved purchase in history.
2. **Keep household purchase histories separate.** After signing out and registering a second account, that account is isolated from the first account's purchase history and sees an empty list. Signing out and signing back in to the first account restores its persisted purchase history.
3. **Edit and delete a purchase safely.** A user can open an existing purchase for editing, cancel an edit without changing the saved record, save updated purchase details, open the delete confirmation, cancel deletion, and then confirm deletion to remove the purchase from history.

These journeys exercise the browser application, Firebase Authentication, Firestore persistence, and the configured Firestore Security Rules in the isolated emulator environment. They verify the specific actions and outcomes listed above; the suite does not verify production-service behavior, email delivery/verification, password reset, shared household access, or other features outside the tested journeys. The suite is intentionally small and is not a substitute for focused unit tests or targeted Security Rules checks.

Run the complete browser journey suite with:

```sh
npm run test:e2e:integration
```

This command starts the isolated Auth and Firestore emulators and then runs Playwright. GitHub Actions runs this E2E command for PRs targeting `develop` or `main`; it remains available for local development and diagnosis.

### Optional targeted emulator integration checks

The separate emulator integration suite includes direct Firestore Security Rules tests for unauthenticated access denial, cross-user read/write denial, and invalid purchase document shapes, alongside targeted Auth and purchase data-access checks. These tests are not part of routine CI or required on every pull request. Run them when a change affects Firestore rules, ownership enforcement, or a persistence contract that the E2E journeys do not fully establish:

```sh
npm run test:integration
```

The Security Rules tests are the main reason to retain this optional integration layer: UI-level account isolation does not replace direct negative tests against the authorization rules. When AI verification requires this suite, trigger the repository's `CI` workflow manually with `workflow_dispatch` on the branch under review. The manual run executes only this optional integration job; it is not part of normal branch-push or PR verification. The local command remains available for developer diagnosis.


## Firebase emulator setup

The repository configures local Auth and Firestore emulators on ports 9099 and 8080. Tests use the demo project ID `demo-household-manager`; this prevents emulator requests from reaching a real Firebase project. In Vite development mode, Firebase initialization defaults to this demo project and connects Auth to `http://127.0.0.1:9099`. To run the app locally, start the Auth emulator in one terminal and Vite in another:

```sh
npm --prefix tools/firebase-emulator exec -- firebase emulators:start --only auth --project demo-household-manager
npm run dev
```

No production Firebase access or billing account is needed for emulator-backed development or tests. The automated test suite continues to use the isolated `demo-household-manager` project ID.

### Firebase Web app configuration and Hosting

The designated evaluation project is `expense-tracker-7d9dd`. Its public Web app settings are provided in `.env.example`. Copy that file to `.env.local` when you want the local Vite app to use the evaluation project's Firebase identifiers:

```sh
cp .env.example .env.local
```

The Firebase API key in this file is browser-client configuration, not a service-account secret. Do not add service-account keys, Admin SDK credentials, or private `.env` files to the repository.

In Vite development mode, Auth and Firestore emulators remain enabled by default—even with the evaluation project ID in `.env.local`. To keep the app and emulators on the same project ID, start both emulators with:

```sh
npm --prefix tools/firebase-emulator exec -- firebase emulators:start --only auth,firestore --project expense-tracker-7d9dd
npm run dev
```

A production Vite build does not connect to the local emulators. The repository's `firebase.json` serves the `dist/` build and rewrites application routes to `/index.html`. This repository-side configuration does not itself create or configure a Hosting site or deploy the application. The canonical evaluation URL is `https://householdmanager.web.app`; the Firebase Hosting site was provisioned in project `expense-tracker-7d9dd` and is the approved production destination. The prior `expense-tracker-7d9dd.web.app` site is retained and is not deleted. Do not set `VITE_USE_FIREBASE_EMULATOR=false` in local development unless you deliberately intend to connect to live Firebase services.

### Automatic Firebase Hosting and Firestore Rules deployment

The approved automatic production deployment uses GitHub Actions to publish the `householdmanager` Hosting site (`https://householdmanager.web.app`) and the repository's Firestore Security Rules only after a promotion PR reaches `main`. Pull requests targeting both `develop` and `main` run unit/static checks and the Playwright E2E suite against isolated Firebase Auth and Firestore emulators. The E2E suite runs when a PR is opened, updated, reopened, or marked ready for review. The production workflow runs on pushes to `main`, identifies the merged PR associated with that exact merge commit, and verifies a successful unit/static/E2E CI run for the PR's exact head SHA before building or deploying. Optional standalone integration tests remain outside routine PR CI. Merges into `develop` do not deploy to the live site; until a separate staging Firebase project is available, `develop` is verified by CI but has no automatic Hosting deployment. The workflow uses GitHub OIDC / Google Workload Identity Federation and the existing dedicated service account; no long-lived service-account key or Firebase token is stored in GitHub. The deploy command is explicitly scoped to `hosting,firestore:rules`; it does not deploy Firestore data or indexes. A live Hosting smoke check follows. The existing Workload Identity provider is restricted to this repository's exact production deployment workflow and production push event. The existing approved IAM roles and repository variables support deployment; no service-account key or broader IAM role is used.

The workload identity provider is constrained to immutable GitHub repository/owner IDs, the production push event, the production deployment workflow, and the designated production ref. The dedicated deployer service account retains Firebase Hosting Admin, Firebase Rules Admin (`roles/firebaserules.admin`), Service Usage Consumer, and Workload Identity User permissions. The workflow consumes these repository variables:

- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_SERVICE_ACCOUNT`

No Firebase billing change, Firestore data/index deployment, or additional Firebase product is part of this setup. The workflow publishes only the checked-in Firestore Security Rules. No service-account key exists. Production deployment occurs only after a verified promotion PR is merged into `main`; merges into `develop` do not deploy to the live site.

The Firebase JavaScript SDK `13.2.0` is pinned as a runtime dependency. `@firebase/rules-unit-testing@6.0.0` is a development dependency compatible with Firebase 13. The Firebase CLI is pinned separately in `tools/firebase-emulator/package-lock.json` and installed only for emulator testing. Emulator binaries are downloaded by the CLI and cached by the CI workflow.

The integration suite exercises application authentication-service registration, sign-in, and sign-out against the demo Auth emulator, local-session restoration, the registration-to-purchase-gate transition, Firestore ownership/schema rules, and purchase service update/delete behavior. The Playwright workflows run through the real browser UI: registration, purchase creation, second-user isolation, sign-out, persisted-history restoration, and the edit/cancel/update/delete-confirmation/cancel-deletion/confirmed-deletion sequence.

## Current source layout

```text
src/
  styles.css                 # Shared visual tokens and responsive presentation rules
  initialization/
    App.tsx
    ApplicationAccessGate.tsx (+ test)
    firebase.ts (+ test)
    firestore.ts
    main.tsx
  screens/
    authentication/
      AuthenticationPage.tsx (+ test)
      form/
        AuthenticationForm.tsx (+ test)
    purchases/
      PurchasePage.tsx (+ test)
      entry-form/
        PurchaseEntryForm.tsx (+ test)
  models/
    Purchase.ts
  state/
    AuthenticationState.tsx (+ test)
  services/
    authenticationService.ts
    authenticationService.test.ts
    purchaseDataAccess.ts
    purchaseDataAccess.test.ts
  validation/
    purchaseValidation.ts
    purchaseValidation.test.ts

tests/
  component/
    auditProduction.test.ts
    testHarness.test.tsx
    verifyFirebaseBrowserBundle.test.ts
    firebaseHostingConfig.test.ts
  e2e/
    authentication-and-purchase.spec.ts
  integration/
    authentication/
      firebaseAuthentication.test.tsx
    firestore-security/
      firestoreRules.test.ts
    purchases/
      purchaseDataAccess.test.ts
  setup.ts

scripts/
  auditProduction.mjs
  auditProduction.d.mts
  verifyFirebaseBrowserBundle.mjs
  verifyFirebaseBrowserBundle.d.mts

tools/
  firebase-emulator/
    package.json
    package-lock.json

.env.example
firebase.json
firestore.rules
index.html
vite.config.ts
vitest.config.ts
vitest.integration.config.ts
```

The shared presentation layer lives in `src/styles.css`. It defines the application-wide color, typography, control, focus, and responsive foundations; screen-specific markup and behavior remain in their screen folders. The Purchases screen currently uses the refreshed visual treatment. Authentication behavior is unchanged; its screen-specific visual treatment is a separate increment.

The approved target organization is screen-first, with page folders and layout-area grouping, plus separate initialization, services, data access, state, models, and validation as responsibilities arise. The target structure is recorded in [the V1 readiness and first-slice plan](docs/v1-readiness-and-first-slice-plan.md); create modules only when their responsibilities are needed.

## Current implementation boundaries

- Purchase input validation is implemented and covered by focused unit tests.
- The React component-testing environment is smoke-tested.
- Firebase Authentication emulator tests cover registration, sign-in, sign-out, and local-session restoration.
- Firestore Security Rules enforce authenticated ownership of purchase subcollections and validate the approved purchase document shape.
- Firestore emulator tests cover unauthenticated access, owner CRUD, cross-user read/write denial, and invalid purchase data.
- The Firebase Authentication service implements registration, sign-in, and sign-out; focused unit tests and Auth emulator tests cover these operations.
- The authentication state manager observes Firebase session changes and exposes loading, authenticated, and unauthenticated states. The application access gate shows loading until Firebase resolves, then selects the authentication or purchase screen. Unit/component tests and an Auth emulator integration test cover the transitions.
- The purchase data-access service retrieves `users/{userId}/purchases` in descending `purchaseDate` order and supports create, update, and delete operations under the explicitly supplied user ID. Updates preserve the existing document ID and return the saved representation after Firestore confirms success. The Firestore client connects to the local emulator in development. Unit tests cover operation paths and failures; emulator tests cover owner update/delete and cross-user denial.
- The purchase screen displays the shared Add/Edit form above history, including during loading and empty-history states. Edit preloads the selected purchase, reuses the same validation, updates the same record, and re-sorts in-memory history only after successful persistence. Cancel discards edits; failed updates retain entered values. Each history item has Edit and Delete actions. Delete requires an accessible confirmation dialog with initial focus on Cancel and Escape-to-cancel; the record leaves history only after successful persistence, while failures retain it and show feedback. Duplicate delete submissions are prevented. The Add form defaults to the user's local calendar date, converts prices to integer cents, and retains values on failure. Successful create/update does not re-fetch the collection. The screen ignores stale retrieval requests if the authenticated user changes while a request is in flight and exposes sign-out with failure feedback.
- The shared authentication form supports registration/sign-in mode switching, required email/password fields, registration password minimum length, pending-state protection, and user-facing Firebase error feedback. The page connects the form to the authentication service; Firebase auth-state observation drives the access gate after successful registration/sign-in. Component tests cover the form and page; an emulator integration test covers registration through the actual application form.
- Purchase retrieval, creation, entry, sign-out, editing, and deletion are part of the approved V1 implementation.
- Automated emulator tests use the isolated `demo-household-manager` project. The evaluation project `expense-tracker-7d9dd` and its public Web app configuration are documented in `.env.example`. Firebase Hosting serves the `dist/` build and rewrites application routes to `/index.html`.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Dependency security note

The production dependency tree currently has an explicitly approved, narrowly scoped exception: npm reports four high-severity vulnerable package entries arising from two underlying `@grpc/grpc-js@1.9.16` advisories (`GHSA-m9gg-hp2v-232j` and `GHSA-f596-whhp-79r4`) through Firebase Firestore. This is not a clean audit. The custom `npm run audit:production` check permits only the exact reviewed versions, dependency paths, and advisory IDs; any new or changed finding fails. A dedicated browser authentication-service bundle was inspected with source maps and contained no gRPC/Node transport modules. The isolated Firebase CLI package separately reports 14 moderate development-only advisories. See `PROJECT-CONTEXT.md` for the approved exception scope and review conditions.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
