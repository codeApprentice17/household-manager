// The form that edits an item on the shopping list or in the purchase history
import { HISTORY_KEY } from "../data/keys.js";
import { createItem, localDay, CATEGORIES, CATEGORY_CHOICES } from "../data/shopping-list.js";
import { loadList } from "../data/storage.js";
import { findByBarcode, identifyProduct, wireScanner, createScannerControls } from "./barcode.js";
import { addOptions, createButton, createInput, element } from "./dom.js";
import { createSteps, fieldStep } from "./steps.js";
import { createStoreField, storeToSave } from "./store-field.js";

// The same time of day on another date (YYYY-MM-DD), in the user's time zone
function moveToDay(isoDate, day) {
  const [year, month, date] = day.split("-").map(Number);
  const moved = new Date(isoDate);
  moved.setFullYear(year, month - 1, date);
  return moved.toISOString();
}

function createField(labelText, control, name, value) {
  const label = document.createElement("label");
  control.name = name;
  control.value = value;
  label.append(labelText, control);
  return label;
}

function createSelect(choices) {
  const select = document.createElement("select");
  addOptions(select, choices);
  return select;
}

// Calls onSave with the validated details; entries with a purchase date can edit it too
export function createEditForm(entry, { onSave, onCancel }) {
  const editForm = document.createElement("form");
  editForm.classList.add("edit-form", "stepped");

  const store = createStoreField(`edit-store-${entry.id}`);
  const storeControl = store.input;
  storeControl.value = entry.store ?? "";
  const categoryControl = createSelect(CATEGORY_CHOICES);

  const originalDate = entry.purchasedAt ? localDay(entry.purchasedAt) : null;

  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Save";

  editForm.append(
    createField("Name", createInput("text", { required: true }), "name", entry.name),
    createField("Quantity", createInput("number", { min: "1", required: true }), "quantity", entry.quantity ?? 1),
    store.wrapper,
    createField("Unit price", createInput("number", { min: "0", step: "0.01" }), "price", entry.price ?? ""),
    createField("Brand", createInput("text"), "brand", entry.brand ?? ""),
    createField("Category", categoryControl, "category", entry.category ?? CATEGORIES[0])
  );
  if (originalDate) {
    editForm.append(createField("Purchased", createInput("date", { required: true }), "purchasedAt", originalDate));
  }
  // Scanning replaces what the barcode says about the item; nothing is saved until Save
  let scanned = "";
  const { elements, wrapper } = createScannerControls();
  const field = (name) => editForm.querySelector(`[name="${name}"]`);
  const scanner = wireScanner(elements, (code, isCurrent) => {
    scanned = code;
    return identifyProduct(code, isCurrent, {
      status: elements.status,
      previous: findByBarcode(loadList(HISTORY_KEY), code),
      usePrevious: (previous) => {
        field("name").value = previous.name;
        field("brand").value = previous.brand ?? "";
        field("category").value = previous.category ?? CATEGORIES[0];
        // A purchase without a price or store says nothing about them
        field("price").value = previous.price ?? field("price").value;
        field("store").value = previous.store || field("store").value;
        steps.refresh();
      },
      useProduct: (product) => {
        field("name").value = product.name;
        field("brand").value = product.brand;
        steps.refresh();
      },
      messages: {
        previous: "Replaced with your last purchase of this barcode. Check, then Save.",
        unreachable: "Could not reach the product database. Save to remember this barcode for this item.",
        unknown: "Product not found. Save to remember this barcode for this item.",
        found: "Replaced the name and brand. Check the price and store, then Save."
      }
    });
  });

  const cancel = createButton("Cancel", "Cancel editing", () => {
    scanner.close();
    onCancel();
  });
  const message = element("p", { className: "step-message" });
  message.setAttribute("role", "alert");
  editForm.prepend(wrapper);
  editForm.append(message, element("div", { className: "recurring-every" }, save, cancel));
  const steps = createSteps(
    editForm,
    [
      // Scanning goes with the name, which is what it replaces
      fieldStep(field("name"), { required: true, parts: [field("name").closest("label"), elements.button, elements.panel] }),
      fieldStep(field("quantity"), { required: true, ask: "Enter a whole number, 1 or more." }),
      fieldStep(storeControl, { label: "Store", empty: "No store", parts: [store.wrapper] }),
      fieldStep(field("price"), { value: () => (field("price").value === "" ? "" : `$${field("price").value}`), ask: "Enter a price such as 3.50." }),
      fieldStep(field("brand")),
      fieldStep(categoryControl),
      ...(originalDate ? [fieldStep(field("purchasedAt"), { required: true, ask: "Enter the date it was bought." })] : [])
    ],
    { submit: save, cancel, message, onLeave: (step) => step.id === "name" && scanner.close() }
  );

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(
      [...editForm.querySelectorAll("[name]")].map((control) => [control.name, control.value])
    );

    try {
      const details = createItem(values.name, values.quantity, storeToSave(values.store, entry.id), entry.id, values.price, values.brand, values.category);
      if (originalDate) {
        delete details.completed;
        // Keep the exact original timestamp unless the date was changed
        details.purchasedAt = values.purchasedAt === originalDate
          ? entry.purchasedAt
          : moveToDay(entry.purchasedAt, values.purchasedAt);
      }
      // Editing does not change who added it
      if (entry.addedBy) {
        details.addedBy = entry.addedBy;
      }
      // Not a field on the form: the one just scanned, or the one the item already had
      if (scanned || entry.barcode) {
        details.barcode = scanned || entry.barcode;
      }
      scanner.close();
      onSave(details);
    } catch (error) {
      message.textContent = error.message;
    }
  });
  steps.start({ editing: true, focus: false });

  return editForm;
}
