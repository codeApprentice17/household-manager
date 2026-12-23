// The features a person can turn on or off, and where their pages sit in the toolbar.
// No page or storage code here, so it can be tested on its own.
//
// What is internal and always there is not in this list: sign-in, households, sync and the account page.
// Everything a person actually uses is a feature, including the shopping list and the pantry, and each
// person decides which of them appear. Turning one off only hides it. What it saved stays where it is.
//
// "requires" must be on for the feature to work, so turning it on turns those on too. "suggests" works
// better with, and is offered but never forced.

export const EXTENSIONS = [
  {
    id: "list",
    title: "Shopping list",
    about: "Keep a shopping list, scan barcodes and tick things off as you buy them.",
    requires: [],
    suggests: []
  },
  {
    id: "pantry",
    title: "Pantry",
    about: "See what is at home, and what is about to run out or expire.",
    requires: [],
    suggests: ["list"]
  },
  {
    id: "recipes",
    title: "Recipes",
    about: "Save recipes and share them by link.",
    requires: [],
    suggests: ["list", "pantry"]
  },
  {
    id: "mealplan",
    title: "Meal plan",
    about: "Plan what to eat each day of the week.",
    requires: ["recipes"],
    suggests: []
  },
  {
    id: "nutrition",
    title: "Nutrition",
    about: "Log what you eat and see it against your daily targets. Only you see it, even in a household.",
    requires: [],
    suggests: []
  },
  {
    id: "budget",
    title: "Budget",
    about: "Purchase history, recurring charges and income, cash flow, spending and budgets.",
    requires: [],
    suggests: ["list"]
  }
];

export const IDS = EXTENSIONS.map(({ id }) => id);

// The feature each page belongs to. Pages not listed here (the account page) are always there.
const PAGE_OWNER = {
  "index.html": "list",
  "pantry.html": "pantry",
  "cashflow.html": "budget",
  "income.html": "budget",
  "history.html": "budget",
  "recurring.html": "budget",
  "spending.html": "budget",
  "recipes.html": "recipes",
  "mealplan.html": "mealplan",
  "nutrition.html": "nutrition",
  "nutrition-foods.html": "nutrition",
  "nutrition-targets.html": "nutrition"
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

// What a feature works better with that is not on
export const missingSuggestions = (id, enabled) =>
  (EXTENSIONS.find((extension) => extension.id === id)?.suggests ?? []).filter((other) => !enabled.has(other));

// Whether an account holds anything at all. An account that does not is a new one.
export const hasAnyData = (data) => Object.values(data).some((list) => list.length > 0);

// What an account that has never chosen would see: whatever it already uses. An account with data has
// always had the list and the pantry, so it keeps them. An empty account infers nothing.
export function inferFromData(data) {
  const { history = [], income = [], budgets = [], recurring = [], recipes = [], mealplan = [] } = data;
  if (!hasAnyData(data)) {
    return new Set();
  }
  const ids = ["list", "pantry"];
  const pricedOrFiled = history.some((entry) => entry.price !== undefined || (entry.category && entry.category !== "Grocery"));
  if (income.length > 0 || budgets.length > 0 || recurring.length > 0 || pricedOrFiled) {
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

// The toolbar for a set of enabled features: its tabs, and the groups of pages that share a tab.
// A group with a single page has nothing to switch between, and is left out of the page.
export function layout(enabled) {
  const tabs = [];
  const groups = [];

  if (enabled.has("list")) {
    tabs.push(["index.html", "List"]);
  }
  if (enabled.has("pantry")) {
    tabs.push(["pantry.html", "Pantry"]);
  }

  if (enabled.has("recipes")) {
    tabs.push(["recipes.html", "Recipes"]);
    const pages = [["recipes.html", "Recipes"]];
    if (enabled.has("mealplan")) {
      pages.push(["mealplan.html", "Meal plan"]);
    }
    groups.push({ tab: "recipes.html", label: "Recipe sections", pages });
  }

  if (enabled.has("nutrition")) {
    tabs.push(["nutrition.html", "Nutrition"]);
    groups.push({ tab: "nutrition.html", label: "Nutrition sections", pages: [["nutrition.html", "Today"], ["nutrition-foods.html", "Foods"], ["nutrition-targets.html", "Targets"]] });
  }

  if (enabled.has("budget")) {
    tabs.push(["cashflow.html", "Finances"]);
    groups.push({
      tab: "cashflow.html",
      label: "Finance sections",
      pages: [["cashflow.html", "Cash flow"], ["income.html", "Income"], ["history.html", "Purchases"], ["spending.html", "Spending"], ["recurring.html", "Recurring"]]
    });
  }

  tabs.push(["account.html", "Account"]);
  return { tabs, groups };
}

// Where the app opens: the first feature's page, or the account page when nothing is on
export const homeFor = (enabled) => layout(enabled).tabs[0][0];
