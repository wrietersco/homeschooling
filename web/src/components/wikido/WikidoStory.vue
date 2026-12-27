<script setup>
// Story mode: the chapter plays full screen. The picture drifts, then closes in
// on each spot while it is told, with the words lit a phrase at a time. A
// recording is used where there is one; otherwise the app's voice.
//
// On a globe world it is a trip round the world: the real 3D Earth flies to each
// place and tells it, then dissolves into the pictures inside, then comes back.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import BookIcon from "./BookIcon.vue";
import BookModeSwitch from "./BookModeSwitch.vue";
import WikidoGlobe from "./WikidoGlobe.vue";
import { useSpeech } from "@/composables/useSpeech";
import { useWikidoProgress } from "@/lib/wikido/progress";
import { resolveWikidoAudioUrl } from "@/lib/wikido/audio";
import {
  FLIGHT_ZOOM, LANDING_ZOOM, camera, captionAt, captionParts, globeStory, readingSeconds, storyAudio, storyBeats,
} from "@/lib/wikido/story";

const props = defineProps({
  topic: { type: Object, required: true },
  sceneId: { type: String, required: true }, // the page it starts on (and follows)
  chapter: { type: String, default: "" },
});
const emit = defineEmits(["page", "close", "talking", "share"]);

const { speak, stop, speakingId, loadingId, prefetch } = useSpeech();
const { markSeen } = useWikidoProgress();

const isGlobe = computed(() => props.topic.view === "globe");
const trip = computed(() => (isGlobe.value ? globeStory(props.topic) : null));
const beats = computed(() => trip.value?.beats || storyBeats(props.topic));
const places = computed(() => trip.value?.places || []);
// the pictures, in telling order (a globe's own legs are not pictures)
const pages = computed(() => beats.value.filter((b) => b.k === 0 && !b.globe)
  .map((b) => ({ ...props.topic.scenes[b.sceneId], n: b.n, place: b.place })));
const firstOf = (sceneId) => Math.max(0, beats.value.findIndex((b) => b.sceneId === sceneId));
const placeStart = (place) => beats.value.findIndex((b) => b.globe && b.place === place);

const at = ref(0);
const beat = computed(() => beats.value[at.value] || beats.value[0]);
const scene = computed(() => props.topic.scenes[beat.value.sceneId]);
const inPicture = computed(() => beats.value.filter((b) => b.n === beat.value.n).length);
const onGlobe = computed(() => Boolean(beat.value.globe));
const place = computed(() => places.value[beat.value.place] || null);
// on a globe the strip holds the pictures of the place being visited
const strip = computed(() => (isGlobe.value ? pages.value.filter((p) => p.place === beat.value.place) : pages.value));
const where = computed(() => {
  if (!isGlobe.value) return `${props.chapter || props.topic.title}, picture ${beat.value.n + 1} of ${pages.value.length}`;
  if (!place.value) return "A trip round the world";
  if (onGlobe.value) return `${place.value.continent}: place ${beat.value.place + 1} of ${places.value.length}`;
  return `${place.value.spot.label}, picture ${strip.value.findIndex((p) => p.n === beat.value.n) + 1} of ${strip.value.length}`;
});
const heading = computed(() => (onGlobe.value ? beat.value.spot?.label || props.topic.title : scene.value.title));
const hasNextPlace = computed(() => isGlobe.value && beat.value.place < places.value.length - 1);
const paused = ref(false);
const card = ref(""); // "" | "next" | "end"
const parts = ref([]);
const caption = ref({ k: -1, word: -1 });
const words = computed(() => (parts.value[caption.value.k] || "").split(/\s+/).filter(Boolean));
const done = ref(0); // share of the current beat that has been told

