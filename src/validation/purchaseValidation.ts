export interface PurchaseInput {
  itemName: string;
  price: string;
  store: string;
  purchaseDate: string;
}

export interface ValidPurchase {
  itemName: string;
  priceCents: number;
  store: string;
  purchaseDate: string;
}

export type PurchaseValidationResult =
  | { valid: true; value: ValidPurchase }
  | {
      valid: false;
      errors: Partial<Record<keyof PurchaseInput, string>>;
    };

export function validatePurchaseInput(
  input: PurchaseInput,
): PurchaseValidationResult {
  const itemName = input.itemName.trim();
  const store = input.store.trim();
  const priceText = input.price.trim();
  const purchaseDate = input.purchaseDate.trim();
  const errors: Partial<Record<keyof PurchaseInput, string>> = {};

  if (!itemName) errors.itemName = "Enter an item name.";
  if (!store) errors.store = "Enter a store name.";

  if (!purchaseDate) {
    errors.purchaseDate = "Enter a purchase date.";
  } else {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parsedDate = new Date(`${purchaseDate}T00:00:00.000Z`);
    const isValidDate =
      datePattern.test(purchaseDate) &&
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === purchaseDate;

    if (!isValidDate) {
      errors.purchaseDate = "Enter a valid purchase date.";
    }
  }

  const priceMatch = /^(\d+)(?:\.(\d{1,2}))?$/.exec(priceText);
  const priceCents = priceMatch
    ? Number(priceMatch[1]) * 100 + Number((priceMatch[2] ?? "").padEnd(2, "0"))
    : 0;

  if (!priceMatch || !Number.isSafeInteger(priceCents) || priceCents <= 0) {
    errors.price = "Enter a price greater than zero.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      itemName,
      priceCents,
      store,
      purchaseDate,
    },
  };
}
