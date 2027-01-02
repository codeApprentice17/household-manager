// The toolbar along the bottom. Each page has an empty <nav class="tab-bar"> naming the tab it belongs under,
// and pages that share a tab also have an empty <nav class="section-nav"> to switch between them.
// Which tabs and pages there are depends on the features the person has turned on (see extensions/).
import { layout, extensionOfPage, homeFor, titleOf } from "../extensions/registry.js";
import { currentState } from "../extensions/current.js";
import { updateFirstRun } from "./first-run.js";
import { createNews } from "./news.js";
import { CHANGELOG } from "../data/changelog.js";
import { isSynced } from "../cloud/sync.js";
import { isPractising } from "../data/practice.js";
import { beginIfAsked, updateTutorial } from "./tutorial.js";

const ICONS = {
  "index.html": '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  "pantry.html": '<path d="M5 3h14v18H5zM5 12h14M9 7v2M9 15v2"/>',
  "recipes.html": '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>',
  "nutrition.html": '<path d="M6 3v6a2 2 0 0 0 4 0V3M8 11v10M17 21v-7h-2V9c0-3 1-5 3-6v18"/>',
  "cashflow.html": '<path d="M12 3v18M17 6.5H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6.5"/>',
  "account.html": '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-5 8-5s6.5 1 8 5"/>'
};

const bar = document.querySelector("nav.tab-bar");
const sections = document.querySelector("nav.section-nav");
const main = document.querySelector("main");
// What the page itself says its tab is, for a page that no feature moves
const ownTab = bar.dataset.current;
// The page's own file name: set on the body, or else named by its section bar. The account page has neither.
const page = document.body.dataset.page ?? sections?.dataset.current;

const link = (file, name, current, icon = "") =>
  `<a href="${file}"${file === current ? ' aria-current="page"' : ""}>${icon ? `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg> ` : ""}${name}</a>`;

// Shown in place of a page whose feature is off
const notice = document.createElement("div");
notice.className = "container extension-off";
notice.hidden = true;
main?.after(notice);

let drawn = "";

// The page's card of what is new stands above it. The Account page also shows the version, at the bottom.
const named = (page ?? ownTab).replace(".html", "");
let card = null;
let about = null;

function updateNews({ newAccount }, off) {
  const news = createNews(CHANGELOG);
  if (newAccount && isSynced()) {
    news.catchUp();
  }
  // Not over the sign-in screen or a tutorial, and not until it is known whether the account is new
  const quiet = off || !isSynced() || isPractising() || document.body.classList.contains("signed-out");
  if (quiet) {
    card?.remove();
    card = null;
  } else if (!card?.isConnected) {
    card = news.card(named);
    if (card) {
      main.before(card);
    }
  }
  if (named === "account" && !about) {
    about = news.about();
    main.append(about);
  }
}

// A page that is off and was the front door goes to the first feature that is on. Tests listen for this event
// and cancel it, because a test window cannot navigate.
function goHome(enabled) {
  const target = homeFor(enabled);
  const redirect = new window.CustomEvent("home-redirect", { cancelable: true, detail: { to: target } });
  if (window.dispatchEvent(redirect)) {
    window.location.replace(target);
  }
}

function draw() {
  const state = currentState();
  const { enabled } = state;
  const { tabs, groups } = layout(enabled);
  const group = page ? groups.find(({ pages }) => pages.some(([file]) => file === page)) : null;
  const tab = group?.tab ?? ownTab;

  // The toolbar is rebuilt only when it changes, so that a badge on a tab is not lost to a redraw
  const signature = JSON.stringify([tabs, tab, group?.pages, group?.label]);
  if (signature !== drawn) {
    drawn = signature;
    const account = bar.querySelector('a[href="account.html"]');
    const badge = account?.dataset.badge;
    const label = account?.getAttribute("aria-label");
    bar.dataset.current = tab;
    bar.innerHTML = tabs.map(([file, name]) => link(file, name, tab, ICONS[file])).join("");
    if (badge) {
      const rebuilt = bar.querySelector('a[href="account.html"]');
      rebuilt.dataset.badge = badge;
      rebuilt.setAttribute("aria-label", label);
    }
    if (sections) {
      const several = group && group.pages.length > 1;
      sections.hidden = !several;
      sections.innerHTML = several ? group.pages.map(([file, name]) => link(file, name, page)).join("") : "";
      if (several) {
        sections.setAttribute("aria-label", group.label);
      }
    }
  }

  // A page whose feature is off says so, and keeps its contents out of sight
  const needed = page ? extensionOfPage(page) : null;
  const off = needed !== null && !enabled.has(needed);
  notice.hidden = !off;
  if (main) {
    main.hidden = off;
  }
  if (off) {
    notice.replaceChildren();
    const heading = document.createElement("h1");
    heading.textContent = `${titleOf(needed)} is turned off`;
    const text = document.createElement("p");
    text.append("Nothing has been deleted. Turn it on under Features on the ");
    const account = document.createElement("a");
    account.href = "account.html";
    account.textContent = "Account page";
    text.append(account, ".");
    notice.append(heading, text);
    if (page === "index.html") {
      goHome(enabled);
    }
  }

  // Parts of a page that belong to a feature
  for (const part of document.querySelectorAll("[data-extension]")) {
    part.hidden = !enabled.has(part.dataset.extension);
  }

  updateNews(state, off);
  updateFirstRun(state);
  updateTutorial({ page, on: !off, newAccount: state.newAccount });
}

// Before the page's own script runs, so that it starts on the practice data
beginIfAsked(page, currentState().enabled);
draw();
// Changes arrive from other pages, from the cloud, and from the Features panel
window.addEventListener("storage", draw);
window.addEventListener("pageshow", draw);
