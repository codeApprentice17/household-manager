// The pencil and the bin on a row, and deleting with a question first and an Undo afterwards
import { loadList, saveList } from "../data/storage.js";
import { changedBetween, putBack } from "../data/undo.js";
import { createButton } from "./dom.js";
import { showToast } from "./toast.js";

const ICONS = {
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  delete: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'
};

// "label" says what it does and to what, for screen readers and on hovering
function iconButton(kind, label, onClick) {
  const button = createButton("", label, onClick);
  button.className = `icon-button ${kind}-button`;
  button.title = label;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg>`;
  return button;
}

export const editButton = (label, onClick) => iconButton("edit", label, onClick);
export const deleteButton = (label, onClick) => iconButton("delete", label, onClick);

// Asks, runs "remove", which takes something out of the lists saved under "keys", and offers to put it back
export function removeWithUndo({ question, said, keys, remove }) {
  if (!window.confirm(question)) {
    return;
  }
  const before = keys.map(loadList);
  remove();
  const changes = keys.map((key, index) => changedBetween(before[index], loadList(key)));
  showToast(said, {
    // The latest takes the place of one still showing, so that Undo is always for what was just deleted
    key: "removed",
    action: "Undo",
    onAction: () => {
      keys.forEach((key, index) => saveList(key, putBack(loadList(key), changes[index])));
      // The pages redraw on this event
      window.dispatchEvent(new window.Event("storage"));
    }
  });
}
