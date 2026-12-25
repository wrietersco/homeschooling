import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { setDoc, getDoc, doc, deleteDoc, updateDoc, Timestamp, collection, getDocs, orderBy, query, where, limit, collectionGroup } from "firebase/firestore";

// Run via:  firebase emulators:exec --only firestore "node --test tests/rules/*.test.js"
// (the exec wrapper sets FIRESTORE_EMULATOR_HOST).

const __dirname = dirname(fileURLToPath(import.meta.url));
const rules = readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8");

let testEnv;
const FAM_A = "famA";
const FAM_B = "famB";

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-rules-test",
    firestore: { rules },
  });
});
after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  // Seed membership + a couple of docs with rules disabled.
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "families", FAM_A), { name: "A", status: "active" });
    await setDoc(doc(db, "families", FAM_A, "members", "ownerA"), { role: "owner" });
    await setDoc(doc(db, "families", FAM_A, "members", "parentA"), { role: "parent" });
    await setDoc(doc(db, "families", FAM_A, "members", "viewerA"), { role: "viewer" });
    await setDoc(doc(db, "families", FAM_A, "profile", "family"), { familyName: "A" });
    await setDoc(doc(db, "families", FAM_A, "children", "c1"), { name: "Hadi" });
    await setDoc(doc(db, "families", FAM_A, "observations", "o1"), {
      authorUid: "parentA",
      text: "first",
    });
    await setDoc(doc(db, "families", FAM_B), { name: "B", status: "active" });
    await setDoc(doc(db, "families", FAM_B, "members", "ownerB"), { role: "owner" });
    await setDoc(doc(db, "families", FAM_B, "children", "cb"), { name: "Other" });
    for (const familyId of [FAM_A, FAM_B]) await setDoc(doc(db, "families", familyId, "billing", "subscription"), { planId: "basic", status: "active", startsAt: Timestamp.fromMillis(Date.now() - 60000), endsAt: Timestamp.fromMillis(Date.now() + 86400000) });
  });
});

function db(uid, claims) {
  return testEnv.authenticatedContext(uid, claims).firestore();
}

test("email outbox and plan review records cannot be forged by clients", async () => {
  await assertFails(setDoc(doc(db("parentA"), "mail/forged"), { to: ["attacker@example.com"], message: { text: "Spam" } }));
  await assertFails(setDoc(doc(db("rootAdmin", { platformRole: "superadmin" }), "mail/forged"), { to: ["attacker@example.com"] }));
  await assertFails(setDoc(doc(db("parentA"), "platformPlanRequests/forged"), { status: "approved", planId: "premium" }));
});

test("cross-tenant read is denied", async () => {
  const asB = db("ownerB");
  await assertFails(getDoc(doc(asB, "families", FAM_A, "children", "c1")));
});

test("cross-tenant write is denied", async () => {
  const asB = db("ownerB");
  await assertFails(setDoc(doc(asB, "families", FAM_A, "children", "c1"), { name: "hax" }));
});

test("unauthenticated access is denied", async () => {
  const anon = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anon, "families", FAM_A, "children", "c1")));
});

test("member can read own family content", async () => {
  const asViewer = db("viewerA");
  await assertSucceeds(getDoc(doc(asViewer, "families", FAM_A, "children", "c1")));
});

test("viewer cannot write content", async () => {
  const asViewer = db("viewerA");
  await assertFails(setDoc(doc(asViewer, "families", FAM_A, "children", "c2"), { name: "x" }));
});

test("parent can write content", async () => {
  const asParent = db("parentA");
  await assertSucceeds(setDoc(doc(asParent, "families", FAM_A, "children", "c2"), { name: "x" }));
});

test("only owner can write member docs (parent denied)", async () => {
  const asParent = db("parentA");
  await assertFails(setDoc(doc(asParent, "families", FAM_A, "members", "parentA"), { role: "owner" }));
  const asOwner = db("ownerA");
  await assertSucceeds(setDoc(doc(asOwner, "families", FAM_A, "members", "newGuy"), { role: "viewer" }));
});

test("clients cannot create or delete the family doc", async () => {
  const asOwner = db("ownerA");
  await assertFails(setDoc(doc(asOwner, "families", "famNew"), { name: "nope" }));
  await assertFails(deleteDoc(doc(asOwner, "families", FAM_A)));
});

