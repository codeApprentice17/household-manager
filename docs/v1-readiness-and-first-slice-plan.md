# Household Manager V1 — Readiness and First-Slice Plan

**Status (2026-11-13):** V1 authentication and purchase CRUD are implemented. PR #17 full verification [43468160677](https://github.com/codeApprentice17/household-manager/actions/runs/43468160677) passed unit/static, Firebase emulator integration/security, and Playwright browser jobs. Production deployment [43469112053](https://github.com/codeApprentice17/household-manager/actions/runs/43469112053) passed its verification and deploy jobs, publishing Hosting and Firestore Rules to [https://householdmanager.web.app](https://householdmanager.web.app). Post-merge routine checks [43469862169](https://github.com/codeApprentice17/household-manager/actions/runs/43469862169) passed. The production smoke check verifies HTTP response and page title only; authenticated production purchase workflows have not been exercised and Human PM functional acceptance remains open.
**Current production application commit:** `b558a20bc08379a6f5928350f7b4c32d471cda99` (PR #17). **Branch synchronization:** regular merge commit `076d771c04b38dd1ffbccee126eb35e9e997ba6b` merged the prior `develop` head `2b9ddec72327366c28731373b41db75d886d35a1` with the documentation-updated `main` head `cf1f3a0f3062471bee256438394cabcb0cf27c91`. `main` is now an ancestor of `develop`; verify the live `develop` head before continuing.

**Authority:** Approved requirements and technical decisions in `PROJECT-CONTEXT.md`; current AI Organization standards are authoritative.

## 1. Baseline conformance review

### 1.1 Repository baseline observed

This section records the initial repository baseline at project bootstrap and the first-slice implementation; it is historical, not a claim that these are all current-state observations. The current verified checkpoint is recorded in §8.

| Area | Observed state | Conformance / action |
|---|---|---|
| Branch model | `main` and `develop` exist; authentication foundation is merged to `develop`; the first purchase-history feature has been squash-merged into `develop`. | Conforms to strict branch-flow default. |
| Project continuity | Root `PROJECT-CONTEXT.md` exists and records approved scope and decisions. | Used as the required cross-chat handoff; update the current checkpoint and next actions before ending each work session. |
| Application UI | React/Vite entry point routes users through authentication to the purchase-entry/history screen. | Purchase retrieval, creation, loading/error/empty/populated states, and sign-out control are implemented and pass PR verification. |
| Package/toolchain | React 19, TypeScript, Vite 7, Vitest 4, React Testing Library, jsdom, Firebase SDK `13.2.0`, rules testing `6.0.0`, and Playwright Test `1.65.0` are pinned; Firebase CLI remains isolated in `tools/firebase-emulator`. | Lockfile install and TypeScript checks PASS in PR #2. |
| README | Root onboarding README exists with verified setup, commands, source map, and first-slice workflow trace. | Updated for purchase creation, sign-out, and Playwright commands. |
| Tests | The first-slice verification run passed 56 unit/component tests, 14 Firebase emulator tests, and one Playwright Chromium end-to-end test. | Earlier focused RED/GREEN cycles remain recorded; the complete purchase workflow and sign-out behavior now pass the PR gate. |
| CI | Routine unit/static/build checks remain on pushes; Firebase emulator and Playwright Chromium jobs run only on PRs to `develop`. | Earlier retrieval run [42911561536](https://github.com/codeApprentice17/household-manager/actions/runs/42911561536) **PASS** (48 unit/component tests and static/build checks). PR #2 run [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381) **PASS**: 56 unit/component tests, typecheck, scoped production audit exception only, Firebase Auth browser-bundle verification, production build, 14 emulator integration tests, and one Playwright Chromium end-to-end workflow. |
| Firebase | Local Auth/Firestore emulator configuration, Firebase app/Auth initialization, and Firestore Security Rules exist; no production Firebase project, credentials, indexes, or hosting configuration. Development defaults to the demo project and local Auth emulator. | Auth and Firestore emulator suites pass; a real project remains a separate setup checkpoint before real-environment testing or deployment. |
| Deployment | No hosting deployment or staging environment. | Not part of this implementation slice unless separately approved. |
| Secrets/configuration | Firebase client configuration reads `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, and `VITE_FIREBASE_PROJECT_ID`; development defaults to demo values and Auth emulator. | Contract documented; production/non-emulator use requires project-specific public client configuration. Never commit privileged credentials or service-account keys. |
| Branch protection | GitHub branch protection is intentionally disabled by Human PM decision. | **INTENTIONAL**; required PR checks, review, and explicit Human PM merge authorization are enforced procedurally. This is the approved control model, not an outstanding gap. |

This plan began as an initial empty-repository baseline. It is retained as a historical design and verification record; the first authenticated purchase workflow is now merged into `develop`.

### 1.2 Governance conformance

**Current operating decision:** GitHub branch protection is intentionally disabled. The project follows procedural enforcement: inspect all required PR checks, review the proposed change, and obtain explicit Human PM authorization before merge. Do not treat the disabled setting as a conformance gap or recommend changing it unless the Human PM explicitly reopens that decision.

The approved project decisions and current implementation approach align with the current AI Organization standards:

- Strict TDD: focused unit-test RED for the intended reason, smallest GREEN implementation, then refactor.
- Minimum test harness first; run the first executable test before adding application behavior.
- Routine development: unit tests and fast static checks only.
- Pull requests into `develop`: all applicable automated unit, static/configuration, Firebase emulator integration/security, and browser tests.
- Test impact inventory maintained and synchronized with the feature.
- Open a regular (non-draft) PR to `develop` once the approved slice is tentatively ready: implementation, focused tests, documentation, and root project context are current and routine checks pass. The PR triggers full applicable integration/browser verification; merge still requires passing checks, review, and explicit Human PM authorization.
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
| Unit/component test harness | PASS | PR #2 passed `npm ci`, 56 unit/component tests, typecheck, scoped production audit, Firebase browser-bundle checks, and build. |
| Firebase emulator and security-rule harness | PASS | PR #2 passed 14 emulator tests across Auth, Firestore Security Rules, and purchase retrieval/creation. |
| CI full PR gate | PASS | PR #2 was squash-merged to `develop`; all three PR jobs passed in run [42918339026](https://github.com/codeApprentice17/household-manager/actions/runs/42918339026). |
| README and verified developer commands | PASS | Setup, unit/integration/browser commands, source map, and first-slice workflow documented. |
| Firebase project/hosting | NOT STARTED | Not required to begin emulator-backed development; any real project creation or deployment is a separate consequential step requiring approval. |

**Conclusion:** The React/Vite scaffold, authentication workflow, purchase retrieval/creation UI and data access, Auth/Firestore emulator configuration, Firestore ownership/schema security suite, and Playwright browser workflow are implemented and merged into `develop`. PR #2's verification gate passed 56 unit/component tests, 14 emulator tests, one browser test, typecheck, the approved production audit exception, browser-bundle checks, and build. Purchase editing and deletion remain unimplemented.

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
    App.tsx
    ApplicationAccessGate.tsx (+ test)
    firebase.ts (+ test)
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
    AuthenticationState.tsx (+ test)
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

This inventory began against an empty repository and is updated as assets are created. It now includes purchase validation, authentication and purchase component tests, Firebase initialization/state/access-gate tests, audit and browser-bundle policy tests, Auth/Firestore emulator integration, and Playwright Chromium workflows. The first browser workflow covers registration, purchase creation, cross-user history isolation, sign-out, and persisted-history restoration; the new feature workflow covers edit, cancel edit, update, delete confirmation, cancel deletion, and confirmed deletion. The full PR gate passed in run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778): 70 unit/component tests, 17 emulator integration/security tests, and two Playwright browser workflows.

| Behavior / acceptance scope | Test or verification asset | Required action | Execution boundary |
|---|---|---|---|
| Purchase input validation; positive price; cents conversion | `src/validation/purchaseValidation.test.ts` | EXISTS — PASS (4 tests) | Unit, routine |
| React Testing Library/jsdom harness can render and query accessible content | `tests/component/testHarness.test.tsx` | EXISTS — PASS (1 smoke test) | Component harness, routine |
| Authentication service registration, sign-in, and sign-out delegate to Firebase Auth | `src/services/authenticationService.test.ts` | EXISTS — PASS (3 tests) | Unit, routine |
| Production dependency exception policy accepts only the exact reviewed advisory/package graph | `tests/component/auditProduction.test.ts` | EXISTS — PASS (6 tests) | Unit, routine |
| Firebase Auth browser bundle excludes Node gRPC and Firestore modules | `tests/component/verifyFirebaseBrowserBundle.test.ts` | EXISTS — PASS (4 tests); executable check runs in routine CI | Unit and Vite bundle inspection, routine |
| Registration/sign-in mode, required fields, password length, pending state, error feedback, and service wiring | `src/screens/authentication/form/AuthenticationForm.test.tsx`; `src/screens/authentication/AuthenticationPage.test.tsx` | EXISTS — PASS (12 tests) | Component, routine |
| Authentication loading/unauthenticated/authenticated screen selection and Firebase observer cleanup | `src/state/AuthenticationState.test.tsx`; `src/initialization/ApplicationAccessGate.test.tsx` | EXISTS — PASS (9 tests) | Component, routine |
| Firebase initialization uses the demo project and local Auth emulator in development | `src/initialization/firebase.test.ts` | EXISTS — PASS (2 tests) | Unit, routine |
| Authentication service registration, sign-in, and sign-out against Firebase Auth | `tests/integration/authentication/firebaseAuthentication.test.tsx` | EXISTS — PASS (3 scenarios) | Firebase Emulator, PR |
| Firebase Auth local-session restoration after reinitialization and application access-gate startup/register/sign-out transitions | `tests/integration/authentication/firebaseAuthentication.test.tsx` | EXISTS — PASS (2 scenarios) | Firebase Emulator, PR |
| Purchase form defaults to the user's local calendar date, validates fields, and retains entered values on failed save | `src/screens/purchases/PurchasePage.test.tsx` | EXISTS — covered by page/form component tests | Component, routine |
| Purchase retrieval is scoped to authenticated user and ordered newest first | `src/services/purchaseDataAccess.test.ts`; `tests/integration/purchases/purchaseDataAccess.test.ts` | PASS — unit and emulator coverage | Unit, routine; Firebase Emulator, PR |
| Loading, retrieval error/retry, empty history, and populated history display; form remains visible during loading/empty states | `src/screens/purchases/PurchasePage.test.tsx` | PASS — component coverage in 70-test unit suite | Component, routine |
| Entry form remains visible when history is empty | `src/screens/purchases/PurchasePage.test.tsx` | EXISTS — authored | Component, routine |
| Purchase creation persists under current user's path | `src/services/purchaseDataAccess.create.test.ts`; `tests/integration/purchases/purchaseDataAccess.test.ts` | PASS — unit and emulator coverage | Unit, routine; Firebase Emulator, PR |
| Successful create appends saved record without re-fetching and clears form | `src/screens/purchases/PurchasePage.test.tsx` | PASS | Component, routine |
| Save failure retains form values and does not show a false success | `src/screens/purchases/PurchasePage.test.tsx` | PASS | Component, routine |
| Unauthenticated read/write denied; User A cannot read/list/write/update/delete User B path | `tests/integration/firestore-security/firestoreRules.test.ts` | EXISTS — PASS | Firestore Emulator security-rule suite, PR |
| Owner purchase document schema enforced on create and update | `tests/integration/firestore-security/firestoreRules.test.ts` | EXISTS — PASS | Firestore Emulator security-rule suite, PR |
| Purchase screen sign-out action and failure feedback | `src/screens/purchases/PurchasePage.test.tsx` | PASS (3 specifications: success, failure, injected Auth instance) | Component, routine |
| Complete register → create → history → sign out → second-user isolation → sign back in → persisted history workflow | `tests/e2e/authentication-and-purchase.spec.ts` | PASS (1 Chromium end-to-end test) | Playwright + Firebase Emulator, PR |
| Sign back in and see own persisted record; second user cannot see first user's record | Playwright workflow + Firestore security-rule suite | PASS — browser test confirms isolation/persistence; Firestore rules suite passes | Playwright and emulator, PR |
| Purchase update targets the selected user's existing document, preserves ID, and returns updated fields | `src/services/purchaseDataAccess.test.ts` | EXISTS — PASS (focused update test and failure propagation) | Unit, routine |
| Purchase deletion targets the selected user's existing document and propagates failures | `src/services/purchaseDataAccess.test.ts` | EXISTS — PASS (focused delete test and failure propagation) | Unit, routine |
| Owner can update/delete purchases; another user cannot update/delete another user's records | `tests/integration/firestore-security/firestoreRules.test.ts`; `tests/integration/purchases/purchaseDataAccess.test.ts` | Existing Rules coverage PASS; new service-level emulator tests PASS in PR #6 run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778) | Firebase Emulator, PR |
| Edit mode loads values, reuses validation, and supports cancel | `src/screens/purchases/entry-form/PurchaseEntryForm.test.tsx` | EXISTS — PASS (edit initialization, validation, cancel) | Component, routine |
| Successful edit updates existing history item and re-sorts; failed edit retains saved record and form values | `src/screens/purchases/PurchasePage.test.tsx` | EXISTS — PASS | Component, routine |
| Delete requires confirmation; cancel leaves history unchanged; success removes only after persistence; failure retains item and reports error | `src/screens/purchases/PurchasePage.test.tsx` | EXISTS — PASS | Component, routine |
| Delete confirmation keyboard access: initial focus and Escape-to-cancel | `src/screens/purchases/PurchasePage.test.tsx` | EXISTS — PASS | Component, routine |
| Browser workflow edits, cancels, updates, cancels deletion, and confirms deletion | `tests/e2e/authentication-and-purchase.spec.ts` | PASS — second Playwright workflow in PR #6 run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778) | Playwright + Firebase Emulator, PR |
| Pinned Playwright dependency/lockfile, browser config, TypeScript inclusion, and PR browser job | `package.json`, `package-lock.json`, `playwright.config.ts`, `.github/workflows/ci.yml` | PASS — `npm ci`, typecheck, and browser CI | PR CI |
| Root onboarding, actual commands, module map, workflow walkthrough | `README.md` | UPDATED — workflow and CI commands documented | Review on branch |

**Existing test disposition:** PR #2 run [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381) passed 56 unit/component tests across 13 files, 14 Auth/Firestore emulator tests across three files, and one Playwright Chromium workflow. For the current edit/delete branch, routine run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385) passed 70 unit/component tests, TypeScript, production audit with the approved exception only, Firebase browser-bundle verification, and build. The new emulator-backed update/delete tests and Playwright edit/delete workflow have not yet run; they are PR-only and must pass before merge. All emulator/browser tests use `demo-household-manager`; no real Firebase project is required.

## 5. Bootstrap and verification sequence

With the module decomposition approved:

1. React + TypeScript + Vite scaffold, React Testing Library/jsdom setup, scripts, lockfile, and README setup commands are in place.
2. Routine checks are unit/component tests, typecheck, and build; keep emulator/browser tests separate from every-edit checks.
3. Purchase validation completed RED/GREEN; the component-test harness smoke test passes. Continue strict test-first implementation for each feature behavior.
4. Firebase Auth/Firestore emulator configuration and Firestore Security Rules tests are established.
5. COMPLETED: Add Firebase Auth emulator integration tests for registration, sign-in, sign-out, and local-session restoration. The application authentication service now delegates to Firebase Auth and is covered by three unit tests plus emulator scenarios for registration/sign-in/sign-out.
6. COMPLETED: Implement Firebase initialization, authentication state management, the application access gate, and the shared registration/sign-in form through strict unit/component-test-first TDD. Emulator integration verifies registration through the actual form, startup, and sign-out transitions. The authentication foundation is merged to `develop` through PR #1; both PR CI jobs passed.
7. COMPLETED: Implement purchase retrieval through strict TDD on `feature/purchase-history-retrieval` (subsequently squash-merged into `develop`), including loading/error/retry/empty/populated screen states. Routine and PR emulator verification passed.
8. COMPLETED: Implement purchase creation and the entry form through strict TDD, including validation, Firestore persistence, in-memory history update, save failure handling, and duplicate-submit protection.
9. COMPLETED — authored the Playwright Chromium workflow for registration, purchase creation, second-user isolation, sign-out, and persisted-history restoration; added the missing purchase-screen sign-out control with focused component tests. The three sign-out component tests passed.
10. COMPLETED — added pinned Playwright `1.65.0`, its lockfile entries, browser configuration, and a PR-only browser workflow job that starts isolated Firebase emulators.
11. COMPLETED — synchronized the README and project context handoff.
12. COMPLETED — opened regular PR [#2](https://github.com/codeApprentice17/household-manager/pull/2) targeting `develop`; all three PR CI jobs passed and the PR was squash-merged after explicit Human PM authorization.
13. COMPLETED — implemented purchase update/delete data access, Add/Edit form mode, screen edit/delete behavior, accessible confirmation focus and Escape handling, emulator-backed service tests, and Playwright edit/delete workflow on `feature/purchase-edit-delete`. Routine verification passed in run [42927217385](https://github.com/codeApprentice17/household-manager/actions/runs/42927217385); the full PR gate subsequently passed in run [42927822778](https://github.com/codeApprentice17/household-manager/actions/runs/42927822778).

Do not create a Firebase production project, configure paid services, deploy, or promote to `main` as part of this sequence without the required explicit authorization.

## 6. Deferred setup and verification notes

1. **Sign-out TDD evidence:** recovered by controlled replay on the exact pre-implementation test-only commit. Run [42918167611](https://github.com/codeApprentice17/household-manager/actions/runs/42918167611) failed the two focused sign-out component tests for the intended missing-button reason while the other 53 tests passed. The implementation followed; the PR gate subsequently passed.
2. **Firebase project creation:** emulator-backed development can start without a production project. A real Firebase project and hosting configuration remain a separate approval checkpoint.

## 7. Evidence and status

### 7.1 Development dependency exception (2026-11-10)

The Human PM initially accepted the development-only Firebase Firestore SDK/`@grpc/grpc-js` and isolated Firebase CLI advisories. The Firebase CLI remains development-only with 14 moderate transitive advisories. The original Firebase SDK development-only scope was superseded by the separate runtime decision below. This acceptance is temporary and revocable.

### 7.2 Runtime dependency exception (2026-11-10)

After reviewing the current Firebase release and dependency tree, the Human PM explicitly approved Firebase `13.2.0` as a runtime dependency while retaining a narrowly scoped exception for the Firestore dependency chain:

- `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`.
- Underlying advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). npm reports four high-severity vulnerable package entries because the two advisories propagate through parent packages; they are not four distinct underlying advisories.
- Firebase 13.2.0 still pins gRPC to `~1.9.0`; an SDK upgrade does not currently resolve the advisories.
- A dedicated Vite browser bundle of `src/services/authenticationService.ts` was built with source maps: 11 modules transformed, nine source files, and no `@grpc/grpc-js`, `@grpc/proto-loader`, Firestore, or Node gRPC transport modules found. This supports the intended browser Auth execution path but does not clear the package audit or prove future builds safe.

**Conditions and exit criteria:**
- Keep Firebase and affected transitive packages pinned at the exact reviewed versions until a fresh review. Rules testing `6.0.0` and the isolated Firebase CLI remain development-only.
- `npm run audit:production` executes `npm audit --omit=dev` and permits only the exact reviewed package names, versions, nodes, dependency paths, and advisory IDs. Any additional or changed finding fails. The result is explicitly `ACCEPTED-EXCEPTION`, not a clean audit.
- `npm run verify:firebase-browser-bundle` rebuilds the authentication-service entry with source maps and verifies that Firebase Auth is present while gRPC Node and Firestore modules are absent. It runs in routine CI; recheck its assumptions whenever Firebase imports, build configuration, or SDK versions materially change.
- Recheck upstream releases and remove the exception once patched dependencies resolve it. Reassess before release and whenever relevant dependency versions change.
- This approval does not authorize Node/server-side use of the vulnerable gRPC transport, dependency overrides, additional Firebase services, or new advisories.

- Repository source/config/test/workflow baseline: inspected; documentation-only.
- Governance standards: reviewed from the governance repository's current `main`.
- Current unit/component suite: **PASS** (56 tests across 13 files) in PR #2 run [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381).
- Root `npm ci --no-audit --no-fund`: **PASS** (291 packages) after the Firebase 13/rules-testing 6 dependency update.
- `npm run test:unit`: **PASS** (56 tests across 13 files).
- `npm run typecheck`: **PASS**.
- `npm run audit:production`: **PASS — ACCEPTED-EXCEPTION**. The check observed only four expected package findings arising from the two specifically accepted gRPC advisories; this is not a clean production audit.
- `npm run verify:firebase-browser-bundle`: **PASS** — authentication-service and Firebase-initialization browser bundles both contain Firebase Auth and exclude gRPC Node/Firestore modules; the service bundle previously transformed 11 modules across nine source files.
- `npm run build`: **PASS** (Vite production build).
- `npm run test:integration`: **PASS** (14 tests across three files: 5 Auth scenarios, 5 Firestore Security Rules scenarios, and 4 purchase retrieval/creation scenarios) using local emulators and demo project `demo-household-manager`.
- `npm run test:e2e:integration`: **PASS** (1 Chromium workflow: register, create purchase, verify second-user isolation, sign out, sign back in, and verify persisted history).
- Root full dependency audit: **5 HIGH package findings** in the Firebase Firestore/gRPC chain. Isolated Firebase CLI tool package audit: **14 MODERATE** transitive findings; CLI remains development-only.
- GitHub Actions PR run [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381): **PASS** for all three jobs — unit/static/build, Firebase emulator integration, and Playwright browser workflow.
- Browser user-workflow tests: **PASS** — one Playwright Chromium test passed in PR #2 run [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381).
- Branch protection: **INTENTIONALLY DISABLED** — procedural PR verification, review, and explicit Human PM merge authorization are the approved controls.
- Initial baseline production deployment: not configured or attempted at that historical checkpoint; see §8 for the current deployed state.


## 8. Current repository checkpoint — 2026-11-13

This checkpoint supersedes earlier status statements in this document. Sections describing the initial baseline and earlier implementation stages are historical records.

- **Production application commit:** `b558a20bc08379a6f5928350f7b4c32d471cda99` (PR #17).
- **Branch synchronization:** regular merge commit `076d771c04b38dd1ffbccee126eb35e9e997ba6b` has the previous `develop` head `2b9ddec72327366c28731373b41db75d886d35a1` as first parent and documentation-updated `main` head `cf1f3a0f3062471bee256438394cabcb0cf27c91` as second parent. The live compare confirms `main` is an ancestor of `develop` (develop ahead 64, behind 0). The only remaining tree differences are the project context and readiness-plan documents refreshed on `develop` after synchronization; application source, tests, workflows, and README are aligned.
- **PR verification:** run [43468160677](https://github.com/codeApprentice17/household-manager/actions/runs/43468160677) passed all three required jobs: unit/static checks, Firebase emulator integration/security tests, and Playwright browser workflows.
- **Production deployment:** run [43469112053](https://github.com/codeApprentice17/household-manager/actions/runs/43469112053) passed both production jobs. Firebase Hosting and Firestore Security Rules were deployed to project `expense-tracker-7d9dd`; the live HTTP/page-title smoke check passed at `https://householdmanager.web.app`.
- **Post-merge routine verification:** run [43469862169](https://github.com/codeApprentice17/household-manager/actions/runs/43469862169) passed routine unit/static/build checks; emulator and browser jobs were correctly skipped on push after passing in the PR gate.
- **Production functional acceptance:** NOT RUN. The deployment smoke check does not exercise registration or purchase CRUD against production. PR browser workflows used isolated Firebase emulators; Human PM acceptance with their own account remains open.
- **Dependency security:** the narrowly accepted Firebase Firestore/gRPC production dependency exception remains `ACCEPTED-EXCEPTION`, not a clean audit.
- **Cost and environment:** Firebase remains on the free Spark plan; no billing change or separate staging project is present. `develop` does not automatically deploy to staging.
- **Branch enforcement:** branch protection remains intentionally disabled; procedural PR verification, review, and explicit Human PM merge authorization remain the approved controls.
- **Next action:** obtain Human PM production workflow acceptance, then select the next product priority before starting feature work. Apply the pre-feature documentation-consistency checkpoint before implementation.

