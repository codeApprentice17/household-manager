# Household Manager

Household Manager is a personal household purchase-history application. It is currently in the initial V1 implementation stage.

> **Current state:** The React/Vite scaffold, component-test harness, Firebase Auth/Firestore emulator configuration, Firebase Authentication integration tests, and Firestore ownership/security-rule tests are established. The application root intentionally renders no user-facing interface yet; approved authentication and purchase workflows will be implemented in subsequent test-first increments.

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
| `npm run audit:production` | Audit production dependencies for moderate-or-higher vulnerabilities |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

Routine development checks are unit/component tests, TypeScript checks, production dependency audit, and the production build. Emulator integration/security tests run locally when needed and on pull requests targeting `develop`; they do not run on every edit or ordinary push. Browser tests will be added with the complete user workflow.

## Firebase emulator setup

The repository configures local Auth and Firestore emulators on ports 9099 and 8080. Tests use the demo project ID `demo-household-manager`; this prevents emulator requests from reaching a real Firebase project. No production Firebase project, credentials, or billing account is needed for these tests.

The Firebase SDK and rules testing library are pinned in the root development dependencies. The Firebase CLI is pinned separately in `tools/firebase-emulator/package-lock.json`, and is installed only for emulator testing. Emulator binaries are downloaded by the CLI and cached by the CI workflow.

The integration suite exercises Firebase Authentication registration, sign-in, sign-out, local-session restoration, and Firestore Security Rules. Authentication tests use jsdom local storage and the demo Auth emulator; they verify the Firebase SDK/emulator boundary, not application authentication-service or UI behavior.

## Current source layout

```text
src/
  initialization/
    App.tsx       # Application component root (currently empty)
    main.tsx      # React DOM entry point
  validation/
    purchaseValidation.ts
    purchaseValidation.test.ts

tests/
  component/
    testHarness.test.tsx
  integration/
    authentication/
      firebaseAuthentication.test.ts
    firestore-security/
      firestoreRules.test.ts
  setup.ts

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
- Firebase Authentication application behavior, Firestore data-access services, browser tests, and hosting are not implemented yet.
- The emulator suite uses a demo project only. No production Firebase project or deployment is configured.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Dependency security note

The production dependency audit reports zero vulnerabilities. The full root development dependency audit reports 5 high advisories in the Firestore SDK's transitive `@grpc/grpc-js` dependency. The isolated Firebase CLI package audit reports 14 moderate advisories in its transitive dependencies. These are development-only at this stage. Resolve the advisories or obtain explicit Human PM acceptance of a scoped exception before moving the Firebase SDK into runtime dependencies. See the project readiness plan for details.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
