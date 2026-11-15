import { reload, type User } from "firebase/auth";
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type { HouseholdContext } from "../models/Household";

export interface HouseholdInvitationReference {
  householdId: string;
  invitationId: string;
}

export class HouseholdInvitationEmailNotVerifiedError extends Error {
  constructor() {
    super("Verify your email address before accepting this household invitation.");
    this.name = "HouseholdInvitationEmailNotVerifiedError";
  }
}

export class HouseholdAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HouseholdAccessError";
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLocaleLowerCase();
}

export async function resolveHousehold(
  user: User,
  invitation?: HouseholdInvitationReference,
  database: Firestore = firestore,
): Promise<HouseholdContext> {
  if (invitation) {
    return acceptHouseholdInvitation(user, invitation, database);
  }

  const associationReference = doc(
    database,
    "users",
    user.uid,
    "household",
    "current",
  );

  return runTransaction(database, async (transaction) => {
    const associationSnapshot = await transaction.get(associationReference);

    if (associationSnapshot.exists()) {
      const association = associationSnapshot.data();
      const householdReference = doc(
        database,
        "households",
        association.householdId,
      );
      const memberReference = doc(
        database,
        "households",
        association.householdId,
        "members",
        user.uid,
      );
      const [householdSnapshot, memberSnapshot] = await Promise.all([
        transaction.get(householdReference),
        transaction.get(memberReference),
      ]);

      if (
        !householdSnapshot.exists() ||
        !memberSnapshot.exists() ||
        householdSnapshot.data().ownerUid !== association.ownerUid
      ) {
        throw new HouseholdAccessError(
          "Your household membership could not be verified. Contact the household owner.",
        );
      }

      return {
        householdId: association.householdId,
        ownerUid: association.ownerUid,
        role: memberSnapshot.data().role,
      };
    }

    const householdReference = doc(collection(database, "households"));
    const memberReference = doc(
      database,
      "households",
      householdReference.id,
      "members",
      user.uid,
    );

    transaction.set(householdReference, {
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    transaction.set(memberReference, {
      role: "owner",
      email: normalizeEmail(user.email ?? ""),
      createdAt: serverTimestamp(),
    });
    transaction.set(associationReference, {
      householdId: householdReference.id,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });

    return {
      householdId: householdReference.id,
      ownerUid: user.uid,
      role: "owner",
    };
  });
}

async function acceptHouseholdInvitation(
  user: User,
  invitation: HouseholdInvitationReference,
  database: Firestore,
): Promise<HouseholdContext> {
  await reload(user);
  await user.getIdToken(true);

  if (!user.emailVerified) {
    throw new HouseholdInvitationEmailNotVerifiedError();
  }

  const normalizedEmail = normalizeEmail(user.email ?? "");
  if (!normalizedEmail) {
    throw new HouseholdAccessError(
      "The signed-in account does not have an email address.",
    );
  }

  const associationReference = doc(
    database,
    "users",
    user.uid,
    "household",
    "current",
  );
  const householdReference = doc(
    database,
    "households",
    invitation.householdId,
  );
  const invitationReference = doc(
    database,
    "households",
    invitation.householdId,
    "invitations",
    invitation.invitationId,
  );
  const memberReference = doc(
    database,
    "households",
    invitation.householdId,
    "members",
    user.uid,
  );

  return runTransaction(database, async (transaction) => {
    const [associationSnapshot, householdSnapshot, invitationSnapshot] =
      await Promise.all([
        transaction.get(associationReference),
        transaction.get(householdReference),
        transaction.get(invitationReference),
      ]);

    if (associationSnapshot.exists()) {
      throw new HouseholdAccessError(
        "This account already belongs to a household and cannot join another one.",
      );
    }

    if (!householdSnapshot.exists() || !invitationSnapshot.exists()) {
      throw new HouseholdAccessError(
        "This household invitation is invalid or no longer available.",
      );
    }

    const invitationData = invitationSnapshot.data();
    const invitedEmail = normalizeEmail(invitationData.email ?? "");
    const expiration = invitationData.expiresAt?.toMillis?.() ?? 0;

    if (
      invitationData.status !== "pending" ||
      expiration <= Date.now() ||
      invitedEmail !== normalizedEmail
    ) {
      throw new HouseholdAccessError(
        "This invitation is expired, already used, or addressed to a different email account.",
      );
    }

    const ownerUid = householdSnapshot.data().ownerUid;
    transaction.set(memberReference, {
      role: "member",
      email: normalizedEmail,
      invitationId: invitation.invitationId,
      createdAt: serverTimestamp(),
    });
    transaction.set(associationReference, {
      householdId: invitation.householdId,
      ownerUid,
      createdAt: serverTimestamp(),
    });
    transaction.update(invitationReference, {
      status: "accepted",
      acceptedBy: user.uid,
      acceptedAt: serverTimestamp(),
    });

    return {
      householdId: invitation.householdId,
      ownerUid,
      role: "member",
    };
  });
}
