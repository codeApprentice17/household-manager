# Household Manager — Project Context

> **Purpose:** Durable record of the approved product scope, architecture, constraints, and verification boundaries.
> **Last updated:** 2026-11-15
> **Documentation rule:** This file is not a live workflow tracker. Branch, pull-request, CI, deployment-progress, and review lifecycle belong in GitHub workflow records.

## Purpose and approved V1 scope

Household Manager V1 provides individually authenticated household members with a simple application for recording and managing shared household purchase history and a shopping list.

### Authentication

- Register using email and password.
- Sign in using registered email and password.
- Sign out.
- Restore the Firebase authentication session when the application is reopened.
- Restrict purchase and planned-item data access to authenticated members of the user's household.
- Initialize a private household for an authenticated user who does not already belong to one.
- Allow a user to belong to at most one household in V1.
- Require a verified email address when accepting a household invitation.

Password reset, profile management, and MFA remain outside the approved V1 scope.

### Purchase management

- Create a purchase with item name, positive price, store name, and purchase date.
- View saved purchases, newest purchase date first.
- Search purchase history by a case-insensitive partial match against item name; a blank query shows all purchases, and matching results retain the Add to shopping list action.
- Edit any of the four purchase fields.
- Delete a purchase after explicit confirmation.
- Retain purchase history across application restarts.
- Use one screen with the purchase-entry form above the purchase history.
- Show **“No purchases yet”** when history is empty while keeping the entry form visible.

### Approved V1 scope addition — Shopping list

On 2026-11-14, the Human PM approved a focused shopping-list capability based on existing purchase history. The approved business requirements are recorded in [Shopping List V1 Business Requirements](docs/business-requirements/shopping-list-v1.md), and the approved technical design and increment boundaries are recorded in [Shopping List V1 Technical Design](docs/technical-design/shopping-list-v1.md).

### Shopping-list behavior

- Keep the shopping list within the existing Purchases screen, between the purchase-entry form and purchase history.
- Allow any authenticated household member to add a planned item from a historical purchase.
- Copy the historical purchase's item name, price, and store into a new planned item; these are snapshots and do not change if the original purchase is later edited or deleted.
- Display active planned items separately from purchase history and retain them across reloads.
- Allow the user to mark a planned item as purchased. Open the existing purchase form with item name, price, and store prefilled, and purchase date defaulted to today.
- Keep all prefilled purchase fields editable.
- Canceling completion leaves the planned item unchanged.
- Save the new purchase and delete the planned item atomically. A failed save leaves the planned item available and preserves the user's entered values.
- Preserve the existing manual purchase-entry and purchase-history workflows.
- Search the loaded purchase history by item name to find previously purchased items; selecting a matching result uses the existing Add to shopping list action. Search is client-side and presentation-only.

### Shopping-list data model

Store planned items at `users/{userId}/plannedItems/{plannedItemId}`, independently from purchase history.

| Field | Type | Meaning |
|---|---|---|
| Document ID | Firestore-generated ID | Stable planned-item identity |
| `itemName` | String | Historical item-name snapshot |
| `previousPriceCents` | Integer | Historical price snapshot |
| `previousStore` | String | Historical store snapshot |
| `createdAt` | Firestore timestamp | Creation time for stable list ordering |

Planned-item access must be restricted by Firestore Security Rules to active members of the household associated with the canonical storage owner UID. Household members have equal CRUD access to purchase and planned-item records; owner role is reserved for invitation administration.

## Approved V1 scope addition — Household sharing

On 2026-11-15, the Human PM approved household sharing. The approved business requirements are recorded in [Household Sharing V1 Business Requirements](docs/business-requirements/household-sharing-v1.md), and the approved technical design and implementation increments are recorded in [Household Sharing V1 Technical Design](docs/technical-design/household-sharing-v1.md).

### Household-sharing behavior

