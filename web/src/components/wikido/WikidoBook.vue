<script setup>
// The book itself: the paper, the chips above it, turning pages with the big
// arrows, the phone's bottom bar, a swipe or the arrow keys. What is printed on
// the paper comes in through the slot.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import BookIcon from "./BookIcon.vue";
import BookModeSwitch from "./BookModeSwitch.vue";
import { chapterTheme } from "@/lib/wikido/book";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/literata/opsz.css";
import "./book.css";

const props = defineProps({
  pageKey: { type: String, required: true }, // "" = contents
  order: { type: Number, default: -1 }, // reading order, for the turn's direction
  topicId: { type: String, default: "" },
  covered: { type: Boolean, default: false },
  canPrev: { type: Boolean, default: false },
  canNext: { type: Boolean, default: false },
  canShare: { type: Boolean, default: false },
});
const emit = defineEmits(["turn", "contents", "home", "share", "story"]);

const rootEl = ref(null);
const scroller = ref(null);
const sheet = ref(null);
let leafTimer = 0;
let contentsScroll = 0; // come back to the chapter you left
let lastOrder = props.order;

watch(() => props.pageKey, (key, from) => {
  const forward = props.order > lastOrder;
  lastOrder = props.order;
  if (!from) contentsScroll = scroller.value?.scrollTop || 0;
  const animate = !props.covered && typeof sheet.value?.animate === "function" && document.visibilityState === "visible";
  if (animate && forward) liftLeaf();
  nextTick(() => {
    if (scroller.value) scroller.value.scrollTop = key ? 0 : contentsScroll;
    if (animate && !forward) {
      const depth = perspective(sheet.value?.offsetWidth);
      sheet.value?.animate([
        { transform: `${depth} rotateY(-70deg)`, transformOrigin: "left center", filter: "brightness(.7)" },
        { transform: `${depth} rotateY(0)`, transformOrigin: "left center", filter: "brightness(1)" },
      ], { duration: 520, easing: "cubic-bezier(.2,.7,.3,1)" });
    }
  });
}, { flush: "pre" });

// a wide page needs a deeper view, or its far edge would swell towards the reader
const perspective = (width = 0) => `perspective(${Math.max(2200, Math.round(width * 2.4))}px)`;

/* going forward the old leaf lifts away and shows the new one */
function liftLeaf() {
  rootEl.value.querySelectorAll(".turner").forEach((e) => e.remove());
  const r = sheet.value.getBoundingClientRect();
  const leaf = document.createElement("div");
  leaf.className = "turner";
  leaf.setAttribute("aria-hidden", "true");
  leaf.inert = true;
  const top = Math.max(r.top, 0);
  leaf.style.cssText = `left:${r.left}px;top:${top}px;width:${r.width}px;height:${window.innerHeight - top}px`;
  const copy = sheet.value.cloneNode(true);
  copy.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
  copy.style.marginTop = `${r.top - top}px`;
  leaf.append(copy);
  rootEl.value.append(leaf);
  const depth = perspective(r.width);
  leaf.animate([
    { transform: `${depth} rotateY(0)`, filter: "brightness(1)" },
    { transform: `${depth} rotateY(-96deg)`, filter: "brightness(.6)" },
  ], { duration: 620, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" });
  clearTimeout(leafTimer);
  leafTimer = setTimeout(() => leaf.remove(), 640);
}

const turn = (d) => { if (d < 0 ? props.canPrev : props.canNext) emit("turn", d); };

function onKey(e) {
  if (props.covered || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, textarea, select")) return;
  if (e.key === "ArrowRight") turn(1);
  if (e.key === "ArrowLeft") turn(-1);
}
let touch = null;
function onTouchStart(e) {
  touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
}
function onTouchEnd(e) {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  const quick = Date.now() - touch.t < 700;
  touch = null;
  if (quick && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) turn(dx < 0 ? 1 : -1);
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  clearTimeout(leafTimer);
});
</script>

<template>
  <div ref="rootEl" class="wbook" :class="{ covered, 'on-contents': !pageKey }" :inert="covered" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
    <div ref="scroller" class="wb-scroll">
      <div v-if="pageKey" class="wb-switch">
        <BookModeSwitch mode="read" hint @pick="(m) => m === 'story' && emit('story')" />
      </div>
      <div class="bar">
        <button v-if="pageKey" type="button" class="chip wb-contents-btn" @click="emit('contents')">Contents</button>
        <button v-else type="button" class="chip icon wd-back" aria-label="Back to Dar-al-Hikmah home" title="Home" @click="emit('home')">
          <span class="material-symbols-rounded" aria-hidden="true">arrow_back</span>
        </button>
        <div class="chips">
          <slot name="tools" />
          <button v-if="canShare" type="button" class="chip icon" aria-label="Copy link to this place" title="Copy link" @click="emit('share')">
            <span class="material-symbols-rounded" aria-hidden="true">share</span>
          </button>
        </div>
      </div>
      <main ref="sheet" class="sheet" :style="topicId ? chapterTheme(topicId) : null">
        <slot />
      </main>
    </div>
    <button type="button" class="side prev" aria-label="Page before" :disabled="!canPrev" @click="turn(-1)"><BookIcon name="prev" /></button>
    <button type="button" class="side next" aria-label="Next page" :disabled="!canNext" @click="turn(1)"><BookIcon name="next" /></button>
    <nav class="dock" aria-label="Turn the page">
      <button type="button" :disabled="!canPrev" @click="turn(-1)">Back</button>
      <button type="button" class="mid" :disabled="!pageKey" @click="emit('contents')">Contents</button>
      <button type="button" :disabled="!canNext" @click="turn(1)">Next</button>
    </nav>
  </div>
</template>
