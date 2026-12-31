// Runs a page's tutorial: points at one thing at a time, and lets nothing else be used until it is done. It works on practice
// data (data/practice.js). Starting and ending both load the page afresh, so that nothing of one is left over in the other.
import { OFFERED, TUTORIALS, tutorialSteps } from "../extensions/tutorials.js";
import { isSynced } from "../cloud/sync.js";
import { TUTORIALS_KEY } from "../data/keys.js";
import { beginPractice, endPractice, isPractising } from "../data/practice.js";
import { loadList, saveList } from "../data/storage.js";
import { element } from "./dom.js";

// Passes the wish to start across loading the page. Only for this tab, and used up at once.
const START = "shopping-list-start-tutorial";
// How long to wait for something that should be there, in milliseconds
const PATIENCE = 3000;
const GAP = 12;

// Tests listen for this event and cancel it, because a test window cannot load itself again
function reload(page) {
  const asked = new window.CustomEvent("tutorial-reload", { cancelable: true, detail: { page } });
  if (window.dispatchEvent(asked)) {
    window.history.replaceState(null, "", page);
    window.location.reload();
  }
}

function start(page) {
  window.sessionStorage.setItem(START, page);
  reload(page);
}

function markSeen(page) {
  saveList(TUTORIALS_KEY, [...loadList(TUTORIALS_KEY).filter((entry) => entry.id !== page), { id: page }]);
}

const isShowing = (node) => (node.checkVisibility ? node.checkVisibility() : !node.closest("[hidden], .step-away"));
const find = (selector) => (selector ? [...document.querySelectorAll(selector)].find(isShowing) ?? null : null);

