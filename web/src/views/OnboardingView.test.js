import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { reactive } from "vue";
import OnboardingView from "./OnboardingView.vue";

const { createFamily, replace } = vi.hoisted(() => ({ createFamily: vi.fn(), replace: vi.fn() }));
let auth;

vi.mock("vue-router", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/services/onboarding", () => ({ createFamily }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => auth }));

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function fill() {
  const view = mount(OnboardingView);
  await view.find("input").setValue("Rahman");
  return view;
}
const button = (view) => view.find("button");
const status = (view) => view.find('[role="status"]').text();
const submit = async (view) => { await view.find("form").trigger("submit"); await flushPromises(); };

beforeEach(() => {
  auth = reactive({ user: {}, hasFamily: false, refreshClaims: vi.fn(async () => {}) });
  createFamily.mockReset().mockImplementation(async () => { auth.hasFamily = true; });
  replace.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("OnboardingView", () => {
  it("stays busy, with a status line, until navigation has finished", async () => {
    const navigation = deferred();
    replace.mockReturnValue(navigation.promise);
    const view = await fill();
    expect(status(view)).toBe("");
    await submit(view);
    expect(replace).toHaveBeenCalledWith({ name: "dashboard" });
    expect(button(view).text()).toBe("Creating…");
    expect(button(view).element.disabled).toBe(true);
    expect(status(view)).toMatch(/Setting up your family/);
    navigation.resolve();
    await flushPromises();
    expect(button(view).element.disabled).toBe(true);
    expect(view.find('[role="alert"]').exists()).toBe(false);
  });

  it("creates one family for a double submit", async () => {
    const creating = deferred();
    createFamily.mockReturnValue(creating.promise);
    const view = await fill();
    view.find("form").trigger("submit");
    await submit(view);
    expect(createFamily).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["is aborted", () => replace.mockResolvedValue(new Error("aborted"))],
    ["throws", () => replace.mockRejectedValue(new Error("offline"))],
  ])("re-enables the form with a message when navigation %s", async (_, arrange) => {
    arrange();
    const view = await fill();
    await submit(view);
    expect(button(view).element.disabled).toBe(false);
    expect(view.find('[role="alert"]').text()).not.toBe("");
  });

  it("moves forward when the family already exists", async () => {
    createFamily.mockRejectedValue(Object.assign(new Error("You already belong to a family."), { code: "functions/already-exists" }));
    auth.refreshClaims = vi.fn(async () => { auth.hasFamily = true; });
    const view = await fill();
    await submit(view);
    expect(auth.refreshClaims).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({ name: "dashboard" });
    expect(view.find('[role="alert"]').exists()).toBe(false);
  });

  it.each([
    ["a new family", undefined, /was created/],
    ["an existing one", "functions/already-exists", /already belong/],
  ])("shows an error, and does not navigate, when %s never loads", async (_, code, message) => {
    vi.useFakeTimers();
    createFamily.mockImplementation(async () => { if (code) throw Object.assign(new Error("x"), { code }); });
    const view = await fill();
    await view.find("form").trigger("submit");
    await vi.advanceTimersByTimeAsync(9000);
    expect(view.find('[role="alert"]').text()).toMatch(message);
    expect(replace).not.toHaveBeenCalled();
    expect(button(view).element.disabled).toBe(false);
  });

  it("shows any other failure and lets the person retry", async () => {
    createFamily.mockRejectedValue(Object.assign(new Error("No network"), { code: "functions/unavailable" }));
    const view = await fill();
    await submit(view);
    expect(view.find('[role="alert"]').text()).toBe("No network");
    expect(button(view).element.disabled).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });
});