const root = ref(null);
const art = ref(null);
const film = ref(null);
const chips = ref(null);
const globe = ref(null);
const hub = computed(() => props.topic.scenes[props.topic.rootSceneId]);
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// fly the Earth to the place this beat tells (the whole Earth for the welcome)
function fly(b) {
  const to = b.spot
    ? { lat: +b.spot.lat, lng: +b.spot.lng, zoom: FLIGHT_ZOOM[b.spot.level] || 3 }
    : { lat: 22, lng: 70, zoom: 1 };
  globe.value?.flyTo(to, reduced() || paused.value ? 0 : 2.4);
  globe.value?.holdFlight(paused.value);
}

// ── the camera ───────────────────────────────────────────────────────────────
const screen = () => ({ W: art.value?.clientWidth || window.innerWidth, H: art.value?.clientHeight || window.innerHeight });
function move(img, b, seconds) {
  const { W, H } = screen();
  const size = { W, H, w: img.naturalWidth || 1600, h: img.naturalHeight || 900 };
  const tall = H > W;
  if (b.spot) {
    img.style.transition = "transform 1.6s cubic-bezier(.45,0,.2,1),opacity .9s";
    img.style.transform = camera({ ...size, x: b.spot.x ?? 50, y: b.spot.y ?? 50, zoom: tall ? 1.15 : 1.75 });
    return;
  }
  // the whole picture drifts: across on a tall phone, slowly inwards on a wide screen
  img.style.transition = "none";
  img.style.transform = camera({ ...size, x: tall ? 12 : 50, zoom: 1 });
  img.getBoundingClientRect();
  img.style.transition = `transform ${seconds}s linear,opacity .9s`;
  img.style.transform = camera({ ...size, x: tall ? 88 : 50, zoom: tall ? 1 : 1.14 });
}
function show(b, seconds) {
  const stage = art.value;
  if (!stage) return;
  let img = stage.lastElementChild;
  if (img?.dataset.scene === b.sceneId) {
    if (img.complete) move(img, b, seconds);
    return;
  }
  const old = [...stage.children];
  const picture = props.topic.scenes[b.sceneId].image;
  img = document.createElement("img");
  img.dataset.scene = b.sceneId;
  img.alt = picture.alt || "";
  img.style.opacity = "0";
  img.onload = () => {
    img.style.transition = "none";
    img.style.transform = camera({ ...screen(), w: img.naturalWidth || 1600, h: img.naturalHeight || 900 });
    img.getBoundingClientRect();
    move(img, b, seconds);
    img.style.opacity = "1";
    later(() => old.forEach((o) => o.remove()), 900);
  };
  img.src = picture.src;
  stage.append(img);
}
// hold the camera where it is while paused
function freeze() {
  const img = art.value?.lastElementChild;
  if (!img) return;
  const now = getComputedStyle(img).transform;
  img.style.transition = "none";
  img.style.transform = now;
}

// ── telling one beat ─────────────────────────────────────────────────────────
let token = 0;
let frame = 0;
const timers = new Set();
function later(fn, ms) {
  const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
  timers.add(id);
  return id;
}
let audio = null;
let voiced = false; // true while this beat is told by the app's voice
let recorded = false;

function silence() {
  token += 1;
  cancelAnimationFrame(frame);
  timers.forEach(clearTimeout);
  timers.clear();
  if (audio) {
    audio.onended = audio.onerror = audio.ontimeupdate = null;
    audio.pause();
  }
  if (voiced) { voiced = false; stop(); }
  recorded = false;
}

function paint(k, word, share) {
  caption.value = { k, word };
  done.value = Math.min(1, share);
}

function finished(mine) {
  later(() => { if (mine === token && !paused.value) go(at.value + 1); }, 700);
}

