// The walkthroughs (see extensions/tutorials.js): the offer the first time a feature is opened, the ? button that
// replays one, and the walkthrough itself. While one runs the page is dimmed except for the one thing to use next,
// and only that responds. Its progress is kept in this tab's sessionStorage with the practice copy of the lists,
// so it carries on across pages, and a closed tab takes both with it.
import { practiceState, setPracticeState, startPractice, endPractice, loadList, saveList } from "../data/storage.js";
import { SETTINGS_KEY } from "../data/keys.js";
import { extensionOfPage } from "../extensions/registry.js";
import { currentState } from "../extensions/current.js";
import { tutorialFor, hasTutorial, offered, withOffers } from "../extensions/tutorials.js";
import { isSynced } from "../cloud/sync.js";
import { showToast } from "./toast.js";
import { element } from "./dom.js";

// Shown after a walkthrough ends, on the page it ended on
const ENDED_KEY = "shopping-list-practice-ended";

// What people call each feature, where that differs from its title
const NAMES = { list: "shopping list", pantry: "pantry", recipes: "recipes", mealplan: "meal plan", nutrition: "nutrition", budget: "Finances" };
const nameOf = (id) => NAMES[id] ?? id;

// The page this is, and the feature it belongs to, found when the page is set up
let page = null;
let feature = null;

// A walkthrough needs a tab of its own to keep its progress in
function sessionWorks() {
  try {
    return Boolean(globalThis.sessionStorage);
  } catch {
    return false;
  }
}

const go = (file) => {
  const event = new window.CustomEvent("tutorial-navigate", { cancelable: true, detail: { to: file } });
  // Tests listen for this and cancel it, because a test window cannot navigate
  if (window.dispatchEvent(event)) {
    if (file === page) {
      window.location.reload();
    } else {
      window.location.assign(file);
    }
  }
};

export function startTutorial(id) {
  const { enabled } = currentState();
  const tutorial = tutorialFor(id, enabled);
  if (!tutorial || !startPractice({ id, step: 0, enabled: [...enabled] }, tutorial.seed)) {
    return;
  }
  go(tutorial.start);
}

function stopTutorial() {
  endPractice();
  try {
    globalThis.sessionStorage?.setItem(ENDED_KEY, "yes");
  } catch {
    // Only the message after it is lost
  }
  go(page);
}

// ---- Offering a walkthrough ----

const settings = () => loadList(SETTINGS_KEY);

function pageIsShowing() {
  const main = document.querySelector("main");
  return main && !main.hidden && !document.querySelector("#first-run") && !document.body.classList.contains("signed-out") && isSynced();
}

let offer = null;

function closeOffer() {
  offer?.remove();
  offer = null;
}

// "asked" is true when the person tapped ?, and false when the app offers it by itself
function showOffer(id, asked) {
  closeOffer();
  const never = asked
    ? null
    : element("button", { type: "button", className: "link-button" }, "Don't ask again");
  const start = element("button", { type: "button", className: "tutorial-start" }, "Start");
  const later = element("button", { type: "button" }, asked ? "Cancel" : "Not now");
  offer = element(
    "aside",
    { className: "tutorial-offer", id: "tutorial-offer" },
    element("p", {}, element("strong", {}, asked ? `Walk through the ${nameOf(id)}?` : `New to the ${nameOf(id)}?`)),
    element("p", {}, "A one-minute walkthrough, with practice items. Your own are out of sight until it ends, and nothing of yours is changed."),
    element("div", { className: "tutorial-offer-buttons" }, start, later, ...(never ? [never] : []))
  );
  offer.setAttribute("aria-label", "Walkthrough");
  const heading = document.querySelector(".page-title") ?? document.querySelector("main h1");
  heading?.after(offer);
  start.addEventListener("click", () => {
    saveList(SETTINGS_KEY, withOffers(settings(), [id], false));
    startTutorial(id);
  });
  later.addEventListener("click", closeOffer);
  never?.addEventListener("click", () => {
    saveList(SETTINGS_KEY, withOffers(settings(), [id], false));
    closeOffer();
  });
  (asked ? start : offer).focus?.();
}

let offeredHere = false;
let told = false;

// Looked at again whenever the page redraws, because settings can arrive from the cloud after the page opens
function checkOffers() {
  if (!pageIsShowing()) {
    return;
  }
  const { enabled, newAccount } = currentState();
  const saved = settings();
  const asking = offered(saved);
  // Someone who was using the app before walkthroughs existed is told about them once, and not interrupted
  if (asking === null) {
    if (!newAccount && !told) {
      told = true;
      saveList(SETTINGS_KEY, withOffers(saved, [], false));
      showToast("New: tap ? at the top of a page for a one-minute walkthrough of it.");
    }
    return;
  }
  if (!offeredHere && feature && enabled.has(feature) && asking.has(feature)) {
    offeredHere = true;
    showOffer(feature, false);
  }
}

