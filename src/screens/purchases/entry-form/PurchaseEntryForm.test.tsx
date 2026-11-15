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

    expect(onCancelEdit).toHaveBeenCalledOnce();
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


describe("PurchaseEntryForm completion mode", () => {
  it("prefills all planned-item values, defaults the date to today, and permits edits", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    render(
      <PurchaseEntryForm
        initialValues={{ itemName: "Milk", price: "3.49", store: "Market" }}
        mode="completion"
        onSave={onSave}
        onCancelCompletion={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Complete planned item" })).toBeInTheDocument();
    expect(screen.getByLabelText("Item name")).toHaveValue("Milk");
    expect(screen.getByLabelText("Price")).toHaveValue("3.49");
    expect(screen.getByLabelText("Store")).toHaveValue("Market");
    expect(screen.getByLabelText("Purchase date")).toHaveValue(localDate);

    fireEvent.change(screen.getByLabelText("Item name"), { target: { value: "Whole milk" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "4.25" } });
    fireEvent.change(screen.getByLabelText("Store"), { target: { value: "Grocery" } });
    fireEvent.change(screen.getByLabelText("Purchase date"), { target: { value: "2026-11-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Mark as purchased" }));

    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      itemName: "Whole milk",
      priceCents: 425,
      store: "Grocery",
      purchaseDate: "2026-11-13",
    });
  });

  it("cancels completion without saving", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onCancelCompletion = vi.fn();

    render(
      <PurchaseEntryForm
        initialValues={{ itemName: "Milk", price: "3.49", store: "Market" }}
        mode="completion"
        onSave={onSave}
        onCancelCompletion={onCancelCompletion}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancelCompletion).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("prevents duplicate completion submissions while the first save is pending", async () => {
    let resolveSave: (() => void) | undefined;
    const onSave = vi.fn(() => new Promise<void>((resolve) => { resolveSave = resolve; }));

    render(
      <PurchaseEntryForm
        initialValues={{ itemName: "Milk", price: "3.49", store: "Market" }}
        mode="completion"
        onSave={onSave}
        onCancelCompletion={vi.fn()}
      />,
    );

    const submit = screen.getByRole("button", { name: "Mark as purchased" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(onSave).toHaveBeenCalledOnce();
    resolveSave?.();
  });
});
