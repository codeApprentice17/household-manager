// What the Nutrition feature tracks, and the sums. Brought over from macro-tracker. No page or storage code here.
import { NUTRIENT_KEYS, makeFood, perServing } from "./foods.js";
import { parsePackage } from "./product-facts.js";
import { localDay } from "./shopping-list.js";

// The five shown with targets. "goal" marks the ones to reach; the others are amounts to stay within. Carbs are
// total carbs: nothing is taken off for fiber or sugar. A food's other nutrients are still kept in each log entry.
export const TRACKED = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g", goal: true },
  { key: "carbs", label: "Total carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g", goal: true }
];
const TRACKED_KEYS = new Set(TRACKED.map(({ key }) => key));

// Where everyone starts: the US FDA's Daily Values, the general figures on food labels, for a
// 2,000 kcal day. They are not worked out for any one person.
export const DEFAULT_TARGETS = { calories: 2000, protein: 50, carbs: 275, fat: 78, fiber: 28 };

// The one entry in the targets list
export const TARGETS_ID = "daily";

// A person's own amounts, with the recommended one wherever they have not set one
export const targetsFrom = (saved) =>
  Object.fromEntries(TRACKED.map(({ key }) => [key, saved?.[key] ?? DEFAULT_TARGETS[key]]));

// A typed number, with a decimal comma accepted
export const readNumber = (typed) => Number(String(typed ?? "").trim().replace(",", ".") || NaN);

export const servingsProblem = (servings) =>
  (Number.isFinite(servings) && servings > 0 ? "" : "Servings eaten: enter a number above 0.");

// Typed text to numbers. Blank fields are left out.
export function readAmounts(typed) {
  const amounts = {};
  for (const { key } of TRACKED) {
    if (String(typed[key] ?? "").trim()) {
      amounts[key] = readNumber(typed[key]);
    }
  }
  return amounts;
}

export function amountProblem(amounts) {
  const bad = TRACKED.find(({ key }) => key in amounts && !(Number.isFinite(amounts[key]) && amounts[key] >= 0));
  return bad ? `${bad.label}: enter a number, 0 or more.` : "";
}

export function foodProblem(name, amounts) {
  if (!name) {
    return "Enter the food's name.";
  }
  return amountProblem(amounts) || ("calories" in amounts ? "" : "Enter the calories.");
}

// What one serving of a food holds, and what to call that serving. A food with no known weight holds this as its
// portion, and one with a serving size works it out. Otherwise it is what the food is measured per, said plainly
// so that nobody takes it for a serving. Null for a food with no nutrition at all.
export function servingFacts(food) {
  if (food.portion) {
    return { ...(food.portion.label && { label: food.portion.label }), per: food.portion.nutrients };
  }
  const per = perServing(food);
  if (per) {
    return { label: food.serving.label ?? `${food.serving.amount} ${food.serving.unit}`, per };
  }
  return food.nutrients ? { label: `${food.basis.amount} ${food.basis.unit}`, per: food.nutrients } : null;
}

// "serving (40 g)", or just "serving" where the size was not given
export const servingName = (label, word = "serving") => (label ? `${word} (${label})` : word);

// The amounts as one line, leaving out what is not known rather than showing it as zero
export const amountsLine = (amounts) =>
  TRACKED.filter(({ key }) => key in amounts)
    .map(({ key, label, unit }) => (key === "calories" ? `${amounts[key]} ${unit}` : `${label.toLowerCase()} ${amounts[key]} ${unit}`))
    .join(", ");

// What has to be typed in because the food does not list it, since it would otherwise count as zero unnoticed
export const missingAmounts = (per) => TRACKED.filter(({ key }) => !(key in per));

// One log entry. It holds what was eaten under each nutrient, with what one serving held beside it, so that a later
// change to the food or the recipe never rewrites a day already logged.
export function logEntry({ name, per, servings, serving, code, foodId, recipeId, mealId, coverage }, when, id = crypto.randomUUID()) {
  return {
    id,
    name,
    day: localDay(when),
    at: when.toISOString(),
    ...(serving && { serving }),
    ...(code && { code }),
    ...(foodId && { foodId }),
    ...(recipeId && { recipeId }),
    ...(mealId && { mealId }),
    // A recipe only part worked out says how much of it is in the numbers
    ...(coverage && { coverage }),
    ...Object.fromEntries(Object.entries(per).map(([key, amount]) => [key, Math.round(amount * servings * 10) / 10])),
    per,
    servings
  };
}

