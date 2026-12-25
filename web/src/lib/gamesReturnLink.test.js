// The Math Games hub (a plain static page) takes ?from= as its "Back" link: it
// may only ever lead to a page of this same site.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://app.test";
const pages = ["public/games/math/index.html", "../math-games/index.html"];

function backLink(page, from) {
  const script = readFileSync(resolve(process.cwd(), page), "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];
  const pill = { hidden: true, href: "" };
  const location = { origin: ORIGIN, search: `?from=${encodeURIComponent(from)}` };
  const document = { getElementById: () => pill, querySelector: () => null };
  new Function("location", "document", script)(location, document);
  return pill.hidden ? null : pill.href;
}

describe.each(pages)("%s ?from=", (page) => {
  it.each([
    "javascript:alert(1)", "JavaScript:alert(1)", " javascript:alert(1)", "data:text/html,x",
    "//evil.example", "https://evil.example", "/\\evil.example", "\\\\evil.example", "/\t/evil.example",
    `${ORIGIN}//evil.example`, "/.//evil.example", "https://app.test.evil.example/x",
  ])("ignores %j", (from) => {
    expect(backLink(page, from)).toBeNull();
  });

  it("keeps an in-app address", () => {
    expect(backLink(page, "/games")).toBe("/games");
    expect(backLink(page, "/")).toBe("/");
    expect(backLink(page, "/children?x=1#top")).toBe("/children?x=1#top");
    expect(backLink(page, `${ORIGIN}/games`)).toBe("/games");
  });
});
