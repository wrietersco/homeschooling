// Generates Wikido's 15 mood tracks with Lyria 4 into web/public/wikido/music/.
// Paid API: about $0.10 per track. Existing files are kept; pass mood ids to
// (re)make only those, e.g.
//   GEMINI_API_KEY=… node functions/scripts/generate-wikido-music.mjs ocean --force
// Files are saved exactly as returned, to keep Google's SynthID/C2PA marks.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../../web/public/wikido/music");

const STYLE =
  "Instrumental only, absolutely no vocals, no singing, no choir, no spoken words. " +
  "Background music for a children's picture encyclopedia that plays quietly under a narrator: " +
  "warm, gentle, uncluttered, steady dynamics, no sudden loud hits, loops comfortably. About 90 seconds long.";

const PROMPTS = {
  wonder: "Sense of wonder and curiosity: soft celesta, harp arpeggios, warm strings, slowly opening, hopeful, 80 BPM.",
  space: "Outer space: vast slow ambient synth pads, shimmering glass tones, distant soft piano, weightless and awe-filled, 60 BPM.",
  ocean: "Underwater and flowing water: rippling harp and marimba, soft mallets, deep warm pads, rolling like gentle waves, 72 BPM.",
  forest: "A sunny forest and growing garden: acoustic guitar, wooden flute, light kalimba, fresh and calm, 84 BPM.",
  animals: "Playful animals: bouncy pizzicato strings, clarinet, bassoon and xylophone, cheerful and a little funny, 104 BPM.",
  desert: "Desert journey: oud, ney flute, soft frame drum, warm wide horizon, unhurried camel-walk rhythm, 76 BPM.",
  mountains: "High mountains of the Karakoram: rubab, bamboo flute, broad French horns and strings, majestic and open, 70 BPM.",
  ice: "Snow, glaciers and polar lights: crystalline bells, glockenspiel, airy strings, cool, quiet and sparkling, 66 BPM.",
  power: "The power of the earth, storms and volcanoes: low strings ostinato, soft timpani rolls, building tension that stays gentle and never frightening, 90 BPM.",
  history: "Ancient civilisations and old castles: lute, hand drum, low flute, strings in an old modal scale, mysterious and noble, 78 BPM.",
  serene: "A peaceful sacred courtyard: soft santoor, ney flute, warm sustained pads, very still, reverent and spacious, 56 BPM.",
  city: "A lively friendly town, bazaar and family food: tabla, acoustic guitar, accordion and light percussion, sunny and busy, 100 BPM.",
  discovery: "Scientific discovery inside living things and laboratories: light pulsing marimba, pizzicato, soft electronic blips, clever and inquisitive, 96 BPM.",
  machines: "Inventions, tools and machines at work: ticking woodblocks, staccato strings, vibraphone, rhythmic like friendly gears, 108 BPM.",
  courage: "Courage, service and a proud nation: warm brass, snare played with brushes, noble strings melody, dignified and uplifting, not warlike, 88 BPM.",
};

async function generate(id) {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Api-Revision": "2026-05-20",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({ model: "lyria-4", input: `${PROMPTS[id]} ${STYLE}` }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 500)}`);
  const json = await res.json();
  const audio = (json.steps || []).filter((s) => s.type === "model_output")
    .flatMap((s) => s.content || []).find((c) => c.type === "audio");
  if (!audio?.data) throw new Error(`no audio: ${JSON.stringify(json).slice(0, 500)}`);
  if (audio.mime_type && audio.mime_type !== "audio/mpeg") throw new Error(`unexpected type ${audio.mime_type}`);
  const bytes = Buffer.from(audio.data, "base64");
  writeFileSync(resolve(OUT, `${id}.mp3`), bytes);
  console.log(id, `${(bytes.length / 1e6).toFixed(2)} MB`);
}

if (!process.env.GEMINI_API_KEY) throw new Error("Set GEMINI_API_KEY");
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2);
const force = args.includes("--force");
const named = args.filter((a) => a !== "--force");
for (const id of named) if (!PROMPTS[id]) throw new Error(`unknown mood ${id}`);
const todo = (named.length ? named : Object.keys(PROMPTS))
  .filter((id) => force || !existsSync(resolve(OUT, `${id}.mp3`)));

const failed = [];
for (let i = 0; i < todo.length; i += 3) {
  await Promise.all(todo.slice(i, i + 3).map((id) => generate(id).catch((e) => { failed.push(id); console.error(id, e.message); })));
}
if (failed.length) { console.error("failed:", failed.join(" ")); process.exit(1); }
