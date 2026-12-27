<script setup>
// Wikido — an immersive, picture-first encyclopedia for children. Topics come
// from two places: developer-authored packs bundled with the app, and topics
// generated + published by the superadmin through the Wikido Studio (Firestore).
// The child's whole experience is looking, tapping, listening, and stepping deeper.
//
// Picture worlds read as a BOOK: the contents, a chapter per world, a page per
// scene. "Explore" (or a link to a card or a perspective) opens the immersive
// picture over the page; globe worlds only have the immersive view.
//
// Navigation is a JOURNEY: a list of segments, one per world entered. Internal
// doorways extend the current segment; a cross-topic doorway (a hotspot that
// names another topic via childTopicId) loads that world and starts a new
// segment, landing on the target scene with its own ancestors as trail.
// Breadcrumbs span the whole journey, so a crumb from the previous world steps
// back across worlds.
import { computed, onBeforeUnmount, provide, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  WIKIDO_SHARE, buildWikidoLocation, coldJourneySegment, parseWikidoLocation, resolveWikidoTarget,
} from "@/lib/wikido/urlState";
import { listWikidoTopics, getWikidoTopic, loadWikidoTopic, fetchCloudTopics } from "@/services/wikido";
import { sortStudioTopics } from "@/services/wikidoAdmin";
import { fetchShelfIndex } from "@/lib/wikido/shelfIndex";
import { useWikidoProgress } from "@/lib/wikido/progress";
import { useSpeech } from "@/composables/useSpeech";
import { useAuthStore } from "@/stores/auth";
import WikidoScene from "@/components/wikido/WikidoScene.vue";
import WikidoGlobe from "@/components/wikido/WikidoGlobe.vue";
import WikidoBook from "@/components/wikido/WikidoBook.vue";
import WikidoBookPage from "@/components/wikido/WikidoBookPage.vue";
import WikidoContents from "@/components/wikido/WikidoContents.vue";
import WikidoStory from "@/components/wikido/WikidoStory.vue";
import BookModeSwitch from "@/components/wikido/BookModeSwitch.vue";
import { bookChapters } from "@/lib/wikido/shelves";
import { primeStoryAudio } from "@/lib/wikido/story";
import { bookPages } from "@/lib/wikido/book";
import { ancestorChain } from "@/lib/wikido/tree";
import { isGlobeHub } from "../../../functions/lib/wikidoGlobe.js";
import WikidoMusic from "@/components/wikido/WikidoMusic.vue";
import { useWikidoMusic } from "@/composables/useWikidoMusic";
import { moodForScene } from "@/lib/wikido/music";
import WikidoPerspectiveHall from "@/components/wikido/WikidoPerspectiveHall.vue";
import { sceneLenses, baseSceneId, MAIN_LENS } from "../../../functions/lib/wikidoPerspectives.js";
import { preloadImage } from "@/lib/wikido/lensTransition";
import { APP_TITLE, wikidoPageTitle } from "@/lib/wikido/pageTitle";

// The URL is the single source of truth for WHERE the child is (world, scene,
// open card, globe camera, narration panel): every navigation pushes a route,
// and the journey below is rebuilt from the route — so a shared link, a
// refresh and the browser's Back/Forward all land on exactly the same state.
// Wikido is public: nobody has to sign in, and nothing published waits to learn
// who is here. Auth only decides whether a superadmin also sees drafts.
const router = useRouter();
const route = useRoute();
const loc = computed(() => parseWikidoLocation(route));
const auth = useAuthStore();
const { countSeen } = useWikidoProgress();
const { stop, speakingId, loadingId } = useSpeech();

const bundled = listWikidoTopics();
const published = ref([]);    // studio topics everyone sees
const drafts = ref([]);       // superadmins only; memory only, never stored
const cloud = computed(() => {
  const byId = new Map(published.value.map((t) => [t.id, t]));
  if (auth.isSuperAdmin) for (const t of drafts.value) byId.set(t.id, t);
  // Studio topics follow the bundled flagship pack, in the curator's order.
  return sortStudioTopics([...byId.values()]);
});
const cloudLoading = ref(true);
const opening = ref(false);   // fetching a topic's full pack (shelf or doorway)
const shown = ref(false);     // something has been on screen: loading another world keeps it there

