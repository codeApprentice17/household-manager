# Household Manager V1 — Readiness and First-Slice Plan

**Status:** First-slice design approved; React/Vite scaffold and component-test harness verified locally; Firebase-backed behavior not yet started.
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
| Package/toolchain | React 19, TypeScript, Vite 7, Vitest 4, React Testing Library, jsdom, configs, scripts, and lockfile are present. | Scaffold and production build verified; Vitest upgraded to 4.1.12 after audit findings in 3.2.7. |
| README | Root onboarding README exists with verified setup and command descriptions plus current source map. | Expand workflow trace as features are implemented. |
| Tests | Four purchase-validation unit tests and one React Testing Library harness smoke test pass; no feature component, integration, or browser tests yet. | Focused RED/GREEN verified for validation; component test harness is operational. |
| CI | GitHub Actions workflow runs unit/component tests, TypeScript checks, and production build on pushes and PRs to develop. | Latest push run [42889113518](https://github.com/codeApprentice17/household-manager/actions/runs/42889113518) **PASS**; emulator/security and browser PR jobs remain to be added. |
| Firebase | No Firebase project/configuration, emulator configuration, Firestore rules, indexes, or hosting configuration. | Not started; create only what the approved slice requires. |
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
| Firebase emulator and security-rule harness | NOT STARTED | Must be established and exercised before PR readiness. |
| CI full PR gate | PARTIAL | Push/PR fast checks include unit/component tests, TypeScript, and build; latest push run **PASS**. Emulator/security and browser PR jobs remain. |
| README and verified developer commands | PARTIAL | Setup and core commands documented; full feature workflow trace will be added with implementation. |
| Firebase project/hosting | NOT STARTED | Not required to begin emulator-backed development; any real project creation or deployment is a separate consequential step requiring approval. |

**Conclusion:** The approved React/Vite scaffold and component-test harness are operational; validation tests, typecheck, build, and local dependency audit pass. The project is still **not ready for the full vertical slice**: Firebase emulator/security tests, authentication and purchase components, Firebase-backed integration, browser tests, and the full PR gate remain outstanding.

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

This inventory began against an empty repository and is being updated as assets are created. Current tests are the purchase-validation unit suite and a React Testing Library harness smoke test; no feature component, integration, or browser tests exist yet. Every behavior must have a focused test before its production implementation. Revisit this inventory after each meaningful implementation change and before PR readiness.

| Behavior / acceptance scope | Test or verification asset | Required action | Execution boundary |
|---|---|---|---|
| Purchase input validation; positive price; cents conversion | `src/validation/purchaseValidation.test.ts` | EXISTS — PASS (4 tests) | Unit, routine |
| React Testing Library/jsdom harness can render and query accessible content | `tests/component/testHarness.test.tsx` | EXISTS — PASS (1 smoke test) | Component harness, routine |
| Registration/sign-in mode and required form fields | `src/screens/authentication/form/AuthenticationForm.test.tsx` | ADD | Component, routine |
| Authentication loading/unauthenticated/authenticated screen selection | Authentication state/access-gate tests (path finalized with source) | ADD | Component, routine |
| Registration and sign-in against Firebase Auth | `tests/integration/authentication/` | ADD | Firebase Emulator, PR |
| Sign-out clears session and active purchase state | Authentication state tests + emulator integration test | ADD | Unit/component, routine; emulator, PR |
| Session restoration after app initialization | Authentication emulator integration test | ADD | Firebase Emulator, PR |
| Purchase form defaults date and retains entered values on failed save | `PurchaseEntryForm.test.tsx` | ADD | Component, routine |
| Purchase retrieval is scoped to authenticated user and ordered newest first | `tests/integration/purchases/` plus pure ordering tests if logic is extracted | ADD | Unit, routine; Firebase Emulator, PR |
| Empty history message and visible entry form | `PurchaseHistory.test.tsx` / purchase screen test | ADD | Component, routine |
| Purchase creation persists under current user's path | Purchase service/data-access tests and emulator integration test | ADD | Unit, routine; Firebase Emulator, PR |
| Successful create appends saved record and clears form | Purchase screen/form component tests | ADD | Component, routine |
| Save failure retains form values and does not show a false success | Purchase screen/form component test + emulator failure-boundary test where reproducible | ADD | Component, routine; integration, PR |
| Unauthenticated read/write denied; User A cannot read/write User B path | `tests/integration/firestore-security/` | ADD | Firestore Emulator security-rule suite, PR |
| Complete register → create → history → sign out workflow | `tests/e2e/authentication-and-purchase.spec.ts` | ADD | Playwright, PR |
| Sign back in and see own persisted record; second user cannot see first user's record | Playwright workflow + Firestore security-rule suite | ADD | Playwright and emulator, PR |
| Toolchain, TypeScript, build, and CI fast-check configuration | package scripts/configuration and CI workflow | EXISTS — local checks PASS; updated CI run pending | Routine fast checks; PR CI |
| Root onboarding, actual commands, module map, workflow walkthrough | `README.md` | EXISTS — setup/commands/map documented; expand workflow trace | Review on branch; commands locally verified |

**Existing test disposition:** The validation suite and component-test harness smoke test exist and pass. No legacy test expectations were present at bootstrap. All remaining behavior tests must be implemented and synchronized on this feature branch. Tests that require emulators or a browser are deferred only until their named PR CI environment exists; they must pass before merge.

## 5. Bootstrap and verification sequence

With the module decomposition approved:

1. React + TypeScript + Vite scaffold, React Testing Library/jsdom setup, scripts, lockfile, and README setup commands are in place.
2. Routine checks are unit/component tests, typecheck, and build; keep emulator/browser tests separate from every-edit checks.
3. Purchase validation completed RED/GREEN; the component-test harness smoke test passes. Continue strict test-first implementation for each feature behavior.
4. Add Firebase Emulator Suite configuration and Firestore Security Rules tests before implementing Firebase-backed behavior.
5. Implement authentication, purchase retrieval/creation, and session/sign-out behavior incrementally, test-first.
6. Add Firebase Auth/Firestore integration tests and the Playwright workflow test as corresponding behavior is introduced.
7. Extend GitHub Actions so PRs targeting `develop` run all applicable unit/static/integration/security/browser checks. Use isolated emulators and test accounts; never target production or shared mutable staging data.
8. Expand README with actual module map and end-to-end workflow trace as behavior is implemented.
9. Revisit this inventory, inspect the full diff, run the complete PR suite, and only then open the feature PR to `develop`.

Do not create a Firebase production project, configure paid services, deploy, or promote to `main` as part of this sequence without the required explicit authorization.

## 6. Open review items

1. **Date default semantics:** implementation should use the user's local calendar date for the form's “today” default; confirm if a different timezone basis is intended before implementing the form.
2. **Firebase project creation:** emulator-backed development can start without a production project. A real Firebase project and hosting configuration remain a separate approval checkpoint.
3. **Branch protection:** verify through GitHub repository settings when an authorized inspection path is available; until then, apply checks and merge authorization procedurally.

## 7. Evidence and status

- Repository source/config/test/workflow baseline: inspected; documentation-only.
- Governance standards: reviewed from the governance repository's current `main`.
- Existing tests at baseline: none. Current suite: **PASS** (2 files, 5 tests), including an observed RED/GREEN cycle for purchase validation and a component-test harness smoke test.
- `npm ci --no-audit --no-fund`: **PASS** after final dependency changes.
- `npm run test:unit`: **PASS** (5 tests).
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS** (Vite production bundle created).
- `npm audit --audit-level=moderate`: **PASS** (0 vulnerabilities after upgrading Vitest from 3.2.7 to 4.1.12).
- Firebase emulator/security tests: **NOT RUN** — no emulator configuration exists yet.
- Browser tests: **NOT RUN** — no application or Playwright setup exists yet.
- GitHub Actions: push run [42889113518](https://github.com/codeApprentice17/household-manager/actions/runs/42889113518) **PASS** for dependency installation, unit/component tests, TypeScript checks, and build. Full emulator/security and browser PR jobs are not implemented yet.
- Branch protection/rulesets: **UNVERIFIED** — not inspectable through the available GitHub connection.
- Production deployment: not configured and not attempted.
