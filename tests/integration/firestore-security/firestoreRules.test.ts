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
  updateDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const projectId = "demo-household-manager";

const validPurchase = {
  itemName: "Milk",
  priceCents: 349,
  store: "Market",
  purchaseDate: "2026-11-10",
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

describe("Firestore purchase ownership rules", () => {
  it("denies unauthenticated users access to purchase records", async () => {
    const database = testEnvironment!.unauthenticatedContext().firestore();
    const purchaseReference = doc(
      database,
      "users/user-a/purchases/purchase-1",
    );

    await assertFails(getDoc(purchaseReference));
    await assertFails(setDoc(purchaseReference, validPurchase));
  });

  it("allows an authenticated owner to create, read, list, update, and delete purchases", async () => {
    const database = testEnvironment!.authenticatedContext("user-a").firestore();
    const purchaseReference = doc(
      database,
      "users/user-a/purchases/purchase-1",
    );

    await assertSucceeds(setDoc(purchaseReference, validPurchase));
    await assertSucceeds(getDoc(purchaseReference));
    await assertSucceeds(
      getDocs(collection(database, "users/user-a/purchases")),
    );
    await assertSucceeds(updateDoc(purchaseReference, { priceCents: 499 }));
    await assertSucceeds(deleteDoc(purchaseReference));
  });

  it("prevents one authenticated user from reading or listing another user's purchases", async () => {
    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), "users/user-b/purchases/purchase-1"),
        validPurchase,
      );
    });

    const userADatabase = testEnvironment!
      .authenticatedContext("user-a")
      .firestore();

    await assertFails(
      getDoc(doc(userADatabase, "users/user-b/purchases/purchase-1")),
    );
    await assertFails(
      getDocs(collection(userADatabase, "users/user-b/purchases")),
    );
  });

  it("prevents one authenticated user from creating, changing, or deleting another user's purchases", async () => {
    await testEnvironment!.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), "users/user-b/purchases/purchase-1"),
        validPurchase,
      );
    });

    const userADatabase = testEnvironment!
      .authenticatedContext("user-a")
      .firestore();
    const otherUsersPurchase = doc(
      userADatabase,
      "users/user-b/purchases/purchase-1",
    );

    await assertFails(setDoc(otherUsersPurchase, validPurchase));
    await assertFails(updateDoc(otherUsersPurchase, { priceCents: 499 }));
    await assertFails(deleteDoc(otherUsersPurchase));
  });

  it("rejects purchase records that violate the approved data model on create or update", async () => {
    const database = testEnvironment!.authenticatedContext("user-a").firestore();
    const invalidPurchases = [
      { ...validPurchase, itemName: "" },
      { ...validPurchase, priceCents: 0 },
      { ...validPurchase, priceCents: -1 },
      { ...validPurchase, priceCents: "3.49" },
      { ...validPurchase, store: "" },
      { ...validPurchase, purchaseDate: "11/10/2026" },
      { ...validPurchase, unexpectedField: true },
    ];

    for (const [index, purchase] of invalidPurchases.entries()) {
      await assertFails(
        setDoc(
          doc(database, `users/user-a/purchases/invalid-${index}`),
          purchase,
        ),
      );
    }

    const existingPurchase = doc(
      database,
      "users/user-a/purchases/update-invalid",
    );
    await assertSucceeds(setDoc(existingPurchase, validPurchase));
    await assertFails(updateDoc(existingPurchase, { priceCents: 0 }));
    await assertFails(updateDoc(existingPurchase, { unexpectedField: true }));
  });
});
