// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PurchasePage } from "./PurchasePage";
import {
  completePlannedItemPurchase,
  createPurchase,
  deletePurchase,
  listPurchases,
  updatePurchase,
} from "../../services/purchaseDataAccess";
import {
  createPlannedItem,
  listPlannedItems,
} from "../../services/plannedItemDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";
import { useHouseholdAccess } from "../../state/HouseholdAccessState";
import { signOut } from "../../services/authenticationService";
import { authentication } from "../../initialization/firebase";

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

vi.mock("../../state/AuthenticationState", () => ({
  useAuthenticationState: vi.fn(),
}));

vi.mock("../../state/HouseholdAccessState", () => ({
  useHouseholdAccess: vi.fn(),
}));

vi.mock("../household/HouseholdPanel", () => ({ HouseholdPanel: () => null }));

vi.mock("../../services/authenticationService", () => ({
  signOut: vi.fn(),
}));

vi.mock("../../initialization/firebase", () => ({
  authentication: {},
}));

vi.mock("../../initialization/firestore", () => ({
  firestore: {},
}));

const authenticatedState = {
  status: "authenticated",
  user: { uid: "user-123" },
};

const savedPlannedItem = {
  id: "planned-1",
  itemName: "Milk",
  previousPriceCents: 349,
  previousStore: "Market",
  createdAt: {} as never,
};

const savedPurchase = {
  id: "purchase-1",
  itemName: "Milk",
  priceCents: 349,
  store: "Market",
  purchaseDate: "2026-11-10",
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.mocked(useAuthenticationState).mockReturnValue(
    authenticatedState as never,
  );
  vi.mocked(useHouseholdAccess).mockReturnValue({
    state: {
      status: "ready",
      userId: "user-123",
      household: { householdId: "household-1", ownerUid: "user-123", role: "owner" },
    },
    retry: vi.fn(),
  } as never);
  vi.mocked(listPurchases).mockReset();
  vi.mocked(completePlannedItemPurchase).mockReset();
  vi.mocked(createPurchase).mockReset();
  vi.mocked(deletePurchase).mockReset();
  vi.mocked(updatePurchase).mockReset();
  vi.mocked(listPlannedItems).mockReset();
  vi.mocked(createPlannedItem).mockReset();
  vi.mocked(listPlannedItems).mockResolvedValue([]);
  vi.mocked(createPurchase).mockResolvedValue(savedPurchase);
});

