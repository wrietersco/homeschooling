import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PLANS, validatePlans, resolvePlan, allowancePeriod, nextRefill, consumePlanUsage, refundPlanUsage } from "../lib/subscriptions.js";
import { addMonths, periodEnd, monthsElapsed, priceSentence, perMonth, termSnapshot } from "../lib/billingTerm.js";
import { validateSubscription, visitorPlans } from "../platform/subscriptions.js";
import { publicRequest, notificationFor } from "../platform/planRequests.js";

const at = (iso) => new Date(iso).getTime();
const iso = (ms) => new Date(ms).toISOString();

test("month ends are calendar months in UTC, clamped to the last day", () => {
  assert.equal(iso(addMonths(at("2026-08-31T15:30:00Z"), 6)), "2027-02-28T15:30:00.000Z");
  assert.equal(iso(addMonths(at("2027-08-31T00:00:00Z"), 6)), "2028-02-29T00:00:00.000Z");
  assert.equal(iso(addMonths(at("2026-10-31T23:59:59Z"), 1)), "2026-11-30T23:59:59.000Z");
  assert.equal(iso(addMonths(at("2026-12-15T00:00:00Z"), 24)), "2028-12-15T00:00:00.000Z");
  assert.equal(periodEnd(at("2026-01-31T00:00:00Z"), { durationMonths: 1 }), at("2026-02-28T00:00:00Z"));
  assert.equal(periodEnd(at("2026-01-31T00:00:00Z"), { durationDays: 40 }), at("2026-03-12T00:00:00Z"));
});

test("anniversaries are counted from the start, so a short month shifts nothing", () => {
  const start = at("2027-01-31T12:00:00Z");
  assert.equal(monthsElapsed(start, start), 0);
  assert.equal(monthsElapsed(start, at("2027-02-28T11:59:59Z")), 0);
  assert.equal(monthsElapsed(start, at("2027-02-28T12:00:00Z")), 1);
  assert.equal(monthsElapsed(start, at("2027-03-30T12:00:00Z")), 1);
  assert.equal(monthsElapsed(start, at("2027-03-31T12:00:00Z")), 2);
  assert.equal(monthsElapsed(start, at("2028-01-31T12:00:00Z")), 12);
});

test("price wording", () => {
  assert.equal(priceSentence(7300, "PKR", { durationMonths: 6 }), "PKR 7,300 every 6 months");
  assert.equal(priceSentence(7300, "PKR", { durationMonths: 1 }), "PKR 7,300 every month");
  assert.equal(priceSentence(1500, "PKR", { durationDays: 1 }), "PKR 1,500 for 1 day");
  assert.equal(priceSentence(7300, "PKR", { durationDays: 40 }), "PKR 7,300 every 40 days");
  assert.equal(priceSentence(1500, "PKR", {}), "PKR 1,500");
  assert.equal(perMonth(7300, "PKR", { durationMonths: 6 }), "about PKR 1,217 a month");
  assert.equal(perMonth(7300, "PKR", { durationMonths: 1 }), "");
  assert.equal(perMonth(7300, "PKR", { durationDays: 40 }), "");
});

const withBasic = (patch) => {
  const plans = structuredClone(DEFAULT_PLANS);
  plans.basic = { ...plans.basic, ...patch };
  for (const key of Object.keys(patch)) if (patch[key] === undefined) delete plans.basic[key];
  return plans;
};
const monthly = (patch = {}) => withBasic({ durationDays: undefined, durationMonths: 6, ...patch });

test("a plan's length is days or months, never both or neither", () => {
  const six = validatePlans(monthly()).basic;
  assert.equal(six.durationMonths, 6);
  assert.equal(six.allowanceRefresh, "period");
  assert.equal("durationDays" in six, false);
  assert.equal(validatePlans(monthly({ allowanceRefresh: "month" })).basic.allowanceRefresh, "month");
  assert.equal("durationMonths" in validatePlans(DEFAULT_PLANS).basic, false);
  assert.throws(() => validatePlans(withBasic({ durationMonths: 6 })), /either days or months/);
  assert.throws(() => validatePlans(withBasic({ durationDays: undefined })), /either days or months/);
  for (const durationMonths of [0, 25, 1.5, "x"]) assert.throws(() => validatePlans(monthly({ durationMonths })), /Plan months is invalid/);
  for (const durationDays of [0, 367]) assert.throws(() => validatePlans(withBasic({ durationDays })), /Plan duration is invalid/);
  assert.throws(() => validatePlans(monthly({ allowanceRefresh: "week" })), /how allowances refill/);
});

