// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Purchase } from "../../../models/Purchase";
import { PurchaseEntryForm } from "./PurchaseEntryForm";

const existingPurchase: Purchase = {
  id: "purchase-1",
  itemName: "Milk",
  priceCents: 349,
  store: "Market",
  purchaseDate: "2026-11-10",
};

afterEach(() => {
  cleanup();
});

describe("PurchaseEntryForm edit mode", () => {
  it("loads the selected purchase into the form and identifies edit mode", () => {
    render(
      <PurchaseEntryForm
        purchase={existingPurchase}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onCancelEdit={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Edit purchase" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("Milk");
    expect(screen.getByLabelText("Price")).toHaveValue("3.49");
    expect(screen.getByLabelText("Store")).toHaveValue("Market");
    expect(screen.getByLabelText("Purchase date")).toHaveValue("2026-11-10");
    expect(
      screen.getByRole("button", { name: "Save changes" }),
    ).toBeInTheDocument();
  });

  it("allows the user to cancel edit without saving", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onCancelEdit = vi.fn();

    render(
      <PurchaseEntryForm
        purchase={existingPurchase}
        onSave={onSave}
        onCancelEdit={onCancelEdit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));

    expect(onCancelEdit).toHaveBeenCalledExactlyOnceWith();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("reuses purchase validation when editing an existing purchase", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <PurchaseEntryForm
        purchase={existingPurchase}
        onSave={onSave}
        onCancelEdit={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: " " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Enter an item name.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});
