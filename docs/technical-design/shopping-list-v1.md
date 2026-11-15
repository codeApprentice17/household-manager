# Shopping List V1 — Technical Design

**Status:** Human PM approved — 2026-11-14  
**Source requirements:** [Shopping List V1 Business Requirements](../business-requirements/shopping-list-v1.md)  
**Architecture constraint:** Extend the existing Purchases screen and Firebase/Firestore architecture. Do not add dependencies or a generalized shopping-list abstraction.

## 1. Design overview

Add a persistent planned-item capability to the existing Purchases screen. The screen order is:

1. Existing purchase-entry form.
2. Shopping List section.
3. Existing purchase history.

Historical purchase cards gain an Add to shopping list action. Planned-item cards gain a Mark as purchased action.

### Purchase-history search

- Add a labeled search field within the existing Purchase history region, above the history cards.
- Search the already-loaded purchase collection in the Purchases page; do not add Firestore query behavior, indexes, schema changes, dependencies, or a separate search service.
- Match a trimmed query as a case-insensitive substring of `itemName` only. Store, price, and date are not searchable in this increment.
- An empty or whitespace-only query displays the complete purchase history.
- A non-empty query filters the displayed cards immediately as the user types. If no records match, show a clear no-results message.
- Preserve all existing actions on each matching purchase, including Add to shopping list. Adding a result continues to snapshot that selected purchase's name, price, and store through the existing operation.
- Search affects presentation only. It must not mutate purchase history, planned items, or the underlying Firestore collection.

Reuse the existing purchase model, validation, form, data-access conventions, authentication state, and Firestore ownership structure.

## 2. Persistence model

Collection path:

`users/{userId}/plannedItems/{plannedItemId}`

Document fields:

| Field | Type | Constraint / purpose |
|---|---|---|
| `itemName` | string | Required, non-empty snapshot from historical purchase |
| `previousPriceCents` | integer | Positive price snapshot |
| `previousStore` | string | Required, non-empty store snapshot |
| `createdAt` | Firestore timestamp | Server creation time used for stable display ordering |

The planned item stores snapshots, not a live reference to the purchase. Editing or deleting the source purchase must not alter the planned item.

Do not change the existing purchase document schema.

## 3. Component and responsibility boundaries

- **Purchase screen:** Owns the search query state and derives visible history from the already-loaded purchase collection. Search does not alter the collection state or data-access contract.
- **Planned item model:** Defines the planned-item record shape.
- **Planned-item data access:** Reads, creates, and deletes planned items only within the authenticated user's collection.
- **Shopping List UI:** Displays active planned items and exposes completion actions.
- **Purchase history UI:** Exposes Add to shopping list for each historical purchase.
- **Purchase form:** Supports completion mode using the existing fields and validation; accepts initial values for item name, price, and store, while the purchase date defaults to today. All fields remain editable.
- **Purchase data access:** Adds a completion operation that writes a new purchase and deletes its planned item in one Firestore batch.
- **Firestore Security Rules:** Enforce owner-only planned-item access and validate the planned-item schema.

Use the existing file and screen organization. Do not create one-file-per-concept scaffolding if the existing project structure provides a smaller clear home.

## 4. Data flows

### 4.1 Add a planned item

1. User activates Add to shopping list on a historical purchase.
2. UI passes the selected purchase's item name, price cents, and store to planned-item data access.
3. Data access creates a planned-item document under the current authenticated user's path.
4. On confirmed success, the new planned item appears in the Shopping List section.
5. The original purchase remains unchanged.

### 4.2 Load planned items

1. Authenticated Purchases screen requests planned items for the current user.
2. Data access reads only that user's plannedItems collection.
3. UI displays the returned active items in stable creation order.
4. Loading, empty, and failure states follow existing screen conventions.

### 4.3 Complete a planned item

1. User activates Mark as purchased.
2. UI opens the existing purchase form in completion mode with planned item name, previous price, and previous store prefilled.
3. Purchase date defaults to today; user may edit every field.
4. Cancel closes completion mode without changing the planned item.
5. On save, purchase data access creates a new purchase document reference before commit.
6. One Firestore `writeBatch` sets the new purchase document and deletes the selected planned-item document.
7. Commit is the single persistence boundary. Only after commit succeeds does the UI remove the planned item and add the new purchase to history.
8. If commit fails, retain the planned item and all user-entered values; do not show a partial transition.

