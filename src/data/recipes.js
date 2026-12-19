// Recipes: ingredients are a name, with a quantity and unit where known; steps are one per line
export const RECIPES_KEY = "shopping-list-recipes";

// Each unit with its plural. "whole" is for things that are counted, such as eggs.
const PLURALS = {
  whole: "whole", tsp: "tsp", tbsp: "tbsp", cup: "cups", "fl oz": "fl oz", pint: "pints", quart: "quarts", gallon: "gallons",
  ml: "ml", l: "l", g: "g", kg: "kg", oz: "oz", lb: "lb", pinch: "pinches", clove: "cloves", slice: "slices", can: "cans", package: "packages"
};
export const UNITS = Object.keys(PLURALS);
export const TIME_UNITS = ["min", "hr"];

// What a recipe can list per serving, as the user enters it: key, name and unit
export const NUTRIENTS = [
  ["calories", "Calories", "kcal"], ["protein", "Protein", "g"], ["carbs", "Carbohydrates", "g"], ["sugar", "Sugar", "g"],
  ["fiber", "Fiber", "g"], ["fat", "Fat", "g"], ["saturatedFat", "Saturated fat", "g"], ["sodium", "Sodium", "mg"]
];

// Other ways the units are written in pasted recipes
const ALIASES = {
  teaspoon: "tsp", teaspoons: "tsp", tsps: "tsp", tablespoon: "tbsp", tablespoons: "tbsp", tbsps: "tbsp", tbs: "tbsp",
  "fluid ounce": "fl oz", "fluid ounces": "fl oz", ounce: "oz", ounces: "oz", pound: "lb", pounds: "lb", lbs: "lb",
  gram: "g", grams: "g", kilogram: "kg", kilograms: "kg", milliliter: "ml", milliliters: "ml", liter: "l", liters: "l", pkg: "package"
};
for (const [unit, plural] of Object.entries(PLURALS)) {
  ALIASES[unit] = unit;
  ALIASES[plural] = unit;
}

const FRACTIONS = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
const spellFractions = (text) => text.replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g, (sign) => ` ${FRACTIONS[sign]}`).replace(/\s+/g, " ").trim();

// Bullets, tick boxes and "1." or "2)" numbering come along when a recipe is pasted. A bare number is
// left alone, since "2 eggs" starts with one.
const MARKER = /^\s*(?:(?:[-*•‣▪◦▢☐□]|\d+[.)](?=\s))\s*)+/;

export function toLines(text) {
  return text
    .split("\n")
    .map((line) => line.replace(MARKER, "").trim())
    .filter(Boolean);
}

// The number a quantity stands for ("2", "1.5", "3/4" or "1 1/2"), or null if it is not one above zero
export function quantityValue(text) {
  const match = spellFractions(text).match(/^(?:(\d*\.?\d+)|(?:(\d+) )?(\d+)\/(\d+))$/);
  if (!match) {
    return null;
  }
  const [, decimal, whole = 0, top, bottom] = match;
  const value = decimal === undefined ? Number(whole) + Number(top) / Number(bottom) : Number(decimal);
  return Number.isFinite(value) && value > 0 ? value : null;
}

// Splits a pasted line. What cannot be told is left empty for the user to fill in.
export function parseIngredient(line) {
  const text = spellFractions(line);
  const match = text.match(/^(\d+ \d+\/\d+|\d+\/\d+|\d*\.?\d+)\s*(.*)$/);
  if (!match || /^[-–/]/.test(match[2])) {
    return { quantity: "", unit: "", name: text };
  }
  const [, quantity, rest] = match;
  const words = rest.split(" ");
  for (const length of [2, 1]) {
    const unit = words.slice(0, length).join(" ").toLowerCase().replace(/\.$/, "");
    if (Object.hasOwn(ALIASES, unit) && words.length > length) {
      return { quantity, unit: ALIASES[unit], name: words.slice(length).join(" ").replace(/^of /i, "") };
    }
  }
  return { quantity, unit: "whole", name: rest };
}

export function formatIngredient(ingredient) {
  // Recipes saved before quantities had their own field are plain text
  if (typeof ingredient === "string") {
    return ingredient;
  }
  const { quantity, unit, name } = ingredient;
  const shown = unit === "whole" ? "" : quantityValue(quantity) > 1 ? PLURALS[unit] : unit;
  return [quantity, shown, name].filter(Boolean).join(" ");
}

// The field at fault travels with the message, so the form can go to it
function invalid(message, field) {
  return Object.assign(new Error(message), { field });
}

function readTime(label, field, amount, unit) {
  const text = amount.trim();
  if (!text) {
    return null;
  }
  const pattern = unit === "hr" ? /^\d*\.?\d+$/ : /^\d+$/;
  if (!TIME_UNITS.includes(unit) || !pattern.test(text) || !(Number(text) > 0)) {
    throw invalid(`${label} must be ${unit === "hr" ? "a number of hours above zero" : "a whole number of minutes above zero"}.`, field);
  }
  return { amount: Number(text), unit };
}

