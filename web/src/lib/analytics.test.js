import { createMemoryHistory, createRouter } from "vue-router";
import { createAnalytics } from "./analytics";
import { holdCookiesInTab, safeReferrer, tabClientId } from "./analyticsCore";

const ID = "G-FAKE000TEST";
const ORIGIN = "https://app.test";
const View = { template: "<div/>" };

function fakeWindow({ referrer = "", path = "/" } = {}) {
  const doc = document.implementation.createHTMLDocument("Aisha's page");
  Object.defineProperty(doc, "referrer", { value: referrer });
  const store = new Map();
  const listeners = {};
  const win = {
    location: { origin: ORIGIN, pathname: path },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    setTimeout: (fn) => fn(),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    listeners,
  };
  return { win, doc };
}

const route = (name, path) => ({ name, path, component: View });
function appRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      route("home", "/"),
      route("dashboard", "/dashboard"),
      route("login", "/login"),
      route("activity", "/activity/:activityId"),
      route("wikido", "/wikido/:topicId?/:sceneId?"),
      route("session", "/session"),
      route("platform", "/platform/:section?"),
      route("invite", "/invite/:token"),
      route("child-player", "/play/:token"),
      route("not-found", "/:pathMatch(.*)*"),
    ],
  });
}

function setup({ id = ID, active = true, referrer, path } = {}) {
  const { win, doc } = fakeWindow({ referrer, path });
  const analytics = createAnalytics({ id, active, win, doc });
  const router = appRouter();
  analytics.install(router);
  const go = async (to) => {
    await router.push(to);
    win.location.pathname = router.currentRoute.value.path;
  };
  const sent = () => (win.dataLayer || []).map((args) => [...args]);
  const events = (name) => sent().filter((a) => a[0] === "event" && (!name || a[1] === name)).map((a) => a[2]);
  const views = () => events("page_view").map((p) => p.page_location.slice(ORIGIN.length));
  const scripts = () => [...doc.querySelectorAll("script")].map((s) => s.src);
  const disabled = () => win[`ga-disable-${ID}`] === true;
  return { win, doc, router, analytics, go, sent, events, views, scripts, disabled };
}

describe("off unless configured", () => {
  it.each([
    ["no ID", { id: null }],
    ["an empty ID", { id: "" }],
    ["a malformed ID", { id: "UA-123-4" }],
    ["an injected ID", { id: "G-ABC123&x=1" }],
    ["dev or an emulator build", { active: false }],
  ])("does nothing with %s", async (_, options) => {
    const t = setup(options);
    await t.go("/dashboard");
    t.analytics.track("login", "google");
    expect(t.win.dataLayer).toBeUndefined();
    expect(t.scripts()).toEqual([]);
    expect(Object.keys(t.win.listeners)).toEqual([]);
    expect(Object.getOwnPropertyDescriptor(t.doc, "cookie")).toBeUndefined();
  });
});