test("observation author binding: parent cannot edit another's observation", async () => {
  const asOwner = db("ownerA"); // owner is also a writer but not the author
  await assertFails(setDoc(doc(asOwner, "families", FAM_A, "observations", "o1"), {
    authorUid: "parentA",
    text: "tampered",
  }));
  const asParent = db("parentA"); // the author
  await assertSucceeds(setDoc(doc(asParent, "families", FAM_A, "observations", "o1"), {
    authorUid: "parentA",
    text: "edited by author",
  }));
});

test("observation create must stamp the caller as author", async () => {
  const asParent = db("parentA");
  await assertFails(setDoc(doc(asParent, "families", FAM_A, "observations", "o2"), {
    authorUid: "someoneElse",
    text: "spoofed",
  }));
  await assertSucceeds(setDoc(doc(asParent, "families", FAM_A, "observations", "o3"), {
    authorUid: "parentA",
    text: "ok",
  }));
});

test("agent index is read-only for clients", async () => {
  const asOwner = db("ownerA");
  await assertFails(setDoc(doc(asOwner, "families", FAM_A, "_agent_index", "children"), { count: 1 }));
});

test("platform config is superadmin-only; skill registry readable by any signed-in user", async () => {
  const asUser = db("randomUser");
  await assertFails(getDoc(doc(asUser, "platform", "llm_config")));
  await assertSucceeds(getDoc(doc(asUser, "skillRegistry", "s1")));
  const asSuper = db("rootAdmin", { platformRole: "superadmin" });
  await assertSucceeds(setDoc(doc(asSuper, "platform", "llm_config"), { x: 1 }));
});

test("global skill registry: signed-in users cannot write directly (server-only)", async () => {
  const asOwner = db("ownerA");
  await assertFails(setDoc(doc(asOwner, "skillRegistry", "newSkill"), { name: "x" }));
  const asSuper = db("rootAdmin", { platformRole: "superadmin" });
  await assertSucceeds(setDoc(doc(asSuper, "skillRegistry", "newSkill"), { name: "x" }));
});

test("wikido topics: published readable by anyone, drafts superadmin-only, writes superadmin-only", async () => {
  const asSuper = db("rootAdmin", { platformRole: "superadmin" });
  const asUser = db("parentA");
  const signedOut = testEnv.unauthenticatedContext().firestore();
  // studio callables (Admin SDK / superadmin) create topic docs
  await assertSucceeds(setDoc(doc(asSuper, "wikidoTopics", "water-cycle"), { title: "The Water Cycle", status: "draft" }));
  // drafts: superadmin only
  await assertSucceeds(getDoc(doc(asSuper, "wikidoTopics", "water-cycle")));
  await assertFails(getDoc(doc(asUser, "wikidoTopics", "water-cycle")));
  await assertFails(getDoc(doc(signedOut, "wikidoTopics", "water-cycle")));
  // publishing opens it to everyone
  await assertSucceeds(updateDoc(doc(asSuper, "wikidoTopics", "water-cycle"), { status: "published" }));
  await assertSucceeds(getDoc(doc(asUser, "wikidoTopics", "water-cycle")));
  await assertSucceeds(getDoc(doc(signedOut, "wikidoTopics", "water-cycle")));
  // nobody but the superadmin writes
  await assertFails(setDoc(doc(asUser, "wikidoTopics", "own-topic"), { title: "x", status: "published" }));
  await assertFails(updateDoc(doc(asUser, "wikidoTopics", "water-cycle"), { status: "draft" }));
  await assertFails(setDoc(doc(signedOut, "wikidoTopics", "own-topic"), { title: "x", status: "published" }));
  await assertFails(updateDoc(doc(signedOut, "wikidoTopics", "water-cycle"), { title: "x" }));
  await assertFails(deleteDoc(doc(signedOut, "wikidoTopics", "water-cycle")));
});

