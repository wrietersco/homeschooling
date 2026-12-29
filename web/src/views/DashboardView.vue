<script setup>
// The signed-in home: the painted world, with what each child is doing today.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useFamilyStore } from "@/stores/family";
import { useProfilesStore } from "@/stores/profiles";
import { useActivityStore } from "@/stores/activities";
import { usePlannerStore } from "@/stores/planner";
import { planByChild } from "@/lib/todayPlan";
import { characterFor, LEARNING_LINKS } from "@/lib/homeWorld";
import WorldScene from "@/components/home/WorldScene.vue";
import { isDemo } from "@/lib/demo";

const auth = useAuthStore();
const family = useFamilyStore();
const profiles = useProfilesStore();
const activityStore = useActivityStore();
const planner = usePlannerStore();

const PLACES = [
  { id: "observatory", name: "Wikido", to: "/wikido" },
  { id: "library", name: "Learning", menu: LEARNING_LINKS },
  { id: "tent", name: "Games", to: "/games" },
  { id: "garden", name: "Planner", to: "/planner" },
  { id: "lighthouse", name: "Guide", to: "/guide" },
]
  // said on the label before the click, for the places the demo keeps closed
  .map((p) => (isDemo && ["tent", "lighthouse"].includes(p.id) ? { ...p, note: "Not in the example" } : p));

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// A tab left open overnight must move on to the new day.
const now = ref(new Date());
const clock = setInterval(() => { now.value = new Date(); }, 60_000);
const todayKey = computed(() => keyOf(now.value));
const dateLabel = computed(() =>
  now.value.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
);

watch(
  [() => auth.familyId, todayKey],
  ([familyId, key]) => { if (familyId) planner.bind(familyId, [key]); },
  { immediate: true }
);

const blocks = computed(() => planner.dayBlocks[todayKey.value] || []);
const failed = computed(() => planner.error || profiles.childrenError || activityStore.error);
const loading = computed(() =>
  !profiles.childrenLoaded || activityStore.loading || !planner.loadedKeys.includes(todayKey.value)
);
const plan = computed(() =>
  planByChild(blocks.value, profiles.children).map((row, i) => {
    const done = row.items.filter((x) => x.done).length;
    return { ...row, done, next: row.items.findIndex((x) => !x.done), character: characterFor(i) };
  })
);

// Which single thing the panel should ask for.
const state = computed(() => {
  if (!auth.familyId) return "no-family";
  if (failed.value) return "error";
  if (loading.value) return "loading";
  if (!profiles.children.length) return "no-children";
  if (blocks.value.length) return "planned";
  if (!activityStore.activities.length) return "no-syllabus";
  return "nothing-today";
});

const greeting = computed(() => {
  const name = family.family?.name;
  return name && auth.familyId ? `As-salaamu alaykum, ${name}!` : "As-salaamu alaykum!";
});
const owlSays = computed(() => {
  if (state.value === "planned") {
    const left = plan.value.reduce((n, row) => n + row.items.length - row.done, 0);
    if (!left) return "All done for today. Well done!";
    return left === 1 ? "1 adventure today." : `${left} adventures today.`;
  }
  return {
    loading: "Getting today ready…",
    error: "I couldn't fetch today's plan.",
    "no-children": "Who are we teaching? Add a child.",
    "no-syllabus": "Let's find things to learn.",
    "nothing-today": "Shall we plan something?",
    "no-family": "This account has no family yet.",
  }[state.value];
});

const reload = () => window.location.reload();

// ── the family, one press away from today's plan ──
const showFamily = ref(false);
function ageOf(child) {
  if (!child.dob) return "";
  const born = new Date(`${child.dob}T00:00:00`);
  if (Number.isNaN(born.getTime())) return "";
  let years = now.value.getFullYear() - born.getFullYear();
  const beforeBirthday =
    now.value.getMonth() < born.getMonth() ||
    (now.value.getMonth() === born.getMonth() && now.value.getDate() < born.getDate());
  if (beforeBirthday) years -= 1;
  return years > 0 ? `Age ${years}` : "";
}