Implementation note: Firestore `addDoc` cannot be used as an operation inside a batch. Generate a purchase document reference with `doc(collection(...))`, then call `batch.set(purchaseRef, purchaseData)` and `batch.delete(plannedItemRef)`, followed by `batch.commit()`.

## 5. Security and data integrity

- All planned-item reads and writes use `users/{authenticatedUserId}/plannedItems`.
- Security Rules must deny unauthenticated access and cross-user access.
- Validate required string fields and positive integer price in Security Rules; reject malformed documents.
- Test allowed owner operations, unauthenticated denial, and cross-user denial using the Firebase Emulator Suite.
- Do not rely on UI visibility or client-side user filtering as authorization.
- Atomic batch completion prevents a purchase being created without the planned item being removed, or vice versa.

## 6. Implementation increments

### Increment 1 — Create and display persistent planned items

Scope:
- Add planned-item model and data-access behavior.
- Add owner-scoped Firestore Security Rules and focused rule tests.
- Add Add to shopping list action to historical purchase cards.
- Add Shopping List section and display active planned items.
- Load planned items for the authenticated user and retain them across reloads.

Acceptance:
- Historical purchase can be added.
- Name, price, and store are copied accurately.
- Original purchase history is unchanged.
- Planned item persists after reload.
- Multiple planned items can coexist independently.
- Unauthorized and cross-user access is denied.
- Existing purchase workflows remain unchanged.

TDD decomposition:
1. Write model/data-contract tests for valid planned-item shape and invalid required fields.
2. Write planned-item data-access tests for owner-scoped create/read and persistence behavior.
3. Write Firestore Security Rules tests for owner access, unauthenticated denial, cross-user denial, and malformed records.
4. Write component tests for rendering, empty/loading/error states, and adding a historical purchase.
5. Implement the minimum production code to pass each test group, then refactor.
6. Run the complete relevant unit/component suite, typecheck, scoped dependency audit, browser-bundle check, and production build. Include the existing Playwright PR journey updated to cover adding a planned item and reloading it.

### Increment 2 — Complete planned items as purchases

Scope:
- Add Mark as purchased action.
- Open the existing purchase form with name, price, and store prefilled.
- Default purchase date to today.
- Keep all values editable.
- Cancel without changing the planned item.
- Atomically create the purchase and delete the planned item.

Acceptance:
- Prefilled values match the selected planned item.
- Purchase date defaults to the current date.
- Edited values are saved accurately.
- Cancel leaves the planned item and purchase history unchanged.
- Successful completion creates one purchase and removes one planned item.
- Failed completion leaves the planned item and entered values intact.
- Existing manual purchase entry remains unchanged.

TDD decomposition:
1. Add tests for completion-mode form initialization and today's date default.
2. Add tests for editability and cancellation preserving planned-item state.
3. Add data-access tests proving the purchase write and planned-item delete share one atomic batch.
4. Add failure tests proving no partial UI transition and retained form values.
5. Add or extend the Playwright critical journey for completion, cancellation, and successful purchase transition.
6. Run the full relevant unit/component suite, typecheck, scoped dependency audit, browser-bundle check, production build, and PR E2E verification.

## 6.1 Increment 1 — approved file/function decomposition

This is the next implementation-level decomposition. It maps the approved Increment 1 behaviors to the existing screen-first repository structure; it does not introduce a new architectural layer.

| Existing responsibility / proposed file | Function or behavior | Verification first |
|---|---|---|
| `src/models/PlannedItem.ts` | Define `PlannedItem` with `id`, `itemName`, `previousPriceCents`, `previousStore`, and Firestore `createdAt` timestamp; define the create-input shape if it improves clarity | Type-level use in data-access and component tests; no standalone runtime test for a type-only interface |
| `src/services/plannedItemDataAccess.ts` | `listPlannedItems(userId, database?)`: query only the user's plannedItems collection, ordered by `createdAt` descending; `createPlannedItem(userId, input, database?)`: create one snapshot document with `serverTimestamp()` | New `plannedItemDataAccess.test.ts` tests for exact owner path, ordering, mapped values, empty results, and propagated read/write failures |
| `firestore.rules` | Add nested plannedItems rule match; owner-only read/create/delete, deny update, validate exact field set, non-empty strings, positive integer price, and timestamp | Extend `tests/integration/firestore-security/firestoreRules.test.ts` first for owner operations, unauthenticated denial, cross-user denial, invalid fields/types, and denied update |
| `src/screens/purchases/shopping-list/ShoppingList.tsx` | Present the Shopping List region, loading/empty/error states, and planned-item cards; keep the component presentational and pass behavior through props | New component tests for accessible region, empty/loading/error states, and rendering each planned item |
| `src/screens/purchases/PurchasePage.tsx` | Maintain planned-item loading state independently from purchase history; load for current authenticated user; add an Add to shopping list action to each purchase card; call create data access with a snapshot of the selected purchase; refresh planned items after confirmed creation; ignore stale responses after user change | Extend `PurchasePage.test.tsx` for loading, adding from history, exact copied values, unchanged purchase history, failure feedback, and multiple planned items |
| `src/styles.css` | Add only the minimum styles needed for the new section/cards using existing visual tokens and responsive conventions | Existing mobile E2E viewport check plus the feature E2E journey |
| `tests/e2e/authentication-and-purchase.spec.ts` | Extend a critical journey to add a historical purchase to the shopping list and verify the planned item survives reload/sign-in; verify another account cannot see it | Playwright PR verification against isolated Firebase Auth and Firestore emulators |

