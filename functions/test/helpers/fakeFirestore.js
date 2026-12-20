// A tiny in-memory stand-in for the parts of the Admin Firestore API the Wikido
// store uses: documents, subcollections, batches and transactions.
export function fakeFirestore(seed = {}) {
  const docs = new Map(Object.entries(structuredClone(seed)));
  const writes = []; // [op, path] in order, for "only what changed was written"
  let auto = 0;

  const set = (path, data, { merge = false } = {}) => {
    writes.push(["set", path]);
    docs.set(path, structuredClone(merge ? { ...docs.get(path), ...data } : data));
  };
  const update = (path, patch) => {
    if (!docs.has(path)) throw new Error(`No document to update: ${path}`);
    writes.push(["update", path]);
    const next = structuredClone(docs.get(path));
    for (const [key, value] of Object.entries(patch)) {
      const parts = key.split(".");
      const last = parts.pop();
      let at = next;
      for (const p of parts) at = at[p] ??= {};
      at[last] = structuredClone(value);
    }
    docs.set(path, next);
  };
  const remove = (path) => { writes.push(["delete", path]); docs.delete(path); };

  const snapshot = (ref) => ({
    id: ref.id, ref, exists: docs.has(ref.path),
    data: () => (docs.has(ref.path) ? structuredClone(docs.get(ref.path)) : undefined),
  });
  const docRef = (path) => {
    const ref = {
      path,
      id: path.split("/").at(-1),
      get: async () => snapshot(ref),
      set: async (data, options) => set(path, data, options),
      update: async (patch) => update(path, patch),
      delete: async () => remove(path),
      collection: (name) => colRef(`${path}/${name}`),
    };
    return ref;
  };
  const colRef = (path) => {
    const col = {
      doc: (id = `auto${++auto}`) => docRef(`${path}/${id}`),
      add: async (data) => { const ref = col.doc(); await ref.set(data); return ref; },
      select: () => col,
      get: async () => ({
        docs: [...docs.keys()]
          .filter((k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes("/"))
          .sort()
          .map((k) => snapshot(docRef(k))),
      }),
    };
    return col;
  };
  const queued = () => {
    const ops = [];
    return {
      ops,
      set: (ref, data, options) => ops.push(() => set(ref.path, data, options)),
      update: (ref, patch) => ops.push(() => update(ref.path, patch)),
      delete: (ref) => ops.push(() => remove(ref.path)),
    };
  };

  return {
    collection: colRef,
    batch: () => {
      const q = queued();
      return { ...q, commit: async () => q.ops.forEach((op) => op()) };
    },
    // writes land only when the callback returns, as in Firestore
    runTransaction: async (fn) => {
      const q = queued();
      const result = await fn({ ...q, get: (target) => target.get() });
      q.ops.forEach((op) => op());
      return result;
    },
    dump: () => Object.fromEntries([...docs].map(([k, v]) => [k, structuredClone(v)])),
    writes,
  };
}