// ── long days: say what is still below the fold of the panel ──
const list = ref(null);
const more = ref("");
function measure() {
  const el = list.value;
  if (!el || el.scrollHeight - el.scrollTop - el.clientHeight < 8) { more.value = ""; return; }
  const edge = el.getBoundingClientRect().bottom;
  const hidden = [...el.querySelectorAll(".kid")]
    .filter((k) => k.querySelector("header").getBoundingClientRect().bottom > edge + 1)
    .map((k) => k.getAttribute("aria-label"));
  more.value = hidden.length ? `Also today: ${hidden.join(", ")}` : "More below";
}
const scrollMore = () => list.value?.scrollBy({ top: list.value.clientHeight * 0.8, behavior: "smooth" });
const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
watch(list, (el) => { observer?.disconnect(); if (el) observer?.observe(el); }, { flush: "post" });
watch([plan, showFamily], () => nextTick(measure), { flush: "post" });
onMounted(() => window.addEventListener("resize", measure));

onBeforeUnmount(() => {
  clearInterval(clock);
  planner.unbind();
  observer?.disconnect();
  window.removeEventListener("resize", measure);
});
</script>

<template>
  <WorldScene :places="PLACES">
    <template #greeting>
      <h1>{{ greeting }}</h1>
      <p>{{ owlSays }}</p>
    </template>

    <template #panel>
      <section class="plan today" aria-labelledby="today-h">
        <template v-if="!showFamily">
          <h2 id="today-h">Today's plan</h2>
          <p class="date">{{ dateLabel }}</p>

          <div v-if="state === 'no-family'" class="empty">
            <p>No family on this account. Family pages appear here once an account belongs to a family.</p>
            <RouterLink v-if="auth.isSuperAdmin" to="/platform" class="start">Open Platform</RouterLink>
          </div>

          <p v-else-if="state === 'loading'" class="empty" role="status">Loading today's plan…</p>

          <div v-else-if="state === 'error'" class="empty" role="alert">
            <p>Today's plan didn't load. Check your connection, then try again.</p>
            <button type="button" class="start" @click="reload">Try again</button>
          </div>

          <div v-else-if="state === 'no-children'" class="empty">
            <p>Add your first child, and their day will show up here.</p>
            <RouterLink to="/children" class="start">Add a child</RouterLink>
          </div>

          <div v-else-if="state === 'no-syllabus'" class="empty">
            <p>There are no activities yet. Build a syllabus to get some to plan.</p>
            <RouterLink to="/syllabus" class="start">Build a syllabus</RouterLink>
          </div>

          <div v-else-if="state === 'nothing-today'" class="empty">
            <p>{{ isDemo ? "No lessons today. The planner shows the rest of their week." : "Nothing is planned for today." }}</p>
            <RouterLink to="/planner" class="start">Open the planner</RouterLink>
          </div>

          <template v-else>
            <RouterLink to="/session" class="start">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor" /></svg>
              Start today
            </RouterLink>
            <div ref="list" class="kids" tabindex="0" role="region" aria-label="Today's lessons" @scroll="measure">
              <section v-for="row in plan" :key="row.child.id" class="kid" :aria-label="row.child.name">
                <header>
                  <span class="face" :style="{ background: row.character.tint }">
                    <img v-if="row.child.photo" class="photo" :src="row.child.photo" alt="" />
                    <img v-else class="pet" :src="row.character.src" alt="" />
                  </span>
                  <h3>{{ row.child.name }}</h3>
                  <span v-if="row.items.length" class="stars" role="img" :aria-label="`${row.done} of ${row.items.length} finished`">
                    <template v-if="row.items.length > 5">
                      <svg class="lit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" /></svg>
                      <b>{{ row.done }} of {{ row.items.length }}</b>
                    </template>
                    <template v-else>
                      <svg v-for="(item, n) in row.items" :key="item.id" :class="{ lit: n < row.done }" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
                      </svg>
                    </template>
                  </span>
                </header>
                <ol v-if="row.items.length">
                  <li v-for="(item, n) in row.items" :key="item.id" :class="{ done: item.done, next: n === row.next }">
                    <span class="dot" aria-hidden="true">
                      <svg v-if="item.done" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>
                    </span>
                    <span class="title">{{ item.title }}</span>
                    <span class="when">{{ item.done ? "Done" : n === row.next ? "Next" : item.time }}</span>
                  </li>
                </ol>
                <p v-else class="none">Nothing planned for {{ row.child.name }} today.</p>
              </section>
            </div>
            <button v-if="more" type="button" class="more" @click="scrollMore">{{ more }}</button>
          </template>
        </template>

        <div v-else class="family">
          <h2 id="today-h">Our family</h2>
          <h3>Children</h3>
          <ul v-if="profiles.children.length">
            <li v-for="child in profiles.children" :key="child.id"><span>{{ child.name }}</span><small>{{ ageOf(child) }}</small></li>
          </ul>
          <p v-else-if="profiles.childrenLoaded">No children added yet.</p>
          <RouterLink to="/children" class="text-link">{{ isDemo ? "See the children" : "Manage children" }}</RouterLink>

          <template v-if="family.profile?.guidingLight">
            <h3>Guiding light</h3>
            <p class="guiding">{{ family.profile.guidingLight }}</p>
          </template>

          <template v-if="family.members.length">
            <h3>Members ({{ family.members.length }})</h3>
            <ul>
              <li v-for="m in family.members" :key="m.uid"><span>{{ m.displayName || m.email }}</span><small>{{ m.role }}</small></li>
            </ul>
          </template>
        </div>

        <button v-if="auth.familyId" type="button" class="family-toggle" :aria-expanded="showFamily" @click="showFamily = !showFamily">
          {{ showFamily ? "Back to today" : "Our family" }}
        </button>
      </section>
    </template>
  </WorldScene>
