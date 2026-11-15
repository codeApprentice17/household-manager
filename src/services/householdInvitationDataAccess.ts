import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  doc,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type {
  HouseholdContext,
  HouseholdInvitation,
  HouseholdMember,
} from "../models/Household";

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export async function createHouseholdInvitation(
  household: HouseholdContext,
  email: string,
  database: Firestore = firestore,
): Promise<HouseholdInvitation> {
  if (household.role !== "owner") {
    throw new Error("Only the household owner can invite members.");
  }

  const normalizedEmail = email.trim().toLocaleLowerCase();
  if (!normalizedEmail) {
    throw new Error("Enter an email address.");
  }

  const invitationCollection = collection(
    database,
    "households",
    household.householdId,
    "invitations",
  );
  const expiresAt = Timestamp.fromDate(
    new Date(Date.now() + INVITATION_LIFETIME_MS),
  );
  const savedInvitation = await addDoc(invitationCollection, {
    email: normalizedEmail,
    status: "pending",
    createdBy: household.ownerUid,
    createdAt: serverTimestamp(),
    expiresAt,
  });

  return {
    id: savedInvitation.id,
    email: normalizedEmail,
    status: "pending",
    createdAt: null,
    expiresAt,
  };
}

export async function listHouseholdInvitations(
  household: HouseholdContext,
  database: Firestore = firestore,
): Promise<HouseholdInvitation[]> {
  if (household.role !== "owner") return [];

  const invitations = collection(
    database,
    "households",
    household.householdId,
    "invitations",
  );
  const snapshot = await getDocs(
    query(invitations, orderBy("createdAt", "desc")),
  );

  return snapshot.docs.map((entry) => ({
    id: entry.id,
    email: entry.data().email,
    status: entry.data().status,
    createdAt: entry.data().createdAt,
    expiresAt: entry.data().expiresAt,
    acceptedBy: entry.data().acceptedBy,
  }));
}

export async function revokeHouseholdInvitation(
  household: HouseholdContext,
  invitationId: string,
  database: Firestore = firestore,
): Promise<void> {
  if (household.role !== "owner") {
    throw new Error("Only the household owner can revoke invitations.");
  }

  await updateDoc(
    doc(
      database,
      "households",
      household.householdId,
      "invitations",
      invitationId,
    ),
    { status: "revoked" },
  );
}

export async function listHouseholdMembers(
  household: HouseholdContext,
  database: Firestore = firestore,
): Promise<HouseholdMember[]> {
  const members = collection(
    database,
    "households",
    household.householdId,
    "members",
  );
  const snapshot = await getDocs(members);

  return snapshot.docs.map((entry) => ({
    userId: entry.id,
    email: entry.data().email,
    role: entry.data().role,
  }));
}
