import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { DEFAULT_PLANS, PLAN_IDS, resolvePlan, plansRef, subscriptionRef, usageRef, validatePlans, subscriptionState, allowancePeriod, grantsRef, normalizeGrants, applyGrants, publicLimits, nextRefill, USAGE_KINDS } from "../lib/subscriptions.js";
import { isMonthTerm, termOf, termSnapshot } from "../lib/billingTerm.js";
import { requirePlatformAdmin } from "./userAdmin.js";
import { resolveCaller } from "../lib/caller.js";
import { publicRequest } from "./planRequests.js";

const publicPlans = (config) => Object.fromEntries(PLAN_IDS.map(id => { const { id: ignored, ...plan } = resolvePlan(config, { planId: id }); return [id, plan]; }));

// What anyone may see of a package, signed in or not. Listed field by field:
// token budgets and whatever else is stored beside them never leave the server.
const pickKinds = (values) => Object.fromEntries(USAGE_KINDS.map(k => [k, values[k]]));
export const visitorPlans = (config) => Object.fromEntries(PLAN_IDS.map(id => {
  const p = resolvePlan(config, { planId: id });
  return [id, { name: p.name, price: p.price, currency: p.currency, ...termOf(p), allowanceRefresh: p.allowanceRefresh === "month" && isMonthTerm(p) ? "month" : "period", limits: pickKinds(p.limits), daily: pickKinds(p.daily), sessionMinutes: p.sessionMinutes }];
}));

// No sign-in, so keep it cheap: one read a minute per instance, few instances.
export const PUBLIC_PLANS_TTL_MS = 60000;
let cachedPlans = null; // { at, plans }
export const getPublicPlans = onCall({ maxInstances: 3 }, async () => {
  if (!cachedPlans || Date.now() - cachedPlans.at >= PUBLIC_PLANS_TTL_MS) {
    cachedPlans = { at: Date.now(), plans: visitorPlans((await plansRef(getFirestore()).get()).data()) };
  }
  return { plans: cachedPlans.plans };
});

const plain = (sub) => sub ? { ...sub, startsAt: sub.startsAt?.toMillis?.() ?? sub.startsAt?.getTime?.() ?? sub.startsAt, endsAt: sub.endsAt?.toMillis?.() ?? sub.endsAt?.getTime?.() ?? sub.endsAt, updatedAt: sub.updatedAt?.toMillis?.() ?? null, effectiveStatus: subscriptionState(sub) } : { planId: "trial", status: "pending", effectiveStatus: "pending" };

export const getSubscriptionAdmin = onCall(async (request) => {
  await requirePlatformAdmin(request);
  const db = getFirestore();
  const [config, families] = await Promise.all([plansRef(db).get(), db.collection("families").get()]);
  const month = new Date().toISOString().slice(0, 7);
  const rows = await Promise.all(families.docs.map(async (d) => {
    const [sub, grants] = await Promise.all([subscriptionRef(db, d.id).get(), grantsRef(db, d.id).get()]);
    const usage = await usageRef(db, d.id, allowancePeriod(sub.data())).get();
    return { familyId: d.id, name: d.data().name || d.id, subscription: plain(sub.exists ? sub.data() : null), usage: usage.data() || {}, grants: grants.data()?.grants || {} };
  }));
  const requests = await db.collection("platformPlanRequests").where("status", "==", "pending").get();
  const requestRows = await Promise.all(requests.docs.map(async (d) => {
    const r = d.data(), mail = (await db.collection("mail").doc(d.id).get()).data();
    return { ...publicRequest(r), familyId: r.familyId, familyName: r.familyName, requesterName: r.requesterName, requesterEmail: r.requesterEmail, emailStatus: mail?.delivery?.state || "QUEUED (sender setup required if this persists)" };
  }));
  requestRows.sort((a, b) => a.createdAt - b.createdAt);
  return { plans: publicPlans(config.data()), families: rows, month, requests: requestRows };
});

export const setPricingPlans = onCall(async (request) => {
  const uid = await requirePlatformAdmin(request);
  const plans = validatePlans(request.data?.plans);
  const db = getFirestore();
  const batch = db.batch();
  batch.set(plansRef(db), { plans, updatedAt: new Date(), updatedBy: uid });
  batch.set(db.collection("platformAudit").doc(), { action: "plans.updated", uid, plans, createdAt: new Date() });
  await batch.commit();
  return { ok: true };
});

// The agreed length travels with the subscription: the same plan from the same
// start keeps what was stored (nothing, for one made before lengths were
// stored); a new plan or a new start takes the plan's current length.
export function validateSubscription(data, plans = DEFAULT_PLANS, existing = null) {
  const { planId, status } = data;
  if (!PLAN_IDS.includes(planId) || !["pending", "active", "suspended", "cancelled"].includes(status)) throw new HttpsError("invalid-argument", "Choose a valid plan and status.");
  const startsAt = new Date(Number(data.startsAt)), endsAt = new Date(Number(data.endsAt));
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt || Number(data.startsAt) <= 0) throw new HttpsError("invalid-argument", "The subscription end must be after its start.");
  const p = plans[planId];
  const amount = data.agreedPrice == null ? p.price : Number(data.agreedPrice);
  if (!Number.isFinite(amount) || amount < 1 || amount > 1e9) throw new HttpsError("invalid-argument", "Agreed price must be positive.");
  const currency = String(data.currency || p.currency).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new HttpsError("invalid-argument", "Use a three-letter currency.");
  const startedMs = existing?.startsAt?.toMillis?.() ?? existing?.startsAt?.getTime?.() ?? existing?.startsAt;
  const same = existing?.planId === planId && startedMs === startsAt.getTime();
  const term = !same ? termSnapshot(p) : { ...termOf(existing), ...(existing.allowanceRefresh ? { allowanceRefresh: existing.allowanceRefresh } : {}) };
  return { planId, status, startsAt, endsAt, ...term, agreedPrice: amount, currency, paymentStatus: data.paymentStatus === "paid" ? "paid" : "unpaid", paymentReference: String(data.paymentReference || "").trim().slice(0, 200), notes: String(data.notes || "").trim().slice(0, 2000) };
}

