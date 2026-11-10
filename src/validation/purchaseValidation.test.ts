import { describe, expect, it } from "vitest";

import { validatePurchaseInput } from "./purchaseValidation";

describe("validatePurchaseInput", () => {
  it("accepts valid purchase details and converts the price to integer cents", () => {
    expect(
      validatePurchaseInput({
        itemName: "  Milk  ",
        price: "3.49",
        store: "  Market  ",
        purchaseDate: "2026-11-10",
      }),
    ).toEqual({
      valid: true,
      value: {
        itemName: "Milk",
        priceCents: 349,
        store: "Market",
        purchaseDate: "2026-11-10",
      },
    });
  });

  it("rejects missing required fields and a non-positive price", () => {
    expect(
      validatePurchaseInput({
        itemName: " ",
        price: "0",
        store: "",
        purchaseDate: "",
      }),
    ).toEqual({
      valid: false,
      errors: {
        itemName: "Enter an item name.",
        price: "Enter a price greater than zero.",
        store: "Enter a store name.",
        purchaseDate: "Enter a purchase date.",
      },
    });
  });

  it("rejects dates that are not real YYYY-MM-DD calendar dates", () => {
    expect(
      validatePurchaseInput({
        itemName: "Milk",
        price: "3.49",
        store: "Market",
        purchaseDate: "2026-02-30",
      }),
    ).toEqual({
      valid: false,
      errors: { purchaseDate: "Enter a valid purchase date." },
    });
  });

  it("rejects prices with fractions smaller than one cent", () => {
    expect(
      validatePurchaseInput({
        itemName: "Milk",
        price: "3.499",
        store: "Market",
        purchaseDate: "2026-11-10",
      }),
    ).toEqual({
      valid: false,
      errors: { price: "Enter a price greater than zero." },
    });
  });
});
