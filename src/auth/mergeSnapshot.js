const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hasIds = value => Array.isArray(value) && value.every(item => item?.id !== undefined);

// Another device saved first. Start from its data and put this device's own changes since `base` on top.
export function mergeSnapshot(base, local, remote) {
  const merged = { ...remote };
  for (const [key, mine] of Object.entries(local)) {
    const before = base?.[key];
    const theirs = remote[key];
    if (same(mine, before)) continue;
    if (!hasIds(mine) || !hasIds(theirs) || (before !== undefined && !hasIds(before))) { merged[key] = mine; continue; }
    const byId = list => new Map((list || []).map(item => [String(item.id), item]));
    const old = byId(before);
    const current = byId(mine);
    const result = byId(theirs);
    current.forEach((item, id) => { if (!same(item, old.get(id))) result.set(id, item); });
    old.forEach((_item, id) => { if (!current.has(id)) result.delete(id); });
    merged[key] = [...result.values()];
  }
  return merged;
}