test("wikido topics: a signed-out list must ask for published worlds only", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const seed = ctx.firestore();
    await setDoc(doc(seed, "wikidoTopics", "live"), { status: "published" });
    await setDoc(doc(seed, "wikidoTopics", "wip"), { status: "draft" });
    await setDoc(doc(seed, "wikidoTopics", "live", "editBackups", "b1"), { repairs: [] });
  });
  const signedOut = testEnv.unauthenticatedContext().firestore();
  const found = await assertSucceeds(getDocs(query(collection(signedOut, "wikidoTopics"), where("status", "==", "published"))));
  assert.deepEqual(found.docs.map((d) => d.id), ["live"]);
  await assertFails(getDocs(collection(signedOut, "wikidoTopics")));
  await assertFails(getDocs(query(collection(signedOut, "wikidoTopics"), where("status", "==", "draft"))));
  // edit backups stay private even under a published world
  await assertFails(getDoc(doc(signedOut, "wikidoTopics", "live", "editBackups", "b1")));
  await assertFails(getDocs(collection(signedOut, "wikidoTopics", "live", "editBackups")));
});

test("child skill binding: parent may write, viewer may not", async () => {
  const asParent = db("parentA");
  await assertSucceeds(
    setDoc(doc(asParent, "families", FAM_A, "children", "c1", "skills", "s1"), { name: "Reading" })
  );
  const asViewer = db("viewerA");
  await assertFails(
    setDoc(doc(asViewer, "families", FAM_A, "children", "c1", "skills", "s2"), { name: "Reading" })
  );
});

test("superadmin can read any family", async () => {
  const asSuper = db("rootAdmin", { platformRole: "superadmin" });
  await assertSucceeds(getDoc(doc(asSuper, "families", FAM_A, "children", "c1")));
});

test("user doc is private to its owner", async () => {
  const mine = db("me");
  await testEnv.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), "users", "me"), { familyId: "x", disabled: false }));
  await assertSucceeds(getDoc(doc(mine, "users", "me")));
  await assertFails(updateDoc(doc(mine, "users", "me"), { disabled: false, familyId: "famOther" }));
  await assertFails(getDoc(doc(mine, "users", "someoneElse")));
});

test("family cannot modify subscriptions, usage, suspension, or password session markers", async () => {
  const owner = db("ownerA");
  await assertFails(updateDoc(doc(owner, "families", FAM_A, "billing", "subscription"), { planId: "premium" }));
  await assertFails(setDoc(doc(owner, "families", FAM_A, "planUsage", "period"), { text: 0 }));
  await assertFails(updateDoc(doc(owner, "families", FAM_A), { status: "disabled" }));
  await testEnv.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), "users", "ownerA"), { disabled: true, sessionValidAfterSeconds: 9999999999 }));
  await assertFails(updateDoc(doc(owner, "users", "ownerA"), { disabled: false, sessionValidAfterSeconds: 0 }));
  await assertFails(getDoc(doc(owner, "families", FAM_A, "children", "c1")));
});

test("expired and pending subscriptions cannot read or write family content", async () => {
  for (const patch of [{ endsAt: Timestamp.fromMillis(Date.now() - 1000) }, { status: "pending", endsAt: Timestamp.fromMillis(Date.now() + 86400000) }]) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), "families", FAM_A, "billing", "subscription"), patch));
    await assertFails(getDoc(doc(db("parentA"), "families", FAM_A, "children", "c1")));
    await assertFails(setDoc(doc(db("parentA"), "families", FAM_A, "children", "new"), { name: "No" }));
  }
});

test("password revocation denies old tokens and permits a fresh sign-in", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), "users", "parentA"), { sessionValidAfterSeconds: 2000 }));
  await assertFails(getDoc(doc(db("parentA", { auth_time: 1999 }), "families", FAM_A, "children", "c1")));
  await assertSucceeds(getDoc(doc(db("parentA", { auth_time: 2001 }), "families", FAM_A, "children", "c1")));
});

test("player token: unexpired is publicly readable, expired is denied (audit #6)", async () => {
  const now = Date.now();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, "families", FAM_A, "playerTokens", "live"), { expiresAtMs: now + 60_000, familyId: FAM_A });
    await setDoc(doc(d, "families", FAM_A, "playerTokens", "dead"), { expiresAtMs: now - 60_000, familyId: FAM_A });
    await setDoc(doc(d, "families", FAM_A, "playerTokens", "legacy"), { familyId: FAM_A }); // no expiresAtMs
  });
  const anon = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anon, "families", FAM_A, "playerTokens", "live")));
  await assertFails(getDoc(doc(anon, "families", FAM_A, "playerTokens", "dead")));
  // Tokens written before the field existed stay readable (backward-compatible).
  await assertSucceeds(getDoc(doc(anon, "families", FAM_A, "playerTokens", "legacy")));
});

