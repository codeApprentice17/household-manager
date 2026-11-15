import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type { Purchase } from "../models/Purchase";
import type { ValidPurchase } from "../validation/purchaseValidation";

export async function listPurchases(
  userId: string,
  database: Firestore = firestore,
): Promise<Purchase[]> {
  const userPurchases = collection(
    database,
    "users",
    userId,
    "purchases",
  );
  const newestFirstQuery = query(
    userPurchases,
    orderBy("purchaseDate", "desc"),
  );
  const snapshot = await getDocs(newestFirstQuery);

  return snapshot.docs.map((purchaseDocument) => {
    const data = purchaseDocument.data();

    return {
      id: purchaseDocument.id,
      itemName: data.itemName,
      priceCents: data.priceCents,
      store: data.store,
      purchaseDate: data.purchaseDate,
    };
  });
}

export async function createPurchase(
  userId: string,
  purchase: ValidPurchase,
  database: Firestore = firestore,
): Promise<Purchase> {
  const userPurchases = collection(
    database,
    "users",
    userId,
    "purchases",
  );
  const savedDocument = await addDoc(userPurchases, purchase);

  return { id: savedDocument.id, ...purchase };
}


export async function updatePurchase(
  userId: string,
  purchaseId: string,
  purchase: ValidPurchase,
  database: Firestore = firestore,
): Promise<Purchase> {
  const purchaseDocument = doc(
    database,
    "users",
    userId,
    "purchases",
    purchaseId,
  );
  await updateDoc(purchaseDocument, purchase);

  return { id: purchaseId, ...purchase };
}

export async function deletePurchase(
  userId: string,
  purchaseId: string,
  database: Firestore = firestore,
): Promise<void> {
  const purchaseDocument = doc(
    database,
    "users",
    userId,
    "purchases",
    purchaseId,
  );
  await deleteDoc(purchaseDocument);
}


export async function completePlannedItemPurchase(
  userId: string,
  plannedItemId: string,
  purchase: ValidPurchase,
  database: Firestore = firestore,
): Promise<Purchase> {
  const userPurchases = collection(
    database,
    "users",
    userId,
    "purchases",
  );
  const purchaseDocument = doc(userPurchases);
  const plannedItemDocument = doc(
    database,
    "users",
    userId,
    "plannedItems",
    plannedItemId,
  );

  const batch = writeBatch(database);
  batch.set(purchaseDocument, purchase);
  batch.delete(plannedItemDocument);
  await batch.commit();

  return { id: purchaseDocument.id, ...purchase };
}
