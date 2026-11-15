import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const projectId = "demo-household-manager";
const validPurchase = {
  itemName: "Milk",
  priceCents: 349,
  store: "Market",
  purchaseDate: "2026-11-10",
};
const validPlannedItem = {
  itemName: "Milk",
  previousPriceCents: 349,
  previousStore: "Market",
  createdAt: Timestamp.fromDate(new Date("2026-11-14T12:00:00.000Z")),
};

let testEnvironment: RulesTestEnvironment | undefined;

beforeAll(async () => {
  setLogLevel("silent");
  const rules = await readFile(resolve(process.cwd(), "firestore.rules"), "utf8");
  testEnvironment = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  });
});

beforeEach(async () => {
  await testEnvironment?.clearFirestore();
});

afterAll(async () => {
  await testEnvironment?.cleanup();
});

async function seedHousehold(
  ownerUid = "user-a",
  memberUids: string[] = [ownerUid],
  householdId = "household-a",
) {
  await testEnvironment!.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    await setDoc(doc(database, "households", householdId), {
      ownerUid,
      createdAt: Timestamp.now(),
    });

    for (const userId of memberUids) {
      await setDoc(doc(database, "households", householdId, "members", userId), {
        role: userId === ownerUid ? "owner" : "member",
        email: `${userId}@example.com`,
        createdAt: Timestamp.now(),
      });
      await setDoc(doc(database, "users", userId, "household", "current"), {
        householdId,
        ownerUid,
        createdAt: Timestamp.now(),
      });
    }
  });
}

