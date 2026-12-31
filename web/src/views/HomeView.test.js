import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, RouterLinkStub } from "@vue/test-utils";

const authState = vi.hoisted(() => ({ user: null, isSuperAdmin: false }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => authState }));

import HomeView from "./HomeView.vue";

const render = () => mount(HomeView, { global: { stubs: { RouterLink: RouterLinkStub } } });
function links(wrapper = render()) {
  return Object.fromEntries(wrapper.findAllComponents(RouterLinkStub).map((l) => [l.text(), l.props("to")]));
}
const signIn = (path) => ({ path: "/login", query: { redirect: path } });

beforeEach(() => Object.assign(authState, { user: null, isSuperAdmin: false }));

describe("HomeView links", () => {
  it("says Wikido is free in one caption, with a full page load to what's inside", () => {
    const caption = render().get(".welcome .free");
    expect(caption.text()).toBe("Free, no account needed. What's inside");
    expect(caption.get("a").attributes("href")).toBe("/free-encyclopedia-for-kids");
  });

  it("keeps Pricing and Privacy together in one row", () => {
    const row = render().get(".welcome .foot");
    expect(row.findAllComponents(RouterLinkStub).map((l) => l.text())).toEqual(["Pricing", "Privacy"]);
  });

  it("says on the place itself when a visitor has to sign in first", () => {
    expect(links()).toEqual({
      "Start the adventure": "/login",
      "Try Wikido": "/wikido",
      Pricing: "/pricing",
      Privacy: "/privacy",
      Wikido: "/wikido",
      "LearningSign in": signIn("/curriculum"),
      Games: "/games",
      "PlannerSign in": signIn("/planner"),
      "GuideSign in": signIn("/guide"),
    });
  });

  it("sends an account with no family to finish setting up", () => {
    authState.user = { uid: "u1" };
    const found = links();
    expect(found["Finish setting up"]).toBe("/onboarding");
    expect(found["PlannerSet up first"]).toBe("/onboarding");
    expect(found.Games).toBe("/games");
  });

  it("opens everything for a superadmin with no family", async () => {
    Object.assign(authState, { user: { uid: "u1" }, isSuperAdmin: true });
    const wrapper = render();
    await wrapper.find('[data-place="library"] > button').trigger("click");
    const found = links(wrapper);
    expect(found["Open Platform"]).toBe("/platform");
    expect(found.Planner).toBe("/planner");
    expect(found.Curriculum).toBe("/curriculum");
  });
});
