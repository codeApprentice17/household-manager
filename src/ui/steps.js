// Turns a form into one question at a time. "Next" is the one way on: it asks everything in turn, and an optional box can be
// left as it is. At the end all the answers show as short lines, to save or to tap and change where they stand. The boxes
// stay in the form the whole time, so the page reads and checks them as it would any form.
import { formatDay } from "../data/format.js";
import { element } from "./dom.js";

// "Brand (optional)" and "Protein per serving (g), optional" as they read beside an answer
const plainLabel = (text) => text.replace(/\(optional\)|, optional/g, "").replace(/\s+/g, " ").trim();

const shown = (field) => {
  if (field.tagName === "SELECT") {
    return field.value === "" ? "" : field.selectedOptions[0]?.textContent ?? "";
  }
  return field.type === "date" && field.value ? formatDay(field.value) : field.value.trim();
};

// A step for one box in a <label>, with whatever differs from the usual:
//   required  it cannot be left empty
//   normal    the value that goes without saying, such as the usual category, shown as "empty" says
//   parts     what to show for it, when that is more than its label
//   fields    its boxes, when an amount and its unit make one answer
//   group     extras that are not asked in turn. They are one line of this name at the end while they are empty.
//   when()    whether it applies at the moment
//   value()   what to show as the answer, or "" for none
//   problem() what is wrong with it, or ""
//   done()    hears when it has been answered. Returning true goes straight to the end, when the rest is known.
export function fieldStep(field, options = {}) {
  const holder = field.closest("label");
  const label = options.label ?? plainLabel(holder.firstChild.textContent);
  const { required = false, normal, ask = `Check the ${label.toLowerCase()}.` } = options;
  const fields = options.fields ?? [field];
  return {
    id: field.id || field.name,
    label,
    parts: [holder],
    empty: "Not set",
    value: () => (field.value === "" || field.value === normal ? "" : fields.map(shown).filter(Boolean).join(" ")),
    problem: () => {
      // A box that cannot be read counts as empty, which must not pass for "left blank"
      if (fields.some(({ validity }) => validity.badInput)) {
        return ask;
      }
      if (required && !field.value.trim()) {
        return options.ask ?? `Enter the ${label.toLowerCase()}.`;
      }
      return fields.every(({ validity }) => validity.valid) ? "" : ask;
    },
    ...options,
    fields
  };
}