export const setFamilySubscription = onCall(async (request) => {
  const uid = await requirePlatformAdmin(request);
  const db = getFirestore();
  const familyId = String(request.data?.familyId || "");
  if (!familyId || familyId.includes("/")) throw new HttpsError("invalid-argument", "Choose a family.");
  const [family, config, existing] = await Promise.all([db.collection("families").doc(familyId).get(), plansRef(db).get(), subscriptionRef(db, familyId).get()]);
  if (!family.exists) throw new HttpsError("not-found", "Family not found.");
  const sub = validateSubscription(request.data, publicPlans(config.data()), existing.data());
  const batch = db.batch();
  const update = { ...sub, updatedAt: new Date(), updatedBy: uid };
  batch.set(subscriptionRef(db, familyId), update);
  batch.set(db.collection("platformAudit").doc(), { action: "subscription.updated", uid, familyId, subscription: update, createdAt: new Date() });
  await batch.commit();
  return { ok: true, subscription: plain(update) };
});

export const getMySubscription = onCall(async (request) => {
  const { db, familyId } = await resolveCaller(request, { requireSubscription: false });
  const [config, sub] = await Promise.all([plansRef(db).get(), subscriptionRef(db, familyId).get()]);
  const usage = await usageRef(db, familyId, allowancePeriod(sub.data())).get();
  const current = plain(sub.exists ? sub.data() : null);
  // Internal payment references and notes remain admin-only.
  const { notes, paymentReference, updatedBy, ...publicSub } = current;
  const planRequest = (await db.collection("families").doc(familyId).collection("billing").doc("planRequest").get()).data();
  const grants = (await grantsRef(db, familyId).get()).data()?.grants || {};
  const effective = applyGrants(resolvePlan(config.data(), sub.data()), grants);
  return { plans: publicPlans(config.data()), subscription: publicSub, refillsAt: nextRefill(sub.data()), usage: usage.data() || {}, planRequest: publicRequest(planRequest), effective: { limits: publicLimits(effective.limits), daily: publicLimits(effective.daily) }, grants };
});

// ── Quota grants (superadmin) ─────────────────────────────────────────────────
// Extra allowance for one family on top of its plan. Price and plan stay as-is.
const familyIdFrom = (data) => {
  const id = String(data?.familyId || "");
  if (!id || id.includes("/")) throw new HttpsError("invalid-argument", "Choose a family.");
  return id;
};

export const getFamilyGrants = onCall(async (request) => {
  await requirePlatformAdmin(request);
  const db = getFirestore();
  const familyId = familyIdFrom(request.data);
  const [family, config, sub, grantSnap] = await Promise.all([db.collection("families").doc(familyId).get(), plansRef(db).get(), subscriptionRef(db, familyId).get(), grantsRef(db, familyId).get()]);
  if (!family.exists) throw new HttpsError("not-found", "Family not found.");
  const plan = resolvePlan(config.data(), sub.data());
  const usage = (await usageRef(db, familyId, allowancePeriod(sub.data())).get()).data() || {};
  const today = new Date().toISOString().slice(0, 10);
  const g = grantSnap.data() || {};
  const history = (g.history || []).map((h) => ({ ...h, at: h.at?.toMillis?.() ?? h.at }));
  // the agreed length; a day-based plan's for subscriptions stored before lengths were
  const stored = sub.data() || {};
  const term = Object.keys(termOf(stored)).length ? termOf(stored) : stored.startsAt && isMonthTerm(plan) ? {} : termOf(plan);
  return {
    familyId, name: family.data().name || familyId,
    subscription: plain(sub.exists ? sub.data() : null),
    plan: { id: plan.id, name: plan.name, ...term, allowanceRefresh: stored.startsAt ? stored.allowanceRefresh || "period" : plan.allowanceRefresh || "period", limits: plan.limits, daily: plan.daily },
    used: { package: Object.fromEntries(["activities", "text", "image", "tts", "liveMinutes"].map((k) => [k, usage[k] || 0])), today: usage.daily?.[today] || {} },
    grants: g.grants || {}, note: g.note || "", history,
  };
});

export const setFamilyGrants = onCall(async (request) => {
  const uid = await requirePlatformAdmin(request);
  const db = getFirestore();
  const familyId = familyIdFrom(request.data);
  const grants = normalizeGrants(request.data?.grants);
  const note = String(request.data?.note || "").trim().slice(0, 500);
  const family = await db.collection("families").doc(familyId).get();
  if (!family.exists) throw new HttpsError("not-found", "Family not found.");
  const ref = grantsRef(db, familyId);
  const now = new Date();
  await db.runTransaction(async (tx) => {
    const prev = (await tx.get(ref)).data() || {};
    const history = [{ at: now, by: uid, byEmail: request.auth.token.email || "", grants, note }, ...(prev.history || [])].slice(0, 20);
    tx.set(ref, { grants, note, updatedAt: now, updatedBy: uid, history });
    tx.set(db.collection("platformAudit").doc(), { action: "grants.updated", uid, familyId, grants, previous: prev.grants || {}, note, createdAt: now });
  });
  return { ok: true, grants };
});
