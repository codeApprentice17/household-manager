export type HouseholdRole = "owner" | "member";

export interface HouseholdContext {
  householdId: string;
  ownerUid: string;
  role: HouseholdRole;
}

export interface HouseholdMember {
  userId: string;
  email: string;
  role: HouseholdRole;
}

export type HouseholdInvitationStatus = "pending" | "accepted" | "revoked";

export interface HouseholdInvitation {
  id: string;
  email: string;
  status: HouseholdInvitationStatus;
  createdAt: unknown;
  expiresAt: unknown;
  acceptedBy?: string;
}