// "submit" and "cancel" are the form's own buttons, and "message" is where it says what is wrong. onLeave(step) hears when
// a step is put away. Call start() each time the form opens: with editing, it opens at the end, with every answer showing.
export function createSteps(form, steps, { submit, cancel, message, onLeave = () => {} }) {
  form.noValidate = true;
  // Each step's answer is a line in the place of its box, so that changing one opens it where it was tapped
  const lines = new Map(steps.map((step) => {
    const line = element("div", { className: "step-answer", hidden: true });
    step.parts[0].before(line);
    return [step, { line, drawn: "" }];
  }));
  const next = element("button", { type: "button", className: "step-next", hidden: true });
  const back = element("button", { type: "button", className: "step-back", hidden: true });
  const check = element("p", { className: "step-check", hidden: true }, "Check your answers. Tap one to change it.");
  const actions = submit.parentElement === cancel?.parentElement && submit.parentElement !== form ? submit.parentElement : null;
  (actions ?? submit).before(next);
  (cancel ?? submit).before(back);
  lines.get(steps[0]).line.before(check);

  let current = null;
  // At the end, with every answer showing, or changing one of them from there
  let atEnd = false;
  let editing = false;
  // Going through a group's extras one after another
  let inGroup = false;
  let trail = [];
  // What the boxes held when a step was opened, for Undo
  let before = null;
  // Whether the form was opened afresh while a save was being handled
  let restarted = false;

  const offered = () => steps.filter((step) => step.when?.() ?? true);

  function following() {
    const all = offered();
    const rest = all.slice(all.indexOf(current) + 1);
    if (atEnd) {
      return inGroup ? rest.find((step) => step.group === current.group && !step.value()) : undefined;
    }
    return rest.find((step) => !step.group && !trail.includes(step));
  }

  function drawAnswer(step, label, value, missing) {
    const kept = lines.get(step);
    // Left alone when nothing has changed, so that a line is not replaced while it is being tapped
    const signature = JSON.stringify([label, value, missing]);
    if (signature === kept.drawn) {
      return;
    }
    kept.drawn = signature;
    const change = element("button", { type: "button" },
      element("span", { className: "step-label" }, label),
      element("span", { className: missing ? "step-value step-empty" : "step-value" }, value),
      element("span", { className: "step-change" }, missing ? "Add" : "Change"));
    change.setAttribute("aria-label", `${missing ? "Add" : "Change"} ${label}${missing ? "" : `: ${value}`}`);
    change.addEventListener("click", () => {
      atEnd = true;
      inGroup = Boolean(step.group) && missing;
      open(step);
    });
    kept.line.replaceChildren(change);
  }

  function drawAnswers() {
    const showing = new Set();
    const grouped = new Set(current?.group ? [current.group] : []);
    for (const step of offered()) {
      const value = step.value();
      if (step === current || !(atEnd || trail.includes(step))) {
        continue;
      }
      if (step.group && !value) {
        if (!grouped.has(step.group)) {
          grouped.add(step.group);
          showing.add(step);
          drawAnswer(step, step.group, step.empty, true);
        }
        continue;
      }
      showing.add(step);
      drawAnswer(step, step.label, value || step.empty, !value && step.empty === "Not set");
    }
    for (const step of steps) {
      lines.get(step).line.hidden = !showing.has(step);
    }
  }

  function drawButtons() {
    // Enter presses a form's first submit button: Next while something is being asked, and then the form's own
    next.type = current ? "submit" : "button";
    next.hidden = !current;
    next.textContent = atEnd && !following() ? "Done" : "Next";
    submit.hidden = Boolean(current);
    back.hidden = !current || (atEnd ? !current.fields : trail.length < 2);
    back.textContent = atEnd ? "Undo change" : "Back";
    if (cancel) {
      cancel.hidden = cancel.dataset.onlyOnceStarted !== undefined && !atEnd && trail.length < 2;
    }
    check.hidden = current !== null || editing;
  }

  function refresh() {
    if (current && !offered().includes(current)) {
      current = null;
      atEnd = true;
    }
    for (const step of steps) {
      for (const part of step.parts) {
        part.classList.toggle("step-away", step !== current);
        part.classList.toggle("step-current", step === current);
      }
    }
    drawAnswers();
    drawButtons();
  }

  function focusOn(step) {
    const field = step.focus?.() ?? step.fields?.[0];
    field?.focus();
    if (field?.tagName === "INPUT") {
      field.select?.();
    }
  }

  function leave(step) {
    if (current && current !== step) {
      onLeave(current);
    }
    current = step;
    message.textContent = "";
  }

  function open(step, { focus = true } = {}) {
    leave(step);
    before = step.fields?.map((field) => field.value);
    if (!trail.includes(step)) {
      trail.push(step);
    }
    refresh();
    if (focus) {
      focusOn(step);
    }
  }

  // Every answer, with the form's own button to save them
  function finish({ focus = true } = {}) {
    leave(null);
    atEnd = true;
    inGroup = false;
    refresh();
    if (focus) {
      submit.focus();
    }
  }

  function advance() {
    const known = current.done?.() === true;
    const problem = current.problem();
    if (problem) {
      message.textContent = problem;
      focusOn(current);
      return;
    }
    const step = known ? undefined : following();
    if (step) {
      open(step);
    } else {
      finish();
    }
  }

  function goBack() {
    if (atEnd) {
      current.fields.forEach((field, index) => (field.value = before[index]));
      finish();
      return;
    }
    trail.pop();
    open(trail.at(-1));
  }

  // Leaving the box first could close its suggestions or add a line above, and move the button from under the pointer
  for (const button of [next, back, submit, cancel]) {
    button?.addEventListener("mousedown", (event) => event.preventDefault());
  }
  next.addEventListener("click", (event) => {
    event.preventDefault();
    advance();
  });
  back.addEventListener("click", goBack);
  form.addEventListener("input", drawButtons);
  form.addEventListener("change", refresh);

  // When the page would not save, the box it is about is one that is put away
  function showProblem() {
    if (restarted || form.hidden || !form.isConnected) {
      return;
    }
    const wrong = offered().find((step) => step.problem() !== "");
    if (wrong) {
      const said = message.textContent || wrong.problem();
      atEnd = true;
      open(wrong);
      message.textContent = said;
    }
  }
  let watching = false;

  const named = (id) => steps.find((step) => step.id === id);
  return {
    refresh,
    finish,
    start({ editing: whole = false, focus = true } = {}) {
      if (!watching) {
        // Added at the first opening, so that it comes after the page's own
        watching = true;
        form.addEventListener("submit", () => (restarted = false), true);
        form.addEventListener("submit", showProblem);
      }
      restarted = true;
      editing = whole;
      atEnd = whole;
      inGroup = false;
      trail = [];
      current = null;
      if (whole) {
        finish({ focus: false });
        if (focus) {
          form.querySelector(".step-answer:not([hidden]) button")?.focus();
        }
      } else {
        open(offered()[0], { focus });
      }
    },
    problem: (id) => named(id).problem(),
    // Goes to one step, by its id
    show: (id, options) => open(named(id), options)
  };
}
