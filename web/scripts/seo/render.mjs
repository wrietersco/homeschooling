// HTML of the search pages. No inline script, style or event handler: they must
// work under a CSP of default-src 'none' and without JavaScript.
import { html, jsonLd, raw, safeHref, shorten } from "./safe.mjs";
import { AI_NOTICE, ORG_NAME, SITE_NAME, SITE_ORIGIN } from "./config.mjs";
import { ancestorsOf, sentences } from "./model.mjs";

export const abs = (path) => `${SITE_ORIGIN}${path}`;

const dateText = (iso) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

const listWords = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

export const orgLd = {
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: ORG_NAME,
  url: `${SITE_ORIGIN}/`,
};
export const siteLd = {
  "@type": "WebSite",
  "@id": `${SITE_ORIGIN}/#website`,
  name: SITE_NAME,
  url: `${SITE_ORIGIN}/learn`,
  publisher: { "@id": orgLd["@id"] },
  inLanguage: "en",
};

// crumbs: [[name, path]] ending with the page itself
export const breadcrumbLd = (crumbs) => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
});

export const itemListLd = (items) => ({
  "@type": "ItemList",
  numberOfItems: items.length,
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, url: abs(path) })),
});

export function socialMeta({ title, description, path, card }) {
  const meta = [
    html`<meta property="og:site_name" content="${SITE_NAME}">`,
    html`<meta property="og:type" content="website">`,
    html`<meta property="og:title" content="${title}">`,
    html`<meta property="og:description" content="${description}">`,
    html`<meta property="og:url" content="${abs(path)}">`,
    html`<meta property="og:locale" content="en_US">`,
    html`<meta name="twitter:card" content="${card ? "summary_large_image" : "summary"}">`,
    html`<meta name="twitter:title" content="${title}">`,
    html`<meta name="twitter:description" content="${description}">`,
  ];
  if (card) {
    meta.push(
      html`<meta property="og:image" content="${abs(card.url)}">`,
      html`<meta property="og:image:width" content="${card.width}">`,
      html`<meta property="og:image:height" content="${card.height}">`,
      html`<meta property="og:image:alt" content="${card.alt}">`,
      html`<meta name="twitter:image" content="${abs(card.url)}">`,
      html`<meta name="twitter:image:alt" content="${card.alt}">`,
    );
  }
  return meta.map(String).join("\n");
}

export function layout({ assets, title, description, path, card, graph, theme = "", noindex = false, body }) {
  return `<!doctype html>
${html`<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${noindex ? raw('<meta name="robots" content="noindex">') : raw(`<meta name="robots" content="max-image-preview:large">\n${html`<link rel="canonical" href="${abs(path)}">`}`)}
<meta name="theme-color" content="#2f1b4e">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${assets.preload.map((f) => html`<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`)}
<link rel="stylesheet" href="${assets.css}">
${noindex ? "" : raw(socialMeta({ title, description, path, card }))}
${graph ? jsonLd({ "@context": "https://schema.org", "@graph": [orgLd, siteLd, ...graph] }) : ""}
</head>
<body${theme ? raw(` class="${theme}"`) : ""}>
<a class="skip" href="#content">Skip to the page</a>
<header class="top">
  <a class="brand" href="/learn"><span class="mark" aria-hidden="true">✦</span> ${SITE_NAME} <small>picture encyclopedia</small></a>
  <nav aria-label="Site">
    <a href="/learn">All books</a>
    <a href="/learn#guides">Guides</a>
    <a class="pill" href="/wikido">Open Wikido</a>
  </nav>
</header>
<main id="content">
${raw(body.toString())}
</main>
<footer class="foot">
  <p><strong>${SITE_NAME}</strong> is a picture encyclopedia for children from ${ORG_NAME}, made for children, parents and teachers. It is free to read and listen to, with no sign-in.</p>
  <p>${AI_NOTICE} Please check facts that matter with a second source.</p>
  <p><a href="/learn">All books</a> · <a href="/learn#guides">Guides</a> · <a href="/wikido">Open Wikido</a></p>
</footer>
</body>
</html>`}
`;
}

