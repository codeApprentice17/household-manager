import { HISTORY_KEY } from "../data/keys.js";
import { tickedValues, addCheckboxes } from "../ui/dom.js";
import { formatPrice, formatDate } from "../data/format.js";
import { filterHistory, sortHistory, totalPrice, CATEGORIES, STORE_CHOICES, CATEGORY_CHOICES } from "../data/shopping-list.js";
import { loadList, saveList } from "../data/storage.js";
import { createEditForm } from "../ui/edit-form.js";
import { saveFile } from "../ui/save-file.js";
import { deleteButton, editButton, removeWithUndo } from "../ui/row-actions.js";
import { setUpSidebar } from "../ui/sidebar.js";
import { readPurchases, describeImport } from "../data/import.js";
import { historyToCsv } from "../data/export.js";
import { localDay } from "../data/shopping-list.js";

const historyList = document.querySelector("#history-list");
const historyTable = document.querySelector("#history-table");
const filterForm = document.querySelector("#history-filters");
const filterText = document.querySelector("#filter-text");
const filterCategories = document.querySelector("#filter-categories");
const filterStores = document.querySelector("#filter-stores");
const filterFrom = document.querySelector("#filter-from");
const filterTo = document.querySelector("#filter-to");
const filterNoPrice = document.querySelector("#filter-no-price");
const sortHeadings = [...historyTable.querySelectorAll("th[data-sort]")];
const historyEmptyMessage = document.querySelector("#history-empty-message");
const filterPanel = document.querySelector("#filters-panel");
const showFilterCount = setUpSidebar();

// A link such as the one after turning Budget on can open the page with the entries that lack a price
filterNoPrice.checked = new URLSearchParams(window.location.search).get("filter") === "no-price";

let history = loadList(HISTORY_KEY);
let editingId = null;
let sortKey = "purchasedAt";
let sortDirection = "descending";

function saveHistory() {
  saveList(HISTORY_KEY, history);
}

function closeEditor(id) {
  editingId = null;
  renderHistory();
  historyList.querySelector(`[data-id="${id}"] .edit-button`)?.focus();
}

function visibleHistory() {
  const filtered = filterHistory(history, {
    text: filterText.value,
    categories: tickedValues(filterCategories),
    stores: tickedValues(filterStores),
    from: filterFrom.value,
    to: filterTo.value,
    noPrice: filterNoPrice.checked
  });
  // An entry being edited stays in view even if the filters no longer match it
  const shown = history.filter((entry) => entry.id === editingId || filtered.includes(entry));
  return sortHistory(shown, sortKey, sortDirection);
}

function renderHistory() {
  // Reuse an open editor so that redrawing the list does not discard typing
  const openRow = historyList.querySelector("form")?.closest("tr");
  historyList.replaceChildren();
  historyTable.hidden = history.length === 0;
  document.querySelector("#sort-toggle").hidden = history.length === 0;
  filterPanel.hidden = history.length === 0;
  const searches = [filterText, filterFrom, filterTo].filter((control) => control.value.trim()).length;
  showFilterCount(searches + filterForm.querySelectorAll("input[type='checkbox']:checked").length);

  const visible = visibleHistory();
  historyEmptyMessage.hidden = visible.length > 0;
  historyEmptyMessage.textContent = history.length === 0 ? "No purchases yet." : "No purchases match these filters.";

  for (const heading of sortHeadings) {
    if (heading.dataset.sort === sortKey) {
      heading.setAttribute("aria-sort", sortDirection);
    } else {
      heading.removeAttribute("aria-sort");
    }
  }

  for (const entry of visible) {
    if (entry.id === editingId && openRow?.dataset.id === entry.id) {
      historyList.append(openRow);
      continue;
    }

    const row = document.createElement("tr");
    row.dataset.id = entry.id;

    if (entry.id === editingId) {
      // The editor spans the whole table width
      const cell = document.createElement("td");
      cell.colSpan = historyTable.querySelectorAll("thead th").length;
      cell.append(createEditForm(entry, {
        onSave: (details) => {
          history = history.map((other) => (other.id === entry.id ? details : other));
          saveHistory();
          closeEditor(entry.id);
        },
        onCancel: () => closeEditor(entry.id)
      }));
      row.append(cell);
      historyList.append(row);
      continue;
    }

    const date = document.createElement("time");
    date.dateTime = entry.purchasedAt;
    date.textContent = formatDate(entry.purchasedAt);

    const cells = [
      date,
      entry.name,
      entry.brand ?? "",
      entry.category ?? CATEGORIES[0],
      String(entry.quantity ?? 1),
      entry.store || "No store",
      typeof entry.price === "number" ? formatPrice(totalPrice(entry)) : "No price"
    ].map((content, index) => {
      const cell = document.createElement("td");
      cell.dataset.label = sortHeadings[index].textContent.trim();
      cell.append(content);
      return cell;
    });
    cells[1].classList.add("item-name");

    const actions = document.createElement("td");
    actions.classList.add("history-actions");
    actions.append(
      editButton(`Edit ${entry.name} in history`, () => {
        editingId = entry.id;
        renderHistory();
        historyList.querySelector("form button")?.focus();
      }),
      deleteButton(`Delete ${entry.name} from history`, () =>
        removeWithUndo({
          question: `Delete ${entry.name} from your purchases?`,
          said: `Deleted ${entry.name}.`,
          keys: [HISTORY_KEY],
          remove: () => {
            history = history.filter((other) => other.id !== entry.id);
            saveHistory();
            renderHistory();
          }
        })
      )
    );

    row.append(...cells, actions);
    historyList.append(row);
  }
}

