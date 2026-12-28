// @vitest-environment node
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { classifyMedia, escapeHtml, html, insideDir, isSlug, jsonLd, safeHref, shorten } from "./safe.mjs";
import { createFirestoreSource, createFixtureSource, decodeFields, fetchRetry, snapshot } from "./firestore.mjs";
import { loadWorlds } from "./model.mjs";
import { generate, resolveGuides } from "./build.mjs";
import { learnScript } from "./analytics.mjs";
import { checkSite, openingSignature } from "./check.mjs";
import { isAppOnly, isInformative, pickLead, splitSentences, summary, withoutAppOnly } from "./lead.mjs";
import { appShell, sitemap } from "./site.mjs";
import { BUCKET, GUIDES, fixture, scene, spot, storage, worldDoc } from "./fixtures/worlds.mjs";

const HOSTILE = `</script><script>alert(1)</script><img src=x onerror=alert(2)> "'& \u2028\u2029 $& $1`;

let blank;
beforeAll(async () => {
  blank = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#336699" } }).jpeg().toBuffer();
});

const temps = [];
afterEach(async () => {
  await Promise.all(temps.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="description" content="Default." />
    <title>Dar-al-Hikmah OS</title>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
  </head>
  <body><div id="app"></div></body>
</html>
`;

async function site(data = fixture(), extra = {}) {
  const root = await mkdtemp(join(tmpdir(), "wikido-seo-"));
  temps.push(root);
  const distDir = join(root, "dist");
  await mkdir(join(distDir, "assets"), { recursive: true });
  await writeFile(join(distDir, "index.html"), INDEX);
  await writeFile(join(distDir, "assets", "index-abc.js"), "");
  await writeFile(join(distDir, "favicon.svg"), "<svg/>");
  const cssFile = join(root, "seo.css");
  await writeFile(cssFile, "body{color:#000}");
  const fetched = [];
  const logs = [];
  const run = () => generate({
    distDir,
    publicDir: join(root, "public"),
    cacheDir: join(root, "cache"),
    source: createFixtureSource(data),
    bundled: [],
    bucket: BUCKET,
    fetchImage: async (src) => { fetched.push(src); return blank; },
    cssFile,
    gaId: null,
    themeOf: () => ({ "--a": "#111", "--b": "#222", "--t": "#eee" }),
    guides: GUIDES,
    log: (m) => logs.push(m),
    ...extra,
  });
  const read = (p) => readFile(join(distDir, p), "utf8");
  return { root, distDir, run, read, fetched, logs };
}

describe("hostile input", () => {
  it("escapes HTML through the template tag", () => {
    const out = String(html`<p title="${HOSTILE}">${HOSTILE}</p>`);
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<img");
    expect(out).toContain("&quot;");
    expect(escapeHtml("a\u0000b\u0007c")).toBe("abc");
  });

  it("keeps JSON-LD inside its element", () => {
    const out = String(jsonLd({ name: HOSTILE }));
    const body = out.replace(/^<script type="application\/ld\+json">/, "").replace(/<\/script>$/, "");
    expect(body).not.toContain("<");
    expect(body).not.toContain("\u2028");
    expect(body).not.toContain("\u2029");
    expect(JSON.parse(body).name).toBe(HOSTILE);
  });

  it("accepts only slugs and paths inside the folder", () => {
    for (const bad of ["../x", "a/b", "a b", "", "A", ".hidden", "x".repeat(200), null]) expect(isSlug(bad)).toBe(false);
    expect(isSlug("types-of-animals")).toBe(true);
    const root = resolve("dist");
    expect(insideDir(root, "learn/a/index.html").startsWith(root)).toBe(true);
    for (const bad of ["../x", "learn/../../x", "/etc/passwd"]) expect(() => insideDir(root, bad)).toThrow(/outside/);
  });

  it("allows only site and project-bucket media", () => {
    const ok = (src) => classifyMedia(src, { bucket: BUCKET })?.kind;
    expect(ok("/wikido/a/b.jpg")).toBe("local");
    expect(ok(storage("a.jpg"))).toBe("storage");
    for (const bad of [
      "/wikido/../secret", "/assets/x.js", "//evil.test/x.jpg", "javascript:alert(1)", "data:image/png;base64,AA",
      "http://firebasestorage.googleapis.com/v0/b/demo-project.firebasestorage.app/o/x",
      "https://firebasestorage.googleapis.com/v0/b/other-bucket/o/x",
      "https://firebasestorage.googleapis.com.evil.test/v0/b/demo-project.firebasestorage.app/o/x",
      `https://user@firebasestorage.googleapis.com/v0/b/${BUCKET}/o/x`,
      `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/../../other/o/x`,
      "/wikido/a b.jpg", "/wikido/%2e%2e/x",
    ]) expect(ok(bad), bad).toBeUndefined();
  });

  it("emits only http(s) or site links", () => {
    expect(safeHref("/learn/a")).toBe("/learn/a");
    expect(safeHref("https://x.test/")).toBe("https://x.test/");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.test", "/\\evil.test", 5]) expect(safeHref(bad)).toBe("");
  });

  it("cannot be tricked through replacement patterns in the app shell", () => {
    const out = appShell(INDEX, { title: "$& $` $1 <b>", description: "$' \"q\"", path: "/wikido", canonical: "/wikido" });
    expect(out).toContain("<title>$&amp; $` $1 &lt;b&gt;</title>");
    expect(out).toContain('content="$&#39; &quot;q&quot;"');
    expect(out.match(/name="description"/g)).toHaveLength(1);
    expect(out).toContain('src="/assets/index-abc.js"');
  });

  it("escapes sitemap entries", () => {
    expect(sitemap([{ path: "/learn/a&<b>", updated: "2026-10-01T00:00:00Z" }])).toContain("/learn/a&amp;&lt;b&gt;</loc>");
  });

  it("shortens on a word boundary", () => {
    expect(shorten("alpha beta gamma delta", 12)).toBe("alpha beta…");
    expect(shorten("short", 12)).toBe("short");
  });
});