- Each person uses an individual Firebase Authentication account.
- A user belongs to at most one household in V1; a household may contain multiple members.
- The first authenticated user creates the household and becomes its owner. Existing purchase and planned-item records remain in their current storage paths and are not copied or migrated.
- The owner invites another person by specifying an email address and manually sharing a generated invitation link; automatic email delivery is not required.
- Invitation acceptance requires authentication, a verified email, and a case-insensitive match with the intended invitee email.
- Invitations are single-use and expire after seven days. Acceptance atomically creates membership and the user's household association while consuming the invitation.
- Owner and member have equal CRUD access to household purchases and planned items. Owner-only authority is limited to invitation administration.
- Firestore Security Rules, not client-side UI state, enforce household membership and data access.

### Household-sharing data compatibility

The household owner's existing `users/{ownerUid}/purchases` and `users/{ownerUid}/plannedItems` collections remain the canonical storage namespace. Each member resolves that namespace through `users/{userId}/household/current`; membership is independently validated by Firestore Security Rules. No existing purchase or planned-item records are moved, copied, or deleted.

### Implementation progress — 2026-11-15

- Increment 1 (household identity and backward-compatible access) is implemented on `feature/household-sharing-tdd`; it is not yet merged into `develop` or deployed.
- The implementation creates a private household, owner membership, and user association for a first-time account; validates existing associations; and routes purchase/planned-item access through the canonical household owner UID.
- Firestore Security Rules now enforce active membership for purchase and planned-item CRUD, prevent unauthenticated/non-member access, restrict household identity changes, and preserve the existing data paths.
- Household initialization refreshes the authenticated user's ID token and shares one in-flight request per UID. This prevents React StrictMode's development effect replay from starting duplicate household-creation transactions.
- Invitation creation, revocation, acceptance, and the household management UI are not implemented yet. A second account cannot join through the application until increment 2 is complete.
- Local verification on 2026-11-15: 139 unit/component tests passed; 31 Firebase Auth/Firestore emulator integration tests passed; 5 Playwright browser tests passed; TypeScript, Firebase browser-bundle inspection, and production build passed.
- The production dependency audit remains `ACCEPTED-EXCEPTION` for the previously approved Firebase/gRPC advisories; it is not a clean audit. The production build still reports the existing large JavaScript chunk warning.
- The Playwright dependency and E2E scripts were already declared in `package.json` and the lockfile. The connected Mac's local `node_modules` did not contain the package; installing the declared dependencies restored typecheck and browser-test execution.

## Deferred scope

Multiple households per user, differentiated member permissions, household transfer or succession, automatic invitation email delivery, household deletion workflows, reusable catalogs, store lists, categories, notes, filters beyond item-name search, search across store/date/price, budgets, and reporting remain outside the approved scope.

## Approved presentation direction

On 2026-11-14, the Human PM approved a visual refresh for the existing application. The visual direction is a modern, welcoming household-finance interface using warm neutral backgrounds, deep forest-green accents, clear typography, intentional spacing, polished form and purchase-history surfaces, and consistent buttons, inputs, focus states, and feedback.

The first approved increment establishes shared visual foundations and refreshes the Purchases screen. The purchase-entry form remains above purchase history. The Authentication screen will receive its matching visual treatment in a later increment. The refresh is presentation-only: preserve existing authentication, purchase CRUD, validation, loading, empty, error, and confirmation behavior; do not add features, data fields, dependencies, or backend changes.

The Purchases screen presentation is implemented with the shared `src/styles.css` layer. It provides an application banner, named purchase-entry and purchase-history regions, warm neutral surfaces, forest-green accents, consistent control/focus styling, and responsive layout. Authentication behavior remains unchanged; the Authentication screen's component-level visual treatment is deferred to a later increment.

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

Canonical household storage path:

`users/{userId}/purchases/{purchaseId}`

Purchase document:

