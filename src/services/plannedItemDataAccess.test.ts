import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firestore } from "../initialization/firestore";
import { createPlannedItem, listPlannedItems } from "./plannedItemDataAccess";

vi.mock("../initialization/firestore", () => ({
  firestore: { name: "test-firestore" },
}));

vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  collection: vi.fn(),
  getDocs: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
}));

const plannedItemCollection = { name: "planned-item-collection" };
const createdAtOrder = { name: "created-at-desc" };
const orderedQuery = { name: "ordered-query" };
const plannedItemDocument = { id: "planned-1" };
const input = {
  itemName: "Milk",
  previousPriceCents: 349,
  previousStore: "Market",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(collection).mockReturnValue(plannedItemCollection as never);
  vi.mocked(orderBy).mockReturnValue(createdAtOrder as never);
  vi.mocked(query).mockReturnValue(orderedQuery as never);
  vi.mocked(serverTimestamp).mockReturnValue("server-time" as never);
  vi.mocked(addDoc).mockResolvedValue(plannedItemDocument as never);
});

describe("listPlannedItems", () => {
  it("retrieves the user's planned items newest-added first and maps snapshots", async () => {
    const timestamp = { seconds: 123 };
    vi.mocked(getDocs).mockResolvedValue({
      docs: [
        {
          id: "planned-1",
          data: () => ({ ...input, createdAt: timestamp }),
        },
      ],
    } as never);

    await expect(listPlannedItems("user-123")).resolves.toEqual([
      { id: "planned-1", ...input, createdAt: timestamp },
    ]);

    expect(collection).toHaveBeenCalledExactlyOnceWith(
      firestore,
      "users",
      "user-123",
      "plannedItems",
    );
    expect(orderBy).toHaveBeenCalledExactlyOnceWith("createdAt", "desc");
    expect(query).toHaveBeenCalledExactlyOnceWith(
      plannedItemCollection,
      createdAtOrder,
    );
    expect(getDocs).toHaveBeenCalledExactlyOnceWith(orderedQuery);
  });

  it("returns an empty list when no planned items exist", async () => {
    vi.mocked(getDocs).mockResolvedValue({ docs: [] } as never);
    await expect(listPlannedItems("user-123")).resolves.toEqual([]);
  });

  it("propagates retrieval failures", async () => {
    const failure = new Error("Firestore unavailable");
    vi.mocked(getDocs).mockRejectedValue(failure);
    await expect(listPlannedItems("user-123")).rejects.toBe(failure);
  });
});

describe("createPlannedItem", () => {
  it("creates an independent snapshot in the authenticated user's collection", async () => {
    await expect(createPlannedItem("user-123", input)).resolves.toBeUndefined();

    expect(collection).toHaveBeenCalledExactlyOnceWith(
      firestore,
      "users",
      "user-123",
      "plannedItems",
    );
    expect(serverTimestamp).toHaveBeenCalledOnce();
    expect(addDoc).toHaveBeenCalledExactlyOnceWith(plannedItemCollection, {
      ...input,
      createdAt: "server-time",
    });
  });

  it("propagates creation failures", async () => {
    const failure = new Error("Firestore unavailable");
    vi.mocked(addDoc).mockRejectedValue(failure);
    await expect(createPlannedItem("user-123", input)).rejects.toBe(failure);
  });
});
