# Household Manager

Household Manager is a personal household purchase-history application. It is currently in the initial V1 implementation stage.

> **Current state:** The React/Vite application scaffold and basic test harness are established. The application root intentionally renders no user-facing interface yet; approved authentication and purchase workflows will be implemented in subsequent test-first increments.

## Requirements

- Node.js 22.12 or newer
- npm (included with Node.js)

## Setup

Install the exact dependency versions recorded in the lockfile:

```sh
npm ci
```

## Development and verification

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run test:unit` | Run unit and component tests once |
| `npm run test:unit:watch` | Run tests in watch mode |
| `npm run typecheck` | Run TypeScript checks without emitting files |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm audit --audit-level=moderate` | Check installed dependencies for known vulnerabilities |

Routine development checks are unit/component tests, TypeScript checks, and the production build. Firebase emulator integration/security tests and browser tests will be added as their application behavior is implemented; they are not part of the current scaffold.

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
  setup.ts

index.html
vite.config.ts
vitest.config.ts
```

The approved target organization is screen-first, with UI grouped by screen and visual area, and shared initialization, services, data access, state, models, and validation separated by responsibility. The target structure is recorded in [the V1 readiness and first-slice plan](docs/v1-readiness-and-first-slice-plan.md); create modules only when their responsibilities are needed.

## Current implementation boundaries

- Purchase input validation is implemented and covered by focused unit tests.
- The React component-testing environment is smoke-tested.
- Authentication, Firestore access, security rules, emulator tests, browser tests, and hosting are not implemented yet.
- No production Firebase project or deployment is configured.
- Do not add credentials, service-account keys, or other secrets to the repository.

## Project decisions and continuity

See [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md) for approved requirements, architecture, behavior, and project decisions. See [docs/v1-readiness-and-first-slice-plan.md](docs/v1-readiness-and-first-slice-plan.md) for the implementation sequence and verification inventory.
