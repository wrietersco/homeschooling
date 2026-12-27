<script setup>
// The contents pages, on a few named shelves (see lib/wikido/shelves.js): a
// chapter for every picture world (its cover, its sections and the stickers
// earned there) and each globe with its places under their continents. What is
// inside a world is loaded as it comes into view, never the whole library.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import BookSticker from "./BookSticker.vue";
import { loadWikidoChapter } from "@/services/wikido";
import { chapterTheme, chapterTiles, readStickers, stickersOf } from "@/lib/wikido/book";
import { useWikidoProgress } from "@/lib/wikido/progress";
import { SMALL_WORLDS, bookChapters, groupShelf } from "@/lib/wikido/shelves";
import { tripGroups } from "@/lib/wikido/trip";

const props = defineProps({
  worlds: { type: Array, required: true }, // shelf summaries, picture and globe
  totalFor: { type: Function, required: true },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(["open"]); // (topicId, sceneId?)

const { countSeen } = useWikidoProgress();
const tiles = ref({});
const asked = new Set();
const all = readStickers();
const earned = (id) => stickersOf(id, all);
// earned stickers, then one short row of places still to fill (not one per page)
const EMPTY_SLOTS = 5;
const slots = (c) => Math.max(0, Math.min((c.sceneCount || 0) - earned(c.id).length, EMPTY_SLOTS));
const shelves = computed(() => groupShelf(props.worlds));
const numbers = computed(() => new Map(bookChapters(props.worlds).map((c, i) => [c.id, i + 1])));
const isGlobe = (w) => w.view === "globe";
const isSmall = (w) => SMALL_WORLDS.has(w.id);
const places = ref({});
// a still of our own 3D globe: whatever a world's pictures show, this says "globe"
const GLOBE_COVER = "/wikido/globe-cover.webp";

async function load(id) {
  if (asked.has(id)) return;
  asked.add(id);
  const chapter = await loadWikidoChapter(id);
  if (!chapter) return;
  if (!isGlobe(props.worlds.find((w) => w.id === id) || {})) {
    tiles.value = { ...tiles.value, [id]: chapterTiles(chapter.root, chapter.scene) };
    return;
  }
  const groups = tripGroups(chapter.root, id).map((g) => ({
    ...g,
    spots: g.spots.map((s) => ({ id: s.childSceneId, name: s.label, img: chapter.scene(s.childSceneId)?.image?.src || "" })),
  }));
  places.value = { ...places.value, [id]: groups };
}

let watcher = null;
const sections = new Map();
function track(el, id) {
  if (!el || sections.get(id) === el) return;
  sections.set(id, el);
  el.dataset.topic = id;
  if (watcher) watcher.observe(el);
  else if (!window.IntersectionObserver) load(id);
}
onMounted(() => {
  if (!window.IntersectionObserver) return;
  watcher = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) load(e.target.dataset.topic);
  }, { rootMargin: "300px" });
  for (const el of sections.values()) watcher.observe(el);
});
onBeforeUnmount(() => watcher?.disconnect());

// a studio edit replaced a bundled chapter once the cloud list arrived: read it again
watch(() => props.worlds.map((c) => `${c.id}:${c.source}`), (now, was) => {
  for (const key of now) {
    if (was.includes(key)) continue;
    const id = key.split(":")[0];
    asked.delete(id);
    const el = sections.get(id);
    if (el && watcher) { watcher.unobserve(el); watcher.observe(el); }
  }
});
</script>

<template>
  <div class="wb-contents">
    <div class="cover">
      <h1 class="wd-shelf-title">Wikido</h1>
      <p>Pick a chapter. Fill it with stickers!</p>
    </div>
    <section v-for="shelf in shelves" :key="shelf.id" class="shelf-group" :data-shelf="shelf.id" :aria-labelledby="`shelf-${shelf.id}`">
      <header class="shelf-head">
        <h2 :id="`shelf-${shelf.id}`">{{ shelf.title }}</h2>
        <p>{{ shelf.hint }}</p>
      </header>
      <div class="shelf">
        <template v-for="c in shelf.worlds" :key="c.id">
          <section v-if="isSmall(c)" class="book small" :style="chapterTheme(c.id)">
            <button type="button" class="open-ch wd-topic" @click="emit('open', c.id)">
              <img v-if="c.cover" :src="c.cover.src" :alt="c.cover.alt" loading="lazy" />
              <span class="name">
                <b>{{ c.title }}<span v-if="isGlobe(c)" class="draft wd-topic-globe">3D globe</span><span v-if="c.draft" class="draft">Draft preview</span></b>
              </span>
            </button>
          </section>
          <section v-else-if="isGlobe(c)" :ref="(el) => track(el, c.id)" class="book globe" :style="chapterTheme(c.id)">
            <button type="button" class="open-ch wd-topic" @click="emit('open', c.id)">
              <span class="pane"><img :src="GLOBE_COVER" alt="Our Earth as a globe you can spin" /></span>
              <span class="name">
                <b>{{ c.title }}<span class="draft wd-topic-globe">3D globe</span><span v-if="c.draft" class="draft">Draft preview</span></b>
                <small>Atlas: a 3D globe to spin. {{ c.tagline }}</small>
              </span>
            </button>
            <div v-if="places[c.id]?.length" class="continents">
              <div v-for="g in places[c.id]" :key="g.id" class="continent">
                <h3>{{ g.name }}</h3>
                <div class="tiles">
                  <button v-for="p in g.spots" :key="p.id" type="button" class="tile place" @click="emit('open', c.id, p.id)">
                    <img v-if="p.img" :src="p.img" alt="" loading="lazy" />{{ p.name }}
                  </button>
                </div>
              </div>
            </div>
          </section>
          <section v-else :ref="(el) => track(el, c.id)" class="book" :style="chapterTheme(c.id)">
            <button type="button" class="open-ch wd-topic" @click="emit('open', c.id)">
              <span class="pane"><img v-if="c.cover" :src="c.cover.src" :alt="c.cover.alt" :loading="numbers.get(c.id) === 1 ? 'eager' : 'lazy'" /></span>
              <span class="name">
                <b>{{ c.title }}<span v-if="c.draft" class="draft">Draft preview</span></b>
                <small>Chapter {{ numbers.get(c.id) }}. {{ c.tagline }}</small>
              </span>
            </button>
            <div v-if="tiles[c.id]?.length" class="tiles">
              <button v-for="t in tiles[c.id]" :key="t.id" type="button" class="tile" @click="emit('open', c.id, t.id)">
                <img :src="t.img" alt="" loading="lazy" />{{ t.title }}
              </button>
            </div>
            <div class="album">
              <p>
                {{ earned(c.id).length ? `Your stickers: ${earned(c.id).length} of ${c.sceneCount}` : "Your stickers go here" }}
                <span v-if="totalFor(c)" class="seen">({{ countSeen(c.id) }} of {{ totalFor(c) }} discovered)</span>
              </p>
              <div>
                <BookSticker v-for="s in earned(c.id)" :key="s.key" :topic-id="c.id" :title="s.title" :img="s.img" :x="s.x" :y="s.y" />
                <span v-if="slots(c)" class="slots"><span v-for="n in slots(c)" :key="n" class="slot"></span></span>
              </div>
            </div>
          </section>
        </template>
      </div>
    </section>
    <p v-if="!worlds.length && !loading" class="empty">No worlds have been published yet — check back soon!</p>
  </div>
</template>