const attempt = (extra = {}) => ({
  childId: "c1", target: "cat", built: "ct", classification: "missing-vowel", rung: 1, solved: false,
  at: Timestamp.now(), ...extra,
});

test("phonics attempts: parents append and read; nobody edits", async () => {
  const path = ["families", FAM_A, "phonicsAttempts", "a1"];
  await assertSucceeds(setDoc(doc(db("parentA"), ...path), attempt()));
  await assertSucceeds(setDoc(doc(db("ownerA"), "families", FAM_A, "phonicsAttempts", "a2"), attempt({ target: null })));
  await assertSucceeds(getDoc(doc(db("viewerA"), ...path)));
  await assertFails(updateDoc(doc(db("parentA"), ...path), { solved: true }));
  await assertSucceeds(deleteDoc(doc(db("parentA"), ...path)));
});

test("phonics attempts: viewers, outsiders and anonymous clients cannot write", async () => {
  const path = ["families", FAM_A, "phonicsAttempts", "a3"];
  await assertFails(setDoc(doc(db("viewerA"), ...path), attempt()));
  await assertFails(setDoc(doc(db("ownerB"), ...path), attempt()));
  await assertFails(getDoc(doc(db("ownerB"), ...path)));
  await assertFails(setDoc(doc(testEnv.unauthenticatedContext().firestore(), ...path), attempt()));
});

test("phonics attempts: only the compact record shape is accepted", async () => {
  const bad = [
    attempt({ childName: "Hadi" }), attempt({ built: "x".repeat(25) }), attempt({ built: "" }),
    attempt({ rung: 9 }), attempt({ solved: "yes" }), attempt({ at: "today" }), { childId: "c1" },
  ];
  for (const [i, record] of bad.entries()) {
    await assertFails(setDoc(doc(db("parentA"), "families", FAM_A, "phonicsAttempts", `bad${i}`), record));
  }
});

test("a child's spell list: parents edit, viewers read, other families are denied", async () => {
  const path = ["families", FAM_A, "children", "c1", "phonics", "spellList"];
  await assertSucceeds(setDoc(doc(db("parentA"), ...path), { words: [{ word: "cat", picture: "" }] }));
  await assertSucceeds(getDoc(doc(db("viewerA"), ...path)));
  await assertFails(setDoc(doc(db("viewerA"), ...path), { words: [] }));
  await assertFails(getDoc(doc(db("ownerB"), ...path)));
});

test("the parent card's attempt query: own family members only", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "families", FAM_A, "phonicsAttempts", "q1"), attempt());
  });
  const ask = (database) => getDocs(query(
    collection(database, "families", FAM_A, "phonicsAttempts"),
    where("childId", "==", "c1"), where("at", ">=", Timestamp.fromMillis(0)), orderBy("at", "desc"),
  ));
  for (const uid of ["ownerA", "parentA", "viewerA"]) await assertSucceeds(ask(db(uid)));
  await assertFails(ask(db("ownerB")));
  await assertFails(ask(testEnv.unauthenticatedContext().firestore()));
});

test("the voice buddy switch: parents set it, viewers read it, others are denied", async () => {
  const path = ["families", FAM_A, "meta", "phonicsBuddy_c1"];
  await assertSucceeds(setDoc(doc(db("parentA"), ...path), { enabled: true, childId: "c1" }));
  await assertSucceeds(getDoc(doc(db("viewerA"), ...path)));
  await assertFails(setDoc(doc(db("viewerA"), ...path), { enabled: false }));
  await assertFails(setDoc(doc(db("ownerB"), ...path), { enabled: true }));
  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), ...path)));
});

