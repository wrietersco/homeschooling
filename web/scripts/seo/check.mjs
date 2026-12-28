// Reads the built site back and reports anything broken. Run by `npm run build`.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { SITE_ORIGIN } from "./config.mjs";
import { LEARN_SCRIPT_URL, learnScript } from "./analytics.mjs";
import { LANDING_PATH } from "../../src/lib/wikido/showcase.js";

// addresses the app answers itself, so there is no file to look for
const APP_ROUTES = new Set(["/subscription"]);

const walk = (dir) => (existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
  : []);

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const STORAGE = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\//;

// the only script a /learn page may run: our analytics file, unaltered
function isAnalytics(tag, source, distDir) {
  const { src = "" } = tag.attrs;
  if (!LEARN_SCRIPT_URL.test(src) || Object.keys(tag.attrs).sort().join() !== "defer,src") return false;
  if (!source.includes(`<script defer src="${src}"></script>`)) return false;
  const file = join(distDir, src);
  if (!existsSync(file)) return false;
  const code = readFileSync(file, "utf8");
  const id = code.match(/\}\)\("(G-[A-Z0-9]+)"\);\s*$/)?.[1];
  return !!id && code === learnScript(id) && src.includes(createHash("sha256").update(code).digest("hex").slice(0, 8));
}

// every <tag ...> with its attributes; comments are dropped first
function tags(source) {
  const out = [];
  for (const m of source.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<([a-zA-Z][\w-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g)) {
    const attrs = {};
    for (const a of m[2].matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      attrs[a[1].toLowerCase()] = unescape(a[2] ?? a[3] ?? a[4] ?? "");
    }
    out.push({ name: m[1].toLowerCase(), attrs });
  }
  return out;
}

const MAX_SAME_OPENING = 8;

// the first words of a page's lead, with its own names blanked out
export function openingSignature(source) {
  const strip = (s) => unescape(s.replace(/<[^>]*>/g, "")).trim();
  let lead = strip(source.match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1] || "");
  if (!lead) return "";
  const crumbs = [...(source.match(/<nav class="crumbs"[\s\S]*?<\/nav>/)?.[0] || "").matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => strip(m[1]));
  const names = [strip(source.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] || ""), ...crumbs].filter((n) => n.length > 2);
  for (const name of names.sort((a, b) => b.length - a.length)) lead = lead.split(name).join("X");
  return lead.toLowerCase().split(/\s+/).slice(0, 4).join(" ");
}

