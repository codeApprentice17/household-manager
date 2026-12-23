// The food: the one record that nutrition, the pantry, recipes and the shopping list all point at.
// Nutrients are held for a fixed basis (100 g or 100 ml), and everything else is worked out from that.
import { toBasis } from "./units.js";

// Same keys as the recipe form, so a food's numbers can be used wherever a recipe's are
export const NUTRIENT_KEYS = ["calories", "protein", "carbs", "fat", "fiber", "sugar", "saturatedFat", "sodium"];
const BASIS_UNITS = ["g", "ml"];

const text = (value) => (typeof value === "string" ? value.trim() : "");
const positive = (value) => (Number.isFinite(value) && value > 0 ? value : null);

function amountUnit(value, label) {
  const amount = positive(Number(value?.amount));
  if (!amount || !BASIS_UNITS.includes(value?.unit)) {
    throw new Error(`${label} needs an amount above zero in g or ml.`);
  }
  return { amount, unit: value.unit };
}

function cleanNutrients(input) {
  const nutrients = {};
  for (const key of NUTRIENT_KEYS) {
    const value = input?.[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (!Number.isFinite(Number(value)) || Number(value) < 0) {
      throw new Error(`${key} must be a number, zero or more.`);
    }
    nutrients[key] = Number(value);
  }
  return nutrients;
}

// A clean food from what was typed or looked up, with empty fields left out. Throws a message fit to show.
export function makeFood(input) {
  const name = text(input.name);
  if (!name) {
    throw new Error("A food needs a name.");
  }
  const basisUnit = input.basis?.unit ?? "g";
  if (!BASIS_UNITS.includes(basisUnit)) {
    throw new Error("Nutrition is given per 100 g or per 100 ml.");
  }
  const food = { id: text(input.id) || text(input.barcode) || crypto.randomUUID(), name, basis: { amount: 100, unit: basisUnit } };
  for (const field of ["brand", "barcode", "source"]) {
    if (text(input[field])) {
      food[field] = text(input[field]);
    }
  }
  const nutrients = cleanNutrients(input.nutrients);
  if (Object.keys(nutrients).length) {
    food.nutrients = nutrients;
  }
  if (input.serving) {
    food.serving = { ...amountUnit(input.serving, "Serving size") };
    if (text(input.serving.label)) {
      food.serving.label = text(input.serving.label);
    }
  }
  if (input.package) {
    food.package = amountUnit(input.package, "Package size");
  }
  // What one serving holds when the food has no known weight, such as "1 sandwich". It cannot be scaled to g or ml,
  // so it stays apart from `nutrients`, and to everything that measures (recipes, the pantry) such a food has no nutrition.
  const portion = cleanNutrients(input.portion?.nutrients);
  if (Object.keys(portion).length) {
    food.portion = { nutrients: portion };
    if (text(input.portion.label)) {
      food.portion.label = text(input.portion.label);
    }
  }
  // What a food was called and coded before it was renamed or merged, so that those still find it
  for (const field of ["aliases", "otherBarcodes"]) {
    const earlier = [...new Set((input[field] ?? []).map(text).filter(Boolean))];
    if (earlier.length) {
      food[field] = earlier;
    }
  }
  const conversions = Object.fromEntries(Object.entries(input.conversions ?? {}).filter(([, value]) => positive(Number(value))).map(([unit, value]) => [unit, Number(value)]));
  if (Object.keys(conversions).length) {
    food.conversions = conversions;
  }
  return food;
}

// How much of the food an amount is, in its basis unit, or null when that cannot be worked out. Counted in "whole", one
// is the food's serving if it knows the weight of that and has not been told what one whole weighs.
export function basisAmount(food, amount, unit) {
  const direct = toBasis(amount, unit, food.basis.unit, food.conversions);
  if (direct !== null || unit !== "whole" || !food.serving) {
    return direct;
  }
  const one = toBasis(food.serving.amount, food.serving.unit, food.basis.unit, food.conversions);
  return one === null ? null : amount * one;
}

// What one "whole" of this food is taken to be, when nobody has said and it comes from its serving, for saying so.
// Null when it is not a guess of that kind.
export function wholeMeans(food) {
  if (food.conversions?.whole) {
    return null;
  }
  if (food.portion) {
    return food.portion.label ?? "one serving";
  }
  return food.serving ? food.serving.label ?? `${food.serving.amount} ${food.serving.unit}` : null;
}

// What a recipe starts with for this food: one serving, in the food's own unit. With no serving size that is the amount
// its numbers are given for, and a portion with no weight is counted. Null for a food with nothing to go on.
export function defaultServing(food) {
  if (food.portion) {
    return { quantity: 1, unit: "whole" };
  }
  if (food.serving) {
    return { quantity: food.serving.amount, unit: food.serving.unit };
  }
  return food.nutrients ? { quantity: food.basis.amount, unit: food.basis.unit } : null;
}

// What has to be added by hand for a recipe to use this unit with this food, or null when nothing does. A food with no
// nutrition at all is not asked about here, since there is nothing yet to measure.
//   { kind: "weight", unit, basis } how much one of the unit is, or { kind: "nutrition", label } numbers by weight
export function unitNeeds(food, unit) {
  if (!unit || (!food.nutrients && !food.portion)) {
    return null;
  }
  if (!food.nutrients) {
    return unit === "whole" ? null : { kind: "nutrition", label: food.portion.label ?? "one serving" };
  }
  return basisAmount(food, 1, unit) === null ? { kind: "weight", unit, basis: food.basis.unit } : null;
}

// The food's nutrients for an amount in any unit it can convert, or null when that cannot be worked out.
// A nutrient the food does not list stays out of the answer rather than counting as zero.
export function nutrientsFor(food, amount, unit) {
  const scaled = (nutrients, scale) => Object.fromEntries(Object.entries(nutrients).map(([key, value]) => [key, Math.round(value * scale * 10) / 10]));
  // A portion has no weight, but it can be counted
  if (unit === "whole" && food.portion && !food.conversions?.whole && Number.isFinite(amount) && amount >= 0) {
    return scaled(food.portion.nutrients, amount);
  }
  if (!food.nutrients) {
    return null;
  }
  const basis = basisAmount(food, amount, unit);
  return basis === null ? null : scaled(food.nutrients, basis / food.basis.amount);
}

// The nutrients of one serving, or null if the food has no serving size or no nutrients
export const perServing = (food) => (food.serving ? nutrientsFor(food, food.serving.amount, food.serving.unit) : null);

// What a count of packages holds, in the food's basis unit; null without a package size
export const packageContents = (food, count) => (food.package ? food.package.amount * count : null);