test("merging with the defaults never leaves both lengths", () => {
  const month = resolvePlan({ plans: { basic: { durationMonths: 6 } } }, { planId: "basic" });
  assert.equal(month.durationMonths, 6);
  assert.equal("durationDays" in month, false);
  const old = resolvePlan({ plans: { basic: { durationDays: 40 } } }, { planId: "basic" });
  assert.equal(old.durationDays, 40);
  assert.equal("durationMonths" in old, false);
  assert.equal(validatePlans({ ...DEFAULT_PLANS, basic: old }).basic.durationDays, 40);
});

const start = at("2027-01-31T10:00:00Z");
const assign = { planId: "basic", status: "active", startsAt: start, endsAt: at("2027-07-31T10:00:00Z") };
const publicPlan = (config) => validatePlans(config);

test("assignment takes the plan's length, and later plan edits do not change it", () => {
  const sub = validateSubscription(assign, publicPlan(monthly({ allowanceRefresh: "month" })));
  assert.deepEqual([sub.durationMonths, sub.allowanceRefresh, "durationDays" in sub], [6, "month", false]);
  const later = publicPlan(monthly({ durationMonths: 12, allowanceRefresh: "period" }));
  for (const change of [{ status: "suspended" }, { endsAt: assign.endsAt + 86400000 }]) {
    const edited = validateSubscription({ ...assign, ...change }, later, sub);
    assert.deepEqual([edited.durationMonths, edited.allowanceRefresh], [6, "month"]);
  }
  // renewing, or changing plan, takes the current plan's
  const renewed = validateSubscription({ ...assign, startsAt: start + 1000 }, later, sub);
  assert.deepEqual([renewed.durationMonths, renewed.allowanceRefresh], [12, "period"]);
  const changed = validateSubscription({ ...assign, planId: "trial" }, later, sub);
  assert.deepEqual([changed.durationDays, "durationMonths" in changed], [1, false]);
  // a stored Timestamp start still counts as the same one
  assert.equal(validateSubscription(assign, later, { ...sub, startsAt: { toMillis: () => start } }).durationMonths, 6);
});

test("editing a subscription stored before lengths were recorded adds none", () => {
  const old = { planId: "basic", startsAt: new Date(start) };
  const edited = validateSubscription(assign, publicPlan(monthly({ allowanceRefresh: "month" })), old);
  for (const key of ["durationDays", "durationMonths", "allowanceRefresh"]) assert.equal(key in edited, false);
});

test("a request carries its length, including old day requests", () => {
  const snapshot = termSnapshot(validatePlans(monthly({ allowanceRefresh: "month" })).basic);
  assert.deepEqual(snapshot, { durationMonths: 6, allowanceRefresh: "month" });
  const r = publicRequest({ id: "r", price: 7300, currency: "PKR", ...snapshot });
  assert.equal(r.durationMonths, 6);
  assert.equal("durationDays" in r, false);
  const old = publicRequest({ id: "r", durationDays: 1 });
  assert.deepEqual([old.durationDays, old.allowanceRefresh, "durationMonths" in old], [1, "period", false]);
  assert.match(notificationFor({ ...r, familyName: "F" }).message.text, /Duration: 6 months/);
});

// in-memory Firestore, as far as the ledger needs it
function database(sub) {
  const config = validatePlans(monthly({ allowanceRefresh: "month", limits: { ...DEFAULT_PLANS.basic.limits, tts: 2 } }));
  const store = new Map([["platform/plans", { plans: config }], ["families/f", { status: "active" }], ["families/f/billing/subscription", sub]]);
  const snap = (r) => ({ exists: store.has(r.path), data: () => store.get(r.path) });
  const node = (path) => ({ path, collection: (p) => node(`${path}/${p}`), doc: (p) => node(`${path}/${p}`), get: async () => snap({ path }) });
  return { store, collection: (p) => node(p), runTransaction: (fn) => fn({ get: async (r) => snap(r), set: (r, v) => store.set(r.path, v) }) };
}
const refilling = { planId: "basic", status: "active", startsAt: new Date(start), endsAt: new Date(assign.endsAt), durationMonths: 6, allowanceRefresh: "month" };
const ledger = (db, key) => db.store.get(`families/f/planUsage/${key}`);

