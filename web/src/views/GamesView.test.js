import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, RouterLinkStub } from "@vue/test-utils";

const authState = vi.hoisted(() => ({ user: null }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => authState }));

import GamesView from "./GamesView.vue";

const render = () => mount(GamesView, { global: { stubs: { RouterLink: RouterLinkStub } } });
const cards = (wrapper) => wrapper.findAll(".card").map((c) => c.find("h2").text());
const locked = (wrapper) => wrapper.findAll(".card").filter((c) => c.find(".lock").exists()).map((c) => c.find("h2").text());
const targets = (wrapper) => wrapper.findAllComponents(RouterLinkStub).map((l) => l.props("to"));
const signIn = (path) => ({ path: "/login", query: { redirect: path } });

beforeEach(() => { authState.user = null; });

describe("GamesView", () => {
  it("puts the open games first for a visitor and says which need sign-in", () => {
    const wrapper = render();
    expect(cards(wrapper)).toEqual(["Wikido", "Math Games", "Explore", "Phonics"]);
    expect(locked(wrapper)).toEqual(["Explore", "Phonics"]);
    expect(targets(wrapper)).toEqual(["/wikido", signIn("/explore"), signIn("/phonics")]);
    expect(wrapper.find("a.c-math").attributes("href")).toBe("/games/math/index.html?from=/games");
  });

  it("is unchanged for someone signed in", () => {
    authState.user = { uid: "u1" };
    const wrapper = render();
    expect(cards(wrapper)).toEqual(["Explore", "Wikido", "Phonics", "Math Games"]);
    expect(locked(wrapper)).toEqual([]);
    expect(targets(wrapper)).toEqual(["/explore", "/wikido", "/phonics"]);
  });
});
