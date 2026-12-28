// The public page for parents at /free-encyclopedia-for-kids: what Wikido gives
// free and what a family package adds. Same rules as the /learn pages: no inline
// script or style, readable without JavaScript.
import { html } from "./safe.mjs";
import { AI_NOTICE, ORG_NAME, SITE_NAME } from "./config.mjs";
import { abs, breadcrumbLd, layout, orgLd, picture, siteLd, tile } from "./render.mjs";
import { withoutAppOnly } from "./lead.mjs";
import { familyBenefits, packageNote, wikidoComparison } from "../../src/lib/packageCopy.js";
import { LANDING_PATH, statFigures } from "../../src/lib/wikido/showcase.js";

export { LANDING_PATH };

export const LANDING_TITLE = `Free Kids' Encyclopedia with Audio for Homeschooling | ${SITE_NAME}`;
export const LANDING_DESCRIPTION = "A free online encyclopedia for your homeschool: big pictures to tap and hear, for children aged about five and up. No account needed.";

export const LANDING_FAQ = [
  ["Is Wikido really free?", "Yes. You can open it, read it and listen to it without paying. Family packages are a separate, paid part of Dar-al-Hikmah for planning and teaching at home."],
  ["Do we need an account or an app?", "No account. Wikido opens in a web browser on a phone, tablet or computer."],
  ["What age is it for?", "About five and up. A younger child may enjoy it with you beside them, listening and pointing at the pictures."],
  ["Is my child's progress saved?", "Stickers and discoveries are saved in the browser on that device. They do not move to another device, and clearing the browser's data removes them."],
  ["How are the pictures and voices made?", `${AI_NOTICE} Please check facts that matter with a second source.`],
  ["What does a family package add?", `A curriculum built around each child, prepared activities with worked examples and parent guidance, a family planner with progress records, Guide for your questions, the Explore learning companion, Phonics and Games. ${packageNote}`],
];

// the pictures the page leads with, best first; any other picture will do
const WANTED = {
  hero: ["living-things/living-things-overview", "animals/animal-kingdom-overview", "planet-earth/coral-reef"],
  read: ["animals/pets-and-friends-overview", "animals/animal-kingdom-overview"],
  story: ["planet-earth/aurora-magic", "planet-earth/earth-overview"],
  step: ["our-earth/inside-cappadocia-cave-home", "living-things/inside-a-bone"],
  stickers: ["animals/rabbit-warren-life", "life-cycles/life-cycles-overview"],
  music: ["planet-earth/coral-reef", "planet-earth/forest-ecosystem"],
  share: ["astronomy/astronomy-overview", "astronomy/solar-system-overview"],
};

function choosePictures(worlds, pictures) {
  const all = worlds.flatMap((w) => [...w.scenes.values()]
    .filter((s) => s.image && pictures.get(s.image.src))
    .map((s) => ({ key: `${w.id}/${s.id}`, world: w, scene: s })));
  const used = new Set();
  const take = (entry) => {
    if (!entry) return null;
    used.add(entry.scene.image.src);
    return { pic: pictures.get(entry.scene.image.src), alt: entry.scene.image.alt };
  };
  const chosen = {};
  for (const [slot, keys] of Object.entries(WANTED)) {
    const wanted = keys.map((k) => all.find((e) => e.key === k && !used.has(e.scene.image.src))).find(Boolean);
    chosen[slot] = take(wanted || all.find((e) => !used.has(e.scene.image.src)) || all[0]);
  }
  const lens = all.find((e) => e.scene.perspectiveOf && !used.has(e.scene.image.src));
  chosen.lens = take(lens);
  return chosen;
}

// What is free, each only when the published worlds really have it.
function freeFeatures(worlds, chosen) {
  const globe = worlds.some((w) => w.view === "globe");
  const main = [
    { title: "Read to me", text: "Each page is one big picture with short, plain words. A tap plays them aloud, so a child who is still learning to read can follow on their own.", shot: chosen.read },
    { title: "Story mode", text: "The picture fills the screen, moves in on one discovery after another and lights up the words as they are spoken.", shot: chosen.story },
    { title: "Step inside", text: "Some spots are doorways. Tap one to go into the picture and find a new scene with more to discover.", shot: chosen.step },
  ];
  const more = [
    globe && { title: "A 3D globe to spin", text: "Turn the Earth, zoom in and tap the glowing places to visit them.", globe: true },
    chosen.lens && { title: "Look at it another way", text: "Some places can be seen from different sides, such as their history, food or buildings.", shot: chosen.lens },
    { title: "Stickers and discoveries", text: "Find everything in a picture or lift every flap to win its sticker. Progress stays on this device.", shot: chosen.stickers },
    { title: "Quiet music", text: "Soft instrumental music matches the page. Turn it down or off at any time.", shot: chosen.music },
    { title: "Share a page", text: "Copy a link to a picture or a story and send it to family or a teacher.", shot: chosen.share },
  ].filter(Boolean);
  return { main, more };
}

const GLOBE = "/wikido/globe-cover.webp";

const shotImage = (f, sizes) => (f.globe
  ? html`<img src="${GLOBE}" width="1050" height="450" alt="The Wikido globe showing the continents in different colours" loading="lazy" decoding="async">`
  : f.shot ? picture(f.shot.pic, f.shot.alt, { sizes }) : "");

const buttons = (packagesHref, packagesText) => html`<p class="actions"><a class="explore" href="/wikido">Open Wikido free</a> <a class="quiet" href="${packagesHref}">${packagesText}</a></p>`;