function playRecording(b, mine) {
  recorded = true;
  audio = storyAudio();
  audio.src = resolveWikidoAudioUrl(b.audio);
  const follow = () => {
    if (mine !== token) return;
    if (audio.duration) {
      const fraction = audio.currentTime / audio.duration;
      const { k, word } = captionAt(parts.value, fraction);
      paint(k, word, fraction);
    }
    frame = requestAnimationFrame(follow);
  };
  audio.ontimeupdate = null;
  audio.onended = () => {
    if (mine !== token) return;
    cancelAnimationFrame(frame);
    const { k, word } = captionAt(parts.value, 1);
    paint(k, word, 1);
    finished(mine);
  };
  const fallBack = () => {
    if (mine !== token || !recorded) return;
    recorded = false;
    audio.onended = audio.onerror = null;
    cancelAnimationFrame(frame);
    tell(0, mine);
  };
  audio.onerror = fallBack;
  paint(0, 0, 0);
  if (paused.value) return;
  resumeRecording(mine, fallBack);
  follow();
}
function resumeRecording(mine, fallBack) {
  Promise.resolve(audio.play()).catch((e) => {
    if (mine !== token) return;
    // a shared link opens with no tap yet: wait for one instead of giving up on the recording
    if (e?.name === "NotAllowedError") pause();
    else if (e?.name !== "AbortError") fallBack?.();
  });
}

// the app's voice, one caption at a time; never faster than a child can read
function tell(k, mine) {
  if (mine !== token || paused.value) return;
  const text = parts.value[k];
  if (text === undefined) { finished(mine); return; }
  voiced = true;
  const id = `wikido-story:${mine}:${k}`;
  const lengths = parts.value.map((p) => p.length);
  const total = lengths.reduce((n, l) => n + l, 0) || 1;
  const before = lengths.slice(0, k).reduce((n, l) => n + l, 0);
  const count = text.split(/\s+/).length;
  const seconds = readingSeconds(text);
  let ended = false;
  let clock = 0;
  paint(k, 0, before / total);
  speak(text, "en", { id, contentKind: "story", onEnd: () => { ended = true; } });
  if (parts.value[k + 1]) prefetch?.(parts.value[k + 1], "en", { contentKind: "story" });
  let last = performance.now();
  const follow = () => {
    if (mine !== token || paused.value) return;
    const now = performance.now();
    if (loadingId.value !== id) clock += Math.max(0, now - last) / 1000; // the voice may still be on its way
    last = now;
    const share = Math.min(1, clock / seconds);
    paint(k, Math.min(count - 1, Math.floor(share * count)), (before + share * text.length) / total);
    // a voice that never reports its end must not stop the story
    if ((ended && clock >= seconds * 0.8) || clock >= seconds * 3 + 4) { tell(k + 1, mine); return; }
    frame = requestAnimationFrame(follow);
  };
  follow();
}

function start(b, mine) {
  parts.value = captionParts(b);
  caption.value = { k: -1, word: -1 };
  done.value = 0;
  const seconds = readingSeconds(parts.value.join(" "));
  if (b.globe) fly(b);
  else show(b, seconds + 2);
  markSeen(props.topic.id, `scene:${b.sceneId}`);
  if (b.spot) markSeen(props.topic.id, `hotspot:${b.sceneId}:${b.spot.id}`);
  if (b.audio) playRecording(b, mine);
  else if (paused.value) paint(0, -1, 0);
  else tell(0, mine);
}

/** Jump to a beat. `announce` shows the "Next picture" card when the picture changes. */
function go(to, { announce = true } = {}) {
  silence();
  if (to >= beats.value.length) {
    at.value = beats.value.length - 1;
    card.value = "end";
    parts.value = [];
    return;
  }
  const from = beat.value;
  at.value = Math.max(0, to);
  const b = beat.value;
  const mine = token;
  // coming down from the Earth: the last place's picture must not show through
  if (from.globe && !b.globe) art.value?.replaceChildren();
  // between the Earth and a picture the dissolve is the announcement
  if (announce && b.k === 0 && b.n !== from.n && !b.globe && !from.globe) {
    card.value = "next";
    parts.value = [];
    done.value = 0;
    show(b, 1);
    later(() => { if (mine === token) { card.value = ""; start(b, mine); } }, 1700);
    return;
  }
  card.value = "";
  start(b, mine);
}

