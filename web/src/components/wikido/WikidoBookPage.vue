<script setup>
// One page of the book: a scene. A picture to play find-it on, the narration,
// then a section for every spot — each with its own picture, a flap for the
// fact, and a ticket when it leads somewhere. Mounted fresh for each scene.
import { computed, onBeforeUnmount, ref, watch } from "vue";
import BookIcon from "./BookIcon.vue";
import BookFlap from "./BookFlap.vue";
import BookSticker from "./BookSticker.vue";
import { useBookReader } from "@/composables/useBookReader";
import { useWikidoProgress } from "@/lib/wikido/progress";
import {
  SHAPES, confetti, cropStyle, pickFinds, readStickers, saveSticker, sentences, tidyFact,
} from "@/lib/wikido/book";

const props = defineProps({
  topic: { type: Object, required: true },
  scene: { type: Object, required: true },
  chapter: { type: Number, default: 0 }, // 0 = not numbered
  // the pages above this one in the world, root first: [{ id, title }]
  trail: { type: Array, default: () => [] },
  // worlds a cross-topic doorway may open: { [topicId]: { title, cover } }
  topicDirectory: { type: Object, default: () => ({}) },
  covered: { type: Boolean, default: false }, // the immersive picture is open on top
});
const emit = defineEmits(["explore", "open-scene", "open-door"]);

const { markSeen } = useWikidoProgress();
const see = (spot) => markSeen(props.topic.id, `hotspot:${props.scene.id}:${spot.id}`);
markSeen(props.topic.id, `scene:${props.scene.id}`);

const reader = useBookReader();
// only its own voice: the story may be speaking over this page
const hush = () => { if (reader.active.value) reader.halt(); };
watch(() => props.covered, (covered) => { if (covered) hush(); });
onBeforeUnmount(hush);

// ── the words ────────────────────────────────────────────────────────────────
const narration = computed(() => sentences(props.scene.narration));
const narrow = Boolean(window.matchMedia?.("(max-width: 700px)")?.matches);

const childOf = (h) => (h.childSceneId && !h.childTopicId ? props.topic.scenes[h.childSceneId] || null : null);
const isCross = (h) => Boolean(h.childSceneId && h.childTopicId && h.childTopicId !== props.topic.id);

const topics = computed(() => props.scene.hotspots.map((h, i) => {
  let [shape, ratio, zoom] = SHAPES[i % SHAPES.length];
  if (shape === "band" && narrow) ratio = 16 / 10;
  const child = childOf(h);
  const childImage = child?.image?.src ? child.image : null;
  const cross = isCross(h) ? props.topicDirectory?.[h.childTopicId] || null : null;
  const fact = tidyFact(h.info?.fact);
  return {
    spot: h,
    i,
    shape,
    fact,
    title: h.info?.title || h.label,
    body: (h.info?.body || []).flatMap(sentences),
    factSentences: sentences(fact),
    child: childImage ? child : null,
    crop: cropStyle(h.x, h.y, ratio, zoom),
    art: childImage ? { src: childImage.src, whole: true } : { src: props.scene.image.src, x: h.x, y: h.y },
    door: isCross(h) ? { open: Boolean(cross), title: cross?.title || "", cover: cross?.cover || "" } : null,
  };
}));

// recordings cover title + narration, and title + body. A card's `audio` also
// speaks its fact (the immersive view shows it openly), so a card with a fact
// plays `bodyAudio` here: the secret stays under the flap.
const readPage = () => reader.read("page", [props.scene.title, ...narration.value], props.scene.audio);
const readTopic = (t) => reader.read(
  `topic:${t.i}`,
  [t.title, ...t.body],
  t.spot.info?.fact ? t.spot.bodyAudio : t.spot.audio,
);
const readFact = (t) => reader.read(`fact:${t.i}`, t.factSentences, t.spot.factAudio);

// ── find it ──────────────────────────────────────────────────────────────────
const finds = computed(() => pickFinds(props.scene));
const found = ref([]);
const misses = ref(0);
const hint = ref("");
const ripples = ref([]);
const look = ref(null);
const shapeOfPicture = ref(""); // the picture's own proportions keep spots on their objects
const next = computed(() => finds.value.find((i) => !found.value.includes(i)));
const nextSpot = computed(() => (next.value === undefined ? null : props.scene.hotspots[next.value]));
const announce = ref("");
let announceTimer = 0;
let rippleKey = 0;
function say(message) {
  announce.value = "";
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { announce.value = message; }, 30);
}
function onPicture(e) {
  const { naturalWidth: w, naturalHeight: h } = e.target;
  if (w && h) shapeOfPicture.value = `${w} / ${h}`;
}

const host = ref(null);
const burst = (x, y, n) => confetti(host.value?.closest(".wbook"), x, y, n);