| Field | Type | Meaning |
|---|---|---|
| Document ID | Firestore-generated ID | Stable purchase identity |
| `itemName` | String | Required item name |
| `priceCents` | Integer | Positive price in minor currency units |
| `store` | String | Required free-text store name |
| `purchaseDate` | Date-only string (`YYYY-MM-DD`) | Required purchase date |

Query purchase records by `purchaseDate` descending. Relative ordering for records with the same purchase date is unspecified. Enforce active household membership in Firestore Security Rules; frontend filtering is not an authorization boundary.

## Approved architecture responsibilities

### Shopping-list capabilities

1. Shopping-list presentation — displays active planned items and completion actions within the Purchases screen.
2. Planned-item application/data access — creates, retrieves, and deletes planned items in the resolved household's canonical storage namespace.
3. Purchase completion operation — persists a purchase and removes its planned item in one Firestore atomic batch.
4. Planned-item record — represents the historical name, price, store snapshots, and creation timestamp.

Reuse the existing purchase form, purchase validation, purchase record, and purchase storage conventions. Do not introduce a generalized list framework or new dependencies.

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

- Registration creates a Firebase account, automatically signs the user in, resolves or initializes household access, and then proceeds to the purchase screen.
- Sign-in authenticates the user, establishes the session, resolves household membership, and loads the household's shared purchases and planned items.
- Sign-out ends the Firebase session, clears household and purchase data from application memory, and returns to sign-in.
- On startup, the application waits for Firebase to resolve the current authentication state. It shows a loading state while unresolved, resolves or initializes household access for an authenticated user, then loads the household's shared purchases and planned items; unauthenticated users see sign-in.

### Purchase retrieval and display

- Retrieve only `users/{householdOwnerUid}/purchases`, where `householdOwnerUid` is resolved from the authenticated user's validated household association.
- Order by purchase date descending.
- Display records accurately.
- When history is empty, show “No purchases yet” and keep the entry form visible.
- Security Rules independently enforce active household membership.

### Purchase creation

- Validate required item name, positive price, required store, and required purchase date.
- Purchase date defaults to today and is editable.
- Associate the saved record with the household's canonical owner UID path.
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

### Shopping-list management

- Adding a planned item copies the selected historical purchase's item name, price, and store into a new planned-item record. It does not modify the purchase.
- Planned items are displayed separately from purchase history and persist across reloads.
- Marking a planned item as purchased opens the existing purchase form with item name, price, and store prefilled. Purchase date defaults to today.
- The user may edit all prefilled values before saving.
- Canceling completion leaves the planned item unchanged.
- Completion creates the new purchase and deletes the planned item in one Firestore atomic batch. The new purchase document reference is generated before the batch is committed.
- Only after successful batch commit does the UI remove the planned item and show the purchase in history.
- On failure, the planned item remains and entered form values are retained.
- Firestore Security Rules enforce active household membership for planned-item access independently of frontend filtering.

### Purchase deletion

- Require a confirmation dialog identifying the purchase by item name and explaining that deletion is permanent.
- Cancel leaves the record unchanged.
- Remove the record from displayed history only after successful persistence.
- If deletion fails, retain the record in history and communicate the error.
- Authorization must prevent deleting another user's record.

## Verification and acceptance boundaries