// The ? beside the page's heading
function addHelpButton() {
  const heading = document.querySelector("main h1");
  if (!heading || !feature || !hasTutorial(feature)) {
    return;
  }
  const wrapper = element("div", { className: "page-title" });
  heading.before(wrapper);
  const button = element("button", { type: "button", className: "help-button", id: "tutorial-help" }, "?");
  button.setAttribute("aria-label", `Walkthrough of the ${nameOf(feature)}`);
  button.addEventListener("click", () => showOffer(feature, true));
  wrapper.append(heading, button);
}

// ---- Running one ----

const normal = (text) => String(text ?? "").trim().toLowerCase();

// Something hidden cannot be pointed at. Where the page has a layout, anything without a box is hidden too.
function isShown(node) {
  if (node.closest("[hidden]")) {
    return false;
  }
  const folded = node.parentElement?.closest("details:not([open])");
  if (folded && !node.closest("summary")?.parentElement?.isSameNode(folded)) {
    return false;
  }
  const laidOut = document.documentElement.getClientRects().length > 0;
  return !laidOut || node.getClientRects().length > 0;
}

function resolve(step) {
  if (!step.target) {
    return null;
  }
  const found = typeof step.target === "function" ? step.target(document) : document.querySelector(step.target);
  return found && isShown(found) ? found : null;
}

