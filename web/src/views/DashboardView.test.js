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

let phone = false;
window.matchMedia = () => ({ matches: phone, addEventListener() {}, removeEventListener() {} });

function render() {
  wrapper = mount(DashboardView, { global: { stubs: { RouterLink: RouterLinkStub } }, attachTo: document.body });
  return wrapper;
}
const today = () => wrapper.find(".today");
const todayLinks = () => today().findAllComponents(RouterLinkStub).map((l) => l.props("to"));

beforeEach(() => {
  phone = false;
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

  it("gives each child their own photo, or a character by their place in the family", () => {
    stores.profiles.children = [{ id: "a", name: "Aisha" }, { id: "b", name: "Bilal", photo: "data:image/png;base64,xx" }, { id: "c", name: "Zed" }];
    stores.planner.dayBlocks[TODAY] = [{ id: "1", activityTitle: "Qaida" }];
    render();
    const faces = wrapper.findAll(".face img");
    expect(faces.map((f) => f.classes()[0])).toEqual(["pet", "photo", "pet"]);
    expect(faces[0].attributes("src")).not.toBe(faces[2].attributes("src"));
  });

  it("marks what is finished and what is next", () => {
    stores.planner.dayBlocks[TODAY] = [
      { id: "1", activityTitle: "Qaida", scheduledTime: "09:00", status: "done" },
      { id: "2", activityTitle: "Maths", scheduledTime: "10:00" },
    ];
    render();
    expect(today().find("li.done").text()).toContain("Qaida");
    expect(today().find("li.next").text()).toContain("Maths");
    expect(today().find(".stars").attributes("aria-label")).toBe("1 of 2 finished");
    expect(wrapper.find(".bubble").text()).toContain("1 adventure today.");
  });

  it("keeps children, guiding light and members one press away", async () => {
    stores.family.profile = { guidingLight: "Seek knowledge." };
    stores.family.members = [{ uid: "u1", displayName: "Amina", role: "owner" }];
    render();
    await wrapper.find(".family-toggle").trigger("click");
    expect(today().text()).toContain("Seek knowledge.");
    expect(today().text()).toContain("Members (1)");
    expect(todayLinks()).toEqual(["/children"]);
    await wrapper.find(".family-toggle").trigger("click");
    expect(today().text()).toContain("Today's plan");
  });

  it("points a superadmin without a family to Platform", () => {
    stores.auth.familyId = null;
    stores.auth.isSuperAdmin = true;
    render();
    expect(todayLinks()).toEqual(["/platform"]);
    expect(stores.planner.bind).not.toHaveBeenCalled();
  });

  it.each([["desktop", false], ["phone", true]])("%s: offers every place, and Learning opens its three pages", async (_n, isPhone) => {
    phone = isPhone;
    render();
    const links = () => wrapper.findAllComponents(RouterLinkStub).map((l) => l.props("to"));
    expect(links()).toEqual(expect.arrayContaining(["/wikido", "/games", "/planner", "/guide"]));
    const library = wrapper.find('[data-place="library"] > button');
    await library.trigger("click");
    expect(library.attributes("aria-expanded")).toBe("true");
    expect(links()).toEqual(expect.arrayContaining(["/curriculum", "/syllabus", "/skills"]));
    await library.trigger("keydown", { key: "Escape" });
    expect(library.attributes("aria-expanded")).toBe("false");
  });
});
