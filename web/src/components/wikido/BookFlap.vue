<script setup>
// Lift the flap: a card glued along its top edge over a pocket in the page.
// The card's angle is sampled into keyframes, so a second tap starts from
// wherever the card is now.
import { onBeforeUnmount, onMounted, ref } from "vue";
import BookIcon from "./BookIcon.vue";

const props = defineProps({
  index: { type: Number, required: true },
  name: { type: String, required: true },
  sentences: { type: Array, required: true },
  // the artwork on the card and in the pocket: the page's picture on the spot, or a child scene's
  art: { type: Object, required: true }, // { src, x, y, whole }
  playing: { type: Boolean, default: false },
  highlight: { type: Number, default: -1 },
});
const emit = defineEmits(["toggle", "hear"]);

const open = ref(false);
const wiggle = ref(false);
const root = ref(null);

const artStyle = (zoom) => (props.art.whole
  ? { transform: `scale(${1 + (zoom - 1) * 0.3})` }
  : { objectPosition: `${props.art.x}% ${props.art.y}%`, transformOrigin: `${props.art.x}% ${props.art.y}%`, transform: `scale(${zoom})` });

const narrow = () => Boolean(window.matchMedia?.("(max-width: 700px)")?.matches);
const rad = (d) => (d * Math.PI) / 180;
const lens = () => (narrow() ? 5000 : 2400); // a longer lens on phones, so the raised card stays on screen
/* how far above the hinge a card of height H reaches when turned to angle a */
const reach = (H, a) => (-Math.cos(rad(a)) * H * lens()) / (lens() - H * Math.sin(rad(a)));
function foldFor(H) {
  const want = Math.max(105, Math.min(140, H * 0.48));
  let a = 92;
  while (a < 165 && reach(H, a) < want) a++;
  return { angle: a, rise: Math.round(reach(H, a)) };
}
const PARTS = [
  [".card3d", (a) => ({ transform: `rotateX(${a}deg)` })],
  [".shade", (a) => ({ opacity: Math.max(0, 0.55 * (1 - a / 160)), transform: `scaleY(${Math.max(0.22, Math.cos(rad(a)))})` })],
  [".front .glare", (a) => ({ opacity: Math.max(0, Math.sin(rad(a))) * 0.8 })],
  [".back .glare", (a) => ({ opacity: 0.05 + 0.36 * Math.max(0, Math.sin(rad(a))) ** 3 })],
];

let angle = 0;
let motion = null; // { anim, path }
function angleNow() {
  if (!motion?.anim || motion.anim.playState === "finished") return angle;
  const x = Math.min(1, (motion.anim.currentTime || 0) / motion.anim.effect.getTiming().duration) * (motion.path.length - 1);
  const i = Math.floor(x);
  return motion.path[i] + ((motion.path[i + 1] ?? motion.path[i]) - motion.path[i]) * (x - i);
}

function swing(opening) {
  const box = root.value;
  const from = angleNow();
  const pocket = box.querySelector(".pocket");
  const fold = foldFor(pocket.offsetHeight);
  const to = opening ? fold.angle : 0;
  const ms = opening ? 820 : 460;
  const N = 48;
  const path = Array.from({ length: N + 1 }, (_, n) => {
    const t = ((n / N) * ms) / 1000;
    if (n === N) return to;
    if (opening) { // spring: swings past, settles
      const k = 7;
      const w = 9.5;
      return to + (from - to) * Math.exp(-k * t) * (Math.cos(w * t) + (k / w) * Math.sin(w * t));
    }
    const land = 0.33; // gravity, one small bounce
    return t < land ? from * (1 - (t / land) ** 2) : Math.min(9, from * 0.08) * Math.sin((Math.PI * (t - land)) / (ms / 1000 - land));
  });
  const gap = parseFloat(getComputedStyle(box).marginTop) || 24;
  const newGap = opening ? fold.rise + 52 : 24;
  box.getAnimations?.({ subtree: true }).forEach((a) => { if (a.id === "flap") a.cancel(); });
  angle = to;
  motion = null;
  box.style.setProperty("--rise", fold.rise);
  PARTS.forEach(([selector, styleAt], k) => {
    const el = box.querySelector(selector);
    Object.assign(el.style, styleAt(to));
    const anim = el.animate?.(path.map(styleAt), { duration: ms, easing: "linear", id: "flap" });
    if (!k && anim) motion = { anim, path };
  });
  box.style.marginTop = `${newGap}px`;
  box.animate?.([{ marginTop: `${gap}px` }, { marginTop: `${newGap}px` }], {
    duration: opening ? 330 : ms, easing: opening ? "cubic-bezier(.2,.8,.3,1)" : "cubic-bezier(.5,0,.9,.6)", id: "flap",
  });
  if (!opening) { // the pocket is squashed for a moment as the card lands
    pocket.animate?.([{ transform: "none" }, { transform: "scaleY(.975)", offset: 0.4 }, { transform: "none" }], { duration: 150, delay: 320, id: "flap" });
  }
}

