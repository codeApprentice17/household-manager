// A short message over the bottom of the page, with an optional button. One shows at a time and others wait their turn,
// so that two things happening together do not cost either its button. One with a button stays while the pointer or
// keyboard is on it, so that nobody loses it while reaching for it. A message with a `key` replaces one showing with
// the same key instead of waiting, so that many quick actions make one message.
import { element } from "./dom.js";

const SHOWN_FOR = 6000;

let current = null;
let waiting = [];

// A page being replaced takes its message with it
const stillShowing = () => current && current.node.isConnected && current.node.ownerDocument === document;

function show({ text, action, onAction, ms = SHOWN_FOR, key, onClose }) {
  const node = element("div", { className: "toast" }, element("span", { textContent: text }));
  node.setAttribute("role", "status");
  let timer;
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(close, ms);
    // A timer left running must not keep anything alive by itself
    timer.unref?.();
  };
  const remove = () => {
    clearTimeout(timer);
    node.remove();
    onClose?.();
  };
  function close() {
    remove();
    current = null;
    const next = waiting.shift();
    if (next) {
      show(next);
    }
  }
  if (action) {
    const button = element("button", { type: "button", textContent: action });
    button.addEventListener("click", () => {
      close();
      onAction();
    });
    node.append(button);
    node.addEventListener("pointerenter", () => clearTimeout(timer));
    node.addEventListener("pointerleave", wait);
    node.addEventListener("focusin", () => clearTimeout(timer));
    node.addEventListener("focusout", wait);
  }
  current = { node, key, stop: () => clearTimeout(timer) };
  document.body.append(node);
  wait();
}

export function showToast(text, options = {}) {
  const message = { text, ...options };
  if (!stillShowing()) {
    waiting = [];
    show(message);
  } else if (options.key && current.key === options.key) {
    // Its timer and onClose are for when the message really ends, and this one takes over from it
    current.stop();
    current.node.remove();
    show(message);
  } else {
    waiting.push(message);
  }
}