function run(page, steps) {
  const text = element("p", { className: "tutorial-text" });
  text.setAttribute("aria-live", "assertive");
  const progress = element("span", { className: "tutorial-progress" });
  const fillButton = element("button", { type: "button", className: "tutorial-fill" });
  const onward = element("button", { type: "button", className: "tutorial-next" });
  const again = element("button", { type: "button", className: "tutorial-fill" }, "Start again");
  const skip = element("button", { type: "button", className: "tutorial-skip" }, "Skip tutorial");
  const bubble = element("section", { className: "tutorial-bubble" },
    element("div", { className: "tutorial-top" }, element("span", {}, "Practice: nothing is saved"), progress),
    text,
    element("div", { className: "tutorial-buttons" }, fillButton, onward, again, skip));
  bubble.setAttribute("role", "dialog");
  bubble.setAttribute("aria-label", "Tutorial");
  const ring = element("div", { className: "tutorial-ring" });
  ring.setAttribute("aria-hidden", "true");
  document.body.append(ring, bubble);

  let at = -1;
  let step = null;
  let tapped = false;
  let seen = false;
  let lostSince = 0;
  let ended = false;

  // A box comes with its label
  const fieldArea = () => {
    const field = find(step.field);
    return field?.closest("label, .step") ?? field;
  };
  // The boxes to fill in can be used as well, when there are several
  const boxes = () => [fieldArea(), ...(step.fill ?? []).map(([selector]) => find(selector))].filter((node, index, all) => node && all.indexOf(node) === index);
  const usable = () => [...boxes(), find(step.tap)].filter(Boolean);
  const allows = (node) => bubble.contains(node) || (node instanceof window.Node && usable().some((each) => each.contains(node)));
  // "milk" will do for "Milk", and 4.5 for 4.50
  const same = (typed, value) => typed.trim().toLowerCase() === value.toLowerCase() || (typed.trim() !== "" && Number(typed) === Number(value));
  const unfilled = () => (step.fill ?? []).filter(([selector, value]) => !same(find(selector)?.value ?? "", value));

  function finish() {
    if (!ended) {
      ended = true;
      stop();
      endPractice();
      markSeen(page);
      reload(page);
    }
  }

  function go(index) {
    at = index;
    step = steps[at];
    tapped = seen = false;
    broughtTo = null;
    lostSince = 0;
    text.textContent = step.text;
    progress.textContent = `${at + 1} of ${steps.length}`;
    fillButton.hidden = !step.fill;
    fillButton.textContent = step.fill ? `Fill in “${step.fill.map(([, , words]) => words).join(" ")}” for me` : "";
    onward.hidden = Boolean(step.tap);
    onward.textContent = at === steps.length - 1 ? "Finish" : "Next";
    again.hidden = true;
    skip.hidden = !onward.hidden && at === steps.length - 1;
    // For tests, and for anyone looking into a step that went wrong
    bubble.dataset.step = String(at + 1);
  }

  const view = () => window.visualViewport ?? { offsetTop: 0, height: window.innerHeight };
  const span = (areas) => {
    const rects = areas.map((area) => area.getBoundingClientRect());
    return { rects, first: Math.min(...rects.map((rect) => rect.top)), last: Math.max(...rects.map((rect) => rect.bottom)) };
  };

  // The box and the button together when there is room for both. If not, the box until it is filled in, then the button.
  function pointAt() {
    if (!step.tap) {
      return [find(step.show)].filter(Boolean);
    }
    const all = usable();
    const { first, last } = span(all);
    const button = find(step.tap);
    if (all.length < 2 || !button || last - first + bubble.offsetHeight + 3 * GAP <= view().height) {
      return all;
    }
    return unfilled().length > 0 ? boxes() : [button];
  }

  // Brings what is pointed at to where the bubble fits under it. Only when that, the page's length or the room for it
  // changes, so that scrolling stays possible.
  let broughtTo = null;
  function bringIntoView(areas) {
    const key = areas.at(-1);
    const { offsetTop, height } = view();
    const length = document.documentElement.scrollHeight;
    if (broughtTo?.key === key && broughtTo.height === height && broughtTo.length === length) {
      return;
    }
    broughtTo = { key, height, length };
    const { first, last } = span(areas);
    if (first < offsetTop + 20 || last + bubble.offsetHeight + 2 * GAP > offsetTop + height) {
      window.scrollBy?.(0, first - offsetTop - Math.max(20, Math.min(120, (height - (last - first) - bubble.offsetHeight) / 2)));
    }
  }

  function onSeen() {
    seen = true;
    if (!step.tap) {
      onward.focus({ preventScroll: true });
    } else if (!allows(document.activeElement)) {
      const area = fieldArea();
      (area?.matches("input, select, textarea") ? area : area?.querySelector("input, select, textarea") ?? find(step.tap))?.focus({ preventScroll: true });
    }
  }

  const isDone = () => {
    if (step.fleeting && seen && !find(step.tap)) {
      return true;
    }
    if (step.gone) {
      return seen && !find(step.gone);
    }
    return step.until ? seen && tapped && Boolean(find(step.until)) : tapped;
  };

  // Beside what it points at, and never over what has to be used
  function place(areas) {
    const { rects, first, last } = span(areas);
    const top = view().offsetTop;
    const bottom = top + view().height;
    const height = bubble.offsetHeight;
    const clearOf = (some) => (y) => y >= top + 4 && y + height <= bottom - 4 && some.every((rect) => y + height <= rect.top || y >= rect.bottom);
    const places = [last + GAP, first - GAP - height, ...rects.flatMap((rect) => [rect.bottom + GAP, rect.top - GAP - height]), top + 8, bottom - height - 8];
    // With no room clear of everything, at least clear of what comes next
    const due = unfilled().length > 0 ? rects.slice(0, 1) : rects.slice(-1);
    const y = places.find(clearOf(rects)) ?? places.find(clearOf(due)) ?? bottom - height - 8;
    bubble.style.top = `${y}px`;
    ring.style.top = `${first - 6}px`;
    ring.style.height = `${last - first + 12}px`;
    const left = Math.min(...rects.map((rect) => rect.left));
    ring.style.left = `${left - 6}px`;
    ring.style.width = `${Math.max(...rects.map((rect) => rect.right)) - left + 12}px`;
  }

  let frame = 0;
  function tick() {
    if (ended) {
      return;
    }
    if (isDone()) {
      go(at + 1);
    }
    const areas = pointAt();
    ring.hidden = areas.length === 0;
    if (areas.length > 0) {
      lostSince = 0;
      if (!seen) {
        onSeen();
      }
      bringIntoView(areas);
      place(areas);
    } else if (step.tap) {
      lostSince ||= Date.now();
      if (Date.now() - lostSince > PATIENCE && again.hidden) {
        text.textContent = "This did not go as planned. Start again, or leave it for now.";
        again.hidden = false;
        fillButton.hidden = true;
      }
    }
    frame = window.requestAnimationFrame(tick);
  }

  function refuse(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function nudge() {
    bubble.classList.remove("nudge");
    // Read so that the browser starts the movement over
    void bubble.offsetWidth;
    bubble.classList.add("nudge");
  }

  function onPress(event) {
    if (!allows(event.target)) {
      refuse(event);
    }
  }

  function onClick(event) {
    if (!allows(event.target)) {
      refuse(event);
      nudge();
      return;
    }
    if (find(step.tap)?.contains(event.target)) {
      if (unfilled().length > 0) {
        refuse(event);
        nudge();
        return;
      }
      tapped = true;
    }
  }

  function onKey(event) {
    if (event.key === "Tab") {
      // Round and round what can be used
      const stops = [...usable(), bubble]
        .flatMap((area) => [area, ...area.querySelectorAll("button, input, select, textarea, a")])
        .filter((node) => node.matches("button, input, select, textarea, a") && isShowing(node));
      const index = stops.indexOf(document.activeElement);
      refuse(event);
      stops[(index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
    } else if (!allows(event.target) && event.target !== document.body) {
      refuse(event);
    }
  }

  const listeners = [["pointerdown", onPress], ["mousedown", onPress], ["click", onClick], ["keydown", onKey]];
  listeners.forEach(([type, listener]) => window.addEventListener(type, listener, true));
  function stop() {
    window.cancelAnimationFrame(frame);
    listeners.forEach(([type, listener]) => window.removeEventListener(type, listener, true));
    ring.remove();
    bubble.remove();
  }

  // The box keeps the keyboard, and its suggestions stay open
  bubble.addEventListener("mousedown", (event) => event.preventDefault());
  fillButton.addEventListener("click", () => {
    for (const [selector, value] of step.fill) {
      const field = find(selector);
      field.focus();
      field.value = value;
      field.dispatchEvent(new window.Event("input", { bubbles: true }));
      if (field.tagName === "SELECT") {
        field.dispatchEvent(new window.Event("change", { bubbles: true }));
      }
    }
  });
  onward.addEventListener("click", () => (at === steps.length - 1 ? finish() : go(at + 1)));
  again.addEventListener("click", () => {
    ended = true;
    stop();
    endPractice();
    start(page);
  });
  skip.addEventListener("click", finish);

  go(0);
  tick();
}

// Called as the page loads and before its own script, so that the page starts out on practice data
export function beginIfAsked(page, enabled) {
  const asked = window.sessionStorage.getItem(START);
  window.sessionStorage.removeItem(START);
  if (!asked || asked !== page) {
    return;
  }
  beginPractice(TUTORIALS[page].lists(new Date()));
  // Once the page has drawn itself
  setTimeout(() => run(page, tutorialSteps(page, enabled)));
}

// Going back to a page the browser kept, in the middle of practising, loads it afresh
window.addEventListener("pageshow", (event) => {
  if (event.persisted && isPractising()) {
    window.location.reload();
  }
});

// The "?" beside the heading of a page, which is always there
function addHelp(page) {
  const heading = document.querySelector("main h1");
  if (!heading || document.querySelector(".help-button")) {
    return;
  }
  const help = element("button", { type: "button", className: "help-button" }, "?");
  help.setAttribute("aria-label", `Show me how to use ${TUTORIALS[page].title}`);
  help.title = "Show me how";
  help.addEventListener("click", () => start(page));
  const row = element("div", { className: "page-heading" });
  heading.before(row);
  row.append(heading, help);
}

// Called whenever the page redraws. The offer waits until everything has been read, since it may have been turned down on
// another device.
export function updateTutorial({ page, on, newAccount }) {
  if (!TUTORIALS[page]) {
    return;
  }
  addHelp(page);
  const offer = document.querySelector(".tutorial-offer");
  const wanted = on && !newAccount && !isPractising() && OFFERED.includes(page) && isSynced() && !loadList(TUTORIALS_KEY).some((entry) => entry.id === page);
  if (!wanted) {
    offer?.remove();
    return;
  }
  if (offer) {
    return;
  }
  const yes = element("button", { type: "button", className: "tutorial-next" }, "Show me");
  const no = element("button", { type: "button", className: "tutorial-skip" }, "No thanks");
  const card = element("section", { className: "tutorial-offer" },
    element("p", {}, `New to ${TUTORIALS[page].title}? Try it with practice data. It takes about a minute.`),
    element("div", { className: "tutorial-buttons" }, yes, no));
  card.setAttribute("aria-label", "Tutorial");
  yes.addEventListener("click", () => start(page));
  no.addEventListener("click", () => {
    markSeen(page);
    card.remove();
  });
  document.querySelector(".page-heading")?.after(card);
}