describe("firestore reading", () => {
  it("decodes typed values without polluting prototypes", () => {
    const out = decodeFields({
      s: { stringValue: "a" },
      i: { integerValue: "3" },
      list: { arrayValue: { values: [{ booleanValue: true }, { nullValue: null }] } },
      map: { mapValue: { fields: { d: { doubleValue: 1.5 }, when: { timestampValue: "2026-01-01T00:00:00Z" } } } },
      __proto__x: { stringValue: "y" },
      ["__proto__"]: { mapValue: { fields: { polluted: { booleanValue: true } } } },
    });
    expect(out.s).toBe("a");
    expect(out.i).toBe(3);
    expect(out.list).toEqual([true, null]);
    expect(out.map).toEqual({ d: 1.5, when: "2026-01-01T00:00:00Z" });
    expect({}.polluted).toBeUndefined();
  });

  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const docRow = (id) => ({ document: { name: `p/d/documents/wikidoTopics/${id}`, fields: {}, updateTime: "2026-10-01T00:00:00Z" } });

  it("pages through worlds and scenes", async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push([url, init?.body ? JSON.parse(init.body) : null]);
      if (url.includes(":runQuery")) return reply(calls.length === 1 ? [docRow("a"), docRow("b")] : [docRow("c")]);
      return reply(url.includes("pageToken=next") ? { documents: [docRow("s2").document] } : { documents: [docRow("s1").document], nextPageToken: "next" });
    };
    const source = createFirestoreSource({ projectId: "p", apiKey: "k", fetchImpl, pageSize: 2 });
    expect((await source.publishedTopics()).map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(calls[1][1].structuredQuery.startAt.values[0].referenceValue).toContain("/b");
    expect(calls[0][1].structuredQuery.where.fieldFilter.value.stringValue).toBe("published");
    expect((await source.scenes("a")).map((d) => d.id)).toEqual(["s1", "s2"]);
  });

  it("retries, then fails without printing the address", async () => {
    let n = 0;
    const flaky = async () => (++n < 3 ? reply({}, 503) : reply({ ok: 1 }));
    await expect(fetchRetry("https://x.test/?key=SECRET", {}, { fetchImpl: flaky, delay: 1 })).resolves.toBeTruthy();
    expect(n).toBe(3);
    const down = async () => { throw new Error("offline"); };
    const failure = await fetchRetry("https://x.test/?key=SECRET", {}, { fetchImpl: down, delay: 1, what: "thing" }).catch((e) => e);
    expect(failure.message).toBe("thing failed: offline");
  });

  it("replays a snapshot", async () => {
    const saved = await snapshot(createFixtureSource(fixture()));
    expect(Object.keys(saved.scenes)).toEqual(["seas"]);
  });
});