function run(state) {
  const tutorial = tutorialFor(state.id, new Set(state.enabled));
  const step = tutorial?.steps[state.step];
  if (!step) {
    endPractice();
    return;
  }
  const total = tutorial.steps.length;
  const away = step.do !== "finish" && step.page !== page;

  const shades = ["top", "left", "right", "bottom"].map((side) => element("div", { className: `tutorial-shade tutorial-shade-${side}` }));
  const ring = element("div", { className: "tutorial-ring" });
  // Over the thing being shown, when it is only to be looked at
  const cover = element("div", { className: "tutorial-cover" });
  const say = element("p", { className: "tutorial-say", id: "tutorial-say" });
  say.setAttribute("aria-live", "polite");
  const progress = element("p", { className: "tutorial-progress" }, `${tutorial.title} walkthrough · ${Math.min(state.step + 1, total)} of ${total}`);
  const next = element("button", { type: "button", className: "tutorial-next", hidden: true }, "Next");
  const skip = element("button", { type: "button", className: "link-button tutorial-skip" }, "Skip walkthrough");
  const card = element("section", { className: "tutorial-card", id: "tutorial-card" }, progress, say, element("div", { className: "tutorial-buttons" }, next, skip));
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-labelledby", "tutorial-say");
  const overlay = element("div", { className: "tutorial", id: "tutorial" }, ...shades, ring, cover, card);
  document.body.append(overlay);
  document.body.classList.add("in-tutorial");

  const advance = () => {
    setPracticeState({ ...state, step: state.step + 1 });
    // Once the page has done what was asked of it, so that what comes next is there to point at
    setTimeout(() => {
      overlay.remove();
      stop();
      run(practiceState());
    }, 50);
  };

  skip.addEventListener("click", stopTutorial);

  if (away) {
    say.textContent = `You left the ${nameOf(state.id)} walkthrough.`;
    next.textContent = "Back to it";
    next.hidden = false;
    next.addEventListener("click", () => go(step.page));
    skip.textContent = "End walkthrough";
  } else if (step.do === "finish") {
    say.textContent = `${step.say} Tap Finish to clear the practice items.`;
    next.textContent = "Finish";
    next.hidden = false;
    next.addEventListener("click", stopTutorial);
    skip.hidden = true;
  } else {
    say.textContent = step.say;
    // Only once it shows: for a step done by tapping the thing itself, it shows only if that thing never appears
    next.addEventListener("click", () => !next.hidden && advance());
  }

  let target = null;
  let focused = false;
  let scrolledAt = -100;
  let frames = 0;
  let waited = 0;
  let frame = 0;

  // Every side set each time, so that nothing from an earlier frame is left over
  function shade(node, top, left, right, bottom) {
    Object.assign(node.style, { top: `${top}px`, left: `${left}px`, width: `${Math.max(0, right - left)}px`, height: `${Math.max(0, bottom - top)}px` });
  }

  function place() {
    frames += 1;
    target = away || step.do === "finish" ? null : resolve(step);
    const pad = 6;
    // The toolbar along the bottom sits over the page, so what is behind it cannot be tapped
    const bar = document.querySelector("nav.tab-bar");
    const barTop = bar && !bar.hidden ? bar.getBoundingClientRect().top : window.innerHeight;
    if (target) {
      const inBar = Boolean(bar?.contains(target));
      const seen = target.getBoundingClientRect();
      // Brought into sight when it is not, checked again in case the page redraws, and never when it is in the
      // toolbar or a message fixed to the screen
      if (!inBar && (seen.top < 0 || seen.bottom > barTop) && frames - scrolledAt > 30) {
        scrolledAt = frames;
        target.scrollIntoView?.({ block: "center" });
      }
      if (!focused) {
        focused = true;
        if (["type", "fill", "choose", "tap"].includes(step.do)) {
          target.focus?.({ preventScroll: true });
        }
      }
      const box = target.getBoundingClientRect();
      const top = Math.max(0, box.top - pad);
      const left = Math.max(0, box.left - pad);
      const right = Math.min(window.innerWidth, box.right + pad);
      const bottom = Math.min(inBar ? window.innerHeight : barTop, box.bottom + pad);
      shade(shades[0], 0, 0, window.innerWidth, top);
      shade(shades[1], top, 0, left, bottom);
      shade(shades[2], top, right, window.innerWidth, bottom);
      shade(shades[3], bottom, 0, window.innerWidth, window.innerHeight);
      for (const part of [ring, cover]) {
        Object.assign(part.style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      }
      ring.hidden = false;
      cover.hidden = !(step.do === "next" && !step.interact);
      // The card goes wherever the thing pointed at is not
      card.classList.toggle("tutorial-card-top", (box.top + box.bottom) / 2 > window.innerHeight / 2);
    } else {
      // Nothing to point at yet: the whole page is covered
      shade(shades[0], 0, 0, window.innerWidth, window.innerHeight);
      for (const other of shades.slice(1)) {
        shade(other, 0, 0, 0, 0);
      }
      ring.hidden = cover.hidden = true;
      card.classList.remove("tutorial-card-top");
    }
    // Above the toolbar along the bottom
    card.style.setProperty("--above-bar", `${Math.max(0, window.innerHeight - barTop)}px`);

    if (!away && step.do !== "finish") {
      if (step.do === "next") {
        next.hidden = false;
      } else if (step.do === "fill") {
        next.hidden = false;
        next.disabled = !(target && normal(target.value));
      } else if (!target) {
        // Something the walkthrough expected is not there, so nobody is left stuck
        waited += 1;
        if (waited > 240) {
          next.hidden = false;
          next.textContent = "Continue";
        }
      }
    }
    // Followed frame by frame, because the page moves under it as it scrolls and redraws. Without a layout, as in
    // the tests, there is nothing to follow.
    if (document.documentElement.getClientRects().length > 0) {
      frame = window.requestAnimationFrame(place);
    }
  }

  const within = (node) => target && (target === node || target.contains(node));

  function onClick(event) {
    if (step.do === "tap" && within(event.target)) {
      advance();
    }
  }
  function onInput(event) {
    if (step.do === "type" && within(event.target) && normal(event.target.value) === normal(step.value)) {
      // A moment to see it typed
      setTimeout(() => normal(event.target.value) === normal(step.value) && advance(), 400);
    }
  }
  function onChange(event) {
    if (step.do === "choose" && within(event.target)) {
      const chosen = event.target.selectedOptions?.[0]?.textContent;
      if (normal(chosen) === normal(step.value)) {
        advance();
      }
    }
  }
  function onKey(event) {
    // Enter would send a form before the walkthrough gets to that step
    if (event.key === "Enter" && (step.do === "type" || step.do === "fill") && event.target.tagName === "INPUT") {
      event.preventDefault();
    }
  }
  function onFocus(event) {
    // The keyboard stays on the thing to use, or on the card
    if (!within(event.target) && !card.contains(event.target)) {
      const to = target ?? (next.hidden ? skip : next);
      to.focus();
    }
  }
  document.addEventListener("click", onClick, true);
  document.addEventListener("input", onInput, true);
  document.addEventListener("change", onChange, true);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("focusin", onFocus);

  function stop() {
    window.cancelAnimationFrame?.(frame);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("focusin", onFocus);
  }

  place();
  if (away || step.do === "finish") {
    next.focus();
  }
}

function init() {
  page = document.body.dataset.page ?? document.querySelector("nav.section-nav")?.dataset.current ?? null;
  feature = page ? extensionOfPage(page) : null;
  offer = null;
  offeredHere = false;
  told = false;
  if (!sessionWorks()) {
    return;
  }
  const state = practiceState();
  if (state) {
    run(state);
    return;
  }
  if (globalThis.sessionStorage.getItem(ENDED_KEY)) {
    globalThis.sessionStorage.removeItem(ENDED_KEY);
    showToast("Walkthrough over. The practice items are gone, and your own are back.");
  }
  addHelpButton();
  checkOffers();
  window.addEventListener("storage", checkOffers);
}

// Called by the toolbar on every page. Runs after the page's own script has drawn it.
export function setUpTutorials() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    setTimeout(init);
  }
}
