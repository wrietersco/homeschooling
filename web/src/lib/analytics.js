// Privacy-safe GA4 for the app: no cookies, no personal data, no ads features.
// Only route patterns (and public Wikido topic/scene ids) are ever sent.
// See docs/analytics.md.
import { isDemo, DEMO_BASE } from "./demo.js";
import { FRAME_URL, GA_ID_PATTERN, SITE_HOST, openFrame, safeReferrer } from "./analyticsCore.js";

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
  // only the real site is measured: not previews, not localhost
  const enabled = !!active && !!win && !!doc && GA_ID_PATTERN.test(id || "") && win.location.hostname === SITE_HOST;
  let frame = null;
  let opening = false;
  const pending = []; // sanitised events waiting for the frame
  let lastPath = null; // the real path, kept in memory only, to count once
  let page = null; // sanitised

  const quietly = (fn) => { try { fn(); } catch { /* analytics must never break the app */ } };
  const isPrivate = () => EXCLUDED_PATH.test(win.location.pathname);

  function flush() {
    while (frame && pending.length) frame.send(...pending.shift());
  }

  function scheduleFrame() {
    if (frame || opening) return;
    opening = true;
    const run = () => quietly(() => {
      opening = false;
      // moved to a private page meanwhile: the next public page tries again
      if (frame || isPrivate()) return;
      frame = openFrame(win, doc, id, FRAME_URL);
      flush();
    });
    if (win.requestIdleCallback) win.requestIdleCallback(run, { timeout: 3000 });
    else win.setTimeout(run, 1);
  }

  function emit(name, method) {
    pending.push([name, page, method]);
    if (frame) flush();
    else scheduleFrame();
  }

  function onRoute(route) {
    if (isExcluded(route)) {
      frame?.pause();
      lastPath = null;
      return;
    }
    // same page, only the query or hash changed
    if (route.path === lastPath) return;
    lastPath = route.path;
    const { origin } = win.location;
    page = {
      page_location: origin + (isDemo ? DEMO_BASE : "") + pagePath(route),
      page_referrer: page?.page_location || safeReferrer(doc.referrer, origin),
      page_title: TITLES[route.name] || "Dar-al-Hikmah OS",
    };
    emit("page_view");
  }

  return {
    install(router) {
      if (!enabled) return;
      quietly(() => {
        router.afterEach((to, from, failure) => quietly(() => {
          if (!failure) onRoute(to);
        }));
      });
    },
    // `method` is the only parameter any event may carry
    track(name, method) {
      if (!enabled) return;
      quietly(() => {
        if (!page || !EVENTS.has(name) || isPrivate()) return;
        emit(name, METHODS.has(method) ? method : undefined);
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
