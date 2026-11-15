// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PurchasePage } from "./PurchasePage";
import { HouseholdAccessProvider } from "../../state/HouseholdAccessState";
import { useAuthenticationState } from "../../state/AuthenticationState";
import { resolveHousehold } from "../../services/householdAccess";
import {
  createPurchase,
  listPurchases,
} from "../../services/purchaseDataAccess";
import {
  createPlannedItem,
  listPlannedItems,
} from "../../services/plannedItemDataAccess";

vi.mock("../../state/AuthenticationState", () => ({
  useAuthenticationState: vi.fn(),
}));

vi.mock("../../services/householdAccess", () => ({
  resolveHousehold: vi.fn(),
  HouseholdAccessError: class HouseholdAccessError extends Error {},
  HouseholdInvitationEmailNotVerifiedError: class HouseholdInvitationEmailNotVerifiedError extends Error {},
}));

vi.mock("../../services/purchaseDataAccess", () => ({
  completePlannedItemPurchase: vi.fn(),
  createPurchase: vi.fn(),
  deletePurchase: vi.fn(),
  listPurchases: vi.fn(),
  updatePurchase: vi.fn(),
}));

vi.mock("../../services/plannedItemDataAccess", () => ({
  createPlannedItem: vi.fn(),
  listPlannedItems: vi.fn(),
}));

vi.mock("../../services/authenticationService", () => ({
  signOut: vi.fn(),
}));

vi.mock("../../initialization/firebase", () => ({
  authentication: {},
}));

vi.mock("../../initialization/firestore", () => ({
  firestore: {},
}));

const authenticatedUser = {
  uid: "member-456",
  email: "member@example.com",
  getIdToken: vi.fn().mockResolvedValue("test-id-token"),
} as unknown as User;

const household = {
  householdId: "household-123",
  ownerUid: "owner-123",
  role: "member" as const,
};

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuthenticationState).mockReturnValue({
    status: "authenticated",
    user: authenticatedUser,
  });
  vi.mocked(resolveHousehold).mockResolvedValue(household);
  vi.mocked(listPurchases).mockResolvedValue([]);
  vi.mocked(listPlannedItems).mockResolvedValue([]);
  vi.mocked(createPurchase).mockResolvedValue({
    id: "purchase-1",
    itemName: "Milk",
    priceCents: 349,
    store: "Market",
    purchaseDate: "2026-11-14",
  });
});

function renderHouseholdPurchasePage() {
  return render(
    <HouseholdAccessProvider>
      <PurchasePage />
    </HouseholdAccessProvider>,
  );
}

describe("PurchasePage household storage namespace", () => {
  it("loads purchase history and planned items from the household owner's existing namespace", async () => {
    renderHouseholdPurchasePage();

    await waitFor(() => {
      expect(listPurchases).toHaveBeenCalledExactlyOnceWith("owner-123");
      expect(listPlannedItems).toHaveBeenCalledExactlyOnceWith("owner-123");
    });
  });

  it("writes a purchase to the same canonical household namespace", async () => {
    renderHouseholdPurchasePage();

    await screen.findByText("No purchases yet");

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Milk" },
    });
    fireEvent.change(screen.getByLabelText("Price"), {
      target: { value: "3.49" },
    });
    fireEvent.change(screen.getByLabelText("Store"), {
      target: { value: "Market" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save purchase" }));

    await waitFor(() => {
      expect(createPurchase).toHaveBeenCalledExactlyOnceWith(
        "owner-123",
        expect.objectContaining({
          itemName: "Milk",
          priceCents: 349,
          store: "Market",
        }),
      );
    });
  });

  it("writes a shopping-list item to the same canonical household namespace", async () => {
    vi.mocked(listPurchases)
      .mockRejectedValueOnce(new Error("Temporary read failure"))
      .mockResolvedValueOnce([
        {
          id: "purchase-1",
          itemName: "Milk",
          priceCents: 349,
          store: "Market",
          purchaseDate: "2026-11-14",
        },
      ]);

    renderHouseholdPurchasePage();

    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Add Milk to shopping list" }));

    await waitFor(() => {
      expect(createPlannedItem).toHaveBeenCalledExactlyOnceWith("owner-123", {
        itemName: "Milk",
        previousPriceCents: 349,
        previousStore: "Market",
      });
    });
  });
});