function markFound(i) {
  const spot = props.scene.hotspots[i];
  found.value = [...found.value, i];
  misses.value = 0;
  see(spot);
  const r = look.value.getBoundingClientRect();
  burst(r.left + (r.width * spot.x) / 100, r.top + (r.height * spot.y) / 100);
  hint.value = `Yes! You found ${spot.label}.`;
  say(hint.value);
  if (finds.value.every((n) => found.value.includes(n))) award();
}
function guess(e) {
  const spot = nextSpot.value;
  if (!spot || !e.detail) return; // keyboard users have "Show me"
  const r = look.value.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  const dx = (spot.x / 100) * r.width - x;
  const dy = (spot.y / 100) * r.height - y;
  const key = ++rippleKey;
  ripples.value = [...ripples.value, { key, x, y }];
  setTimeout(() => { ripples.value = ripples.value.filter((p) => p.key !== key); }, 750);
  if (Math.hypot(dx, dy) <= Math.max(44, r.width * 0.13)) { markFound(next.value); return; }
  misses.value += 1;
  const way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "more to the right" : "more to the left") : (dy > 0 ? "lower down" : "higher up");
  hint.value = misses.value >= 3 ? "Look where it glows." : `Good try! Look ${way}.`;
  say(hint.value);
}
function playAgain() {
  found.value = [];
  hint.value = "";
}

// ── flaps and stickers ───────────────────────────────────────────────────────
const lifted = new Set();
const flapCount = computed(() => topics.value.filter((t) => t.fact).length);
function onFlap(t, opening) {
  if (!opening) {
    if (reader.playing(`fact:${t.i}`)) reader.halt();
    return;
  }
  see(t.spot);
  lifted.add(t.spot.id);
  if (lifted.size === flapCount.value) award();
}

const sticker = ref(readStickers()[`${props.topic.id}/${props.scene.id}`] || null);
const justWon = ref(false);
const toast = ref(false);
let toastTimer = 0;
function award() {
  if (sticker.value) return;
  const spot = props.scene.hotspots[finds.value[0] ?? 0];
  saveSticker(props.topic.id, props.scene, spot);
  sticker.value = { title: props.scene.title, img: props.scene.image.src, x: spot?.x ?? null, y: spot?.y ?? null };
  justWon.value = true;
  toast.value = true;
  burst(window.innerWidth / 2, 90, 40);
  toastTimer = setTimeout(() => { toast.value = false; }, 3200);
}
const ways = computed(() => [finds.value.length ? "find everything in the picture" : "", flapCount.value ? "lift every flap" : ""].filter(Boolean).join(" or "));

const lookCloser = (t) => { see(t.spot); emit("explore", t.spot.id); };
const enterChild = (t) => { see(t.spot); emit("open-scene", t.child.id); };
const enterWorld = (t) => { see(t.spot); emit("open-door", t.spot); };

onBeforeUnmount(() => {
  clearTimeout(announceTimer);
  clearTimeout(toastTimer);
});
</script>