// ── play and pause ───────────────────────────────────────────────────────────
function pause() {
  if (paused.value) return;
  paused.value = true;
  cancelAnimationFrame(frame);
  audio?.pause();
  if (voiced) stop();
  globe.value?.holdFlight(true);
  freeze();
}
function play() {
  if (!paused.value) return;
  paused.value = false;
  globe.value?.holdFlight(false);
  const mine = token;
  if (card.value === "next") { go(at.value, { announce: false }); return; }
  if (recorded && audio && !audio.ended) {
    resumeRecording(mine);
    const follow = () => {
      if (mine !== token || paused.value) return;
      if (audio.duration) {
        const fraction = audio.currentTime / audio.duration;
        const { k, word } = captionAt(parts.value, fraction);
        paint(k, word, fraction);
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    carryOn();
  } else if (recorded) {
    go(at.value + 1);
  } else {
    carryOn();
    tell(Math.max(0, caption.value.k), mine);
  }
}
// the picture's camera moves again (the Earth's flight resumes by itself)
function carryOn() {
  if (!onGlobe.value) move(art.value.lastElementChild, beat.value, readingSeconds(parts.value.join(" ")));
}
const toggle = () => (paused.value ? play() : pause());
function visit(p) {
  paused.value = false;
  go(placeStart(p), { announce: false });
}
function nextPlace() {
  if (hasNextPlace.value) visit(beat.value.place + 1);
  else go(beats.value.length);
}
function again() {
  paused.value = false;
  go(0, { announce: false });
}

// ── around the story ─────────────────────────────────────────────────────────
// leaving lands on the picture reached, or on the Earth facing the place reached
function close() {
  const { sceneId, spot } = beat.value;
  if (onGlobe.value && spot) emit("close", sceneId, { lat: +spot.lat, lng: +spot.lng, zoom: LANDING_ZOOM[spot.level] || 1 });
  else emit("close", sceneId);
}
function centre(strip, current) {
  if (current) strip.scrollTo?.({ left: current.offsetLeft - strip.clientWidth / 2, behavior: "smooth" });
}
function showCurrent() {
  nextTick(() => {
    if (film.value) centre(film.value, film.value.querySelector('[aria-current="true"]'));
    if (chips.value) centre(chips.value, chips.value.querySelector('[aria-current="true"]'));
  });
}
watch(() => beat.value.sceneId, (sceneId) => emit("page", sceneId));
watch(() => beat.value.n, showCurrent);
// Back/Forward (or a link) moved the page under the story
watch(() => props.sceneId, (sceneId) => { if (sceneId !== beat.value.sceneId) go(firstOf(sceneId), { announce: false }); });

// keep the screen awake while it plays
let lock = null;
const playing = computed(() => !paused.value && card.value !== "end");
async function keepAwake() {
  if (!playing.value || document.hidden) { lock?.release?.().catch?.(() => {}); lock = null; return; }
  if (lock || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener?.("release", () => { lock = null; });
  } catch { lock = null; }
}
watch(playing, (value) => { emit("talking", value); keepAwake(); });
function onVisibility() {
  if (document.hidden) pause();
  keepAwake();
}
function onKey(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape") close();
  else if (e.key === "ArrowRight") go(at.value + 1);
  else if (e.key === "ArrowLeft") go(at.value - 1);
  else if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); toggle(); }
}
function onResize() {
  const img = art.value?.lastElementChild;
  if (img?.complete) move(img, beat.value, 2);
}

