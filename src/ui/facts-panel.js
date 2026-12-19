// What a scanned product's facts look like on a page
import { lookUpFacts } from "../data/product-facts.js";
import { createInput } from "./common.js";
import { NUTRIENTS, nutritionLines } from "../data/recipes.js";

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) {
    node.className = className;
  }
  return node;
}

// What has been looked up so far
const lookups = new Map();

function factsFor(code) {
  if (!lookups.has(code)) {
    const lookup = lookUpFacts(code);
    lookups.set(code, lookup);
    // A failed lookup is tried again next time
    lookup.catch(() => lookups.delete(code));
  }
  return lookups.get(code);
}

function factsParts(name, facts) {
  if (!facts) {
    return [element("p", `Open Food Facts has no nutrition facts or labels for ${name}.`)];
  }
  const parts = [element("strong", facts.product || name)];
  const amounts = (heading, rows) => {
    if (rows.length > 0) {
      const list = element("ul", "");
      list.append(...rows.map(([label, amount]) => element("li", `${label}: ${amount}`)));
      parts.push(element("p", heading, "facts-heading"), list);
    }
  };
  amounts(facts.servingSize ? `Per serving (${facts.servingSize})` : "Per serving", facts.perServing);
  amounts(`Per ${facts.measure}`, facts.per100);
  for (const [label, value] of [
    ["Labels", facts.labels.join(", ")],
    ["Allergens", facts.allergens.join(", ") || "none listed"],
    ["Ingredients", facts.ingredients],
    ["Nutri-Score", facts.nutriScore],
    ["Processing (NOVA, 1 is least)", facts.nova || ""]
  ]) {
    if (value) {
      parts.push(element("p", `${label}: ${value}`));
    }
  }
  parts.push(element("p", "From Open Food Facts, filled in by volunteers. Check the package, especially for allergens.", "hint"));
  return parts;
}

// A box for each nutrient, added to "container". Returns the inputs by nutrient.
export function nutritionInputs(container) {
  return Object.fromEntries(
    NUTRIENTS.map(([key, label, unit]) => {
      const input = createInput("number", { min: "0", step: "any", inputMode: "decimal" });
      const wrapper = document.createElement("label");
      wrapper.append(`${label} (${unit})`, input);
      container.append(wrapper);
      return [key, input];
    })
  );
}

function ownParts({ nutrition, servingSize }) {
  const list = element("ul", "");
  list.append(...nutritionLines(nutrition).map(([label, amount]) => element("li", `${label}: ${amount}`)));
  return [element("p", servingSize ? `Entered by you, per serving (${servingSize})` : "Entered by you, per serving", "facts-heading"), list];
}

// What is known about an item: what the user typed in, then what the database says about its barcode
export function factsPanel(name, { barcode, nutrition, servingSize }) {
  const panel = element("div", "", "product-facts");
  panel.setAttribute("role", "status");
  const own = () => (nutrition ? ownParts({ nutrition, servingSize }) : []);
  if (!barcode) {
    panel.append(...own());
    return panel;
  }
  const show = (...parts) => panel.replaceChildren(...own(), ...parts);
  show(element("p", "Looking up the facts..."));
  factsFor(barcode).then(
    (facts) => show(...factsParts(name, facts)),
    () => show(element("p", "Could not reach the product database. Close this and try again."))
  );
  return panel;
}
