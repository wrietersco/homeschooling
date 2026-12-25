<script setup>
// The signed-in home: what each child is doing today, and the way into it.
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useFamilyStore } from "@/stores/family";
import { useProfilesStore } from "@/stores/profiles";
import { useActivityStore } from "@/stores/activities";
import { usePlannerStore } from "@/stores/planner";
import { planByChild } from "@/lib/todayPlan";
import ChildAvatar from "@/components/ChildAvatar.vue";
import HikmahOwl from "@/components/home/HikmahOwl.vue";

const auth = useAuthStore();
const family = useFamilyStore();
const profiles = useProfilesStore();
const activityStore = useActivityStore();
const planner = usePlannerStore();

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
onBeforeUnmount(() => {
  clearInterval(clock);
  planner.unbind();
});

const blocks = computed(() => planner.dayBlocks[todayKey.value] || []);
const failed = computed(() => planner.error || profiles.childrenError || activityStore.error);
const loading = computed(() =>
  !profiles.childrenLoaded || activityStore.loading || !planner.loadedKeys.includes(todayKey.value)
);
const plan = computed(() => planByChild(blocks.value, profiles.children));

// Which single thing the "Today" panel should ask for.
const state = computed(() => {
  if (failed.value) return "error";
  if (loading.value) return "loading";
  if (!profiles.children.length) return "no-children";
  if (blocks.value.length) return "planned";
  if (!activityStore.activities.length) return "no-syllabus";
  return "nothing-today";
});

const reload = () => window.location.reload();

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
</script>

<template>
  <section class="home">
    <div v-if="!auth.familyId" class="panel empty">
      <h1>No family on this account</h1>
      <p>Family pages appear here once an account belongs to a family.</p>
      <RouterLink v-if="auth.isSuperAdmin" to="/platform" class="primary">Open Platform</RouterLink>
    </div>

    <template v-else>
      <header class="greeting">
        <div>
          <h1>As-salaamu alaykum, {{ family.family?.name || "your family" }}</h1>
          <p class="date">{{ dateLabel }}</p>
        </div>
        <HikmahOwl class="greeting-owl" />
      </header>

      <div class="columns">
        <div class="panel today" aria-live="polite">
          <div class="today-head">
            <h2>Today's plan</h2>
            <RouterLink v-if="state === 'planned'" to="/session" class="primary">
              <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>Start today
            </RouterLink>
          </div>

          <p v-if="state === 'loading'" class="note">Loading today's plan…</p>

          <div v-else-if="state === 'error'" class="empty" role="alert">
            <p>Today's plan didn't load. Check your connection, then try again.</p>
            <button type="button" class="primary" @click="reload">Try again</button>
          </div>

          <div v-else-if="state === 'no-children'" class="empty">
            <p>Add your first child, and their day will show up here.</p>
            <RouterLink to="/children" class="primary">Add a child</RouterLink>
          </div>

          <div v-else-if="state === 'no-syllabus'" class="empty">
            <p>There are no activities yet. Build a syllabus to get some to plan.</p>
            <RouterLink to="/syllabus" class="primary">Build a syllabus</RouterLink>
          </div>

          <div v-else-if="state === 'nothing-today'" class="empty">
            <p>Nothing is planned for today.</p>
            <RouterLink to="/planner" class="primary">Open the planner</RouterLink>
          </div>

          <template v-else>
            <section v-for="row in plan" :key="row.child.id" class="child-day">
              <h3>
                <ChildAvatar :child="row.child" :size="36" />
                <span>{{ row.child.name }}</span>
              </h3>
              <ul v-if="row.items.length">
                <li v-for="item in row.items" :key="item.id" :class="{ done: item.done }">
                  <span class="time">{{ item.time }}</span>
                  <span class="what">
                    <span class="title">{{ item.title }}</span>
                    <span v-if="item.subject" class="subject">{{ item.subject }}</span>
                  </span>
                  <span v-if="item.done" class="done-mark">
                    <span class="material-symbols-rounded" aria-hidden="true">check</span>Done
                  </span>
                </li>
              </ul>
              <p v-else class="note">Nothing planned for {{ row.child.name }} today.</p>
            </section>
          </template>
        </div>

        <div class="side">
          <section aria-labelledby="children-h">
            <h2 id="children-h">Children</h2>
            <ul v-if="profiles.children.length" class="children">
              <li v-for="child in profiles.children" :key="child.id">
                <ChildAvatar :child="child" :size="40" />
                <span class="name">{{ child.name }}</span>
                <span class="age">{{ ageOf(child) }}</span>
              </li>
            </ul>
            <p v-else-if="profiles.childrenLoaded" class="note">No children added yet.</p>
            <RouterLink to="/children" class="text-link">Manage children</RouterLink>
          </section>

          <nav aria-label="Shortcuts">
            <h2>Shortcuts</h2>
            <ul class="shortcuts">
              <li><RouterLink to="/planner"><span class="material-symbols-rounded" aria-hidden="true">calendar_month</span>Plan the week</RouterLink></li>
              <li><RouterLink to="/syllabus"><span class="material-symbols-rounded" aria-hidden="true">format_list_bulleted</span>Syllabus</RouterLink></li>
              <li><RouterLink to="/guide"><span class="material-symbols-rounded" aria-hidden="true">chat_bubble</span>Ask the guide</RouterLink></li>
              <li><RouterLink to="/games"><span class="material-symbols-rounded" aria-hidden="true">sports_esports</span>Children's games</RouterLink></li>
            </ul>
          </nav>

          <section v-if="family.profile?.guidingLight" class="guiding">
            <h2>Guiding light</h2>
            <p>{{ family.profile.guidingLight }}</p>
          </section>

          <section v-if="family.members.length">
            <h2>Members ({{ family.members.length }})</h2>
            <ul class="members">
              <li v-for="m in family.members" :key="m.uid">
                <span class="name">{{ m.displayName || m.email }}</span>
                <span class="role">{{ m.role }}</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.home { color: var(--ink); }
