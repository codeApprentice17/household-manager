# Household Sharing V1 — Technical Design

**Status:** Approved implementation design — 2026-11-15  
**Source requirements:** [Household Sharing V1 Business Requirements](../business-requirements/household-sharing-v1.md)  
**Constraints:** Existing React/TypeScript/Vite + Firebase Authentication + Cloud Firestore architecture; Firebase Spark plan; no Cloud Functions, paid services, or new dependencies.

## 1. Design overview

Introduce a household identity and explicit membership while preserving existing purchase and planned-item documents. The household owner's existing `users/{ownerUid}/purchases` and `users/{ownerUid}/plannedItems` paths remain the canonical storage namespace. This is a compatibility-first storage decision: no existing records are copied, moved, or deleted. Household membership, not the storage path's UID alone, becomes the authorization boundary.

The authenticated user's household association resolves the canonical `ownerUid`. All household members use that owner UID for existing purchase and planned-item data access. Security Rules independently verify that the requesting user is an active member of the household associated with that storage owner.

## 2. Firestore data model

### Household

`households/{householdId}`

| Field | Type | Meaning |
|---|---|---|
| `ownerUid` | string | UID whose existing user-scoped collections are the canonical storage namespace |
| `createdAt` | timestamp | Household creation time |

### Membership

`households/{householdId}/members/{userId}`

| Field | Type | Meaning |
|---|---|---|
| `role` | string | `owner` or `member` |
| `email` | string | Normalized verified account email at membership creation |
| `createdAt` | timestamp | Membership creation time |
| `invitationId` | string, optional | Invitation consumed to create a member membership; absent for owner |

Owner and member have equal purchase and planned-item CRUD permissions. Owner role is used only for invitation administration.

### User household association

`users/{userId}/household/current`

| Field | Type | Meaning |
|---|---|---|
| `householdId` | string | User's sole household |
| `ownerUid` | string | Canonical storage namespace UID |
| `createdAt` | timestamp | Association creation time |

This document provides direct household resolution without a collection-group query. It is readable only by its user. Its creation is authorized only as part of validated household initialization or invitation acceptance.

### Invitation

`households/{householdId}/invitations/{invitationId}`

| Field | Type | Meaning |
|---|---|---|
| `email` | string | Normalized intended invitee email |
| `status` | string | `pending`, `accepted`, or `revoked` |
| `createdBy` | string | Owner UID |
| `createdAt` | timestamp | Creation time |
| `expiresAt` | timestamp | Seven days after creation |
| `acceptedBy` | string, optional | UID added when accepted |
| `acceptedAt` | timestamp, optional | Acceptance time |

The Firestore-generated invitation ID is an opaque locator, not authorization. Invitation access and acceptance are restricted by Security Rules to the intended verified email.

## 3. Authorization invariants

1. All household operations require a non-null authenticated user.
2. A user may have at most one `users/{uid}/household/current` association.
3. A valid association must reference an existing household, match that household's `ownerUid`, and have a corresponding membership document for the authenticated UID.
4. Purchase and planned-item operations are permitted only when the requesting user has a valid household association whose `ownerUid` matches the storage UID in the path, and the corresponding membership document exists.
5. Owner-only operations (invitation creation/revocation) additionally require membership role `owner`.
6. Invitation reads are restricted to the intended verified email address; invitation writes are owner-only except the narrowly constrained acceptance transition.
7. A member membership and user association must be paired atomically with consumption of a valid invitation. Security Rules use `getAfter()` to validate the post-commit state.
8. A member cannot create an owner membership, change household ownership, change another member, or create an association without corresponding membership.
9. A user with an existing household association cannot accept another household invitation.
10. Client-side route guards and hidden controls are usability features only; Firestore Security Rules are the security boundary.

## 4. Invitation security and lifecycle

- Normalize invitee email with trim + lowercase before storage.
- Acceptance requires `request.auth.token.email_verified == true` and a case-insensitive match between the authenticated email claim and the stored invitation email. Rules and client code both enforce the same comparison.
- After authentication, refresh Firebase Auth user state with `reload()` and force-refresh the ID token before attempting acceptance.
- Pending invitations expire seven days after creation. Expiration is checked against Firestore request time in Security Rules and application behavior.
- Revocation is an owner-only transition from pending to revoked. Accepted/revoked invitations are immutable.
- Acceptance uses a Firestore transaction/batch that creates the member document, creates the user's household association, and changes invitation status to accepted with `acceptedBy` and `acceptedAt`. Security Rules use `getAfter()` so all three state changes must succeed together.
- Repeated or concurrent acceptance fails once the invitation is no longer pending or the user association already exists.
- Invitation IDs are not treated as bearer secrets. A forwarded link cannot authorize a mismatched or unverified account.
- No email sending service or Cloud Function is introduced; the owner manually shares the URL.

## 5. Existing-data compatibility and household initialization