export function picture(pic, alt, { sizes, eager = false, cls = "" }) {
  if (!pic) return "";
  const largest = pic.files.at(-1);
  return html`<img${cls ? raw(` class="${cls}"`) : ""} src="${largest.url}" srcset="${pic.files.map((f) => `${f.url} ${f.width}w`).join(", ")}" sizes="${sizes}" width="${largest.width}" height="${largest.height}" alt="${alt}"${eager ? raw(' fetchpriority="high"') : raw(' loading="lazy" decoding="async"')}>`;
}

const audio = (url, label) => html`<div class="listen"><span>${label}</span><audio controls preload="none" src="${safeHref(url)}" aria-label="${label}"></audio></div>`;

const CLIP_LABEL = { card: "Listen", body: "Listen", fact: "Hear the fun fact", narration: "Listen to the story" };

const crumbsNav = (crumbs) => html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map(([name, path], i) => (i === crumbs.length - 1
  ? html`<li aria-current="page">${name}</li>`
  : html`<li><a href="${path}">${name}</a></li>`))}</ol></nav>`;

const dates = (published, updated) => {
  const out = [];
  if (published) out.push(html`Published <time datetime="${published.slice(0, 10)}">${dateText(published)}</time>`);
  if (updated) out.push(html`Updated <time datetime="${updated.slice(0, 10)}">${dateText(updated)}</time>`);
  return out.length ? html`<p class="dates">${out.map((d, i) => (i ? [" · ", d] : d))}</p>` : "";
};

const sheet = ({ crumbs, heading, sub, inner }) => html`<article class="sheet">
<header class="band">${crumbs ? crumbsNav(crumbs) : ""}<h1>${heading}</h1>${sub || ""}</header>
<div class="body">${inner}</div>
</article>`;

export const tile = ({ href, title, pic, note, theme = "" }) => html`<li class="${theme}"><a class="tile" href="${href}">${pic ? picture(pic, "", { sizes: "(max-width: 620px) 45vw, 250px" }) : raw('<span class="globe" aria-hidden="true">🌍</span>')}<span class="name">${title}</span>${note ? html`<span class="note">${note}</span>` : ""}</a></li>`;

const tileSection = (title, tiles, id = "") => (tiles.length
  ? html`<section class="shelf"${id ? raw(` id="${id}"`) : ""}><h2>${title}</h2><ul class="tiles">${tiles}</ul></section>`
  : "");

export const titleOfScene = (world, scene) => {
  if (scene.isRoot) return `${shorten(world.title, 60)}: Pictures and Audio for Kids | ${SITE_NAME}`;
  const within = scene.title.toLowerCase().includes(world.title.toLowerCase());
  return within ? `${shorten(scene.title, 80)} | ${SITE_NAME}` : `${shorten(scene.title, 70)} | ${shorten(world.title, 30)} – ${SITE_NAME}`;
};

export const describeScene = (world, scene) => shorten(
  scene.isRoot && world.view === "globe"
    ? `${world.title}: ${scene.narration}`
    : `${scene.narration} Explore ${listWords(scene.spots.slice(0, 4).map((s) => s.label))}.`,
  158,
);

// The opening answer: what this page shows, from the scene's own labels
function answer(world, scene) {
  const labels = scene.spots.map((s) => s.label);
  const what = listWords(labels.length > 6 ? [...labels.slice(0, 5), "more"] : labels);
  if (scene.isRoot) {
    return `${world.title} is a Wikido picture book for children${world.tagline ? `: ${world.tagline.replace(/[.!]*$/, "")}` : ""}. This first picture introduces ${what}, with audio.`;
  }
  return `${scene.title} is a picture page from the ${world.title} book in Wikido. It explains ${what}, with audio for children.`;
}

export function scenePage(ctx, world, scene) {
  const { assets, pictures, worldById, guidesByScene, title, description } = ctx;
  const pic = scene.image ? pictures.get(scene.image.src) : null;
  const theme = `t-${world.id}`;
  const globeHub = scene.isRoot && world.view === "globe";
  const up = scene.isRoot ? [] : ancestorsOf(world, scene);
  const crumbs = [["All books", "/learn"], [world.title, `/learn/${world.id}`], ...up.map((s) => [s.title, s.path])];
  if (!scene.isRoot) crumbs.push([scene.title, scene.path]);

  // where a doorway leads: its search page, else the scene inside the app
  const door = (spot) => {
    if (!spot.childSceneId) return null;
    const target = spot.childTopicId ? worldById.get(spot.childTopicId) : world;
    const child = target?.scenes.get(spot.childSceneId);
    if (!child || child === scene) return null;
    return { href: child.hasPage ? child.path : child.appPath, title: child.title, scene: child, world: target };
  };
  const tileFor = (s, w = world) => tile({ href: s.path, title: s.title, pic: s.image ? pictures.get(s.image.src) : null, theme: `t-${w.id}` });
  const pages = [...world.scenes.values()].filter((s) => s.hasPage && !s.isRoot);

  const doors = scene.spots.map(door).filter((d) => d?.scene.hasPage);
  const lenses = pages.filter((s) => s.perspectiveOf === scene.id);
  const children = [...new Set([...doors.map((d) => d.scene), ...lenses])];
  const parent = up.at(-1) || (scene.isRoot ? null : world.scenes.get(world.rootId));
  const siblings = scene.isRoot ? [] : pages
    .filter((s) => s !== scene && s.parentId === scene.parentId && !children.includes(s))
    .slice(0, 8);
  const guides = guidesByScene.get(`${world.id}/${scene.id}`) || [];

  const sections = globeHub ? [] : scene.spots.map((spot) => {
    const to = door(spot);
    return html`<section class="spot" id="${spot.id}">
