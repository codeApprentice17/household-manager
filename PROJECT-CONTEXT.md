# Household Manager — Project Context

> **Purpose:** Durable record of the approved product scope, architecture, constraints, and verification boundaries.
> **Last updated:** 2026-11-14
> **Documentation rule:** This file is not a live workflow tracker. Branch, pull-request, CI, deployment-progress, and review lifecycle belong in GitHub workflow records.

## Purpose and approved V1 scope

Household Manager V1 provides an authenticated user with a simple application for recording and managing their own household purchase history.

### Authentication

- Register using email and password.
- Sign in using registered email and password.
- Sign out.
- Restore the Firebase authentication session when the application is reopened.
- Restrict purchase data access to the authenticated owner.

Password reset, email verification, profile management, roles, invitations, and MFA are outside the initial V1 scope unless a later requirement is approved.

### Purchase management

- Create a purchase with item name, positive price, store name, and purchase date.
- View saved purchases, newest purchase date first.
- Edit any of the four purchase fields.
- Delete a purchase after explicit confirmation.
- Retain purchase history across application restarts.
- Use one screen with the purchase-entry form above the purchase history.
- Show **“No purchases yet”** when history is empty while keeping the entry form visible.

### Deferred scope

Shopping lists, shared access, multiple accounts per household, reusable catalogs, store lists, categories, notes, search, filtering, budgets, and reporting are not part of V1.

## Approved technology and operating environment

| Concern | Decision |
|---|---|
| Frontend | React + TypeScript + Vite |
| Authentication | Firebase Authentication (email/password) |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting |
| Unit testing | Vitest |
| Component behavior testing | React Testing Library |
| Integration testing | Firebase Emulator Suite |
| Browser testing | Playwright |

- Firebase project: `expense-tracker-7d9dd`.
- The project remains on the free Spark plan; no billing change or paid Firebase service is approved.
- Canonical production Hosting URL: `https://householdmanager.web.app`.
- Local development and automated integration tests use Firebase emulators. The isolated test project is `demo-household-manager`.
- No separate staging Firebase project is provisioned.
- Production deployment uses GitHub OIDC / Google Workload Identity Federation. The deployment identity uses no long-lived service-account key.
- The production deployment publishes Firebase Hosting and the checked-in Firestore Security Rules only. It does not deploy Firestore data or indexes.

## Approved data model and authorization

Firestore ownership path:

`users/{userId}/purchases/{purchaseId}`

Purchase document:

| Field | Type | Meaning |
|---|---|---|
| Document ID | Firestore-generated ID | Stable purchase identity |
| `itemName` | String | Required item name |
| `priceCents` | Integer | Positive price in minor currency units |
| `store` | String | Required free-text store name |
| `purchaseDate` | Date-only string (`YYYY-MM-DD`) | Required purchase date |

Query purchase records by `purchaseDate` descending. Relative ordering for records with the same purchase date is unspecified. Enforce ownership in Firestore Security Rules; frontend filtering is not an authorization boundary.

## Approved architecture responsibilities

### Purchase capabilities

1. Purchase screen — entry form and history.
2. Purchase application logic — validation, purchase operations, and display ordering.
3. Purchase data access — storage-independent purchase operations.
4. Storage adapter — translates data-access operations into Firestore operations.
5. Purchase record — represents the approved purchase fields.

These are responsibility boundaries, not a requirement for one file per responsibility. Prefer the smallest readable structure that preserves the boundaries.

### Authentication capabilities

1. Authentication screen — shared registration/sign-in interface with a mode switch and shared email/password fields.
2. Authentication service — Firebase registration, sign-in, and sign-out operations.
3. Authentication state manager — exposes initialization, authenticated, and unauthenticated states.
4. Application access gate — shows loading, authentication, or purchase screens according to authentication state.

## Approved behavioral decisions

### Authentication

- Registration creates a Firebase account, automatically signs the user in, and proceeds to the purchase screen.
- Sign-in authenticates the user, establishes the session, and loads only that user's purchases.
- Sign-out ends the Firebase session, clears active purchase data from application memory, and returns to sign-in.
- On startup, the application waits for Firebase to resolve the current authentication state. It shows a loading state while unresolved, loads the user's purchases if authenticated, and shows sign-in otherwise.

### Purchase retrieval and display

