# Household Manager

Household Manager is a personal household purchase-history application. It is currently in the initial V1 implementation stage.

> **Current state:** The React/Vite scaffold, component-test harness, Firebase Auth/Firestore emulator configuration, authentication service, and Firestore ownership/security-rule tests are established. Registration, sign-in, and sign-out service operations have unit and emulator coverage. The application root still renders no user-facing interface; authentication state/UI and purchase workflows remain to be implemented in subsequent test-first increments.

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
| `npm run typecheck` | Run TypeScript checks without emitting files |
| `npm run audit:production` | Audit production dependencies; permits only the explicitly approved, version-locked Firebase gRPC exception and fails on other findings |
| `npm run verify:firebase-browser-bundle` | Build the Auth service with source maps and verify Node gRPC/Firestore modules are excluded |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

Routine development checks are unit/component tests, TypeScript checks, the scoped production dependency audit, Firebase Auth browser-bundle verification, and the production build. Emulator integration/security tests run locally when needed and on pull requests targeting `develop`; they do not run on every edit or ordinary push. Browser user-workflow tests will be added with the complete user workflow.

## Firebase emulator setup

The repository configures local Auth and Firestore emulators on ports 9099 and 8080. Tests use the demo project ID `demo-household-manager`; this prevents emulator requests from reaching a real Firebase project. No production Firebase project, credentials, or billing account is needed for these tests.

The Firebase JavaScript SDK `13.2.0` is pinned as a runtime dependency. `@firebase/rules-unit-testing@6.0.0` is a development dependency compatible with Firebase 13. The Firebase CLI is pinned separately in `tools/firebase-emulator/package-lock.json` and installed only for emulator testing. Emulator binaries are downloaded by the CLI and cached by the CI workflow.

The integration suite exercises application authentication-service registration, sign-in, and sign-out against the demo Auth emulator, local-session restoration, and Firestore Security Rules. Authentication tests use jsdom local storage. These checks cover the service-to-SDK/emulator boundary, not the unfinished authentication state manager or UI.

## Current source layout

```text
src/
  initialization/
    App.tsx
    main.tsx
  services/
    authenticationService.ts
    authenticationService.test.ts
  validation/
    purchaseValidation.ts
    purchaseValidation.test.ts

tests/
  component/
    auditProduction.test.ts
    testHarness.test.tsx
    verifyFirebaseBrowserBundle.test.ts
  integration/
    authentication/
      firebaseAuthentication.test.ts
    firestore-security/
      firestoreRules.test.ts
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
- Authentication state management, startup access gating, authentication UI, Firestore data-access services, browser tests, and hosting are not implemented yet.
- The emulator suite uses a demo project only. No production Firebase project or deployment is configured.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Dependency security note

The production dependency tree currently has an explicitly approved, narrowly scoped exception: npm reports four high-severity vulnerable package entries arising from two underlying `@grpc/grpc-js@1.9.16` advisories (`GHSA-m9gg-hp2v-232j` and `GHSA-f596-whhp-79r4`) through Firebase Firestore. This is not a clean audit. The custom `npm run audit:production` check permits only the exact reviewed versions, dependency paths, and advisory IDs; any new or changed finding fails. A dedicated browser authentication-service bundle was inspected with source maps and contained no gRPC/Node transport modules. The isolated Firebase CLI package separately reports 14 moderate development-only advisories. See `PROJECT-CONTEXT.md` for the approved exception scope and review conditions.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
