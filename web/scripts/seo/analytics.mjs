// The one script the static /learn pages may carry: it loads the same hidden
// statistics frame as the app, never Google's script itself. Written only when a measurement ID is configured.
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import {
  FRAME_URL, GA_ID_PATTERN, SITE_HOST, openFrame, safeReferrer, tabClientId,
} from "../../src/lib/analyticsCore.js";

export const LEARN_SCRIPT_URL = /^\/learn\/media\/analytics-[0-9a-f]{8}\.js$/;

export function measurementId() {
  const web = fileURLToPath(new URL("../..", import.meta.url));
  const id = loadEnv("production", web, "VITE_").VITE_GA_MEASUREMENT_ID;
  return GA_ID_PATTERN.test(id || "") ? id : null;
}

export function learnScript(id) {
  if (!GA_ID_PATTERN.test(id)) throw new Error("bad GA measurement ID");
  return `// GA4 for /learn: no cookies, no personal data. See docs/analytics.md.
(function (id) {
${[tabClientId, safeReferrer, openFrame].map(String).join("\n")}
if (location.hostname !== ${JSON.stringify(SITE_HOST)}) return;
var frame = openFrame(window, document, id, ${JSON.stringify(FRAME_URL)});
if (!frame) return;
frame.send("page_view", {
  page_location: location.origin + location.pathname,
  page_referrer: safeReferrer(document.referrer, location.origin),
  page_title: document.title,
});
})(${JSON.stringify(id)});
`;
}
