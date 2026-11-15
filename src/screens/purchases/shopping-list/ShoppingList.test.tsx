// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShoppingList } from "./ShoppingList";

const plannedItems = [
  {
    id: "planned-1",
    itemName: "Milk",
    previousPriceCents: 349,
    previousStore: "Market",
    createdAt: {} as never,
  },
  {
    id: "planned-2",
    itemName: "Bread",
    previousPriceCents: 299,
    previousStore: "Bakery",
    createdAt: {} as never,
  },
];

afterEach(cleanup);

describe("ShoppingList", () => {
  it("renders its loading state in an accessible named region", () => {
    render(
      <ShoppingList
        items={[]}
        status="loading"
        onRetry={vi.fn()}
        onMarkAsPurchased={vi.fn()}
      />,
    );

    expect(screen.getByRole("region", { name: "Shopping List" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading shopping list");
  });

  it("renders an empty state", () => {
    render(<ShoppingList items={[]} status="loaded" onRetry={vi.fn()} onMarkAsPurchased={vi.fn()} />);
    expect(screen.getByText("Your shopping list is empty.")).toBeInTheDocument();
  });

  it("renders each planned item with its snapshot values", () => {
    render(
      <ShoppingList
        items={plannedItems}
        status="loaded"
        onRetry={vi.fn()}
        onMarkAsPurchased={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Milk" })).toBeInTheDocument();
    expect(screen.getByText("Previous price: 3.49")).toBeInTheDocument();
    expect(screen.getByText("Previous store: Market")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Bread" })).toBeInTheDocument();
  });

  it("offers retry when loading fails", () => {
    const onRetry = vi.fn();
    render(
      <ShoppingList
        items={[]}
        status="error"
        onRetry={onRetry}
        onMarkAsPurchased={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't load your shopping list.",
    );
    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalledOnce();
  });
});


describe("ShoppingList completion action", () => {
  it("offers completion for each planned item and identifies the selected item", () => {
    const onMarkAsPurchased = vi.fn();
    render(
      <ShoppingList
        items={plannedItems}
        status="loaded"
        onRetry={vi.fn()}
        onMarkAsPurchased={onMarkAsPurchased}
      />,
    );

    screen.getByRole("button", { name: "Mark Milk as purchased" }).click();
    expect(onMarkAsPurchased).toHaveBeenCalledExactlyOnceWith(plannedItems[0]);
  });
});