- Routine verification covers unit/component tests, TypeScript, the scoped production dependency audit, Firebase browser-bundle inspection, and the production build.
- GitHub Actions runs unit/component tests, TypeScript, the scoped production dependency audit, Firebase browser-bundle verification, and the production build on pushes to `develop`. Feature branches receive these checks when PRs are opened or updated. PRs targeting `develop` or `main` run those unit/static checks plus Playwright E2E against isolated Firebase Auth and Firestore emulators. PR checks run on open, update, reopen, and ready-for-review events, against the PR's current merge result. Routine CI is not repeated after a merge to `main`; the production deployment workflow verifies successful PR evidence for the exact promotion before building or deploying.
- The Playwright E2E suite covers account registration, purchase creation, second-account history isolation, persisted-history restoration after sign-in, purchase edit/cancel/update, and delete/cancel/confirm flows through the real browser UI against isolated Firebase Auth and Firestore emulators.
- The Playwright E2E suite runs in GitHub Actions for PRs targeting `develop` or `main`. It verifies only the listed UI journeys and emulator boundaries; it does not establish production-service behavior or untested features.
- Standalone emulator integration tests are optional. The Firestore Security Rules suite is retained for targeted unauthenticated/cross-user authorization and document-schema verification when rules, ownership boundaries, or relevant persistence contracts change. When AI verification needs this suite, run it through the manually dispatched GitHub Actions `CI` workflow; local execution may support diagnosis but does not replace Actions evidence. Other integration tests are used only to close a specific gap.
- The production Hosting smoke check verifies an HTTP response and the application page title. It does not establish that authenticated registration or purchase CRUD works against production.
- Technical verification, Human PM business acceptance, and production/release authorization are separate outcomes. The Human PM retains business acceptance and release authority.
- Firestore Security Rules independently enforce active household membership for purchases and planned items; passing UI tests alone is not sufficient evidence of authorization.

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
- **Documentation-only change policy:** Documentation-only updates are exempt from TDD and may be committed directly to the appropriate documentation branch/default branch when repository policy permits. They should not trigger CI; use reliable path filters where needed. Any commit that also changes code, tests, executable configuration, CI/workflow behavior, build/deployment behavior, or other executable artifacts follows the normal strict TDD and verification workflow. Material project decisions/scope/architecture changes still require an accurate same-commit `PROJECT-CONTEXT.md` update.
- **Project-specific delegated execution agreement (approved 2026-11-14):** Household Manager uses a project-level execution arrangement that supersedes the organization-wide requirement to request Human PM approval at each meaningful decomposition or implementation gate. The Human PM delegates routine project execution to the AI engineering lead. This is an intentional project-specific deviation; it does not amend the global AI Organization standard.
- **AI execution authority:** The AI engineering lead may independently clarify and decompose approved goals, define routine technical details, update technical designs, implement features and fixes, write and maintain tests, run unit/component/integration/browser tests and other verification, investigate and resolve failures, update project documentation, manage branches, open/update/merge pull requests into `develop`, and perform other routine development work consistent with approved project scope and constraints. No separate approval is required for these routine activities.
- **Questions and decision points:** Ask the Human PM only when a material product/business decision is genuinely ambiguous or when a decision would materially change approved scope, user-visible behavior, cost/billing, privacy/security/data handling, or another reserved decision. Ask one focused question that explains the unresolved choice and its consequence. Do not ask for approval of implementation details or testing plans that fall within delegated authority.
- **Reserved Human PM authority:** The Human PM retains authority over business goals and requirements when unclear, material scope changes, user-visible product decisions, material architecture/security/data-handling tradeoffs, cost commitments, and business acceptance. The AI engineering lead must surface material risks and tradeoffs honestly; delegation is not permission to silently change approved product intent.
- **Production release gate:** Explicit Human PM approval is required before any production deployment or other action that initiates a production release. The AI engineering lead must independently prepare and execute the readiness assessment, complete all available pre-release verification, explain any limitations or accepted risks, and then request release authorization. Do not deploy until that explicit authorization is received. Approval to implement, merge to `develop`, or prepare a release is not production-deployment approval.
- **Verification ownership:** The AI engineering lead owns testing and verification. Run the appropriate available checks, investigate failures, and resolve them without asking the Human PM to run tests or approve test execution. Report evidence and distinguish PASS, FAIL, BLOCKED, and NOT RUN accurately. Escalate only when a genuine external dependency or reserved decision prevents progress.
- **GitHub branch protection is intentionally disabled.** Required checks, review, merge authorization, and release authorization are enforced procedurally; do not describe them as technically enforced.
- **AI engineering owns routine authorized implementation and verification.** It must challenge material assumptions, preserve evidence, and never infer Human PM approval for reserved decisions or production deployment.
- Keep this context focused on durable project facts. Record workflow lifecycle in GitHub pull requests, Actions runs, releases, or other workflow records.


