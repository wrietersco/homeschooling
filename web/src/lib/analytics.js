// Privacy-safe GA4 for the app: no cookies, no personal data, no ads features.
// Only route patterns (and public Wikido topic/scene ids) are ever sent.
// See docs/analytics.md.
import { GA_ID_PATTERN, bootGtag, loadGtagScript, safeReferrer } from "./analyticsCore.js";

// Pages with a secret token in the URL, the owner's console and the child's
// session: nothing is loaded or sent there.
const EXCLUDED_PATH = /^\/(play|invite|platform|session)(\/|$)/i;
const EXCLUDED_NAMES = new Set(["child-player", "invite", "platform", "session"]);

// fixed titles: a document title could carry a family's or child's name
const TITLES = {
  home: "Home", login: "Sign in", subscription: "Subscription", onboarding: "Onboarding",
  dashboard: "Dashboard", wikido: "Wikido", privacy: "Privacy", "not-found": "Page not found",
};

const EVENTS = new Set(["sign_up", "login", "onboarding_complete", "subscription_request"]);
const METHODS = new Set(["password", "google"]);

const SLUG = /^[a-z0-9-]{1,80}$/i;

export const isExcluded = (route) => EXCLUDED_NAMES.has(route.name) || EXCLUDED_PATH.test(route.path);

export function pagePath(route) {
  if (route.name === "wikido") {
    const { topicId, sceneId } = route.params;
    if (!SLUG.test(topicId || "")) return "/wikido";
    return SLUG.test(sceneId || "") ? `/wikido/${topicId}/${sceneId}` : `/wikido/${topicId}`;
  }
  if (route.name === "not-found") return "/not-found";
  return route.matched.at(-1)?.path || "/not-found";
}

export function createAnalytics({ id, active, win, doc }) {
  const enabled = !!active && !!win && !!doc && GA_ID_PATTERN.test(id || "");
  let gtag = null;
  let scriptWanted = false;
  let scriptLoaded = false;
  let lastPath = null; // the real path, kept in memory only, to count once
  let lastLocation = ""; // sanitised

  const setDisabled = (value) => { win[`ga-disable-${id}`] = value; };
  const quietly = (fn) => { try { fn(); } catch { /* analytics must never break the app */ } };

  function scheduleScript() {
    if (scriptLoaded || scriptWanted) return;
    scriptWanted = true;
    const run = () => quietly(() => {
      scriptWanted = false;
      // moved to a private page meanwhile: the next public page tries again
      if (scriptLoaded || EXCLUDED_PATH.test(win.location.pathname)) return;
      scriptLoaded = true;
      loadGtagScript(doc, id);
    });
    if (win.requestIdleCallback) win.requestIdleCallback(run, { timeout: 3000 });
    else win.setTimeout(run, 1);
  }

  function onRoute(route) {
    if (isExcluded(route)) {
      setDisabled(true);
      lastPath = null;
      return;
    }
    // same page, only the query or hash changed
    if (route.path === lastPath) {
      setDisabled(false);
      scheduleScript();
      return;
    }
    const { origin } = win.location;
    const page = {
      page_location: origin + pagePath(route),
      page_referrer: lastLocation || safeReferrer(doc.referrer, origin),
      page_title: TITLES[route.name] || "Dar-al-Hikmah OS",
    };
    if (gtag) gtag("set", page);
    else gtag = bootGtag(win, doc, id, page);
    if (!gtag) return;
    lastPath = route.path;
    lastLocation = page.page_location;
    setDisabled(false);
    gtag("event", "page_view", page);
    scheduleScript();
  }

  return {
    install(router) {
      if (!enabled) return;
      quietly(() => {
        // Back/forward changes the URL before any guard runs. Registered before
        // gtag loads, so this listener is called first.
        win.addEventListener("popstate", () => {
          if (EXCLUDED_PATH.test(win.location.pathname)) setDisabled(true);
        });
        // runs before the URL changes
        router.beforeEach((to) => {
          quietly(() => { if (isExcluded(to)) setDisabled(true); });
          return true;
        });
        router.afterEach((to, from, failure) => quietly(() => {
          if (failure) setDisabled(isExcluded(router.currentRoute.value));
          else onRoute(to);
        }));
      });
    },
    // `method` is the only parameter any event may carry
    track(name, method) {
      if (!enabled) return;
      quietly(() => {
        if (!gtag || !EVENTS.has(name) || EXCLUDED_PATH.test(win.location.pathname)) return;
        gtag("event", name, METHODS.has(method) ? { method } : {});
      });
    },
  };
}

const analytics = createAnalytics({
  id: import.meta.env.VITE_GA_MEASUREMENT_ID,
  active: import.meta.env.PROD && import.meta.env.VITE_USE_EMULATORS !== "true",
  win: typeof window === "undefined" ? null : window,
  doc: typeof document === "undefined" ? null : document,
});

export const installAnalytics = (router) => analytics.install(router);
export const trackEvent = (name, method) => analytics.track(name, method);
