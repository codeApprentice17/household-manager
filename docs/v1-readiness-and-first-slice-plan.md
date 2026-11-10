# Household Manager V1 — Readiness and First-Slice Plan

**Status:** First-slice design approved; React/Vite scaffold, component-test harness, Auth/Firestore emulator configuration, Firebase Authentication integration suite, and Firestore Security Rules suite verified locally; Firebase-backed application behavior not yet started.
**Working branch:** `feature/v1-auth-purchase-basics` (branched from `develop`)  
**Authority:** Approved requirements and technical decisions in `PROJECT-CONTEXT.md`; current AI Organization standards are authoritative.

## 1. Baseline conformance review

### 1.1 Repository baseline observed

The repository was inspected on `develop` after the approved bootstrap.

| Area | Observed state | Conformance / action |
|---|---|---|
| Branch model | `main` and `develop` exist; this first-slice working branch is based on `develop`. | Conforms to strict branch-flow default. |
| Project continuity | Root `PROJECT-CONTEXT.md` exists and records approved scope and decisions. | Present; update as implementation progresses. |
| Application UI | React/Vite entry point and intentionally empty application root exist; no user-facing screens or behavior yet. | Scaffold verified; implement approved screens test-first. |
| Package/toolchain | React 19, TypeScript, Vite 7, Vitest 4, React Testing Library, jsdom, Firebase SDK/rules testing, configs, scripts, and lockfiles are present. Firebase CLI is isolated in `tools/firebase-emulator`. | Main install remains lean; CLI is installed only for emulator integration jobs. |
| README | Root onboarding README exists with verified setup and command descriptions plus current source map. | Expand workflow trace as features are implemented. |
| Tests | Four purchase-validation tests, one React component-harness smoke test, four Firebase Authentication emulator integration tests, and five Firestore Security Rules emulator tests pass. | Validation and rules completed RED/GREEN; Auth emulator boundary is verified; application auth component/service, purchase service, and browser tests remain. |
| CI | GitHub Actions workflow runs unit/component tests, TypeScript, production dependency audit, and build; PRs to develop additionally install the isolated CLI and run all Firebase emulator integration tests. | Latest push run [42894194561](https://github.com/codeApprentice17/household-manager/actions/runs/42894194561) **PASS**; PR-only emulator job is configured but not yet exercised. Browser/e2e PR checks remain. |
| Firebase | Local Auth/Firestore emulator configuration and Firestore Security Rules now exist; no production Firebase project, credentials, indexes, or hosting configuration. | Emulator-backed security suite passes; application services and production project remain separate work. |
| Deployment | No hosting deployment or staging environment. | Not part of this implementation slice unless separately approved. |
| Secrets/configuration | No environment/configuration contract exists. | Define safe public Firebase client configuration and secret-handling rules during bootstrap; never commit credentials or service-account keys. |
| Branch protection | The available GitHub connection did not expose branch-protection/ruleset inspection. | **UNVERIFIED**; do not claim technical enforcement. Apply required checks and human merge authorization procedurally until verified. |

At the time of the initial review, no production behavior, application configuration, Firebase project, deployment, or test code existed. Since then, the first focused validation tests and their minimum implementation have been added on the working branch.

### 1.2 Governance conformance

The approved project decisions and current implementation approach align with the current AI Organization standards:

- Strict TDD: focused unit-test RED for the intended reason, smallest GREEN implementation, then refactor.
- Minimum test harness first; run the first executable test before adding application behavior.
- Routine development: unit tests and fast static checks only.
- Pull requests into `develop`: all applicable automated unit, static/configuration, Firebase emulator integration/security, and browser tests.
- Test impact inventory maintained and synchronized with the feature.
- Feature branches contain the complete vertical slice and are not opened as PRs while the slice is still being designed or implemented.
- Working branches target `develop`; only a reviewed and explicitly authorized `develop` promotion may reach `main`.
- GitHub/cloud execution is preferred over dependence on the Human PM's local computer.
- README, module map, behavior walkthrough, and project continuity are maintained as implementation is delivered.

No governance exception is requested.

### 1.3 Readiness assessment

| Readiness item | Status | Evidence / remaining work |
|---|---|---|
| Business requirements | PASS | Approved and recorded in project context. |
| Business-level first-slice flow | PASS | Approved authentication → purchase creation/retrieval → sign-out flow. |
| Technology selection | PASS | React, TypeScript, Vite, Firebase Auth, Firestore, Firebase Hosting, Vitest, Testing Library, Firebase Emulator Suite, and Playwright where appropriate. |
| Responsibility architecture | PASS | Purchase and authentication responsibilities approved. |
| Test impact baseline | PASS — planning baseline | Detailed initial mapping is in §4; update exact test paths and dispositions as files are created. |
| Repository baseline review | PASS — findings recorded | This document. |
| Implementation mode | PASS | AI-executed within Human PM-approved requirements/design; Human PM retains material decision and release authority. |
| Detailed file/module decomposition | PASS — approved | Human PM approved §3; it remains a responsibility map, not a mandate to create every file. |
| Unit/component test harness | PARTIAL | React Testing Library + jsdom smoke test and four validation tests pass; `npm ci`, typecheck, and build pass locally. Feature component tests remain. |
| Firestore emulator and security-rule harness | PASS — initial scope | Auth and Firestore emulators configured; four Auth SDK/emulator tests and five Firestore ownership/schema tests pass locally. Application-level authentication behavior remains unimplemented. |
| CI full PR gate | PARTIAL | Push checks include unit/component tests, TypeScript, production dependency audit, and build. PRs additionally run Auth and Firestore emulator integration tests; latest push run is successful, but the PR-only job has not yet run on an open PR. Browser/e2e job remains. |
| README and verified developer commands | PARTIAL | Setup and core commands documented; full feature workflow trace will be added with implementation. |
| Firebase project/hosting | NOT STARTED | Not required to begin emulator-backed development; any real project creation or deployment is a separate consequential step requiring approval. |

**Conclusion:** The React/Vite scaffold, component-test harness, Auth/Firestore emulator configuration, Firebase Authentication integration suite, and Firestore ownership/schema security suite are operational. Local unit/component tests, four Auth emulator tests, five Firestore integration tests, typecheck, build, and production dependency audit pass. The project is still **not ready for the full vertical slice**: application authentication and purchase components/services, browser tests, and the complete PR gate remain outstanding.

## 2. First vertical slice

### 2.1 Included behavior

The first vertical slice delivers one complete authenticated purchase-entry workflow:

1. User opens the application.
2. Application waits for Firebase authentication state to resolve.
3. Unauthenticated user sees the shared Register / Sign in screen.
4. User registers with email/password or signs in with existing credentials.
5. Firebase establishes the authenticated session.
6. Application retrieves only the authenticated user's purchase history.
7. User enters item name, positive price, store, and purchase date.
8. Application validates the input and stores the purchase under the authenticated user's Firestore path.
9. After Firestore confirms success, application adds the saved record to displayed history, newest purchase date first, and clears the form.
10. User signs out; session ends, active purchase data is cleared from application memory, and the authentication screen is shown.
11. On a later visit, a still-authenticated user has their session restored and their own purchase history loaded.

### 2.2 Explicitly excluded from this slice

- Editing and deleting purchases (approved V1 behavior, later vertical slices).
- Search, filtering, categories, notes, budgets, reporting, and shopping lists.
- Shared household access, invitations, roles, and multiple users sharing one household.
- Password reset, email verification, MFA, profile management.
- Production deployment and release to `main`.

### 2.3 Acceptance scope carried into this slice

- Registration criteria REG-01 through REG-05.
- Sign-in criteria AUTH-01 through AUTH-06.
- Approved authentication initialization, session restoration, sign-out, and access-gate behavior.
- Purchase retrieval criteria PUR-READ-01 through PUR-READ-06.
- Purchase creation criteria PUR-CREATE-01 through PUR-CREATE-09.
- Cross-user and unauthenticated Firestore access denial.
- The approved user-visible workflow and persistence behavior.

The existing approved acceptance criteria remain the source of truth; this plan does not redefine them.

## 3. Approved module and file organization

The approved structure follows the responsibility boundaries and the Human PM's preference to organize UI by screen first, then by visual area, with shared initialization, services/data access, models, and utilities separate.

```text
src/
  initialization/
    firebase.ts
    App.tsx
    main.tsx

  screens/
    authentication/
      AuthenticationPage.tsx
      form/
        AuthenticationForm.tsx
        AuthenticationForm.test.tsx

    purchases/
      PurchasePage.tsx
      entry-form/
        PurchaseEntryForm.tsx
        PurchaseEntryForm.test.tsx
      history/
        PurchaseHistory.tsx
        PurchaseHistory.test.tsx

  services/
    authenticationService.ts
    purchaseService.ts

  data-access/
    purchaseDataAccess.ts

  state/
    AuthenticationState.tsx
    PurchaseState.ts

  models/
    Purchase.ts

  validation/
    purchaseValidation.ts
    purchaseValidation.test.ts

tests/
  integration/
    authentication/
    purchases/
    firestore-security/

  e2e/
    authentication-and-purchase.spec.ts
```

This is an approved map, not an instruction to create every file or directory mechanically. Keep modules small and cohesive; create a file only when a real responsibility requires it. Tests should be colocated with focused source modules where practical, while cross-boundary emulator and browser tests live in predictable integration/e2e locations.

### Responsibility and data flow

**Application initialization**
- Initialize Firebase once.
- Observe Firebase authentication state before deciding which screen is available.
- Keep loading, authenticated, and unauthenticated states distinct.

**Authentication screen and service**
- Shared email/password form switches between Register and Sign in.
- Screen presents validation and authentication feedback.
- Authentication service contains Firebase Auth operations; UI components do not call Firebase SDK methods directly.
- Sign-out ends the session; auth-state observation drives the access gate back to the authentication screen.

**Purchase screen and state**
- Render the entry form and purchase history.
- Coordinate authenticated identity, loading state, form submission, and displayed history.
- Clear active purchase data when authentication ends or identity changes.

**Purchase service and data access**
- Purchase service applies approved application-level behavior and coordinates operations.
- Data-access module owns Firestore query/write details.
- The authenticated user ID is required for purchase operations; the data path is `users/{userId}/purchases/{purchaseId}`.
- Firestore Security Rules independently enforce that the caller can access only their own subcollection.

**Purchase model and validation**
- Represent price in integer cents and date as `YYYY-MM-DD`.
- Validate required item name, positive price, store, and date before persistence.
- Keep pure validation/conversion logic independently unit-testable.

### Design constraints

- No additional state-management library is proposed; use React's built-in state/context only if the approved state boundaries need it.
- No Cloud Functions or separate backend service is needed for the approved first slice.
- Firebase client configuration must not contain privileged service-account credentials. Firestore rules, not hidden UI controls, enforce ownership.
- Avoid adding abstractions solely to fill this diagram. Actual files may be fewer if clear responsibilities are preserved.

## 4. Initial test impact inventory

This inventory began against an empty repository and is updated as assets are created. Current tests include purchase validation, a React Testing Library harness smoke test, Firebase Authentication SDK/emulator integration, and Firestore Security Rules. Application feature behavior and browser tests remain unimplemented. Every production behavior must have a focused test before its implementation. Revisit this inventory after each meaningful change and before PR readiness.

| Behavior / acceptance scope | Test or verification asset | Required action | Execution boundary |
|---|---|---|---|
| Purchase input validation; positive price; cents conversion | `src/validation/purchaseValidation.test.ts` | EXISTS — PASS (4 tests) | Unit, routine |
| React Testing Library/jsdom harness can render and query accessible content | `tests/component/testHarness.test.tsx` | EXISTS — PASS (1 smoke test) | Component harness, routine |
| Registration/sign-in mode and required form fields | `src/screens/authentication/form/AuthenticationForm.test.tsx` | ADD | Component, routine |
| Authentication loading/unauthenticated/authenticated screen selection | Authentication state/access-gate tests (path finalized with source) | ADD | Component, routine |
| Firebase Auth emulator contract: registration and sign-in | `tests/integration/authentication/firebaseAuthentication.test.ts` | EXISTS — PASS (2 scenarios) | Firebase Emulator, PR |
| Firebase Auth sign-out ends the SDK session | `tests/integration/authentication/firebaseAuthentication.test.ts` | EXISTS — PASS (1 scenario); application purchase-state clearing remains unimplemented | Firebase Emulator, PR; application state unit/component tests, routine |
| Firebase Auth local-session restoration after reinitialization | `tests/integration/authentication/firebaseAuthentication.test.ts` | EXISTS — PASS (1 scenario); application startup/access-gate behavior remains unimplemented | Firebase Emulator, PR; application state unit/component tests, routine |
| Purchase form defaults date and retains entered values on failed save | `PurchaseEntryForm.test.tsx` | ADD | Component, routine |
| Purchase retrieval is scoped to authenticated user and ordered newest first | `tests/integration/purchases/` plus pure ordering tests if logic is extracted | ADD | Unit, routine; Firebase Emulator, PR |
| Empty history message and visible entry form | `PurchaseHistory.test.tsx` / purchase screen test | ADD | Component, routine |
| Purchase creation persists under current user's path | Purchase service/data-access tests and emulator integration test | ADD | Unit, routine; Firebase Emulator, PR |
| Successful create appends saved record and clears form | Purchase screen/form component tests | ADD | Component, routine |
| Save failure retains form values and does not show a false success | Purchase screen/form component test + emulator failure-boundary test where reproducible | ADD | Component, routine; integration, PR |
| Unauthenticated read/write denied; User A cannot read/list/write/update/delete User B path | `tests/integration/firestore-security/firestoreRules.test.ts` | EXISTS — PASS | Firestore Emulator security-rule suite, PR |
| Owner purchase document schema enforced on create and update | `tests/integration/firestore-security/firestoreRules.test.ts` | EXISTS — PASS | Firestore Emulator security-rule suite, PR |
| Complete register → create → history → sign out workflow | `tests/e2e/authentication-and-purchase.spec.ts` | ADD | Playwright, PR |
| Sign back in and see own persisted record; second user cannot see first user's record | Playwright workflow + Firestore security-rule suite | ADD | Playwright and emulator, PR |
| Toolchain, TypeScript, build, and CI fast-check configuration | package scripts/configuration and CI workflow | EXISTS — local checks PASS; push run [42894194561](https://github.com/codeApprentice17/household-manager/actions/runs/42894194561) PASS; PR-only emulator job awaits a PR | Routine fast checks; PR CI |
| Root onboarding, actual commands, module map, workflow walkthrough | `README.md` | EXISTS — setup/commands/map documented; expand workflow trace | Review on branch; commands locally verified |

**Existing test disposition:** The validation suite, component-test harness smoke test, Firebase Authentication SDK/emulator integration suite (4 scenarios), and Firestore Security Rules integration suite (5 scenarios) exist and pass locally. No legacy test expectations were present at bootstrap. The Auth tests establish emulator integration only; application authentication service/state behavior, purchase data-access behavior, and browser tests remain to be implemented test-first. Emulator tests run locally on demand and on PRs; browser tests must be added before the full vertical-slice PR.

## 5. Bootstrap and verification sequence

With the module decomposition approved:

1. React + TypeScript + Vite scaffold, React Testing Library/jsdom setup, scripts, lockfile, and README setup commands are in place.
2. Routine checks are unit/component tests, typecheck, and build; keep emulator/browser tests separate from every-edit checks.
3. Purchase validation completed RED/GREEN; the component-test harness smoke test passes. Continue strict test-first implementation for each feature behavior.
4. Firebase Auth/Firestore emulator configuration and Firestore Security Rules tests are established.
5. COMPLETED: Add Firebase Auth emulator integration tests for registration, sign-in, sign-out, and local-session restoration before implementing application authentication behavior.
6. Implement application authentication service/state behavior, then purchase retrieval/creation, incrementally through strict unit-test-first TDD.
7. Add the Playwright workflow test as the end-to-end behavior is introduced.
8. Extend GitHub Actions so PRs targeting `develop` run all applicable unit/static/integration/security/browser checks. Use isolated emulators and test accounts; never target production or shared mutable staging data.
9. Expand README with actual module map and end-to-end workflow trace as behavior is implemented.
10. Revisit this inventory, inspect the full diff, run the complete PR suite, and only then open the feature PR to `develop`.

Do not create a Firebase production project, configure paid services, deploy, or promote to `main` as part of this sequence without the required explicit authorization.

## 6. Open review items

1. **Date default semantics:** implementation should use the user's local calendar date for the form's “today” default; confirm if a different timezone basis is intended before implementing the form.
2. **Firebase project creation:** emulator-backed development can start without a production project. A real Firebase project and hosting configuration remain a separate approval checkpoint.
3. **Branch protection:** verify through GitHub repository settings when an authorized inspection path is available; until then, apply checks and merge authorization procedurally.

## 7. Evidence and status

### 7.1 Temporary dependency risk acceptance (2026-11-10)

The Human PM explicitly approved temporary acceptance of the current development-only Firebase Firestore SDK/`@grpc/grpc-js` and isolated Firebase CLI dependency advisories so implementation can continue while upstream fixes are monitored. The production dependency audit remains clean.

**Scope and conditions:**
- Acceptance applies only to the currently locked development dependencies and their existing advisory findings.
- Keep Firebase SDK and Firebase CLI in development-only dependency groups for now.
- Do not suppress audit output or represent the full development dependency tree as vulnerability-free.
- Recheck advisories and upstream versions before moving Firebase SDK into runtime dependencies and before release.
- Any runtime promotion while advisories remain requires a fresh Human PM decision based on the specific advisory, affected code path/exposure, mitigation, and proposed exception.
- Prefer patched upstream releases; this acceptance is temporary and revocable, not a permanent waiver.

- Repository source/config/test/workflow baseline: inspected; documentation-only.
- Governance standards: reviewed from the governance repository's current `main`.
- Existing tests at baseline: none. Current unit/component suite: **PASS** (2 files, 5 tests); Firebase Authentication emulator suite: **PASS** (1 file, 4 integration tests); Firestore Security Rules suite: **PASS** (1 file, 5 emulator integration tests). Validation and rules had observed RED/GREEN cycles. The Auth integration tests add no production behavior; they verify the Firebase SDK/emulator boundary.
- `npm ci --no-audit --no-fund`: **PASS** for the root application package (244 packages).
- `npm ci --prefix tools/firebase-emulator --no-audit --no-fund`: **PASS** for the isolated Firebase CLI package (621 packages; installed only for emulator runs).
- `npm run test:unit`: **PASS** (5 tests).
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS** (Vite production bundle created).
- `npm run audit:production`: **PASS** (0 vulnerabilities in production dependencies).
- Root development dependency audit: **5 HIGH advisories** in `@grpc/grpc-js` pulled by Firebase Firestore SDK. Isolated Firebase CLI tool package audit: **14 MODERATE advisories** in CLI transitive dependencies. Both packages are development-only at this stage. Do not move Firebase SDK to runtime dependencies until resolved or explicitly accepted by the Human PM.
- `npm run test:integration`: **PASS** (9 tests: 4 Firebase Authentication integration scenarios + 5 Firestore Security Rules scenarios) using local Auth and Firestore emulators with demo project ID `demo-household-manager`. No production Firebase project is used.
- Browser tests: **NOT RUN** — no application or Playwright setup exists yet.
- GitHub Actions: prior push run [42889113518](https://github.com/codeApprentice17/household-manager/actions/runs/42889113518) **PASS** for the earlier unit/static/build workflow. Current workflow adds production dependency audit and an Auth/Firestore emulator integration job on PRs to develop. Push run [42894194561](https://github.com/codeApprentice17/household-manager/actions/runs/42894194561) **PASS**; PR-only emulator job awaits an open PR. Browser/e2e checks are not implemented yet.
- Branch protection/rulesets: **UNVERIFIED** — not inspectable through the available GitHub connection.
- Production deployment: not configured and not attempted.
