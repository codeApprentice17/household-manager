// Reads purchase history from a CSV file with the headers ID, Date, Name, Price, Category, Brand, Store,
// and optionally Quantity and Barcode, which the app's own export adds
import { createItem, VALID_STORES, CATEGORIES } from "./shopping-list.js";

// Splits CSV text into rows of fields. Quoted fields may hold commas, quotes ("") and line breaks.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") {
        i += 1;
      }
      rows.push([...row, field]);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  rows.push([...row, field]);
  return rows.map((fields) => fields.map((value) => value.trim()));
}

// Accepts 9/7, 9/7/25, 9/7/2025 and 2025-09-07. A date without a year is the latest one not in the future.
export function parseDate(text, now = new Date()) {
  let year;
  let month;
  let day;
  let match;
  if ((match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text))) {
    [year, month, day] = match.slice(1).map(Number);
  } else if ((match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(text))) {
    month = Number(match[1]);
    day = Number(match[2]);
    year = match[3] ? Number(match[3].length === 2 ? `20${match[3]}` : match[3]) : undefined;
  } else {
    return null;
  }

  // Noon keeps the calendar day the same in nearby time zones
  const on = (y) => {
    const date = new Date(y, month - 1, day, 12);
    return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
  };
  if (year !== undefined) {
    return on(year);
  }
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  // Far enough back to find the last 29 February
  for (let back = 0; back <= 8; back += 1) {
    const date = on(now.getFullYear() - back);
    if (date && date <= endOfToday) {
      return date;
    }
  }
  return null;
}

const match = (choices, value) => choices.find((choice) => choice.toLowerCase() === value.toLowerCase().replace("\u2019", "'"));

// Returns the new entries and what had to be left out or changed. Rows already in the history are skipped.
export function readPurchases(text, history, now = new Date()) {
  const [headers, ...rows] = parseCsv(text);
  const names = headers.map((header) => header.toLowerCase());
  const missing = ["date", "name"].filter((header) => !names.includes(header));
  if (missing.length > 0) {
    throw new Error("The first line must be the column headers, including Date and Name.");
  }

  const known = new Set(history.map((entry) => entry.id));
  const result = { entries: [], duplicates: 0, badRows: [], badPrices: 0, unknownStores: new Set(), unknownCategories: new Set() };

  rows.forEach((fields, index) => {
    if (fields.every((value) => !value)) {
      return;
    }
    // The export marks text a spreadsheet might take for a formula
    const cell = (header) => (fields[names.indexOf(header)] ?? "").replace(/^'(?=[=+@-])/, "");
    const date = parseDate(cell("date"), now);
    if (!date || !cell("name")) {
      // Counting the header line, as a spreadsheet does
      result.badRows.push(index + 2);
      return;
    }

    // Slashes are not allowed in the cloud's record names
    // An ID the app made itself is kept, so restoring a backup does not rename anything
    const given = cell("id").replaceAll("/", "-");
    const own = /^(import-|recurring-|[0-9a-f]{8}-[0-9a-f]{4}-)/i.test(given);
    const id = !given ? crypto.randomUUID() : own ? given : `import-${given}`;
    if (known.has(id) || known.has(given)) {
      result.duplicates += 1;
      return;
    }
    known.add(id);

    let price = cell("price").replace(/[$,\s]/g, "");
    if (price && !/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(price)) {
      result.badPrices += 1;
      price = "";
    }
    const store = match(VALID_STORES, cell("store"));
    if (!store && cell("store")) {
      result.unknownStores.add(cell("store"));
    }
    const category = match(CATEGORIES, cell("category"));
    if (!category && cell("category")) {
      result.unknownCategories.add(cell("category"));
    }

    const quantity = /^\d+$/.test(cell("quantity")) && Number(cell("quantity")) > 0 ? Number(cell("quantity")) : 1;

    const { completed, ...details } = createItem(
      cell("name"),
      quantity,
      store ?? "",
      id,
      price,
      cell("brand"),
      category ?? (cell("category") ? "Other" : CATEGORIES[0])
    );
    if (cell("barcode")) {
      details.barcode = cell("barcode");
    }
    result.entries.push({ ...details, purchasedAt: date.toISOString() });
  });
  return result;
}

const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;

// What the user is asked to agree to before anything is saved
export function describeImport({ entries, duplicates, badRows, badPrices, unknownStores, unknownCategories }) {
  const day = (iso) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
  const dates = entries.map((entry) => entry.purchasedAt).sort();
  const lines = [];
  if (entries.length > 0) {
    lines.push(`Import ${count(entries.length, "purchase")} dated ${day(dates[0])} to ${day(dates.at(-1))}?`);
  } else {
    lines.push("There is nothing new to import.");
  }
  if (duplicates) {
    lines.push(`Skipping ${duplicates} already in the history.`);
  }
  if (badRows.length) {
    lines.push(`Skipping lines without a name or a readable date: ${badRows.slice(0, 10).join(", ")}${badRows.length > 10 ? "..." : ""}.`);
  }
  if (badPrices) {
    lines.push(`${count(badPrices, "unreadable price")} will be left blank.`);
  }
  if (unknownStores.size) {
    lines.push(`Unknown stores become "No store": ${[...unknownStores].join(", ")}.`);
  }
  if (unknownCategories.size) {
    lines.push(`Unknown categories become "Other": ${[...unknownCategories].join(", ")}.`);
  }
  return lines.join("\n");
}
