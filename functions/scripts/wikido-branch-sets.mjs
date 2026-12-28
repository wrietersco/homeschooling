// The branches of scenes that add-wikido-branch.mjs and
// make-wikido-branch-assets.mjs can work on, chosen with --set. `voice` is the
// engine its recordings are made with.
export const branchSets = {
  impacts: { folder: "astronomy-impacts", voice: "kokoro", load: () => import("./data/astronomy-impacts.mjs") },
  "solar-system": { folder: "astronomy-solar-system", voice: "gemini", load: () => import("./data/astronomy-solar-system.mjs") },
};

export async function branchSet(name) {
  const found = Object.hasOwn(branchSets, name) ? branchSets[name] : null;
  if (!found) throw new Error(`Unknown set "${name}" (use one of: ${Object.keys(branchSets).join(", ")})`);
  return { name, folder: found.folder, voice: found.voice, data: { ...(await found.load()), voice: found.voice } };
}
