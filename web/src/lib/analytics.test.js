import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAnalytics } from "./analytics";
import { FRAME_URL, safeReferrer, tabClientId } from "./analyticsCore";

const ID = "G-FAKE000TEST";
const SITE = "https://homeschooling.snapkodex.com";
const FRAME = new URL(FRAME_URL).origin;
const View = { template: "<div/>" };

// the page's side: a real document, with the frame element faked
function fakePage({ referrer = "", path = "/", hostname = "homeschooling.snapkodex.com" } = {}) {
  const doc = document.implementation.createHTMLDocument("Aisha's page");
  Object.defineProperty(doc, "referrer", { value: referrer });
  const posted = [];
  const frames = [];
  const create = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = create(tag);
    if (tag === "iframe") {
      Object.defineProperty(el, "contentWindow", { value: { postMessage: (message, to) => posted.push({ ...message, to }) } });
      frames.push(el);
    }
    return el;
  };
  const store = new Map();
  const listeners = {};
  const win = {
    location: { origin: SITE, hostname, pathname: path },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    setTimeout: (fn) => fn(),
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  const ready = () => listeners.message({ source: frames[0].contentWindow, origin: FRAME, data: { dh: "ready" } });
  return { win, doc, posted, frames, listeners, ready, store };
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

function setup({ id = ID, active = true, ...options } = {}) {
  const page = fakePage(options);
  const analytics = createAnalytics({ id, active, win: page.win, doc: page.doc });
  const router = appRouter();
  analytics.install(router);
  const go = async (to) => {
    await router.push(to);
    page.win.location.pathname = router.currentRoute.value.path;
    if (page.frames.length && !page.posted.length) page.ready();
  };
  const events = (name) => page.posted.filter((m) => m.dh === "event" && (!name || m.name === name));
  const views = () => events("page_view").map((m) => m.page.page_location.slice(SITE.length));
  return { ...page, router, analytics, go, events, views };
}

describe("off unless configured", () => {
  it.each([
    ["no ID", { id: null }],
    ["a malformed ID", { id: "UA-123-4" }],
    ["an injected ID", { id: "G-ABC123&x=1" }],
    ["dev or an emulator build", { active: false }],
    ["localhost or a preview", { hostname: "localhost" }],
    ["the frame's own address", { hostname: "homeschooling-b3e57.web.app" }],
  ])("does nothing with %s", async (_, options) => {
    const t = setup(options);
    await t.go("/dashboard");
    t.analytics.track("login", "google");
    expect(t.frames).toEqual([]);
    expect(Object.keys(t.listeners)).toEqual([]);
  });
});

describe("what the page hands the frame", () => {
  it("loads the frame from another site, walled off, and no Google script or cookie", async () => {
    const t = setup();
    await t.go("/");
    const [frame] = t.frames;
    expect(frame.src).toBe(FRAME_URL);
    expect(new URL(FRAME_URL).hostname).not.toContain("snapkodex");
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin");
    expect(frame.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(t.doc.querySelector("script")).toBeNull();
    expect(Object.getOwnPropertyDescriptor(t.doc, "cookie")).toBeUndefined();
    expect(t.posted.map((m) => m.dh)).toEqual(["init", "event"]);
    expect(t.posted[0]).toMatchObject({ id: ID, cid: expect.stringMatching(/^\d+\.\d+$/), jar: {}, to: FRAME });
    expect(t.posted.every((m) => m.to === FRAME)).toBe(true);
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
    expect(JSON.stringify(t.posted)).not.toMatch(/SECRET|aisha|Aisha|\?|#/);
    expect(t.views()).toEqual(["/activity/:activityId", "/login", "/wikido/space/sun", "/wikido", "/not-found", "/"]);
    expect(t.events("login")).toHaveLength(1);
    expect(t.events("login")[0].method).toBeUndefined();
    expect(t.events()[0].page.page_referrer).toBe("https://mail.example/");
    expect(t.events()[1].page.page_referrer).toBe(`${SITE}/activity/:activityId`);
  });

  it("counts a page once, not again for a query or hash change", async () => {
    const t = setup();
    for (const path of ["/wikido/space", "/wikido/space?card=a", "/wikido/space?card=a#b", "/wikido/space/sun", "/activity/one", "/activity/two"]) await t.go(path);
    expect(t.views()).toEqual(["/wikido/space", "/wikido/space/sun", "/activity/:activityId", "/activity/:activityId"]);
    expect(t.frames).toHaveLength(1);
  });

  it("counts nothing for a navigation that did not happen", async () => {
    const t = setup();
    t.router.beforeEach((to) => to.path !== "/dashboard");
    await t.go("/");
    await t.go("/dashboard");
    expect(t.views()).toEqual(["/"]);
  });

  it("sends business events with at most the sign-in method", async () => {
    const t = setup();
    await t.go("/login");
    t.analytics.track("sign_up", "password");
    t.analytics.track("onboarding_complete");
    t.analytics.track("subscription_request");
    expect(t.events().slice(1).map((m) => [m.name, m.method])).toEqual([
      ["sign_up", "password"], ["onboarding_complete", undefined], ["subscription_request", undefined],
    ]);
  });

  it("keeps the session and client id for the tab, across page loads", async () => {
    const t = setup();
    await t.go("/");
    t.listeners.message({ source: t.frames[0].contentWindow, origin: FRAME, data: { dh: "jar", jar: { _ga_X: "s1" } } });
    expect(t.store.get("dh-ga-jar")).toBe('{"_ga_X":"s1"}');
    t.listeners.message({ source: t.frames[0].contentWindow, origin: "https://evil.example", data: { dh: "jar", jar: {} } });
    expect(t.store.get("dh-ga-jar")).toBe('{"_ga_X":"s1"}');
    expect(tabClientId(t.win)).toBe(t.posted[0].cid);
  });
});

describe("private pages", () => {
  it.each(["/play/tok", "/invite/tok", "/platform", "/platform/users", "/session", "/PLAY/tok"])("loads and sends nothing on %s", async (path) => {
    const t = setup({ path });
    await t.go(path);
    t.analytics.track("login", "password");
    expect(t.frames).toEqual([]);
  });

  it("pauses the frame and sends nothing after moving to one", async () => {
    const t = setup();
    await t.go("/dashboard");
    for (const path of ["/play/tok", "/invite/tok", "/session", "/platform"]) {
      await t.go(path);
      t.analytics.track("login", "password");
      expect(t.posted.at(-1).dh).toBe("pause");
    }
    expect(t.events()).toHaveLength(1);
    await t.go("/dashboard");
    expect(t.views()).toEqual(["/dashboard", "/dashboard"]);
  });

  it("does not add the frame if the visitor has already moved to a private page", async () => {
    const t = fakePage();
    let idle;
    t.win.requestIdleCallback = (fn) => { idle = fn; };
    const router = appRouter();
    createAnalytics({ id: ID, active: true, win: t.win, doc: t.doc }).install(router);
    await router.push("/");
    expect(t.frames).toEqual([]); // not before the page is idle
    t.win.location.pathname = "/session";
    await router.push("/session");
    idle();
    expect(t.frames).toEqual([]);
    t.win.location.pathname = "/dashboard";
    await router.push("/dashboard");
    idle();
    expect(t.frames).toHaveLength(1);
  });

  it("lets navigation go on when the frame cannot be added", async () => {
    const t = setup();
    t.doc.body.appendChild = () => { throw new Error("blocked"); };
    await t.go("/dashboard");
    await t.go("/");
    expect(t.router.currentRoute.value.path).toBe("/");
    expect(() => t.analytics.track("login", "google")).not.toThrow();
  });
});

// public/ga-frame.html, run with a stand-in for its window. What Google's script
// does is played by calling the frame's patched sendBeacon and fetch.
describe("the frame's filter", () => {
  const code = readFileSync(resolve(__dirname, "../../public/ga-frame.html"), "utf8").match(/<script>([\s\S]*)<\/script>/)[1];
  const COLLECT = "https://www.google-analytics.com/g/collect";
  const PAGE = { page_location: `${SITE}/privacy`, page_referrer: "https://search.example/", page_title: "Privacy" };

  function frame() {
    const out = [];
    const told = [];
    let listener;
    const parent = { postMessage: (message, to) => told.push({ ...message, to }) };
    const win = {
      parent,
      addEventListener: (type, fn) => { listener = fn; },
      fetch: async () => {},
      XMLHttpRequest: class { send() { out.push("xhr"); } },
    };
    const nav = { sendBeacon: (url) => { out.push(new URL(url)); return true; } };
    const scripts = [];
    const doc = { createElement: () => ({}), head: { appendChild: (el) => scripts.push(el.src) } };
    new Function("window", "document", "navigator", code)(win, doc, nav);
    const say = (data, origin = SITE, source = parent) => listener({ data, origin, source });
    const init = () => say({ dh: "init", id: ID, cid: "111.222", jar: {}, page: PAGE });
    const view = (page = PAGE, name = "page_view") => say({ dh: "event", name, page });
    const hit = (params, body) => nav.sendBeacon(`${COLLECT}?${new URLSearchParams({ v: "2", tid: ID, cid: "999.999", ...params })}`, body);
    return { win, nav, doc, out, told, scripts, say, init, view, hit };
  }
  const raw = { dl: `${SITE}/privacy?check=SECRETQ`, dt: "SECRETTITLE" };

  it("answers only our own page, and only with clean addresses", () => {
    const f = frame();
    expect(f.told).toEqual([{ dh: "ready", to: SITE }]);
    f.say({ dh: "init", id: ID, cid: "1.1", jar: {}, page: PAGE }, "https://evil.example");
    f.say({ dh: "init", id: ID, cid: "1.1", jar: {}, page: PAGE }, SITE, {});
    f.say({ dh: "init", id: ID, cid: "1.1", jar: {}, page: { ...PAGE, page_location: raw.dl } });
    expect(f.scripts).toEqual([]);
    f.init();
    expect(f.scripts).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ID}`]);
    expect(f.doc.cookie).toBe("_ga=GA1.1.111.222");
  });

  it("lets out an asked event once, rewritten with our values", () => {
    const f = frame();
    f.init();
    f.view();
    f.hit({ ...raw, en: "page_view", "epn.dh_seq": "1", "up.email": "SECRET", em: "SECRET", _ss: "1" });
    f.hit({ ...raw, en: "page_view", "epn.dh_seq": "1" });
    expect(f.out).toHaveLength(1);
    expect(Object.fromEntries(f.out[0].searchParams)).toEqual({
      v: "2", tid: ID, cid: "111.222", en: "page_view", _ss: "1", dl: PAGE.page_location, dr: PAGE.page_referrer, dt: "Privacy",
    });
  });

  it("refuses everything it did not ask for, by every way out", async () => {
    const f = frame();
    f.init();
    f.view();
    for (const en of ["page_view", "scroll", "click", "form_start", "form_submit", "view_search_results", "file_download", "video_start"]) {
      f.hit({ ...raw, en });
      await f.win.fetch(`${COLLECT}?tid=${ID}&en=${en}&dl=${encodeURIComponent(raw.dl)}`, { method: "POST" });
    }
    f.hit({ en: "login", "epn.dh_seq": "1" }); // the number of another event
    f.hit({ en: "page_view", "epn.dh_seq": "1", tid: "G-OTHER00000" });
    f.nav.sendBeacon("https://evil.example/g/collect?en=page_view&epn.dh_seq=1");
    new f.win.XMLHttpRequest().send();
    expect(f.out).toEqual([]);
  });

  it("splits a batched request and keeps the first-visit flags of a refused hit", () => {
    const f = frame();
    f.init();
    f.view();
    f.view({ ...PAGE, page_location: `${SITE}/login`, page_title: "Sign in" });
    f.hit({ ...raw, en: "page_view", _fv: "1", _ss: "1" });
    f.hit({}, "en=page_view&epn.dh_seq=1\r\nen=scroll\r\nen=page_view&epn.dh_seq=2");
    expect(f.out.map((u) => [u.searchParams.get("dt"), u.searchParams.get("_fv")])).toEqual([["Privacy", "1"], ["Sign in", null]]);
  });

  it("after a pause lets out what was already asked, and nothing of gtag's own", () => {
    const f = frame();
    f.init();
    f.view();
    f.say({ dh: "pause" });
    f.hit({ dl: PAGE.page_location, en: "user_engagement" });
    expect(f.out).toEqual([]);
    f.hit({ ...raw, en: "page_view", "epn.dh_seq": "1" });
    expect(f.out.map((u) => u.searchParams.get("dl"))).toEqual([PAGE.page_location]);
  });
});

describe("safeReferrer", () => {
  it.each([
    ["", ""],
    ["not a url", ""],
    ["https://www.google.com/search?q=x", "https://www.google.com/"],
    ["android-app://com.google.android.gm/x", "android-app://com.google.android.gm/"],
    [`${SITE}/learn/plants/leaf?x=1#y`, `${SITE}/learn/plants/leaf`],
    [`${SITE}/play/tok`, `${SITE}/`],
    [`${SITE}/activity/abc`, `${SITE}/`],
  ])("%s", (raw, safe) => {
    expect(safeReferrer(raw, SITE)).toBe(safe);
  });
});
