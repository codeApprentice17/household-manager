// The parts of the app a person can turn on or off, and where their pages sit in the toolbar.
// No page or storage code here, so it can be tested on its own.
//
// Core is always on: the list, the pantry, purchases and recurring purchases, and the account.
// Turning an extension off only hides it. What it saved stays where it is.

export const EXTENSIONS = [
  { id: "recipes", title: "Recipes", about: "Save recipes and share them by link.", requires: [] },
  { id: "mealplan", title: "Meal plan", about: "Plan what to eat each day of the week.", requires: ["recipes"] },
  { id: "budget", title: "Budget", about: "Cash flow, income, spending and budgets.", requires: [] }
];

export const IDS = EXTENSIONS.map(({ id }) => id);

// The extension each page belongs to. Pages not listed here are core.
const PAGE_OWNER = {
  "cashflow.html": "budget",
  "income.html": "budget",
  "spending.html": "budget",
  "recipes.html": "recipes",
  "mealplan.html": "mealplan"
};

export const extensionOfPage = (page) => PAGE_OWNER[page] ?? null;

export const titleOf = (id) => EXTENSIONS.find((extension) => extension.id === id)?.title ?? id;

// The ids asked for, with everything they need added. Unknown ids are dropped, so a newer copy of the
// app can have saved ones this copy has never heard of.
export function withRequirements(ids) {
  const wanted = new Set();
  const add = (id) => {
    const extension = EXTENSIONS.find((candidate) => candidate.id === id);
    if (!extension || wanted.has(id)) {
      return;
    }
    wanted.add(id);
    extension.requires.forEach(add);
  };
  ids.forEach(add);
  return wanted;
}

// What an account that has never chosen would see: whatever it already uses. An empty account sees
// only the core.
export function inferFromData({ history = [], income = [], budgets = [], recipes = [], mealplan = [] }) {
  const ids = [];
  const pricedOrFiled = history.some((entry) => entry.price !== undefined || (entry.category && entry.category !== "Grocery"));
  if (income.length > 0 || budgets.length > 0 || pricedOrFiled) {
    ids.push("budget");
  }
  if (recipes.length > 0) {
    ids.push("recipes");
  }
  if (mealplan.length > 0) {
    ids.push("mealplan");
  }
  return withRequirements(ids);
}

// The toolbar for a set of enabled extensions: its tabs, and the groups of pages that share a tab.
// A group with a single page has nothing to switch between, and is left out of the page.
export function layout(enabled) {
  const tabs = [["index.html", "List"], ["pantry.html", "Pantry"]];
  const groups = [];

  if (enabled.has("recipes")) {
    tabs.push(["recipes.html", "Recipes"]);
    const pages = [["recipes.html", "Recipes"]];
    if (enabled.has("mealplan")) {
      pages.push(["mealplan.html", "Meal plan"]);
    }
    groups.push({ tab: "recipes.html", label: "Recipe sections", pages });
  }

  if (enabled.has("budget")) {
    tabs.push(["cashflow.html", "Finances"]);
    groups.push({
      tab: "cashflow.html",
      label: "Finance sections",
      pages: [["cashflow.html", "Cash flow"], ["income.html", "Income"], ["history.html", "Purchases"], ["spending.html", "Spending"], ["recurring.html", "Recurring"]]
    });
  } else {
    // Without Budget, purchases and recurring purchases sit with the pantry they feed
    groups.push({
      tab: "pantry.html",
      label: "Pantry sections",
      pages: [["pantry.html", "Pantry"], ["history.html", "Purchases"], ["recurring.html", "Recurring"]]
    });
  }

  tabs.push(["account.html", "Account"]);
  return { tabs, groups };
}
