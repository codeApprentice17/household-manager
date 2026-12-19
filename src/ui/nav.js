// The toolbar along the bottom. Each page has an empty <nav class="tab-bar"> naming the tab it belongs under,
// and pages that share a tab also have an empty <nav class="section-nav"> to switch between them.
const TABS = [
  ["index.html", "List", '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'],
  ["pantry.html", "Pantry", '<path d="M5 3h14v18H5zM5 12h14M9 7v2M9 15v2"/>'],
  ["recipes.html", "Recipes", '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>'],
  ["cashflow.html", "Finances", '<path d="M12 3v18M17 6.5H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6.5"/>'],
  ["account.html", "Account", '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-5 8-5s6.5 1 8 5"/>']
];

// The pages that share a tab
const SECTIONS = [
  [
    ["cashflow.html", "Cash flow"],
    ["income.html", "Income"],
    ["history.html", "Purchases"],
    ["spending.html", "Spending"],
    ["recurring.html", "Recurring"]
  ],
  [
    ["recipes.html", "Recipes"],
    ["mealplan.html", "Meal plan"]
  ]
];

const bar = document.querySelector("nav.tab-bar");

bar.innerHTML = TABS.map(([page, name, icon]) => {
  const current = page === bar.dataset.current ? ' aria-current="page"' : "";
  return `<a href="${page}"${current}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg> ${name}</a>`;
}).join("");

const sections = document.querySelector("nav.section-nav");

if (sections) {
  const group = SECTIONS.find((pages) => pages.some(([page]) => page === sections.dataset.current));
  sections.innerHTML = group.map(([page, name]) => {
    const current = page === sections.dataset.current ? ' aria-current="page"' : "";
    return `<a href="${page}"${current}>${name}</a>`;
  }).join("");
}
