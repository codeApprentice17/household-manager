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
  _input: PurchaseInput,
): PurchaseValidationResult {
  return {
    valid: false,
    errors: {},
  };
}
