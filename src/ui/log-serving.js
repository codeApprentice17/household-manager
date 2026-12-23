// "Log what you ate", for a screen outside Nutrition that knows what one serving holds. What is saved is a copy, so
// a later change to the recipe or food leaves the day logged as it was.
import { FOODLOG_KEY } from "../data/keys.js";
import { amountsLine, coverageNote, logEntry, readNumber, servingName, servingsProblem } from "../data/nutrition.js";
import { loadList, saveList } from "../data/storage.js";
import { element, textElement } from "./dom.js";

// `serving` is { label, per, coverage } or null. `details` is what else the entry keeps: its name and where it came from.
// A log entry counts calories, so something without them is not offered.
export function logServingParts(serving, details) {
  if (!serving || !("calories" in serving.per)) {
    return [];
  }
  const count = element("input", { inputMode: "decimal", autocomplete: "off", value: "1", className: "log-servings" });
  const status = element("p");
  status.setAttribute("role", "status");
  const button = element("button", { type: "button", textContent: "Add to today" });
  button.setAttribute("aria-label", `Add ${details.name} to today`);
  button.addEventListener("click", () => {
    const servings = readNumber(count.value);
    status.textContent = servingsProblem(servings);
    if (status.textContent) {
      return;
    }
    const entry = logEntry({ ...details, per: serving.per, servings, serving: serving.label, coverage: serving.coverage }, new Date());
    saveList(FOODLOG_KEY, [...loadList(FOODLOG_KEY), entry]);
    status.textContent = `Added to today: ${amountsLine(entry)}.`;
    count.value = "1";
  });
  return [
    textElement("h3", "Log what you ate"),
    textElement("p", `Per ${servingName(serving.label)}: ${amountsLine(serving.per)}`, "hint"),
    ...(serving.coverage ? [textElement("p", coverageNote(serving.coverage), "hint")] : []),
    element("div", { className: "log-serving" }, element("label", {}, "Servings eaten", count), button),
    status
  ];
}
