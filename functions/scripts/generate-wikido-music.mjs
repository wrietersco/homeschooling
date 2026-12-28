// Generates Wikido's 35 mood tracks with Lyria 4 into web/public/wikido/music/.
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
  nebula: "Birth of stars inside glowing nebulae: slowly swelling strings and warm synth clouds, rising harp harmonics, soft chimes like first light, spacious and tender, 58 BPM.",
  planets: "A dance of the planets circling the Sun: graceful slow waltz in three-four time, celesta, harp, pizzicato strings and clarinet, orbiting round and round, elegant and light, 84 BPM.",
  sun: "The golden Sun: bright warm glow of soft French horns, shimmering vibraphone and rolling harp over a steady major-key string pulse, radiant and life-giving, 76 BPM.",
  collision: "Giant space rocks and young worlds colliding, told for small children: broad cinematic strings and horns, rounded soft deep drums, big and awe-inspiring but friendly and hopeful, never frightening, no crashes, no stings, 72 BPM.",
  night: "Lying under the night sky watching the northern lights: gentle felt piano, slow glassy pads that drift like ribbons of light, a quiet solo cello, hushed and dreamy, 54 BPM.",
  rain: "Rain and passing clouds: light plucked strings and marimba like raindrops, soft piano, airy clarinet, fresh and soothing, musical notes only with no rain or thunder sound effects, 78 BPM.",
  savanna: "A wide grassy plain with giraffes and zebras at sunrise, an original new melody: gentle thumb piano, wooden xylophone, plucked harp-lute, light hand percussion, spacious, warm and swaying, 88 BPM.",
  rainforest: "Deep in a tropical rainforest: wooden marimba, pan flute, soft log drums and shakers in layered interlocking patterns, lush, green and lively but gentle, 96 BPM.",
  deepsea: "The glowing deep sea: very slow dark-blue pads, sparse glassy bell tones like tiny lights, gentle low harp, mysterious, calm and beautiful, not scary, 56 BPM.",
  turkish: "A sunny Turkish garden by the Bosphorus, secular folk instrumental: kanun, baglama saz, Turkish clarinet, ney and a soft frame drum, graceful melody, 86 BPM.",
  britain: "Green hills and old lanes of the British Isles: fiddle, tin whistle, small Celtic harp, acoustic guitar and a soft bodhran, a gentle folk air, 88 BPM.",
  eastasia: "East Asian landscape: guzheng, koto, bamboo dizi flute, a soft erhu melody and light wood block, pentatonic, clear and serene, 74 BPM.",
  village: "Morning in a Punjabi village in Pakistan: algoza double flute, sarangi, soft tumbi plucks, gentle dhol and matka clay pot rhythm, cheerful secular folk, unhurried, 90 BPM.",
  square: "A sunny European town square with a fountain and cafes: accordion, mandolin, violin, clarinet and pizzicato bass, a light strolling waltz, 100 BPM.",
  insects: "The tiny world of insects: very light quick pizzicato, toy piano, soft xylophone taps and little flute flutters, curious and delicate, 110 BPM.",
  birds: "Birds in flight: soaring flutes and violins over flowing harp arpeggios in six-eight time, airy, free and lifting, instruments only with no bird calls, 94 BPM.",
  body: "A journey inside the human body: a soft steady heartbeat-like pulse on muted low drum, warm electric piano, flowing marimba patterns, curious and reassuring, 72 BPM.",
  seed: "A seed sprouting and opening into a flower: starts with single soft piano notes, then acoustic guitar, oboe and strings slowly join, tender and growing, 70 BPM.",
  builders: "Master builders raising great buildings: stately layered strings, warm brass, steady light stone-like percussion, patterns stacking one on another, proud and admiring, 82 BPM.",
  festival: "A joyful family festival day: bright hand drums, tambourine, flute, plucked strings and bells, celebratory and dancing yet comfortable in the background, secular, 112 BPM.",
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
  if (res.status === 402) { console.error("402 payment required: stopping"); process.exit(2); }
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
