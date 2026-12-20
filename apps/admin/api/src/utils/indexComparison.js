// Compare ordered compound keys and integrity-relevant options; ignore server metadata (v, ns, name).
const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const keyOf = (keys) => JSON.stringify(Object.entries(keys));
const optionsOf = (index) => canonical({ unique: !!index.unique, sparse: !!index.sparse,
  partialFilterExpression: index.partialFilterExpression ?? null, expireAfterSeconds: index.expireAfterSeconds ?? null,
  collation: index.collation ?? null });
const same = (a, b) => JSON.stringify(optionsOf(a)) === JSON.stringify(optionsOf(b));
function compareIndexes(declared, existing) {
  const missing = [], conflicts = [];
  for (const [key, options] of declared) {
    const matches = existing.filter(index => keyOf(index.key) === keyOf(key));
    if (!matches.length) missing.push(key);
    else if (!matches.some(index => same(index, options))) conflicts.push({ key, expected: optionsOf(options), actual: matches.map(optionsOf) });
  }
  return { missing, conflicts, extra: existing.filter(index => !declared.some(([key, options]) => keyOf(key) === keyOf(index.key) && same(options, index))).map(index => index.name) };
}
module.exports = { compareIndexes };
