// The GA4 bootstrap shared by the app (lib/analytics.js) and the static /learn
// pages (scripts/seo/analytics.mjs). See docs/analytics.md.
//
// The /learn script is built from the SOURCE of these functions, so each one may
// use only its arguments, browser globals and the other functions in this file.

export const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

// gtag.js has no working "no cookies" switch (it ignores client_storage), so
// Google's cookies are held in this tab's sessionStorage and never reach the
// browser's cookie jar. Other cookies pass through. Returns false if that could
// not be set up: the caller must then not load gtag at all.
export function holdCookiesInTab(win, doc) {
  const KEY = "dh-ga-jar";
  const googles = /^\s*(_ga|_gid|_gat|_gcl|FPID|FPLC)/;
  try {
    let owner = doc;
    let real;
    while (owner && !(real = Object.getOwnPropertyDescriptor(owner, "cookie"))) owner = Object.getPrototypeOf(owner);
    if (!real) return false;
    let jar = {};
    try { jar = JSON.parse(win.sessionStorage.getItem(KEY)) || {}; } catch { /* memory only */ }
    Object.defineProperty(doc, "cookie", {
      configurable: true,
      get() {
        const held = Object.keys(jar).map((name) => name + "=" + jar[name]);
        return [real.get.call(doc), ...held].filter(Boolean).join("; ");
      },
      set(value) {
        const text = String(value);
        if (!googles.test(text)) { real.set.call(doc, text); return; }
        const pair = text.split(";")[0];
        const eq = pair.indexOf("=");
        const name = pair.slice(0, eq).trim();
        const expires = /;\s*expires=([^;]+)/i.exec(text);
        if (/;\s*max-age=(0|-\d+)\s*(;|$)/i.test(text) || (expires && Date.parse(expires[1]) <= Date.now())) delete jar[name];
        else jar[name] = pair.slice(eq + 1);
        try { win.sessionStorage.setItem(KEY, JSON.stringify(jar)); } catch { /* memory only */ }
      },
    });
    return true;
  } catch {
    return false;
  }
}

// A random id that lasts as long as the tab (memory only if storage is blocked).
export function tabClientId(win) {
  const KEY = "dh-ga-cid";
  const make = () => Math.floor(Math.random() * 2147483647) + "." + Math.floor(Date.now() / 1000);
  try {
    let id = win.sessionStorage.getItem(KEY);
    if (!/^\d+\.\d+$/.test(id || "")) {
      id = make();
      win.sessionStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return make();
  }
}

// Another site is reduced to its origin. Our own pages keep their path only when
// it is a public one.
export function safeReferrer(raw, origin) {
  try {
    if (!raw) return "";
    const url = new URL(raw);
    if (url.origin !== origin) return url.protocol + "//" + url.host + "/";
    return /^\/(learn|wikido)(\/[a-z0-9-]+)*$/i.test(url.pathname) ? origin + url.pathname : origin + "/";
  } catch {
    return "";
  }
}

// Queues the privacy settings and the first page's sanitised address. Returns
// gtag(), or null when nothing may be sent.
export function bootGtag(win, doc, id, page) {
  if (!holdCookiesInTab(win, doc)) return null;
  win.dataLayer = win.dataLayer || [];
  const gtag = function () {
    // gtag.js only understands the arguments object, not an array
    win.dataLayer.push(arguments);
  };
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtag("js", new Date());
  gtag("set", page);
  gtag("config", id, {
    send_page_view: false,
    client_id: tabClientId(win),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  return gtag;
}

export function loadGtagScript(doc, id) {
  const script = doc.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  doc.head.appendChild(script);
}