- Existing accounts currently store data at `users/{uid}/purchases` and `users/{uid}/plannedItems`.
- On authenticated startup, resolve `users/{uid}/household/current`.
- If it exists, validate/load the household membership and use its `ownerUid` as the data-access namespace.
- If it does not exist and an invitation URL is present, preserve invitation context through authentication and execute invitation acceptance. Do not create a separate household first.
- If it does not exist and there is no invitation context, create a household, owner membership, and user association atomically. Set `ownerUid` to the authenticated UID.
- No purchase or planned-item documents are moved, copied, or deleted. Existing data remains at its current path and becomes accessible to household members through the new membership rules.
- If household initialization fails, do not show the Purchases screen or silently fall back to old owner-only access. Show a recoverable error and retry action.
- Clear household and purchase state on sign-out or account change. Never reuse a previous account's household context or cached records.

## 6. Application responsibilities and data flow

- **Authentication state:** Owns Firebase Authentication state and exposes the authenticated user.
- **Household access service:** Resolves the user's household, creates the initial household when appropriate, and returns `householdId`, `ownerUid`, and role.
- **Invitation service:** Creates, lists, revokes, validates, and accepts invitations. It does not grant access outside Security Rules.
- **Purchase and planned-item data access:** Receives the resolved canonical storage owner UID rather than assuming the current authenticated UID.
- **Purchases screen:** Loads purchases and planned items for the resolved household storage namespace. All household members see and mutate the same records.
- **Household UI:** Displays household membership and invitation state, and provides owner-only invitation controls.

### Initialize and load

1. Firebase resolves the current user.
2. App checks for an invitation URL.
3. Household access service resolves existing membership or creates/accepts a household as specified above.
4. App stores household context in authenticated application state.
5. Purchases page loads purchase and planned-item records using `ownerUid`.
6. Firestore Rules independently validate membership on every request.

### Create and accept invitation

1. Owner submits invitee email.
2. Invitation service normalizes it and creates a pending seven-day invitation.
3. UI constructs a URL using the current application origin and invitation identifiers, and offers a copy action.
4. Invitee opens the link and signs in/registers.
5. After authentication, service refreshes the user and ID token, validates invitation state and email, then submits atomic acceptance.
6. App resolves the new household context and loads shared records.

## 7. Implementation increments

### Increment 1 — Household identity and backward-compatible access

- Add failing tests for household initialization, existing household resolution, one-household-per-user behavior, and failure states.
- Add household, membership, association, and purchase/planned-item Security Rules.
- Add household initialization/access service.
- Add household context to authenticated application state and access gate.
- Update purchase and planned-item data-access functions to accept canonical storage owner UID.
- Update existing Security Rules to permit CRUD only to household members while retaining strict document-schema validation.
- Preserve existing records and workflows.
- Verify a new household owner can access their existing data and a second account without membership cannot access it.

### Increment 2 — Email-restricted invitations

- Add tests for invitation creation, email normalization, expiry, revocation, verified-email matching, mismatched/unverified rejection, and duplicate/concurrent acceptance.
- Add owner-only invitation UI with email entry and copyable URL.
- Add invitation landing flow that preserves invitation context through sign-in/registration.
- Refresh Firebase user and ID token before checking email verification.
- Implement atomic member + association + invitation state transition and matching Firestore Rules invariants.
- Verify forwarded links do not authorize a mismatched account.

### Increment 3 — Shared household experience and regression

- Update the Purchases screen to load through household context.
- Add household member/invitation display and owner-only invitation management.
- Add Playwright coverage for two independent accounts observing and mutating the same purchase and planned-item records.
- Verify cross-household isolation, account switching/sign-out cleanup, and existing purchase/shopping-list/search flows.

## 8. Test impact inventory

| Observable contract | Test/verification asset | Action |
|---|---|---|
| Household creation, association resolution, and failure state | New household access service unit tests; access-gate tests | Add |
| Household membership and owner-only administration | Existing Firestore Rules integration suite | Extend |
| Purchases and planned items shared by members | Purchase/planned-item data-access tests and Rules tests | Update |
| Non-member and unauthenticated isolation | Firestore Rules integration suite | Extend |
| Verified-email invitation authorization | New invitation service tests and Rules tests | Add |
| Atomic one-time acceptance and concurrent acceptance | Invitation service and Rules tests | Add |
| Existing registration/sign-in/session behavior | Authentication service and E2E suites | Retain/update |
| Existing CRUD, shopping list, and history search | PurchasePage and Playwright suites | Update |
| Production deploy workflow and Firestore Rules deployment | Existing deployment workflow | Retain; verify rules deploy with hosting |
| Browser bundle and dependency audit | Existing routine CI checks | Retain |

## 9. Verification boundaries

- Routine checks remain unit/component tests, typecheck, scoped production dependency audit, Firebase browser-bundle inspection, and production build.
- PR E2E tests run against isolated Firebase Auth and Firestore emulators.
- Firestore Security Rules integration tests are mandatory because the authorization boundary changes. Run the manually dispatched Firebase Emulator Suite workflow. No live production data is used.
- No Cloud Functions, email extension, paid service, or billing change is required.
- This design does not authorize production deployment. Explicit Human PM approval remains required before production release.