// On a phone the headings are a row of buttons, shown when asked for
const sortToggle = document.querySelector("#sort-toggle");
sortToggle.addEventListener("click", () => {
  const open = historyTable.classList.toggle("sorting");
  sortToggle.setAttribute("aria-expanded", String(open));
});

addCheckboxes(filterCategories, CATEGORY_CHOICES);
// "No store" goes last among the boxes
addCheckboxes(filterStores, [...STORE_CHOICES.slice(1), STORE_CHOICES[0]]);

filterForm.addEventListener("input", renderHistory);
filterForm.addEventListener("change", renderHistory);
filterForm.addEventListener("submit", (event) => event.preventDefault());
// The reset event fires before the fields are cleared, so redraw afterwards
filterForm.addEventListener("reset", () => {
  sortKey = "purchasedAt";
  sortDirection = "descending";
  setTimeout(renderHistory);
});

for (const heading of sortHeadings) {
  heading.querySelector("button").addEventListener("click", () => {
    const key = heading.dataset.sort;
    if (key === sortKey) {
      sortDirection = sortDirection === "ascending" ? "descending" : "ascending";
    } else {
      sortKey = key;
      // Dates start with the latest; everything else starts from A or the smallest
      sortDirection = key === "purchasedAt" ? "descending" : "ascending";
    }
    renderHistory();
  });
}

const importButton = document.querySelector("#import-button");
const importFile = document.querySelector("#import-file");
const importStatus = document.querySelector("#import-status");

importButton.addEventListener("click", () => importFile.click());
// Everything, whatever the filters show
document.querySelector("#export-button").addEventListener("click", async () => {
  const history = loadList(HISTORY_KEY);
  if (history.length === 0) {
    importStatus.textContent = "There is nothing to export yet.";
    return;
  }
  const saved = await saveFile(`purchase-history-${localDay(new Date())}.csv`, historyToCsv(history), "text/csv");
  importStatus.textContent = saved ? `Exported ${history.length} ${history.length === 1 ? "purchase" : "purchases"}.` : "";
});
importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  if (!file) {
    return;
  }
  importStatus.textContent = "";
  try {
    const text = await file.text();
    // Read again so that nothing saved meanwhile is overwritten
    history = loadList(HISTORY_KEY);
    const result = readPurchases(text, history);
    const summary = describeImport(result);
    if (result.entries.length === 0) {
      importStatus.textContent = summary;
    } else if (window.confirm(summary)) {
      history = [...result.entries, ...history];
      saveHistory();
      renderHistory();
      importStatus.textContent = `Imported ${result.entries.length}.`;
    }
  } catch (error) {
    importStatus.textContent = error.message;
  }
  // So that choosing the same file again is noticed
  importFile.value = "";
});

// Another page or tab may have changed the history since this one read it
function refresh() {
  history = loadList(HISTORY_KEY);
  renderHistory();
}

window.addEventListener("storage", refresh);
// Coming back with the Back button can restore the page without running it again
window.addEventListener("pageshow", refresh);

refresh();