const yesNo = (v) => (v ? html`<td class="yes">Yes</td>` : html`<td class="no">No</td>`);

export function landingPage(ctx, worlds, stats) {
  const { assets, pictures, title, description } = ctx;
  const chosen = choosePictures(worlds, pictures);
  const { main, more } = freeFeatures(worlds, chosen);
  const figures = statFigures(stats);
  const crumbs = [[ORG_NAME, "/"], ["Free encyclopedia for kids", LANDING_PATH]];

  const tiles = worlds.map((w) => {
    const root = w.scenes.get(w.rootId);
    const cover = root.image || [...w.scenes.values()].find((s) => s.hasPage && s.image)?.image;
    return tile({ href: `/learn/${w.id}`, title: w.title, pic: cover ? pictures.get(cover.src) : null, note: withoutAppOnly(w.tagline), theme: `t-${w.id}` });
  });

  const benefits = (heading, list) => html`<div><h3>${heading}</h3><dl>${list.map((b) => html`<dt>${b.title}</dt><dd>${b.text}</dd>`)}</dl></div>`;

  const body = html`<article class="sheet">
<header class="hero">
<div class="hero-words">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">${ORG_NAME}</a></li><li aria-current="page">${crumbs[1][0]}</li></ol></nav>
<h1>A free encyclopedia your child can listen to</h1>
<p class="lead">Wikido is a picture encyclopedia for children aged about five and up. Each page is one large illustration with things to tap, explained in short, plain words that can be read aloud. No account and no sign-in.</p>
${buttons("#packages", "See family packages")}
</div>
${chosen.hero ? html`<figure class="hero-picture">${picture(chosen.hero.pic, chosen.hero.alt, { sizes: "(max-width: 900px) 94vw, 600px", eager: true })}<figcaption>A page from Wikido. AI-generated illustration.</figcaption></figure>` : ""}
</header>
${figures.length ? html`<section class="numbers" aria-labelledby="numbers-h"><h2 id="numbers-h">Inside Wikido today</h2><ul>${figures.map((f) => html`<li><strong>${f.value}</strong> <span>${f.label}</span></li>`)}</ul></section>` : ""}
<div class="body">
<section aria-labelledby="free-h">
<h2 id="free-h">What your child gets free</h2>
<ul class="rows">${main.map((f) => html`<li><div class="frame">${shotImage(f, "(max-width: 760px) 94vw, 560px")}</div><div><h3>${f.title}</h3><p>${f.text}</p></div></li>`)}</ul>
<ul class="also">${more.map((f) => html`<li><div class="frame">${shotImage(f, "(max-width: 620px) 94vw, 340px")}</div><h3>${f.title}</h3><p>${f.text}</p></li>`)}</ul>
</section>
<section class="shelf" aria-labelledby="worlds-h">
<h2 id="worlds-h">The worlds your child can open</h2>
<ul class="tiles">${tiles}</ul>
<p class="back"><a href="/learn">Read every book as plain pages</a> · <a href="/learn#guides">Guides for parents and teachers</a></p>
</section>
<section class="packages" id="packages" aria-labelledby="packages-h">
<h2 id="packages-h">What a family package adds</h2>
<p>Wikido is for looking and wondering. A family package is for teaching: it helps you plan what each child learns and gives you the activities to do it with.</p>
<table>
<caption>Free Wikido compared with a family package</caption>
<thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Family package</th></tr></thead>
<tbody>${wikidoComparison.map((r) => html`<tr><th scope="row">${r.label}</th>${yesNo(r.free)}${yesNo(r.pack)}</tr>`)}</tbody>
</table>
<div class="benefits">${benefits("For parents", familyBenefits.parents)}${benefits("For children", familyBenefits.children)}</div>
<p>${packageNote}</p>
<p class="actions"><a class="quiet" href="/subscription">Sign in to see packages and prices</a></p>
</section>
<section class="faq" aria-labelledby="faq-h">
<h2 id="faq-h">Questions parents ask</h2>
${LANDING_FAQ.map(([q, a]) => html`<div><h3>${q}</h3><p>${a}</p></div>`)}
</section>
<section class="closing" aria-labelledby="closing-h">
<h2 id="closing-h">Open a picture together tonight</h2>
<p>Pick a world, tap something that catches your child's eye and talk about what you find.</p>
${buttons("/subscription", "See family packages")}
</section>
</div>
</article>`;

  const hero = chosen.hero?.pic.files.at(-1);
  return layout({
    assets,
    title,
    description,
    path: LANDING_PATH,
    card: ctx.card,
    theme: "landing",
    graph: [
      breadcrumbLd(crumbs),
      {
        "@type": "WebPage",
        "@id": `${abs(LANDING_PATH)}#page`,
        url: abs(LANDING_PATH),
        name: title,
        description,
        inLanguage: "en",
        isPartOf: { "@id": siteLd["@id"] },
        publisher: { "@id": orgLd["@id"] },
        ...(hero ? { primaryImageOfPage: { "@type": "ImageObject", url: abs(hero.url), width: hero.width, height: hero.height, caption: chosen.hero.alt } } : {}),
        ...(ctx.updated ? { dateModified: ctx.updated } : {}),
      },
      {
        "@type": "FAQPage",
        "@id": `${abs(LANDING_PATH)}#faq`,
        mainEntity: LANDING_FAQ.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
      },
    ],
    body,
  });
}