<h2>${spot.title}</h2>
${spot.body.map((p) => html`<p>${p}</p>`)}
${spot.fact ? html`<p class="fact"><strong>Fun fact:</strong> ${spot.fact}</p>` : ""}
${spot.clips.map((c) => audio(c.url, `${CLIP_LABEL[c.kind]}: ${spot.title}`))}
${to ? html`<p class="door"><a href="${to.href}">Step inside: ${to.title} →</a></p>` : ""}
</section>`;
  });

  const inner = html`
<p class="lead">${globeHub ? `${world.title} is a Wikido globe for children: pick a place and see it as a picture with things to discover and listen to.` : answer(world, scene)}</p>
${pic ? html`<figure class="photo">${picture(pic, scene.image.alt, { sizes: "(max-width: 920px) 94vw, 820px", eager: true })}<figcaption>${scene.image.alt} <span>AI-generated illustration.</span></figcaption></figure>` : ""}
<p class="cta"><a class="explore" href="${scene.appPath}">Explore this picture in Wikido</a></p>
<p class="story">${scene.narration}</p>
${scene.audio ? audio(scene.audio, CLIP_LABEL.narration) : ""}
${globeHub ? tileSection("Places to visit", children.map((s) => tileFor(s))) : sections}
${scene.isRoot && !globeHub ? tileSection("Step inside", children.map((s) => tileFor(s))) : ""}
${scene.isRoot
    ? tileSection(`More pictures in ${world.title}`, pages.filter((s) => !children.includes(s)).map((s) => tileFor(s)), "pages")
    : [tileSection("Go deeper", children.map((s) => tileFor(s))),
      tileSection("Related pictures", siblings.map((s) => tileFor(s)))]}
