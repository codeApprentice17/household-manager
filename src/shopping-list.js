export function createItem(text, id = crypto.randomUUID()) {
  const name = text.trim();

  if (!name) {
    throw new Error("Item name cannot be empty.");
  }

  return { id, name, completed: false };
}

export function toggleItem(items, id) {
  return items.map((item) =>
    item.id === id ? { ...item, completed: !item.completed } : item
  );
}