- Retrieve only `users/{authenticatedUserId}/purchases`.
- Order by purchase date descending.
- Display records accurately.
- When history is empty, show “No purchases yet” and keep the entry form visible.
- Security Rules independently enforce ownership.

### Purchase creation

- Validate required item name, positive price, required store, and required purchase date.
- Purchase date defaults to today and is editable.
- Associate the saved record with the authenticated user's ownership path.
- After confirmed successful persistence, add the saved purchase to in-memory history without re-fetching the full collection.
- Clear the form only after successful save. Retain entered values on failure.

### Purchase editing

- Reuse the purchase-entry form in edit mode.
- Selecting Edit loads the selected record's values.
- Reuse creation validation.
- Update the existing record while preserving its document ID.
- Update and re-order in-memory history after successful persistence.
- On failure, preserve the saved record and retain the user's edits.
- Cancel discards unsaved changes, exits edit mode, and leaves saved data unchanged.

### Purchase deletion

- Require a confirmation dialog identifying the purchase by item name and explaining that deletion is permanent.
- Cancel leaves the record unchanged.
- Remove the record from displayed history only after successful persistence.
- If deletion fails, retain the record in history and communicate the error.
- Authorization must prevent deleting another user's record.

## Code quality tooling

- ESLint provides static analysis for TypeScript/TSX and React Hooks; Prettier checks changed application, test, script, and configuration source files; untouched legacy files are not reformatted or used to block unrelated changes.
- Run `npm run lint` and `npm run format:check` as part of routine verification. `npm run format` is an explicit local formatting command; formatting is not automatically applied by CI.
- Existing unused-variable diagnostics are warnings so the baseline is visible without silently changing application or test source. Other enabled lint errors remain CI-blocking.
- Formatting and linting dependencies are pinned as exact-version development dependencies. The committed `package-lock.json` was generated by npm on a GitHub-hosted Node 24 runner and validated with `npm ci`.
- The ESLint configuration and changed-file formatting-check runner are themselves included in Prettier verification; CI checks only source files changed relative to the PR base.
- The ESLint configuration and changed-file formatting-check runner are maintained in the repository's configured Prettier style.

## Verification and acceptance boundaries

- Routine verification covers unit/component tests, TypeScript, the scoped production dependency audit, Firebase browser-bundle inspection, and the production build.
- The automated pull-request verification workflow includes unit/static checks, Firebase emulator integration/security tests, and Playwright browser workflows.
- Emulator and browser tests use isolated test environments; do not use production data as a test fixture.
- The production Hosting smoke check verifies an HTTP response and the application page title. It does not establish that authenticated registration or purchase CRUD works against production.
- Technical verification, Human PM business acceptance, and production/release authorization are separate outcomes. The Human PM retains business acceptance and release authority.
- Firestore Security Rules independently enforce owner-only data access; passing UI tests alone is not sufficient evidence of authorization.

## Security and dependency risk

- Firebase `13.2.0` is a runtime dependency. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only dependencies; the CLI is isolated in `tools/firebase-emulator`.
- The approved runtime dependency exception covers `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`.
- Underlying advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). npm reports four high-severity package entries due to transitive effects; these are not four distinct underlying advisories.
- The Human PM explicitly accepted this narrowly scoped runtime dependency-graph risk. Browser authentication-service bundle inspection found no gRPC/Node transport modules, but this does not remove the dependency findings or establish safety for other runtime paths.
- `npm run audit:production` permits only the exact reviewed package versions, dependency paths, and advisory IDs. Any new finding, path, or version requires review. A passing audit must be reported as `ACCEPTED-EXCEPTION`, never as clean.
- The isolated Firebase CLI package audit has a separate development-only acceptance covering its current moderate transitive findings.
- Recheck upstream Firebase/gRPC releases and remove the exception when patched dependencies make that possible. The exception does not approve Node/server-side use of the vulnerable transport, dependency overrides, additional Firebase services, or new advisories.

## Governance and decision authority

- Follow the current AI Organization standards for progressive development, strict TDD, documentation, repository workflow, verification, and release.
- The project has no approved deviation from the organization-wide feature-delivery and release workflow.
- GitHub branch protection is intentionally disabled. Required checks, review, merge authorization, and release authorization are enforced procedurally; do not describe them as technically enforced.
- The production deployment workflow additionally verifies that the merged promotion PR targets `main` from this same repository's `develop` branch. Other source branches and fork PRs cannot authorize production deployment.
- The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization.
- AI engineering owns routine authorized implementation and verification. It must challenge material assumptions, preserve evidence, and never infer human approval.
- The project context and readiness document follow the AI Organization's durable-documentation policy: they capture approved product/system facts and verification boundaries, while PR/CI/deployment lifecycle is kept in workflow records.


