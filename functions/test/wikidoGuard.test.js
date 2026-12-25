// Every Wikido function the project deploys must turn away anyone who is not a
// superadmin, before it reads data or calls a paid model.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.env.GCLOUD_PROJECT ||= "demo-wikido-guard";
const index = await import("../index.js");

const source = readFileSync(new URL("../index.js", import.meta.url), "utf8");
const names = new Set(Object.keys(index).filter((n) => /wikido/i.test(n)));
// …and anything exported from a wikido module, whatever it is called
for (const [, list] of source.matchAll(/export\s*\{([^}]*)\}\s*from\s*["'][^"']*wikido[^"']*["']/gi)) {
  for (const item of list.split(",")) {
    const name = item.trim().split(/\s+as\s+/).pop();
    if (name) names.add(name);
  }
}

const SCHEDULED = ["wikidoKokoroWorker"]; // no caller: Cloud Scheduler only
const OUTSIDERS = {
  "a visitor": undefined,
  "a signed-in parent": { uid: "u1", token: { familyId: "f1", role: "owner" } },
  "a look-alike claim": { uid: "u2", token: { role: "superadmin", platformRole: "admin" } },
};

test("the Wikido exports were found", () => {
  assert.ok(names.size >= 25, `only ${names.size}`);
});

for (const name of [...names].sort()) {
  test(`${name} is closed to non-superadmins`, async () => {
    const fn = index[name];
    if (SCHEDULED.includes(name)) {
      assert.ok(fn.__endpoint?.scheduleTrigger, "expected a scheduled function");
      return;
    }
    assert.ok(fn.__endpoint?.callableTrigger, "a new kind of Wikido endpoint needs its own guard check here");
    for (const [who, auth] of Object.entries(OUTSIDERS)) {
      const data = { topicId: "our-earth", sceneId: "earth", title: "x", status: "published" };
      await assert.rejects(async () => fn.run({ auth, data, rawRequest: {} }), { code: "permission-denied" }, who);
    }
  });
}