## Process quality record

- **2026-11-14 — Shopping-list requirements and design approved:** The Human PM approved the historical-purchase-to-planned-item flow, editable completion form with today's date default, and atomic purchase-plus-planned-item deletion. The requirements and technical design are documented in the linked artifacts above. Implementation is split into two increments: (1) create/display persistent planned items; (2) complete planned items as purchases.
- **Process correction — 2026-11-14:** The business flow had previously been approved conversationally and translated into technical design without a durable BR artifact. The approved behavior was not changed; a formal BR artifact and traceable design record are now being added before implementation.

## Process quality record

- **GREEN — 2026-11-14:** PR verification run [#43661450471](https://github.com/codeApprentice17/household-manager/actions/runs/43661450471) passed on implementation commit `4248de656ab28f2883ab40a0df7adf78d3fe7c34`: 17 test files / 96 unit-component tests; TypeScript; production dependency audit (`ACCEPTED-EXCEPTION`); Firebase browser-bundle verification; production build; and all 3 Playwright E2E journeys against isolated emulators, including the new 390px mobile viewport check. Optional standalone integration tests were skipped as designed.

- **Implementation — 2026-11-14:** Added the shared stylesheet and refreshed the Purchases screen presentation without changing purchase or authentication operations. The semantic banner and named content regions now implement the approved test contract. Post-implementation verification had not yet run when this commit was prepared; no GREEN claim is made here.

- **RED — 2026-11-14:** The presentation landmark test in PR #31, CI run [#43661094403](https://github.com/codeApprentice17/household-manager/actions/runs/43661094403), failed at the expected assertion: `screen.getByRole("banner")` found no application banner in the current Purchases screen. The test harness and fixture executed successfully; the failure identifies the intended missing semantic header rather than a setup or unrelated failure. Unit CI stopped at this expected RED, so later checks in that run were skipped.

- **RED — 2026-11-14:** CI-trigger policy tests failed in Actions run [#43657754196](https://github.com/codeApprentice17/household-manager/actions/runs/43657754196) because the workflow still allowed every branch push and the README still described the previous policy. The failure was in the intended policy assertions.
- **GREEN — 2026-11-14:** PR verification run [#43658040173](https://github.com/codeApprentice17/household-manager/actions/runs/43658040173) passed: 17 test files / 94 unit-component tests; TypeScript; production dependency audit (`ACCEPTED-EXCEPTION`); Firebase browser-bundle verification; production build; and both Playwright E2E journeys against isolated emulators. Optional standalone integration tests were skipped as designed.
- **2026-11-14 — CI trigger decision:** Routine push CI runs on `develop` only. PRs targeting `develop` or `main` retain unit/static/E2E verification. The production deployment workflow validates successful PR evidence for the exact promotion before building or deploying.
- **Process deviation and correction:** During the CI policy update, workflow implementation was committed before its corresponding test contracts, reversing the strict test-first sequence. The initial PR run exposed the stale assertions. The corrective sequence updated the tests first, confirmed the unit/static suite passed, and then verified the PR E2E suite successfully. No application behavior changed. Future workflow changes must update and run relevant test contracts before changing workflow implementation.


- **2026-11-15 — Increment 1 verification record correction:** The dedicated manually dispatched Firebase Emulator Suite workflow did run and passed all 21 integration tests in Actions run [#43666937892](https://github.com/codeApprentice17/household-manager/actions/runs/43666937892): 7 purchase-data-access tests, 9 Firestore Security Rules tests, and 5 authentication integration tests. The prior technical-design statement that this workflow was not run was stale and has been corrected. Increment 1 is included in `develop` at merge commit `12ca27ef4cdab167d56a330f32226cbf88bcae08`.