describe("which worlds and scenes get pages", () => {
  const load = (data, extra = {}) => loadWorlds({ source: createFixtureSource(data), bucket: BUCKET, ...extra });

  it("keeps reachable scenes, reads split worlds and skips thin ones", async () => {
    const { worlds, skipped } = await load(fixture());
    expect(worlds.map((w) => w.id)).toEqual(["plants", "seas"]);
    expect([...worlds[0].scenes.keys()]).toEqual(["start", "leaf", "tiny"]);
    expect(worlds[0].scenes.get("tiny").hasPage).toBe(false);
    expect(skipped).toEqual([{ ref: "plants/tiny", reason: expect.stringContaining("words") }]);
    const reef = worlds[1].scenes.get("reef");
    expect(reef.updated).toBe("2026-12-05T00:00:00.000Z");
    expect(reef.appPath).toBe("/wikido/seas/reef");
    expect(worlds[1].scenes.get("start").path).toBe("/learn/seas");
  });

  it("leaves out excluded worlds", async () => {
    const { worlds } = await load(fixture(), { excluded: { plants: "review" } });
    expect(worlds.map((w) => w.id)).toEqual(["seas"]);
  });

  it("drops a globe's switched-off places", async () => {
    const hub = scene("start", [
      { ...spot("here", { childSceneId: "a" }), lat: 1, lng: 1, level: "country" },
      { ...spot("off", { childSceneId: "b" }), lat: 2, lng: 2, level: "country", enabled: false },
    ], { image: undefined });
    const data = { topics: [worldDoc("globe", { start: hub, a: scene("a", [spot("x"), spot("y")]), b: scene("b", [spot("z")]) }, { view: "globe" })] };
    const { worlds } = await load(data);
    expect([...worlds[0].scenes.keys()]).toEqual(["start", "a"]);
  });

  it("uses the bundled pack when the published copy is broken, and fails when there is none", async () => {
    const broken = { topics: [worldDoc("plants", { start: { title: "" } })] };
    await expect(load(broken)).rejects.toThrow(/fails validation/);
    const bundled = [fixture().topics[0].data];
    delete bundled[0].scenes.orphan; // a shipped pack is valid, or the app would not show it
    const { worlds } = await load(broken, { bundled });
    expect(worlds[0].scenes.has("leaf")).toBe(true);
    expect(worlds[0].updated).toBeNull();
  });

  it("refuses an empty catalogue and unsafe ids", async () => {
    await expect(load({ topics: [] })).rejects.toThrow(/no published worlds/);
    await expect(load({ topics: [worldDoc("plants", { "../../x": scene("x", [spot("a")]) }, { rootSceneId: "../../x" })] })).rejects.toThrow(/validation/);
    await expect(load({ topics: [{ ...worldDoc("plants", fixture().topics[0].data.scenes), id: "../escape" }] })).rejects.toThrow(/does not match/);
  });
});