describe("what is sent", () => {
  it("sets the privacy options before the first page view", async () => {
    const t = setup();
    await t.go("/");
    const [consent, js, set, config, view] = t.sent();
    expect(consent).toEqual(["consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }]);
    expect(js[0]).toBe("js");
    expect(set[0]).toBe("set");
    expect(config[2]).toEqual({
      send_page_view: false,
      client_id: expect.stringMatching(/^\d+\.\d+$/),
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    expect(view[1]).toBe("page_view");
    expect(t.scripts()).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ID}`]);
  });

  it("never carries a token, query, hash, id, title or raw referrer", async () => {
    const t = setup({ referrer: "https://mail.example/inbox/SECRETREF?user=aisha@example.com" });
    await t.go("/activity/SECRETACTIVITY?child=SECRETCHILD#SECRETHASH");
    await t.go("/login?redirect=/play/SECRETTOKEN");
    await t.go("/wikido/space/sun?card=SECRETCARD&at=1,2,3");
    await t.go("/wikido/aisha@SECRET.com");
    await t.go("/play/SECRETTOKEN");
    await t.go("/nothing/SECRETPATH");
    await t.go("/");
    t.analytics.track("login", "aisha@SECRET.com");
    t.analytics.track("family_SECRET", "google");
    expect(JSON.stringify(t.sent())).not.toMatch(/SECRET|aisha|Aisha|\?|#/);
    expect(t.views()).toEqual(["/activity/:activityId", "/login", "/wikido/space/sun", "/wikido", "/not-found", "/"]);
    expect(t.events("login")).toEqual([{}]);
    expect(t.events("page_view")[0].page_referrer).toBe("https://mail.example/");
    expect(t.events("page_view")[1].page_referrer).toBe(`${ORIGIN}/activity/:activityId`);
    // every `set`, which gtag's own automatic events use, is sanitised too
    for (const [, page] of t.sent().filter((a) => a[0] === "set")) {
      expect(Object.keys(page)).toEqual(["page_location", "page_referrer", "page_title"]);
    }
  });

  it("counts a page once, not again for a query or hash change", async () => {
    const t = setup();
    await t.go("/wikido/space");
    await t.go("/wikido/space?card=a");
    await t.go("/wikido/space?card=a#b");
    await t.go("/wikido/space/sun");
    await t.go("/activity/one");
    await t.go("/activity/two");
    expect(t.views()).toEqual(["/wikido/space", "/wikido/space/sun", "/activity/:activityId", "/activity/:activityId"]);
    expect(t.scripts()).toHaveLength(1);
  });

  it("counts nothing for a navigation that did not happen", async () => {
    const t = setup();
    t.router.beforeEach((to) => to.path !== "/dashboard");
    await t.go("/");
    await t.go("/dashboard");
    expect(t.views()).toEqual(["/"]);
    expect(t.disabled()).toBe(false);
  });

  it("sends business events with at most the sign-in method", async () => {
    const t = setup();
    await t.go("/login");
    t.analytics.track("sign_up", "password");
    t.analytics.track("onboarding_complete");
    t.analytics.track("subscription_request");
    expect(t.events("sign_up")).toEqual([{ method: "password" }]);
    expect(t.events("onboarding_complete")).toEqual([{}]);
    expect(t.events("subscription_request")).toEqual([{}]);
  });
});

describe("private pages", () => {
  it.each(["/play/tok", "/invite/tok", "/platform", "/platform/users", "/session", "/PLAY/tok"])("loads and sends nothing on %s", async (path) => {
    const t = setup({ path });
    await t.go(path);
    t.analytics.track("login", "password");
    expect(t.win.dataLayer).toBeUndefined();
    expect(t.scripts()).toEqual([]);
  });

  it("switches gtag off before the URL changes and on again after leaving", async () => {
    const t = setup();
    await t.go("/dashboard");
    let atGuard;
    t.router.beforeResolve(() => { atGuard = t.disabled(); });
    await t.go("/play/tok");
    expect(atGuard).toBe(true);
    expect(t.disabled()).toBe(true);
    t.analytics.track("login", "password");
    expect(t.events("login")).toEqual([]);
    await t.go("/dashboard");
    expect(t.disabled()).toBe(false);
    expect(t.views()).toEqual(["/dashboard", "/dashboard"]);
  });

  it("switches off at once on back/forward to a private page", async () => {
    const t = setup();
    await t.go("/dashboard");
    t.win.location.pathname = "/invite/tok";
    t.win.listeners.popstate();
    expect(t.disabled()).toBe(true);
  });

  it("does not inject the script if the visitor has already moved to a private page", async () => {
    const { win, doc } = fakeWindow();
    let idle;
    win.requestIdleCallback = (fn) => { idle = fn; };
    const router = appRouter();
    createAnalytics({ id: ID, active: true, win, doc }).install(router);
    await router.push("/");
    expect(doc.querySelector("script")).toBeNull(); // not before the page is idle
    win.location.pathname = "/session";
    await router.push("/session");
    idle();
    expect(doc.querySelector("script")).toBeNull();
    win.location.pathname = "/";
    await router.push("/");
    idle();
    expect(doc.querySelector("script")).not.toBeNull();
  });
});

describe("failure is harmless", () => {
  it("lets navigation go on when the script cannot be added", async () => {
    const t = setup();
    t.doc.head.appendChild = () => { throw new Error("blocked"); };
    await t.go("/dashboard");
    await t.go("/");
    expect(t.router.currentRoute.value.path).toBe("/");
    expect(() => t.analytics.track("login", "google")).not.toThrow();
  });

  it("loads nothing if cookies cannot be held back", async () => {
    const t = setup();
    Object.defineProperty(t.doc, "cookie", { configurable: false, value: "" });
    await t.go("/dashboard");
    expect(t.win.dataLayer).toBeUndefined();
    expect(t.scripts()).toEqual([]);
  });
});

describe("no cookies", () => {
  afterEach(() => { delete document.cookie; document.cookie = "other=; max-age=0"; sessionStorage.clear(); });

  it("keeps Google's cookies in the tab and leaves others alone", () => {
    expect(holdCookiesInTab(window, document)).toBe(true);
    document.cookie = "_ga=GA1.1.5; path=/; expires=Fri, 01 Jan 2100 00:00:00 GMT";
    document.cookie = "_ga_ABC=GS1; domain=localhost";
    document.cookie = "other=1";
    expect(document.cookie).toContain("_ga=GA1.1.5");
    const real = Object.getOwnPropertyDescriptor(Document.prototype, "cookie").get.call(document);
    expect(real).toBe("other=1");
    expect(sessionStorage.getItem("dh-ga-jar")).toContain("GA1.1.5");
    document.cookie = "_ga=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    expect(document.cookie).not.toContain("_ga=GA1.1.5");
  });

  it("keeps one client id per tab, or in memory without storage", () => {
    const { win } = fakeWindow();
    expect(tabClientId(win)).toBe(tabClientId(win));
    const blocked = { get sessionStorage() { throw new Error("blocked"); } };
    expect(tabClientId(blocked)).toMatch(/^\d+\.\d+$/);
  });
});

describe("safeReferrer", () => {
  it.each([
    ["", ""],
    ["not a url", ""],
    ["https://www.google.com/search?q=x", "https://www.google.com/"],
    ["android-app://com.google.android.gm/x", "android-app://com.google.android.gm/"],
    [`${ORIGIN}/learn/plants/leaf?x=1#y`, `${ORIGIN}/learn/plants/leaf`],
    [`${ORIGIN}/play/tok`, `${ORIGIN}/`],
    [`${ORIGIN}/activity/abc`, `${ORIGIN}/`],
  ])("%s", (raw, safe) => {
    expect(safeReferrer(raw, ORIGIN)).toBe(safe);
  });
});
