// @vitest-environment node

import { deleteApp, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  setDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createPurchase,
  deletePurchase,
  listPurchases,
  updatePurchase,
} from "../../../src/services/purchaseDataAccess";
import { resolveHousehold } from "../../../src/services/householdAccess";

const projectId = "demo-household-manager";
const authEmulatorUrl = "http://127.0.0.1:9099";
const firestoreEmulatorUrl = "127.0.0.1";
const authEmulatorPort = 9099;
const firestoreEmulatorPort = 8080;
const testPassword = "EmulatorTestValue123!";
const userAEmail = "purchase-retrieval-a@example.com";
const userBEmail = "purchase-retrieval-b@example.com";

const app = initializeApp(
  {
    apiKey: "demo-api-key",
    authDomain: "localhost",
    projectId,
  },
  "purchase-retrieval-integration",
);
const authentication = getAuth(app);
const database = getFirestore(app);

let userAId: string;
let userBId: string;

async function clearAuthenticationEmulator(): Promise<void> {
  const response = await fetch(
    `http://127.0.0.1:${authEmulatorPort}/emulator/v1/projects/${projectId}/accounts`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw new Error(`Could not clear Authentication emulator: ${response.status}`);
  }
}

async function clearFirestoreEmulator(): Promise<void> {
  const response = await fetch(
    `http://${firestoreEmulatorUrl}:${firestoreEmulatorPort}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw new Error(`Could not clear Firestore emulator: ${response.status}`);
  }
}

beforeAll(async () => {
  connectAuthEmulator(authentication, authEmulatorUrl, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(database, firestoreEmulatorUrl, firestoreEmulatorPort);

  await clearAuthenticationEmulator();

  const userA = await createUserWithEmailAndPassword(
    authentication,
    userAEmail,
    testPassword,
  );
  userAId = userA.user.uid;
  await signOut(authentication);

  const userB = await createUserWithEmailAndPassword(
    authentication,
    userBEmail,
    testPassword,
  );
  userBId = userB.user.uid;
  await signOut(authentication);
});

async function signInAndInitializeHousehold(email: string): Promise<void> {
  if (authentication.currentUser) {
    await signOut(authentication);
  }

  const credential = await signInWithEmailAndPassword(
    authentication,
    email,
    testPassword,
  );
  await resolveHousehold(
    {
      uid: credential.user.uid,
      email: credential.user.email,
    },
    database,
  );
}

beforeEach(async () => {
  await clearFirestoreEmulator();
  await signInAndInitializeHousehold(userAEmail);
});

afterAll(async () => {
  if (authentication.currentUser) {
    await signOut(authentication);
  }
  await deleteApp(app);
});

describe("purchase retrieval against the Firebase emulators", () => {
  it("returns only the authenticated owner's purchases, newest date first", async () => {
    await setDoc(
      doc(database, `users/${userAId}/purchases/older`),
      {
        itemName: "Bread",
        priceCents: 299,
        store: "Bakery",
        purchaseDate: "2026-11-09",
      },
    );
    await setDoc(
      doc(database, `users/${userAId}/purchases/newer`),
      {
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      },
    );

    await signInAndInitializeHousehold(userBEmail);
    await setDoc(
      doc(database, `users/${userBId}/purchases/other-user`),
      {
        itemName: "Other user's item",
        priceCents: 100,
        store: "Other store",
        purchaseDate: "2026-11-10",
      },
    );

    await signInAndInitializeHousehold(userAEmail);

    await expect(listPurchases(userAId, database)).resolves.toEqual([
      {
        id: "newer",
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      },
      {
        id: "older",
        itemName: "Bread",
        priceCents: 299,
        store: "Bakery",
        purchaseDate: "2026-11-09",
      },
    ]);
  });

  it("persists a purchase under its owner and denies writes to another user's path", async () => {
    const purchase = {
      itemName: "Milk",
      priceCents: 349,
      store: "Market",
      purchaseDate: "2026-11-10",
    };

    await expect(createPurchase(userAId, purchase, database)).resolves.toMatchObject({
      ...purchase,
      id: expect.any(String),
    });
    await expect(listPurchases(userAId, database)).resolves.toHaveLength(1);

    await signInAndInitializeHousehold(userBEmail);

    await expect(createPurchase(userAId, purchase, database)).rejects.toMatchObject({
      code: "permission-denied",
    });
    await expect(listPurchases(userAId, database)).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("returns an empty list for an owner with no purchases", async () => {
    await expect(listPurchases(userAId, database)).resolves.toEqual([]);
  });

  it("rejects unauthenticated and cross-user purchase queries", async () => {
    await signOut(authentication);

    await expect(listPurchases(userAId, database)).rejects.toMatchObject({
      code: "permission-denied",
    });

    await signInWithEmailAndPassword(authentication, userBEmail, testPassword);

    await expect(listPurchases(userAId, database)).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("updates an existing purchase for its owner and preserves its document ID", async () => {
    const purchaseReference = doc(
      database,
      `users/${userAId}/purchases/purchase-to-update`,
    );
    await setDoc(purchaseReference, {
      itemName: "Milk",
      priceCents: 349,
      store: "Market",
      purchaseDate: "2026-11-10",
    });
    const updatedPurchase = {
      itemName: "Whole milk",
      priceCents: 399,
      store: "Market",
      purchaseDate: "2026-11-11",
    };

    await expect(
      updatePurchase(userAId, "purchase-to-update", updatedPurchase, database),
    ).resolves.toEqual({ id: "purchase-to-update", ...updatedPurchase });

    const savedDocument = await getDoc(purchaseReference);
    expect(savedDocument.exists()).toBe(true);
    expect(savedDocument.data()).toEqual(updatedPurchase);
  });

  it("deletes an existing purchase for its owner", async () => {
    const purchaseReference = doc(
      database,
      `users/${userAId}/purchases/purchase-to-delete`,
    );
    await setDoc(purchaseReference, {
      itemName: "Bread",
      priceCents: 299,
      store: "Bakery",
      purchaseDate: "2026-11-10",
    });

    await expect(
      deletePurchase(userAId, "purchase-to-delete", database),
    ).resolves.toBeUndefined();

    const deletedDocument = await getDoc(purchaseReference);
    expect(deletedDocument.exists()).toBe(false);
    await expect(listPurchases(userAId, database)).resolves.toEqual([]);
  });

  it("denies service updates and deletions when the supplied user ID belongs to another user", async () => {
    const otherUsersPurchase = doc(
      database,
      `users/${userBId}/purchases/other-users-purchase`,
    );
    await signInAndInitializeHousehold(userBEmail);
    await setDoc(otherUsersPurchase, {
      itemName: "Coffee",
      priceCents: 499,
      store: "Cafe",
      purchaseDate: "2026-11-10",
    });

    await signOut(authentication);
    await signInWithEmailAndPassword(authentication, userAEmail, testPassword);

    await expect(
      updatePurchase(
        userBId,
        "other-users-purchase",
        {
          itemName: "Changed coffee",
          priceCents: 599,
          store: "Cafe",
          purchaseDate: "2026-11-10",
        },
        database,
      ),
    ).rejects.toMatchObject({ code: "permission-denied" });
    await expect(
      deletePurchase(userBId, "other-users-purchase", database),
    ).rejects.toMatchObject({ code: "permission-denied" });

    await signInAndInitializeHousehold(userBEmail);
    const unchangedDocument = await getDoc(otherUsersPurchase);
    expect(unchangedDocument.exists()).toBe(true);
    expect(unchangedDocument.data()?.itemName).toBe("Coffee");
  });

});