const shelf = computed(() => {
  const bundledIds = new Set(bundled.map((t) => t.id));
  const overrides = new Map(cloud.value.map((t) => [t.id, t]));
  return [...bundled.map((t) => overrides.get(t.id) || t), ...cloud.value.filter((t) => !bundledIds.has(t.id))];
});

const journey = ref([]);            // [{ topicId, scenes: [sceneId, …] }] — last scene of the last segment is on screen
const packsById = ref(new Map());   // topicId → validated pack, cached across the journey
const doorFailures = ref(new Set()); // worlds a cross-topic doorway tried but failed to open

const segment = computed(() => journey.value[journey.value.length - 1] || null);
const topic = computed(() => (segment.value ? packsById.value.get(segment.value.topicId) : null));
const scene = computed(() => (topic.value && segment.value ? topic.value.scenes[segment.value.scenes.at(-1)] : null));
// GLOBE worlds open on a playable 3D Earth: the root scene is the hub whose
// doorway spots are pinned to the planet by lat/lng (see WikidoGlobe).
const onGlobe = computed(() => Boolean(topic.value && scene.value && isGlobeHub(topic.value, scene.value.id)));
const trail = computed(() => {
  const crumbs = [];
  for (const seg of journey.value) {
    const pack = packsById.value.get(seg.topicId);
    for (const sceneId of seg.scenes) {
      crumbs.push({ topicId: seg.topicId, sceneId, title: pack?.scenes[sceneId]?.title || sceneId });
    }
  }
  return crumbs.slice(0, -1); // the last entry is the scene on screen
});

// Worlds a cross-topic doorway may open — everything on the shelf. A world
// missing here (draft, unpublished, or failed to load) leaves its doorways dormant.
const topicDirectory = computed(() => {
  const dir = {};
  for (const t of shelf.value) dir[t.id] = { title: t.title, draft: Boolean(t.draft), cover: t.cover?.src || "" };
  for (const id of doorFailures.value) delete dir[id];
  return dir;
});

// ── the shelf: the build's index first, then the live list ──────────────────
const inside = shallowRef({});   // what each world on the contents holds
const indexed = shallowRef({});  // …as the index told it
const indexSettled = ref(false);
const live = ref(false);         // the live list has answered (or failed)
let liveList = false;

fetchShelfIndex().then((index) => {
  if (index) {
    indexed.value = index.inside;
    inside.value = { ...index.inside, ...inside.value };
    if (!liveList) published.value = index.cloud;
  }
  indexSettled.value = true;
});
// drafts are also filtered here in case a query ever returns one by accident
fetchCloudTopics({ orNull: true }).then((fetched) => {
  if (fetched) {
    liveList = true;
    published.value = fetched.filter((t) => !t.draft);
  }
  cloudLoading.value = false;
  live.value = true;
});
watch(
  () => Boolean(auth.initialized && auth.isSuperAdmin),
  async (superAdmin, was) => {
    if (!superAdmin) {
      if (was) { drafts.value = []; inside.value = { ...indexed.value }; } // nothing of a draft stays on screen
      return;
    }
    const fetched = await fetchCloudTopics({ draftsOnly: true });
    if (auth.isSuperAdmin) drafts.value = fetched.filter((t) => t.draft);
  },
  { immediate: true }
);
// an unchanged world keeps what is already drawn
function onInside(id, data) {
  if (JSON.stringify(inside.value[id]) !== JSON.stringify(data)) inside.value = { ...inside.value, [id]: data };
}
// the contents is drawn once, whole: not before the index has answered
const contentsReady = computed(() => indexSettled.value || !cloudLoading.value);

function totalFor(summary) {
  if (summary.source === "cloud") return summary.discoveryCount || 0;
  const pack = getWikidoTopic(summary.id);
  return pack ? Object.values(pack.scenes).reduce((n, sc) => n + sc.hotspots.length, 0) : 0;
}

