import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type {
  CreatePlannedItemInput,
  PlannedItem,
} from "../models/PlannedItem";

export async function listPlannedItems(
  userId: string,
  database: Firestore = firestore,
): Promise<PlannedItem[]> {
  const userPlannedItems = collection(
    database,
    "users",
    userId,
    "plannedItems",
  );
  const newestFirstQuery = query(
    userPlannedItems,
    orderBy("createdAt", "desc"),
  );
  const snapshot = await getDocs(newestFirstQuery);

  return snapshot.docs.map((plannedItemDocument) => {
    const data = plannedItemDocument.data();

    return {
      id: plannedItemDocument.id,
      itemName: data.itemName,
      previousPriceCents: data.previousPriceCents,
      previousStore: data.previousStore,
      createdAt: data.createdAt,
    };
  });
}

export async function createPlannedItem(
  userId: string,
  input: CreatePlannedItemInput,
  database: Firestore = firestore,
): Promise<void> {
  const userPlannedItems = collection(
    database,
    "users",
    userId,
    "plannedItems",
  );

  await addDoc(userPlannedItems, {
    ...input,
    createdAt: serverTimestamp(),
  });
}