export function checkSite(distDir, { excludedIds = [], excludedTexts = [] } = {}) {
  const errors = [];
  const rel = (f) => relative(distDir, f).split(sep).join("/");
  const shellFiles = walk(join(distDir, "wikido")).filter((f) => f.endsWith(".html"));
  const learnFiles = [...walk(join(distDir, "learn")).filter((f) => f.endsWith(".html")), join(distDir, "404.html"), join(distDir, LANDING_PATH.slice(1), "index.html")];
  const appIndex = readFileSync(join(distDir, "index.html"), "utf8");
  const appScripts = (s) => tags(s).filter((t) => t.name === "script").map((t) => t.attrs.src).join("|");

  // a site path → the file Hosting would serve for it
  const fileFor = (path) => {
    const clean = decodeURIComponent(path.split(/[?#]/)[0]).replace(/\/+$/, "");
    if (!clean || APP_ROUTES.has(clean)) return join(distDir, "index.html");
    const direct = join(distDir, clean);
    if (existsSync(direct) && statSync(direct).isFile()) return direct;
    const index = join(direct, "index.html");
    return existsSync(index) ? index : null;
  };

  const pages = new Map();
  for (const file of [...learnFiles, ...shellFiles]) {
    if (!existsSync(file)) { errors.push(`${rel(file)}: missing`); continue; }
    const source = readFileSync(file, "utf8");
    const list = tags(source);
    pages.set(file, {
      source,
      list,
      ids: new Set(list.map((t) => t.attrs.id).filter(Boolean)),
      title: unescape(source.match(/<title>([\s\S]*?)<\/title>/)?.[1] || ""),
      description: list.find((t) => t.name === "meta" && t.attrs.name === "description")?.attrs.content || "",
      canonical: list.find((t) => t.name === "link" && t.attrs.rel === "canonical")?.attrs.href || "",
      noindex: list.some((t) => t.name === "meta" && t.attrs.name === "robots" && /noindex/.test(t.attrs.content)),
    });
  }

  const titles = new Map();
  const descriptions = new Map();
  const canonicals = new Map();
  const shellSet = new Set(shellFiles);

  for (const [file, page] of pages) {
    const name = rel(file);
    const isShell = shellSet.has(file);
    for (const [map, value, label] of [[titles, page.title, "title"], [descriptions, page.description, "description"]]) {
      if (!value) errors.push(`${name}: no ${label}`);
      else if (map.has(value)) errors.push(`${name}: same ${label} as ${map.get(value)}`);
      else map.set(value, name);
    }

    if (!page.noindex) {
      if (!page.canonical.startsWith(`${SITE_ORIGIN}/`)) errors.push(`${name}: canonical is missing or on another host`);
      else {
        const target = fileFor(page.canonical.slice(SITE_ORIGIN.length));
        if (!target) errors.push(`${name}: canonical points nowhere (${page.canonical})`);
        const self = `${SITE_ORIGIN}/${name.replace(/\/index\.html$/, "")}`;
        if (!isShell) {
          if (page.canonical !== self) errors.push(`${name}: canonical is not the page itself`);
          if (canonicals.has(page.canonical)) errors.push(`${name}: same canonical as ${canonicals.get(page.canonical)}`);
          canonicals.set(page.canonical, name);
        } else if (page.canonical !== self && !page.canonical.startsWith(`${SITE_ORIGIN}/learn/`)) {
          errors.push(`${name}: a shell's canonical must be itself or a /learn page`);
        }
      }
    }

    if (isShell) {
      if (appScripts(page.source) !== appScripts(appIndex)) errors.push(`${name}: scripts differ from the built app`);
    } else {
      // the /learn CSP is default-src 'none'
      let analytics = 0;
      for (const t of page.list) {
        if (t.name === "script" && t.attrs.type !== "application/ld+json") {
          if (page.noindex || !isAnalytics(t, page.source, distDir) || ++analytics > 1) errors.push(`${name}: script element`);
        }
        if (t.name === "style" || "style" in t.attrs) errors.push(`${name}: inline style`);
        if (Object.keys(t.attrs).some((a) => a.startsWith("on"))) errors.push(`${name}: inline event handler`);
        if (["iframe", "object", "embed", "form", "base"].includes(t.name)) errors.push(`${name}: <${t.name}> is not allowed`);
      }
    }

    for (const m of page.source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const data = JSON.parse(m[1]);
        if (data["@context"] !== "https://schema.org") errors.push(`${name}: JSON-LD without the schema.org context`);
      } catch {
        errors.push(`${name}: invalid JSON-LD`);
      }
    }

    // links and media
    for (const t of page.list) {
      const refs = [];
      if (t.attrs.href !== undefined && (t.name === "a" || t.name === "link")) refs.push({ url: t.attrs.href, resource: t.name === "link" && t.attrs.rel !== "canonical" });
      if (t.attrs.src !== undefined) refs.push({ url: t.attrs.src, resource: true, audio: t.name === "audio" });
      for (const s of (t.attrs.srcset || "").split(",").filter(Boolean)) refs.push({ url: s.trim().split(/\s+/)[0], resource: true });
      if (t.name === "meta" && /^(og:image|twitter:image)$/.test(t.attrs.property || t.attrs.name || "")) refs.push({ url: t.attrs.content.replace(SITE_ORIGIN, "") });
      for (const { url, resource, audio } of refs) {
        if (url.startsWith("#")) {
          if (!page.ids.has(url.slice(1))) errors.push(`${name}: no element for ${url}`);
          continue;
        }
        if (!url.startsWith("/") || url.startsWith("//")) {
          if (audio && STORAGE.test(url)) continue;
          // the app's own head keeps its web fonts; /learn loads nothing outside
          if (isShell || url.startsWith(`${SITE_ORIGIN}/`)) continue;
          errors.push(`${name}: ${resource ? "external resource" : "external link"} ${url.slice(0, 80)}`);
          continue;
        }
        const target = fileFor(url);
        if (!target) { errors.push(`${name}: broken ${resource ? "media" : "link"} ${url}`); continue; }
        const hash = url.split("#")[1];
        if (hash && pages.has(target) && !pages.get(target).ids.has(hash)) errors.push(`${name}: no element for ${url}`);
      }
    }
  }

  // pages that all open the same way read as boilerplate and answer nothing
  const openings = new Map();
  for (const [file, page] of pages) {
    if (shellSet.has(file) || page.noindex) continue;
    const signature = openingSignature(page.source);
    if (signature) openings.set(signature, [...(openings.get(signature) || []), rel(file)]);
  }
  const allowed = Math.max(MAX_SAME_OPENING, Math.ceil(pages.size * 0.03));
  for (const [signature, names] of openings) {
    if (names.length > allowed) errors.push(`${names.length} pages open the same way ("${signature}…"), e.g. ${names.slice(0, 3).join(", ")}`);
  }

  // sitemap, robots, llms
  const extra = {};
  for (const f of ["sitemap.xml", "robots.txt", "llms.txt"]) {
    if (!existsSync(join(distDir, f))) errors.push(`${f}: missing`);
    else extra[f] = readFileSync(join(distDir, f), "utf8");
  }
  const locs = [...(extra["sitemap.xml"] || "").matchAll(/<(?:image:)?loc>([^<]*)<\/(?:image:)?loc>/g)].map((m) => unescape(m[1]));
  for (const loc of locs) {
    if (!loc.startsWith(`${SITE_ORIGIN}/`) || !fileFor(loc.slice(SITE_ORIGIN.length))) errors.push(`sitemap.xml: broken ${loc}`);
  }
  for (const [, canonical] of [...canonicals].map(([c, n]) => [n, c])) {
    if (!locs.includes(canonical)) errors.push(`sitemap.xml: does not list ${canonical}`);
  }
  for (const m of (extra["llms.txt"] || "").matchAll(/\]\((https:\/\/[^)]+)\)/g)) {
    if (!fileFor(m[1].replace(SITE_ORIGIN, ""))) errors.push(`llms.txt: broken ${m[1]}`);
  }

  // excluded worlds and internal fields must not leak
  const texts = [...[...pages].map(([f, p]) => [rel(f), p.source]), ...Object.entries(extra)];
  for (const [name, source] of texts) {
    const plain = unescape(source);
    for (const id of excludedIds) if (plain.includes(id)) errors.push(`${name}: mentions excluded world "${id}"`);
    for (const t of excludedTexts) if (t && plain.includes(t)) errors.push(`${name}: carries excluded text "${t.slice(0, 40)}…"`);
    for (const field of ["artPrompt", "createdBy", "audioEngine", "editBackups"]) {
      if (plain.includes(field)) errors.push(`${name}: internal field "${field}"`);
    }
  }
  for (const id of excludedIds) {
    if (existsSync(join(distDir, "learn", id))) errors.push(`learn/${id}: excluded world has pages`);
  }

  return { errors, pages: pages.size };
}
