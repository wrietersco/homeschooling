// The public example family: anyone may read what the demo screens show, and
// only a superadmin may write. Run via `npm run test:rules`.
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, query, orderBy, Timestamp } from "firebase/firestore";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEMO = "demo-family";
const OTHER = "famOther";

// every group the demo screens read, as [document, its collection]
const OPEN = [
  "profile/family", "guardians/demo-mother", "children/demo-child", "children/demo-child/skills/s1",
  "skills/s1", "curriculum/demo-curriculum", "curriculum/demo-curriculum/subjects/demo-quran",
  "activities/a1", "subjectPlans/p1", "calendarDays/2026-01-05/blocks/b1", "scheduleTemplates/t1",
  "scores/sc1", "observations/o1",
];
const CLOSED = [
  "members/memberUid", "meta/knowledge_brief", "meta/usage", "meta/skillMap/history/h1", "invites/i1",
  "intercom/m1", "billing/subscription", "planUsage/2026-01", "costEvents/e1", "costRollups/r1",
  "agentRuns/r1", "_agent_index/x1", "playerTokens/tok1", "exploreSessions/e1", "exposures/x1",
  "contentStats/c1", "phonicsAttempts/p1",
];

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-rules-demo-family",
    firestore: { rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const active = { planId: "basic", status: "active", startsAt: Timestamp.fromMillis(Date.now() - 60000), endsAt: Timestamp.fromMillis(Date.now() + 86400000) };
    for (const family of [DEMO, OTHER]) {
      await setDoc(doc(db, "families", family), { name: family, status: "active" });
      for (const path of [...OPEN, ...CLOSED, "meta/skillMap"]) {
        await setDoc(doc(db, `families/${family}/${path}`), { seeded: true, authorUid: "memberUid", scheduledTime: "09:00", createdAt: 1, expiresAtMs: Date.now() + 86400000 });
      }
      // the strongest member there could be, with a live subscription
      await setDoc(doc(db, `families/${family}/members/memberUid`), { role: "owner" });
      await setDoc(doc(db, `families/${family}/billing/subscription`), active);
    }
  });
});
after(async () => { if (env) await env.cleanup(); });

const anon = () => env.unauthenticatedContext().firestore();
const at = (db, path, family = DEMO) => doc(db, `families/${family}/${path}`);
const list = (db, path, family = DEMO) => getDocs(collection(db, `families/${family}/${path}`));
const parentOf = (path) => path.slice(0, path.lastIndexOf("/"));
const visitors = {
  "a signed-out visitor": anon,
  "an ordinary signed-in user": () => env.authenticatedContext("someoneElse").firestore(),
  "an owner-member of demo-family": () => env.authenticatedContext("memberUid").firestore(),
};

test("demo: signed out reads the family document and each group the screens show", async () => {
  const db = anon();
  await assertSucceeds(getDoc(doc(db, "families", DEMO)));
  await assertSucceeds(getDoc(at(db, "meta/skillMap")));
  for (const path of OPEN) {
    await assertSucceeds(getDoc(at(db, path)));
    await assertSucceeds(list(db, parentOf(path)));
  }
  await assertSucceeds(getDocs(query(collection(db, `families/${DEMO}/calendarDays/2026-01-05/blocks`), orderBy("scheduledTime"), orderBy("createdAt"))));
});

test("demo: signed out is denied every other group", async () => {
  const db = anon();
  for (const path of CLOSED) {
    await assertFails(getDoc(at(db, path)));
    await assertFails(list(db, parentOf(path)));
  }
  await assertFails(list(db, "meta"));
});

test("demo: a signed-in stranger gets no more than a visitor", async () => {
  const db = visitors["an ordinary signed-in user"]();
  for (const path of CLOSED) await assertFails(getDoc(at(db, path)));
});

for (const [who, connect] of Object.entries(visitors)) {
  test(`demo: ${who} cannot write anything`, async () => {
    const db = connect();
    await assertFails(setDoc(doc(db, "families", DEMO), { name: "x" }));
    await assertFails(updateDoc(doc(db, "families", DEMO), { name: "x" }));
    await assertFails(deleteDoc(doc(db, "families", DEMO)));
    for (const path of [...OPEN, ...CLOSED, "meta/skillMap"]) {
      await assertFails(updateDoc(at(db, path), { seeded: false }));
      await assertFails(deleteDoc(at(db, path)));
      await assertFails(setDoc(at(db, `${parentOf(path)}/new`), { authorUid: "memberUid", childId: "demo-child" }));
    }
    await assertFails(addDoc(collection(db, `families/${DEMO}/invites`), { email: "x@example.com", role: "owner" }));
    await assertFails(setDoc(at(db, "members/someoneElse"), { role: "owner" }));
    await assertFails(setDoc(at(db, "phonicsAttempts/new"), { childId: "demo-child", target: null, built: "ab", classification: "x", rung: 1, solved: true, at: Timestamp.now() }));
  });
}

test("demo: a superadmin can write it", async () => {
  const db = env.authenticatedContext("root", { platformRole: "superadmin" }).firestore();
  await assertSucceeds(setDoc(at(db, "activities/a2"), { title: "x" }));
});

test("demo: other families stay closed to signed-out visitors", async () => {
  const db = anon();
  await assertFails(getDoc(doc(db, "families", OTHER)));
  await assertFails(getDoc(at(db, "meta/skillMap", OTHER)));
  for (const path of [...OPEN, ...CLOSED]) {
    if (path.startsWith("playerTokens/")) continue; // a capability link: readable by exact id by design
    await assertFails(getDoc(at(db, path, OTHER)));
    await assertFails(list(db, parentOf(path), OTHER));
  }
});
