# Household Manager — Project Context

## Current checkpoint — 2026-11-13

This checkpoint supersedes older active-status statements below. Dated implementation notes are retained as historical evidence, not as descriptions of current state.

- **V1 implementation:** Email/password authentication and owner-scoped purchase create, read, update, and delete behavior are implemented. Deferred scope remains unchanged: shared access, multiple household accounts, reusable catalogs, categories, notes, search/filtering, budgets, and reporting are not part of approved V1.
- **PR verification:** PR #17 ([production deployment verification permission correction](https://github.com/codeApprentice17/household-manager/pull/17)) was merged into `main` as application commit `b558a20bc08379a6f5928350f7b4c32d471cda99`. Full PR run [43468160677](https://github.com/codeApprentice17/household-manager/actions/runs/43468160677) passed unit/static checks, Firebase emulator integration/security tests, and Playwright browser workflows.
- **Production deployment:** Run [43469112053](https://github.com/codeApprentice17/household-manager/actions/runs/43469112053) passed both production jobs. The workflow built the app, authenticated through GitHub OIDC, deployed Hosting and Firestore Rules to project `expense-tracker-7d9dd`, and passed the live HTTP/page-title smoke check at [https://householdmanager.web.app](https://householdmanager.web.app). Firestore Rules were already current and were successfully released. Post-merge routine CI [43469862169](https://github.com/codeApprentice17/household-manager/actions/runs/43469862169) passed; emulator/browser jobs were correctly skipped on push after passing in the PR gate.
- **Production acceptance limitation:** No authenticated registration or purchase CRUD workflow was run against production. PR browser tests exercised the isolated Firebase emulators. Do not create production test accounts or records without explicit authorization. Human PM functional acceptance remains open.
- **Deployment-log observation:** The production smoke check passed, but the workflow log also contains `command not found` for the commit SHA in the step-summary command because Markdown backticks were interpreted as shell command substitution. This is a non-blocking summary-formatting defect; it did not fail deployment or the smoke check. A workflow/test maintenance correction remains a separate follow-up.
- **Branch state before synchronization:** `main` was at PR #17 commit `b558a20bc08379a6f5928350f7b4c32d471cda99`; `develop` was at `2b9ddec72327366c28731373b41db75d886d35a1`. Both pointed to the same source tree `80b46bbbac914a6e02707eb2a887fcb9b56c9d56`, but their commit ancestry was not synchronized: the compare reported `main` one commit ahead and `develop` 62 commits ahead. The regular synchronization is now complete; see the final branch state below.
- **Security and cost:** The narrowly accepted Firebase Firestore/gRPC runtime dependency exception remains active and must be reported as `ACCEPTED-EXCEPTION`, not a clean audit. The project remains on Firebase Spark; no billing change, Firestore data/index deployment, or additional Firebase product is approved.
- **Repository controls:** Branch protection remains intentionally disabled; PR checks, review, and explicit Human PM authorization are procedurally enforced. Only `main` and `develop` currently exist on GitHub.

**Historical event — 2026-11-13 production deployment permission correction (completed by PR #17):** The first approved promotion PR #14 was squash-merged into `main` as `712e74203192b76950d369efda26842c0218c3ed`. Its production workflow stopped before deployment because the workflow token lacked `pull-requests: read`; the merged-PR association API returned HTTP 403 `Resource not accessible by integration`. The failure was in GitHub Actions token permissions, not Google Cloud IAM or Firebase. The corrective RED test was committed as `ee2ef974368b18bed5a5fbbf8151faac249f33a2`; PR #15 run [43466980499](https://github.com/codeApprentice17/household-manager/actions/runs/43466980499) confirmed the intended failure: 85 tests passed and the new permission assertion failed because the top-level workflow permission was absent. The GREEN change adds only `pull-requests: read` to the production workflow's top-level permissions, retaining existing `actions: read`, `contents: read`, and `id-token: write`. README deployment instructions are corrected to reflect the current main-only production boundary and completed Cloud Shell setup. No deployment scope, Firebase resources, IAM roles, or billing settings change. Await full PR CI and explicit merge approval.

**Historical event — branch recovery (2026-11-13):** After PR #14 merged, GitHub no longer resolved the `develop` branch. It was restored to the exact pre-promotion head recorded by PR #14, `7f39f4404387784a7499ff6719b248ba728e35c4`, before creating the corrective feature branch. No commit was made directly to `main`; the production promotion commit remains the only main change.

**Historical event — 2026-11-12 production promotion workflow (GREEN):** RED commit `24d7ee1fb50516dcd0a6e302fabfe65202b9672a` produced the expected regression failures in GitHub Actions run [43227359485](https://github.com/codeApprentice17/household-manager/actions/runs/43227359485): 80 unit/component tests passed and five new deployment-policy assertions failed. The initial GREEN CI run [43228022929](https://github.com/codeApprentice17/household-manager/actions/runs/43228022929) passed 83 tests but exposed two mismatches between the new test wording and the implementation's `candidate` variable / README wording; the follow-up run [43228437236](https://github.com/codeApprentice17/household-manager/actions/runs/43228437236) passed 84 tests and exposed one remaining assertion still naming the PR object `pullRequest` instead of `candidate`. These were test assertion wording mismatches, not workflow behavior failures. The test assertions were corrected to match the exact merged-PR fields and documented release wording. The GREEN implementation extends full PR CI to PRs targeting `main`, changes production deployment to a `push` on `main`, requires the pushed commit to be the merge commit of an associated merged PR targeting `main`, and verifies all three required CI jobs for that PR's exact head SHA before deploying. Hosting and Firestore Rules remain the only deployment targets; the live-site smoke check remains mandatory. The OIDC setup script now restricts federation to this repository's exact deployment workflow on `main` push, with the existing repository/owner ID restrictions and existing IAM roles unchanged. Final GREEN verification run [43228640213](https://github.com/codeApprentice17/household-manager/actions/runs/43228640213) passed all three required PR jobs: 85 unit/component tests and static/build checks, 17 Firebase emulator integration/security tests, and two Playwright browser workflows. The production dependency audit passed with the existing `ACCEPTED-EXCEPTION`; it is not a clean audit. **Before the first production deployment from `main`, the Human PM must run `bash scripts/configure-github-oidc.sh` once from authenticated Google Cloud Shell** to update the existing Workload Identity provider condition. This setup changes IAM configuration only; it does not deploy Hosting, Firestore Rules, or data. Merges to `develop` no longer deploy to the live Hosting site. Until a separate staging Firebase project is available, `develop` is validated by full PR CI but has no automatic Hosting deployment. No new Firebase project, Hosting site, service-account key, IAM role, Firestore data/index deployment, or billing change is included.

**Historical event — 2026-11-11 canonical Hosting destination:** Human PM requested `https://householdmanager.web.app` as the canonical evaluation URL and the target for future production deployments. PR #11 binds `firebase.json` to Hosting site ID `householdmanager`, updates the deployment smoke check, and documents the new destination. The previous default site `expense-tracker-7d9dd.web.app` is retained and is not deleted. The Hosting site was already provisioned by the Human PM in Firebase Console. The PR passed all three existing CI gates and was explicitly approved and merged into `develop`; the resulting deployment loaded correctly in the Human PM's browser.

**Historical event — 2026-11-11 Firestore Rules deployment automation (GREEN):** The RED test commit `83e23cdc41c1d336abcfc9abb65ce52170bb138c` produced the intended failure in routine CI run [43141049438](https://github.com/codeApprentice17/household-manager/actions/runs/43141049438): 80 tests passed and three new assertions failed because the workflow remained Hosting-only, the setup script lacked Firebase Rules API/IAM configuration, and the README did not document Rules deployment. Initial GREEN implementation commit `239a6975ba19dc44a83e188ff1a7c75bdb8cf877` extended the workflow to deploy exactly Firebase Hosting plus Firestore Security Rules using `--only hosting,firestore:rules`, and added the Rules API/IAM setup. Its first routine CI run [43141241656](https://github.com/codeApprentice17/household-manager/actions/runs/43141241656) passed 82 of 83 tests; the remaining failure was a documentation wording assertion, not deployment behavior. A wording correction passed the deployment phrase assertion, but routine CI run [43141344474](https://github.com/codeApprentice17/household-manager/actions/runs/43141344474) still found one documentation assertion requiring the exact IAM role identifier in README. This correction documents `roles/firebaserules.admin` explicitly; deployment behavior is unchanged. The workflow does not deploy Firestore data or indexes. The code commits do not change production IAM or publish rules. After this PR is merged, rerun `scripts/configure-github-oidc.sh` once to add the Rules permission/API; if the merge-triggered deployment ran before that setup, rerun that workflow after setup. No billing change, data deployment, or additional Firebase product is included.


**Historical event — 2026-11-11 Firestore Rules deployment automation (RED):** Human PM approved extending the existing merged-PR deployment workflow so it deploys the repository's tested Firestore Security Rules alongside Firebase Hosting. This RED commit adds component assertions requiring the combined `--only hosting,firestore:rules` scope, the Firebase Rules API enablement and `roles/firebaserules.admin` grant in the repeatable OIDC setup script, and matching README documentation. The current implementation remains Hosting-only, so these focused assertions are expected to fail. No production IAM, Firebase Rules, Firestore data, billing, or deployment behavior is changed in this RED commit. The subsequent GREEN commit must make the smallest implementation/documentation change and record fresh verification.

## Historical engineering notes

The dated event records in this section document the state at the time each event occurred. They are retained for traceability; the current state is defined by the checkpoint above.

## Project identity

**Historical event — 2026-11-11 browser-runner setup correction (GREEN):** RED commit `913d1288255a7b39e6c953b998579c4385bd1896` added the Chromium-install regression test and failed as expected in routine CI run [43059515980](https://github.com/codeApprentice17/household-manager/actions/runs/43059515980): 82 tests passed, and the new assertion failed because the workflow still invoked `playwright install --with-deps`. The GREEN change replaces that command with `npx playwright install chromium`, avoiding apt-based OS package installation while retaining the complete Playwright browser workflow. No tests are skipped or weakened. Full PR checks must verify the browser job now runs successfully. No Firebase resources, IAM, or deployment behavior are changed.


**Historical event — 2026-11-11 browser-runner setup correction (RED):** The Browser workflow job failed twice at `npx playwright install --with-deps chromium`, before Playwright tests started. Both attempts show DNS resolution failures for Ubuntu package mirrors while apt attempted to install optional font packages; unit/static and Firebase emulator jobs passed. Human PM approved replacing this unnecessary OS-package installation with Playwright's Chromium-only installation while retaining all browser tests. This RED commit adds a component regression test requiring `npx playwright install chromium` and forbidding `playwright install --with-deps`; the workflow has not yet been changed. Expected result: the new test fails against the current workflow. No application code, test coverage, Firebase resources, IAM, or deployment behavior is changed.


**Historical checkpoint (2026-11-11):** the fail-closed CI-evidence safeguard now follows strict TDD. RED commit `de9253427bf6e8091a90ed66e391e5eb8095402d` added the regression test and produced the expected unit/component-test failure in GitHub Actions run [43048895967](https://github.com/codeApprentice17/household-manager/actions/runs/43048895967). This GREEN commit updates the deployment workflow to reject any newest CI run that is incomplete or unsuccessful. The PR remains unmerged; no Google Cloud IAM setup or deployment has occurred.

- **Repository:** `codeApprentice17/household-manager`
- **Product:** Household Manager
- **Current release scope:** V1
- **Status:** V1 authentication and purchase CRUD are implemented. The verified production release is deployed at `https://householdmanager.web.app`; see the current checkpoint above for deployment evidence and the remaining production-acceptance limitation. Firebase remains on the free Spark plan with no billing change.
- **Governance:** Governed by `codeApprentice17/personal-ai-organization`. The current written AI Organization standards are authoritative unless the Human PM explicitly approves a documented project-specific deviation.

## Cross-chat project handoff

**This file is the primary continuity record for Household Manager.** When continuing in a new chat:

1. Read this `PROJECT-CONTEXT.md` first, then `docs/v1-readiness-and-first-slice-plan.md` and the README.
2. Verify the live GitHub branch head, open PRs, and latest Actions results before making claims about implementation or test status. This file records the last known state; live GitHub is authoritative for whether runs have completed.
3. Start new work from the current `develop` head on a fresh short-lived branch targeting `develop`; do not resume merged feature branches.
4. Continue as **PM / SWE**, follow strict TDD, and obtain explicit Human PM approval for material scope, architecture, cost, merge, or release decisions.
5. Open a regular (non-draft) PR to `develop` when the approved slice is tentatively ready: implementation, focused tests, documentation, and `PROJECT-CONTEXT.md` are current and routine checks pass. The PR triggers full PR verification; passing checks and explicit Human PM merge authorization remain mandatory. Only `develop` can later be promoted to `main`.
6. Do not create additional Firebase resources, configure billing, or deploy outside the explicitly approved automated production workflow without separate approval. Before feature work, apply the AI Organization's documentation-consistency checkpoint and resolve factual documentation inconsistencies using the approved documentation-only direct-commit exception.

### Historical implementation record — Firebase evaluation hosting

- Human PM approved a limited implementation slice to connect the existing Firebase Web app configuration through Vite environment variables, preserve local Auth/Firestore emulator defaults, configure Firebase Hosting for the Vite SPA, and update setup/continuity documentation.
- Designated Firebase project: `expense-tracker-7d9dd`. User confirms no application currently uses it; Authentication, Cloud Firestore, and a Web app are already enabled. User supplied the Web app client configuration. These values are public browser-client configuration, not service-account credentials; do not add privileged credentials or commit a private `.env` file.
- The Firebase Hosting site has been provisioned and deployed for personal evaluation. Keep the project on the free Spark plan and use synthetic data initially. No billing change, Firestore data deployment, or additional Firebase product is approved.
- Approved production deployment target is `https://householdmanager.web.app`, deployed from `main` after a verified promotion PR. Merges to `develop` do not deploy to the live site. Until a separate staging Firebase project is available, the `develop` branch is validated through full PR CI without an automatic Hosting deployment.
- Working branch: `feature/firebase-hosting-evaluation`. The Firebase initialization characterization test verifies that supplied Vite Firebase configuration is used when the Auth emulator is explicitly disabled. It passed in routine CI run [43020771028](https://github.com/codeApprentice17/household-manager/actions/runs/43020771028); the existing initialization code already satisfies this requirement, so no production change is needed there. The same run passed all routine unit/static/build checks; emulator/browser jobs were correctly skipped on a feature-branch push.
- The Firebase Hosting configuration test was run in GitHub Actions [43021060452](https://github.com/codeApprentice17/household-manager/actions/runs/43021060452) and produced the intended RED result: both new assertions failed because `firebase.json` had no Hosting `public` directory or SPA rewrite; the other 71 unit/component tests passed. This was a valid configuration failure, not a harness or environment failure.
- GREEN configuration adds `firebase.json` Hosting settings for `dist/`, ignores repository/config files and dependencies, and rewrites all SPA routes to `/index.html`. `.env.example` contains only the supplied public client values needed by the current Auth/Firestore app. Local development continues to use emulators by default; with `.env.local` copied from the example, both emulators should be started using project ID `expense-tracker-7d9dd` to match the client config. README setup and source map are updated. Routine CI run [43021706254](https://github.com/codeApprentice17/household-manager/actions/runs/43021706254) passed: 73 unit/component tests, TypeScript, the accepted-exception production audit, Firebase Auth browser-bundle verification, and production build. PR #8 ([Configure Firebase Hosting for personal evaluation](https://github.com/codeApprentice17/household-manager/pull/8)) was squash-merged to `develop` as `ecdab947f0afc6b65e8c712784e5b1013d15133d` after explicit Human PM authorization. Full PR verification passed in run [43022737336](https://github.com/codeApprentice17/household-manager/actions/runs/43022737336): all three jobs succeeded, including 73 unit/component tests, 17 Firebase emulator integration/security tests, and two Playwright Chromium workflows. Post-merge routine CI [43032217379](https://github.com/codeApprentice17/household-manager/actions/runs/43032217379) is in progress. No Firebase Hosting site creation or deployment was performed.


### Historical implementation record — GitHub Actions Firebase Hosting and Firestore Rules deployment

- Human PM approved automatic deployment after a qualifying PR is merged into `develop`, with documentation-only PRs ignored and direct commits excluded. `main` is not a deployment trigger; production promotion remains separately authorized.
- GitHub OIDC / Google Workload Identity Federation setup is complete. The dedicated service account and the two GitHub repository variables are configured; no service-account key or Firebase token is stored in GitHub.
- The workflow triggers on closed PR events targeting `develop`, deploys only when the PR was merged, and ignores Markdown and `docs/**` changes. Before deployment it verifies a successful CI run for the exact PR head and requires all three jobs: unit/static/build, Firebase emulator integration/security, and browser workflow tests.
- The initial evaluation deployment used the default Hosting site `expense-tracker-7d9dd.web.app` (run [43138594847](https://github.com/codeApprentice17/household-manager/actions/runs/43138594847)). PR #11 changes the canonical destination to `householdmanager.web.app`; the prior site is retained.
- This approved follow-up extends the same workflow to deploy exactly Hosting and Firestore Security Rules with `--only hosting,firestore:rules`. Firestore data and indexes are explicitly excluded. The existing `firestore.rules` is owner-only and has emulator integration coverage; the deployment workflow must retain the full three-job PR evidence gate.
- The repeatable `scripts/configure-github-oidc.sh` setup now enables `firebaserules.googleapis.com` and grants `roles/firebaserules.admin` in addition to the existing Hosting Admin and Service Usage Consumer roles. The role is the predefined Firebase Rules Admin role and is limited to Rules resources; no broad Editor/Owner role is added.
- **One-time setup remains:** after the PR is merged, rerun the updated script in Cloud Shell to add the Rules API and role to the existing deploy identity. If the merge-triggered deployment starts before this setup completes, it may fail authorization; rerun that deployment workflow after the setup succeeds.
- The workflow uses `google-github-actions/auth@v3` and `actions/checkout@v7`. Generated `gha-creds-*.json` credentials are ignored by Git.
- The WIF provider remains restricted to immutable GitHub repository ID `1452843325`, owner ID `58054234`, `refs/heads/develop`, the `pull_request` event, and the exact deployment workflow reference. No service-account key is created.
- No Firestore data/indexes, billing change, additional Firebase product, or deployment to `main` is included. README and tests document/guard the exact deployment scope.

### Commit-level continuity requirement

- **Project operating rule:** Every substantive commit must include an update to this root `PROJECT-CONTEXT.md` in the **same commit**. The update must describe the resulting repository state, decisions or approvals changed, files/areas affected, verification evidence and limitations, and the next justified action as applicable.
- This applies to implementation, tests, documentation, configuration, CI, and maintenance commits. A separate follow-up documentation commit is not an acceptable substitute because an intermediate commit must remain independently understandable to a new chat.
- For a deliberately staged TDD RED commit, update the context in that same commit to identify the intended failing test, expected failure, and current RED state. The subsequent GREEN/refactor commit must update it again with the implementation and fresh evidence.
- Before creating a commit, check that the context accurately describes the exact resulting tree. After committing, verify that the commit includes both the work and `PROJECT-CONTEXT.md`.
- This is currently a **procedural project requirement**. No CI check has been verified that enforces the context-file update in every individual commit; do not claim automated enforcement.
- This project-level rule operationalizes the AI Organization's persistent continuity requirement more strictly. It does not amend the organization-wide standard.

### Historical resume checkpoint — 2026-11-11 (PR #6 merged; post-merge verification passed)

- Repository: `codeApprentice17/household-manager`.
- Current `develop` head: `31f2effb1565a9091ffbce867e01f535fac669ea`, the squash-merge commit for PR #6.
- PR #6 ([purchase editing and deletion](https://github.com/codeApprentice17/household-manager/pull/6)) is merged. Full PR verification run [42928342528](https://github.com/codeApprentice17/household-manager/actions/runs/42928342528) passed all three jobs:
  - Unit/static/build: 70 unit/component tests, TypeScript, production audit with the approved `ACCEPTED-EXCEPTION`, Firebase Auth browser-bundle verification, and production build — PASS.
  - Firebase emulator integration/security: 17 tests across three files — PASS, including owner update/delete and cross-user denial through service methods.
  - Playwright Chromium: two browser workflows — PASS, including edit, cancel edit, update, delete confirmation, cancel deletion, and confirmed deletion.
- Post-merge push run [42928787821](https://github.com/codeApprentice17/household-manager/actions/runs/42928787821) passed all routine jobs: 70 unit/component tests, TypeScript, production audit with the accepted exception, Firebase browser-bundle verification, and production build. Emulator/browser jobs were correctly skipped on push because they passed in the PR gate.
- Approved feature behavior is now merged: edit loads existing values, reuses validation, updates the same document ID, re-sorts history after persistence succeeds, preserves edits on failure, and supports cancel. Delete uses an accessible confirmation dialog identifying the item, removes history only after persistence succeeds, retains the record on failure, moves initial focus to Cancel, and supports Escape-to-cancel.
- Data access uses Firestore `doc` + `updateDoc` and `doc` + `deleteDoc`; update returns the existing ID with validated fields after successful persistence. Both operations propagate failures. No read-after-write or new dependency is introduced.
- `firestore.rules` is unchanged; existing rules enforce owner-only update/delete and valid purchase data.
- The production dependency exception remains active and must be reported as `ACCEPTED-EXCEPTION`, never as a clean audit.
- No real Firebase project, production credentials, hosting configuration, billing, deployment, or promotion to `main` is authorized.
- This documentation-only follow-up synchronizes the handoff with the completed merge; it does not change application code or feature scope.
## Purpose

Household Manager V1 provides an authenticated user with a simple application for recording and managing household purchase history.

## Approved V1 scope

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

## Approved technology

| Concern | Decision |
|---|---|
| Frontend | React + TypeScript + Vite |
| Authentication | Firebase Authentication (email/password) |
| Database | Cloud Firestore |
| Hosting | Firebase Hosting |
| Unit testing | Vitest |
| Component behavior testing | React Testing Library |
| Integration testing | Firebase Emulator Suite |
| Browser testing | Playwright where appropriate |

No Firebase project, credentials, or deployment configuration has been created or approved yet. Keep the solution free/low-cost and avoid introducing paid services without explicit approval.

## Approved data model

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

## Engineering and delivery standards

Follow the current AI Organization standards, including:

- Strict test-driven development: write and run a focused failing unit test for the intended behavior before implementing production behavior; then make the smallest change and verify it.
- Routine local development runs unit tests and fast static checks, not integration/browser tests on every edit.
- Pull requests targeting `develop` run the full applicable automated verification suite, including integration and browser tests, alongside unit/static checks. Use controlled test environments such as Firebase emulators, never production.
- After merging into `develop`, perform applicable staging verification.
- Only `develop` may be promoted to `main`, through a promotion PR and explicit release authorization.
- All feature, fix, test, documentation, configuration, CI, and maintenance branches target `develop`; working branches merge to `develop` by squash merge by default.
- Do not claim checks passed unless they actually ran. Preserve test evidence and report PASS, FAIL, BLOCKED, or NOT RUN accurately.
- Protect user data, enforce authorization at the database boundary, and test cross-user/unauthorized cases.
- Keep dependencies and architecture minimal; do not add speculative abstractions or paid services without approval.
- Keep documentation and this continuity record synchronized with approved material decisions.

### Dependency security status

- Firebase `13.2.0` is a runtime dependency. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only dependencies; the CLI is isolated in `tools/firebase-emulator`.
- `npm audit --omit=dev` reports four high-severity vulnerable package entries caused by two underlying `@grpc/grpc-js@1.9.16` advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). The affected package chain is `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`. These findings are not resolved and the production dependency tree is not vulnerability-free.
- The Human PM explicitly accepted this narrowly scoped runtime dependency-graph risk on 2026-11-10. The browser authentication-service bundle was separately inspected with source maps and contained no gRPC/Node transport modules; this reduces browser execution exposure but does not remove the npm dependency findings.
- `npm run audit:production` runs `npm audit --omit=dev` and allows only the exact reviewed package versions, dependency paths, and advisory IDs above. Any new package finding, advisory, path, or version fails the check and requires review. A passing result may report `ACCEPTED-EXCEPTION`; it must never be described as a clean audit.
- The isolated Firebase CLI package audit reports 14 moderate advisories in development-only transitive dependencies. The existing temporary development-only acceptance remains separate from the runtime exception.
- Recheck upstream Firebase/gRPC releases and both exceptions before release and whenever relevant dependency versions change. Prefer patched upstream releases; exceptions are temporary and revocable.

## Branch strategy and bootstrap

The default project branch flow is strict:

- `main`: production/release.
- `develop`: shared integration/staging.
- Short-lived working branches: PRs target `develop`.
- Only a `develop`-to-`main` promotion PR may introduce changes to `main`.

The Human PM explicitly approved a one-time empty-repository bootstrap exception: create the initial documentation-only commit on `main`, then create `develop` from that exact commit. This exception does not authorize future direct commits to `main`.

## Implementation history and approved decisions

### Historical engineering state — initial V1 implementation

- Baseline conformance review is complete. The authentication foundation was merged into `develop` through [PR #1](https://github.com/codeApprentice17/household-manager/pull/1); GitHub Actions run [42909344883](https://github.com/codeApprentice17/household-manager/actions/runs/42909344883) passed both the unit/static/build job and Firebase Auth/Firestore emulator integration job.
- The now-merged `feature/purchase-history-retrieval` branch implemented authenticated-user purchase retrieval, newest purchase date first, loading/error/retry/empty/populated states, purchase creation with an entry form, and user sign-out.
- The purchase screen lacked a sign-out control even though sign-out was part of the approved behavior. A focused component test was added before implementing the control and sign-out failure feedback.
- Playwright Test `1.65.0` is pinned as a development dependency. `playwright.config.ts` runs one Chromium project against a Vite dev server. The end-to-end test in `tests/e2e/authentication-and-purchase.spec.ts` covers registration, purchase creation, second-user history isolation, sign-out, sign-in, and persisted history.
- The PR-only `browser-workflow` GitHub Actions job installs locked dependencies, Chromium, and the isolated Firebase CLI, then runs the test against local Auth/Firestore emulators using `demo-household-manager`. The ordinary push workflow remains unit/static/build only.
- Strict TDD evidence: the new purchase data-access and screen specifications were committed before implementation. GitHub Actions run [42910675377](https://github.com/codeApprentice17/household-manager/actions/runs/42910675377) demonstrated the expected RED state: seven new tests failed against the unimplemented scaffolds while the existing 41 tests passed. The earlier GREEN run [42911561536](https://github.com/codeApprentice17/household-manager/actions/runs/42911561536) passed 48 unit/component tests and static/build checks. The full first-slice PR gate [42915234381](https://github.com/codeApprentice17/household-manager/actions/runs/42915234381) then passed 56 unit/component tests, typecheck, the scoped production audit (approved exception only), Firebase browser-bundle verification, production build, 14 emulator tests, and one browser end-to-end test.
- The purchase data-access boundary uses Firestore under `users/{authenticatedUserId}/purchases`; retrieval orders by `purchaseDate` descending and creation writes only to the authenticated user's path. Firestore Security Rules remain the independent authorization boundary. The PR emulator suite passed four purchase retrieval/creation scenarios, five Auth scenarios, and five Firestore Security Rules scenarios, including owner-only access and cross-user denial.
- Firebase remains pinned at `13.2.0` under the previously approved narrow dependency exception. Playwright `1.65.0` is the newly approved, exact-pinned development dependency. No paid service, real Firebase project, or deployment is introduced by this increment.
- AI-executed implementation within approved designs remains the selected collaboration mode; Human PM retains material design, scope, acceptance, and release authority.
- GitHub branch protection is intentionally disabled by Human PM decision. Required PR checks, review, and merge authorization are enforced procedurally; this is the approved operating model, not a project deviation.
- **Process deviation to review:** PR #1 was merged with a regular merge commit, although the documented project default is squash merge. This was not an approved exception and has been surfaced to the Human PM. The documented squash default remains in force unless explicitly amended.

### Approved

- V1 business scope and deferred scope.
- Email/password authentication and per-user data isolation.
- Authentication flows, states, and acceptance behavior.
- Purchase CRUD behavior and acceptance criteria.
- Minimum architecture and responsibility boundaries.
- Technology stack and Firestore data model.
- Purchase retrieval, creation, editing, and deletion technical decompositions.
- Current AI Organization PR testing standard, including integration/browser checks at the PR boundary.
- One-time empty-repository bootstrap approach.
- Firebase `13.2.0` runtime dependency promotion with the narrowly scoped, temporary Firestore gRPC dependency exception and bundle/audit conditions recorded below.

### Accepted temporary development dependency risk (2026-11-10)

The Human PM initially approved temporary acceptance of development-only Firebase Firestore SDK/`@grpc/grpc-js` and isolated Firebase CLI advisories. That approval remains applicable to the Firebase CLI's current development-only dependency tree (14 moderate advisories). The original development-only Firebase SDK scope was superseded by the separate runtime decision below. This is temporary and revocable, not a permanent waiver.

### Accepted runtime dependency exception (2026-11-10)

After a fresh dependency review, the Human PM explicitly approved promoting the Firebase JavaScript SDK to runtime dependencies while the following Firestore dependency-graph findings remain:

- `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → `@grpc/grpc-js@1.9.16`.
- Underlying advisories: `GHSA-m9gg-hp2v-232j` (high, CVSS 7.4) and `GHSA-f596-whhp-79r4` (low). npm reports four high-severity package entries due to the transitive effects; this is not four distinct underlying advisories.
- Firebase 13.2.0 still pins gRPC to `~1.9.0`; upgrading Firebase alone does not resolve the findings.
- Dedicated Vite browser bundles of the authentication service and Firebase initialization entry point were inspected with source maps. The service bundle previously transformed eleven modules across nine source files; the latest verification passes for both entry points and finds no `@grpc/grpc-js`, `@grpc/proto-loader`, gRPC Node transport, or Firestore modules. This supports the intended browser-only Auth execution path, but does not remove the package audit findings or prove every future build path safe.

**Conditions and exit criteria:**
- Keep Firebase pinned at `13.2.0` and the affected transitive versions at the reviewed lockfile versions until a fresh dependency review. `@firebase/rules-unit-testing@6.0.0` and the Firebase CLI remain development-only.
- `npm run audit:production` must run `npm audit --omit=dev` and permit only the exact package versions, nodes, and advisory IDs above. Unexpected findings, paths, or versions fail the check. A pass must state `ACCEPTED-EXCEPTION`, never “clean”.
- Re-run browser-bundle inspection whenever Firebase imports, build configuration, or SDK versions materially change; verify the browser bundle excludes Node gRPC transport.
- Recheck upstream releases and remove the exception as soon as patched dependencies make it unnecessary. Reassess before release and whenever relevant dependency versions change.
- This approval is limited to the reviewed browser Firebase Auth usage and exact dependency graph. It does not approve Node/server-side use of the vulnerable gRPC transport, dependency overrides, additional Firebase services, or new advisories.

### Remaining work and constraints

- Production deployment is complete; authenticated production functional acceptance has not been performed. The Human PM should verify registration/sign-in and purchase create/edit/delete with their own account before treating production behavior as fully accepted.
- The production deployment workflow's step-summary shell quoting defect is non-blocking but should be corrected through the normal tested maintenance workflow when prioritized.
- No separate staging Firebase project exists; `develop` receives full PR CI but does not automatically deploy to a staging Hosting site.
- The accepted Firebase Firestore/gRPC dependency exception remains active and should be rechecked against upstream fixes.
- GitHub branch protection remains intentionally disabled; procedural PR verification, review, and explicit Human PM merge authorization remain the approved controls.
- Only `main` and `develop` currently exist on GitHub; no old feature branches remain to clean up.

### Next work

1. Obtain Human PM functional acceptance of the deployed production workflows using the Human PM's own account; no production test account or records have been created by AI.
2. Identify the next product capability or project priority with the Human PM. Before feature implementation, check and correct active documentation inconsistencies under the AI Organization's pre-feature documentation-consistency checkpoint.
3. Any future production deployment still requires the approved PR promotion and explicit Human PM release authorization.

## Decision authority and collaboration

The Human PM retains authority over business requirements, scope, user-visible behavior, material architecture/security/data-handling tradeoffs, cost commitments, acceptance, and release authorization. AI roles should challenge material assumptions, make explicit recommendations, execute approved engineering work, and never infer human approval. Routine engineering verification is owned by AI engineering when authorized tools are available.


### 2026-11-13 — Reconcile production history into develop

- **Reason:** After PR #17, `main` and `develop` had identical application/source trees but did not have synchronized ancestry. The comparison showed `main` one commit ahead and `develop` 62 commits ahead from their common ancestor `712e74203192b76950d369efda26842c0218c3ed`. The PR #17 description's claim that the current main commit was already an ancestor of develop was not yet true.
- **Action:** This regular two-parent merge commit synchronizes `main` into `develop`, with the existing develop head as first parent and documentation-updated main commit `cf1f3a0f3062471bee256438394cabcb0cf27c91` as second parent. The resulting tree carries the approved documentation-only release-status corrections; no application source, tests, dependencies, or workflow files are changed by the synchronization.
- **Main documentation commit workflow:** Direct documentation commit `cf1f3a0f3062471bee256438394cabcb0cf27c91` triggered the expected main-push workflows. Production verification run [43472579284](https://github.com/codeApprentice17/household-manager/actions/runs/43472579284) failed closed because a direct documentation commit is not the merge commit of an associated merged promotion PR; its deployment job was skipped, so no production deployment was attempted. Routine CI run [43472579469](https://github.com/codeApprentice17/household-manager/actions/runs/43472579469) was still running when this synchronization was prepared and must be checked before closure.
- **Final verification:** Merge commit `076d771c04b38dd1ffbccee126eb35e9e997ba6b` has parents `2b9ddec72327366c28731373b41db75d886d35a1` (develop) and `cf1f3a0f3062471bee256438394cabcb0cf27c91` (main). The live `main` → `develop` comparison is now `ahead` by 63 and `behind` by 0, proving `main` is an ancestor of `develop`. The only remaining tree difference is this `PROJECT-CONTEXT.md` refresh; README, readiness plan, source, tests, configuration, and workflows match. No application changes were introduced by synchronization.
- **Main documentation-commit CI:** Routine CI run [43472579469](https://github.com/codeApprentice17/household-manager/actions/runs/43472579469) completed successfully for unit/static/build checks; emulator and browser jobs were correctly skipped on a push. Production workflow run [43472579284](https://github.com/codeApprentice17/household-manager/actions/runs/43472579284) failed closed at merged-promotion evidence because the direct documentation commit was not a merged promotion PR; the deployment job was skipped and no production deployment was attempted. This is the expected effect of the current fail-closed release guard for a direct docs-only main commit, not a failed application deployment.
