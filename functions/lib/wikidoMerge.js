// Three-way merge of Studio edits. The Studio sends only what the curator
// changed, as { base: what they loaded, next: what they want }, and the server
// applies it on top of what is stored NOW. Work another writer did meanwhile
// (new scenes, a recorded voice, a painted picture) is kept; only a field both
// sides changed differently is a conflict.

// never taken from a Studio save: owned by their own callables or the server
export const SERVER_OWNED = [
  "id", "scenes", "status", "order", "music", "shelf", "sceneStore", "discoveryCount",
  "origin", "createdBy", "createdAt", "updatedAt", "bundled", "bundledOrigin",
];
// derived from a field the other writer owns, so it never blocks a delete
const VOICE_FIELDS = ["audio", "audioEngine", "factAudio", "bodyAudio"];
// lists whose entries are matched by id, not by position
const ID_LISTS = ["hotspots", "perspectives"];

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const isList = (v) => Array.isArray(v) && v.every(isObject);

// Firestore does not keep key order, so equality must ignore it
export function sameValue(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  const keys = (o) => Object.keys(o).filter((k) => o[k] !== undefined);
  return keys(a).length === keys(b).length && keys(a).every((k) => sameValue(a[k], b[k]));
}

function withoutVoice(value) {
  if (Array.isArray(value)) return value.map(withoutVoice);
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([k]) => !VOICE_FIELDS.includes(k)).map(([k, v]) => [k, withoutVoice(v)]));
}

// undefined/null means "not there" on that side
function mergeValue(current, base, next, path, conflicts) {
  base ??= undefined;
  next ??= undefined;
  if (sameValue(next, base)) return current;
  if (sameValue(current, base) || sameValue(current, next)) return next;
  if (next === undefined) {
    // a delete: fine when the only change since is a recorded voice
    if (current === undefined || sameValue(withoutVoice(current), withoutVoice(base))) return undefined;
  } else if (current !== undefined && base !== undefined) {
    if (isObject(current) && isObject(base) && isObject(next)) return mergeObject(current, base, next, path, conflicts);
    if (ID_LISTS.includes(path.at(-1)) && isList(current) && isList(base) && isList(next)) {
      return mergeList(current, base, next, path, conflicts);
    }
  }
  conflicts.push(path.join("."));
  return current;
}

function mergeObject(current, base, next, path, conflicts) {
  const out = { ...current };
  for (const key of new Set([...Object.keys(base), ...Object.keys(next)])) {
    const value = mergeValue(current[key], base[key], next[key], [...path, key], conflicts);
    if (value === undefined) delete out[key];
    else out[key] = value;
  }
  return out;
}

function mergeList(current, base, next, path, conflicts) {
  const byId = (list) => new Map(list.map((v, i) => [v.id ?? `#${i}`, v]));
  const c = byId(current);
  const b = byId(base);
  const n = byId(next);
  // the curator's order only if they reordered what they loaded
  const kept = (m, other) => [...m.keys()].filter((id) => other.has(id));
  const reordered = !sameValue(kept(b, n), kept(n, b));
  const order = new Set(reordered ? [...n.keys(), ...c.keys()] : [...c.keys(), ...n.keys()]);
  return [...order]
    .map((id) => mergeValue(c.get(id), b.get(id), n.get(id), [...path, id], conflicts))
    .filter((v) => v !== undefined);
}

// What the curator changed between the copy they loaded and their form.
export function buildChanges(base, form) {
  const changes = { meta: {}, scenes: {} };
  const diff = (into, a = {}, b = {}, skip = []) => {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (skip.includes(key) || sameValue(a[key], b[key])) continue;
      into[key] = { base: a[key] ?? null, next: b[key] ?? null };
    }
  };
  diff(changes.meta, base, form, SERVER_OWNED);
  diff(changes.scenes, base?.scenes, form?.scenes);
  return changes;
}

export function mergeChanges(pack, changes) {
  const conflicts = [];
  const out = { ...pack, scenes: { ...pack.scenes } };
  const apply = (target, key, change, path) => {
    const value = mergeValue(target[key], change?.base, change?.next, path, conflicts);
    if (value === undefined) delete target[key];
    else target[key] = value;
  };
  for (const [key, change] of Object.entries(changes?.meta || {})) {
    if (!SERVER_OWNED.includes(key)) apply(out, key, change, [key]);
  }
  for (const [id, change] of Object.entries(changes?.scenes || {})) apply(out.scenes, id, change, ["scenes", id]);
  return { pack: out, conflicts };
}