function readIngredients(rows) {
  const ingredients = [];
  rows.forEach((row, index) => {
    const name = row.name.trim();
    const quantity = spellFractions(row.quantity);
    // A row nothing was put in is not an ingredient
    if (!name && !quantity && !row.unit) {
      return;
    }
    const fail = (problem, part) => {
      throw invalid(`Ingredient ${index + 1}: ${problem}.`, { row: index, part });
    };
    // The quantity may be unknown, but one that is given has to make sense and say what it counts
    if (quantity && quantityValue(quantity) === null) {
      fail("enter a quantity such as 2, 1.5 or 1 1/2, or leave it empty", "quantity");
    }
    if ((quantity || row.unit) && !UNITS.includes(row.unit)) {
      fail("choose a unit", "unit");
    }
    if (!name) {
      fail("enter the item name", "name");
    }
    ingredients.push({ quantity, unit: row.unit, name });
  });
  return ingredients;
}

// Zero is a real amount, so only an empty box is left off
export function readNutrition(values = {}) {
  const nutrition = {};
  for (const [key, label] of NUTRIENTS) {
    const text = (values[key] ?? "").trim();
    if (!text) {
      continue;
    }
    if (!/^\d*\.?\d+$/.test(text) || !Number.isFinite(Number(text))) {
      throw invalid(`${label} must be a number, 0 or more.`, `nutrition-${key}`);
    }
    nutrition[key] = Number(text);
  }
  return Object.keys(nutrition).length > 0 ? nutrition : null;
}

// Each amount a recipe lists, ready to show as [name, amount]
export const nutritionLines = (nutrition) =>
  NUTRIENTS.filter(([key]) => typeof nutrition?.[key] === "number").map(([key, label, unit]) => [label, `${nutrition[key]} ${unit}`]);

// The recipe to save, from what was typed. Empty optional fields are left off.
export function createRecipe(values, id = crypto.randomUUID()) {
  const name = values.name.trim();
  if (!name) {
    throw invalid("Give the recipe a name.", "name");
  }
  const recipe = { id, name };

  const servings = values.servings.trim();
  if (servings) {
    if (!/^\d+$/.test(servings) || Number(servings) < 1) {
      throw invalid("Servings must be a whole number, 1 or more.", "servings");
    }
    recipe.servings = Number(servings);
  }
  for (const [field, label] of [["prep", "Prep time"], ["cook", "Cook time"]]) {
    const time = readTime(label, field, values[field], values[`${field}Unit`]);
    if (time) {
      recipe[field] = time;
    }
  }

  recipe.ingredients = readIngredients(values.ingredients);
  recipe.steps = toLines(values.steps);
  if (recipe.ingredients.length === 0 && recipe.steps.length === 0) {
    throw invalid("Add at least one ingredient or step.", "ingredients");
  }

  const nutrition = readNutrition(values.nutrition);
  if (nutrition) {
    recipe.nutrition = nutrition;
  }

  const source = values.source.trim();
  if (source) {
    if (!webAddress(source)) {
      throw invalid("The source link must start with http:// or https://.", "source");
    }
    recipe.source = source;
  }
  const notes = values.notes.trim();
  if (notes) {
    recipe.notes = notes;
  }
  return recipe;
}

// Only web addresses become links
export function webAddress(text = "") {
  return /^https?:\/\/\S+$/i.test(text) ? text : null;
}

// Times saved before they had a unit are plain text
const formatTime = (time) => (typeof time === "string" ? time : time && `${time.amount} ${time.unit}`);

export function summary({ servings, prep, cook, createdBy }) {
  return [createdBy && `By ${createdBy}`, servings && `Serves ${servings}`, prep && `Prep ${formatTime(prep)}`, cook && `Cook ${formatTime(cook)}`].filter(Boolean).join(" · ");
}

// The words of a name, ignoring case, simple plurals and notes such as ", minced" or "(softened)"
function words(name) {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(",")[0]
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/ies$/, "y").replace(/oes$/, "o").replace(/([^s])s$/, "$1"));
}

// The pantry name that covers an ingredient, or null. It has to hold every word of the ingredient and end
// the same way, so "milk" is covered by "whole milk" but not by "milk chocolate".
function findInPantry(name, pantryNames) {
  const wanted = words(name);
  const covers = (other) => {
    const have = words(other);
    return wanted.length > 0 && have.at(-1) === wanted.at(-1) && wanted.every((word) => have.includes(word));
  };
  const same = (other) => words(other).join(" ") === wanted.join(" ");
  return pantryNames.find(same) ?? pantryNames.find(covers) ?? null;
}

// Each ingredient with what covers it; only presence counts, not how much there is
export function checkPantry(ingredients, pantryNames) {
  return ingredients.map((ingredient) => {
    const name = typeof ingredient === "string" ? parseIngredient(ingredient).name : ingredient.name;
    return { name, found: findInPantry(name, pantryNames) };
  });
}

// What to call an ingredient on the shopping list: without notes such as ", minced" or "(softened)"
export const shoppingName = (name) => name.replace(/\([^)]*\)/g, " ").split(",")[0].replace(/\s+/g, " ").trim() || name.trim();
