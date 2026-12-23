// One number box for each tracked nutrient. A decimal comma is accepted, so these are text boxes and not number boxes.
import { element } from "./dom.js";
import { TRACKED } from "../data/nutrition.js";

export function nutrientFields(prefix, optional = () => false, per = "") {
  const inputs = Object.fromEntries(TRACKED.map(({ key }) =>
    [key, element("input", { id: `${prefix}-${key}`, inputMode: "decimal", autocomplete: "off" })]));
  return {
    inputs,
    labels: TRACKED.map((nutrient) => element("label", {},
      `${nutrient.label}${per} (${nutrient.unit})${optional(nutrient) ? ", optional" : ""}`, inputs[nutrient.key])),
    values: () => Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]))
  };
}