// Newest first
export const entriesOn = (entries, day) => entries.filter((entry) => entry.day === day).sort((a, b) => b.at.localeCompare(a.at));

// Added in tenths, so that 0.1 and 0.2 make 0.3
export const totals = (entries) => Object.fromEntries(TRACKED.map(({ key }) =>
  [key, entries.reduce((sum, entry) => sum + Math.round((entry[key] ?? 0) * 10), 0) / 10]));

// How much of the bar to fill, from 0 to 100. Nothing to show without a target.
export const fill = (total, target) => (target === undefined ? 0 : Math.min(100, target ? (total / target) * 100 : total ? 100 : 0));

export function progress({ unit, goal }, total, target) {
  if (target === undefined) {
    return "No target set";
  }
  const left = (Math.round(target * 10) - Math.round(total * 10)) / 10;
  if (goal) {
    return left > 0 ? `${left} ${unit} to go` : "Target reached";
  }
  return left >= 0 ? `${left} ${unit} left` : `${-left} ${unit} over`;
}

// Foods whose name holds what has been typed: those starting with it first, then the most recently eaten
export function matchingFoods(foods, typed, entries = [], limit = 5) {
  const text = typed.trim().toLowerCase();
  if (!text) {
    return [];
  }
  const eaten = new Map();
  for (const entry of entries) {
    if (entry.foodId && !(eaten.get(entry.foodId) > entry.at)) {
      eaten.set(entry.foodId, entry.at);
    }
  }
  const starts = (food) => (food.name.toLowerCase().startsWith(text) ? 0 : 1);
  return foods.filter((food) => food.name.toLowerCase().includes(text))
    .sort((a, b) => starts(a) - starts(b) || (eaten.get(b.id) ?? "").localeCompare(eaten.get(a.id) ?? "") || a.name.localeCompare(b.name))
    .slice(0, limit);
}

// The food with this name, whatever its capitals, or else the one that used to have it
export function foodNamed(foods, name) {
  const wanted = name.trim().toLowerCase();
  return foods.find((food) => food.name.toLowerCase() === wanted)
    ?? foods.find((food) => (food.aliases ?? []).some((alias) => alias.toLowerCase() === wanted));
}

// Whether what was typed says the same as what the food already says, so that nothing needs saving
export function sameFacts(facts, label, per) {
  if (!facts || (facts.label ?? "") !== (label ?? "")) {
    return false;
  }
  const keys = new Set([...Object.keys(facts.per), ...Object.keys(per)]);
  return [...keys].every((key) => facts.per[key] === per[key]);
}

const round = (value) => Math.round(value * 10) / 10;

const comparable = (code) => code.replace(/^0+/, "");

// What stays with a food whatever its numbers. A new name or barcode sends the old one to the earlier ones, so
// that typing or scanning it still finds this food.
function identity(current, name, code) {
  const renamed = current.name.toLowerCase() !== name.trim().toLowerCase();
  const recoded = code && current.barcode && comparable(code) !== comparable(current.barcode);
  return {
    id: current.id,
    brand: current.brand,
    barcode: code || current.barcode,
    package: current.package,
    conversions: current.conversions,
    source: current.source,
    aliases: [...(current.aliases ?? []), ...(renamed ? [current.name] : [])].filter((alias) => alias.toLowerCase() !== name.trim().toLowerCase()),
    otherBarcodes: [...(current.otherBarcodes ?? []), ...(recoded ? [current.barcode] : [])].filter((own) => !code || comparable(own) !== comparable(code))
  };
}

// The same food with a new name or barcode and its numbers untouched
export const relabelled = (current, name, code) => makeFood({ ...current, ...identity(current, name, code), name });