<template>
  <div ref="host" class="wb-page">
    <header class="head-band">
      <nav class="where" aria-label="Where you are">
        <span v-if="chapter">Chapter {{ chapter }}: </span>
        <template v-if="trail.length">
          <template v-for="(crumb, i) in trail" :key="crumb.id">
            <button type="button" @click="emit('open-scene', crumb.id)">{{ crumb.title }}</button><span v-if="i < trail.length - 1">, </span>
          </template>
        </template>
        <span v-else>{{ topic.title }}</span>
      </nav>
      <h1 class="wb-title"><span class="s" :class="{ now: reader.at('page') === 0 }">{{ scene.title }}</span></h1>
    </header>

    <div class="body">
      <figure class="scene">
        <div class="photo">
          <button
            ref="look"
            type="button"
            class="look"
            :style="shapeOfPicture ? { aspectRatio: shapeOfPicture } : null"
            :aria-label="`${scene.image.alt} Tap to play find it.`"
            @click="guess"
          >
            <img :src="scene.image.src" alt="" @load="onPicture" />
            <span v-for="p in ripples" :key="p.key" class="ripple" :style="{ left: `${p.x}px`, top: `${p.y}px` }"></span>
            <span v-if="misses >= 3 && nextSpot" class="glow" :style="{ left: `${nextSpot.x}%`, top: `${nextSpot.y}%` }"></span>
            <span v-for="i in found" :key="i" class="found-mark" :style="{ left: `${scene.hotspots[i].x}%`, top: `${scene.hotspots[i].y}%` }"><BookIcon name="tick" /></span>
          </button>
          <button type="button" class="explore" aria-label="Explore the picture" @click="emit('explore', '')"><BookIcon name="open" /><span>Explore</span></button>
        </div>

        <div v-if="finds.length" class="game">
          <template v-if="nextSpot">
            <button type="button" class="round" aria-label="Hear the question" @click="reader.read('ask', [`Can you find: ${nextSpot.label}?`])">
              <BookIcon :name="reader.playing('ask') ? 'stop' : 'play'" />
            </button>
            <div class="ask">Can you find: {{ nextSpot.label }}?<small>{{ hint || "Tap it in the picture." }}</small></div>
          </template>
          <div v-else class="ask">You found them all!<small>Tap Explore to step inside the picture.</small></div>
          <span class="pips" role="img" :aria-label="`${found.length} of ${finds.length} found`">
            <i v-for="n in finds.length" :key="n" :class="{ on: n <= found.length }"></i>
          </span>
          <button v-if="nextSpot" type="button" class="small-btn" @click="markFound(next)">Show me</button>
          <button v-else type="button" class="small-btn" @click="playAgain">Play again</button>
        </div>
      </figure>

      <button type="button" class="read page-read" :class="{ playing: reader.playing('page') }" @click="readPage">
        <BookIcon :name="reader.playing('page') ? 'stop' : 'play'" />{{ reader.playing("page") ? "Stop" : "Read to me" }}
      </button>
      <div class="intro">
        <p v-if="narration.length" class="first"><span class="s" :class="{ now: reader.at('page') === 1 }">{{ narration[0] }}</span></p>
        <p v-if="narration.length > 1" class="more">
          <template v-for="(s, i) in narration.slice(1)" :key="i"><span class="s" :class="{ now: reader.at('page') === i + 2 }">{{ s }}</span>{{ " " }}</template>
        </p>
      </div>

      <section v-for="t in topics" :key="t.spot.id" class="topic" :class="`shape-${t.shape}`">
        <div class="holder">
          <button v-if="t.child" type="button" class="pic whole" :aria-label="`Step into ${t.child.title}`" @click="enterChild(t)">
            <span class="frame"><img :src="t.child.image.src" :alt="t.child.image.alt" loading="lazy" /></span>
          </button>
          <button v-else type="button" class="pic" :aria-label="`Look closer: ${t.spot.label}`" @click="lookCloser(t)">
            <span class="frame"><img :src="scene.image.src" :alt="t.spot.label" loading="lazy" :style="t.crop" /></span>
          </button>
        </div>
        <div class="words">
          <h2><span class="s" :class="{ now: reader.at(`topic:${t.i}`) === 0 }">{{ t.title }}</span></h2>
          <p v-if="t.body.length" class="first"><span class="s" :class="{ now: reader.at(`topic:${t.i}`) === 1 }">{{ t.body[0] }}</span></p>
          <p v-if="t.body.length > 1" class="more">
            <template v-for="(s, i) in t.body.slice(1)" :key="i"><span class="s" :class="{ now: reader.at(`topic:${t.i}`) === i + 2 }">{{ s }}</span>{{ " " }}</template>
          </p>
          <button type="button" class="read sm" :class="{ playing: reader.playing(`topic:${t.i}`) }" @click="readTopic(t)">
            <BookIcon :name="reader.playing(`topic:${t.i}`) ? 'stop' : 'play'" />{{ reader.playing(`topic:${t.i}`) ? "Stop" : "Read this" }}
          </button>
        </div>
        <div v-if="t.fact || t.child || t.door" class="after">
          <BookFlap
            v-if="t.fact"
            :index="t.i"
            :name="t.title"
            :sentences="t.factSentences"
            :art="t.art"
            :playing="reader.playing(`fact:${t.i}`)"
            :highlight="reader.at(`fact:${t.i}`)"
            @toggle="(opening) => onFlap(t, opening)"
            @hear="readFact(t)"
          />
          <button v-if="t.child" type="button" class="ticket" @click="enterChild(t)">
            <img :src="t.child.image.src" alt="" loading="lazy" /><span>Step into<b>{{ t.child.title }}</b></span>
          </button>
          <button v-else-if="t.door" type="button" class="ticket" :disabled="!t.door.open" @click="enterWorld(t)">
            <img v-if="t.door.cover" :src="t.door.cover" alt="" loading="lazy" />
            <span v-if="t.door.open">Step into<b>{{ t.door.title }}</b></span>
            <span v-else><b>That world isn't open yet</b>Check the contents later!</span>
          </button>
        </div>
      </section>

      <div v-if="sticker || ways" class="prize">
        <template v-if="sticker">
          <BookSticker :class="{ new: justWon }" :topic-id="topic.id" v-bind="sticker" />
          <div><b>This sticker is yours!</b>Look for it on the Contents page.</div>
        </template>
        <template v-else>
          <span class="slot"></span>
          <div><b>A sticker is waiting</b>To get it, {{ ways }}.</div>
        </template>
      </div>
    </div>

    <div v-if="toast && sticker" class="toast" role="status">
      <BookSticker :topic-id="topic.id" v-bind="sticker" /><span>You got a sticker!</span>
    </div>
    <div class="sr" aria-live="polite">{{ announce }}</div>
  </div>
</template>
