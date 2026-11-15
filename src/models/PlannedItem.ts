import type { Timestamp } from "firebase/firestore";

export interface PlannedItem {
  id: string;
  itemName: string;
  previousPriceCents: number;
  previousStore: string;
  createdAt: Timestamp;
}

export interface CreatePlannedItemInput {
  itemName: string;
  previousPriceCents: number;
  previousStore: string;
}