### Function contracts

- `listPlannedItems(userId, database = firestore): Promise<PlannedItem[]>`
- `createPlannedItem(userId, input, database = firestore): Promise<void>`
- The create input contains only `itemName`, `previousPriceCents`, and `previousStore`; the service adds `createdAt: serverTimestamp()`.
- `ShoppingList` receives its data/status and retry callback as props. It does not read Firebase or authentication state itself.
- The Purchases page owns orchestration and authenticated-user scoping, consistent with the existing purchase-history loading pattern.
- Purchase-history records remain immutable when copied. The add action does not change or delete the source purchase.

### Implementation order under strict TDD

1. Add failing data-access unit tests for list and create operations.
2. Add failing Firestore Security Rules tests for the plannedItems contract and owner boundary.
3. Implement the minimum model, data-access functions, and rules to make those tests pass; run targeted emulator rule verification through the repository's existing manual integration workflow.
4. Add failing ShoppingList component tests, then implement the presentational section.
5. Add failing PurchasePage tests for loading and add-from-history orchestration, then implement the page integration.
6. Add the Playwright critical journey and run the full PR verification gate.
7. Run typecheck, unit/component suite, scoped production dependency audit, browser-bundle verification, and production build; inspect all diffs and confirm existing purchase workflows remain unchanged.

### Approved display and duplication behavior

Display planned items newest-added first (`createdAt desc`), consistent with the existing purchase-history newest-first presentation. No deduplication or automatic removal is introduced in Increment 1. The completion transition and all form-prefill behavior remain Increment 2 work.

## 6.2 Increment 2 — approved file/function decomposition

This decomposition implements the approved completion flow within the existing screen-first structure. It adds no new architectural layer, dependency, data model, or Security Rules contract.

| Existing responsibility / file | Function or behavior | Verification first |
|---|---|---|
| `src/screens/purchases/shopping-list/ShoppingList.tsx` | Accept `onMarkAsPurchased(item)` and render the action on each planned-item card. Accept a completion-disabled state so another planned item cannot be selected during an active save. | Component test verifies the action passes the exact selected planned item and becomes disabled during a completion save. |
| `src/screens/purchases/entry-form/PurchaseEntryForm.tsx` | Accept optional initial item name, price, and store values; accept completion mode; keep the existing local-today date default; retain existing validation, editable fields, save-pending guard, and failure-value retention; expose completion cancellation. | Form tests verify prefill, today's local date, editability, cancellation, and duplicate-submit protection. |
| `src/services/purchaseDataAccess.ts` | `completePlannedItemPurchase(userId, plannedItemId, purchase, database?)`: create a purchase document reference, write the purchase and delete the planned item in one `writeBatch`, commit, then return the saved purchase. | Data-access tests verify the owner-scoped paths, one batch containing both writes, successful result, and propagated commit failure. |
| `src/screens/purchases/PurchasePage.tsx` | Own the selected completion item and in-progress state. Route completion saves through the atomic data-access operation. Update purchase history and remove the planned item only after commit succeeds. Keep the form mounted with entered values after failure. Disable competing purchase/list actions while completion persistence is pending. | Screen tests verify prefill, cancellation, edited-value persistence, failure retention, post-success state transition, action locking during save, and preservation of purchase-edit behavior. |
| `tests/e2e/authentication-and-purchase.spec.ts` | Extend the real-browser journey to cover planned-item completion, cancellation, edited values, successful transition, and persistence after reload. | Playwright PR verification against isolated Firebase Auth and Firestore emulators. |

