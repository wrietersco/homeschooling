import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Static checks on firebase.json against the app; no emulator needed.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const { hosting } = JSON.parse(read("firebase.json"));
const paths = [...read("web/src/router/index.js").matchAll(/\bpath: "([^"]+)"/g)].map((m) => m[1]);
const concrete = (path) => path.replace(/\/:\w+\?/g, "").replace(/:\w+/g, "x1.y2");
const appPaths = paths.filter((p) => p !== "/" && !p.includes("pathMatch"));
// the same matcher family Hosting uses for `source` globs, reduced to what this file uses
const toRegex = (glob) => new RegExp(`^${glob
  .replace(/\./g, "\\.")
  .replace(/@\(([^)]*)\)/g, "(?:$1)")
  .replace(/\/\*\*\/\*/g, "/(?:.*/)?[^/]*")
  .replace(/\/\*\*$/g, "/.*")
  .replace(/^\*\*\/\*/, ".*")
  .replace(/^\*\*$/, ".*")}$`);
const rewritten = (url) => hosting.rewrites.some((r) => toRegex(r.source).test(url));
const headersFor = (url) => Object.fromEntries(hosting.headers
  .filter((r) => toRegex(r.source).test(url))
  .flatMap((r) => r.headers.map((h) => [h.key, h.value])));

test("every app route is rewritten to the app (there is no catch-all)", () => {
  assert.ok(appPaths.length > 15);
  for (const path of appPaths) {
    assert.ok(rewritten(concrete(path)), `add ${path} to hosting.rewrites in firebase.json`);
    assert.ok(rewritten(path.replace(/:\w+\??/g, "abc")), `${path} with every parameter`);
  }
});

test("unknown files and /learn pages are not rewritten", () => {
  for (const url of ["/learn", "/learn/a/b", "/learn/nope", "/robots.txt", "/sitemap.xml", "/llms.txt", "/nope", "/dashboardx", "/games/math/nope.html"]) {
    assert.ok(!rewritten(url), url);
  }
});

test("private app routes are noindex, public ones are not", () => {
  for (const path of appPaths) {
    const url = concrete(path);
    assert.equal(headersFor(url)["X-Robots-Tag"], url.startsWith("/wikido") || url === "/privacy" || url === "/pricing" ? undefined : "noindex", url);
  }
  for (const url of ["/", "/pricing", "/wikido", "/wikido/a/b", "/privacy", "/learn", "/learn/a", "/games/math/index.html"]) {
    assert.equal(headersFor(url)["X-Robots-Tag"], undefined, url);
  }
});

test("the landing page is a static, indexable file under the same policy as /learn", () => {
  const url = "/free-encyclopedia-for-kids";
  assert.ok(!rewritten(url), "it must be served from its own file");
  assert.equal(headersFor(url)["X-Robots-Tag"], undefined);
  assert.equal(headersFor(url)["Content-Security-Policy"], headersFor("/learn")["Content-Security-Policy"]);
  assert.match(headersFor(url)["Content-Security-Policy"], /default-src 'none'/);
});

test("the report-only policy covers the inline script on the Math Games hub", () => {
  const csp = hosting.headers[0].headers.find((h) => h.key === "Content-Security-Policy-Report-Only").value;
  for (const [, body] of read("web/public/games/math/index.html").matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    assert.ok(csp.includes(`'sha256-${createHash("sha256").update(body).digest("base64")}'`));
  }
});

// Google's script runs only in ga-frame.html, loaded from the web.app address
test("the statistics frame may be framed by the site alone, and every page that uses it allows it", () => {
  const frame = "https://homeschooling-b3e57.web.app";
  assert.equal(headersFor("/ga-frame.html")["Content-Security-Policy"], "frame-ancestors https://homeschooling.snapkodex.com");
  for (const url of ["/learn", "/learn/a/b", "/free-encyclopedia-for-kids"]) {
    const csp = headersFor(url)["Content-Security-Policy"];
    assert.ok(csp.includes(`frame-src ${frame};`), url);
    assert.ok(!/google-analytics|googletagmanager/.test(csp), url);
  }
  const app = headersFor("/")["Content-Security-Policy-Report-Only"];
  assert.ok(app.includes(frame) && !/google-analytics|googletagmanager/.test(app));
});

// the demo has its own route table (web/src/router/demoRoutes.js) under /demo
test("demo deep links are served by the app and kept out of search", () => {
  for (const url of ["/demo", "/demo/dashboard", "/demo/activity/x1.y2", "/demo/guide"]) {
    assert.ok(rewritten(url), url);
    assert.equal(headersFor(url)["X-Robots-Tag"], "noindex", url);
  }
});
