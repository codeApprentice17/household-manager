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
  setDoc,
  setLogLevel,
  serverTimestamp,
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

async function seedHousehold({
  ownerUid = "owner-a",
  memberUid = "member-b",
  householdId = "household-1",
}: {
  ownerUid?: string;
  memberUid?: string;
  householdId?: string;
} = {}) {
  await testEnvironment!.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();

    await setDoc(doc(database, "households", householdId), {
      ownerUid,
      createdAt: Timestamp.now(),
    });
    await setDoc(
      doc(database, "households", householdId, "members", ownerUid),
      {
        role: "owner",
        email: "owner@example.com",
        createdAt: Timestamp.now(),
      },
    );
    await setDoc(
      doc(database, "users", ownerUid, "household", "current"),
      {
        householdId,
        ownerUid,
        createdAt: Timestamp.now(),
      },
    );
    await setDoc(
      doc(database, "households", householdId, "members", memberUid),
      {
        role: "member",
        email: "member@example.com",
        createdAt: Timestamp.now(),
      },
    );
    await setDoc(
      doc(database, "users", memberUid, "household", "current"),
      {
        householdId,
        ownerUid,
        createdAt: Timestamp.now(),
      },
    );
    await setDoc(
      doc(database, "users", ownerUid, "purchases", "purchase-1"),
      validPurchase,
    );
    await setDoc(
      doc(database, "users", ownerUid, "plannedItems", "planned-1"),
      validPlannedItem,
    );
  });
}

describe("Firestore household purchase access rules", () => {
  it("allows both owner and member to read, create, update, and delete shared purchases", async () => {
    await seedHousehold();

    const ownerDatabase = testEnvironment!
      .authenticatedContext("owner-a")
      .firestore();
    const memberDatabase = testEnvironment!
      .authenticatedContext("member-b")
      .firestore();

    const ownerPurchase = doc(
      ownerDatabase,
      "users/owner-a/purchases/purchase-1",
    );
    const memberPurchase = doc(
      memberDatabase,
      "users/owner-a/purchases/purchase-1",
    );
    const newMemberPurchase = doc(
      memberDatabase,
      "users/owner-a/purchases/purchase-2",
    );

    await assertSucceeds(getDoc(ownerPurchase));
    await assertSucceeds(getDoc(memberPurchase));
    await assertSucceeds(
      getDocs(collection(memberDatabase, "users/owner-a/purchases")),
    );
    await assertSucceeds(setDoc(newMemberPurchase, {
      ...validPurchase,
      itemName: "Bread",
    }));
    await assertSucceeds(updateDoc(memberPurchase, { priceCents: 499 }));
    await assertSucceeds(deleteDoc(newMemberPurchase));
  });

  it("denies authenticated non-members access to another household's purchase data", async () => {
    await seedHousehold();

    const outsiderDatabase = testEnvironment!
      .authenticatedContext("outsider-c")
      .firestore();

    await assertFails(
      getDoc(doc(outsiderDatabase, "users/owner-a/purchases/purchase-1")),
    );
    await assertFails(
      getDocs(collection(outsiderDatabase, "users/owner-a/purchases")),
    );
    await assertFails(
      setDoc(
        doc(outsiderDatabase, "users/owner-a/purchases/outsider-purchase"),
        validPurchase,
      ),
    );
  });

  it("denies access when a membership document has an unrecognized role", async () => {
    await seedHousehold();

    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), "households/household-1/members/member-b"),
        {
          role: "administrator",
          email: "member@example.com",
          createdAt: Timestamp.now(),
        },
      );
    });

    const memberDatabase = testEnvironment!
      .authenticatedContext("member-b")
      .firestore();

    await assertFails(
      getDoc(doc(memberDatabase, "users/owner-a/purchases/purchase-1")),
    );
    await assertFails(
      setDoc(
        doc(memberDatabase, "users/owner-a/purchases/purchase-2"),
        validPurchase,
      ),
    );
  });

  it("does not let a household member use their personal UID to access the owner's canonical data", async () => {
    await seedHousehold();

    const memberDatabase = testEnvironment!
      .authenticatedContext("member-b")
      .firestore();

    await assertFails(
      getDoc(doc(memberDatabase, "users/member-b/purchases/purchase-1")),
    );
    await assertFails(
      setDoc(
        doc(memberDatabase, "users/member-b/purchases/purchase-2"),
        validPurchase,
      ),
    );
  });

  it("denies unauthenticated access even when household records exist", async () => {
    await seedHousehold();

    const database = testEnvironment!.unauthenticatedContext().firestore();

    await assertFails(
      getDoc(doc(database, "users/owner-a/purchases/purchase-1")),
    );
    await assertFails(
      setDoc(
        doc(database, "users/owner-a/purchases/purchase-2"),
        validPurchase,
      ),
    );
  });
});