async function resolvePack(topicId) {
  const cached = packsById.value.get(topicId);
  if (cached) return cached;
  const pack = await loadWikidoTopic(topicId);
  if (pack) {
    const next = new Map(packsById.value);
    next.set(topicId, pack);
    packsById.value = next;
  }
  return pack;
}

// ── background music: the mood follows the page that is open ────────────────
const storyTalking = ref(false); // the story tells with its own player: lower the music for it too
const music = useWikidoMusic({
  speakingId: computed(() => speakingId.value || (storyTalking.value ? "story" : null)),
  loadingId,
  mood: computed(() => (scene.value ? moodForScene(topic.value, scene.value.id) : "")),
  ownTracks: computed(() => (topic.value?.music || []).filter((t) => t?.id && t.src)),
});

// ── friendly notices + share ─────────────────────────────────────────────────
const toast = ref("");
let toastTimer = 0;
let camTimer = 0;
function notify(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ""; }, 4500);
}

const rootOf = (topicId) => packsById.value.get(topicId)?.rootSceneId || "";
// a perspective picture's URL is its scene's URL + ?lens= (one canonical URL per view)
function locationFor(state) {
  const pack = packsById.value.get(state.topicId);
  const sc = pack?.scenes?.[state.sceneId];
  const s = sc?.perspectiveOf && pack.scenes[sc.perspectiveOf] ? { ...state, sceneId: sc.perspectiveOf, lens: sc.lens } : state;
  return buildWikidoLocation(s, { rootSceneId: rootOf(state.topicId) });
}
const wrapLng = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;

