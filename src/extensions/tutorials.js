// The hands-on tutorial of each page: what is there to practise on, and what to do in turn. No page code here.
//
// A step has the text to show, and:
//   tap     what has to be tapped. Nothing else on the page answers.
//   field   the box it is about, which can be used as well
//   fill    [box, value, the value in words]: what has to be put in before tapping
//   gone    it is done once this is no longer showing
//   until   it is done once this is showing, so the tap may take several goes
//   fleeting  what to tap goes away by itself, and then the step is over
//   show    something to look at, for a step with nothing to do
//   needs   a feature that has to be on
// Without gone or until, a step is done once it has been tapped.
import {
  STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, RECIPES_KEY, FOODS_KEY, INCOME_KEY
} from "../data/keys.js";

const NEXT = ".step-next";
const CHECK = ".step-check";
const save = (form) => `${form} .recurring-every > [type="submit"]`;

const answer = (field, value, text, words = value) => ({ text, field, tap: NEXT, fill: [[field, value, words]], gone: field });
const skipRest = (text) => ({ text, tap: NEXT, until: CHECK });

const toast = {
  id: "practice-toast", name: "Toast", basis: { amount: 100, unit: "g" }, source: "manual",
  portion: { label: "1 slice", nutrients: { calories: 90, protein: 3, carbs: 17, fat: 1, fiber: 1 } }
};
const bought = (name, now, details) => ({ id: `practice-${name}`, name, quantity: 1, store: "", purchasedAt: now.toISOString(), ...details });

