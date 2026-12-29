// The public, read-only example family, served under /demo to visitors who are
// never signed in.
//
// Demo mode is decided once, when the page loads: /demo is its own page load with
// its own never-signed-in Firebase instance (lib/firebase.js) and its own router
// base, so it cannot touch a real user's session, stores or caches. Entering and
// leaving are ordinary full-page links.

export const DEMO_FAMILY_ID = "demo-family";
export const DEMO_BASE = "/demo";

// THE SWITCH. Off in a production build unless VITE_DEMO_ENABLED=true; on in
// local development unless VITE_DEMO_ENABLED=false.
export const demoSwitch = (env) =>
  env.VITE_DEMO_ENABLED === "true" || (Boolean(env.DEV) && env.VITE_DEMO_ENABLED !== "false");

export const DEMO_ENABLED = demoSwitch(import.meta.env);

export const isDemoPath = (path) => path === DEMO_BASE || String(path).startsWith(`${DEMO_BASE}/`);

export const isDemo = DEMO_ENABLED && typeof window !== "undefined" && isDemoPath(window.location.pathname);

// The calendar is stored once, for this Monday-to-Sunday week.
export const TEMPLATE_WEEK = [
  "2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11",
];

/** The template day with the same weekday as `dateKey` (YYYY-MM-DD). */
export function templateDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  // a calendar date has no time zone: read the weekday in UTC, where no day is skipped or doubled
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return TEMPLATE_WEEK[(weekday + 6) % 7];
}

export function localDateKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Template blocks as the day `dateKey` shows them: past days done, the rest planned. */
export function demoBlocks(blocks, dateKey, todayKey = localDateKey()) {
  const status = dateKey < todayKey ? "done" : "planned";
  return blocks.map((b) => ({ ...b, status }));
}

/** Which calendarDays document to read for the day on screen. */
export const calendarKey = (dateKey) => (isDemo ? templateDateKey(dateKey) : dateKey);
export const presentBlocks = (blocks, dateKey) => (isDemo ? demoBlocks(blocks, dateKey) : blocks);