## Known governance-process deviation

A regular history-synchronization commit was created with the correct two-parent ancestry and complete documentation tree, but its tree did not include a changed `PROJECT-CONTEXT.md` blob. This violated the organization's same-commit continuity requirement for merge/synchronization commits. This record makes the deviation explicit and restores an accurate context for subsequent commits; it does not retroactively make the synchronization commit compliant. No application source, tests, configuration, or workflow files were changed by that synchronization.


## Commit-specific engineering evidence

- **Maintenance increment:** Make production deployment skip documentation-only pushes to `main`, while preserving deployment for any commit that also changes non-documentation paths; format the commit SHA in the GitHub Actions summary without shell command substitution.
- **Test impact inventory:** `tests/component/firebaseHostingDeploymentWorkflow.test.ts` — add assertions for documentation-only path filtering and literal commit-SHA summary formatting. Existing deployment authorization, OIDC, scope, smoke-check, and PR-verification assertions remain unchanged. GitHub Actions workflow syntax/trigger validation is evaluated by GitHub when the workflow is pushed; the shell summary line will also be checked through an isolated Bash execution.
- **RED checkpoint:** Confirmed by feature-branch CI run [43474496308](https://github.com/codeApprentice17/household-manager/actions/runs/43474496308): the two new workflow-contract assertions failed for the intended reasons (missing documentation path exclusion and missing `printf`-based summary formatting); the other 86 tests passed. This is the expected RED result, not a regression in existing tests.
- **GREEN implementation:** Exclude Markdown and `docs/**`-only pushes from the production deployment workflow while allowing mixed documentation/application commits to continue triggering it. Replace `echo` summary writes with `printf` so the commit SHA is emitted literally. The production PR-evidence gate, OIDC permissions, deployment scope, and smoke check remain unchanged. Update the README to describe the trigger boundary.
- **Implementation correction:** The first GREEN attempt over-escaped the `printf` newline format in the YAML block; the focused test caught this, with the other 87 tests passing. Corrected the workflow to use the intended single `\\n` format escape. The isolated Bash summary-format check passed.
- **GREEN verification:** Routine feature-branch CI run [43474917361](https://github.com/codeApprentice17/household-manager/actions/runs/43474917361) passed unit/component tests, TypeScript, the scoped production dependency audit (`ACCEPTED-EXCEPTION`), Firebase browser-bundle inspection, and production build.
- **Test impact disposition:** The two workflow-contract assertions were added and pass. Existing deployment security/authorization, OIDC, Hosting/Rules scope, smoke-check, and PR verification assertions were retained and pass. No emulator/browser behavior is affected by this workflow-only change; those PR gates remain mandatory and will run after PR creation.


- **Maintenance increment:** Require the production deployment gate to accept only a promotion PR whose base is `main` and whose head is this repository's `develop` branch. This prevents a different branch (including a fork branch named `develop`) from becoming a production source.
- **Test impact inventory:** `tests/component/firebaseHostingDeploymentWorkflow.test.ts` — the promotion-evidence test requires both `candidate.head.ref === 'develop'` and `candidate.head.repo?.full_name === context.repo.full_name`. Existing merge-commit identity, CI evidence, OIDC, deployment-scope, smoke-check, and documentation assertions remain unchanged.
- **RED checkpoint:** PR CI run [43488734130](https://github.com/codeApprentice17/household-manager/actions/runs/43488734130) failed as intended: the new source-branch assertion failed because the original workflow did not constrain the promotion PR source branch; the other 87 tests passed.
- **GREEN implementation:** The production workflow now selects only a merged PR with base `main`, head `develop`, and head repository equal to the current repository. If no such PR is associated with the exact main merge commit, the verification job fails before deployment. The README and project context describe the same source-branch boundary. No application behavior, OIDC permissions, deployment scope, or production resources changed.
- **GREEN verification:** PR CI run [43490046042](https://github.com/codeApprentice17/household-manager/actions/runs/43490046042) passed all required jobs: 16 test files / 88 unit-component tests, TypeScript, ESLint, Prettier, the production dependency audit (`ACCEPTED-EXCEPTION` for the previously approved Firebase/gRPC findings), Firebase browser-bundle verification, production build, Firebase emulator integration tests, and Playwright browser workflows. No production deployment was performed.


## CI Runner Optimization — 2026-11-14

- **Approved scope:** Optimize Household Manager GitHub Actions runner consumption without changing the active AI Organization engineering standard or reducing verification coverage. Preserve the routine unit/static job and both mandatory PR verification suites.
- **Implementation target:** Consolidate the PR Firebase emulator integration and Playwright browser suites into one runner job; install application dependencies and the isolated Firebase CLI once; share Java and Firebase emulator cache setup; cache Playwright browser binaries keyed to the application lockfile.
- **Verification contract:** Both existing commands, `npm run test:integration` and `npm run test:e2e:integration`, must execute independently in the shared job even if one fails. A final gate must fail the job if either suite fails. Keep the PR trigger, routine push trigger, production promotion gate, and all test assertions unchanged.
- **Test impact inventory:** Add `tests/component/ciWorkflowOptimization.test.ts` to assert one shared PR verification job, preservation and independent execution/reporting of both test commands, single dependency/CLI installation, single Java/emulator setup, and Playwright browser caching. Existing deployment authorization and CI coverage assertions remain unchanged.
- **RED checkpoint:** Workflow run [43646094045](https://github.com/codeApprentice17/household-manager/actions/runs/43646094045) confirmed all five new workflow-contract tests failed for the intended reasons; all 88 pre-existing unit/component tests passed. The original workflow had two independent PR runner jobs, repeated application/CLI installation and Java/emulator setup, and no Playwright browser cache.
- **Known verification boundary:** GitHub Actions workflow syntax and the complete emulator/browser PR suites require execution by GitHub Actions; they cannot be established from source inspection alone.

- **GREEN implementation:** Consolidated emulator integration and Playwright browser verification into one PR-only runner job. Application dependencies, the isolated Firebase CLI, Java, and Firebase emulator cache setup now occur once. Added a lockfile-keyed Playwright browser cache and install-on-cache-miss behavior. Both original test commands remain separate steps and run even if the other suite fails; a final fail-closed step requires both outcomes to be successful. Routine push CI, PR triggers, production promotion authorization, and test commands remain unchanged.
- **Test correction:** The first GREEN test execution exposed an overly broad setup-count assertion that included the routine unit/static job and a section-splitting delimiter that did not match the YAML text. Subsequent runs identified stale references in the production promotion gate and existing workflow-contract tests, which previously required separate emulator and browser job names. Those references were synchronized to require the combined job. PR CI identified a Prettier formatting issue in the long test description's multiline callback layout. The description has been shortened to fit the repository's configured print width and restore the normal single-line test declaration.
- **Test impact disposition:** The five new workflow-contract tests are retained and must pass. Existing deployment authorization and CI coverage assertions are unchanged. Both full PR verification suites remain mandatory and execute against the PR candidate in isolated Firebase emulators.

- **Formatting diagnosis:** The temporary diagnostic step printed Prettier's canonical test output and revealed that the `workflowPath` declaration needed to collapse to one line under the repository's 100-column print width. The declaration is corrected and the temporary diagnostic step is removed.


## CI Lifecycle Optimization — 2026-11-14

- **Approved scope:** Improve GitHub Actions execution efficiency across feature pushes, pull requests, integration into `develop`, and production promotion/deployment while preserving automatic execution and all required verification stages. Do not remove push triggers, PR checks, test layers, post-merge branch verification, production authorization, or deployment smoke checks.
- **Governing constraint:** The active AI Organization Engineering Standard requires routine unit/static CI on every push, complete applicable automated verification on every PR, and post-merge integration/staging verification where the project has an applicable environment. CI optimization must not weaken these requirements. The Human PM is not the default test runner; engineering must use GitHub Actions and authorized cloud tools.
- **Baseline workflow audit:** Feature push routine CI completed in 30 seconds (run [43647152463](https://github.com/codeApprentice17/household-manager/actions/runs/43647152463)); full PR CI used 46 seconds for unit/static checks plus 97 seconds for the combined emulator/browser job (run [43647158422](https://github.com/codeApprentice17/household-manager/actions/runs/43647158422)); post-merge `develop` push CI completed in 39 seconds (run [43648680259](https://github.com/codeApprentice17/household-manager/actions/runs/43648680259)); a prior production deployment used 5 seconds for promotion evidence and 42 seconds for deployment (run [43469112053](https://github.com/codeApprentice17/household-manager/actions/runs/43469112053)). These are observed sample timings, not guaranteed durations.
- **Observed optimization opportunities:** PR verification currently downloads and caches the full Chromium package set although Playwright runs headlessly; the browser cache is created from PR runs and is not reliably reusable by other PR branches unless the base branch already has the cache. Production deployment's Node setup caches only the root lockfile even though it separately installs the pinned Firebase CLI from `tools/firebase-emulator/package-lock.json`.
- **Implementation target:** Seed the Playwright headless-shell cache from pushes to `develop` and `main`, so PR jobs can restore a cache from their target branch. Install only the Chromium headless shell needed by the headless Playwright project. Extend the production deployment npm cache dependency path to include both the root and isolated Firebase CLI lockfiles.
- **Preserved coverage:** Feature branch push CI, routine CI on `develop` and `main`, complete PR unit/static + emulator integration + Playwright browser verification, exact-head promotion evidence, production build, scoped Hosting/Firestore Rules deployment, and production smoke check remain mandatory.
- **Test impact inventory:** Update `tests/component/ciWorkflowOptimization.test.ts` to assert required push/PR triggers, target-branch browser cache seeding, shared cache key, and headless-shell installation. Update `tests/component/firebaseHostingDeploymentWorkflow.test.ts` to assert both lockfiles participate in the production deployment npm cache and the browser install remains headless-only.
- **RED status:** The workflow-contract assertions have been added first. Their expected failure against the current workflow is pending GitHub Actions execution; record the actual run evidence in the next continuity update.


- **Post-merge verification audit finding:** The existing CI ran the full emulator/browser suite on PRs but only unit/static checks on pushes to `develop`. The active Engineering Standard requires applicable integration/staging verification after merge. No separate staging Firebase project exists, so the approved controlled alternative is to rerun the emulator and browser suites against the merged `develop` commit, without deploying or touching production data.
- **Additional test-first contract:** `tests/component/ciWorkflowOptimization.test.ts` now asserts that the full emulator/browser job runs for PRs and for pushes to `develop`. The current workflow is expected to fail this new assertion until the post-merge trigger is implemented.


- **RED evidence:** Run [43649274383](https://github.com/codeApprentice17/household-manager/actions/runs/43649274383) produced the expected workflow-contract failures: 4 new assertions failed and 92 existing unit/component tests passed. Run [43649395722](https://github.com/codeApprentice17/household-manager/actions/runs/43649395722) confirmed the additional post-merge trigger assertion failed; 5 assertions failed and 92 existing tests passed. Both were intentional test-first checkpoints; the routine CI job stopped before later checks after the RED failures.
- **GREEN implementation:** Routine unit/static CI remains enabled for every push to `feature/**`, `develop`, and `main`. The full emulator/browser job now runs for PRs targeting `develop` or `main`, and after merges to `develop`, satisfying the post-merge integration verification requirement without provisioning or deploying a staging Firebase project. The `develop`/ `main` push unit/static job seeds the Playwright browser cache only when absent; the PR and post-merge job uses the same branch-scoped cache key. Browser installation now requests only the Chromium headless shell used by the Playwright headless project. The production deployment's npm cache key now includes both the root and isolated Firebase CLI lockfiles.
- **Coverage and authorization retained:** No push or PR trigger was removed. The full emulator integration/security suite and Playwright workflows still run independently and the final gate still fails if either fails. Production promotion continues to require the latest successful PR CI run for the exact feature head, then performs its own production build, OIDC authentication, scoped Hosting/Firestore Rules deployment, and live smoke check. No production deployment, Firebase configuration, or IAM permission changed.
- **Known environment boundary:** Post-merge verification on `develop` runs against the isolated Firebase emulators and local Playwright app. The project still has no deployed staging Firebase environment; the workflow does not deploy a staging site.
- **Test impact disposition:** The workflow-contract tests now assert required push/PR triggers, post-merge `develop` integration/browser execution, long-lived-branch browser cache seeding, cache-miss headless-shell installation, and production deployment caching of both lockfiles. Existing promotion evidence, OIDC, deployment scope, smoke-check, and all application test assertions remain in place.


- **GREEN test correction:** The first implementation run passed 96 of 97 unit/component tests. The remaining failure was an incorrect test expectation that hard-coded the runner operating-system value as `Linux`, while the workflow correctly derives it from `${{ runner.os }}`. The assertion now checks the dynamic runner expression and shared Playwright cache-key prefix; no workflow behavior changed.


- **Formatting correction:** The next GREEN run passed all 97 unit/component tests but failed the Prettier gate because two newly added long workflow-string assertions exceeded the configured print width. The assertions were wrapped to canonical Prettier layout; test intent and workflow behavior are unchanged.


- **PR-wide formatting correction:** The first full PR run [43649776647](https://github.com/codeApprentice17/household-manager/actions/runs/43649776647) passed all 97 unit/component tests, TypeScript, and ESLint, then Prettier found a long setup-node extraction line in `tests/component/firebaseHostingDeploymentWorkflow.test.ts`. The new assertion is split into short statements to match the repository's formatting standard. This issue was not detected by the prior push run because that run's changed-file scope did not include the earlier deployment-test edit; the PR-wide formatting gate correctly caught it.


- **Formatting follow-up:** The second PR run [43649870243](https://github.com/codeApprentice17/household-manager/actions/runs/43649870243) again passed all 97 unit/component tests but found two pre-existing long test descriptions in the now-modified deployment workflow test file that the changed-file Prettier gate correctly requires to be canonical. Both descriptions have been wrapped; their assertions and coverage are unchanged.


- **Formatting repair refinement:** The attempted formatting edit left callback-body indentation inconsistent in the two long test descriptions. The affected OIDC and deployment-documentation test sections were rewritten with the full canonical Prettier structure; all original assertions are preserved.


- **Temporary formatting diagnosis:** The deployment workflow test still fails the PR-wide Prettier check after the first formatting corrections. A temporary CI diagnostic step prints Prettier's canonical output for that one test file. It must be removed immediately after the remaining formatting difference is identified; it is not part of the intended final workflow.


- **Prettier diagnosis completed:** Temporary diagnostic run [43650116757](https://github.com/codeApprentice17/household-manager/actions/runs/43650116757) printed Prettier's canonical file output and passed the routine push workflow. The output identified three formatting differences in the deployment test: keep the long test descriptions on one line, wrap the setup-node extraction as a continued assignment, and keep the README readFileSync call on one line. Those exact canonical layouts are now applied, and the temporary diagnostic workflow step is removed.


- **GREEN verification:** Routine push CI run [43650255925](https://github.com/codeApprentice17/household-manager/actions/runs/43650255925) passed all unit/static checks at exact head `d7ca56c307307c32f93a1dbea998e910e122e72f`. Full PR run [43650260874](https://github.com/codeApprentice17/household-manager/actions/runs/43650260874) passed both required jobs at the same exact head: unit/static checks (40 seconds) and Firebase emulator/browser verification (89 seconds). Both integration suites passed and the final fail-closed gate passed.
- **Measured PR runtime impact:** The previous full PR run [43647158422](https://github.com/codeApprentice17/household-manager/actions/runs/43647158422) took 97 seconds for the combined emulator/browser job; the new run took 89 seconds, an observed 8-second reduction. The prior Chromium install took 13 seconds; headless-shell-only installation took 5 seconds. The full run's combined-job duration remains above 60 seconds, so this change does not reduce its rounded billable-minute count; it reduces elapsed time and browser download volume. Unit/static job timing varies between runs and is not attributed to this change.
- **Cache verification boundary:** The PR run was a cache miss because the target `develop` branch did not yet contain a Playwright cache. It successfully installed and saved the headless-shell cache under the PR ref. After merge, verify that the `develop` push seeds the long-lived branch cache and that the post-merge integration/browser job restores it. Cross-PR reuse is not claimed until that base-branch cache path is observed.
- **Production cache verification boundary:** The production deployment workflow contract test passes with both lockfiles in the npm cache dependency path. No production deployment was performed; confirm the cache behavior during the next authorized main promotion.
- **Post-merge verification boundary:** The new `develop` push trigger is covered by the workflow contract test and is parsed by GitHub, but its actual post-merge execution will be verified after this PR is merged. The post-merge job will run the same two isolated suites against the integrated commit.
