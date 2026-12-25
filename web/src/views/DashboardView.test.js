import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, RouterLinkStub } from "@vue/test-utils";
import { reactive } from "vue";

const stores = vi.hoisted(() => ({}));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => stores.auth }));
vi.mock("@/stores/family", () => ({ useFamilyStore: () => stores.family }));
vi.mock("@/stores/profiles", () => ({ useProfilesStore: () => stores.profiles }));
vi.mock("@/stores/activities", () => ({ useActivityStore: () => stores.activities }));
vi.mock("@/stores/planner", () => ({ usePlannerStore: () => stores.planner }));

import DashboardView from "./DashboardView.vue";

const TODAY = "2026-12-25";
let wrapper;

function render() {
  wrapper = mount(DashboardView, { global: { stubs: { RouterLink: RouterLinkStub } } });
  return wrapper;
}
const today = () => wrapper.find(".today");
const todayLinks = () => today().findAllComponents(RouterLinkStub).map((l) => l.props("to"));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 9) });
  stores.auth = reactive({ familyId: "f1", isSuperAdmin: false });
  stores.family = reactive({ family: { name: "The Khans" }, profile: null, members: [] });
  stores.profiles = reactive({ children: [{ id: "a", name: "Aisha" }], childrenLoaded: true, childrenError: false });
  stores.activities = reactive({ activities: [{ id: "x" }], loading: false, error: false });
  stores.planner = reactive({ dayBlocks: { [TODAY]: [] }, loadedKeys: [TODAY], error: false, bind: vi.fn(), unbind: vi.fn() });
});
afterEach(() => {
  wrapper.unmount();
  vi.useRealTimers();
});

describe("DashboardView", () => {
  it("greets the family and watches only today, releasing it on leave", () => {
    render();
    expect(wrapper.find("h1").text()).toContain("The Khans");
    expect(stores.planner.bind).toHaveBeenCalledWith("f1", [TODAY]);
    wrapper.unmount();
    expect(stores.planner.unbind).toHaveBeenCalled();
  });

  it("lists each child's activities with one Start today button", () => {
    stores.planner.dayBlocks[TODAY] = [{ id: "1", activityTitle: "Qaida", scheduledTime: "09:00" }];
    render();
    expect(today().text()).toContain("Aisha");
    expect(today().text()).toContain("Qaida");
    expect(todayLinks()).toEqual(["/session"]);
    expect(today().text()).toContain("Start today");
  });

  it.each([
    ["no children", () => { stores.profiles.children = []; }, "/children"],
    ["no syllabus", () => { stores.activities.activities = []; }, "/syllabus"],
    ["nothing planned", () => {}, "/planner"],
  ])("%s: points to the next step", (_name, arrange, target) => {
    arrange();
    render();
    expect(todayLinks()).toEqual([target]);
  });

  it("shows loading until the data has arrived", () => {
    stores.planner.loadedKeys = [];
    render();
    expect(today().text()).toContain("Loading today's plan");
    expect(todayLinks()).toEqual([]);
  });

  it("says so when the plan cannot load", () => {
    stores.planner.error = true;
    render();
    expect(today().find('[role="alert"]').text()).toContain("didn't load");
  });
});