test("Wikido scene documents are readable exactly when their world is published, and never client-writable", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const seed = ctx.firestore();
    for (const [id, status] of [["live", "published"], ["wip", "draft"]]) {
      await setDoc(doc(seed, "wikidoTopics", id), { status, sceneStore: "split" });
      await setDoc(doc(seed, "wikidoTopics", id, "scenes", "a"), { title: "A" });
    }
  });
  const child = db("kid");
  await assertSucceeds(getDocs(collection(child, "wikidoTopics", "live", "scenes")));
  await assertFails(getDocs(collection(child, "wikidoTopics", "wip", "scenes")));
  await assertFails(getDoc(doc(child, "wikidoTopics", "wip", "scenes", "a")));
  await assertFails(setDoc(doc(child, "wikidoTopics", "live", "scenes", "a"), { title: "x" }));
  const signedOut = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(signedOut, "wikidoTopics", "live", "scenes", "a")));
  await assertSucceeds(getDocs(collection(signedOut, "wikidoTopics", "live", "scenes")));
  await assertFails(getDocs(collection(signedOut, "wikidoTopics", "wip", "scenes")));
  await assertFails(getDoc(doc(signedOut, "wikidoTopics", "wip", "scenes", "a")));
  await assertFails(setDoc(doc(signedOut, "wikidoTopics", "live", "scenes", "a"), { title: "x" }));
  const admin = db("root", { platformRole: "superadmin" });
  await assertSucceeds(getDocs(collection(admin, "wikidoTopics", "wip", "scenes")));
  await assertFails(setDoc(doc(admin, "wikidoTopics", "live", "scenes", "a"), { title: "x" }));
});

test("Wikido internals: audio jobs and edit backups are closed to visitors and ordinary users, and no visitor write gets through", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const seed = ctx.firestore();
    await setDoc(doc(seed, "wikidoTopics", "live"), { status: "published" });
    await setDoc(doc(seed, "wikidoTopics", "live", "scenes", "a"), { title: "A" });
    await setDoc(doc(seed, "wikidoTopics", "live", "editBackups", "b1"), { repairs: [] });
    await setDoc(doc(seed, "wikidoTopics", "wip"), { status: "draft" });
    await setDoc(doc(seed, "wikidoAudioJobs", "live"), { status: "queued" });
  });
  for (const client of [testEnv.unauthenticatedContext().firestore(), db("ownerA")]) {
    await assertFails(getDoc(doc(client, "wikidoAudioJobs", "live")));
    await assertFails(getDocs(collection(client, "wikidoAudioJobs")));
    await assertFails(setDoc(doc(client, "wikidoAudioJobs", "live"), { status: "queued" }));
    await assertFails(getDoc(doc(client, "wikidoTopics", "live", "editBackups", "b1")));
    await assertFails(getDocs(collection(client, "wikidoTopics", "live", "editBackups")));
    await assertFails(setDoc(doc(client, "wikidoTopics", "live", "editBackups", "b2"), { repairs: [] }));
    await assertFails(getDocs(collection(client, "wikidoTopics")));
    await assertFails(getDocs(query(collection(client, "wikidoTopics"), where("status", "==", "draft"))));
    await assertFails(getDoc(doc(client, "wikidoTopics", "wip")));
    await assertFails(deleteDoc(doc(client, "wikidoTopics", "live")));
    await assertFails(setDoc(doc(client, "wikidoTopics", "live", "scenes", "new"), { title: "x" }));
    await assertFails(deleteDoc(doc(client, "wikidoTopics", "live", "scenes", "a")));
  }
});

test("invites: fetched by exact id when signed in, listed only by the owner or a superadmin", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "families", FAM_A, "invites", "inv1"), { status: "pending" });
  });
  const invites = (client) => collection(client, "families", FAM_A, "invites");
  const anon = testEnv.unauthenticatedContext().firestore();
  for (const uid of ["stranger", "parentA", "viewerA", "ownerB"]) {
    await assertFails(getDocs(invites(db(uid))));
    await assertFails(getDocs(query(invites(db(uid)), where("status", "==", "pending"))));
  }
  await assertFails(getDocs(invites(anon)));
  await assertFails(getDoc(doc(anon, "families", FAM_A, "invites", "inv1")));
  await assertSucceeds(getDoc(doc(db("invitee"), "families", FAM_A, "invites", "inv1")));
  await assertSucceeds(getDocs(invites(db("ownerA"))));
  await assertSucceeds(getDocs(invites(db("rootAdmin", { platformRole: "superadmin" }))));
});