${!scene.isRoot && parent ? html`<p class="back"><a href="${parent.path}">← Back to ${parent.isRoot ? world.title : parent.title}</a></p>` : ""}
${guides.length ? html`<section class="more"><h2>Guides that use this picture</h2><ul>${guides.map((g) => html`<li><a href="/learn/guides/${g.slug}">${g.heading}</a></li>`)}</ul></section>` : ""}
<p class="who">For children, parents and teachers. Free to read and listen, no sign-in.</p>
${dates(scene.published, scene.updated)}`;

  const image = pic ? {
    "@type": "ImageObject",
    contentUrl: abs(pic.files.at(-1).url),
    url: abs(pic.files.at(-1).url),
    width: pic.files.at(-1).width,
    height: pic.files.at(-1).height,
    caption: scene.image.alt,
  } : undefined;
  const clips = [
    ...(scene.audio ? [{ url: scene.audio, name: `${scene.title}: the story` }] : []),
    ...(globeHub ? [] : scene.spots.flatMap((s) => s.clips.map((c) => ({ url: c.url, name: s.title })))),
  ].map((c) => ({ "@type": "AudioObject", name: c.name, contentUrl: c.url.startsWith("/") ? abs(c.url) : c.url }));
  const common = {
    "@id": `${abs(scene.path)}#page`,
    url: abs(scene.path),
    name: scene.isRoot ? world.title : scene.title,
    description,
    inLanguage: "en",
    isPartOf: { "@id": siteLd["@id"] },
    publisher: { "@id": orgLd["@id"] },
    isAccessibleForFree: true,
    audience: ["student", "parent", "teacher"].map((role) => ({ "@type": "EducationalAudience", educationalRole: role })),
    ...(scene.published ? { datePublished: scene.published } : {}),
    ...(scene.updated ? { dateModified: scene.updated } : {}),
  };
  const main = scene.isRoot
    ? {
      "@type": "CollectionPage",
      ...common,
      ...(image ? { primaryImageOfPage: image } : {}),
      ...(clips.length ? { hasPart: clips } : {}),
      mainEntity: itemListLd((globeHub ? children : pages).map((s) => [s.title, s.path])),
    }
    : {
      "@type": ["Article", "LearningResource"],
      ...common,
      headline: shorten(scene.title, 110),
      mainEntityOfPage: abs(scene.path),
      learningResourceType: "Picture lesson with audio",
      ...(image ? { image } : {}),
      ...(clips.length ? { audio: clips } : {}),
      author: { "@id": orgLd["@id"] },
    };

  return layout({
    assets,
    title,
    description,
    path: scene.path,
    card: ctx.card,
    theme,
    graph: [breadcrumbLd(scene.isRoot ? crumbs.slice(0, 2) : crumbs), main],
    body: sheet({
      crumbs: scene.isRoot ? crumbs.slice(0, 2) : crumbs,
      heading: scene.isRoot ? world.title : scene.title,
      sub: scene.isRoot && world.tagline ? html`<p class="tag">${world.tagline}</p>` : "",
      inner,
    }),
  });
}

export function hubPage(ctx, worlds, guides) {
  const { assets, pictures, title, description } = ctx;
  const books = worlds.map((w) => {
    const root = w.scenes.get(w.rootId);
    const cover = root.image || [...w.scenes.values()].find((s) => s.hasPage && s.image)?.image;
    const count = [...w.scenes.values()].filter((s) => s.hasPage).length;
    return tile({ href: `/learn/${w.id}`, title: w.title, pic: cover ? pictures.get(cover.src) : null, note: `${w.tagline} · ${count} ${count === 1 ? "page" : "pages"}`, theme: `t-${w.id}` });
  });
  const inner = html`
<p class="lead">Wikido is a free picture encyclopedia for children. Each page is one illustration with things to discover, explained in short, plain words you can read or play aloud.</p>
<p class="cta"><a class="explore" href="/wikido">Explore the pictures in Wikido</a></p>
${tileSection("The books", books)}
${guides.length ? html`<section class="shelf" id="guides"><h2>Guides for parents and teachers</h2><ul class="guides">${guides.map((g) => html`<li><a href="/learn/guides/${g.slug}"><strong>${g.heading}</strong><span>${g.description}</span></a></li>`)}</ul></section>` : ""}
${dates(null, ctx.updated)}`;
  const crumbs = [["All books", "/learn"]];
  return layout({
    assets,
    title,
    description,
    path: "/learn",
    card: ctx.card,
    graph: [breadcrumbLd(crumbs), {
      "@type": "CollectionPage",
      "@id": `${abs("/learn")}#page`,
      url: abs("/learn"),
      name: "Wikido books",
      description,
      inLanguage: "en",
      isAccessibleForFree: true,
      isPartOf: { "@id": siteLd["@id"] },
      mainEntity: itemListLd([...worlds.map((w) => [w.title, `/learn/${w.id}`]), ...guides.map((g) => [g.heading, `/learn/guides/${g.slug}`])]),
    }],
    body: sheet({ heading: "Picture encyclopedia for children", inner }),
  });
}