onMounted(() => {
  stop(); // whatever else was speaking hushes
  // without a tap on this page yet, browsers refuse to speak: wait for one
  paused.value = navigator.userActivation ? !navigator.userActivation.hasBeenActive : false;
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  root.value?.focus?.({ preventScroll: true });
  go(firstOf(props.sceneId), { announce: false });
  showCurrent();
  emit("talking", playing.value);
  keepAwake();
});
onBeforeUnmount(() => {
  silence();
  window.removeEventListener("keydown", onKey);
  window.removeEventListener("resize", onResize);
  document.removeEventListener("visibilitychange", onVisibility);
  lock?.release?.().catch?.(() => {});
  lock = null;
  emit("talking", false);
});

defineExpose({ go, pause, play });
</script>

<template>
  <div ref="root" class="st" role="dialog" aria-label="Story mode" tabindex="-1">
    <div ref="art" class="st-art" @click="toggle"></div>
    <div v-if="isGlobe" class="st-earth" :class="{ on: onGlobe }" aria-hidden="true" inert @click="toggle">
      <div class="st-planet">
        <WikidoGlobe ref="globe" stage :topic="topic" :scene="hub" :focus-id="onGlobe && beat.spot ? beat.spot.id : ''" />
      </div>
    </div>
    <div class="st-shade"></div>

    <div class="st-top">
      <div class="st-segs" aria-hidden="true">
        <i v-for="k in inPicture" :key="k"><b :style="{ width: `${(k - 1 < beat.k ? 1 : k - 1 === beat.k ? done : 0) * 100}%` }"></b></i>
      </div>
      <div class="st-row">
        <div class="st-name">
          <small>{{ where }}</small>
          <h2>{{ heading }}</h2>
        </div>
        <BookModeSwitch mode="story" :explore="isGlobe" @pick="(m) => m === 'read' && close()" />
        <div class="st-tools">
          <slot name="tools" />
          <button type="button" class="st-round" aria-label="Copy link to this story" title="Copy link" @click="emit('share')">
            <span class="material-symbols-rounded" aria-hidden="true">share</span>
          </button>
        </div>
      </div>
      <p class="st-chip" :class="{ on: beat.spot && !card && !onGlobe }">{{ beat.spot?.label }}</p>
    </div>

    <div class="st-bot">
      <p class="st-cap">
        <span v-if="words.length">
          <template v-for="(w, i) in words" :key="`${caption.k}:${i}`"><span :class="{ said: i < caption.word, now: i === caption.word }">{{ w }}</span>{{ " " }}</template>
        </span>
      </p>
      <div class="st-ctl">
        <button type="button" aria-label="Back" @click="go(at - 1)"><BookIcon name="skipBack" /></button>
        <button type="button" class="big" :aria-label="paused ? 'Play' : 'Pause'" @click="toggle"><BookIcon :name="paused ? 'triangle' : 'pause'" /></button>
        <button type="button" aria-label="Skip" @click="go(at + 1)"><BookIcon name="skip" /></button>
        <button v-if="isGlobe" type="button" class="st-next" :disabled="!places.length" @click="nextPlace">
          {{ hasNextPlace ? "Next place" : "Finish" }}<BookIcon name="next" />
        </button>
      </div>
      <nav v-if="isGlobe" ref="chips" class="st-places" aria-label="Choose a place">
        <template v-for="(p, i) in places" :key="p.spot.id">
          <span v-if="i === 0 || places[i - 1].continent !== p.continent" class="st-continent">{{ p.continent }}</span>
          <button type="button" :aria-current="i === beat.place" @click="visit(i)">
            <img v-if="p.image" :src="p.image" alt="" loading="lazy" />{{ p.spot.label }}
          </button>
        </template>
      </nav>
      <div v-if="!isGlobe || strip.length" ref="film" class="st-film">
        <button v-for="p in strip" :key="p.id" type="button" :aria-label="p.title" :aria-current="p.n === beat.n" @click="paused = false; go(firstOf(p.id), { announce: false })">
          <img :src="p.image.src" alt="" loading="lazy" />
        </button>
      </div>
    </div>

    <div class="st-card" :class="{ on: card }">
      <template v-if="card === 'next'"><small>Next picture</small><h2>{{ heading }}</h2></template>
      <template v-else-if="card === 'end'">
        <small>{{ topic.title }}</small><h2>The end</h2>
        <button type="button" @click="again">Watch again</button>
        <button type="button" @click="close">{{ isGlobe ? "Explore the Earth" : "Read the book" }}</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.st { position: absolute; inset: 0; overflow: hidden; background: #08040f; color: #fff; font-family: "Literata Variable", Georgia, serif; user-select: none; outline: none; }
.st :deep(svg.ic) { width: 24px; height: 24px; fill: currentColor; flex: none; }
.st-art { position: absolute; inset: 0; overflow: hidden; cursor: pointer; }
.st-art :deep(img) { position: absolute; left: 0; top: 0; max-width: none; transform-origin: 0 0; will-change: transform, opacity; transition: opacity .9s; }
.st-shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(#08040fcc, transparent 20%, transparent 55%, #08040fee 88%); }
.st-top { position: absolute; left: 0; right: 0; top: 0; padding: 12px clamp(12px, 3vw, 32px); }
.st-segs { display: flex; gap: 5px; }
.st-segs i { flex: 1; height: 6px; border-radius: 9px; background: rgba(255, 255, 255, .28); overflow: hidden; }
.st-segs b { display: block; height: 100%; background: #ffc94d; }
.st-row { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
.st-name { margin-right: auto; min-width: 0; text-shadow: 0 2px 8px #000; }
.st-name small { display: block; font-size: 14px; opacity: .85; }
.st-name h2 { margin: 0; font: 800 clamp(20px, 3.6vw, 32px)/1.15 "Fraunces Variable", Georgia, serif; }
.st-tools { display: flex; align-items: center; gap: 8px; }
.st-round { width: 48px; height: 48px; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .18); color: #fff; cursor: pointer; }
.st-chip { display: inline-block; margin: 14px 0 0; min-height: 1em; background: #fbf5e6; color: #2b2118; border-radius: 14px; padding: 8px 16px; font: 800 18px "Fraunces Variable", Georgia, serif; box-shadow: 0 8px 20px rgba(0, 0, 0, .4); transform: rotate(-2deg) scale(.6); opacity: 0; transition: .45s cubic-bezier(.3, 1.6, .5, 1); pointer-events: none; }
.st-chip.on { opacity: 1; transform: rotate(-2deg); }
.st-bot { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 0 12px calc(14px + env(safe-area-inset-bottom)); pointer-events: none; }
.st-bot > * { pointer-events: auto; }
.st-cap { max-width: 34ch; min-height: 2.9em; margin: 0; display: flex; align-items: flex-end; justify-content: center; text-align: center; font-weight: 700; font-size: clamp(21px, 3.4vw, 35px); line-height: 1.45; text-shadow: 0 2px 4px #000, 0 0 18px #000; pointer-events: none; }
.st-cap span span { opacity: .55; transition: opacity .2s, color .2s; }
.st-cap span span.said { opacity: 1; }
.st-cap span span.now { color: #ffd66b; opacity: 1; }
.st-ctl { display: flex; align-items: center; gap: 22px; }
.st-ctl button { width: 56px; height: 56px; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .18); color: #fff; cursor: pointer; }
.st-ctl .big { width: 78px; height: 78px; background: #ffc94d; color: #2b2118; box-shadow: 0 6px 0 #b98a1b; }
.st-ctl .big :deep(svg.ic) { width: 36px; height: 36px; }
.st-film { display: flex; gap: 10px; max-width: 100%; overflow-x: auto; padding: 4px; scrollbar-width: none; }
.st-film button { flex: none; width: 96px; padding: 0; border: 3px solid transparent; border-radius: 12px; overflow: hidden; background: #000; cursor: pointer; opacity: .55; }
.st-film button[aria-current="true"] { opacity: 1; border-color: #ffc94d; }
.st-film img { display: block; width: 100%; aspect-ratio: 16/9; object-fit: cover; }
.st-earth { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 0%, #241548 0%, #191033 55%, #0D0719 100%); opacity: 0; visibility: hidden; transition: opacity 1.1s, visibility 0s 1.1s; cursor: pointer; }
.st-earth { isolation: isolate; } /* its pins never climb over the story's words */
.st-earth.on { opacity: 1; visibility: visible; transition: opacity 1.1s; }
/* the planet sits a little high, clear of the words */
.st-planet { position: absolute; left: 0; right: 0; top: 0; bottom: 16%; }
.st-ctl .st-next { display: inline-flex; align-items: center; gap: 6px; width: auto; border-radius: 999px; padding: 0 18px; font: 700 16px "Literata Variable", Georgia, serif; white-space: nowrap; }
.st-places { display: flex; align-items: center; gap: 8px; max-width: 100%; overflow-x: auto; padding: 3px 4px; scrollbar-width: none; }
.st-continent { flex: none; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #ffd66b; padding-left: 8px; }
.st-places button { flex: none; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 14px 4px 5px; border: 2px solid transparent; border-radius: 999px; background: rgba(20, 11, 32, .82); color: #fff3dc; font: 700 15px "Literata Variable", Georgia, serif; white-space: nowrap; cursor: pointer; }
.st-places button[aria-current="true"] { background: #ffc94d; color: #2b2118; }
.st-places img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
.st-card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; padding: 24px; background: rgba(8, 4, 15, .82); opacity: 0; visibility: hidden; transition: opacity .5s, visibility 0s .5s; }
.st-card.on { opacity: 1; visibility: visible; transition: opacity .5s; }
.st-card small { font-size: 18px; color: #ffd66b; font-weight: 700; }
.st-card h2 { margin: 0; font: 800 clamp(32px, 7vw, 58px)/1.1 "Fraunces Variable", Georgia, serif; text-wrap: balance; }
.st-card button { min-height: 56px; padding: 0 30px; border: 0; border-radius: 999px; background: #ffc94d; color: #2b2118; font: 700 18px "Literata Variable", serif; cursor: pointer; }
.st-card button + button { background: #fff3dc; }
/* until the icon font arrives an icon is its own name, wider than the icon */
.st :deep(.material-symbols-rounded) { width: 1em; overflow: clip; }
.st button:focus-visible { outline: 4px solid #6fb1ff; outline-offset: 3px; }
@media (max-width: 700px) {
  .st-row { flex-wrap: wrap; gap: 8px; }
  .st-name { order: 3; width: 100%; }
  .st-row > :deep(.sw) { margin-right: auto; }
  .st-row > :deep(.sw button) { padding: 0 12px; }
  .st-tools { gap: 6px; }
  .st-tools :deep(.music-toggle > span:last-child) { display: none; }
  .st-chip { margin-top: 10px; }
  .st-film button { width: 72px; }
  .st-ctl { gap: 12px; }
  .st-ctl .st-next { padding: 0 12px; font-size: 15px; }
}
/* "Explore | Story" is wider than "Read | Story": keep the tools on its row */
@media (max-width: 420px) { .st-row > :deep(.sw button) { padding: 0 9px; gap: 6px; font-size: 16px; } }
/* on a phone the name has a row of its own above the planet */
@media (max-width: 700px) { .st-planet { top: 20%; bottom: 20%; } }
@media (max-width: 360px) {
  .st-ctl { gap: 8px; }
  .st-ctl button { width: 46px; height: 46px; }
  .st-ctl .big { width: 64px; height: 64px; }
  .st-ctl .st-next { width: auto; padding: 0 10px; font-size: 14px; gap: 2px; }
}
@media (max-height: 640px) { .st-film { display: none; } }
@media (prefers-reduced-motion: reduce) { .st-earth, .st-earth.on { transition-duration: .01s; transition-delay: 0s; } }
</style>
