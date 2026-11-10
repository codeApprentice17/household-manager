# Household Manager

Household Manager is a personal household purchase-history application. The authentication and purchase creation/history workflow are merged into `develop`. The approved purchase edit/delete increment is implemented on `feature/purchase-edit-delete` and awaits full PR verification and explicit merge authorization.

> **Current state (2026-11-10):** `develop` is at PR #5 merge commit `a8fa057ae402eae17347de2b4b987117d1348b06`. The feature branch adds purchase editing and deletion: existing values load into the shared form, edits preserve the Firestore document ID and re-sort history after successful persistence, cancel discards unsaved changes, and deletion requires an accessible confirmation dialog. Failed updates retain edit values; failed deletions retain the saved record. The confirmation dialog moves initial focus to Cancel and supports Escape-to-cancel. Routine GitHub Actions run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385) passed 70 unit/component tests, TypeScript, the production dependency audit with the approved `ACCEPTED-EXCEPTION`, Firebase browser-bundle verification, and the production build. New emulator-backed service tests and Playwright edit/delete coverage are awaiting PR-only verification. No real Firebase project, billing, or deployment is configured or authorized.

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

Routine development checks are unit/component tests, TypeScript checks, the scoped production dependency audit, Firebase Auth browser-bundle verification, and the production build. Emulator integration/security tests and Playwright browser tests run locally when needed and on pull requests targeting `develop`; they do not run on every edit or ordinary push. Both test layers use the isolated `demo-household-manager` Firebase project. The browser job installs Chromium and the isolated Firebase CLI only at the PR boundary.

## Firebase emulator setup

The repository configures local Auth and Firestore emulators on ports 9099 and 8080. Tests use the demo project ID `demo-household-manager`; this prevents emulator requests from reaching a real Firebase project. In Vite development mode, Firebase initialization defaults to this demo project and connects Auth to `http://127.0.0.1:9099`. To run the app locally, start the Auth emulator in one terminal and Vite in another:

```sh
npm --prefix tools/firebase-emulator exec -- firebase emulators:start --only auth --project demo-household-manager
npm run dev
```

No production Firebase project, credentials, or billing account is needed for emulator-backed development or tests.

For a non-emulator development environment or production build, provide `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, and `VITE_FIREBASE_PROJECT_ID`. Development can opt out of the Auth emulator by setting `VITE_USE_FIREBASE_EMULATOR=false`. Do not commit real `.env` files or privileged credentials. A real Firebase project is not required for the current implementation increment; it will be a separate setup checkpoint before testing against a real Firebase environment or deploying.

The Firebase JavaScript SDK `13.2.0` is pinned as a runtime dependency. `@firebase/rules-unit-testing@6.0.0` is a development dependency compatible with Firebase 13. The Firebase CLI is pinned separately in `tools/firebase-emulator/package-lock.json` and installed only for emulator testing. Emulator binaries are downloaded by the CLI and cached by the CI workflow.

The integration suite exercises application authentication-service registration, sign-in, and sign-out against the demo Auth emulator, local-session restoration, the registration-to-purchase-gate transition, Firestore ownership/schema rules, and purchase service update/delete behavior. The Playwright workflows run through the real browser UI: registration, purchase creation, second-user isolation, sign-out, persisted-history restoration, and the edit/cancel/update/delete-confirmation/cancel-deletion/confirmed-deletion sequence. The new edit/delete emulator and browser tests are awaiting PR verification.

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
      PurchasePage.tsx (+ test)\n      entry-form/\n        PurchaseEntryForm.tsx (+ test)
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
- The purchase data-access service retrieves `users/{userId}/purchases` in descending `purchaseDate` order and supports create, update, and delete operations under the explicitly supplied user ID. Updates preserve the existing document ID and return the saved representation after Firestore confirms success. The Firestore client connects to the local emulator in development. Unit tests cover operation paths and failures; new emulator tests cover owner update/delete and cross-user denial (PR verification pending).
- The purchase screen displays the shared Add/Edit form above history, including during loading and empty-history states. Edit preloads the selected purchase, reuses the same validation, updates the same record, and re-sorts in-memory history only after successful persistence. Cancel discards edits; failed updates retain entered values. Each history item has Edit and Delete actions. Delete requires an accessible confirmation dialog with initial focus on Cancel and Escape-to-cancel; the record leaves history only after successful persistence, while failures retain it and show feedback. Duplicate delete submissions are prevented. The Add form defaults to the user's local calendar date, converts prices to integer cents, and retains values on failure. Successful create/update does not re-fetch the collection. The screen ignores stale retrieval requests if the authenticated user changes while a request is in flight and exposes sign-out with failure feedback.
- The shared authentication form supports registration/sign-in mode switching, required email/password fields, registration password minimum length, pending-state protection, and user-facing Firebase error feedback. The page connects the form to the authentication service; Firebase auth-state observation drives the access gate after successful registration/sign-in. Component tests cover the form and page; an emulator integration test covers registration through the actual application form.
- Purchase retrieval, creation, entry, and sign-out are merged into `develop` through PR #2. Its PR gate passed unit/static/build, Firebase emulator integration/security, and Playwright browser jobs in GitHub Actions run [42918339026](https://github.com/codeApprentice17/household-manager/actions/runs/42918339026). Purchase editing/deletion is implemented on `feature/purchase-edit-delete`; routine checks pass in run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385). Full emulator/browser verification and merge authorization are pending. Hosting is not configured.
- The emulator suite uses a demo project only. No production Firebase project or deployment is configured.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Dependency security note

The production dependency tree currently has an explicitly approved, narrowly scoped exception: npm reports four high-severity vulnerable package entries arising from two underlying `@grpc/grpc-js@1.9.16` advisories (`GHSA-m9gg-hp2v-232j` and `GHSA-f596-whhp-79r4`) through Firebase Firestore. This is not a clean audit. The custom `npm run audit:production` check permits only the exact reviewed versions, dependency paths, and advisory IDs; any new or changed finding fails. A dedicated browser authentication-service bundle was inspected with source maps and contained no gRPC/Node transport modules. The isolated Firebase CLI package separately reports 14 moderate development-only advisories. See `PROJECT-CONTEXT.md` for the approved exception scope and review conditions.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
