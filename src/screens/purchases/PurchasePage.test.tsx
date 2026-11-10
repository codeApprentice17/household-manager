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
import { listPurchases } from "../../services/purchaseDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";

vi.mock("../../services/purchaseDataAccess", () => ({
  listPurchases: vi.fn(),
}));

vi.mock("../../state/AuthenticationState", () => ({
  useAuthenticationState: vi.fn(),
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

afterEach(cleanup);

beforeEach(() => {
  vi.mocked(useAuthenticationState).mockReturnValue(
    authenticatedState as never,
  );
  vi.mocked(listPurchases).mockReset();
});

describe("PurchasePage", () => {
  it("shows a loading state while purchase history is retrieved", () => {
    vi.mocked(listPurchases).mockReturnValue(new Promise(() => {}) as never);

    render(<PurchasePage />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading purchases");
    expect(listPurchases).toHaveBeenCalledExactlyOnceWith("user-123");
  });

  it("shows an empty-history message when no purchases exist", async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);

    render(<PurchasePage />);

    expect(await screen.findByText("No purchases yet")).toBeInTheDocument();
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
