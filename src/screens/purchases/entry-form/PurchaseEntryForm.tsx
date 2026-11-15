import { useState, type FormEvent } from "react";

import type { Purchase } from "../../../models/Purchase";

import {
  validatePurchaseInput,
  type PurchaseInput,
  type ValidPurchase,
} from "../../../validation/purchaseValidation";

interface PurchaseEntryFormProps {
  onSave: (purchase: ValidPurchase) => Promise<void>;
  purchase?: Purchase;
  initialValues?: Pick<PurchaseInput, "itemName" | "price" | "store">;
  mode?: "create" | "completion";
  onCancelEdit?: () => void;
  onCancelCompletion?: () => void;
}

function getLocalCalendarDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function createEmptyPurchaseInput(): PurchaseInput {
  return {
    itemName: "",
    price: "",
    store: "",
    purchaseDate: getLocalCalendarDate(),
  };
}

function createPurchaseInput(
  purchase?: Purchase,
  initialValues?: Pick<PurchaseInput, "itemName" | "price" | "store">,
): PurchaseInput {
  if (purchase) {
    return {
      itemName: purchase.itemName,
      price: (purchase.priceCents / 100).toFixed(2),
      store: purchase.store,
      purchaseDate: purchase.purchaseDate,
    };
  }

  return {
    ...createEmptyPurchaseInput(),
    ...initialValues,
  };
}

export function PurchaseEntryForm({
  onSave,
  purchase,
  initialValues,
  mode = "create",
  onCancelEdit,
  onCancelCompletion,
}: PurchaseEntryFormProps) {
  const isEditing = purchase !== undefined;
  const isCompleting = mode === "completion";
  const [input, setInput] = useState<PurchaseInput>(() =>
    createPurchaseInput(purchase, initialValues),
  );
  const [errors, setErrors] = useState<
    Partial<Record<keyof PurchaseInput, string>>
  >({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function updateField(field: keyof PurchaseInput, value: string) {
    setInput((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSaving) return;

    const result = validatePurchaseInput(input);
    if (!result.valid) {
      setErrors(result.errors);
      setSaveError(null);
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      await onSave(result.value);
      setInput(createEmptyPurchaseInput());
      setErrors({});
    } catch {
      setSaveError(
        "We couldn't save your purchase. Your entries are still here.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="purchase-entry-heading"
      className="surface-card purchase-entry"
    >
      <h2 id="purchase-entry-heading">
        {isEditing
          ? "Edit purchase"
          : isCompleting
            ? "Complete planned item"
            : "Add a purchase"}
      </h2>
      <form
        className="purchase-entry__form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div>
          <label htmlFor="purchase-item-name">Item name</label>
          <input
            autoComplete="off"
            disabled={isSaving}
            id="purchase-item-name"
            name="itemName"
            onChange={(event) => updateField("itemName", event.target.value)}
            required
            value={input.itemName}
          />
          {errors.itemName && <p>{errors.itemName}</p>}
        </div>

        <div>
          <label htmlFor="purchase-price">Price</label>
          <input
            disabled={isSaving}
            id="purchase-price"
            inputMode="decimal"
            name="price"
            onChange={(event) => updateField("price", event.target.value)}
            required
            type="text"
            min="0.01"
            step="0.01"
            value={input.price}
          />
          {errors.price && <p>{errors.price}</p>}
        </div>

        <div>
          <label htmlFor="purchase-store">Store</label>
          <input
            autoComplete="organization"
            disabled={isSaving}
            id="purchase-store"
            name="store"
            onChange={(event) => updateField("store", event.target.value)}
            required
            value={input.store}
          />
          {errors.store && <p>{errors.store}</p>}
        </div>

        <div>
          <label htmlFor="purchase-date">Purchase date</label>
          <input
            disabled={isSaving}
            id="purchase-date"
            name="purchaseDate"
            onChange={(event) => updateField("purchaseDate", event.target.value)}
            required
            type="date"
            value={input.purchaseDate}
          />
          {errors.purchaseDate && <p>{errors.purchaseDate}</p>}
        </div>

        {saveError && (
          <p className="feedback feedback--error" role="alert">
            {saveError}
          </p>
        )}

        <button
          className="button button--primary"
          disabled={isSaving}
          type="submit"
        >
          {isSaving
            ? isEditing
              ? "Saving changes…"
              : "Saving purchase…"
            : isEditing
              ? "Save changes"
              : isCompleting
                ? "Mark as purchased"
                : "Save purchase"}
        </button>
        {isEditing && onCancelEdit && (
          <button
            className="button button--secondary"
            disabled={isSaving}
            onClick={onCancelEdit}
            type="button"
          >
            Cancel edit
          </button>
        )}
        {isCompleting && onCancelCompletion && (
          <button
            className="button button--secondary"
            disabled={isSaving}
            onClick={onCancelCompletion}
            type="button"
          >
            Cancel
          </button>
        )}
      </form>
    </section>
  );
}
