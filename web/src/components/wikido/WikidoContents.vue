<script setup>
// The contents pages: a chapter for every picture world (its cover, its
// sections and the stickers earned there), then the globes. A chapter's
// sections are loaded as it comes into view, never the whole library at once.
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import BookSticker from "./BookSticker.vue";
import { loadWikidoChapter } from "@/services/wikido";
import { chapterTheme, chapterTiles, readStickers, stickersOf } from "@/lib/wikido/book";
import { useWikidoProgress } from "@/lib/wikido/progress";

const props = defineProps({
  chapters: { type: Array, required: true }, // shelf summaries of picture worlds
  globes: { type: Array, default: () => [] },
  totalFor: { type: Function, required: true },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(["open"]); // (topicId, sceneId?)

const { countSeen } = useWikidoProgress();
const tiles = ref({});
const asked = new Set();
const all = readStickers();
const earned = (id) => stickersOf(id, all);
const slots = (c) => Math.max(0, Math.min(c.sceneCount || 0, 24) - earned(c.id).length);

async function load(id) {
  if (asked.has(id)) return;
  asked.add(id);
  const chapter = await loadWikidoChapter(id);
  if (chapter) tiles.value = { ...tiles.value, [id]: chapterTiles(chapter.root, chapter.scene) };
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
watch(() => props.chapters.map((c) => `${c.id}:${c.source}`), (now, was) => {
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
    <div class="shelf">
      <section v-for="(c, i) in chapters" :key="c.id" :ref="(el) => track(el, c.id)" class="book" :style="chapterTheme(c.id)">
        <button type="button" class="open-ch wd-topic" @click="emit('open', c.id)">
          <span class="pane"><img v-if="c.cover" :src="c.cover.src" :alt="c.cover.alt" :loading="i ? 'lazy' : 'eager'" /></span>
          <span class="name">
            <b>{{ c.title }}<span v-if="c.draft" class="draft">Draft preview</span></b>
            <small>Chapter {{ i + 1 }}. {{ c.tagline }}</small>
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
            <span v-for="n in slots(c)" :key="n" class="slot"></span>
          </div>
        </div>
      </section>
    </div>
    <div v-if="globes.length" class="shelf atlas-shelf">
      <section v-for="g in globes" :key="g.id" class="book" :style="chapterTheme(g.id)">
        <button type="button" class="open-ch wd-topic" @click="emit('open', g.id)">
          <span class="pane"><img v-if="g.cover" :src="g.cover.src" :alt="g.cover.alt" loading="lazy" /></span>
          <span class="name">
            <b>{{ g.title }}<span class="draft wd-topic-globe">3D globe</span><span v-if="g.draft" class="draft">Draft preview</span></b>
            <small>Atlas: a 3D globe to spin. {{ g.tagline }}</small>
          </span>
        </button>
      </section>
    </div>
    <p v-if="!chapters.length && !globes.length && !loading" class="empty">No worlds have been published yet — check back soon!</p>
  </div>
</template>
