// The walkthroughs: one per feature, each doing that feature's most common task with practice data, and when
// they are offered. A walkthrough runs on a practice copy of the lists (see data/storage.js), so nothing in it
// touches what a person has saved.
//
// Each step is on one page and points at one thing:
//   tap    the person taps the thing
//   type   the person types "value" into it
//   choose the person picks the option reading "value"
//   fill   the person types anything into it, then Next
//   next   the thing is shown, then Next; "interact" lets it be used meanwhile
//   finish the end, which throws the practice copy away
// "target" is a CSS selector, or a function of the document for things found by what they say.
import { RECIPES_KEY, FOODS_KEY } from "../data/keys.js";
import { titleOf } from "./registry.js";

const byLabel = (name) => (document) =>
  [...document.querySelectorAll("button")].find((button) => (button.getAttribute("aria-label") ?? button.textContent.trim()) === name) ?? null;

const ingredientName = (row) => (document) => document.querySelectorAll('#recipe-ingredient-rows [data-part="name"]')[row] ?? null;
const ingredientOption = (row, name) => (document) => {
  const rows = document.querySelectorAll("#recipe-ingredient-rows > *");
  const options = rows[row]?.querySelectorAll('[role="option"]') ?? [];
  return [...options].find((option) => option.textContent.toLowerCase().includes(`"${name}"`)) ?? null;
};

const tab = (file) => `nav.tab-bar a[href="${file}"]`;
const section = (file) => `nav.section-nav a[href="${file}"]`;

function listSteps(enabled, name, { price } = {}) {
  const steps = [
    { page: "index.html", target: "#show-item-form", do: "tap", say: "Let's put something on your shopping list. Tap + Add item." },
    { page: "index.html", target: "#item-input", do: "type", value: name, say: `Type ${name} as the item's name.` }
  ];
  if (price) {
    steps.push(
      { page: "index.html", target: "#item-more summary", do: "tap", say: "Tap More details to add what it costs." },
      { page: "index.html", target: "#item-price", do: "type", value: price, say: `Type ${price} as its price.` }
    );
  }
  steps.push(
    { page: "index.html", target: "#item-form button[type='submit']", do: "tap", say: "Tap Add item." },
    {
      page: "index.html",
      target: '#shopping-list input[type="checkbox"]',
      do: "tap",
      say: `You're at the store and the ${name.toLowerCase()} is in your basket. Tick it off.`
    }
  );
  return steps;
}

function wentTo(enabled) {
  const places = [enabled.has("pantry") && "your Pantry", enabled.has("budget") && "your Purchases"].filter(Boolean);
  return places.length ? `, into ${places.join(" and ")}` : "";
}

