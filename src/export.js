// Files to keep as a backup: the history as CSV that Import CSV reads back, and recipes as plain text
import { CATEGORIES, localDay } from "./shopping-list.js";
import { formatIngredient, nutritionLines, summary } from "./recipes.js";

const HEADERS = ["ID", "Date", "Name", "Price", "Category", "Brand", "Store", "Quantity", "Barcode"];

function csvField(value) {
  let text = String(value ?? "");
  // A spreadsheet would run a cell starting like this as a formula
  if (/^[=+@-]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// Price is the unit price, as it is stored
export function historyToCsv(history) {
  const rows = history.map((entry) => [
    entry.id,
    localDay(entry.purchasedAt),
    entry.name,
    entry.price,
    entry.category ?? CATEGORIES[0],
    entry.brand,
    entry.store,
    entry.quantity ?? 1,
    entry.barcode
  ]);
  // The mark at the start tells Excel the file is UTF-8
  return `\uFEFF${[HEADERS, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n")}\r\n`;
}

export function recipesToText(recipes) {
  return [...recipes]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .map((recipe) => {
      const parts = [[recipe.name, summary(recipe)].filter(Boolean).join("\n")];
      if (recipe.ingredients?.length) {
        parts.push(["Ingredients", ...recipe.ingredients.map(formatIngredient)].join("\n"));
      }
      if (recipe.steps?.length) {
        parts.push(["Steps", ...recipe.steps.map((step, index) => `${index + 1}. ${step}`)].join("\n"));
      }
      if (recipe.nutrition) {
        parts.push(["Nutrition per serving", ...nutritionLines(recipe.nutrition).map(([name, amount]) => `${name}: ${amount}`)].join("\n"));
      }
      if (recipe.notes) {
        parts.push(`Notes\n${recipe.notes}`);
      }
      if (recipe.source) {
        parts.push(`Source: ${recipe.source}`);
      }
      return parts.join("\n\n");
    })
    .join("\n\n----------\n\n")
    .concat("\n");
}