// "Copy link": the Web Share sheet on phones, the clipboard everywhere else.
// `camera` (globe) pins the exact view; `withCard` keeps the open card in it.
async function share({ withCard = false, camera = null, story = false } = {}) {
  const cur = loc.value;
  const at = camera ? { lat: camera.lat, lng: wrapLng(camera.lng), zoom: camera.zoom } : cur.at;
  const target = locationFor({ ...cur, card: withCard ? cur.card : "", at: story ? null : at, intro: null, explore: false, story });
  const url = new URL(router.resolve(target).href, window.location.origin).href;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
  if (coarse && navigator.share) {
    try {
      await navigator.share({ title: topic.value?.title ? `${topic.value.title} — Wikido` : "Wikido", url });
      return;
    } catch (e) {
      if (e?.name === "AbortError") return; // the child closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    notify("Link copied");
  } catch {
    window.prompt("Copy this link", url);
  }
}
provide(WIKIDO_SHARE, share);

// ── route → journey ──────────────────────────────────────────────────────────
// Put `sceneId` on screen: stepping back along the journey trims it, a doorway
// from the current scene extends it, and anything else (a cold open, Forward)
// rebuilds the trail from the scene's natural ancestors.
function placeScene(pack, sceneId) {
  const j = journey.value;
  let cut = null;
  j.forEach((seg, si) => seg.scenes.forEach((id, ii) => {
    if (seg.topicId === pack.id && id === sceneId) cut = { si, ii };
  }));
  // switching perspective swaps the picture in place — same spot in the trail
  if (!cut) {
    const lastSeg = j[j.length - 1];
    const lastId = lastSeg?.scenes.at(-1);
    if (lastSeg && lastSeg.topicId === pack.id && lastId && baseSceneId(pack.scenes, lastId) === baseSceneId(pack.scenes, sceneId) && lastId !== sceneId) {
      journey.value = [...j.slice(0, -1), { ...lastSeg, scenes: [...lastSeg.scenes.slice(0, -1), sceneId] }];
      return;
    }
  }
  if (cut) {
    const atEnd = cut.si === j.length - 1 && cut.ii === j[cut.si].scenes.length - 1;
    if (!atEnd) {
      journey.value = j.slice(0, cut.si + 1).map((seg, i) => (i === cut.si ? { ...seg, scenes: seg.scenes.slice(0, cut.ii + 1) } : seg));
    }
    return;
  }
  const last = segment.value;
  const here = last ? packsById.value.get(last.topicId)?.scenes[last.scenes.at(-1)] : null;
  if (last && last.topicId === pack.id && here?.hotspots.some((h) => h.childSceneId === sceneId && !h.childTopicId)) {
    journey.value = [...j.slice(0, -1), { ...last, scenes: [...last.scenes, sceneId] }];
    return;
  }
  if (last && here?.hotspots.some((h) => h.childTopicId === pack.id && h.childSceneId === sceneId)) {
    journey.value = [...j, coldJourneySegment(pack, sceneId)]; // a cross-topic doorway
    return;
  }
  journey.value = [coldJourneySegment(pack, sceneId)];
}

let syncId = 0;
async function syncRoute() {
  const id = ++syncId;
  clearTimeout(camTimer); // a camera note from the previous place must not stick to this one
  const { topicId, sceneId, card, lens } = loc.value;
  if (!topicId) {
    if (journey.value.length) { stop(); journey.value = []; }
    return;
  }
  opening.value = true;
  try {
    const pack = await resolvePack(topicId);
    if (id !== syncId) return;
    if (!pack && !auth.initialized) return; // could be a draft: tried again once auth is known
    if (!pack) {
      notify("That world isn't open right now — here are all the worlds.");
      router.replace(locationFor({}));
      return;
    }
    const target = resolveWikidoTarget(pack, { sceneId, card, lens });
    if (target.notice) notify(target.notice);
    if (target.sceneId !== (sceneId || pack.rootSceneId) || target.card !== card || target.lens !== (lens || "")) {
      // a stale or switched-off link: settle the address bar on the nearest valid place
      router.replace(locationFor({ ...loc.value, topicId, sceneId: target.sceneId, card: target.card, lens: target.lens }));
    }
    placeScene(pack, target.displaySceneId);
  } finally {
    if (id === syncId) opening.value = false;
  }
}
watch(
  () => `${loc.value.topicId}|${loc.value.sceneId}|${loc.value.lens}|${auth.initialized ? 1 : 0}`,
  syncRoute,
  { immediate: true }
);

// ── actions: each real navigation pushes a route ─────────────────────────────
function openTopic(topicId, sceneId) {
  if (opening.value || !topicId) return;
  router.push(locationFor({ topicId, sceneId }));
}

// ── the book ─────────────────────────────────────────────────────────────────
const isGlobeWorld = computed(() => topic.value?.view === "globe");
// the picture is open over the page (a card or a perspective in the link implies it)
const immersive = computed(() => Boolean(scene.value && (isGlobeWorld.value || loc.value.explore || loc.value.card || loc.value.lens)));
const inBook = computed(() => !isGlobeWorld.value);
const bookScene = computed(() => (topic.value && scene.value && !isGlobeWorld.value
  ? topic.value.scenes[baseSceneId(topic.value.scenes, scene.value.id)] : null));
const chapters = computed(() => bookChapters(shelf.value)); // in the order the contents shows them
const chapterIndex = computed(() => chapters.value.findIndex((t) => t.id === topic.value?.id));
const pageList = computed(() => (bookScene.value ? bookPages(topic.value) : []));
const pageIndex = computed(() => pageList.value.indexOf(bookScene.value?.id));
const pageKey = computed(() => (bookScene.value ? `${topic.value.id}/${bookScene.value.id}` : ""));
const pageOrder = computed(() => (bookScene.value ? chapterIndex.value * 1000 + pageIndex.value : -1));
const pageTrail = computed(() => {
  if (!bookScene.value) return [];
  const { scenes } = topic.value;
  const ids = ancestorChain(scenes, bookScene.value.id).map((id) => baseSceneId(scenes, id));
  return [...new Set(ids)].filter((id) => id !== bookScene.value.id && scenes[id]).map((id) => ({ id, title: scenes[id].title }));
});
const canPrev = computed(() => Boolean(bookScene.value));
const canNext = computed(() => (bookScene.value
  ? pageIndex.value < pageList.value.length - 1 || (chapterIndex.value >= 0 && chapterIndex.value < chapters.value.length - 1)
  : chapters.value.length > 0));

// the whole book in order: contents, then each chapter's pages
async function turnPage(step) {
  if (opening.value) return;
  if (!bookScene.value) { openTopic(chapters.value[0]?.id); return; }
  const to = pageIndex.value + step;
  if (to >= 0 && to < pageList.value.length) {
    router.push(locationFor({ topicId: topic.value.id, sceneId: pageList.value[to] }));
    return;
  }
  const chapter = chapters.value[chapterIndex.value + step];
  if (step > 0) { openTopic(chapter?.id); return; }
  if (!chapter) { exit(); return; } // before the first page: the contents
  opening.value = true;
  let pack = null;
  try {
    pack = await resolvePack(chapter.id);
  } finally {
    opening.value = false;
  }
  openTopic(chapter.id, pack ? bookPages(pack).at(-1) : undefined);
}

// Explore: the picture opens over the page, on a card when one was asked for
function explore(card = "") {
  if (!bookScene.value) return;
  stop();
  router.push(locationFor({ topicId: topic.value.id, sceneId: bookScene.value.id, card, explore: true }));
}
// …and closing it returns to the page (Back, when the page is where we came from)
function closeExplore() {
  stop();
  if (!inBook.value) { exit(); return; }
  const page = locationFor({ topicId: topic.value.id, sceneId: baseSceneId(topic.value.scenes, scene.value.id) });
  if (window.history.state?.back === router.resolve(page).fullPath) router.back();
  else router.replace(page);
}
function openPage(sceneId) {
  router.push(locationFor({ topicId: topic.value.id, sceneId }));
}

// ── story mode: told from the page, the globe or the picture that is open ─────
// the scene a story starts on and follows: the book's page, or — on a globe
// world — the Earth itself or the picture open inside it
const storyScene = computed(() => (isGlobeWorld.value
  ? (scene.value ? baseSceneId(topic.value.scenes, scene.value.id) : "")
  : bookScene.value?.id || ""));
const storyOpen = computed(() => Boolean(
  loc.value.story && storyScene.value && (isGlobeWorld.value ? !loc.value.card && !loc.value.lens : !immersive.value),
));
function openStory() {
  if (!storyScene.value) return;
  stop();
  clearTimeout(camTimer);
  primeStoryAudio(); // inside the tap, so a phone lets it play
  router.push(locationFor({ topicId: topic.value.id, sceneId: storyScene.value, story: true }));
}
// the address follows the picture being told, without adding to the history
function storyPage(sceneId) {
  if (!storyOpen.value || sceneId === storyScene.value) return;
  router.replace(locationFor({ topicId: topic.value.id, sceneId, story: true }));
}
// leaving lands on what the story reached (`at`: the place on the globe)
function closeStory(sceneId, at = null) {
  const page = locationFor({ topicId: topic.value.id, sceneId, at });
  if (window.history.state?.back === router.resolve(page).fullPath) router.back();
  else router.replace(page);
}

function enter(spot) {
  if (!spot?.childSceneId || !topic.value) return;
  // a cross-topic doorway leaves this world entirely
  if (spot.childTopicId && spot.childTopicId !== topic.value.id) {
    enterWorld(spot.childTopicId, spot.childSceneId);
    return;
  }
  if (topic.value.scenes[spot.childSceneId]) {
    router.push(locationFor({ topicId: topic.value.id, sceneId: spot.childSceneId, explore: immersive.value && inBook.value }));
  }
}

// Step through a cross-topic doorway: load the other world first (bundled packs
// resolve on the spot; studio topics come from Firestore), then go there. A
// world that vanished leaves the child where they are.
async function enterWorld(worldId, sceneId) {
  if (opening.value) return;
  const stayImmersive = immersive.value;
  opening.value = true;
  try {
    const pack = await resolvePack(worldId);
    if (!pack?.scenes[sceneId]) {
      // dropping it from the directory turns the doorway into an explained dormant door
      const next = new Set(doorFailures.value);
      next.add(worldId);
      doorFailures.value = next;
      return;
    }
  } finally {
    opening.value = false;
  }
  router.push(locationFor({ topicId: worldId, sceneId, explore: stayImmersive && packsById.value.get(worldId)?.view !== "globe" }));
}

function navigate(target) {
  const explore = immersive.value && packsById.value.get(target.topicId)?.view !== "globe";
  router.push(locationFor({ topicId: target.topicId, sceneId: target.sceneId, explore }));
}

function exit() {
  stop();
  router.push(locationFor({}));
}

// open card: push when one opens or closes (Back closes it), replace when it
// merely switches to another card
function onCard(cardId) {
  const cur = loc.value;
  if (!cur.topicId || cardId === cur.card) return;
  // closing the card leaves the picture open
  const next = locationFor({ ...cur, card: cardId, explore: inBook.value });
  if (cur.card && cardId) router.replace(next);
  else router.push(next);
}
function onIntro(open) {
  if (loc.value.topicId) router.replace(locationFor({ ...loc.value, intro: open }));
}
// the globe camera moves constantly: remember it in the address bar (replace —
// never history), debounced so a drag is one write
function onCamera(camera) {
  clearTimeout(camTimer);
  camTimer = setTimeout(() => {
    if (!loc.value.topicId) return;
    router.replace(locationFor({ ...loc.value, at: { lat: camera.lat, lng: wrapLng(camera.lng), zoom: camera.zoom } }));
  }, 400);
}

// ── perspectives: one scene, several ways of looking at it ──────────────────
const lensList = computed(() => (topic.value && scene.value && !onGlobe.value ? sceneLenses(topic.value.scenes, scene.value.id) : []));
const activeLens = computed(() => (scene.value?.perspectiveOf ? scene.value.lens : MAIN_LENS));
const stageEl = ref(null);
// The Perspective Hall: a ring of hologram panels the child spins, taps to hear,
// and ENTERs (see components/wikido/WikidoPerspectiveHall.vue)
const hallOpen = ref(false);
const activeLensInfo = computed(() => lensList.value.find((l) => l.id === activeLens.value) || lensList.value[0] || null);
function openHall() {
  if (lensList.value.length < 2) return;
  stop();
  for (const l of lensList.value.slice(0, 8)) preloadImage(l.scene?.image?.src); // first panels paint from cache
  hallOpen.value = true;
}
function enterLens(id) {
  hallOpen.value = false;
  const to = lensList.value.find((l) => l.id === id);
  if (!to || !topic.value || id === activeLens.value) return;
  stop();
  // a perspective is a way of looking, not a new place: replace, never push
  router.replace(locationFor({ topicId: topic.value.id, sceneId: to.sceneId, intro: loc.value.intro, explore: true }));
}
// leaving the scene (or the list changing under it) closes the hall
watch(() => lensList.value.length < 2, (none) => { if (none) hallOpen.value = false; });
watch(() => scene.value?.id, () => { hallOpen.value = false; });

watch(
  () => Boolean(loc.value.topicId ? scene.value : contentsReady.value),
  (ready) => { if (ready) shown.value = true; },
  { immediate: true },
);

// the tab names the place being read, and goes back to the app's name on leaving
watch(
  () => wikidoPageTitle({ topicId: loc.value.topicId, topic: topic.value, scene: scene.value }),
  (title) => { if (title) document.title = title; },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.title = APP_TITLE;
  stop();
  clearTimeout(camTimer);
  clearTimeout(toastTimer);
});
</script>

