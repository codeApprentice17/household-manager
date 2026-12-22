// Nutrition facts and labels for a scanned product, from Open Food Facts
export const DATABASE = "https://world.openfoodfacts.org/api/v2/product/";
const FIELDS = "product_name,brands,nutriments,serving_size,nutrition_data_per,labels_tags,allergens_tags,ingredients_text,nutriscore_grade,nova_group";

// Name, the database's key, unit, and what to multiply by (it gives sodium in grams)
const NUTRIMENTS = [
  ["Calories", "energy-kcal", "kcal", 1], ["Protein", "proteins", "g", 1], ["Carbohydrates", "carbohydrates", "g", 1],
  ["Sugar", "sugars", "g", 1], ["Fiber", "fiber", "g", 1], ["Fat", "fat", "g", 1], ["Saturated fat", "saturated-fat", "g", 1],
  ["Sodium", "sodium", "mg", 1000]
];

function amounts(nutriments, per) {
  return NUTRIMENTS.flatMap(([label, key, unit, factor]) => {
    const value = nutriments?.[`${key}_${per}`];
    const number = Number(value) * factor;
    return value === undefined || value === "" || !Number.isFinite(number) ? [] : [[label, `${Math.round(number * 10) / 10} ${unit}`]];
  });
}

// "en:no-added-sugar" reads "No added sugar". Tags in other languages are left out.
const tags = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((tag) => tag.startsWith("en:"))
    .map((tag) => tag.slice(3).replaceAll("-", " ").replace(/^./, (first) => first.toUpperCase()));

// Null if the database has nothing to tell about the product. Throws when it cannot be reached.
export async function lookUpFacts(code) {
  const response = await fetch(`${DATABASE}${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Lookup failed: ${response.status}`);
  }
  const { product } = await response.json();
  if (!product) {
    return null;
  }
  const facts = {
    product: [product.product_name?.trim(), product.brands?.split(",")[0].trim()].filter(Boolean).join(" · "),
    per100: amounts(product.nutriments, "100g"),
    perServing: amounts(product.nutriments, "serving"),
    // Drinks are measured by volume
    measure: /ml/i.test(product.nutrition_data_per ?? "") ? "100 ml" : "100 g",
    servingSize: product.serving_size?.trim() ?? "",
    labels: tags(product.labels_tags),
    allergens: tags(product.allergens_tags),
    ingredients: product.ingredients_text?.trim() ?? "",
    nutriScore: /^[a-e]$/.test(product.nutriscore_grade) ? product.nutriscore_grade.toUpperCase() : "",
    nova: [1, 2, 3, 4].includes(product.nova_group) ? product.nova_group : 0
  };
  const found = [facts.per100, facts.perServing, facts.labels, facts.allergens, facts.ingredients, facts.nutriScore, facts.nova];
  return found.some((value) => value?.length || (typeof value === "number" && value > 0)) ? facts : null;
}

// Package size from text such as "500 g", "1.5 L" or "2 x 250 ml": the total, in g or ml. Null if it is not a plain weight or volume.
export function parsePackage(quantity) {
  const match = /^\s*(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|cl|oz|lb)\b/i.exec(quantity ?? "");
  if (!match) {
    return null;
  }
  const count = Number(match[1] ?? 1);
  const value = Number(match[2].replace(",", ".")) * count;
  const [amount, unit] = { kg: [1000, "g"], g: [1, "g"], l: [1000, "ml"], ml: [1, "ml"], cl: [10, "ml"], oz: [28.3495, "g"], lb: [453.592, "g"] }[match[3].toLowerCase()];
  return { amount: Math.round(value * amount * 10) / 10, unit };
}

// A food's nutrient key, the database's key for it, and what to multiply by (sodium comes in grams, a food keeps mg)
const FOOD_FIELDS = [
  ["calories", "energy-kcal", 1], ["protein", "proteins", 1], ["carbs", "carbohydrates", 1], ["sugar", "sugars", 1],
  ["fiber", "fiber", 1], ["fat", "fat", 1], ["saturatedFat", "saturated-fat", 1], ["sodium", "sodium", 1000]
];

// A food from the database's product, or null if it has no name. Nutrients are per 100 g (or 100 ml for drinks);
// a product that only gives per-serving numbers is scaled up when its serving size is known.
export function productToFood(product, code) {
  const name = product?.product_name?.trim();
  if (!name) {
    return null;
  }
  const unit = /ml/i.test(product.nutrition_data_per ?? "") || /^\s*[\d.,]+\s*(ml|cl|l)\b/i.test(product.quantity ?? "") ? "ml" : "g";
  const serving = Number(product.serving_quantity);
  const nutrients = {};
  for (const [target, field, factor] of FOOD_FIELDS) {
    let value = product.nutriments?.[`${field}_100g`];
    if ((value === undefined || value === "") && serving > 0) {
      const each = product.nutriments?.[`${field}_serving`];
      value = each === undefined || each === "" ? undefined : (Number(each) * 100) / serving;
    }
    const number = Number(value) * factor;
    if (value !== undefined && value !== "" && Number.isFinite(number) && number >= 0) {
      nutrients[target] = Math.round(number * 10) / 10;
    }
  }
  const food = { name, barcode: code, nutrients, source: "Open Food Facts" };
  const brand = product.brands?.split(",")[0].trim();
  if (brand) {
    food.brand = brand;
  }
  food.basis = { amount: 100, unit };
  if (serving > 0) {
    food.serving = { amount: serving, unit, ...(product.serving_size?.trim() ? { label: product.serving_size.trim() } : {}) };
  }
  const pack = parsePackage(product.quantity);
  if (pack) {
    food.package = pack;
  }
  return food;
}

// The food for a scanned code, or null if the database does not know it. Throws when it cannot be reached.
export async function lookUpFood(code) {
  const response = await fetch(`${DATABASE}${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_size,serving_quantity,quantity,nutrition_data_per`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Lookup failed: ${response.status}`);
  }
  return productToFood((await response.json()).product, code);
}
