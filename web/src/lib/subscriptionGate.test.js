import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getMySubscription = vi.hoisted(() => vi.fn());
vi.mock("@/services/admin", () => ({ getMySubscription }));

import { ACTIVE_TTL_MS, clearSubscriptionCache, hasActiveSubscription } from "./subscriptionGate";

const answer = (status) => ({ subscription: { effectiveStatus: status } });

beforeEach(() => {
  vi.useFakeTimers();
  getMySubscription.mockReset();
  clearSubscriptionCache();
});
afterEach(() => vi.useRealTimers());

describe("hasActiveSubscription", () => {
  it("asks once, then trusts an active answer for five minutes", async () => {
    getMySubscription.mockResolvedValue(answer("active"));
    expect(await hasActiveSubscription("u1", "f1")).toBe(true);
    vi.advanceTimersByTime(ACTIVE_TTL_MS - 1);
    expect(await hasActiveSubscription("u1", "f1")).toBe(true);
    expect(getMySubscription).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2);
    await hasActiveSubscription("u1", "f1");
    expect(getMySubscription).toHaveBeenCalledTimes(2);
  });

  it("never caches a package that is not active", async () => {
    getMySubscription.mockResolvedValue(answer("pending"));
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
    expect(getMySubscription).toHaveBeenCalledTimes(2);
  });

  it("does not assume active when the first check errors", async () => {
    getMySubscription.mockRejectedValue(new Error("offline"));
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
  });

  it("reuses a confirmed active answer when a refresh errors", async () => {
    getMySubscription.mockResolvedValueOnce(answer("active")).mockRejectedValue(new Error("offline"));
    await hasActiveSubscription("u1", "f1");
    vi.advanceTimersByTime(ACTIVE_TTL_MS * 3);
    expect(await hasActiveSubscription("u1", "f1")).toBe(true);
  });

  it("forgets the answer once a refresh says it is no longer active", async () => {
    getMySubscription.mockResolvedValueOnce(answer("active")).mockResolvedValueOnce(answer("expired")).mockRejectedValue(new Error("offline"));
    await hasActiveSubscription("u1", "f1");
    vi.advanceTimersByTime(ACTIVE_TTL_MS + 1);
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
  });

  it("is keyed by user and family, and cleared on demand", async () => {
    getMySubscription.mockResolvedValueOnce(answer("active")).mockRejectedValue(new Error("offline"));
    await hasActiveSubscription("u1", "f1");
    expect(await hasActiveSubscription("u2", "f1")).toBe(false);
    expect(await hasActiveSubscription("u1", "f2")).toBe(false);
    clearSubscriptionCache();
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
  });

  it("does not store an answer that arrives after sign-out", async () => {
    let resolve;
    getMySubscription.mockReturnValueOnce(new Promise((r) => { resolve = r; })).mockRejectedValue(new Error("offline"));
    const first = hasActiveSubscription("u1", "f1");
    clearSubscriptionCache();
    resolve(answer("active"));
    await first;
    expect(await hasActiveSubscription("u1", "f1")).toBe(false);
  });
});
