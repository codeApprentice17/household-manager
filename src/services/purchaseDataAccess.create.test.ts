import { addDoc, collection } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firestore } from "../initialization/firestore";
import { createPurchase } from "./purchaseDataAccess";

vi.mock("../initialization/firestore", () => ({
  firestore: { name: "test-firestore" },
}));

vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  collection: vi.fn(),
}));

const purchaseCollection = { name: "purchase-collection" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(collection).mockReturnValue(purchaseCollection as never);
});

describe("createPurchase", () => {
  it("creates a purchase only in the authenticated user's collection", async () => {
    vi.mocked(addDoc).mockResolvedValue({ id: "purchase-123" } as never);

    await expect(
      createPurchase("user-123", {
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      }),
    ).resolves.toEqual({
      id: "purchase-123",
      itemName: "Milk",
      priceCents: 349,
      store: "Market",
      purchaseDate: "2026-11-10",
    });

    expect(collection).toHaveBeenCalledExactlyOnceWith(
      firestore,
      "users",
      "user-123",
      "purchases",
    );
    expect(addDoc).toHaveBeenCalledExactlyOnceWith(purchaseCollection, {
      itemName: "Milk",
      priceCents: 349,
      store: "Market",
      purchaseDate: "2026-11-10",
    });
  });

  it("propagates persistence failures without returning an unsaved purchase", async () => {
    const failure = new Error("Firestore is unavailable");
    vi.mocked(addDoc).mockRejectedValue(failure);

    await expect(
      createPurchase("user-123", {
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      }),
    ).rejects.toBe(failure);
  });
});
