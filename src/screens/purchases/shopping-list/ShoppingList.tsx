import type { PlannedItem } from "../../../models/PlannedItem";

interface ShoppingListProps {
  items: PlannedItem[];
  status: "loading" | "loaded" | "error";
  onRetry: () => void;
  onMarkAsPurchased: (item: PlannedItem) => void;
  completionDisabled?: boolean;
}

export function ShoppingList({
  items,
  status,
  onRetry,
  onMarkAsPurchased,
  completionDisabled = false,
}: ShoppingListProps) {
  return (
    <section
      aria-labelledby="shopping-list-heading"
      aria-busy={status === "loading"}
      className="surface-card shopping-list"
    >
      <div className="section-heading">
        <div>
          <p className="section-eyebrow">UP NEXT</p>
          <h2 id="shopping-list-heading">Shopping List</h2>
        </div>
      </div>

      {status === "loading" && (
        <p className="feedback feedback--loading" role="status">
          Loading shopping list…
        </p>
      )}

      {status === "error" && (
        <div className="empty-state">
          <p className="feedback feedback--error" role="alert">
            We couldn't load your shopping list.
          </p>
          <button
            className="button button--secondary"
            type="button"
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      )}

      {status === "loaded" && items.length === 0 && (
        <p className="empty-state">Your shopping list is empty.</p>
      )}

      {status === "loaded" && items.length > 0 && (
        <ul className="planned-item-list">
          {items.map((item) => (
            <li className="planned-item-card" key={item.id}>
              <div className="planned-item-card__content">
                <h3 className="planned-item-card__name">{item.itemName}</h3>
                <p className="planned-item-card__meta">
                  Previous price: {(item.previousPriceCents / 100).toFixed(2)}
                </p>
                <p className="planned-item-card__meta">
                  Previous store: {item.previousStore}
                </p>
              </div>
              <div className="planned-item-card__actions">
                <button
                  className="button button--text"
                  type="button"
                  disabled={completionDisabled}
                  onClick={() => onMarkAsPurchased(item)}
                  aria-label={`Mark ${item.itemName} as purchased`}
                >
                  Mark as purchased
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
