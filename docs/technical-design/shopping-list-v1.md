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

## 7. Verification and delivery

- Follow the repository's existing strict unit-test-first workflow. Each behavior begins with a focused failing test (RED), then the minimum implementation (GREEN), then refactoring and regression verification.
- Reuse existing scripts, CI jobs, test setup, emulator configuration, and Playwright infrastructure. Do not add new dependencies or CI stages.
- Keep routine push CI limited to the repository's established unit/component and fast static/build/security checks. Preserve the existing PR verification gate, including maintained Playwright E2E coverage.
- Run targeted standalone emulator Security Rules tests when the planned-item rules/schema contract changes, using the existing authorized execution path.
- Report PASS, FAIL, BLOCKED, and NOT RUN accurately. A build or unit suite alone does not establish the Firestore authorization boundary.
- Do not merge or deploy without the applicable approval and release authorization.

## 8. Known deferrals

- Multiple shopping lists, shared household access, invitations, recurring items, product catalogs, categories, notes, quantities, search, and filtering.
- Any changes to purchase history schema or existing authentication behavior.
