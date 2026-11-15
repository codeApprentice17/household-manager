import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type { HouseholdContext } from "../models/Household";

export class HouseholdInvitationEmailNotVerifiedError extends Error {\n  constructor() {\n    super("Verify your email address before accepting this household invitation.");\n    this.name = "HouseholdInvitationEmailNotVerifiedError";\n  }\n}\n\nexport class HouseholdAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HouseholdAccessError";
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Resolves the authenticated user's household. A first-time user is initialized
 * as the owner of a new household in the same transaction that creates the
 * membership and user association.
 */
export async function resolveHousehold(
  user: { uid: string; email: string | null },
  database: Firestore = firestore,
): Promise<HouseholdContext> {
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

      const role = memberSnapshot.data().role;
      if (role !== "owner" && role !== "member") {
        throw new HouseholdAccessError(
          "Your household membership has an invalid role.",
        );
      }

      return {
        householdId: association.householdId,
        ownerUid: association.ownerUid,
        role,
      };
    }

    const householdReference = doc(collection(database, "households"));
    const householdId = householdReference.id;
    const memberReference = doc(
      database,
      "households",
      householdId,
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
      householdId,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });

    return {
      householdId,
      ownerUid: user.uid,
      role: "owner",
    };
  });
}