export const TUTORIALS = {
  "index.html": {
    title: "the shopping list",
    lists: () => ({ [STORAGE_KEY]: [{ id: "practice-bread", name: "Bread", completed: false, quantity: 1, store: "" }] }),
    steps: [
      { text: "Let's put milk on the list. Tap “+ Add item”.", tap: "#show-item-form" },
      answer("#item-input", "Milk", "Type “Milk”, then tap Next."),
      answer("#item-quantity", "2", "Make it 2, then tap Next."),
      skipRest("The rest is optional. Keep tapping Next to leave it as it is."),
      { text: "Here is what you said. Tap Quantity to change it.", tap: '#item-form [aria-label^="Change Quantity"]' },
      answer("#item-quantity", "3", "Make it 3, then tap Done."),
      { text: "All good. Tap “Add item”.", tap: save("#item-form"), gone: "#item-form" },
      { text: "The bin deletes. Tap it beside Bread, and agree when asked.", tap: '[aria-label="Delete Bread"]', gone: '[aria-label="Delete Bread"]' },
      { text: "Changed your mind? Tap Undo before it goes away.", tap: ".toast button", fleeting: true },
      { text: "In the store, tick what you pick up. Tick Milk.", tap: '[aria-label="Mark Milk complete" i]', gone: '[aria-label="Mark Milk complete" i]' },
      { text: "Milk is off the list, and in your pantry.", needs: "pantry", show: "#shopping-list" },
      { text: "That's it! The pencil beside an item changes it.", show: "#shopping-list" }
    ]
  },
  "pantry.html": {
    title: "the pantry",
    lists: () => ({ [PANTRY_KEY]: [{ id: "item-rice", name: "Rice", quantity: 2 }] }),
    steps: [
      { text: "Let's add pasta you already have. Tap “+ Add item”.", tap: "#show-pantry-form" },
      answer("#pantry-name", "Pasta", "Type “Pasta”, then tap Next."),
      answer("#pantry-quantity", "1", "One packet is right. Tap Next."),
      skipRest("The rest is optional, such as when it expires. Keep tapping Next."),
      { text: "Check it, then tap Add.", tap: save("#pantry-form"), gone: "#pantry-form" },
      { text: "Used some rice? Tap − to count it down.", tap: '[aria-label="One less Rice"]' },
      { text: "That's it! Groceries you tick off your shopping list arrive here by themselves.", needs: "list", show: "#pantry-list" },
      { text: "The pencil changes an item, and the bin removes it.", show: "#pantry-list" }
    ]
  },
  "recipes.html": {
    title: "recipes",
    lists: () => ({ [PANTRY_KEY]: [{ id: "item-eggs", name: "Eggs", quantity: 6 }] }),
    steps: [
      { text: "Let's add a recipe. Tap “+ Add recipe”.", tap: "#show-recipe-form" },
      answer("#recipe-name", "Pancakes", "Type “Pancakes”, then tap Next."),
      answer("#recipe-servings", "4", "Say it serves 4, then tap Next."),
      {
        text: "Type “Flour”, then choose it from the list.",
        field: '.recipe-ingredient [data-part="name"]',
        tap: '.recipe-ingredient [role="option"]',
        fill: [['.recipe-ingredient [data-part="name"]', "Flour", "Flour"]],
        gone: '.recipe-ingredient.naming [data-part="name"]'
      },
      {
        text: "How much? Put 2 cups. Then tap “+ Another ingredient”.",
        tap: "#add-ingredient",
        fill: [['.recipe-ingredient [data-part="quantity"]', "2", "2"], ['.recipe-ingredient [data-part="unit"]', "cup", "cup"]],
        until: '.recipe-ingredient.naming [data-part="name"]'
      },
      {
        text: "Type “Eggs”, then choose it from the list.",
        field: '.recipe-ingredient.naming [data-part="name"]',
        tap: '.recipe-ingredient.naming [role="option"]',
        fill: [['.recipe-ingredient.naming [data-part="name"]', "Eggs", "Eggs"]],
        gone: '.recipe-ingredient.naming [data-part="name"]'
      },
      {
        text: "Put 2 whole eggs. That's all of them, so tap Next.",
        tap: NEXT,
        fill: [['.recipe-ingredient:not(.folded) [data-part="quantity"]', "2", "2"], ['.recipe-ingredient:not(.folded) [data-part="unit"]', "whole", "whole"]],
        gone: "#recipe-ingredients"
      },
      answer("#recipe-steps", "Mix and fry.", "Type “Mix and fry.”, then tap Next."),
      skipRest("The rest is optional. Keep tapping Next."),
      { text: "Check it, then tap “Add recipe”.", tap: save("#recipe-form"), gone: "#recipe-form" },
      { text: "It says what you are missing. Tap to put it on your shopping list.", needs: "list", tap: ".add-missing" },
      { text: "That's it! Open any recipe to see what you have for it.", show: "#recipe-view h2" }
    ]
  },
  "mealplan.html": {
    title: "the meal plan",
    lists: () => ({
      [RECIPES_KEY]: [{ id: "practice-recipe", name: "Pancakes", servings: 4, ingredients: [{ quantity: "2", unit: "cup", name: "Flour" }], steps: ["Mix and fry."] }]
    }),
    steps: [
      { text: "Let's plan today. Tap “+ Add meal”.", tap: "#meal-days .today > button" },
      { text: "Choose Pancakes, then tap Add.", field: "#meal-recipe", tap: save("#meal-form"), fill: [["#meal-recipe", "practice-recipe", "Pancakes"]], gone: "#meal-form" },
      { text: "See what the week still needs. Tap here.", needs: "list", tap: "#meal-shop", gone: "#meal-shop" },
      { text: "Untick what you don't need. For now, tap “Add to shopping list”.", needs: "list", tap: save("#meal-shop-form"), gone: "#meal-shop-form" },
      { text: "That's it! Your week is planned.", show: "#meal-days .today" }
    ]
  },
  "nutrition.html": {
    title: "logging what you eat",
    lists: () => ({ [FOODS_KEY]: [toast] }),
    steps: [
      { text: "Type “Toast”, then choose it. Foods you have had before show up like this.", field: "#food-name", tap: "#food-suggestions button", fill: [["#food-name", "Toast", "Toast"]], gone: "#food-name" },
      answer("#food-servings", "2", "You had 2 slices. Put 2, then tap Next."),
      { text: "Tap “Add food”.", tap: save("#food-form"), until: "#food-name" },
      answer("#food-name", "Apple pie", "Now something new. Type “Apple pie”, then tap Next."),
      answer("#food-calories", "300", "Put 300 calories, from the label. Then tap Next."),
      answer("#food-servings", "1", "You had 1. Tap Next."),
      skipRest("The rest is optional. Keep tapping Next."),
      { text: "Tap “Add food”.", tap: save("#food-form"), until: "#food-name" },
      { text: "That's it! Today's totals add up here.", show: "#today-totals" }
    ]
  },
  "nutrition-foods.html": {
    title: "your foods",
    lists: () => ({ [FOODS_KEY]: [toast] }),
    steps: [
      { text: "Let's correct a food. Tap the pencil beside Toast.", tap: '[aria-label="Edit Toast"]' },
      { text: "Tap Calories to change it.", tap: '#edit-form [aria-label^="Change Calories"]' },
      answer("#edit-calories", "100", "Make it 100, then tap Done."),
      { text: "Tap “Save food”.", tap: save("#edit-form"), gone: "#edit-form" },
      { text: "That's it! Days you have already logged stay as they were.", show: "#foods-rows" }
    ]
  },
  "nutrition-targets.html": {
    title: "daily targets",
    lists: () => ({}),
    steps: [
      { text: "Tap Calories to set your own amount.", tap: '#target-form [aria-label^="Change Calories"]' },
      answer("#target-calories", "1800", "Make it 1800, then tap Done."),
      { text: "Tap “Save targets”.", tap: '#target-form > [type="submit"]' },
      { text: "That's it! The Today page counts towards these.", show: "#target-form" }
    ]
  },
  "cashflow.html": {
    title: "cash flow",
    lists: (now) => ({
      [INCOME_KEY]: [{ id: "practice-pay", source: "Acme", amount: 1500, type: "Paycheck", date: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-") }],
      [HISTORY_KEY]: [bought("Groceries", now, { price: 120 })]
    }),
    steps: [
      { text: "This page shows what came in and went out. Tap “This month”.", tap: '[data-preset="this-month"]' },
      { text: "Here is the month: money in, money out, and what is left.", show: "#cashflow-totals" },
      { text: "Money in comes from Income. Money out comes from Purchases and Recurring. Each of those pages has its own ? to show you how.", show: ".section-nav" }
    ]
  },
  "income.html": {
    title: "income",
    lists: () => ({}),
    steps: [
      { text: "Let's add a paycheck. Tap “+ Add income”.", tap: "#show-income-form" },
      answer("#income-source", "Acme", "Who paid you? Type “Acme”, then tap Next."),
      answer("#income-amount", "1500", "Put 1500, then tap Next."),
      skipRest("It starts with today's date. Keep tapping Next."),
      { text: "Check it, then tap Add.", tap: save("#income-form"), gone: "#income-form" },
      { text: "That's it! For pay that repeats, use Recurring.", show: "#income-list" }
    ]
  },
  "recurring.html": {
    title: "recurring bills and income",
    lists: () => ({}),
    steps: [
      { text: "Let's add a monthly bill. Tap “+ Add recurring purchase”.", tap: "#show-recurring-form" },
      answer("#recurring-name", "Internet", "Type “Internet”, then tap Next."),
      answer("#recurring-price", "60", "Put 60, then tap Next."),
      { text: "Every 1 month is right. Tap Next.", field: "#recurring-every-step", tap: NEXT, gone: "#recurring-every" },
      skipRest("It starts today. Keep tapping Next."),
      { text: "Check it, then tap Add.", tap: save("#recurring-form"), gone: "#recurring-form" },
      { text: "That's it! Each month it is added to your purchases by itself. Repeating income works the same way.", show: "#recurring-list" }
    ]
  },
  "spending.html": {
    title: "spending and budgets",
    lists: (now) => ({ [HISTORY_KEY]: [bought("Groceries", now, { price: 120 })] }),
    steps: [
      { text: "Let's set a monthly budget. Tap “Set budgets”.", tap: "#edit-budgets" },
      { text: "Tap Grocery.", tap: '#budget-form [aria-label^="Change Grocery"]' },
      answer('[data-category="Grocery"]', "400", "Put 400, then tap Done."),
      { text: "Tap Save.", tap: save("#budget-form"), gone: "#budget-form" },
      { text: "That's it! The bar fills up as you spend.", show: "#budget-list" }
    ]
  },
  "history.html": {
    title: "your purchases",
    lists: (now) => ({ [HISTORY_KEY]: [bought("Milk", now)] }),
    steps: [
      { text: "This milk has no price, so it does not count as spending yet. Tap its pencil.", tap: '[aria-label="Edit Milk in history"]' },
      { text: "Tap Unit price.", tap: '#history-list [aria-label="Add Unit price"]' },
      answer('#history-list [name="price"]', "4.50", "Put 4.50, then tap Done."),
      { text: "Tap Save.", tap: save("#history-list form"), gone: "#history-list form" },
      { text: "That's it! What you tick off your shopping list shows up here.", show: "#history-list" }
    ]
  }
};

export const tutorialSteps = (page, enabled) => TUTORIALS[page].steps.filter(({ needs }) => !needs || enabled.has(needs));

// Offered without being asked for on the first page of each feature. The others have it under their "?".
export const OFFERED = ["index.html", "pantry.html", "recipes.html", "mealplan.html", "nutrition.html", "cashflow.html"];
