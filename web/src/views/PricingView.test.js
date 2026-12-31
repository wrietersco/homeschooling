import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { reactive } from "vue";
import PricingView from "./PricingView.vue";
import { getMySubscription, getPublicPlans, requestPlanChange } from "@/services/admin";

vi.mock("@/services/admin", () => ({ getMySubscription: vi.fn(), getPublicPlans: vi.fn(), requestPlanChange: vi.fn() }));
const store = vi.hoisted(() => ({ auth: null }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => store.auth }));

const options = { global: { stubs: { RouterLink: { props: ["to"], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' } } } };
const limits = { activities: 80, text: 800, image: 240, tts: 200, liveMinutes: 90 };
const plan = (name, price, term) => ({ name, price, currency: "PKR", allowanceRefresh: "period", limits, daily: limits, sessionMinutes: 10, ...term });
const PLANS = {
  trial: plan("One-day trial", 1500, { durationDays: 1 }),
  basic: plan("Basic", 7300, { durationMonths: 6, allowanceRefresh: "month" }),
  premium: plan("Premium", 13000, { durationMonths: 6 }),
};
const visitor = { initialized: true, user: null, profileLoaded: true, hasFamily: false, familyId: null, isSuperAdmin: false };
const parent = { ...visitor, user: { uid: "u1" }, hasFamily: true, familyId: "f1" };
const pendingFamily = () => ({ plans: PLANS, subscription: { planId: "trial", effectiveStatus: "pending" }, usage: {} });
const activeFamily = () => ({
  plans: PLANS,
  subscription: { planId: "basic", effectiveStatus: "active", agreedPrice: 7300, currency: "PKR", paymentStatus: "paid", durationMonths: 6, allowanceRefresh: "month", endsAt: Date.UTC(2027, 5, 30) },
  refillsAt: Date.UTC(2027, 1, 28), usage: { activities: 4, tts: 2 }, effective: { limits, daily: limits }, grants: {},
});

async function page(auth = visitor) {
  store.auth = reactive({ ...auth });
  const wrapper = mount(PricingView, options);
  await flushPromises();
  return wrapper;
}
const card = (w, id) => w.find(`[data-plan="${id}"]`);
const link = (w) => JSON.parse(w.find("[data-to]").attributes("data-to"));

beforeEach(() => {
  vi.resetAllMocks();
  getPublicPlans.mockResolvedValue({ plans: PLANS });
});
afterEach(() => vi.unstubAllGlobals());

describe("pricing for a visitor", () => {
  it("shows prices, lengths and allowances without asking about any family", async () => {
    const w = await page();
    expect(getMySubscription).not.toHaveBeenCalled();
    expect(card(w, "basic").text()).toContain("PKR 7,300");
    expect(card(w, "basic").text()).toContain("every 6 months");
    expect(card(w, "basic").text()).toContain("about PKR 1,217 a month");
    expect(card(w, "basic").text()).toContain("Allowances each month");
    expect(card(w, "premium").text()).toContain("Allowances for the whole period");
    expect(card(w, "trial").text()).toContain("for 1 day");
    expect(card(w, "trial").text()).not.toContain("a month");
    expect(card(w, "basic").text()).toMatch(/80\s*prepared activities.*200\s*read-aloud recordings.*90\s*companion minutes/s);
    expect(w.find(".mine").exists()).toBe(false);
    expect(w.text().toLowerCase()).not.toContain("free trial");
  });

  it("offers sign-in and account creation that come back to the page", async () => {
    const w = await page();
    const links = card(w, "basic").findAll("[data-to]").map((a) => JSON.parse(a.attributes("data-to")));
    expect(links).toEqual([{ path: "/login", query: { redirect: "/pricing" } }]);
    expect(JSON.parse(w.find(".new-here [data-to]").attributes("data-to"))).toEqual({ path: "/login", query: { mode: "register", redirect: "/pricing" } });
  });

  it("says each package benefit once and links what is free", async () => {
    const w = await page();
    expect(w.text().split("Clear parent guidance").length).toBe(1);
    expect(w.text().split("Guide, for your questions about teaching").length).toBe(2);
    const free = w.findAll(".free [data-to]").map((a) => JSON.parse(a.attributes("data-to")));
    expect(free).toEqual(["/wikido", "/games"]);
  });

  it("offers a retry when the prices fail", async () => {
    getPublicPlans.mockRejectedValueOnce(new Error("offline"));
    const w = await page();
    expect(w.find('[role="alert"]').text()).toContain("Prices could not be loaded");
    await w.find(".prices-error button").trigger("click");
    await flushPromises();
    expect(card(w, "basic").text()).toContain("PKR 7,300");
  });

  it("waits to know who is looking before offering anything", async () => {
    const w = await page({ ...visitor, initialized: false });
    expect(card(w, "basic").find(".cta").exists()).toBe(false);
    Object.assign(store.auth, parent, { profileLoaded: false });
    await flushPromises();
    expect(getMySubscription).not.toHaveBeenCalled();
    getMySubscription.mockResolvedValue(pendingFamily());
    store.auth.profileLoaded = true;
    await flushPromises();
    expect(getMySubscription).toHaveBeenCalledTimes(1);
    expect(card(w, "basic").find(".cta").text()).toBe("Request this package");
  });
});

describe("pricing for a signed-in family", () => {
  it("shows its package, usage and refill date above the cards", async () => {
    getMySubscription.mockResolvedValue(activeFamily());
    const w = await page(parent);
    const mine = w.find(".mine").text();
    expect(mine).toContain("Basic");
    expect(mine).toContain("Ready to learn");
    expect(mine).toContain("PKR 7,300 every 6 months");
    expect(mine).toContain("allowances refill on 28 Feb 2027");
    expect(mine).toContain("4 / 80");
    expect(mine).toContain("Prepared activities this month");
    expect(card(w, "basic").find("button").text()).toBe("Current package");
    expect(card(w, "basic").find("button").element.disabled).toBe(true);
    expect(card(w, "premium").find("button").element.disabled).toBe(false);
  });

  it("requests a package without activating it, and disables further requests", async () => {
    getMySubscription.mockResolvedValue(pendingFamily());
    requestPlanChange.mockResolvedValue({ request: { planId: "basic", planName: "Basic", price: 7300, currency: "PKR", durationMonths: 6, status: "pending" } });
    const w = await page(parent);
    const button = card(w, "basic").find("button");
    await button.trigger("click");
    await flushPromises();
    expect(requestPlanChange).toHaveBeenCalledWith("basic");
    expect(w.text()).toContain("Awaiting superadmin review");
    expect(w.text()).toContain("Basic, PKR 7,300 every 6 months");
    expect(w.text()).toContain("package changes after approval");
    expect(button.element.disabled).toBe(true);
    expect(card(w, "premium").find("button").element.disabled).toBe(true);
  });

  it("drops the request notes once it has been approved", async () => {
    getMySubscription.mockResolvedValueOnce(pendingFamily()).mockResolvedValue({ ...activeFamily(), planRequest: { planName: "Basic", price: 7300, currency: "PKR", durationMonths: 6, status: "approved" } });
    requestPlanChange.mockResolvedValue({ request: { planName: "Basic", price: 7300, currency: "PKR", durationMonths: 6, status: "pending" } });
    const w = await page(parent);
    await card(w, "basic").find("button").trigger("click");
    await flushPromises();
    await w.find(".mine-head button").trigger("click");
    await flushPromises();
    expect(w.find(".notice").exists()).toBe(false);
    expect(w.find(".request").exists()).toBe(false);
  });

  it("shows submission failures without a pending request", async () => {
    getMySubscription.mockResolvedValue(pendingFamily());
    requestPlanChange.mockRejectedValue(new Error("Try tomorrow"));
    const w = await page(parent);
    await card(w, "basic").find("button").trigger("click");
    await flushPromises();
    expect(w.find('[role="alert"]').text()).toContain("Try tomorrow");
    expect(w.text()).not.toContain("Awaiting superadmin review");
  });

  it("keeps the prices when the family call fails, and can retry it", async () => {
    getMySubscription.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(pendingFamily());
    const w = await page(parent);
    expect(w.find(".mine [role=alert]").text()).toContain("offline");
    expect(card(w, "basic").text()).toContain("PKR 7,300");
    expect(card(w, "basic").find("button").element.disabled).toBe(true);
    await w.find(".mine [role=alert] button").trigger("click");
    await flushPromises();
    expect(card(w, "basic").find("button").element.disabled).toBe(false);
  });
});

describe("pricing without a family", () => {
  it("sends a new account to set one up, with no error", async () => {
    const w = await page({ ...parent, hasFamily: false, familyId: null });
    expect(getMySubscription).not.toHaveBeenCalled();
    expect(w.find('[role="alert"]').exists()).toBe(false);
    expect(w.find(".mine").exists()).toBe(false);
    expect(link({ find: (s) => card(w, "basic").find(s) })).toBe("/onboarding");
  });

  it("points a superadmin without a family to Platform, with no error", async () => {
    const w = await page({ ...parent, hasFamily: false, familyId: null, isSuperAdmin: true });
    expect(getMySubscription).not.toHaveBeenCalled();
    expect(w.find('[role="alert"]').exists()).toBe(false);
    expect(link({ find: (s) => card(w, "basic").find(s) })).toBe("/platform/plans");
  });
});

it("names the page for the tab and search engines, and puts the old title back", async () => {
  const meta = document.head.appendChild(Object.assign(document.createElement("meta"), { name: "description", content: "old" }));
  document.title = "Dar-al-Hikmah OS";
  const w = await page();
  expect(document.title).toBe("Pricing | Dar-al-Hikmah");
  expect(meta.content).toContain("Packages and prices");
  w.unmount();
  expect([document.title, meta.content]).toEqual(["Dar-al-Hikmah OS", "old"]);
  meta.remove();
});