test("server-maintained meta documents are read-only for families, the rest stay writable", async () => {
  const counters = ["usage", "contentUsage"];
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    for (const id of counters) await setDoc(doc(ctx.firestore(), "families", FAM_A, "meta", id), { n: 20 });
  });
  for (const uid of ["parentA", "ownerA"]) {
    const client = db(uid);
    for (const id of counters) {
      const ref = doc(client, "families", FAM_A, "meta", id);
      await assertSucceeds(getDoc(ref));
      await assertFails(updateDoc(ref, { n: 0 }));
      await assertFails(setDoc(ref, { n: 0 }));
      await assertFails(setDoc(ref, { n: 0 }, { merge: true }));
      await assertFails(deleteDoc(ref));
      await assertFails(setDoc(doc(client, "families", FAM_A, "meta", id, "sub", "x"), { n: 0 }));
      await assertFails(setDoc(doc(client, "families", FAM_A, "meta", id, "sub", "x", "deeper", "y"), { n: 0 }));
      await assertFails(deleteDoc(doc(client, "families", FAM_B, "meta", id)));
    }
    // creating a counter that does not exist yet
    await assertFails(setDoc(doc(client, "families", FAM_B, "meta", "usage"), { n: 0 }));
    await assertSucceeds(setDoc(doc(client, "families", FAM_A, "meta", "phonicsBuddy_c1"), { enabled: true, childId: "c1" }));
    await assertSucceeds(setDoc(doc(client, "families", FAM_A, "meta", "other", "sub", "x"), { a: 1 }));
    await assertSucceeds(deleteDoc(doc(client, "families", FAM_A, "meta", "phonicsBuddy_c1")));
    await assertSucceeds(getDocs(collection(client, "families", FAM_A, "meta")));
  }
  await assertFails(setDoc(doc(db("viewerA"), "families", FAM_A, "meta", "phonicsBuddy_c1"), { enabled: true }));
  const admin = db("rootAdmin", { platformRole: "superadmin" });
  for (const id of counters) await assertSucceeds(setDoc(doc(admin, "families", FAM_A, "meta", id), { n: 0 }));
  await assertSucceeds(deleteDoc(doc(admin, "families", FAM_A, "meta", "usage")));
});

test("player links: fetched by exact id while usable, never listed by visitors, strangers or other families", async () => {
  const now = Date.now();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "families", FAM_A, "playerTokens", "live"), { expiresAtMs: now + 3_600_000, familyId: FAM_A });
  });
  const tokens = (client) => collection(client, "families", FAM_A, "playerTokens");
  const anon = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anon, "families", FAM_A, "playerTokens", "live")));
  for (const client of [anon, db("stranger"), db("ownerB"), db("parentA"), db("ownerA")]) {
    await assertFails(getDocs(tokens(client)));
    await assertFails(getDocs(query(tokens(client), limit(1))));
    await assertFails(getDocs(query(tokens(client), where("expiresAtMs", ">", now + 60_000))));
    await assertFails(getDocs(query(tokens(client), where("familyId", "==", FAM_A), limit(1))));
    await assertFails(getDocs(collectionGroup(client, "playerTokens")));
    await assertFails(getDocs(query(collectionGroup(client, "playerTokens"), where("familyId", "==", FAM_A), limit(1))));
  }
  // a parent can still make and remove a link; outsiders and viewers cannot
  const link = (client) => doc(client, "families", FAM_A, "playerTokens", "new");
  for (const client of [anon, db("stranger"), db("ownerB"), db("viewerA")]) {
    await assertFails(setDoc(link(client), { expiresAtMs: now + 3_600_000, familyId: FAM_A }));
    await assertFails(deleteDoc(doc(client, "families", FAM_A, "playerTokens", "live")));
  }
  await assertSucceeds(setDoc(link(db("parentA")), { expiresAtMs: now + 3_600_000, familyId: FAM_A }));
  await assertSucceeds(deleteDoc(link(db("parentA"))));

  // an inactive family's link stops working: lapsed subscription, then suspension
  const get = () => getDoc(doc(anon, "families", FAM_A, "playerTokens", "live"));
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), "families", FAM_A, "billing", "subscription"), { endsAt: Timestamp.fromMillis(now - 1000) });
  });
  await assertFails(get());
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), "families", FAM_A, "billing", "subscription"), { endsAt: Timestamp.fromMillis(now + 3_600_000) });
    await updateDoc(doc(ctx.firestore(), "families", FAM_A), { status: "disabled" });
  });
  await assertFails(get());
});
