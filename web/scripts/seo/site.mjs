// The files around the pages: sitemap, robots, llms.txt and the copies of the
// app shell that give each Wikido deep link its own title and social card.
import { escapeHtml } from "./safe.mjs";
import { SITE_NAME, SITE_ORIGIN, AI_NOTICE } from "./config.mjs";
import { abs, socialMeta } from "./render.mjs";
import { LANDING_PATH } from "../../src/lib/wikido/showcase.js";

// entries: [{ path, updated, image? }]
export function sitemap(entries) {
  const urls = entries.map(({ path, updated, image }) => [
    "  <url>",
    `    <loc>${escapeHtml(abs(path))}</loc>`,
    updated ? `    <lastmod>${escapeHtml(updated.slice(0, 10))}</lastmod>` : null,
    image ? `    <image:image><image:loc>${escapeHtml(abs(image))}</image:loc></image:image>` : null,
    "  </url>",
  ].filter(Boolean).join("\n"));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>
`;
}

const CRAWLERS = [
  "Googlebot", "Bingbot", "Applebot", "DuckDuckBot",
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "Claude-SearchBot", "Claude-User", "ClaudeBot",
  "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot",
];

export const robots = () => `# Search engines and AI answer engines are welcome.
${CRAWLERS.map((c) => `User-agent: ${c}`).join("\n")}
User-agent: *
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

// Markdown: keep titles on one line and out of link syntax
const md = (s) => String(s).replace(/[\r\n]+/g, " ").replace(/[\][()<>]/g, "").trim();

export function llmsTxt(worlds, guides) {
  return `# ${SITE_NAME}

> A free picture encyclopedia for children aged about five and up: illustrated pages with short explanations and audio, for families and homeschooling. ${AI_NOTICE}

No sign-in is needed. Each page below is plain HTML with its text, picture and audio.

## Books
${worlds.map((w) => `- [${md(w.title)}](${abs(`/learn/${w.id}`)}): ${md(w.tagline)}`).join("\n")}

## Guides
${guides.map((g) => `- [${md(g.heading)}](${abs(`/learn/guides/${g.slug}`)}): ${md(g.description)}`).join("\n")}

## For parents
- [Free encyclopedia for kids](${abs(LANDING_PATH)}): what Wikido gives free and what a family package adds

## Everything
- [All books](${abs("/learn")})
- [Sitemap](${abs("/sitemap.xml")})
`;
}

// The built index.html with its own head tags. Scripts and styles are untouched,
// so the app boots exactly as from /.
export function appShell(indexHtml, { title, description, path, canonical, card }) {
  const tags = [
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(abs(canonical))}">`,
    socialMeta({ title, description, path, card }),
  ].join("\n");
  const titled = indexHtml.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
  if (titled === indexHtml) throw new Error("dist/index.html has no <title> to replace");
  return titled
    .replace(/\s*<meta\s+name="description"[^>]*>/i, "")
    .replace("</head>", () => `${tags}\n  </head>`);
}