describe("PurchasePage", () => {
  it("exposes the purchase screen through a banner and named content regions", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);

    render(<PurchasePage />);

    const banner = screen.getByRole("banner");
    expect(
      within(banner).getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Add a purchase" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Purchase history" }),
    ).toBeInTheDocument();
  });

  it("signs out the authenticated user when requested", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(signOut).mockResolvedValue();

    render(<PurchasePage />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOut).toHaveBeenCalledExactlyOnceWith(authentication);
    });
  });

  it("uses the authentication instance supplied by the application", async () => {
    const customAuthentication = { name: "injected-auth" } as never;
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(signOut).mockResolvedValue();

    render(<PurchasePage authentication={customAuthentication} />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOut).toHaveBeenCalledExactlyOnceWith(customAuthentication);
    });
  });

  it("reports a sign-out failure without hiding the purchase screen", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(signOut).mockRejectedValue(new Error("Auth is unavailable"));

    render(<PurchasePage />);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't sign you out. Please try again.",
    );
    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
  });

  it("shows the entry form with today's local date while history is loading", () => {
    vi.mocked(listPurchases).mockReturnValue(new Promise(() => {}) as never);

    render(<PurchasePage />);

    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toBeInTheDocument();
    expect(screen.getByLabelText("Price")).toBeInTheDocument();
    expect(screen.getByLabelText("Store")).toBeInTheDocument();
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    expect(screen.getByLabelText("Purchase date")).toHaveValue(localDate);
    expect(screen.getByText("Loading purchases…")).toBeInTheDocument();
  });

  it("keeps the entry form visible when history is empty", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);

    render(<PurchasePage />);

    expect(await screen.findByText("No purchases yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toBeInTheDocument();
  });

  it("displays each saved purchase and its approved fields", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);

    render(<PurchasePage />);

    expect(
      await screen.findByRole("heading", { name: "Milk" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Price: 3.49")).toBeInTheDocument();
    expect(screen.getByText("Store: Market")).toBeInTheDocument();
    expect(screen.getByText("Date: 2026-11-10")).toBeInTheDocument();
  });

  it("filters purchase history by a case-insensitive item-name substring", async () => {
    const breadPurchase = {
      ...savedPurchase,
      id: "purchase-bread",
      itemName: "Whole Grain Bread",
      store: "Bakery",
    };
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase, breadPurchase]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Whole Grain Bread" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search purchase history" }), {
      target: { value: "  mILk " },
    });

    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Whole Grain Bread" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Milk to shopping list" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Whole Grain Bread to shopping list" })).not.toBeInTheDocument();
  });

  it("shows a clear empty-result message when no purchase matches the search", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search purchase history" }), {
      target: { value: "bread" },
    });

    expect(screen.getByText('No purchases match "bread".')).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Milk" })).not.toBeInTheDocument();
  });

  it("validates required fields and positive price before saving", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);

    render(<PurchasePage />);

    fireEvent.click(screen.getByRole("button", { name: "Save purchase" }));

    expect(await screen.findByText("Enter an item name.")).toBeInTheDocument();
    expect(screen.getByText("Enter a price greater than zero.")).toBeInTheDocument();
    expect(screen.getByText("Enter a store name.")).toBeInTheDocument();
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it("saves a valid purchase, sorts history, and clears the form without re-fetching", async () => {
    const olderPurchase = {
      ...savedPurchase,
      id: "purchase-older",
      itemName: "Bread",
      purchaseDate: "2026-11-07",
    };
    vi.mocked(listPurchases).mockResolvedValue([olderPurchase]);
    vi.mocked(createPurchase).mockImplementation(async (_userId, purchase) => ({
      id: "purchase-created",
      ...purchase,
    }));
    render(<PurchasePage />);

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "  Milk  " },
    });
    fireEvent.change(screen.getByLabelText("Price"), {
      target: { value: "3.49" },
    });
    fireEvent.change(screen.getByLabelText("Store"), {
      target: { value: "  Market  " },
    });
    fireEvent.change(screen.getByLabelText("Purchase date"), {
      target: { value: "2026-11-08" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save purchase" }));

    await waitFor(() => {
      expect(createPurchase).toHaveBeenCalledExactlyOnceWith("user-123", {
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-08",
      });
    });
    expect(await screen.findByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Milk", "Bread"]);
    expect(listPurchases).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Item name")).toHaveValue("");
    expect(screen.getByLabelText("Price")).toHaveValue("");
    expect(screen.getByLabelText("Store")).toHaveValue("");
  });

  it("retains entered values and displays an error when saving fails", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(createPurchase).mockRejectedValue(new Error("Firestore is unavailable"));
    render(<PurchasePage />);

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

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save your purchase. Your entries are still here.",
    );
    expect(screen.getByLabelText("Item name")).toHaveValue("Milk");
    expect(screen.getByLabelText("Price")).toHaveValue("3.49");
    expect(screen.getByLabelText("Store")).toHaveValue("Market");
  });

  it("shows a retrieval error and lets the user retry", async () => {
    vi.mocked(listPurchases)
      .mockRejectedValueOnce(new Error("Firestore is unavailable"))
      .mockResolvedValueOnce([]);

    render(<PurchasePage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't load your purchases.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(listPurchases).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("No purchases yet")).toBeInTheDocument();
  });

  it("loads an existing purchase into edit mode and supports cancel", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Edit Milk" }));

    expect(
      screen.getByRole("heading", { name: "Edit purchase" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("Milk");
    expect(screen.getByLabelText("Price")).toHaveValue("3.49");

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Changed milk" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));

    expect(
      screen.getByRole("heading", { name: "Add a purchase" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("");
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(updatePurchase).not.toHaveBeenCalled();
  });

  it("updates the selected purchase and re-sorts history after persistence succeeds", async () => {
    const olderPurchase = {
      ...savedPurchase,
      id: "purchase-older",
      itemName: "Bread",
      purchaseDate: "2026-11-08",
    };
    const updatedPurchase = {
      ...savedPurchase,
      itemName: "Whole milk",
      purchaseDate: "2026-11-12",
    };
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase, olderPurchase]);
    vi.mocked(updatePurchase).mockResolvedValue(updatedPurchase);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Edit Milk" }));
    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Whole milk" },
    });
    fireEvent.change(screen.getByLabelText("Purchase date"), {
      target: { value: "2026-11-12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updatePurchase).toHaveBeenCalledExactlyOnceWith("user-123", "purchase-1", {
        itemName: "Whole milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-12",
      });
    });
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Whole milk",
      "Bread",
    ]);
    expect(screen.getByRole("heading", { name: "Add a purchase" })).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("");
    expect(listPurchases).toHaveBeenCalledTimes(1);
  });

  it("retains edit values and the saved purchase when an update fails", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(updatePurchase).mockRejectedValue(new Error("Firestore is unavailable"));

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Edit Milk" }));
    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Whole milk" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save your purchase. Your entries are still here.",
    );
    expect(screen.getByLabelText("Item name")).toHaveValue("Whole milk");
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
  });

  it("asks for confirmation before deleting a purchase and keeps it when canceled", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Milk" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Milk");
    expect(dialog).toHaveTextContent("permanent");

    fireEvent.click(
      screen.getByRole("button", { name: "Cancel deletion" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(deletePurchase).not.toHaveBeenCalled();
  });

  it("deletes the confirmed purchase from history only after persistence succeeds", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(deletePurchase).mockResolvedValue(undefined);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Milk" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete purchase" }));

    await waitFor(() => {
      expect(deletePurchase).toHaveBeenCalledExactlyOnceWith(
        "user-123",
        "purchase-1",
      );
    });
    expect(await screen.findByText("No purchases yet")).toBeInTheDocument();
  });

  it("keeps the purchase in history and reports an error when deletion fails", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(deletePurchase).mockRejectedValue(new Error("Firestore is unavailable"));

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Milk" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete purchase" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't delete your purchase. Please try again.",
    );
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
  });


  it("moves focus into the delete dialog and lets Escape cancel it", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Milk" }));

    const dialog = screen.getByRole("dialog");
    const cancelButton = screen.getByRole("button", { name: "Cancel deletion" });
    expect(cancelButton).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(deletePurchase).not.toHaveBeenCalled();
  });


  it("loads planned items for the authenticated user and displays their snapshot values", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(listPlannedItems).mockResolvedValue([savedPlannedItem]);

    render(<PurchasePage />);

    expect(listPlannedItems).toHaveBeenCalledExactlyOnceWith("user-123");
    expect(await screen.findByText("Previous price: 3.49")).toBeInTheDocument();
    expect(screen.getByText("Previous store: Market")).toBeInTheDocument();
  });

  it("adds a historical purchase as a planned-item snapshot without changing purchase history", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(createPlannedItem).mockResolvedValue(undefined);
    vi.mocked(listPlannedItems)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([savedPlannedItem]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Add Milk to shopping list" }));

    await waitFor(() => {
      expect(createPlannedItem).toHaveBeenCalledExactlyOnceWith("user-123", {
        itemName: "Milk",
        previousPriceCents: 349,
        previousStore: "Market",
      });
    });
    expect(await screen.findByText("Previous price: 3.49")).toBeInTheDocument();
    expect(screen.getByText("Price: 3.49")).toBeInTheDocument();
  });

  it("reports a planned-item creation failure without changing purchase history", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(createPlannedItem).mockRejectedValue(new Error("Firestore unavailable"));
    vi.mocked(listPlannedItems).mockResolvedValue([]);

    render(<PurchasePage />);

    await screen.findByRole("heading", { name: "Milk" });
    fireEvent.click(screen.getByRole("button", { name: "Add Milk to shopping list" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't add this item to your shopping list. Please try again.",
    );
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
  });

});


