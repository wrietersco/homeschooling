// The one script the static /learn pages may carry: GA4 with the same privacy
// settings as the app. Written only when a measurement ID is configured.
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import {
  GA_ID_PATTERN, bootGtag, holdCookiesInTab, loadGtagScript, safeReferrer, tabClientId,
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
${[holdCookiesInTab, tabClientId, safeReferrer, bootGtag, loadGtagScript].map(String).join("\n")}
var page = {
  page_location: location.origin + location.pathname,
  page_referrer: safeReferrer(document.referrer, location.origin),
  page_title: document.title,
};
var gtag = bootGtag(window, document, id, page);
if (!gtag) return;
gtag("event", "page_view", page);
loadGtagScript(document, id);
})(${JSON.stringify(id)});
`;
}
