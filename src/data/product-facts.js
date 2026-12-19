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
