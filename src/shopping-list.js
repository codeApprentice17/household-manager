export const VALID_STORES = ["Costco", "Aldi", "Walmart", "Trader Joe's"];

// The first category is the default
export const CATEGORIES = ["Grocery", "Auto", "Dining out", "Home", "Medical", "Utilities", "Other"];

export function createItem(text, quantity = 1, store = "", id = crypto.randomUUID(), price = "", brand = "", category = CATEGORIES[0]) {
  const name = text.trim();
  const qty = Number(quantity);

  if (!name) {
    throw new Error("Item name cannot be empty.");
  }

  if (!Number.isInteger(qty) || qty < 1) {
    throw new Error("Quantity must be a positive integer.");
  }

  // Store is optional, but a given store must be a known one
  if (store && !VALID_STORES.includes(store)) {
    throw new Error(`Store must be one of: ${VALID_STORES.join(", ")}.`);
  }

  const item = { id, name, completed: false, quantity: qty, store };
  const priceText = String(price).trim();

  // Price is optional; items without one have no price property
  if (priceText) {
    if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(priceText)) {
      throw new Error("Price must be zero or more, with at most two decimal places.");
    }
    item.price = Number(priceText);
  }

  // Brand is optional; items without one have no brand property
  const brandName = String(brand).trim();
  if (brandName) {
    item.brand = brandName;
  }

  if (!CATEGORIES.includes(category)) {
    throw new Error(`Category must be one of: ${CATEGORIES.join(", ")}.`);
  }
  // Like items saved before categories existed, a Grocery item has no category property
  if (category !== CATEGORIES[0]) {
    item.category = category;
  }

  return item;
}

export function toggleItem(items, id) {
  return items.map((item) =>
    item.id === id ? { ...item, completed: !item.completed } : item
  );
}

// Moves completed items off the list and onto the front of the purchase history
export function purchaseCompleted(items, history, purchasedAt = new Date().toISOString()) {
  const purchased = items
    .filter((item) => item.completed)
    .map(({ completed, ...details }) => ({ ...details, purchasedAt }));

  return {
    items: items.filter((item) => !item.completed),
    history: [...purchased, ...history]
  };
}

// The most recent purchase of each item name, ignoring case and outer spaces
export function latestPurchases(history) {
  const latest = new Map();
  const newestFirst = [...history].sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));

  for (const entry of newestFirst) {
    const key = entry.name.trim().toLowerCase();
    if (!latest.has(key)) {
      latest.set(key, entry);
    }
  }

  return latest;
}

// Unit price times quantity, worked in cents to avoid rounding drift
export function totalPrice({ price, quantity = 1 }) {
  return typeof price === "number" ? (Math.round(price * 100) * quantity) / 100 : undefined;
}
