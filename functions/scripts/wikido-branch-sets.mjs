// The branches of scenes that add-wikido-branch.mjs and
// make-wikido-branch-assets.mjs can work on, chosen with --set.
export const branchSets = {
  impacts: { folder: "astronomy-impacts", load: () => import("./data/astronomy-impacts.mjs") },
  "solar-system": { folder: "astronomy-solar-system", load: () => import("./data/astronomy-solar-system.mjs") },
};

export async function branchSet(name) {
  const found = Object.hasOwn(branchSets, name) ? branchSets[name] : null;
  if (!found) throw new Error(`Unknown set "${name}" (use one of: ${Object.keys(branchSets).join(", ")})`);
  return { name, folder: found.folder, data: await found.load() };
}