test("month 0 keeps the old ledger key; later months get their own", () => {
  assert.equal(allowancePeriod(refilling, at("2027-02-01T00:00:00Z")), String(start));
  assert.equal(allowancePeriod(refilling, at("2027-02-28T10:00:00Z")), `${start}_m1`);
  assert.equal(allowancePeriod(refilling, at("2027-04-01T00:00:00Z")), `${start}_m2`);
  assert.equal(allowancePeriod(refilling, at("2028-04-01T00:00:00Z")), `${start}_m5`); // expired: the last paid month
  for (const sub of [{ ...refilling, allowanceRefresh: "period" }, { ...refilling, allowanceRefresh: undefined }, { startsAt: new Date(start), durationDays: 40, allowanceRefresh: "month" }]) {
    assert.equal(allowancePeriod(sub, at("2027-05-01T00:00:00Z")), String(start));
  }
  assert.equal(nextRefill(refilling, at("2027-03-01T00:00:00Z")), at("2027-03-31T10:00:00Z"));
  assert.equal(nextRefill(refilling, at("2027-07-01T00:00:00Z")), null); // the period ends first
  assert.equal(nextRefill({ ...refilling, allowanceRefresh: "period" }, start), null);
});

test("limits refill at the anniversary, and a refund credits the month that was reserved", async () => {
  const db = database(refilling);
  const before = new Date("2027-02-28T09:00:00Z"), after = new Date("2027-02-28T11:00:00Z");
  await consumePlanUsage(db, "f", "tts", { now: before });
  await consumePlanUsage(db, "f", "tts", { now: before });
  await assert.rejects(consumePlanUsage(db, "f", "tts", { now: before }), /refills on 2027-02-28/);
  await consumePlanUsage(db, "f", "tts", { now: after });
  assert.equal(ledger(db, start).tts, 2);
  assert.equal(ledger(db, `${start}_m1`).tts, 1);
  await refundPlanUsage(db, "f", "tts", { now: before });
  assert.equal(ledger(db, start).tts, 1);
  assert.equal(ledger(db, `${start}_m1`).tts, 1);
  await refundPlanUsage(db, "f", "tts", { now: after });
  assert.equal(ledger(db, `${start}_m1`).tts, 0);
});

test("without allowanceRefresh one allowance covers the whole period, and grants add to each month", async () => {
  const whole = database({ ...refilling, allowanceRefresh: undefined });
  for (let i = 0; i < 2; i++) await consumePlanUsage(whole, "f", "tts", { now: new Date("2027-02-01T00:00:00Z") });
  await assert.rejects(consumePlanUsage(whole, "f", "tts", { now: new Date("2027-05-01T00:00:00Z") }), /renew or change/);
  const db = database(refilling);
  db.store.set("families/f/billing/grants", { grants: { tts: { package: 1 } } });
  for (const now of [new Date("2027-02-01T00:00:00Z"), new Date("2027-03-01T00:00:00Z")]) {
    for (let i = 0; i < 3; i++) await consumePlanUsage(db, "f", "tts", { now });
    await assert.rejects(consumePlanUsage(db, "f", "tts", { now }), { code: "resource-exhausted" });
  }
});

test("visitors see prices and allowances, never token budgets, authors or anything stored beside them", () => {
  const plans = monthly({ allowanceRefresh: "month", updatedBy: "uid-1", secret: "x" });
  plans.basic.limits = { ...plans.basic.limits, secretKind: 9 };
  const seen = visitorPlans({ plans, updatedBy: "uid-1", families: ["f"] });
  assert.deepEqual(Object.keys(seen), ["trial", "basic", "premium"]);
  assert.deepEqual(Object.keys(seen.basic).sort(), ["allowanceRefresh", "currency", "daily", "durationMonths", "limits", "name", "price", "sessionMinutes"]);
  assert.deepEqual(Object.keys(seen.basic.limits), ["activities", "text", "image", "tts", "liveMinutes"]);
  assert.equal(seen.trial.durationDays, 1);
  assert.equal(seen.trial.allowanceRefresh, "period");
  for (const word of ["maxOutputTokens", "thinkingBudget", "updatedBy", "uid-1", "secret", "families"]) assert.equal(JSON.stringify(seen).includes(word), false, word);
});
