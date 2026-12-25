// Fails the build when the search site in dist has a broken link, a missing
// picture, a duplicate title, bad structured data or leaked excluded content.
import { fileURLToPath } from "node:url";
import { checkSite } from "./seo/check.mjs";
import { EXCLUDED_TOPICS } from "./seo/config.mjs";
import { wikidoTopicPacks } from "../src/lib/wikido/index.js";

const excludedIds = Object.keys(EXCLUDED_TOPICS);
const excludedTexts = wikidoTopicPacks
  .filter((p) => excludedIds.includes(p.id))
  .flatMap((p) => [p.title, ...Object.values(p.scenes).map((s) => s.narration)]);

const { errors, pages } = checkSite(fileURLToPath(new URL("../dist", import.meta.url)), { excludedIds, excludedTexts });
for (const e of errors.slice(0, 60)) console.error(`check-seo: ${e}`);
if (errors.length) {
  console.error(`check-seo: FAIL – ${errors.length} problem(s) in ${pages} pages`);
  process.exit(1);
}
console.log(`check-seo: PASS (${pages} pages)`);
