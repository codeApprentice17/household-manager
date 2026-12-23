// A shared recipe travels inside its link, after the "#", which the browser never sends to a server.
// Nothing is made public in the database, and the link holds the recipe as it was when shared.
import { NUTRIENTS, TIME_UNITS, UNITS } from "./recipes.js";
import { makeFood } from "./foods.js";
import { ingredientFoodIds, ingredientLinkId } from "./recipe-foods.js";

// Limits on what a link may hold, since anyone can make one
const MAX_LINK = 20_000;
const MAX_BYTES = 100_000;
const MAX_LINES = 200;
const MAX_TEXT = 5_000;

const text = (value) => (typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "");
const lines = (value) => (Array.isArray(value) ? value.slice(0, MAX_LINES) : []);

// A food that travels with a recipe, with what it is needed for and nothing else, such as where it came from or what
// it used to be called. Anyone can make a link, so anything that is not a sound food is dropped. `index` says which
// ingredient it is.
function cleanSharedFood(data, ingredients) {
  if (!Number.isInteger(data?.index) || data.index < 0 || data.index >= ingredients) {
    return null;
  }
  const barcode = text(data.barcode);
  try {
    const food = makeFood({
      name: text(data.name),
      brand: text(data.brand),
      ...(/^\d{8,14}$/.test(barcode) && { barcode }),
      basis: data.basis,
      nutrients: data.nutrients,
      serving: data.serving && { ...data.serving, label: text(data.serving.label) },
      portion: data.portion && { ...data.portion, label: text(data.portion.label) },
      package: data.package,
      conversions: Object.fromEntries(Object.entries(data.conversions ?? {}).filter(([unit]) => UNITS.includes(unit)))
    });
    delete food.id;
    delete food.source;
    return { index: data.index, ...food };
  } catch {
    return null;
  }
}

// Keeps only what a recipe is made of, in the shapes the app expects. Null if it is not a recipe.
export function cleanRecipe(data) {
  const name = text(data?.name);
  if (!name) {
    return null;
  }
  const recipe = {
    name,
    ingredients: lines(data.ingredients)
      .map((item) =>
        typeof item === "string" ? text(item) : { quantity: text(item?.quantity), unit: text(item?.unit), name: text(item?.name) }
      )
      .filter((item) => (typeof item === "string" ? item : item.name)),
    steps: lines(data.steps).map(text).filter(Boolean)
  };
  if (Number.isInteger(data.servings) && data.servings > 0) {
    recipe.servings = data.servings;
  }
  for (const field of ["prep", "cook"]) {
    const time = data[field];
    if (typeof time?.amount === "number" && time.amount > 0 && TIME_UNITS.includes(time.unit)) {
      recipe[field] = { amount: time.amount, unit: time.unit };
    }
  }
  const nutrition = NUTRIENTS.map(([key]) => [key, data.nutrition?.[key]]).filter(([, amount]) => Number.isFinite(amount) && amount >= 0);
  if (nutrition.length > 0) {
    recipe.nutrition = Object.fromEntries(nutrition);
  }
  for (const field of ["notes", "source", "createdBy"]) {
    if (text(data[field])) {
      recipe[field] = text(data[field]);
    }
  }
  const foods = lines(data.foods).map((food) => cleanSharedFood(food, recipe.ingredients.length)).filter(Boolean);
  if (foods.length > 0) {
    recipe.foods = foods;
  }
  return recipe;
}

async function pipe(bytes, transform) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const parts = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    // A short link can unpack into something enormous
    if (size > MAX_BYTES) {
      throw new Error("too big");
    }
    parts.push(part.value);
  }
  return new Blob(parts).arrayBuffer();
}

export async function encodeRecipe(recipe) {
  const bytes = new TextEncoder().encode(JSON.stringify(cleanRecipe(recipe)));
  const packed = new Uint8Array(await pipe(bytes, new CompressionStream("deflate-raw")));
  return btoa(String.fromCharCode(...packed)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// The recipe with copies of the foods that say something about it. A food that is only a name adds nothing to the
// ingredient's own name, so it stays out and the link stays short.
export function withSharedFoods(recipe, links, foods) {
  const byId = new Map(foods.map((food) => [food.id, food]));
  const shared = ingredientFoodIds(recipe, links).flatMap((foodId, index) => {
    const food = byId.get(foodId);
    return food && (food.nutrients || food.portion) ? [{ ...food, index }] : [];
  });
  return shared.length > 0 ? { ...recipe, foods: shared } : recipe;
}

// The code for a link. The foods are a bonus, so a recipe they would make too long to open goes without them.
export async function shareCode(recipe, links, foods) {
  const full = await encodeRecipe(withSharedFoods(recipe, links, foods));
  return full.length <= MAX_LINK ? full : encodeRecipe(recipe);
}

// A recipe from a link as the nutrition sums want it: its foods with ids, and which ingredient each one is
export function sharedFoodLinks(recipe) {
  const foods = (recipe.foods ?? []).map(({ index, ...food }) => ({ ...food, id: `shared-${index}` }));
  const links = (recipe.foods ?? []).map(({ index }) => ({ id: ingredientLinkId(recipe.id ?? "shared", index), foodId: `shared-${index}` }));
  return { foods, links };
}

// The recipe's code in something pasted: a whole link, perhaps with words around it
export const linkedCode = (pasted) => /(?:shared\.html#|#save=)([\w-]+)/.exec(pasted)?.[1] ?? null;

export async function decodeRecipe(code) {
  if (!code || code.length > MAX_LINK) {
    return null;
  }
  try {
    const packed = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
    const bytes = await pipe(packed, new DecompressionStream("deflate-raw"));
    return cleanRecipe(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