describe("Firestore household shopping-list access rules", () => {
  it("allows owner and member to read, create, and delete shared planned items", async () => {
    await seedHousehold();

    const memberDatabase = testEnvironment!
      .authenticatedContext("member-b")
      .firestore();
    const plannedItem = doc(
      memberDatabase,
      "users/owner-a/plannedItems/planned-1",
    );
    const newPlannedItem = doc(
      memberDatabase,
      "users/owner-a/plannedItems/planned-2",
    );

    await assertSucceeds(getDoc(plannedItem));
    await assertSucceeds(
      getDocs(collection(memberDatabase, "users/owner-a/plannedItems")),
    );
    await assertSucceeds(setDoc(newPlannedItem, validPlannedItem));
    await assertFails(updateDoc(plannedItem, {
      previousPriceCents: 499,
    }));
    await assertSucceeds(deleteDoc(newPlannedItem));
  });

  it("denies a non-member from reading or changing a household shopping list", async () => {
    await seedHousehold();

    const outsiderDatabase = testEnvironment!
      .authenticatedContext("outsider-c")
      .firestore();

    await assertFails(
      getDoc(doc(outsiderDatabase, "users/owner-a/plannedItems/planned-1")),
    );
    await assertFails(
      setDoc(
        doc(outsiderDatabase, "users/owner-a/plannedItems/planned-2"),
        validPlannedItem,
      ),
    );
  });
});

describe("Firestore household initialization rules", () => {
  it("allows a new owner to atomically create household, owner membership, and user association", async () => {
    const database = testEnvironment!
      .authenticatedContext("new-owner")
      .firestore();
    const batch = writeBatch(database);
    const household = doc(database, "households", "new-household");
    const membership = doc(
      database,
      "households/new-household/members/new-owner",
    );
    const association = doc(
      database,
      "users/new-owner/household/current",
    );

    batch.set(household, {
      ownerUid: "new-owner",
      createdAt: serverTimestamp(),
    });
    batch.set(membership, {
      role: "owner",
      email: "new-owner@example.com",
      createdAt: serverTimestamp(),
    });
    batch.set(association, {
      householdId: "new-household",
      ownerUid: "new-owner",
      createdAt: serverTimestamp(),
    });

    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(association));
  });

  it("rejects a household association without a matching household membership", async () => {
    const database = testEnvironment!
      .authenticatedContext("unassociated-user")
      .firestore();

    await assertFails(
      setDoc(
        doc(database, "users/unassociated-user/household/current"),
        {
          householdId: "missing-household",
          ownerUid: "some-owner",
          createdAt: Timestamp.now(),
        },
      ),
    );
  });

  it("preserves an existing owner's purchase and planned-item records after household initialization", async () => {
    const ownerUid = "existing-owner";

    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      const database = context.firestore();
      await setDoc(
        doc(database, "users/existing-owner/purchases/legacy-purchase"),
        validPurchase,
      );
      await setDoc(
        doc(database, "users/existing-owner/plannedItems/legacy-planned"),
        validPlannedItem,
      );
    });

    const database = testEnvironment!
      .authenticatedContext(ownerUid)
      .firestore();
    const batch = writeBatch(database);
    batch.set(doc(database, "households/legacy-household"), {
      ownerUid,
      createdAt: serverTimestamp(),
    });
    batch.set(
      doc(database, "households/legacy-household/members/existing-owner"),
      {
        role: "owner",
        email: "existing-owner@example.com",
        createdAt: serverTimestamp(),
      },
    );
    batch.set(
      doc(database, "users/existing-owner/household/current"),
      {
        householdId: "legacy-household",
        ownerUid,
        createdAt: serverTimestamp(),
      },
    );

    await assertSucceeds(batch.commit());
    await assertSucceeds(
      getDoc(doc(database, "users/existing-owner/purchases/legacy-purchase")),
    );
    await assertSucceeds(
      getDoc(doc(database, "users/existing-owner/plannedItems/legacy-planned")),
    );
  });
});
