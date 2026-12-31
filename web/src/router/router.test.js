import { describe, it, expect, vi, beforeEach } from "vitest";

const authState = vi.hoisted(() => ({ user: null, hasFamily: false, isSuperAdmin: false, familyId: null, ready: async () => {} }));
const hasActiveSubscription = vi.hoisted(() => vi.fn(async () => true));

vi.mock("@/stores/auth", () => ({ useAuthStore: () => authState }));
vi.mock("@/lib/subscriptionGate", () => ({ hasActiveSubscription }));
// Lazy views would drag Firebase in; only the guard is under test.
vi.mock("@/views/HomeView.vue", () => ({ default: {} }));
vi.mock("@/views/DashboardView.vue", () => ({ default: {} }));
vi.mock("@/views/PricingView.vue", () => ({ default: {} }));
vi.mock("@/views/PlannerView.vue", () => ({ default: {} }));
vi.mock("@/views/ProfileView.vue", () => ({ default: {} }));
vi.mock("@/views/LoginView.vue", () => ({ default: {} }));
vi.mock("@/views/GamesView.vue", () => ({ default: {} }));
vi.mock("@/views/ExploreView.vue", () => ({ default: {} }));
vi.mock("@/views/PhonicsPlaygroundView.vue", () => ({ default: {} }));

import router from "./index";

async function visit(path) {
  await router.push("/login");
  await router.push(path);
  return router.currentRoute.value.path;
}

function signIn(over = {}) {
  Object.assign(authState, { user: { uid: "u1" }, hasFamily: true, familyId: "f1", isSuperAdmin: false }, over);
}

beforeEach(() => {
  Object.assign(authState, { user: null, hasFamily: false, familyId: null, isSuperAdmin: false });
  hasActiveSubscription.mockReset().mockResolvedValue(true);
});

describe("the home route", () => {
  it("stays on the landing page for visitors", async () => {
    expect(await visit("/")).toBe("/");
  });

  it("sends a signed-in family to the dashboard", async () => {
    signIn();
    expect(await visit("/")).toBe("/dashboard");
    expect(hasActiveSubscription).toHaveBeenCalledWith("u1", "f1");
  });

  it("sends a superadmin with a family there too, without a package check", async () => {
    signIn({ isSuperAdmin: true });
    expect(await visit("/")).toBe("/dashboard");
    expect(hasActiveSubscription).not.toHaveBeenCalled();
  });

  it("keeps a superadmin without a family on the landing page", async () => {
    signIn({ hasFamily: false, familyId: null, isSuperAdmin: true });
    expect(await visit("/")).toBe("/");
  });

  it("sends an inactive family on to the package page", async () => {
    signIn();
    hasActiveSubscription.mockResolvedValue(false);
    expect(await visit("/")).toBe("/pricing");
  });
});

describe("the pricing page", () => {
  it("is open to visitors", async () => {
    expect(await visit("/pricing")).toBe("/pricing");
  });

  it("takes the old package address, with its query and hash", async () => {
    await visit("/subscription?from=email#basic");
    expect(router.currentRoute.value.fullPath).toBe("/pricing?from=email#basic");
  });

  it("is where an inactive family lands from any family page, without looping", async () => {
    signIn();
    hasActiveSubscription.mockResolvedValue(false);
    for (const path of ["/planner", "/profile", "/subscription"]) expect(await visit(path)).toBe("/pricing");
  });
});

describe("the games page", () => {
  it("is open to visitors", async () => {
    expect(await visit("/games")).toBe("/games");
  });

  it("asks an account with no family or package for nothing", async () => {
    signIn({ hasFamily: false, familyId: null });
    expect(await visit("/games")).toBe("/games");
    signIn();
    hasActiveSubscription.mockResolvedValue(false);
    expect(await visit("/games")).toBe("/games");
    expect(hasActiveSubscription).not.toHaveBeenCalled();
  });

  it("still keeps visitors out of Explore and Phonics", async () => {
    for (const path of ["/explore", "/phonics"]) {
      expect(await visit(path)).toBe("/login");
      expect(router.currentRoute.value.query.redirect).toBe(path);
    }
  });
});
