// TDD RED checkpoint: this specification intentionally precedes the data-access implementation.
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firestore } from "../initialization/firestore";
import { listPurchases } from "./purchaseDataAccess";

vi.mock("../initialization/firestore", () => ({
  firestore: { name: "test-firestore" },
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
}));

const purchaseCollection = { name: "purchase-collection" };
const descendingDateOrder = { name: "descending-date-order" };
const orderedQuery = { name: "ordered-query" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(collection).mockReturnValue(purchaseCollection as never);
  vi.mocked(orderBy).mockReturnValue(descendingDateOrder as never);
  vi.mocked(query).mockReturnValue(orderedQuery as never);
});

describe("listPurchases", () => {
  it("retrieves only the authenticated user's purchases ordered by purchase date descending", async () => {
    vi.mocked(getDocs).mockResolvedValue({
      docs: [
        {
          id: "purchase-1",
          data: () => ({
            itemName: "Milk",
            priceCents: 349,
            store: "Market",
            purchaseDate: "2026-11-10",
          }),
        },
        {
          id: "purchase-2",
          data: () => ({
            itemName: "Bread",
            priceCents: 299,
            store: "Bakery",
            purchaseDate: "2026-11-09",
          }),
        },
      ],
    } as never);

    await expect(listPurchases("user-123")).resolves.toEqual([
      {
        id: "purchase-1",
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      },
      {
        id: "purchase-2",
        itemName: "Bread",
        priceCents: 299,
        store: "Bakery",
        purchaseDate: "2026-11-09",
      },
    ]);

    expect(collection).toHaveBeenCalledExactlyOnceWith(
      firestore,
      "users",
      "user-123",
      "purchases",
    );
    expect(orderBy).toHaveBeenCalledExactlyOnceWith("purchaseDate", "desc");
    expect(query).toHaveBeenCalledExactlyOnceWith(
      purchaseCollection,
      descendingDateOrder,
    );
    expect(getDocs).toHaveBeenCalledExactlyOnceWith(orderedQuery);
  });

  it("returns an empty list when the user has no saved purchases", async () => {
    vi.mocked(getDocs).mockResolvedValue({ docs: [] } as never);

    await expect(listPurchases("user-123")).resolves.toEqual([]);
  });

  it("propagates a retrieval failure to the caller", async () => {
    const failure = new Error("Firestore is unavailable");
    vi.mocked(getDocs).mockRejectedValue(failure);

    await expect(listPurchases("user-123")).rejects.toBe(failure);
  });
});