<template>
  <div ref="stageEl" class="wikido">
    <!-- ── hold the backdrop while a linked world, or the shelf, loads ── -->
    <div
      v-if="!shown && (loc.topicId ? !topic && (!auth.initialized || opening) : !contentsReady)"
      class="wd-wait"
      role="status"
      aria-label="Opening Wikido"
    >
      <span class="material-symbols-rounded wd-wait-logo">travel_explore</span>
    </div>
    <!-- ── the book: contents, or one scene's page ─────────────────────── -->
    <WikidoBook
      v-else-if="inBook"
      :page-key="pageKey"
      :order="pageOrder"
      :topic-id="bookScene ? topic.id : ''"
      :covered="immersive || storyOpen"
      :can-prev="canPrev"
      :can-next="canNext"
      :can-share="Boolean(bookScene)"
      @turn="turnPage"
      @contents="exit"
      @home="router.push('/')"
      @share="share({})"
      @story="openStory"
    >
      <template #tools><WikidoMusic v-if="bookScene" :player="music" /></template>
      <WikidoBookPage
        v-if="bookScene"
        :key="pageKey"
        :topic="topic"
        :scene="bookScene"
        :chapter="chapterIndex + 1"
        :trail="pageTrail"
        :topic-directory="topicDirectory"
        :covered="immersive || storyOpen"
        @explore="explore"
        @open-scene="openPage"
        @open-door="enter"
      />
      <WikidoContents
        v-else
        :worlds="shelf"
        :inside="inside"
        :live="live"
        @loaded="onInside"
        :total-for="totalFor"
        :loading="cloudLoading"
        @open="openTopic"
      />
    </WikidoBook>

    <div v-if="storyOpen" class="wd-story">
      <WikidoStory
        :key="topic.id"
        :topic="topic"
        :scene-id="storyScene"
        @page="storyPage"
        @close="closeStory"
        @talking="(v) => (storyTalking = v)"
        @share="share({ story: true })"
      >
        <template #tools><WikidoMusic :player="music" /></template>
      </WikidoStory>
    </div>

    <!-- ── explorer: one immersive scene — a picture, or the 3D globe ── -->
    <div v-if="immersive && !storyOpen" class="wd-immersive" :class="{ 'wd-has-switch': isGlobeWorld }">
      <!-- a globe world, and every picture inside it, can be explored or told -->
      <div v-if="isGlobeWorld && !loc.card && !hallOpen" class="wd-switch">
        <BookModeSwitch mode="read" explore hint @pick="(m) => m === 'story' && openStory()" />
      </div>
      <WikidoGlobe
        v-if="onGlobe"
        :topic="topic"
        :scene="scene"
        :trail="trail"
        :topic-directory="topicDirectory"
        :card-id="loc.card"
        :intro="loc.intro"
        :camera="loc.at"
        @enter="enter"
        @navigate="navigate"
        @exit="exit"
        @card="onCard"
        @intro="onIntro"
        @camera="onCamera"
      >
        <template #tools><WikidoMusic :player="music" /></template>
      </WikidoGlobe>
      <WikidoScene
        v-else
        :topic="topic"
        :scene="scene"
        :trail="trail"
        :topic-directory="topicDirectory"
        :card-id="loc.card"
        :intro="loc.intro"
        :back-to-book="inBook"
        @enter="enter"
        @navigate="navigate"
        @exit="closeExplore"
        @card="onCard"
        @intro="onIntro"
      >
        <template #tools><WikidoMusic :player="music" /></template>
      </WikidoScene>
      <button
        v-if="!onGlobe && lensList.length > 1 && !hallOpen"
        type="button"
        class="wd-hallbtn"
        :aria-label="`Perspectives: ${lensList.length} ways to look at this place. Now: ${activeLensInfo?.lens?.name || 'Overview'}`"
        @click="openHall"
      >
        <span class="wd-hallbtn-gem" aria-hidden="true">{{ activeLensInfo?.lens?.emoji || '🔭' }}</span>
        <span class="wd-hallbtn-txt">
          <span class="wd-hallbtn-cap">Perspectives · {{ lensList.length }}</span>
          <span class="wd-hallbtn-name">{{ activeLensInfo?.lens?.name || 'Overview' }}</span>
        </span>
        <span class="material-symbols-rounded" aria-hidden="true">view_in_ar</span>
      </button>
      <WikidoPerspectiveHall
        v-if="hallOpen && lensList.length > 1"
        :lenses="lensList"
        :active="activeLens"
        @enter="enterLens"
        @close="hallOpen = false"
      />
    </div>

    <Transition name="wd-toast">
      <p v-if="toast" class="wd-toast" role="status">{{ toast }}</p>
    </Transition>
  </div>
