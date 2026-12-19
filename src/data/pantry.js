// What is in the house. Grocery purchases in the history show up here by themselves, so they need no
// copying over. All that is saved is what the user has said about an item: how many are left, a name or
// brand of their own, or that it is not wanted, and which purchases had been made at that point.
// An item added by hand is just such a record with no purchases behind it.
// An expiry date belongs to the stock in the house, so it is dropped once that runs out.
import { CATEGORIES, localDay } from "./shopping-list.js";

// One pantry item per name, ignoring case and outer spaces. Encoded so that it can name a cloud document.
const pantryId = (name) => `item-${encodeURIComponent(name.trim().toLowerCase())}`;

const amount = (purchases) => purchases.reduce((sum, entry) => sum + (entry.quantity ?? 1), 0);

// Which item a name belongs to: a renamed item also takes purchases made under its new name
function idFinder(records) {
  const renamed = new Set();
  const aliases = new Map();
  for (const record of records) {
    if (record.name && pantryId(record.name) !== record.id) {
      renamed.add(record.id);
      aliases.set(pantryId(record.name), record.id);
    }
  }
  return (name) => {
    const own = pantryId(name);
    // An item that was itself renamed still takes purchases made under its old name
    return renamed.has(own) ? own : aliases.get(own) ?? own;
  };
}

// The grocery purchases of each item, newest first
function groupPurchases(history, idFor) {
  const groups = new Map();
  const newestFirst = history
    .filter((entry) => (entry.category ?? CATEGORIES[0]) === CATEGORIES[0])
    .sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
  for (const entry of newestFirst) {
    const id = idFor(entry.name);
    groups.set(id, [...(groups.get(id) ?? []), entry]);
  }
  return groups;
}

export function pantryItems(history, records) {
  const groups = groupPurchases(history, idFinder(records));
  const saved = new Map(records.map((record) => [record.id, record]));
  const items = [];
  for (const id of new Set([...groups.keys(), ...saved.keys()])) {
    const purchases = groups.get(id) ?? [];
    const record = saved.get(id);
    const counted = new Set(record?.counted);
    const since = purchases.filter((entry) => !counted.has(entry.id));
    // A removed item comes back when it is bought again
    if (record?.removed && since.length === 0) {
      continue;
    }
    const name = record?.name ?? purchases[0]?.name;
    // What is left of a record whose purchases have all left the history
    if (!name) {
      continue;
    }
    const quantity = (record?.removed ? 0 : record?.quantity ?? 0) + amount(since);
    items.push({
      expires: quantity > 0 && !record?.removed ? record?.expires ?? "" : "",
      id,
      name,
      addedBy: record?.addedBy ?? "",
      brand: record?.brand ?? purchases[0]?.brand ?? "",
      nutrition: record?.nutrition ?? null,
      servingSize: record?.servingSize ?? "",
      barcode: record?.barcode ?? purchases.find((entry) => entry.barcode)?.barcode ?? "",
      quantity,
      lastBought: purchases[0]?.purchasedAt,
      purchaseIds: purchases.map((entry) => entry.id)
    });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

// The names of what is in the house. Used-up items are not.
export const stockedNames = (history, records) =>
  pantryItems(history, records)
    .filter((item) => item.quantity > 0)
    .map((item) => item.name);

// The records with one item's record replaced, keeping any name and brand the user gave it
function withRecord(records, id, changes) {
  const { removed, ...previous } = records.find((record) => record.id === id) ?? {};
  const next = { ...previous, id, ...changes };
  // The cloud does not take empty values, so there is either a date or no field at all
  if (!next.expires || next.quantity === 0) {
    delete next.expires;
  }
  for (const field of ["nutrition", "servingSize"]) {
    if (!next[field]) {
      delete next[field];
    }
  }
  return [...records.filter((record) => record.id !== id), next];
}

// The records with one item now counted as "quantity"
export function countItem(records, item, quantity) {
  return withRecord(records, item.id, { quantity, counted: item.purchaseIds });
}

export function removeItems(records, items) {
  return items.reduce(
    (result, item) =>
      // With no purchases behind it there is nothing that would show it again
      item.purchaseIds.length === 0
        ? result.filter((record) => record.id !== item.id)
        : withRecord(result, item.id, { quantity: 0, counted: item.purchaseIds, removed: true }),
    records
  );
}

// Adding something already there adds to its count. Returns the new records and the name it went under.
export function addItem(history, records, { name, brand, quantity, expires = "", addedBy = "", barcode = "", nutrition = null, servingSize = "" }) {
  const idFor = idFinder(records);
  const id = idFor(name);
  const details = { ...(brand.trim() ? { brand: brand.trim() } : {}), ...(barcode ? { barcode } : {}),
    ...(nutrition ? { nutrition } : {}), ...(servingSize.trim() ? { servingSize: servingSize.trim() } : {}) };
  const existing = pantryItems(history, records).find((item) => item.id === id);
  if (existing) {
    // With two lots in the house, the one that goes off first is the one to watch
    const soonest = [existing.expires, expires].filter(Boolean).sort()[0];
    return {
      name: existing.name,
      existed: true,
      records: withRecord(records, id, { quantity: existing.quantity + quantity, counted: existing.purchaseIds, expires: soonest, ...details })
    };
  }
  const counted = (groupPurchases(history, idFor).get(id) ?? []).map((entry) => entry.id);
  return {
    name: name.trim(),
    existed: false,
    records: withRecord(records, id, { name: name.trim(), quantity, counted, expires, ...details, ...(addedBy ? { addedBy } : {}) })
  };
}

export function editItem(history, records, item, { name, brand, quantity, expires = item.expires, barcode = "", nutrition = item.nutrition, servingSize = item.servingSize }) {
  const newName = name.trim();
  const taken = pantryItems(history, records).some((other) => other.id !== item.id && pantryId(other.name) === pantryId(newName));
  if (taken) {
    throw new Error(`"${newName}" is already in the pantry.`);
  }
  // Earlier purchases under the new name are part of the count the user is giving
  const sameName = groupPurchases(history, pantryId).get(pantryId(newName)) ?? [];
  const changes = { quantity, expires, counted: [...new Set([...item.purchaseIds, ...sameName.map((entry) => entry.id)])] };
  if (newName !== item.name) {
    changes.name = newName;
  }
  if (brand.trim() !== item.brand) {
    changes.brand = brand.trim();
  }
  if (barcode) {
    changes.barcode = barcode;
  }
  // Emptied boxes take the amounts away
  changes.nutrition = nutrition;
  changes.servingSize = servingSize.trim();
  return withRecord(records, item.id, changes);
}

// Days within which something counts as needing to be used soon
export const SOON_DAYS = 7;

// "expired", "soon", "later", or "" when there is no date. Dates are YYYY-MM-DD.
export function expiryState(expires, today = localDay(new Date())) {
  if (!expires) {
    return "";
  }
  const days = (Date.parse(expires) - Date.parse(today)) / 86_400_000;
  return days < 0 ? "expired" : days <= SOON_DAYS ? "soon" : "later";
}
