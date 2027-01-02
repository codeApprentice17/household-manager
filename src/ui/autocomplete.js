// Suggestions that drop down under a text box as it is typed in, chosen by click or with the keyboard
import { element } from "./dom.js";

const MOST = 6;

// "list" is an empty, hidden element with an id, placed where the suggestions should show.
// suggest(typed) gets the trimmed, lower-case text and returns [label, value] pairs, best first;
// choose(value) is called for the one picked. reopen() says whether coming back to the box should offer them again.
// With whenEmpty, an empty box offers them too.
// Returns a function that closes the suggestions.
export function attachAutocomplete(input, list, { suggest, choose, reopen = () => false, whenEmpty = false }) {
  let active = -1;
  for (const [name, value] of [["role", "combobox"], ["aria-autocomplete", "list"], ["aria-controls", list.id], ["aria-expanded", "false"]]) {
    input.setAttribute(name, value);
  }

  function hide() {
    list.replaceChildren();
    list.hidden = true;
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function highlight(index) {
    const options = [...list.children];
    active = (index + options.length) % options.length;
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === active)));
    input.setAttribute("aria-activedescendant", options[active].id);
  }

  function open() {
    hide();
    const typed = input.value.trim().toLowerCase();
    if (!typed && !whenEmpty) {
      return;
    }
    const matches = suggest(typed).slice(0, MOST);
    matches.forEach(([label, value], index) => {
      const option = element("li", { id: `${list.id}-${index}`, textContent: label });
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      // Keep focus in the text box, so the list is not closed before the click lands
      option.addEventListener("mousedown", (event) => event.preventDefault());
      option.addEventListener("click", () => {
        choose(value);
        hide();
      });
      list.append(option);
    });
    list.hidden = matches.length === 0;
    input.setAttribute("aria-expanded", String(matches.length > 0));
  }

  input.addEventListener("input", open);
  input.addEventListener("focus", () => {
    if (reopen()) {
      open();
    }
  });
  input.addEventListener("blur", hide);
  input.addEventListener("keydown", (event) => {
    if (list.hidden) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      highlight(active < 0 && step < 0 ? -1 : active + step);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      list.children[active].click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      hide();
    }
  });

  return hide;
}
