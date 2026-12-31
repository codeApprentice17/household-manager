// Taking back a change to a list without touching what else has changed since, such as from another device

// The entries that differ between two versions of a list: what each was, or null for one that is new, and its place
export function changedBetween(before, after) {
  const now = new Map(after.map((entry) => [entry.id, entry]));
  const was = new Set(before.map((entry) => entry.id));
  return [
    ...before.flatMap((entry, index) => (JSON.stringify(now.get(entry.id)) === JSON.stringify(entry) ? [] : [{ id: entry.id, entry, index }])),
    ...after.filter((entry) => !was.has(entry.id)).map((entry) => ({ id: entry.id, entry: null }))
  ];
}

export function putBack(list, changes) {
  const result = [...list];
  for (const { id, entry, index } of changes) {
    const at = result.findIndex((other) => other.id === id);
    if (at >= 0) {
      result.splice(at, 1, ...(entry ? [entry] : []));
    } else if (entry) {
      result.splice(index, 0, entry);
    }
  }
  return result;
}
