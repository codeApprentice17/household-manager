// Small builders for the elements the pages make

// An element with the given properties and children
export function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

// An element holding one piece of text
export function textElement(tag, text, className) {
  return element(tag, className ? { textContent: text, className } : { textContent: text });
}

export const createInput = (type, attributes = {}) => element("input", { type, ...attributes });

// Adds an option for each [value, text] pair
export function addOptions(select, choices) {
  select.append(...choices.map(([value, text]) => element("option", { value, textContent: text })));
}

export function createButton(text, label, onClick) {
  const button = element("button", { type: "button", textContent: text });
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

export function tickedValues(group) {
  return [...group.querySelectorAll("input:checked")].map((box) => box.value);
}

export function addCheckboxes(group, choices) {
  for (const [value, text] of choices) {
    const label = document.createElement("label");
    const box = createInput("checkbox", { value });
    label.append(box, text);
    group.append(label);
  }
}

// Store filter boxes, one for each store in use and one for none. Ticks are kept as the stores change.
export function showStoreBoxes(group, stores) {
  const values = [...stores, ""];
  const boxes = [...group.querySelectorAll("input")];
  if (boxes.length === values.length && boxes.every((box, i) => box.value === values[i])) {
    return;
  }
  const ticked = new Set(tickedValues(group).map((value) => value.toLowerCase()));
  group.querySelectorAll("label").forEach((label) => label.remove());
  addCheckboxes(group, values.map((store) => [store, store || "No store"]));
  group.querySelectorAll("input").forEach((box) => (box.checked = ticked.has(box.value.toLowerCase())));
}