### Function and component contracts

- `completePlannedItemPurchase(userId, plannedItemId, purchase, database = firestore): Promise<Purchase>`
- The purchase argument is a `ValidPurchase` produced by the existing form validation.
- The purchase document ID is generated before the batch is committed. The batch sets that purchase document and deletes only the selected planned-item document.
- The function returns a purchase only after `batch.commit()` resolves. A rejected commit propagates to the caller.
- `PurchaseEntryForm` receives initial values for `itemName`, `price`, and `store`; its existing local-calendar date helper supplies today's date. All four fields remain editable.
- Completion mode uses the same validation and save-pending guard as manual entry. The form keeps all input values when its save callback rejects.
- `PurchasePage` is the sole owner of completion orchestration and updates both displayed collections only after the atomic operation succeeds.
- Switching from completion to an existing purchase edit explicitly exits completion mode without deleting the planned item.

### Implementation order under strict TDD

1. Add failing tests for form initialization, date default, editing, cancellation, and duplicate submission.
2. Add failing component and screen tests for selecting a planned item, cancellation, successful state transition, failure retention, and competing-action locking.
3. Add failing data-access tests for the atomic batch and commit failure.
4. Implement the minimum form and shopping-list presentation changes.
5. Implement the atomic data-access operation.
6. Implement Purchases-page orchestration and state updates.
7. Extend the Playwright critical journey, then run the full PR verification gate.
8. Confirm existing manual purchase creation, editing, deletion, and history behavior remain unchanged.

### Purchase-history search implementation and verification

1. Add failing PurchasePage component tests for case-insensitive partial item-name matching, trimming surrounding whitespace, preservation of the Add to shopping list action on matching cards, and a no-results message.
2. Implement local search state and derive the visible purchase cards from the already-loaded history. Keep the complete purchase collection unchanged.
3. Add a labeled, keyboard-accessible search input with responsive styling and a clear no-results state.
4. Verify that clearing the query restores all history cards and that adding a matching historical purchase still creates the expected planned-item snapshot.
5. Run the complete PR verification gate; no Firestore emulator or Security Rules changes are required because search is client-side presentation logic.

No Firestore schema or Security Rules changes are expected for Increment 2. If implementation reveals that either must change, stop and reassess the approved design before proceeding.

## 7. Verification and delivery

- Follow the repository's existing strict unit-test-first workflow. Each behavior begins with a focused failing test (RED), then the minimum implementation (GREEN), then refactoring and regression verification.
- Reuse existing scripts, CI jobs, test setup, emulator configuration, and Playwright infrastructure. Do not add new dependencies or CI stages.
- Keep routine push CI limited to the repository's established unit/component and fast static/build/security checks. Preserve the existing PR verification gate, including maintained Playwright E2E coverage.
- Run targeted standalone emulator Security Rules tests when the planned-item rules/schema contract changes, using the existing authorized execution path.
- Report PASS, FAIL, BLOCKED, and NOT RUN accurately. A build or unit suite alone does not establish the Firestore authorization boundary.
- Do not merge or deploy without the applicable approval and release authorization.

### Increment 1 implementation and verification record — corrected 2026-11-15

- Increment 1 was merged into `develop` in merge commit `12ca27ef4cdab167d56a330f32226cbf88bcae08` through PR #33.
- PR verification run [#43665703653](https://github.com/codeApprentice17/household-manager/actions/runs/43665703653) passed the unit/component, TypeScript, production dependency audit (`ACCEPTED-EXCEPTION`), Firebase browser-bundle, production build, and Playwright PR E2E checks.
- The Playwright journey verifies adding a historical purchase, persistence after reload, and isolation from a second authenticated account.
- The optional manually dispatched emulator integration workflow **was run** in Actions run [#43666937892](https://github.com/codeApprentice17/household-manager/actions/runs/43666937892). All 21 tests passed: 7 purchase-data-access tests, 9 Firestore Security Rules tests, and 5 authentication integration tests.
- The earlier statement that this manual workflow had not been run was stale and is superseded by this correction.
- Increment 2 is a separate implementation increment.

## 8. Known deferrals

- Multiple shopping lists, shared household access, invitations, recurring items, product catalogs, categories, notes, quantities, search, and filtering.
- Any changes to purchase history schema or existing authentication behavior.
