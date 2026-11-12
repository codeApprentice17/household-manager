# Household Manager

Household Manager is a personal household purchase-history application. Authentication, purchase creation/history, and purchase editing/deletion are merged into `develop`.

> **Current state (2026-11-12):** PR #6 was squash-merged as `31f2effb1565a9091ffbce867e01f535fac669ea`; its full verification [42928342528](https://github.com/codeApprentice17/household-manager/actions/runs/42928342528) passed 70 unit/component tests and static/build checks, 17 Firebase emulator integration/security tests, and two Playwright Chromium workflows. Post-merge routine run [42928787821](https://github.com/codeApprentice17/household-manager/actions/runs/42928787821) also passed. Firebase project `expense-tracker-7d9dd` is designated for a personal evaluation deployment; its Auth, Firestore, and Web app are enabled. The repository now contains Firebase Hosting configuration for the Vite SPA. PR #8 full verification [43022209216](https://github.com/codeApprentice17/household-manager/actions/runs/43022209216) passed all three jobs: 73 unit/component tests and static/build checks, 17 emulator integration/security tests, and two Playwright Chromium workflows. The initial evaluation release used the default site `expense-tracker-7d9dd.web.app`; PR #11 established `https://householdmanager.web.app` as the canonical Hosting destination. The production GitHub Actions workflow is configured to publish the checked-in Firestore Security Rules alongside Hosting only after a verified promotion PR reaches `main`; merges to `develop` do not publish to the live site. No Firestore data or indexes are deployed. No billing change has been made. The approved Firebase Firestore/gRPC dependency exception remains `ACCEPTED-EXCEPTION`, not a clean audit.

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

The Firebase CLI is isolated from the main package so routine unit-test CI does not install the emulator CLI.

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

Routine development checks are unit/component tests, TypeScript checks, the scoped production dependency audit, Firebase Auth browser-bundle verification, and the production build. Emulator integration/security tests and Playwright browser tests run locally when needed and on pull requests targeting `develop` or `main`; they do not run on every edit or ordinary push. Both test layers use the isolated `demo-household-manager` Firebase project. The browser job installs Chromium and the isolated Firebase CLI only at the PR boundary.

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

A production Vite build does not connect to the local emulators. The repository's `firebase.json` serves the `dist/` build and rewrites application routes to `/index.html`. This repository-side configuration does not itself create or configure a Hosting site or deploy the application. The canonical evaluation URL is `https://householdmanager.web.app`; the Firebase Hosting site must be provisioned once in project `expense-tracker-7d9dd` before the destination-change PR is merged. The prior `expense-tracker-7d9dd.web.app` site is retained and is not deleted. Do not set `VITE_USE_FIREBASE_EMULATOR=false` in local development unless you deliberately intend to connect to live Firebase services.

### Automatic Firebase Hosting and Firestore Rules deployment

The approved automatic production deployment uses GitHub Actions to publish the `householdmanager` Hosting site (`https://householdmanager.web.app`) and the repository's Firestore Security Rules only after a verified promotion PR reaches `main`. Pull requests targeting both `develop` and `main` run all three required CI jobs: unit/static checks, Firebase emulator integration tests, and browser workflow tests. The production workflow runs on pushes to `main`, identifies the merged PR associated with that exact merge commit, and verifies all three successful CI jobs for the PR's exact head SHA before building or deploying. Merges into `develop` do not deploy to the live site; until a separate staging Firebase project is available, `develop` is verified by CI but has no automatic Hosting deployment. The workflow uses GitHub OIDC / Google Workload Identity Federation and the existing dedicated service account; no long-lived service-account key or Firebase token is stored in GitHub. The deploy command is explicitly scoped to `hosting,firestore:rules`; it does not deploy Firestore data or indexes. A live Hosting smoke check follows. Before the first production deployment, rerun `bash scripts/configure-github-oidc.sh` from Cloud Shell to update the existing Workload Identity provider so it permits only the exact deployment workflow on `main` push. This updates the provider condition and reasserts existing roles; it does not create a service-account key or add broader IAM roles.

The one-time IAM setup is performed from Google Cloud Shell after the workflow PR is reviewed. Run:

```sh
bash scripts/configure-github-oidc.sh
```

The script creates or updates the GitHub Actions workload identity pool/provider, constrains the provider to immutable numeric GitHub repository/owner IDs, the `push` event, `refs/heads/main`, and the exact production deployment workflow file, creates the dedicated deployer service account if needed, and reasserts Firebase Hosting Admin, Firebase Rules Admin (`roles/firebaserules.admin`), Service Usage Consumer, and Workload Identity User permissions already approved for deployment. If the GitHub CLI is authenticated, it also creates the repository variables automatically; otherwise add the printed values at **Settings → Secrets and variables → Actions → Variables**:

- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_SERVICE_ACCOUNT`

No Firebase billing change, Firestore data/index deployment, or additional Firebase product is part of this setup. The workflow publishes only the checked-in Firestore Security Rules. Do not create a service-account key. The workflow deploys only after a merged PR to `develop`; production promotion remains a separate decision.

The Firebase JavaScript SDK `13.2.0` is pinned as a runtime dependency. `@firebase/rules-unit-testing@6.0.0` is a development dependency compatible with Firebase 13. The Firebase CLI is pinned separately in `tools/firebase-emulator/package-lock.json` and installed only for emulator testing. Emulator binaries are downloaded by the CLI and cached by the CI workflow.

The integration suite exercises application authentication-service registration, sign-in, and sign-out against the demo Auth emulator, local-session restoration, the registration-to-purchase-gate transition, Firestore ownership/schema rules, and purchase service update/delete behavior. The Playwright workflows run through the real browser UI: registration, purchase creation, second-user isolation, sign-out, persisted-history restoration, and the edit/cancel/update/delete-confirmation/cancel-deletion/confirmed-deletion sequence. The edit/delete emulator and browser tests passed in PR #6 run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778).

## Current source layout

```text
src/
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

The approved target organization is screen-first, with page folders and layout-area grouping, plus separate initialization, services, data access, state, models, and validation as responsibilities arise. The target structure is recorded in [the V1 readiness and first-slice plan](docs/v1-readiness-and-first-slice-plan.md); create modules only when their responsibilities are needed.

## Current implementation boundaries

- Purchase input validation is implemented and covered by focused unit tests.
- The React component-testing environment is smoke-tested.
- Firebase Authentication emulator tests cover registration, sign-in, sign-out, and local-session restoration.
- Firestore Security Rules enforce authenticated ownership of purchase subcollections and validate the approved purchase document shape.
- Firestore emulator tests cover unauthenticated access, owner CRUD, cross-user read/write denial, and invalid purchase data.
- The Firebase Authentication service implements registration, sign-in, and sign-out; focused unit tests and Auth emulator tests cover these operations.
- The authentication state manager observes Firebase session changes and exposes loading, authenticated, and unauthenticated states. The application access gate shows loading until Firebase resolves, then selects the authentication or purchase screen. Unit/component tests and an Auth emulator integration test cover the transitions.
- The purchase data-access service retrieves `users/{userId}/purchases` in descending `purchaseDate` order and supports create, update, and delete operations under the explicitly supplied user ID. Updates preserve the existing document ID and return the saved representation after Firestore confirms success. The Firestore client connects to the local emulator in development. Unit tests cover operation paths and failures; emulator tests cover owner update/delete and cross-user denial (17 integration tests passed in PR #6 run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778)).
- The purchase screen displays the shared Add/Edit form above history, including during loading and empty-history states. Edit preloads the selected purchase, reuses the same validation, updates the same record, and re-sorts in-memory history only after successful persistence. Cancel discards edits; failed updates retain entered values. Each history item has Edit and Delete actions. Delete requires an accessible confirmation dialog with initial focus on Cancel and Escape-to-cancel; the record leaves history only after successful persistence, while failures retain it and show feedback. Duplicate delete submissions are prevented. The Add form defaults to the user's local calendar date, converts prices to integer cents, and retains values on failure. Successful create/update does not re-fetch the collection. The screen ignores stale retrieval requests if the authenticated user changes while a request is in flight and exposes sign-out with failure feedback.
- The shared authentication form supports registration/sign-in mode switching, required email/password fields, registration password minimum length, pending-state protection, and user-facing Firebase error feedback. The page connects the form to the authentication service; Firebase auth-state observation drives the access gate after successful registration/sign-in. Component tests cover the form and page; an emulator integration test covers registration through the actual application form.
- Purchase retrieval, creation, entry, sign-out, editing, and deletion are merged into `develop`; PR #6 full verification passed in run [42928342528](https://github.com/codeApprentice17/household-manager/actions/runs/42928342528), and post-merge routine checks passed in [42928787821](https://github.com/codeApprentice17/household-manager/actions/runs/42928787821).
- Automated emulator tests use the isolated `demo-household-manager` project. The personal evaluation project `expense-tracker-7d9dd` is designated and its Web app client configuration is documented in `.env.example`. Firebase Hosting is configured in the repository for `dist/` and SPA fallback. PR #8 full verification passed 73 unit/component tests, 17 emulator integration/security tests, and two Playwright Chromium workflows in run [43022209216](https://github.com/codeApprentice17/household-manager/actions/runs/43022209216). The Firebase Hosting product/site has not yet been inspected or provisioned, and no deployment has occurred.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Dependency security note

The production dependency tree currently has an explicitly approved, narrowly scoped exception: npm reports four high-severity vulnerable package entries arising from two underlying `@grpc/grpc-js@1.9.16` advisories (`GHSA-m9gg-hp2v-232j` and `GHSA-f596-whhp-79r4`) through Firebase Firestore. This is not a clean audit. The custom `npm run audit:production` check permits only the exact reviewed versions, dependency paths, and advisory IDs; any new or changed finding fails. A dedicated browser authentication-service bundle was inspected with source maps and contained no gRPC/Node transport modules. The isolated Firebase CLI package separately reports 14 moderate development-only advisories. See `PROJECT-CONTEXT.md` for the approved exception scope and review conditions.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
