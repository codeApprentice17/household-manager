import { PRICE_PATTERN } from "./format.js";

// The stores named on these entries, once each whatever the capitals, in alphabetical order
export function knownStores(entries) {
  const stores = new Map();
  for (const { store } of entries) {
    const key = store?.toLowerCase();
    if (key && !stores.has(key)) {
      stores.set(key, store);
    }
  }
  return [...stores.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

// A store typed again keeps the spelling it already has
export function matchStore(typed, stores) {
  const name = typed.trim();
  return stores.find((store) => store.toLowerCase() === name.toLowerCase()) ?? name;
}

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

  // Store is optional
  const item = { id, name, completed: false, quantity: qty, store: String(store ?? "").trim() };
  const priceText = String(price).trim();

  // Price is optional; items without one have no price property
  if (priceText) {
    if (!PRICE_PATTERN.test(priceText)) {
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

// The local calendar day of a timestamp, as a date input writes it (YYYY-MM-DD)
export function localDay(isoDate) {
  const date = new Date(isoDate);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// An entry matches the ticked boxes if it has any one of those categories or stores
// (a store of "" means "no store"). Search text and dates then narrow the result.
export function filterHistory(history, { text = "", categories = [], stores = [], from, to, noPrice = false } = {}) {
  const needle = text.trim().toLowerCase();
  const noneTicked = categories.length === 0 && stores.length === 0;
  const wanted = stores.map((store) => store.toLowerCase());

  return history.filter((entry) =>
    (noneTicked ||
      categories.includes(entry.category ?? CATEGORIES[0]) ||
      wanted.includes((entry.store ?? "").toLowerCase())) &&
    (!needle || `${entry.name}\n${entry.brand ?? ""}`.toLowerCase().includes(needle)) &&
    (!from || localDay(entry.purchasedAt) >= from) &&
    (!to || localDay(entry.purchasedAt) <= to) &&
    (!noPrice || typeof entry.price !== "number")
  );
}

const SORT_VALUES = {
  name: (entry) => entry.name,
  brand: (entry) => entry.brand,
  category: (entry) => entry.category ?? CATEGORIES[0],
  quantity: (entry) => entry.quantity ?? 1,
  store: (entry) => entry.store,
  total: (entry) => totalPrice(entry),
  purchasedAt: (entry) => entry.purchasedAt
};

// Entries with nothing in the sorted column go last in both directions; ties are latest first
export function sortHistory(history, key = "purchasedAt", direction = "descending") {
  const value = SORT_VALUES[key];
  const sign = direction === "ascending" ? 1 : -1;
  const missing = (v) => v === undefined || v === "";
  const compare = (a, b) =>
    typeof a === "number" ? a - b : String(a).localeCompare(String(b), undefined, { sensitivity: "base" });

  return [...history].sort((first, second) => {
    const a = value(first);
    const b = value(second);
    const order = missing(a) || missing(b) ? missing(a) - missing(b) : sign * compare(a, b);
    return order || String(second.purchasedAt).localeCompare(String(first.purchasedAt));
  });
}

// Shopping list items for the names not on it yet: one of each, with the brand, store and price of
// its last purchase
export function itemsToBuy(names, list, history) {
  const listed = new Set(list.map((item) => item.name.trim().toLowerCase()));
  const last = latestPurchases(history);
  const items = [];
  for (const name of names) {
    const key = name.trim().toLowerCase();
    if (!listed.has(key)) {
      listed.add(key);
      const previous = last.get(key);
      items.push(createItem(name, 1, previous?.store, undefined, previous?.price ?? "", previous?.brand));
    }
  }
  return items;
}

// What a category picker offers, as [value, text] pairs
export const CATEGORY_CHOICES = CATEGORIES.map((category) => [category, category]);
