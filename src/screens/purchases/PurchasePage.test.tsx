// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PurchasePage } from "./PurchasePage";
import {
  createPurchase,
  listPurchases,
} from "../../services/purchaseDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";
import { signOut } from "../../services/authenticationService";
import { authentication } from "../../initialization/firebase";

vi.mock("../../services/purchaseDataAccess", () => ({
  createPurchase: vi.fn(),
  listPurchases: vi.fn(),
}));

vi.mock("../../state/AuthenticationState", () => ({
  useAuthenticationState: vi.fn(),
}));

vi.mock("../../services/authenticationService", () => ({
  signOut: vi.fn(),
}));

vi.mock("../../initialization/firebase", () => ({
  authentication: {},
}));

const authenticatedState = {
  status: "authenticated",
  user: { uid: "user-123" },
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
  vi.mocked(listPurchases).mockReset();
  vi.mocked(createPurchase).mockReset();
  vi.mocked(createPurchase).mockResolvedValue(savedPurchase);
});

describe("PurchasePage", () => {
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
    expect(screen.getByRole("status")).toHaveTextContent("Loading purchases");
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
});