let scrollTimer = 0;
function toggle() {
  const opening = !open.value;
  wiggle.value = false;
  swing(opening);
  open.value = opening;
  emit("toggle", opening);
  clearTimeout(scrollTimer);
  // opening pushes the pocket down: bring it back on screen, clear of the bottom buttons
  if (opening) scrollTimer = setTimeout(() => root.value?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }), 380);
}

/* the card, its tab and the pocket paper all work the flap; the button inside the pocket does not */
function onClick(e) {
  const button = e.target.closest("button");
  if (button && !button.classList.contains("flap")) return;
  toggle();
}

function onResize() {
  if (!open.value) return;
  const fold = foldFor(root.value.querySelector(".pocket").offsetHeight);
  angle = fold.angle;
  motion = null;
  root.value.style.setProperty("--rise", fold.rise);
  root.value.style.marginTop = `${fold.rise + 52}px`;
  root.value.querySelector(".card3d").style.transform = `rotateX(${fold.angle}deg)`;
}

// one little wave of the corner, the first time the flap scrolls into view
let waver = null;
let waveTimer = 0;
onMounted(() => {
  window.addEventListener("resize", onResize);
  if (!window.IntersectionObserver) return;
  waver = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    waver.disconnect();
    waveTimer = setTimeout(() => { if (!open.value) wiggle.value = true; }, 350);
  }, { threshold: 0.85 });
  waver.observe(root.value);
});
onBeforeUnmount(() => {
  window.removeEventListener("resize", onResize);
  waver?.disconnect();
  clearTimeout(waveTimer);
  clearTimeout(scrollTimer);
});
</script>

<template>
  <div ref="root" class="flapbox" :class="{ open, wiggle }" @click="onClick">
    <div :id="`fact-${index}`" class="pocket">
      <span class="shade"></span>
      <span class="peek rise" style="--d: .24s"><img :src="art.src" alt="" loading="lazy" :style="artStyle(2.6)" /></span>
      <p class="fact-text rise" style="--d: .34s">
        <template v-for="(s, i) in sentences" :key="i"><span class="s" :class="{ now: highlight === i }">{{ s }}</span>{{ " " }}</template>
      </p>
      <button type="button" class="read sm rise" :class="{ playing }" style="--d: .44s" @click="emit('hear')">
        <BookIcon :name="playing ? 'stop' : 'play'" />{{ playing ? "Stop" : "Hear the secret" }}
      </button>
    </div>
    <span class="cast"></span>
    <button
      type="button"
      class="flap"
      :aria-expanded="open"
      :aria-controls="`fact-${index}`"
      :aria-label="open ? `Fold it back. Close the flap about ${name}` : `Did you know? Lift the flap about ${name}`"
    >
      <span class="tab"><BookIcon name="down" />Fold it back</span>
    </button>
    <span class="lift" aria-hidden="true">
      <span class="card3d">
        <span class="face front">
          <span class="art"><img :src="art.src" alt="" loading="lazy" :style="artStyle(1.9)" /></span>
          <span class="label"><b>Did you know?</b><span>Lift the flap</span></span>
          <span class="curl"></span><span class="glare"></span>
        </span>
        <span class="face back"><span class="glare"></span></span>
      </span>
    </span>
    <span class="hinge"></span>
  </div>
</template>