describe("planned-item completion", () => {
  it("prefills the existing purchase form and cancellation preserves both collections", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(listPlannedItems).mockResolvedValue([savedPlannedItem]);

    render(<PurchasePage />);

    fireEvent.click(await screen.findByRole("button", { name: "Mark Milk as purchased" }));
    expect(screen.getByRole("heading", { name: "Complete planned item" })).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("Milk");
    expect(screen.getByLabelText("Price")).toHaveValue("3.49");
    expect(screen.getByLabelText("Store")).toHaveValue("Market");
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    expect(screen.getByLabelText("Purchase date")).toHaveValue(localDate);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Shopping List" })).toContainElement(
      screen.getByRole("heading", { name: "Milk" }).closest("li")!,
    );
    expect(completePlannedItemPurchase).not.toHaveBeenCalled();
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it("saves edited values atomically and updates both displayed collections after success", async () => {
    const completedPurchase = {
      id: "purchase-completed",
      itemName: "Whole milk",
      priceCents: 425,
      store: "Grocery",
      purchaseDate: "2026-11-13",
    };
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(listPlannedItems).mockResolvedValue([savedPlannedItem]);
    vi.mocked(completePlannedItemPurchase).mockResolvedValue(completedPurchase);

    render(<PurchasePage />);

    fireEvent.click(await screen.findByRole("button", { name: "Mark Milk as purchased" }));
    fireEvent.change(screen.getByLabelText("Item name"), { target: { value: "Whole milk" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "4.25" } });
    fireEvent.change(screen.getByLabelText("Store"), { target: { value: "Grocery" } });
    fireEvent.change(screen.getByLabelText("Purchase date"), { target: { value: "2026-11-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Mark as purchased" }));

    await waitFor(() => {
      expect(completePlannedItemPurchase).toHaveBeenCalledExactlyOnceWith(
        "user-123",
        "planned-1",
        {
          itemName: "Whole milk",
          priceCents: 425,
          store: "Grocery",
          purchaseDate: "2026-11-13",
        },
      );
    });
    expect(await screen.findByRole("heading", { name: "Whole milk" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark Milk as purchased" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Purchase history" })).toContainElement(
      screen.getByRole("heading", { name: "Whole milk" }).closest("li")!,
    );
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it("retains the planned item and every entered value when completion fails", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    vi.mocked(listPlannedItems).mockResolvedValue([savedPlannedItem]);
    vi.mocked(completePlannedItemPurchase).mockRejectedValue(new Error("Firestore unavailable"));

    render(<PurchasePage />);

    fireEvent.click(await screen.findByRole("button", { name: "Mark Milk as purchased" }));
    fireEvent.change(screen.getByLabelText("Item name"), { target: { value: "Whole milk" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "4.25" } });
    fireEvent.change(screen.getByLabelText("Store"), { target: { value: "Grocery" } });
    fireEvent.change(screen.getByLabelText("Purchase date"), { target: { value: "2026-11-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Mark as purchased" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your entries are still here.");
    expect(screen.getByLabelText("Item name")).toHaveValue("Whole milk");
    expect(screen.getByLabelText("Price")).toHaveValue("4.25");
    expect(screen.getByLabelText("Store")).toHaveValue("Grocery");
    expect(screen.getByLabelText("Purchase date")).toHaveValue("2026-11-13");
    expect(screen.getByRole("button", { name: "Mark Milk as purchased" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Whole milk" })).not.toBeInTheDocument();
  });
});


  it("prevents switching to another planned item or purchase action while completion is saving", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(listPlannedItems).mockResolvedValue([
      savedPlannedItem,
      { ...savedPlannedItem, id: "planned-2", itemName: "Bread" },
    ]);
    vi.mocked(completePlannedItemPurchase).mockReturnValue(new Promise(() => {}) as never);

    render(<PurchasePage />);

    fireEvent.click(await screen.findByRole("button", { name: "Mark Milk as purchased" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark as purchased" }));

    expect(screen.getByRole("button", { name: "Mark Bread as purchased" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Edit Milk" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete Milk" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add Milk to shopping list" })).toBeDisabled();
  });


  it("switches from completion to purchase editing without completing the planned item", async () => {
    vi.mocked(listPurchases).mockResolvedValue([savedPurchase]);
    vi.mocked(listPlannedItems).mockResolvedValue([savedPlannedItem]);
    vi.mocked(updatePurchase).mockResolvedValue({
      ...savedPurchase,
      itemName: "Whole milk",
    });

    render(<PurchasePage />);

    fireEvent.click(await screen.findByRole("button", { name: "Mark Milk as purchased" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Milk" }));
    expect(screen.getByRole("heading", { name: "Edit purchase" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Item name"), { target: { value: "Whole milk" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updatePurchase).toHaveBeenCalledExactlyOnceWith("user-123", "purchase-1", {
        itemName: "Whole milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      });
    });
    expect(completePlannedItemPurchase).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Mark Milk as purchased" })).toBeInTheDocument();
  });
