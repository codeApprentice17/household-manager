// The toolbar along the bottom. Each page has an empty <nav class="tab-bar"> naming the tab it belongs under.
const TABS = [
  ["index.html", "List", '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'],
  ["pantry.html", "Pantry", '<path d="M5 3h14v18H5zM5 12h14M9 7v2M9 15v2"/>'],
  ["recipes.html", "Recipes", '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>'],
  ["history.html", "History", '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'],
  ["account.html", "Account", '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-5 8-5s6.5 1 8 5"/>']
];

const bar = document.querySelector("nav.tab-bar");

bar.innerHTML = TABS.map(([page, name, icon]) => {
  const current = page === bar.dataset.current ? ' aria-current="page"' : "";
  return `<a href="${page}"${current}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg> ${name}</a>`;
}).join("");