h1, h2, h3 { margin: 0; font-family: var(--font-display); line-height: 1.2; }
h1 { font-size: clamp(1.7rem, 3.4vw, 2.4rem); text-wrap: balance; overflow-wrap: anywhere; }
h2 { font-size: 1.2rem; }
h3 { display: flex; align-items: center; gap: 0.6rem; font-size: 1.15rem; }
p { margin: 0; line-height: 1.6; }
ul { list-style: none; margin: 0; padding: 0; }

.greeting { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem; }
.date { color: var(--ink-2); font-size: 1.05rem; margin-top: 0.25rem; }
.greeting-owl { width: 96px; flex-shrink: 0; }

.columns { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 2rem; align-items: start; }
.panel { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 1.5rem; }
.today-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; min-height: 48px; }
.today-head h2 { font-size: 1.45rem; }

.primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  min-height: 48px;
  padding: 0 1.4rem;
  border: none;
  border-radius: 12px;
  background: var(--accent);
  color: #fff;
  font: inherit;
  font-weight: 700;
  font-size: 1.05rem;
  text-decoration: none;
  cursor: pointer;
}
.primary:hover { background: var(--accent-strong); }

.empty { display: flex; flex-direction: column; align-items: flex-start; gap: 1rem; margin-top: 1rem; }
.empty p { font-size: 1.1rem; color: var(--ink-2); max-width: 32rem; }
.note { color: var(--ink-2); margin-top: 0.75rem; }

.child-day { margin-top: 1.5rem; }
.child-day ul { margin-top: 0.6rem; }
.child-day li {
  display: grid;
  grid-template-columns: 4.5rem minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: baseline;
  padding: 0.75rem 0;
  border-top: 1px solid var(--line);
}
.time { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--accent-strong); }
.what { display: flex; flex-direction: column; overflow-wrap: anywhere; }
.title { font-size: 1.05rem; font-weight: 600; }
.subject { font-size: 0.9rem; color: var(--ink-2); }
.done .title { color: var(--ink-2); }
.done-mark { display: inline-flex; align-items: center; gap: 0.15rem; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--mint); color: var(--mint-text); font-size: 0.85rem; font-weight: 700; }
.done-mark .material-symbols-rounded { font-size: 16px; }

.side { display: flex; flex-direction: column; gap: 2rem; padding-top: 0.5rem; min-width: 0; }
.side h2 { margin-bottom: 0.5rem; }
.children li { display: flex; align-items: center; gap: 0.75rem; padding: 0.4rem 0; }
.name { flex: 1; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.age { color: var(--ink-2); font-size: 0.9rem; }
.text-link { display: inline-flex; align-items: center; min-height: 44px; color: var(--accent-strong); font-weight: 600; }
.shortcuts a {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 48px;
  border-top: 1px solid var(--line);
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
}
.shortcuts a:hover { color: var(--accent-strong); }
.shortcuts .material-symbols-rounded { font-size: 22px; color: var(--accent); }
.guiding { border-left: 3px solid var(--pink); padding-left: 1rem; }
.guiding p { color: var(--ink-2); white-space: pre-wrap; font-size: 0.95rem; }
.members li { display: flex; gap: 0.5rem; padding: 0.3rem 0; font-size: 0.95rem; }
.role { color: var(--ink-2); font-size: 0.85rem; text-transform: capitalize; }

@media (max-width: 860px) {
  .columns { grid-template-columns: minmax(0, 1fr); }
  .panel { padding: 1.1rem; }
  .today-head .primary { width: 100%; }
  .greeting-owl { width: 68px; }
}
</style>
