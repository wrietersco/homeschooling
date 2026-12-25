// Everything read from Firestore is untrusted text. These are the only ways it
// may reach HTML, JSON-LD, XML, a URL or a file path.
import { resolve, sep } from "node:path";

// control characters that are illegal in HTML/XML text
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export const clean = (v) => String(v ?? "").replace(CONTROL, "");

export const escapeHtml = (v) => clean(v)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

// a string already made safe: the html`` tag passes it through
class Safe {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
export const raw = (s) => new Safe(String(s));

const part = (v) => {
  if (v instanceof Safe) return v.value;
  if (Array.isArray(v)) return v.map(part).join("");
  if (v === null || v === undefined || v === false) return "";
  return escapeHtml(v);
};

// html`<p>${untrusted}</p>` — every interpolation is escaped unless it is itself
// the result of html`` / raw()
export function html(strings, ...values) {
  return new Safe(strings.reduce((out, s, i) => out + s + (i < values.length ? part(values[i]) : ""), ""));
}

// JSON safe inside <script type="application/ld+json">: nothing can close the
// element or open a comment, and U+2028/2029 cannot break a parser
export function jsonLd(data) {
  const json = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return raw(`<script type="application/ld+json">${json}</script>`);
}

export const isSlug = (s) => typeof s === "string" && s.length <= 120 && /^[a-z0-9][a-z0-9-]*$/.test(s);

// a path inside `root`, or an error: nothing written may leave dist
export function insideDir(root, ...segments) {
  const base = resolve(root);
  const full = resolve(base, ...segments);
  if (full !== base && !full.startsWith(base + sep)) throw new Error(`refusing to write outside ${base}`);
  return full;
}

const LOCAL_MEDIA = /^\/wikido\/[A-Za-z0-9._/-]+$/;

// Where a picture or a recording may come from: the site's own /wikido/ folder
// or this project's storage bucket. → { kind: "local"|"storage", url } | null
export function classifyMedia(src, { bucket } = {}) {
  if (typeof src !== "string" || !src || src.length > 2000) return null;
  if (src.startsWith("/")) {
    return LOCAL_MEDIA.test(src) && !src.split("/").includes("..") ? { kind: "local", url: src } : null;
  }
  let u;
  try { u = new URL(src); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname !== "firebasestorage.googleapis.com" || u.port || u.username || u.password) return null;
  if (!bucket || !u.pathname.startsWith(`/v0/b/${bucket}/o/`)) return null;
  return { kind: "storage", url: u.href };
}

// only http(s) or site-relative links ever reach an href
export function safeHref(url) {
  if (typeof url !== "string") return "";
  if (/^\/(?![/\\])/.test(url) || url.startsWith("#")) return url;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch { return ""; }
}

// trimmed to whole words, for titles and descriptions
export function shorten(text, max) {
  const s = clean(text).replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[,;:.\s-]+$/, "")}…`;
}
