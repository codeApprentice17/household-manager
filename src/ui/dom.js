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

export function createButton(text, label, onClick) {
  const button = element("button", { type: "button", textContent: text });
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}