// The food to save for what was typed on the log form: how much one serving holds, and its size in the person's
// words. A size in g or ml gives a food per 100 g or ml that recipes can use. Anything else, such as "1 sandwich",
// has no weight to work from, so it is held as a portion and nothing is guessed. What the form does not show (package
// size, unit conversions, brand, and numbers per 100 for a weightless portion) is kept from the food already there.
export function foodFromLog({ name, label, per, code }, current) {
  // A food's own serving may have a name and a known weight, such as "1 bar" at 50 g
  const own = current?.serving?.label && current.serving.label === label ? current.serving : null;
  const weight = parsePackage(label) ?? (own && { amount: own.amount, unit: own.unit });
  const kept = current ? identity(current, name, code) : { source: "Nutrition", ...(code && { barcode: code }) };
  if (!weight) {
    return makeFood({
      ...kept,
      name,
      basis: current?.basis,
      nutrients: current?.nutrients,
      serving: current?.serving,
      portion: { label, nutrients: per }
    });
  }
  // Numbers the form does not show stay as they are, as long as they are per the same thing
  const others = current?.nutrients && current.basis.unit === weight.unit
    ? Object.fromEntries(Object.entries(current.nutrients).filter(([key]) => !TRACKED_KEYS.has(key)))
    : {};
  const nutrients = { ...others };
  for (const key of NUTRIENT_KEYS) {
    if (key in per) {
      nutrients[key] = round((per[key] * 100) / weight.amount);
    }
  }
  return makeFood({
    ...kept,
    name,
    basis: { amount: 100, unit: weight.unit },
    nutrients,
    serving: { ...weight, ...(label && { label }) }
  });
}

// The numbers of what was typed, with the food's others added when they are for the same size of serving
export function withUnseen(per, facts, label) {
  if (!facts || (facts.label ?? "") !== (label ?? "")) {
    return per;
  }
  return { ...Object.fromEntries(Object.entries(facts.per).filter(([key]) => !TRACKED_KEYS.has(key))), ...per };
}

// What one serving of a pantry item holds: from its food, or else from what was typed on the item, which stays there
// when it has no weight to make a food's numbers from. Null when neither is known.
export function itemServing(item, food) {
  const facts = food ? servingFacts(food) : null;
  if (facts) {
    return facts;
  }
  // A blank is unknown, and Number would make it zero
  const per = Object.fromEntries(Object.entries(item.nutrition ?? {}).filter(([, value]) => value !== "" && value !== null)
    .map(([key, value]) => [key, Number(value)]).filter(([, value]) => Number.isFinite(value) && value >= 0));
  return Object.keys(per).length > 0 ? { ...(item.servingSize && { label: item.servingSize }), per } : null;
}

export const coverageNote = ({ counted, total }) => `Estimated from ${counted} of ${total} ingredients, so the real amounts are higher.`;

// The food to keep after a merge. It keeps its own name and numbers, takes over the other's names and barcodes so
// that they still find it, and fills in only what it lacks.
export function mergedFood(keep, gone) {
  const hasNutrition = Boolean(keep.nutrients || keep.portion);
  const barcodes = [keep.barcode, ...(keep.otherBarcodes ?? []), gone.barcode, ...(gone.otherBarcodes ?? [])].filter(Boolean);
  const barcode = barcodes[0];
  const seen = new Set(barcode ? [comparable(barcode)] : []);
  const otherBarcodes = barcodes.slice(1).filter((own) => !seen.has(comparable(own)) && seen.add(comparable(own)));
  return makeFood({
    ...keep,
    ...(hasNutrition ? {} : { basis: gone.basis, nutrients: gone.nutrients, serving: gone.serving, portion: gone.portion }),
    brand: keep.brand ?? gone.brand,
    package: keep.package ?? gone.package,
    conversions: { ...gone.conversions, ...keep.conversions },
    barcode,
    otherBarcodes,
    aliases: [...(keep.aliases ?? []), gone.name, ...(gone.aliases ?? [])].filter((alias) => alias.toLowerCase() !== keep.name.toLowerCase())
  });
}

// A list with everything that pointed at one food pointing at another instead. Returns the same list if nothing did.
export function repointed(list, goneId, keepId) {
  return list.some((entry) => entry.foodId === goneId)
    ? list.map((entry) => (entry.foodId === goneId ? { ...entry, foodId: keepId } : entry))
    : list;
}

// A looked-up product's numbers and sizes on a food already saved, which keeps its name until that is changed too
export const withProduct = (current, product) => makeFood({
  ...current,
  ...(product.nutrients && Object.keys(product.nutrients).length > 0
    ? { basis: product.basis, nutrients: product.nutrients, serving: product.serving, portion: undefined, source: product.source }
    : {}),
  brand: product.brand ?? current.brand,
  package: product.package ?? current.package
});

// Where to read up on a food that has to be typed in, such as a restaurant's sandwich
export const nutritionSearchUrl = (name) => `https://www.google.com/search?q=${encodeURIComponent(`${name.trim()} nutrition facts`)}`;
