<script setup>
// The breadcrumb bar of the immersive view (picture scene and globe). Wide
// screens show the whole trail in a row. Phones have no room for that, so they
// show one Back button naming the parent, and a button that opens the trail as
// a list. Which of the two shows is decided by CSS alone.
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from "vue";

const props = defineProps({
  // ancestors, root first: [{ topicId, sceneId, title }]
  trail: { type: Array, default: () => [] },
  // title of the scene on screen
  current: { type: String, required: true },
  homeLabel: { type: String, default: "Back to all Wikido topics" },
  homeTitle: { type: String, default: "All topics" },
  homeIcon: { type: String, default: "home" },
});
const emit = defineEmits(["exit", "navigate"]);

const keyOf = (crumb) => `${crumb.topicId}:${crumb.sceneId}`;
const parent = computed(() => props.trail.at(-1) || null);

const open = ref(false);
const navEl = ref(null);
const toggleEl = ref(null);
const listEl = ref(null);
const listId = useId();

// a tap anywhere else (the picture, a tool button) closes the list
function onOutside(e) {
  if (!navEl.value?.contains(e.target)) open.value = false;
}
watch(open, (on) => {
  if (on) document.addEventListener("pointerdown", onOutside, true);
  else document.removeEventListener("pointerdown", onOutside, true);
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutside, true));
watch(() => [...props.trail.map(keyOf), props.current].join("|"), () => { open.value = false; });

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  await nextTick();
  // start on the parent: the step a child most often wants
  [...(listEl.value?.querySelectorAll("button") || [])].at(-1)?.focus();
}
// Escape closes the list only — not also the picture's open card
function onEscape(e) {
  if (!open.value) return;
  e.stopPropagation();
  open.value = false;
  toggleEl.value?.focus();
}
// tabbing out closes it (a tap that focuses nothing has no relatedTarget)
function onFocusOut(e) {
  if (e.relatedTarget && !navEl.value?.contains(e.relatedTarget)) open.value = false;
}
function go(crumb) {
  open.value = false;
  emit("navigate", crumb);
}
</script>

<template>
  <nav ref="navEl" class="wd-crumbs" aria-label="Where you are" @keydown.esc="onEscape" @focusout="onFocusOut">
    <button type="button" class="wd-home" :aria-label="homeLabel" :title="homeTitle" @click="emit('exit')">
      <span class="material-symbols-rounded" aria-hidden="true">{{ homeIcon }}</span>
    </button>

    <template v-for="crumb in trail" :key="keyOf(crumb)">
      <button type="button" class="wd-crumb" @click="go(crumb)">{{ crumb.title }}</button>
      <span class="material-symbols-rounded wd-crumb-sep" aria-hidden="true">chevron_right</span>
    </template>
    <span class="wd-crumb current" aria-current="location">{{ current }}</span>

    <!-- phones only -->
    <button v-if="parent" type="button" class="wd-back" :aria-label="`Back to ${parent.title}`" @click="go(parent)">
      <span class="material-symbols-rounded" aria-hidden="true">arrow_back</span>
      <span class="wd-back-title">{{ parent.title }}</span>
    </button>
    <button
      v-if="trail.length > 1"
      ref="toggleEl"
      type="button"
      class="wd-trail-toggle"
      aria-label="Show the whole trail"
      :aria-expanded="open"
      :aria-controls="listId"
      @click="toggle"
    >
      <span class="material-symbols-rounded" aria-hidden="true">{{ open ? "close" : "account_tree" }}</span>
    </button>
    <ol v-if="trail.length > 1" v-show="open" :id="listId" ref="listEl" class="wd-trail">
      <li v-for="crumb in trail" :key="keyOf(crumb)">
        <button type="button" class="wd-trail-item" @click="go(crumb)">{{ crumb.title }}</button>
      </li>
      <li><span class="wd-trail-item here" aria-current="location">{{ current }}</span></li>
    </ol>
  </nav>
</template>

<style scoped>
.wd-crumbs { display: flex; align-items: center; gap: 0.35rem; min-width: 0; flex-wrap: wrap; }
.wd-home {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, .35);
  background: rgba(30, 18, 52, .55);
  color: #FFF7EA;
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition: background .15s ease;
}
.wd-home:hover { background: rgba(76, 29, 149, .75); }
.wd-home .material-symbols-rounded { font-size: 20px; }

.wd-crumb {
  border: none;
  cursor: pointer;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0.45rem 0.85rem;
  border-radius: 999px;
  background: rgba(30, 18, 52, .55);
  border: 1.5px solid rgba(255, 255, 255, .28);
  color: #FFF7EA;
  font-size: 0.85rem;
  font-weight: 700;
  font-family: inherit;
  backdrop-filter: blur(6px);
  transition: background .15s ease;
}
.wd-crumb:hover { background: rgba(76, 29, 149, .75); }
.wd-crumb.current {
  background: rgba(255, 253, 247, .92);
  color: #3B0764;
  border-color: transparent;
  cursor: default;
}
.wd-crumb-sep { font-size: 16px; color: rgba(255, 247, 234, .8); }

.wd-back, .wd-trail-toggle, .wd-trail { display: none; }

/* phones, upright or on their side */
@media (max-width: 700px), (max-width: 939px) and (max-height: 500px) {
  .wd-crumbs { position: relative; z-index: 2; flex-wrap: nowrap; }
  .wd-crumb, .wd-crumb-sep { display: none; }
  .wd-home { flex: none; width: 44px; height: 44px; }

  .wd-back, .wd-trail-toggle {
    min-height: 44px;
    border: 1.5px solid rgba(255, 255, 255, .35);
    background: rgba(30, 18, 52, .72);
    color: #FFF7EA;
    cursor: pointer;
    font-family: inherit;
    backdrop-filter: blur(6px);
    touch-action: manipulation;
  }
  .wd-back {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
    padding: 0.25rem 0.9rem 0.25rem 0.65rem;
    border-radius: 22px;
    text-align: left;
  }
  .wd-back .material-symbols-rounded { flex: none; font-size: 20px; }
  .wd-back-title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: 0.9rem;
    font-weight: 700;
    line-height: 1.2;
  }
  .wd-trail-toggle { flex: none; display: grid; place-items: center; width: 44px; border-radius: 50%; }
  .wd-trail-toggle .material-symbols-rounded { font-size: 20px; }

  .wd-trail {
    display: flex;
    flex-direction: column;
    gap: 4px;
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    width: min(320px, calc(100vw - 20px));
    max-height: calc(100vh - 150px);
    max-height: calc(100dvh - 150px);
    overflow-y: auto;
    margin: 0;
    padding: 6px;
    list-style: none;
    border-radius: 18px;
    background: rgba(24, 14, 42, .97);
    border: 1.5px solid rgba(255, 255, 255, .25);
    box-shadow: 0 14px 40px rgba(10, 5, 25, .55);
  }
  .wd-trail-item {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 44px;
    padding: 0.4rem 0.8rem;
    border: none;
    border-radius: 12px;
    background: rgba(255, 255, 255, .08);
    color: #FFF7EA;
    font-family: inherit;
    font-size: 0.95rem;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }
  .wd-trail-item.here { background: rgba(255, 253, 247, .92); color: #3B0764; cursor: default; }
}
</style>
