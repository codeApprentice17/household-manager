import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { listPurchases } from "../../../src/services/purchaseDataAccess";

const projectId = "demo-household-manager";

const olderPurchase = {
  itemName: "Bread",
  priceCents: 299,
  store: "Bakery",
  purchaseDate: "2026-11-09",
};

const newerPurchase = {
  itemName: "Milk",
  priceCents: 349,
  store: "Market",
  purchaseDate: "2026-11-10",
};

let testEnvironment: RulesTestEnvironment | undefined;

beforeAll(async () => {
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

describe("purchase retrieval against the Firestore emulator", () => {
  it("returns only the authenticated owner's purchases, newest date first", async () => {
    const ownerDatabase = testEnvironment!
      .authenticatedContext("user-a")
      .firestore();

    await assertSucceeds(
      setDoc(
        doc(ownerDatabase, "users/user-a/purchases/older"),
        olderPurchase,
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(ownerDatabase, "users/user-a/purchases/newer"),
        newerPurchase,
      ),
    );

    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), "users/user-b/purchases/other-user"),
        { ...newerPurchase, itemName: "Other user's item" },
      );
    });

    await expect(
      listPurchases("user-a", ownerDatabase as Firestore),
    ).resolves.toEqual([
      { id: "newer", ...newerPurchase },
      { id: "older", ...olderPurchase },
    ]);
  });

  it("returns an empty list for an owner with no purchases", async () => {
    const ownerDatabase = testEnvironment!
      .authenticatedContext("user-a")
      .firestore();

    await expect(
      listPurchases("user-a", ownerDatabase as Firestore),
    ).resolves.toEqual([]);
  });

  it("rejects unauthenticated and cross-user purchase queries", async () => {
    const unauthenticatedDatabase =
      testEnvironment!.unauthenticatedContext().firestore();
    const ownerDatabase = testEnvironment!
      .authenticatedContext("user-a")
      .firestore();

    await assertFails(
      listPurchases("user-a", unauthenticatedDatabase as Firestore),
    );
    await assertFails(
      listPurchases("user-b", ownerDatabase as Firestore),
    );
  });
});
