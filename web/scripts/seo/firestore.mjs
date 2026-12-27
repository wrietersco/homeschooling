// Anonymous reads of the published Wikido worlds through the Firestore REST API,
// with the public web config only. Every failure throws after its retries: a
// half-read catalogue would silently drop pages from search.

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch with retries for network errors, 429 and 5xx; other statuses fail at once
export async function fetchRetry(url, init = {}, { tries = 4, delay = 800, fetchImpl = fetch, timeout = 30000, what = "request" } = {}) {
  let last;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeout) });
      if (res.ok) {
        // read the body inside the retry loop: a dropped connection counts too
        return Buffer.from(await res.arrayBuffer());
      }
      last = new Error(`HTTP ${res.status}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (e) {
      last = e;
    }
    if (attempt < tries) await sleep(delay * attempt);
  }
  // never print the URL itself: it carries the API key or a download token
  throw new Error(`${what} failed: ${last?.message || last}`);
}

// Firestore REST typed values → plain JSON
export function decodeValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("mapValue" in v) return decodeFields(v.mapValue.fields);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  return null;
}

export function decodeFields(fields = {}) {
  // fromEntries defines own properties, so a "__proto__" key cannot pollute
  return Object.fromEntries(Object.entries(fields).map(([k, val]) => [k, decodeValue(val)]));
}

function decodeDoc(doc) {
  return {
    id: doc.name.split("/").pop(),
    data: decodeFields(doc.fields),
    updateTime: doc.updateTime || null,
    createTime: doc.createTime || null,
  };
}

const PAGE = 100;

export function createFirestoreSource({ projectId, apiKey, fetchImpl = fetch, tries = 4, delay = 800, pageSize = PAGE }) {
  if (!projectId || !apiKey) throw new Error("Firebase web config is missing (VITE_FIREBASE_PROJECT_ID / VITE_FIREBASE_API_KEY)");
  const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
  const json = async (url, init, what) => JSON.parse((await fetchRetry(url, init, { fetchImpl, tries, delay, what })).toString("utf8"));
  const key = `key=${encodeURIComponent(apiKey)}`;

  return {
    // published worlds only: the rules refuse an unfiltered anonymous query
    async publishedTopics() {
      const out = [];
      let after = null;
      for (;;) {
        const structuredQuery = {
          from: [{ collectionId: "wikidoTopics" }],
          where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
          orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }],
          limit: pageSize,
          ...(after ? { startAt: { values: [{ referenceValue: after }], before: false } } : {}),
        };
        const rows = await json(`${root}:runQuery?${key}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ structuredQuery }),
        }, "Firestore world query");
        if (!Array.isArray(rows)) throw new Error("Firestore world query returned no list");
        const docs = rows.filter((r) => r.document).map((r) => r.document);
        out.push(...docs.map(decodeDoc));
        if (docs.length < pageSize) return out;
        after = docs[docs.length - 1].name;
      }
    },
    // the scene documents of a world stored split
    async scenes(topicId) {
      const out = [];
      let token = "";
      do {
        const page = await json(
          `${root}/wikidoTopics/${encodeURIComponent(topicId)}/scenes?pageSize=${pageSize}&${key}${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`,
          {},
          `Firestore scenes of "${topicId}"`,
        );
        out.push(...(page.documents || []).map(decodeDoc));
        token = page.nextPageToken || "";
      } while (token);
      return out;
    },
  };
}

// The same two reads, answered from a recorded JSON file (tests, offline builds).
export function createFixtureSource(fixture) {
  return {
    async publishedTopics() {
      return structuredClone(fixture.topics || []);
    },
    async scenes(topicId) {
      return structuredClone(fixture.scenes?.[topicId] || []);
    },
  };
}

// each read is asked once, however many parts of the build want it
export function cacheSource(source) {
  const seen = new Map();
  const once = async (key, read) => {
    if (!seen.has(key)) seen.set(key, read());
    return structuredClone(await seen.get(key));
  };
  return {
    publishedTopics: () => once("topics", () => source.publishedTopics()),
    scenes: (topicId) => once(`scenes/${topicId}`, () => source.scenes(topicId)),
  };
}

// reads everything once and keeps what it saw, so a build can be replayed
export async function snapshot(source) {
  const topics = await source.publishedTopics();
  const scenes = {};
  for (const t of topics) {
    if (t.data.sceneStore === "split") scenes[t.id] = await source.scenes(t.id);
  }
  return { topics, scenes };
}