const TUTORIALS = {
  list: {
    start: "index.html",
    steps: (enabled) => [
      ...listSteps(enabled, "Milk"),
      {
        page: "index.html",
        target: ".toast",
        do: "next",
        say: `Ticked items leave the list${wentTo(enabled)}. Ticked the wrong one? Tap Undo on the message at the bottom.`
      },
      ...(enabled.has("pantry")
        ? [
            { page: "index.html", target: tab("pantry.html"), do: "tap", say: "Tap Pantry to see where it went." },
            { page: "pantry.html", target: "#pantry-list", do: "next", say: "Here's the milk, ready to count down as you use it." }
          ]
        : []),
      { do: "finish", say: "That's the list: add what you need, and tick things off as you shop." }
    ]
  },

  pantry: {
    start: "pantry.html",
    steps: (enabled) => [
      { page: "pantry.html", target: "#show-pantry-form", do: "tap", say: "Let's add something you already have at home. Tap + Add item." },
      { page: "pantry.html", target: "#pantry-name", do: "type", value: "Eggs", say: "Type Eggs as its name." },
      { page: "pantry.html", target: "#pantry-quantity", do: "type", value: "12", say: "How many? Make the quantity 12." },
      {
        page: "pantry.html",
        target: "#pantry-expires",
        do: "next",
        interact: true,
        say: "If it has a use-by date, you can set it here, and the app will warn you before it expires. Tap Next when you're ready."
      },
      { page: "pantry.html", target: "#pantry-form button[type='submit']", do: "tap", say: "Tap Add." },
      { page: "pantry.html", target: byLabel("One less Eggs"), do: "tap", say: "Used one? Tap − to count it down." },
      {
        do: "finish",
        say: `That's the pantry: what you have, counted down as you use it.${enabled.has("list") ? " Groceries you tick off the shopping list arrive here by themselves." : ""}`
      }
    ]
  },

  recipes: {
    start: "recipes.html",
    steps: (enabled) => [
      { page: "recipes.html", target: "#show-recipe-form", do: "tap", say: "Let's save a simple recipe. Tap + Add recipe." },
      { page: "recipes.html", target: "#recipe-name", do: "type", value: "Toast", say: "Type Toast as its name." },
      { page: "recipes.html", target: ingredientName(0), do: "type", value: "bread", say: "Type bread as the first ingredient." },
      { page: "recipes.html", target: ingredientOption(0, "bread"), do: "tap", say: 'Tap Create "bread" to make it one of your foods.' },
      { page: "recipes.html", target: "#add-ingredient", do: "tap", say: "Tap + Ingredient for a second one." },
      { page: "recipes.html", target: ingredientName(1), do: "type", value: "butter", say: "Type butter." },
      { page: "recipes.html", target: ingredientOption(1, "butter"), do: "tap", say: 'Tap Create "butter".' },
      { page: "recipes.html", target: "#recipe-steps", do: "fill", say: "Write the steps, one per line, such as \"Toast the bread, then butter it.\" Tap Next when you're done." },
      { page: "recipes.html", target: "#recipe-form button[type='submit']", do: "tap", say: "Tap Add recipe." },
      ...(enabled.has("list")
        ? [{ page: "recipes.html", target: byLabel("Add missing to shopping list"), do: "tap", say: "You have no bread or butter at home yet, so tap Add missing to shopping list." }]
        : []),
      { do: "finish", say: `That's recipes: save them once, and ${enabled.has("list") ? "put what's missing on your list in one tap" : "cook from them any time"}.` }
    ]
  },

  mealplan: {
    start: "mealplan.html",
    seed: () => ({
      [RECIPES_KEY]: [
        {
          id: "practice-toast",
          name: "Toast",
          servings: 1,
          ingredients: [
            { quantity: "2", unit: "slice", name: "bread" },
            { quantity: "1", unit: "tbsp", name: "butter" }
          ],
          steps: ["Toast the bread, then butter it."]
        }
      ]
    }),
    steps: (enabled) => [
      { page: "mealplan.html", target: '#meal-days li.today button[aria-label^="Add a meal on"]', do: "tap", say: "Let's plan a meal. Tap + Add meal under today." },
      { page: "mealplan.html", target: "#meal-recipe", do: "choose", value: "Toast", say: "Choose the practice recipe, Toast." },
      { page: "mealplan.html", target: "#meal-form button[type='submit']", do: "tap", say: "Tap Add." },
      ...(enabled.has("list")
        ? [
            { page: "mealplan.html", target: "#meal-shop", do: "tap", say: "Now get what the week's meals need. Tap Add missing ingredients." },
            { page: "mealplan.html", target: "#meal-shop-form button[type='submit']", do: "tap", say: "Untick anything you already have, then tap Add to shopping list." }
          ]
        : []),
      { do: "finish", say: `That's the meal plan: pick a recipe for each day${enabled.has("list") ? ", then shop for the whole week at once" : ""}.` }
    ]
  },

  nutrition: {
    start: "nutrition.html",
    seed: () => ({
      [FOODS_KEY]: [
        {
          id: "practice-apple",
          name: "Apple",
          basis: { amount: 100, unit: "g" },
          nutrients: { calories: 52, protein: 0.3, carbs: 14, fat: 0.2, fiber: 2.4 },
          serving: { amount: 180, unit: "g", label: "1 medium" }
        }
      ]
    }),
    steps: () => [
      { page: "nutrition.html", target: "#food-name", do: "type", value: "Apple", say: "Let's log something you ate. Type Apple." },
      { page: "nutrition.html", target: "#food-suggestions button", do: "tap", say: "Tap Apple in the list." },
      { page: "nutrition.html", target: "#food-add", do: "tap", say: "One apple was eaten, so leave Servings eaten at 1 and tap Add food." },
      { page: "nutrition.html", target: "#today-totals", do: "next", say: "Here's today so far against your daily targets. You can change the targets under Targets." },
      { do: "finish", say: "That's nutrition: log what you eat, and see the day add up. Only you see it, even in a household." }
    ]
  },

  budget: {
    start: (enabled) => (enabled.has("list") ? "index.html" : "cashflow.html"),
    steps: (enabled) =>
      enabled.has("list")
        ? [
            ...listSteps(enabled, "Coffee", { price: "12.99" }).map((step, index) =>
              index === 0 ? { ...step, say: "Purchases come from your shopping list. Tap + Add item." } : step
            ),
            { page: "index.html", target: tab("cashflow.html"), do: "tap", say: "It's bought. Tap Finances to follow it." },
            { page: "cashflow.html", target: section("history.html"), do: "tap", say: "Tap Purchases." },
            { page: "history.html", target: "#history-table", do: "next", say: "Here's the coffee, with its price and the day you bought it." },
            { page: "history.html", target: section("spending.html"), do: "tap", say: "Tap Spending." },
            { page: "spending.html", target: "#spending-by-category", do: "next", say: "It counts towards this month's spending. You can set monthly budgets here too." },
            { do: "finish", say: "That's Finances: what you tick off your list, with a price, becomes a purchase. Income and regular bills go under Income and Recurring." }
          ]
        : [
            { page: "cashflow.html", target: section("income.html"), do: "tap", say: "Let's record some money coming in. Tap Income." },
            { page: "income.html", target: "#show-income-form", do: "tap", say: "Tap + Add income." },
            { page: "income.html", target: "#income-source", do: "type", value: "Paycheck", say: "Type Paycheck as where it came from." },
            { page: "income.html", target: "#income-amount", do: "type", value: "1000", say: "Type 1000 as the amount." },
            { page: "income.html", target: "#income-form button[type='submit']", do: "tap", say: "Tap Add." },
            { page: "income.html", target: section("cashflow.html"), do: "tap", say: "Tap Cash flow." },
            { page: "cashflow.html", target: "#cashflow-totals", do: "next", say: "Here's money in and out for the period. Purchases would show here too, from the shopping list." },
            { do: "finish", say: "That's Finances: money in and out, with regular bills and paychecks under Recurring." }
          ]
  }
};

