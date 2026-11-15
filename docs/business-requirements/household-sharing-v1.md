# Household Sharing V1 — Business Requirements

**Status:** Approved by Human PM — 2026-11-15  
**Authorization decision:** Email-restricted invitation acceptance (Option A).  
**Scope:** Household Manager V1.

## 1. Business outcome

Allow individually authenticated accounts to manage the same private household purchase history and shopping list. Household members share records rather than copying or synchronizing separate personal lists.

## 2. Approved business decisions

- Each person has an individual Firebase Authentication account.
- A user belongs to at most one household in V1.
- A household may contain multiple users. Owner and member have equal CRUD access to purchases and planned items.
- A user without a household may create one or join one through an invitation.
- The household owner creates invitations for a specified email address and manually shares the generated invitation link. Automatic email delivery is not required.
- Invitations are restricted to the specified email address. The accepting account must be authenticated, have a verified email, and match the invitation's intended email address.
- An invitation is single-use and expires after seven days.
- Successful acceptance adds the user as a member and consumes the invitation atomically.
- Multiple-household membership, differentiated member permissions, household transfer, and owner succession are deferred.

## 3. Business requirements

**BR-001 — Create a household**  
A user without an existing household shall be able to create a private household associated with their account.

**BR-002 — Share household purchase history**  
An authenticated household member shall be able to read, create, update, and delete the household's purchase records.

**BR-003 — Share the shopping list**  
An authenticated household member shall be able to read, create, and complete planned items in the household's shopping list.

**BR-004 — Create an email-restricted invitation**  
The household owner shall be able to create a one-time invitation for a specified email address.

**BR-005 — Share an invitation link**  
The household owner shall be able to view and copy a link for manually sharing the invitation. The system is not required to send an email.

**BR-006 — Authenticate before accepting**  
A person following an invitation link shall be required to sign in or register before accepting it.

**BR-007 — Verify invitee email**  
The system shall accept an invitation only when the authenticated account's email is verified and matches the invitation's specified email address, ignoring case and surrounding whitespace.

**BR-008 — Consume invitation once**  
The system shall allow an invitation to be accepted no more than once. Acceptance shall atomically create household membership and the user's household association while consuming the invitation.

**BR-009 — Reject invalid invitations**  
The system shall reject expired, revoked, consumed, nonexistent, or email-mismatched invitations without granting household access.

**BR-010 — Restrict household data access**  
The system shall deny household data access to unauthenticated users and authenticated users who are not household members.

**BR-011 — Preserve existing household data**  
The system shall preserve existing purchase and planned-item records when an existing single-user account is initialized as a household owner.

**BR-012 — Preserve existing workflows**  
Household sharing shall preserve purchase CRUD, shopping-list creation/completion, history search, and authentication behavior except where access is intentionally expanded to household members.

## 4. Core behavioral flows

### Initialize a household

1. User authenticates.
2. System checks whether the user already has a household association.
3. If one exists, system validates membership and loads that household.
4. If none exists and the user is not arriving through an invitation, system creates a household and owner membership.
5. Existing purchase and planned-item records remain available under the household owner's existing storage namespace.

### Invite a household member

1. Owner enters the invitee's email address.
2. System normalizes the address and creates a pending invitation with a seven-day expiration.
3. System displays a shareable invitation URL.
4. Owner manually shares the URL with the intended invitee.

### Accept an invitation

1. Invitee opens the invitation URL.
2. If unauthenticated, system asks the invitee to sign in or register and preserves the invitation context.
3. System refreshes the Firebase Authentication user and ID token so the latest email-verification state is used.
4. System compares the verified account email with the invitation's intended email address.
5. System rejects the invitation if invalid, expired, consumed, revoked, mismatched, or the user already belongs to a household.
6. System atomically creates membership and the user's household association while consuming the invitation.
7. System loads the shared household purchase history and shopping list.

### Access shared records

1. Authenticated user resolves their household and its canonical storage namespace.
2. Application reads and writes the household's purchase and planned-item collections.
3. Firestore Security Rules independently verify active household membership for every operation.
4. A non-member or unauthenticated account is denied, regardless of UI state.

## 5. Acceptance criteria

| ID | Requirement | Observable acceptance |
|---|---|---|
| AC-001 | BR-001 | An account without a household receives a private household and owner membership. |
| AC-002 | BR-002 | A second member sees the same purchase records and can create, edit, and delete them. |
| AC-003 | BR-003 | A second member sees the same planned items and can add and complete them. |
| AC-004 | BR-004, BR-005 | Owner can create an invitation for an email and copy a usable link. |
| AC-005 | BR-006, BR-007 | Matching verified email can accept; unverified or mismatched email cannot. |
| AC-006 | BR-008 | Repeated/concurrent acceptance cannot create duplicate membership or reuse the invitation. |
| AC-007 | BR-009 | Invalid, expired, revoked, or consumed invitations grant no access. |
| AC-008 | BR-010 | Unauthenticated and non-member reads/writes are denied by Firestore Security Rules. |
| AC-009 | BR-011 | Existing purchases and planned items remain available after household initialization. |
| AC-010 | BR-012 | Existing purchase, shopping-list, search, and sign-in journeys continue to pass. |

## 6. Scope boundaries

Included:
- One household per user.
- Owner and member concepts with equal CRUD access to household purchase and planned-item data.
- Email-restricted, manually shared, single-use invitations.
- Seven-day invitation expiration.
- Required verified email for invitation acceptance.
- Preservation of existing records.

Excluded:
- Multiple households per user.
- Different CRUD permissions between owner and member.
- Automatic email delivery.
- Household transfer, succession, or deletion workflows.
- Paid Firebase services or billing changes.
- General-purpose roles, teams, or sharing with arbitrary external users.

## 7. Traceability

Technical architecture, security invariants, compatibility behavior, test decomposition, and implementation increments are specified in [Household Sharing V1 Technical Design](../technical-design/household-sharing-v1.md).
