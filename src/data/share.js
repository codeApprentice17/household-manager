// A shared recipe travels inside its link, after the "#", which the browser never sends to a server.
// Nothing is made public in the database, and the link holds the recipe as it was when shared.
import { NUTRIENTS, TIME_UNITS } from "./recipes.js";

// Limits on what a link may hold, since anyone can make one
const MAX_LINK = 20_000;
const MAX_BYTES = 100_000;
const MAX_LINES = 200;
const MAX_TEXT = 5_000;

const text = (value) => (typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "");
const lines = (value) => (Array.isArray(value) ? value.slice(0, MAX_LINES) : []);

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
