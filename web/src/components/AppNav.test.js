import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";

// AppNav only reads user / hasFamily / isSuperAdmin / logout off the store, so
// a plain object stub avoids dragging Firebase Auth into the test.
const authState = vi.hoisted(() => ({
  user: null,
  hasFamily: false,
  isSuperAdmin: false,
  logout: vi.fn(),
}));

vi.mock("@/stores/auth", () => ({
  useAuthStore: () => authState,
}));

import AppNav from "./AppNav.vue";

const PATHS = [
  "/", "/dashboard", "/planner", "/session", "/games", "/explore", "/wikido", "/phonics", "/curriculum",
  "/syllabus", "/skills", "/guide", "/children", "/guardians", "/profile", "/subscription", "/platform", "/login",
];

let wrapper = null;

async function mountNav(start = "/") {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: PATHS.map((path) => ({ path, component: { template: "<div />" } })),
  });
  await router.push(start);
  await router.isReady();
  // attachTo connects the tree to the document so events bubble up to the
  // document-level listeners (outside click / Escape) like they do in the app.
  wrapper = mount(AppNav, { global: { plugins: [router] }, attachTo: document.body });
  return { wrapper, router };
}

function signIn({ family = true, superadmin = false, name = "Amina Khan" } = {}) {
  authState.user = { uid: "u1", displayName: name, email: "amina@example.com" };
  authState.hasFamily = family;
  authState.isSuperAdmin = superadmin;
}

const hrefs = (sel) => wrapper.findAll(sel).map((a) => a.attributes("href"));
const labels = (sel) => wrapper.findAll(sel).map((a) => a.text());

