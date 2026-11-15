# Shopping List V1 — Business Requirements

**Status:** Human PM approved — 2026-11-14  
**Scope:** Household Manager V1, authenticated single-user purchase workflow  
**Authority:** These requirements formalize the business flow explicitly approved by the Human PM. The technical design is recorded separately in [Shopping List V1 Technical Design](../technical-design/shopping-list-v1.md).

## 1. Business outcome

Enable an authenticated user to prepare a shopping list from items they have purchased previously, then record a planned item as a new purchase when they buy it.

The shopping list is a lightweight extension of purchase history, not a reusable product catalog, recurring planner, or shared-household feature.

## 2. Business requirements

**BR-001 — Add a historical purchase to the shopping list**  
The authenticated user shall be able to add an item to the active shopping list by selecting an existing purchase from their purchase history.

**BR-002 — Prefill a planned item from purchase history**  
When a historical purchase is added, the system shall populate the planned item with the purchase's item name, price, and store.

**BR-003 — Preserve purchase history**  
When a historical purchase is added to the shopping list, the system shall retain the original purchase record unchanged.

**BR-004 — Display active planned items**  
The authenticated user shall be able to view active planned items separately from purchase history on the existing Purchases screen.

**BR-005 — Retain planned items**  
The system shall retain active planned items across application reloads for the authenticated user.

**BR-006 — Complete a planned item as a purchase**  
The authenticated user shall be able to mark an active planned item as purchased, opening the existing purchase-entry workflow with the planned item's item name, price, and store prefilled.

**BR-007 — Default purchase date**  
When the purchase-entry workflow is opened to complete a planned item, the purchase date shall default to the current date.

**BR-008 — Permit purchase corrections**  
The authenticated user shall be able to edit the prefilled item name, price, store, and purchase date before recording the purchase.

**BR-009 — Preserve planned item on cancellation**  
If the user cancels completion of a planned item before saving, the system shall retain the planned item in the active shopping list without creating a purchase.

**BR-010 — Complete the purchase transition**  
When the user successfully records a purchase from a planned item, the system shall create the new purchase record and remove the corresponding planned item as one indivisible operation.

**BR-011 — Preserve state on completion failure**  
If the purchase-completion operation fails, the system shall retain the planned item and preserve the user's entered purchase values so the user can retry.

**BR-012 — Restrict planned-item access**  
The system shall restrict planned-item read and write access to the authenticated user who owns the planned items.

**BR-013 — Preserve existing purchase workflows**  
The system shall preserve existing manual purchase entry, purchase-history display, purchase editing, and purchase deletion behavior.

**BR-014 — Search purchase history by item name**  
The authenticated user shall be able to search their purchase history using a partial item-name match, without regard to letter case, and select a matching historical purchase to add to the shopping list.

## 3. Business flow

### Add a planned item

1. User views purchase history.
2. User selects the action to add a historical purchase to the shopping list.
3. System copies the historical purchase's item name, price, and store into a new planned item.
4. System saves and displays the planned item separately from purchase history.

### Complete a planned item

1. User selects Mark as purchased for an active planned item.
2. System opens the existing purchase-entry workflow with item name, price, and store prefilled and purchase date set to today.
3. User may edit the values.
4. If the user cancels, the planned item remains unchanged.
5. If the user saves, the system creates the purchase and removes the planned item atomically.
6. After successful persistence, the new purchase appears in purchase history and the planned item is no longer active.

## 4. Acceptance criteria

| ID | Requirement | Observable acceptance |
|---|---|---|
| AC-001 | BR-001, BR-002 | Adding a history item creates a planned item containing the selected purchase's name, price, and store. |
| AC-002 | BR-003 | The original purchase remains unchanged and visible in history. |
| AC-003 | BR-004 | Planned items appear in a distinct Shopping List section on the Purchases screen. |
| AC-004 | BR-005 | A planned item remains visible after application reload and sign-in by its owner. |
| AC-005 | BR-006, BR-007 | Mark as purchased opens the purchase form with all three values populated and date set to today. |
| AC-006 | BR-008 | User edits to any prefilled value are reflected in the saved purchase. |
| AC-007 | BR-009 | Canceling completion creates no purchase and leaves the planned item present. |
| AC-008 | BR-010 | Successful completion creates exactly one purchase and removes exactly the selected planned item. |
| AC-009 | BR-011 | A failed completion leaves the planned item and entered values available; no partial transition is visible. |
| AC-010 | BR-012 | Unauthenticated and other-user access to planned items is denied by Firestore Security Rules. |
| AC-011 | BR-013 | Existing manual purchase entry and purchase history/edit/delete tests continue to pass. |
| AC-012 | BR-014 | Searching for part of an item name returns matching purchases regardless of case; a blank search shows all purchases; a non-matching search displays a clear no-results message; each result retains its Add to shopping list action. |

## 5. Scope boundaries

Included:
- One active shopping list per authenticated user.
- Planned items created from historical purchases.
- Historical name, price, and store copied into each planned item.
- Completion through the existing purchase-entry workflow.

Excluded:
- Shared lists or household invitations.
- Multiple named lists.
- Recurring or scheduled items.
- Reusable product catalogs or store catalogs.
- Categories, notes, quantities, filters beyond item-name search, and search across store, date, or price.
- Direct creation of arbitrary planned items not based on purchase history.
- Automatic price/store updates when historical purchases change.

## 6. Traceability

- BR-001 through BR-005 are assigned to Increment 1 and remain pending implementation and verification.
- BR-006 through BR-013 are assigned to Increment 2 and remain pending implementation and verification; BR-012 authorization is introduced and verified with the planned-item persistence contract in Increment 1. BR-014 adds client-side item-name search to the existing purchase history; it introduces no persistence or authorization change.
- Technical design and test decomposition: [Shopping List V1 Technical Design](../technical-design/shopping-list-v1.md).
