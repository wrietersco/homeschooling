import { mount, RouterLinkStub } from "@vue/test-utils";
import { vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ auth: {}, db: {}, functions: {}, isEmulator: false }));

import PrivacyView from "./PrivacyView.vue";
import LoginView from "./LoginView.vue";
import router from "@/router";
import { isExcluded, pagePath } from "@/lib/analytics";

vi.mock("@/stores/auth", () => ({ useAuthStore: () => ({ ready: async () => {}, user: null }) }));
vi.mock("@/services/onboarding", () => ({ createFamily: vi.fn() }));

const stubs = { RouterLink: RouterLinkStub };

describe("privacy page", () => {
  it("is a public, measured route", () => {
    const route = router.resolve("/privacy");
    expect(route.name).toBe("privacy");
    expect(route.meta).toEqual({ public: true });
    expect(isExcluded(route)).toBe(false);
    expect(pagePath(route)).toBe("/privacy");
  });

  it("states the main facts and claims no compliance", () => {
    const wrapper = mount(PrivacyView, { global: { stubs } });
    const text = wrapper.text();
    expect(wrapper.find("h1").text()).toBe("Privacy");
    for (const fact of ["Google Analytics", "approximate location", "no advertising", "does not save cookies", "temporary storage", "invitation links", "does not describe everything"]) {
      expect(text).toContain(fact);
    }
    expect(text).not.toMatch(/GDPR|COPPA|compl|delet|retain|@/i);
  });

  it("names the tab while open and gives the title back", () => {
    document.title = "Dar-al-Hikmah OS";
    const wrapper = mount(PrivacyView, { global: { stubs } });
    expect(document.title).toBe("Privacy | Dar-al-Hikmah");
    wrapper.unmount();
    expect(document.title).toBe("Dar-al-Hikmah OS");
  });

  it("is linked from the sign-in page", () => {
    const wrapper = mount(LoginView, { global: { plugins: [router], stubs } });
    expect(wrapper.findAllComponents(RouterLinkStub).map((l) => l.props("to"))).toContain("/privacy");
  });
});