describe("the answer-first lead", () => {
  it("skips greetings, questions and in-app instructions", () => {
    const out = pickLead("Brrr! Welcome to Antarctica, the coldest continent on Earth! There are no countries here, just ice and animals. Tap each animal to learn more!");
    expect(out.lead).toBe("Welcome to Antarctica, the coldest continent on Earth! There are no countries here, just ice and animals.");
    expect(out.rest).toBe("Brrr!");
    const glacier = pickLead("Wow, look at this glacier! It might look still, but it moves. Glaciers shape our planet and give drinking water to many people. Let's explore!");
    expect(glacier.lead).toBe("Glaciers shape our planet and give drinking water to many people.");
    expect(glacier.rest).not.toContain(glacier.lead);
  });

  it("falls back to the first card when the narration says nothing", () => {
    const card = "Stars are giant balls of gas that make their own light and heat. More here.";
    const out = pickLead("What if we could fly beyond the clouds and see what is out there?", [card]);
    expect(out.lead).toBe("Stars are giant balls of gas that make their own light and heat.");
    expect(out.rest).toContain("What if");
    expect(pickLead("These hunters rule their wild kingdoms!", [card]).lead).toContain("Stars are giant");
  });

  it("uses only the page's own sentences, at most three", () => {
    const text = "Plants make their own food from sunlight. Trees are very large plants with trunks. Mosses are small plants that like shade. Ferns are old plants with fronds.";
    const out = pickLead(text);
    expect(out.sentences).toHaveLength(3);
    expect(out.rest).toBe("Ferns are old plants with fronds.");
    for (const s of out.sentences) expect(text).toContain(s);
  });

  it("never opens on, or jumps to, a sentence that points back", () => {
    const out = pickLead("Meet the Markhor, the national animal of Pakistan! Look at its horns. These are not just for show. Markhor horns grow in a long twisting spiral.", []);
    expect(out.lead).toBe("Meet the Markhor, the national animal of Pakistan! Markhor horns grow in a long twisting spiral.");
    expect(pickLead("Instead, fungi break down dead things for their food. Fungi are neither plants nor animals at all.").lead).toBe("Fungi are neither plants nor animals at all.");
    expect(pickLead("Our air is like a giant invisible shield around us.", ["This is the lowest layer, where all the weather happens."]).lead).toBe("Our air is like a giant invisible shield around us.");
    expect(isInformative("The drops grow bigger and bigger until...")).toBe(false);
  });

  it("drops whole in-app sentences and leaves other text alone", () => {
    for (const s of ["Tap each part of the body to learn what it does!", "Spin the globe, zoom in close, and tap a glowing spot to step inside!", "Step inside the hall!", "Click the lion."]) {
      expect(isAppOnly(s), s).toBe(true);
    }
    for (const s of ["Turn on the tap and water flows.", "The Moon drifts 3.8 centimetres a year."]) expect(isAppOnly(s), s).toBe(false);
    expect(withoutAppOnly("It drifts 3.8 cm a year. Tap the Moon!")).toBe("It drifts 3.8 cm a year.");
    expect(splitSentences("It is 3.8 cm. Poof! Done.")).toEqual(["It is 3.8 cm.", "Poof!", "Done."]);
    expect(isInformative("Welcome to our special lab where we peek inside the magic!")).toBe(false);
  });

  it("ends a description cleanly", () => {
    expect(summary(["One two three.", "Four five six."], 20)).toBe("One two three.");
    const long = `${"Alpha beta gamma delta ".repeat(4)}epsilon, ${"and more words ".repeat(10)}end.`;
    expect(summary([long])).toMatch(/epsilon\.$/);
    expect(summary(["word ".repeat(60)], 40)).toMatch(/word…$/);
  });

  it("the checker fails when many pages open the same way", async () => {
    const page = (t) => `<h1>${t}</h1><p class="lead">${t} is a picture page from the book.</p>`;
    expect(openingSignature(page("Lions"))).toBe(openingSignature(page("Tigers")));
    const { distDir, run, read } = await site();
    await run();
    const leaf = await read("learn/plants/leaf/index.html");
    for (let i = 0; i < 9; i++) {
      await mkdir(join(distDir, "learn/plants", `p${i}`), { recursive: true });
      await writeFile(join(distDir, "learn/plants", `p${i}`, "index.html"), leaf.replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">Here is a page about item ${i}.</p>`));
    }
    expect(checkSite(distDir).errors.join("\n")).toContain('pages open the same way ("here is a page');
  }, 60000);

  it("does not repeat the lead under the picture", async () => {
    const data = fixture();
    data.topics[0].data.scenes.leaf.narration = "Leaves make food for the whole plant by using sunlight, water and air. Tap a leaf to see more.";
    const { run, read } = await site(data);
    await run();
    const leaf = await read("learn/plants/leaf/index.html");
    const lead = "Leaves make food for the whole plant by using sunlight, water and air.";
    expect(leaf).toContain(`<p class="lead">${lead}</p>`);
    expect(leaf).not.toContain('class="story"');
    expect(leaf).not.toContain("Tap a leaf");
    expect(leaf).toContain(`"description":"${lead}"`);
  }, 60000);
});

describe("building the site", () => {
  it("writes pages that pass the checker, with no internal or excluded content", async () => {
    const data = fixture();
    data.topics.push(worldDoc("pakistan-a-trust", { start: scene("start", [spot("hidden")], { narration: "HELD BACK" }) }));
    const { distDir, run, read, fetched, logs } = await site(data);
    const result = await run();
    expect(result.counts).toMatchObject({ hub: 1, world: 2, scene: 2, guide: 1, shell: 7, notFound: 1 });
    expect(checkSite(distDir, { excludedIds: ["pakistan-a-trust"], excludedTexts: ["HELD BACK"] }).errors).toEqual([]);
    expect(existsSync(join(distDir, "learn", "pakistan-a-trust"))).toBe(false);
    expect(existsSync(join(distDir, "wikido", "pakistan-a-trust"))).toBe(false);

    const leaf = await read("learn/plants/leaf/index.html");
    expect(leaf).toContain('<link rel="canonical" href="https://homeschooling.snapkodex.com/learn/plants/leaf">');
    expect(leaf).toContain('href="/wikido/plants/leaf"');
    expect(leaf).toContain('<a href="/privacy">Privacy</a>');
    expect(await read("privacy/index.html")).toContain("<title>Privacy | Dar-al-Hikmah</title>");
    expect(leaf).not.toMatch(/SECRET PROMPT|uid-secret|artPrompt/);
    const ld = JSON.parse(leaf.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const article = ld["@graph"].find((n) => [].concat(n["@type"]).includes("LearningResource"));
    expect(article).toMatchObject({ isAccessibleForFree: true, datePublished: "2026-10-01T09:00:00.000Z", dateModified: "2026-11-02T10:00:00.000Z" });
    expect(article.audio.length).toBe(3);

    // a thin scene has no page, but its app address still has its own card
    expect(existsSync(join(distDir, "learn/plants/tiny/index.html"))).toBe(false);
    expect(await read("wikido/plants/tiny/index.html")).toContain('rel="canonical" href="https://homeschooling.snapkodex.com/wikido/plants/tiny"');
    expect(await read("wikido/plants/leaf/index.html")).toContain('rel="canonical" href="https://homeschooling.snapkodex.com/learn/plants/leaf"');

    const guide = await read("learn/guides/green-things/index.html");
    expect(guide).toContain("What is green?");
    expect(guide).not.toContain("Missing?");
    expect(logs.join("\n")).toContain('"plants/leaf#gone" is not published');
    expect(await read("sitemap.xml")).toContain("<lastmod>2026-12-05</lastmod>");
    expect(await read("robots.txt")).toContain("Sitemap: https://homeschooling.snapkodex.com/sitemap.xml");
    expect(await read("404.html")).toContain('content="noindex"');

    // the second build takes every picture from the cache
    const before = fetched.length;
    expect((await run()).stats).toEqual({ fetched: 0, cached: before });
    expect(fetched.length).toBe(before);
  }, 60000);

  it("stays safe when the text is hostile", async () => {
    const data = fixture();
    const world = data.topics[0].data;
    world.title = HOSTILE;
    world.scenes.leaf.title = HOSTILE;
    world.scenes.leaf.narration = `${HOSTILE} ${"more words ".repeat(60)}`;
    world.scenes.leaf.hotspots[0].info = { title: HOSTILE, body: [HOSTILE], fact: HOSTILE };
    world.scenes.leaf.hotspots[0].audio = "javascript:alert(1)";
    world.scenes.leaf.image.alt = HOSTILE;
    const { distDir, run, read, logs } = await site(data);
    await run();
    expect(checkSite(distDir).errors).toEqual([]);
    for (const page of ["learn/plants/leaf/index.html", "wikido/plants/leaf/index.html", "learn/index.html"]) {
      const source = await read(page);
      expect(source).not.toContain("<script>alert");
      expect(source).not.toContain("<img src=x");
      expect(source).not.toContain("javascript:alert(1)\"");
    }
    expect(logs.join("\n")).toContain("dropped audio of spot green");
  }, 60000);

  it("drops a foreign picture with a log line", async () => {
    const data = fixture();
    data.topics[0].data.scenes.leaf.image.src = "https://evil.test/x.jpg";
    const { run, read, logs, fetched } = await site(data);
    await run();
    expect(logs.join("\n")).toContain("dropped picture of plants/leaf");
    expect(fetched.join("\n")).not.toContain("evil.test");
    expect(await read("learn/plants/leaf/index.html")).not.toContain("evil.test");
  }, 60000);

  it("fails when a picture cannot be fetched or the app is not built", async () => {
    const failing = await site(fixture(), { fetchImage: async () => { throw new Error("picture failed: HTTP 500"); } });
    await expect(failing.run()).rejects.toThrow(/HTTP 500/);
    const unbuilt = await site();
    await rm(join(unbuilt.distDir, "index.html"));
    await expect(unbuilt.run()).rejects.toThrow(/vite build/);
  }, 60000);

  it("fails a guide that has almost nothing left", () => {
    expect(() => resolveGuides(GUIDES, new Map(), () => {})).toThrow(/green-things/);
  });

  it("the checker sees broken links, inline script and duplicate titles", async () => {
    const { distDir, run, read } = await site();
    await run();
    const leaf = await read("learn/plants/leaf/index.html");
    await writeFile(
      join(distDir, "learn/plants/leaf/index.html"),
      leaf.replace(/<title>.*<\/title>/, "<title>Page not found | Dar-al-Hikmah</title>").replace("</main>", '<a href="/learn/nope">x</a><script>1</script><p style="x" onclick="y"></p></main>'),
    );
    const { errors } = checkSite(distDir);
    for (const want of ["broken link /learn/nope", "script element", "inline style", "inline event handler", "same title"]) {
      expect(errors.join("\n")).toContain(want);
    }
    expect((await readdir(join(distDir, "learn/media"))).length).toBeGreaterThan(0);
  }, 60000);
});

describe("analytics on /learn", () => {
  const ID = "G-FAKE000TEST";

  it("adds no script without a measurement ID", async () => {
    const { distDir, run, read } = await site();
    await run();
    expect(await read("learn/plants/leaf/index.html")).not.toContain("<script defer");
    expect((await readdir(join(distDir, "learn/media"))).filter((f) => f.endsWith(".js"))).toEqual([]);
  }, 60000);

  it("adds our one script, not on the 404 page, and the checker accepts only that", async () => {
    const { distDir, run, read } = await site(fixture(), { gaId: ID });
    await run();
    const file = join(distDir, "learn/plants/leaf/index.html");
    const leaf = await read("learn/plants/leaf/index.html");
    const [tag, src] = leaf.match(/<script defer src="([^"]+)"><\/script>/);
    expect(await read("404.html")).not.toContain("<script defer");
    expect(checkSite(distDir).errors).toEqual([]);

    for (const bad of [`${tag}${tag}`, '<script defer src="/learn/media/other.js"></script>', `<script defer src="${src}">x()</script>`, `<script src="${src}"></script>`]) {
      await writeFile(file, leaf.replace(tag, bad));
      expect(checkSite(distDir).errors.join("\n"), bad).toContain("script element");
    }
    await writeFile(file, leaf);
    await writeFile(join(distDir, src), (await read(src)) + "fetch('/x');");
    expect(checkSite(distDir).errors.join("\n")).toContain("script element");
  }, 60000);

  it("is a script that runs on its own and hands the frame only the page address", () => {
    const listeners = {};
    const posted = [];
    const frame = { style: {}, setAttribute: () => {}, contentWindow: { postMessage: (m, to) => posted.push([m, to]) } };
    const added = [];
    const win = {
      location: { origin: "https://homeschooling.snapkodex.com" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      addEventListener: (type, fn) => { listeners[type] = fn; },
    };
    const doc = {
      referrer: "https://search.example/q?text=SECRET",
      title: "Leaf",
      createElement: () => frame,
      body: { appendChild: (el) => added.push(el) },
    };
    const location = {
      hostname: "homeschooling.snapkodex.com", origin: "https://homeschooling.snapkodex.com",
      pathname: "/learn/plants/leaf", search: "?SECRET", hash: "#SECRET",
    };
    new Function("window", "document", "location", learnScript(ID))(win, doc, location);
    expect(added).toEqual([frame]);
    expect(frame.src).toBe("https://homeschooling-b3e57.web.app/ga-frame.html");
    listeners.message({ source: frame.contentWindow, origin: "https://homeschooling-b3e57.web.app", data: { dh: "ready" } });
    expect(posted.map(([m]) => m.dh)).toEqual(["init", "event"]);
    expect(posted[1][0].page).toEqual({
      page_location: "https://homeschooling.snapkodex.com/learn/plants/leaf", page_referrer: "https://search.example/", page_title: "Leaf",
    });
    expect(posted.every(([, to]) => to === "https://homeschooling-b3e57.web.app")).toBe(true);
    expect(JSON.stringify(posted)).not.toContain("SECRET");

    added.length = 0;
    new Function("window", "document", "location", learnScript(ID))(win, doc, { ...location, hostname: "localhost" });
    expect(added).toEqual([]);
    expect(() => learnScript('G-X");alert(1)//')).toThrow();
  });
});
