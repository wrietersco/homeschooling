import { test } from "node:test";
import assert from "node:assert/strict";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getPublicPlans, PUBLIC_PLANS_TTL_MS } from "../platform/subscriptions.js";
import { DEFAULT_PLANS } from "../lib/subscriptions.js";

test("getPublicPlans answers with no sign-in, from one read a minute", async (t) => {
  if (!getApps().length) initializeApp({ projectId: "demo-public-plans" });
  const db = getFirestore();
  let reads = 0;
  t.mock.method(db, "collection", () => ({ doc: () => ({ get: async () => { reads++; return { data: () => ({ plans: DEFAULT_PLANS, updatedBy: "uid-1" }) }; } }) }));
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const first = await getPublicPlans.run({ data: {} });
  const second = await getPublicPlans.run({ data: {} });
  assert.equal(reads, 1);
  assert.deepEqual(second, first);
  assert.equal(first.plans.basic.price, DEFAULT_PLANS.basic.price);
  assert.equal(JSON.stringify(first).includes("uid-1"), false);
  t.mock.timers.tick(PUBLIC_PLANS_TTL_MS);
  await getPublicPlans.run({ data: {} });
  assert.equal(reads, 2);
  assert.equal(getPublicPlans.__endpoint.maxInstances, 3);
});