export function guidePage(ctx, guide) {
  const { assets, pictures, title, description } = ctx;
  const path = `/learn/guides/${guide.slug}`;
  // a run of cards from one scene shows its picture once
  const card = ({ world, scene, spot }, i, list) => {
    const href = scene.hasPage ? `${scene.path}${spot ? `#${spot.id}` : ""}` : scene.appPath;
    const pic = scene.image && list[i - 1]?.scene !== scene ? pictures.get(scene.image.src) : null;
    return html`<li class="entry t-${world.id}">
${pic ? html`<a class="thumb" href="${href}" tabindex="-1" aria-hidden="true">${picture(pic, "", { sizes: "(max-width: 620px) 92vw, 280px" })}</a>` : ""}
<div>
<h3><a href="${href}">${spot ? spot.title : scene.title}</a></h3>
${spot ? spot.body.map((p) => html`<p>${p}</p>`) : html`<p>${scene.narration}</p>`}
${spot?.fact ? html`<p class="fact"><strong>Fun fact:</strong> ${spot.fact}</p>` : ""}
${spot ? spot.clips.map((c) => audio(c.url, `${CLIP_LABEL[c.kind]}: ${spot.title}`)) : (scene.audio ? audio(scene.audio, `Listen: ${scene.title}`) : "")}
<p class="from">From <a href="${href}">${scene.title}</a> in ${world.title}</p>
</div>
</li>`;
  };
  const crumbs = [["All books", "/learn"], [guide.heading, path]];
  const inner = html`
${guide.intro.map((p, i) => html`<p${i ? "" : raw(' class="lead"')}>${p}</p>`)}
${guide.sections.map((s) => html`<section class="shelf"><h2>${s.heading}</h2><ul class="entries">${s.items.map(card)}</ul></section>`)}
${guide.faq.length ? html`<section class="faq"><h2>Questions and answers</h2>${guide.faq.map((f) => html`<div><h3>${f.question}</h3><p>${f.answer} <a href="${f.href}">See the page</a></p></div>`)}</section>` : ""}
<p class="who">For children, parents and teachers. Free to read and listen, no sign-in.</p>
${dates(null, guide.updated)}`;
  const listed = [...new Map(guide.sections.flatMap((s) => s.items).filter((i) => i.scene.hasPage).map((i) => [i.scene.path, i.scene.title])).entries()];
  return layout({
    assets,
    title,
    description,
    path,
    card: ctx.card,
    theme: guide.theme,
    graph: [breadcrumbLd(crumbs), {
      "@type": "CollectionPage",
      "@id": `${abs(path)}#page`,
      url: abs(path),
      name: guide.heading,
      description,
      inLanguage: "en",
      isAccessibleForFree: true,
      isPartOf: { "@id": siteLd["@id"] },
      publisher: { "@id": orgLd["@id"] },
      ...(guide.updated ? { dateModified: guide.updated } : {}),
      mainEntity: itemListLd(listed.map(([p, name]) => [name, p])),
    }],
    body: sheet({ crumbs, heading: guide.heading, inner }),
  });
}

// Hosting serves this for EVERY unknown address, not only under /learn
export function notFoundPage({ assets }) {
  return layout({
    assets,
    title: `Page not found | ${ORG_NAME}`,
    description: "There is no page at this address. Go to the home page, or browse the Wikido picture books for children.",
    path: "/404",
    noindex: true,
    body: sheet({
      heading: "Page not found",
      inner: html`<p class="lead">There is no page at this address. It may have moved, or the address has a typing mistake.</p>
<p class="cta"><a class="explore" href="/">Go to the home page</a></p>
<p class="back"><a href="/learn">Browse the picture books</a> · <a href="/wikido">Open Wikido</a></p>`,
    }),
  });
}

// pick sentences [from, to) of a card body, fact or narration
export function pickAnswer(entry, part, range) {
  const source = part === "narration" ? entry.scene.narration : part === "fact" ? entry.spot?.fact : entry.spot?.body.join(" ");
  if (!source) return "";
  if (!range) return source;
  return sentences(source).slice(...range).join(" ");
}