describe("Firestore household access rules", () => {
  it("denies unauthenticated access to purchase and planned-item records", async () => {
    await seedHousehold();
    const database = testEnvironment!.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(database, "users/user-a/purchases/purchase-1")));
    await assertFails(setDoc(doc(database, "users/user-a/purchases/purchase-1"), validPurchase));
    await assertFails(getDoc(doc(database, "users/user-a/plannedItems/item-1")));
    await assertFails(setDoc(doc(database, "users/user-a/plannedItems/item-1"), validPlannedItem));
  });

  it("allows the household owner to CRUD valid purchase records", async () => {
    await seedHousehold();
    const database = testEnvironment!.authenticatedContext("user-a").firestore();
    const purchase = doc(database, "users/user-a/purchases/purchase-1");
    await assertSucceeds(setDoc(purchase, validPurchase));
    await assertSucceeds(getDoc(purchase));
    await assertSucceeds(getDocs(collection(database, "users/user-a/purchases")));
    await assertSucceeds(updateDoc(purchase, { priceCents: 499 }));
    await assertSucceeds(deleteDoc(purchase));
  });

  it("allows a household member to CRUD the owner's shared purchase records", async () => {
    await seedHousehold("user-a", ["user-a", "user-b"]);
    const database = testEnvironment!.authenticatedContext("user-b").firestore();
    const purchase = doc(database, "users/user-a/purchases/shared-purchase");
    await assertSucceeds(setDoc(purchase, validPurchase));
    await assertSucceeds(getDoc(purchase));
    await assertSucceeds(getDocs(collection(database, "users/user-a/purchases")));
    await assertSucceeds(updateDoc(purchase, { priceCents: 499 }));
    await assertSucceeds(deleteDoc(purchase));
  });

  it("denies a non-member access to another household's purchase records", async () => {
    await seedHousehold();
    const database = testEnvironment!.authenticatedContext("user-c").firestore();
    const purchase = doc(database, "users/user-a/purchases/purchase-1");
    await assertFails(getDoc(purchase));
    await assertFails(setDoc(purchase, validPurchase));
    await assertFails(deleteDoc(purchase));
  });

  it("isolates records between different households", async () => {
    await seedHousehold("user-a", ["user-a", "user-b"], "household-a");
    await seedHousehold("user-c", ["user-c"], "household-c");
    const database = testEnvironment!.authenticatedContext("user-b").firestore();
    await assertFails(getDoc(doc(database, "users/user-c/purchases/purchase-1")));
    await assertFails(setDoc(doc(database, "users/user-c/purchases/purchase-1"), validPurchase));
  });

  it("allows all household members to CRUD planned items", async () => {
    await seedHousehold("user-a", ["user-a", "user-b"]);
    const database = testEnvironment!.authenticatedContext("user-b").firestore();
    const plannedItem = doc(database, "users/user-a/plannedItems/item-1");
    await assertSucceeds(setDoc(plannedItem, validPlannedItem));
    await assertSucceeds(getDoc(plannedItem));
    await assertSucceeds(getDocs(collection(database, "users/user-a/plannedItems")));
    await assertFails(updateDoc(plannedItem, { previousPriceCents: 499 }));
    await assertSucceeds(deleteDoc(plannedItem));
  });

  it("preserves strict purchase and planned-item schemas for household members", async () => {
    await seedHousehold("user-a", ["user-a", "user-b"]);
    const database = testEnvironment!.authenticatedContext("user-b").firestore();
    await assertFails(setDoc(doc(database, "users/user-a/purchases/invalid"), {
      ...validPurchase,
      priceCents: 0,
    }));
    await assertFails(setDoc(doc(database, "users/user-a/purchases/extra"), {
      ...validPurchase,
      unexpectedField: true,
    }));
    await assertFails(setDoc(doc(database, "users/user-a/plannedItems/invalid"), {
      ...validPlannedItem,
      previousPriceCents: -1,
    }));
  });

  it("allows an authenticated account to initialize a household atomically", async () => {
    const database = testEnvironment!.authenticatedContext("new-owner", {
      email: "new-owner@example.com",
    }).firestore();
    const householdId = "new-household";
    const batch = writeBatch(database);
    batch.set(doc(database, "households", householdId), {
      ownerUid: "new-owner",
      createdAt: serverTimestamp(),
    });
    batch.set(doc(database, "households", householdId, "members", "new-owner"), {
      role: "owner",
      email: "new-owner@example.com",
      createdAt: serverTimestamp(),
    });
    batch.set(doc(database, "users/new-owner/household/current"), {
      householdId,
      ownerUid: "new-owner",
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(database, "users/new-owner/household/current")));
  });

  it("does not let a user create an orphan household", async () => {
    const database = testEnvironment!.authenticatedContext("attacker").firestore();
    await assertFails(setDoc(doc(database, "households/orphan"), {
      ownerUid: "attacker",
      createdAt: serverTimestamp(),
    }));
  });

  it("allows only the household owner to create an invitation", async () => {
    await seedHousehold("user-a", ["user-a", "user-b"]);
    const ownerDatabase = testEnvironment!.authenticatedContext("user-a").firestore();
    const memberDatabase = testEnvironment!.authenticatedContext("user-b").firestore();
    const invitation = {
      email: "invitee@example.com",
      status: "pending",
      createdBy: "user-a",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
    };
    await assertSucceeds(setDoc(
      doc(ownerDatabase, "households/household-a/invitations/invite-1"),
      invitation,
    ));
    await assertFails(setDoc(
      doc(memberDatabase, "households/household-a/invitations/invite-2"),
      { ...invitation, createdBy: "user-b" },
    ));
  });

  it("restricts invitation reads to the intended verified email", async () => {
    await seedHousehold();
    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "households/household-a/invitations/invite-1"), {
        email: "invitee@example.com",
        status: "pending",
        createdBy: "user-a",
        createdAt: Timestamp.now(),
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
      });
    });
    const matching = testEnvironment!.authenticatedContext("invitee", {
      email: "invitee@example.com",
      email_verified: true,
    }).firestore();
    const mismatch = testEnvironment!.authenticatedContext("other", {
      email: "other@example.com",
      email_verified: true,
    }).firestore();
    const unverified = testEnvironment!.authenticatedContext("unverified", {
      email: "invitee@example.com",
      email_verified: false,
    }).firestore();

    await assertSucceeds(getDoc(doc(matching, "households/household-a/invitations/invite-1")));
    await assertFails(getDoc(doc(mismatch, "households/household-a/invitations/invite-1")));
    await assertFails(getDoc(doc(unverified, "households/household-a/invitations/invite-1")));
  });

  it("requires atomic invitation consumption and membership creation", async () => {
    await seedHousehold();
    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "households/household-a/invitations/invite-1"), {
        email: "invitee@example.com",
        status: "pending",
        createdBy: "user-a",
        createdAt: Timestamp.now(),
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
      });
    });
    const database = testEnvironment!.authenticatedContext("invitee", {
      email: "invitee@example.com",
      email_verified: true,
    }).firestore();

    await assertFails(updateDoc(
      doc(database, "households/household-a/invitations/invite-1"),
      { status: "accepted", acceptedBy: "invitee", acceptedAt: serverTimestamp() },
    ));

    const batch = writeBatch(database);
    batch.set(doc(database, "households/household-a/members/invitee"), {
      role: "member",
      email: "invitee@example.com",
      invitationId: "invite-1",
      createdAt: serverTimestamp(),
    });
    batch.set(doc(database, "users/invitee/household/current"), {
      householdId: "household-a",
      ownerUid: "user-a",
      createdAt: serverTimestamp(),
    });
    batch.update(doc(database, "households/household-a/invitations/invite-1"), {
      status: "accepted",
      acceptedBy: "invitee",
      acceptedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(database, "users/user-a/purchases/shared")));
  });

  it("rejects expired invitations", async () => {
    await seedHousehold();
    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "households/household-a/invitations/expired"), {
        email: "invitee@example.com",
        status: "pending",
        createdBy: "user-a",
        createdAt: Timestamp.fromDate(new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)),
        expiresAt: Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000)),
      });
    });
    const database = testEnvironment!.authenticatedContext("invitee", {
      email: "invitee@example.com",
      email_verified: true,
    }).firestore();
    await assertFails(getDoc(doc(database, "households/household-a/invitations/expired")));
  });
});
