// One number box for each tracked nutrient. A decimal comma is accepted, so these are text boxes and not number boxes.
import { element } from "./dom.js";
import { TRACKED, amountProblem, readNumber } from "../data/nutrition.js";
import { fieldStep } from "./steps.js";

export function nutrientFields(prefix, optional = () => false, per = "") {
  const inputs = Object.fromEntries(TRACKED.map(({ key }) =>
    [key, element("input", { id: `${prefix}-${key}`, inputMode: "decimal", autocomplete: "off" })]));
  const labels = TRACKED.map((nutrient) => element("label", {},
    `${nutrient.label}${per} (${nutrient.unit})${optional(nutrient) ? ", optional" : ""}`, inputs[nutrient.key]));
  return {
    inputs,
    labels,
    // One step for each, for a form that asks one thing at a time. "options" is as for fieldStep, from the nutrient.
    steps: (options = () => ({})) => TRACKED.map((nutrient) => fieldStep(inputs[nutrient.key], {
      label: nutrient.label,
      value: () => (inputs[nutrient.key].value.trim() === "" ? "" : `${inputs[nutrient.key].value.trim()} ${nutrient.unit}`),
      problem: () => (inputs[nutrient.key].value.trim() === "" ? "" : amountProblem({ [nutrient.key]: readNumber(inputs[nutrient.key].value) })),
      ...options(nutrient)
    })),
    values: () => Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]))
  };
}
