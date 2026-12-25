import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, RouterLinkStub } from "@vue/test-utils";

const authState = vi.hoisted(() => ({ user: null, isSuperAdmin: false }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => authState }));

import HomeView from "./HomeView.vue";

function links() {
  const wrapper = mount(HomeView, { global: { stubs: { RouterLink: RouterLinkStub } } });
  return Object.fromEntries(wrapper.findAllComponents(RouterLinkStub).map((l) => [l.text(), l.props("to")]));
}

beforeEach(() => Object.assign(authState, { user: null, isSuperAdmin: false }));

describe("HomeView links", () => {
  it("leads a visitor to sign-in, Wikido and each real feature", () => {
    expect(links()).toEqual({
      "Start the adventure": "/login",
      "Try Wikido without an account": "/wikido",
      "Shape your curriculum": "/curriculum",
      "Draft the syllabus": "/syllabus",
      "Plan the week": "/planner",
      "Teach today": "/session",
      "Ask the guide": "/guide",
      "Games for children": "/games",
      "Wikido": "/wikido",
    });
  });

  it("changes the main button for accounts with no family", () => {
    authState.user = { uid: "u1" };
    expect(links()["Finish setting up"]).toBe("/onboarding");
    authState.isSuperAdmin = true;
    expect(links()["Open Platform"]).toBe("/platform");
  });
});
