import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { ref, uploadString, getBytes, listAll, deleteObject } from "firebase/storage";

// Needs the storage emulator (FIREBASE_STORAGE_EMULATOR_HOST, set by emulators:exec).
const rules = readFileSync(new URL("../../storage.rules", import.meta.url), "utf8");
const ART = "wikido/water-cycle/scene.jpg";
const HINT = "public/phonics-hints/a.wav";
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({ projectId: "demo-rules-test", storage: { rules } });
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await uploadString(ref(ctx.storage(), ART), "art");
    await uploadString(ref(ctx.storage(), HINT), "hint");
  });
});
after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test("visitors and ordinary users cannot list, read by path or write", async () => {
  for (const ctx of [testEnv.unauthenticatedContext(), testEnv.authenticatedContext("someone")]) {
    const storage = ctx.storage();
    await assertFails(getBytes(ref(storage, ART)));
    for (const folder of ["", "wikido", "wikido/water-cycle", "public", "public/phonics-hints"]) {
      await assertFails(listAll(ref(storage, folder)));
    }
    await assertFails(uploadString(ref(storage, ART), "x"));
    await assertFails(uploadString(ref(storage, HINT), "x"));
    await assertFails(deleteObject(ref(storage, ART)));
  }
});

test("a public file can still be fetched by its exact path; superadmins can read", async () => {
  await assertSucceeds(getBytes(ref(testEnv.unauthenticatedContext().storage(), HINT)));
  const admin = testEnv.authenticatedContext("root", { platformRole: "superadmin" }).storage();
  await assertSucceeds(getBytes(ref(admin, ART)));
  await assertSucceeds(listAll(ref(admin, "wikido/water-cycle")));
});
