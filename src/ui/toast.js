// A short message over the bottom of the page, with an optional button. Only one shows at a time. One with a button
// stays while the pointer or keyboard is on it, so that nobody loses the button while reaching for it.
import { element } from "./dom.js";

const SHOWN_FOR = 6000;

let closeCurrent = () => {};

export function showToast(text, { action, onAction, ms = SHOWN_FOR } = {}) {
  closeCurrent();
  const toast = element("div", { className: "toast" }, element("span", { textContent: text }));
  toast.setAttribute("role", "status");
  let timer;
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(close, ms);
    // A timer left running must not keep anything alive by itself
    timer.unref?.();
  };
  function close() {
    clearTimeout(timer);
    toast.remove();
  }
  if (action) {
    const button = element("button", { type: "button", textContent: action });
    button.addEventListener("click", () => {
      close();
      onAction();
    });
    toast.append(button);
    toast.addEventListener("pointerenter", () => clearTimeout(timer));
    toast.addEventListener("pointerleave", wait);
    toast.addEventListener("focusin", () => clearTimeout(timer));
    toast.addEventListener("focusout", wait);
  }
  closeCurrent = close;
  document.body.append(toast);
  wait();
}