beforeEach(() => {
  authState.user = null;
  authState.hasFamily = false;
  authState.isSuperAdmin = false;
  authState.logout = vi.fn(async () => { authState.user = null; });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

describe("AppNav structure", () => {
  it("signed out: only Home and Sign in", async () => {
    await mountNav();
    expect(labels(".links a")).toEqual(["Home", "Sign in"]);
    expect(hrefs(".links a")).toEqual(["/", "/login"]);
    expect(wrapper.find(".menu").exists()).toBe(false);
    expect(wrapper.find(".brand").attributes("href")).toBe("/");
  });

  it("signed in with a family: the logo and Home lead to the dashboard, with no Dashboard item", async () => {
    signIn();
    await mountNav();
    expect(wrapper.find(".brand").attributes("href")).toBe("/dashboard");
    expect(hrefs(".links > a")).toEqual(["/dashboard", "/planner", "/session", "/guide"]);
    expect(labels(".links > a")).toEqual(["Home", "Planner", "Play", "Guide"]);
    expect(wrapper.find(".links").text()).not.toContain("Dashboard");
    expect(wrapper.find(".panel").exists()).toBe(false);
  });

  it.each([
    [".games-toggle", "games-submenu",
      ["/games", "/explore", "/wikido", "/phonics", "/games/math/index.html?from=/games", "/games/math/division.html?from=/games"]],
    [".learning-toggle", "learning-submenu", ["/curriculum", "/syllabus", "/skills"]],
    [".account-toggle", "account-submenu", ["/children", "/guardians", "/profile", "/subscription"]],
  ])("%s discloses plain links", async (sel, id, targets) => {
    signIn();
    await mountNav();
    const toggle = wrapper.find(sel);
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(toggle.attributes("aria-controls")).toBe(id);
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(hrefs(`#${id} a`)).toEqual(targets);
    // Ordinary links, not an ARIA menu widget.
    expect(wrapper.find(`#${id}`).attributes("role")).toBeUndefined();
    for (const a of wrapper.findAll(`#${id} a`)) expect(a.attributes("role")).toBeUndefined();
  });

  it("names the account menu after the user and keeps only one menu open", async () => {
    signIn();
    await mountNav();
    const account = wrapper.find(".account-toggle");
    expect(account.text()).toContain("Amina");
    expect(account.attributes("aria-label")).toBe("Account: Amina Khan");
    expect(wrapper.find(".initial").text()).toBe("A");
    await wrapper.find(".games-toggle").trigger("click");
    await account.trigger("click");
    expect(wrapper.findAll(".panel")).toHaveLength(1);
    expect(wrapper.find("#account-submenu").text()).toContain("Sign out");
    expect(wrapper.find('a[href="/platform"]').exists()).toBe(false);
  });

  it("gives a superadmin without a family Platform and Sign out", async () => {
    signIn({ family: false, superadmin: true });
    await mountNav();
    expect(wrapper.find(".games-toggle").exists()).toBe(false);
    await wrapper.find(".account-toggle").trigger("click");
    expect(hrefs("#account-submenu a")).toEqual(["/platform"]);
    expect(wrapper.find(".nav-signout").exists()).toBe(true);
  });

  it.each([
    ["/syllabus", ".learning-toggle"],
    ["/explore", ".games-toggle"],
    ["/wikido", ".games-toggle"],
    ["/children", ".account-toggle"],
  ])("on %s the parent menu shows as active", async (path, sel) => {
    signIn();
    await mountNav(path);
    expect(wrapper.find(sel).classes()).toContain("router-link-active");
  });
});

describe("AppNav closing and sign-out", () => {
  it("closes on Escape (returning focus), on an outside click and on navigation", async () => {
    signIn();
    const { router } = await mountNav();
    const toggle = wrapper.find(".learning-toggle");

    await toggle.trigger("click");
    await toggle.trigger("keydown", { key: "Escape" });
    expect(wrapper.find(".panel").exists()).toBe(false);
    expect(document.activeElement).toBe(toggle.element);

    await toggle.trigger("click");
    document.body.click();
    await flushPromises();
    expect(wrapper.find(".panel").exists()).toBe(false);

    await toggle.trigger("click");
    await router.push("/planner");
    await flushPromises();
    expect(wrapper.find(".panel").exists()).toBe(false);
  });

  it("keeps a menu open when the first page arrives late", async () => {
    signIn();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: PATHS.map((path) => ({ path, component: { template: "<div />" } })),
    });
    wrapper = mount(AppNav, { global: { plugins: [router] }, attachTo: document.body });
    await wrapper.find(".learning-toggle").trigger("click");
    await router.push("/dashboard");
    await flushPromises();
    expect(wrapper.find(".panel").exists()).toBe(true);
  });

  it("goes to / after signing out", async () => {
    signIn();
    const { router } = await mountNav("/planner");
    await wrapper.find(".account-toggle").trigger("click");
    await wrapper.find(".nav-signout").trigger("click");
    await flushPromises();
    expect(authState.logout).toHaveBeenCalledOnce();
    expect(router.currentRoute.value.path).toBe("/");
  });
});

// jsdom applies no CSS, so what is testable is the sheet's contract: aria
// state, the .menu-open class, and every group shown under its heading.
describe("AppNav mobile sheet", () => {
  it("opens with every group and closes again", async () => {
    signIn();
    const { router } = await mountNav();
    const toggle = wrapper.find(".menu-toggle");
    expect(toggle.attributes("aria-controls")).toBe("main-nav-links");

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(toggle.attributes("aria-label")).toBe("Close menu");
    expect(wrapper.find(".links").classes()).toContain("menu-open");
    expect(labels(".group-title")).toEqual(["Games", "Learning", "Amina Khan"]);

    await toggle.trigger("keydown", { key: "Escape" });
    expect(wrapper.find(".links").classes()).not.toContain("menu-open");

    await toggle.trigger("click");
    document.body.click();
    await flushPromises();
    expect(wrapper.find(".links").classes()).not.toContain("menu-open");

    await toggle.trigger("click");
    await wrapper.find('.links a[href="/skills"]').trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/skills");
    expect(wrapper.find(".links").classes()).not.toContain("menu-open");
  });
});