</template>

<style scoped>
/* The whole module owns the viewport — the app nav is hidden for this route. */
.wikido {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow: hidden;
  background: radial-gradient(120% 90% at 20% 0%, #3B1D5E 0%, #241533 55%, #140B20 100%);
}

/* ── session splash (while Firebase resolves the shared visitor's session) ── */
.wd-wait {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}
.wd-wait-logo {
  font-size: 52px;
  color: #FDE68A;
  background: rgba(253, 230, 138, 0.14);
  border: 1.5px solid rgba(253, 230, 138, 0.4);
  border-radius: 20px;
  padding: 0.7rem;
  animation: wd-wait-pulse 1.2s ease-in-out infinite;
}
@keyframes wd-wait-pulse {
  0%, 100% { opacity: 0.55; transform: scale(0.97); }
  50% { opacity: 1; transform: scale(1.03); }
}

/* ── friendly notices ("Link copied", stale-link landings) ── */
.wd-toast {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 90;
  max-width: min(90vw, 440px);
  margin: 0;
  padding: 0.6rem 1.1rem;
  border-radius: 999px;
  background: rgba(30, 18, 52, .94);
  border: 1.5px solid rgba(253, 230, 138, .5);
  color: #FFF7EA;
  font-size: 0.95rem;
  font-weight: 700;
  text-align: center;
  box-shadow: 0 10px 30px rgba(0, 0, 0, .4);
}
.wd-toast-enter-active, .wd-toast-leave-active { transition: opacity .3s ease, transform .3s ease; }
.wd-toast-enter-from, .wd-toast-leave-to { opacity: 0; transform: translate(-50%, 10px); }

/* the immersive picture, over the book page */
.wd-immersive { position: absolute; inset: 0; z-index: 40; }
.wd-story { position: absolute; inset: 0; z-index: 45; }
/* the Explore / Story switch of a globe world, where the book has Read / Story */
.wd-switch { position: absolute; left: 0; right: 0; top: 10px; z-index: 36; display: flex; justify-content: center; pointer-events: none; }
.wd-switch > * { pointer-events: auto; }
.wd-has-switch :deep(.wd-hint), .wd-has-switch :deep(.wd-pan-hint) { top: 132px; }
/* narrower screens have no room between the crumbs and the tools: the switch
   takes the first row, as on the book, and that bar moves down */
@media (max-width: 1140px) {
  .wd-has-switch :deep(.wd-top) { top: 76px; }
  .wd-has-switch :deep(.wd-hint), .wd-has-switch :deep(.wd-pan-hint) { top: 132px; }
}
/* phones: the globe's hints clear the switch, the Back bar and the tools */
@media (max-width: 700px) {
  .wd-has-switch :deep(.music-toggle > span:last-child) { display: none; }
  .wd-has-switch :deep(.wd-hint), .wd-has-switch :deep(.wd-pan-hint) { top: 184px; }
}

/* the perspectives button: opens the hologram hall */
.wd-hallbtn {
  position: absolute; right: 20px; bottom: 20px; z-index: 26; display: flex; align-items: center; gap: .6rem;
  min-height: 60px; padding: .45rem .9rem .45rem .5rem; border-radius: 18px; cursor: pointer; font-family: inherit; color: #e0f2fe;
  border: 2px solid rgba(125, 211, 252, .7); background: linear-gradient(160deg, rgba(8, 20, 56, .88), rgba(16, 38, 90, .78));
  box-shadow: 0 0 22px rgba(56, 189, 248, .45), inset 0 0 14px rgba(56, 189, 248, .15); backdrop-filter: blur(6px);
  animation: wd-hallbtn-pulse 2.6s ease-in-out infinite; touch-action: manipulation;
}
.wd-hallbtn:hover, .wd-hallbtn:focus-visible { filter: brightness(1.15); outline: none; }
.wd-hallbtn-gem { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px; background: rgba(56, 189, 248, .22); font-size: 1.5rem; }
.wd-hallbtn-txt { display: flex; flex-direction: column; text-align: left; line-height: 1.15; }
.wd-hallbtn-cap { font-size: .68rem; letter-spacing: .14em; text-transform: uppercase; color: #7dd3fc; font-weight: 800; }
.wd-hallbtn-name { font-size: 1rem; font-weight: 800; }
@keyframes wd-hallbtn-pulse { 50% { box-shadow: 0 0 34px rgba(56, 189, 248, .8), inset 0 0 16px rgba(56, 189, 248, .25); } }
@media (max-width: 939px) { .wd-hallbtn { right: 12px; bottom: 74px; } }
@media (prefers-reduced-motion: reduce) { .wd-hallbtn { animation: none; } }
</style>
