// How Wikido's size is described, on the public landing page (built at deploy
// time) and on the packages page (read from /wikido/stats.json). Pure: no Vue.

export const LANDING_PATH = "/free-encyclopedia-for-kids";
export const STATS_URL = "/wikido/stats.json";

// Always DOWN, so a figure never claims more than there is: 1115 → "1,100+",
// 230 → "230+", 9 → "9" (small counts are exact).
export function roundDown(n) {
  if (!Number.isFinite(n) || n < 1) return "";
  const step = n >= 1000 ? 100 : n >= 100 ? 10 : 1;
  const down = Math.floor(n / step) * step;
  return `${down.toLocaleString("en-US")}${step > 1 ? "+" : ""}`;
}

const FIGURES = [
  ["hours", "hours of recorded audio"],
  ["pictures", "pictures"],
  ["discoveries", "discoveries to tap"],
  ["facts", "fun facts"],
  ["worlds", "worlds to open"],
];

// stats → [{ key, value, label }]; a missing or unknown figure is left out
export function statFigures(stats) {
  return FIGURES.map(([key, label]) => {
    const n = stats?.[key];
    // part hours are rounded away, and what is left is "9+"
    const value = key === "hours" ? (Number.isFinite(n) && n >= 1 ? `${Math.floor(n)}+` : "") : roundDown(n);
    return value ? { key, value, label } : null;
  }).filter(Boolean);
}
