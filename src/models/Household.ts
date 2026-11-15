export type HouseholdRole = "owner" | "member";

export interface HouseholdContext {
  householdId: string;
  ownerUid: string;
  role: HouseholdRole;
}
