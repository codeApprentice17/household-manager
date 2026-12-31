// Secondary fields wait in a closed <details class="more-details">, so a form starts with only what most people fill in.
// While it is closed, its summary names what is filled in under it, so nothing typed, scanned or filled in from an
// earlier purchase is out of sight. A field is named by the nearest data-more around it, or on it; a select counts as
// filled once it is on anything but its first option.

function isFilled(field) {
  if (field.tagName === "SELECT") {
    return field.selectedIndex > 0;
  }
  if (field.type === "checkbox" || field.type === "radio") {
    return field.checked;
  }
  return field.value.trim() !== "";
}

export function moreDetails(details) {
  const summary = details.querySelector("summary");
  const filled = document.createElement("span");
  filled.className = "more-filled";
  summary.append(filled);

  function names() {
    const found = [];
    for (const field of details.querySelectorAll("input, select, textarea")) {
      const name = field.closest("[data-more]")?.dataset.more;
      if (name && isFilled(field) && !found.includes(name)) {
        found.push(name);
      }
    }
    return found;
  }

  function refresh() {
    const found = names();
    filled.textContent = found.length ? ` · ${found.join(", ")}` : "";
  }

  details.addEventListener("input", refresh);
  details.addEventListener("change", refresh);
  // A form's reset clears the fields only after its event, so look once it has
  details.closest("form")?.addEventListener("reset", () => setTimeout(refresh));

  return {
    refresh,
    // Closed for something new; open when editing something that already has details, so they are seen
    show(openIfFilled = false) {
      refresh();
      details.open = openIfFilled && names().length > 0;
    }
  };
}

// A page's less used actions behind one "More" button. Choosing one closes the menu again.
export function pageMenu(details) {
  details.addEventListener("click", (event) => {
    if (event.target.closest("button")) {
      details.open = false;
    }
  });
}
