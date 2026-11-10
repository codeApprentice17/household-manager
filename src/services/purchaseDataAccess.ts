import {
  collection,
  getDocs,
  orderBy,
  query,
  type Firestore,
} from "firebase/firestore";

import { firestore } from "../initialization/firestore";
import type { Purchase } from "../models/Purchase";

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