export const hasTutorial = (id) => id in TUTORIALS;

// The walkthrough for a feature, given the features that are on. Steps are worked out once, when it starts.
export function tutorialFor(id, enabled) {
  const tutorial = TUTORIALS[id];
  if (!tutorial) {
    return null;
  }
  const start = typeof tutorial.start === "function" ? tutorial.start(enabled) : tutorial.start;
  // Finances is the name on the tab for the Budget feature
  return { id, title: id === "budget" ? "Finances" : titleOf(id), start, seed: tutorial.seed?.() ?? {}, steps: tutorial.steps(enabled) };
}

// Which features' walkthroughs are still to be offered, saved as one entry, "tutorials", in the person's own
// settings. An account that has no entry was using the app before walkthroughs existed.
export const OFFER_ID = "tutorials";

export function offered(settings) {
  const entry = settings.find((record) => record.id === OFFER_ID);
  return entry ? new Set(Array.isArray(entry.ask) ? entry.ask : []) : null;
}

// The settings with the walkthroughs for "ids" to be offered, or no longer offered
export function withOffers(settings, ids, ask) {
  const next = new Set(offered(settings) ?? []);
  for (const id of ids) {
    if (ask && hasTutorial(id)) {
      next.add(id);
    } else {
      next.delete(id);
    }
  }
  return [...settings.filter((record) => record.id !== OFFER_ID), { id: OFFER_ID, ask: [...next] }];
}