</template>

<style scoped>
.date { font-size: 14px; color: var(--soft); padding: 0 4px; }
.empty { display: flex; flex-direction: column; gap: 6px; padding: 12px 4px 2px; line-height: 1.45; }

.kids { overflow-y: auto; min-height: 0; margin: 6px -6px 0; padding: 0 6px; scrollbar-width: thin; }
.kid { padding: 8px 0 4px; }
.kid + .kid { border-top: 1px solid #EBDDC8; }
.kid header { display: flex; align-items: center; gap: 10px; }
.face { flex: none; width: 52px; height: 52px; border-radius: 50%; overflow: hidden; box-shadow: 0 3px 8px rgba(92, 60, 50, .22); }
/* characters are exported as squares framed on the face */
.face img { display: block; width: 100%; height: 100%; object-fit: cover; }
.kid h3 { flex: 1; min-width: 0; font: 700 21px "Baloo 2", system-ui, sans-serif; overflow-wrap: anywhere; }
.stars { display: flex; align-items: center; color: #B9A88F; }
.stars svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linejoin: round; }
.stars svg.lit { color: #B77400; fill: #FFC33D; }
.stars b { margin-left: 5px; font-size: 14px; color: var(--ink); white-space: nowrap; }
.kid ol { margin-top: 4px; }
.kid li { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 8px; border-radius: 14px; font-size: clamp(14px, 1.2vw, 15px); line-height: 1.25; }
.dot { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; border: 2px solid #C8B594; }
.dot svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.done .dot { border-color: #2E7D4F; background: #2E7D4F; color: #fff; }
.done .title, .done .when { color: #4F6B55; }
.title { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.when { font-size: 13px; color: var(--soft); white-space: nowrap; }
.kid li.next { background: #FFEDB8; box-shadow: 0 0 0 2px #E8A522, 0 0 14px rgba(255, 185, 40, .55); margin: 3px 0; }
.next .dot { border-color: #A96A00; background: #FFC33D; }
.next .when { color: #5B3600; background: #fff; border-radius: 999px; padding: 1px 9px; font-weight: 800; }
.none { font-size: 14px; color: var(--soft); padding: 6px 8px; }

.more, .family-toggle { flex: none; min-height: 44px; border-radius: 14px; font-weight: 800; font-size: 14px; }
.plan .more { margin-top: 6px; background: #F3E7FF; color: #4B2478; }
.plan .family-toggle { margin: 6px 0 -6px; color: #4B2478; text-decoration: underline; text-underline-offset: 4px; }

.family { overflow-y: auto; min-height: 0; }
.family h3 { margin-top: 14px; padding: 0 4px; font: 700 18px "Baloo 2", system-ui, sans-serif; }
.family ul, .family p { padding: 0 4px; }
.family li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; overflow-wrap: anywhere; }
.family small { color: var(--soft); font-size: 13px; text-transform: capitalize; white-space: nowrap; }
.guiding { white-space: pre-wrap; font-size: 14px; line-height: 1.5; }
.plan .text-link { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: #4B2478; font-weight: 800; text-decoration: underline; }
</style>
