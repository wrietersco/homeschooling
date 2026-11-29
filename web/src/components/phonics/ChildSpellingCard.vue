<!-- Parent-facing "Spelling" section on a child's card (Children page): the
     speller profile from Sound Splash's attempt log, and a practice list that
     can become the child's lesson list in one tap. Nothing here is shown to the
     child. Loads only when opened. -->
<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { saveSpellList, setBuddyEnabled, watchAttempts, watchBuddyEnabled } from "@/services/phonics";
import { MIN_TRIES, WINDOW_DAYS, buildProfile } from "@/lib/phonicsProfile";
import { practiceSet } from "@/lib/phonicsPractice";
import { parentSummary } from "@/lib/phonicsSummary";

const props = defineProps({
  familyId: { type: String, required: true },
  child: { type: Object, required: true }, // { id, name }
  canEdit: { type: Boolean, default: false },
});

const open = ref(false);
const records = ref(null); // null = loading
const loadError = ref(false);
const now = ref(Date.now());

let stop = null;
function unwatch() {
  stop?.();
  stop = null;
}
watch(
  () => [open.value, props.familyId, props.child.id],
  ([isOpen, familyId, childId]) => {
    unwatch();
    records.value = null;
    loadError.value = false;
    if (!isOpen) return;
    now.value = Date.now();
    stop = watchAttempts(
      familyId,
      childId,
      new Date(now.value - WINDOW_DAYS * 86_400_000),
      (list) => (records.value = list),
      () => (loadError.value = true),
    );
  },
  { immediate: true },
);
onBeforeUnmount(unwatch);

// The voice buddy in Sound Splash: off until a parent switches it on.
const buddy = ref(false);
const buddyError = ref("");
let stopBuddy = null;
watch(
  () => [open.value, props.familyId, props.child.id],
  ([isOpen, familyId, childId]) => {
    stopBuddy?.();
    stopBuddy = null;
    buddy.value = false;
    buddyError.value = "";
    if (isOpen) stopBuddy = watchBuddyEnabled(familyId, childId, (on) => (buddy.value = on));
  },
  { immediate: true },
);
onBeforeUnmount(() => stopBuddy?.());
async function toggleBuddy(event) {
  const on = event.target.checked;
  buddyError.value = "";
  try {
    await setBuddyEnabled(props.familyId, props.child.id, on);
    buddy.value = on;
  } catch {
    event.target.checked = buddy.value;
    buddyError.value = "Couldn't change that. Try again when online.";
  }
}

const profile = computed(() => (records.value ? buildProfile(records.value, { now: now.value }) : null));
const practice = computed(() => (profile.value ? practiceSet(profile.value, { now: now.value }) : null));
const patterns = computed(() => profile.value?.patterns.slice(0, 3) ?? []);

const summary = ref("");
watch([profile, practice], async ([p, set]) => {
  summary.value = p?.enough ? (await parentSummary(p, set)).text : "";
});

const TRENDS = {
  improving: "Getting more sounds right than in earlier weeks.",
  steady: "About the same as in earlier weeks.",
  slipping: "Fewer sounds right this week than before.",
  unknown: "Not enough attempts yet to show a trend.",
};
const percent = (n) => (n === null ? "" : `${Math.round(n * 100)}%`);

const saved = ref(""); // "", "saving", "done", "failed"
watch(practice, () => (saved.value = ""));
async function useAsList() {
  saved.value = "saving";
  try {
    await saveSpellList(props.familyId, props.child.id, practice.value.items);
    saved.value = "done";
  } catch {
    saved.value = "failed";
  }
}
</script>

<template>
  <div class="sp">
    <button type="button" class="sp-toggle" :aria-expanded="open" @click="open = !open">
      <span class="material-symbols-rounded">spellcheck</span>
      Spelling
      <span class="material-symbols-rounded">{{ open ? "expand_less" : "expand_more" }}</span>
    </button>

    <div v-if="open" class="sp-body">
      <p v-if="loadError" class="sp-error" role="alert">Couldn't load spelling progress. Check the connection and try again.</p>
      <p v-else-if="!profile" class="sp-muted">Loading…</p>

      <label v-if="canEdit" class="sp-buddy">
        <input type="checkbox" :checked="buddy" @change="toggleBuddy" />
        <span>
          <strong>Voice buddy in Sound Splash</strong>
          <small class="sp-muted">Asks what {{ child.name }} is making and gives clues. Uses the microphone and live voice minutes.</small>
        </span>
      </label>
      <p v-if="buddyError" class="sp-error" role="alert">{{ buddyError }}</p>

      <template v-if="!loadError && profile">
        <section v-if="!profile.enough" class="sp-empty">
          <strong>Not enough attempts yet</strong>
          <p class="sp-muted">
            {{ profile.triesCount }} of {{ MIN_TRIES }} word tries in the last four weeks. Play “Spell a word” in Sound
            Splash with {{ child.name }} chosen; {{ profile.needed }} more will show a picture of their spelling.
          </p>
        </section>

        <template v-else>
          <section class="sp-stage">
            <span class="sp-label">Spelling stage (estimate)</span>
            <strong>{{ profile.stage.label }}</strong>
            <p>{{ profile.stage.meaning }}</p>
          </section>

          <p class="sp-summary">{{ summary }}</p>

          <section>
            <h4>What to work on</h4>
            <p v-if="!patterns.length" class="sp-muted">No slip has shown up in two different words yet.</p>
            <ul class="sp-patterns">
              <li v-for="p in patterns" :key="p.key">
                <span class="sp-pattern">{{ p.label }}</span>
                <span class="sp-count">{{ p.count }}×</span>
                <span class="sp-examples">
                  <span v-for="x in p.examples.slice(0, 3)" :key="x.target + x.built">
                    <b>{{ x.built }}</b> for {{ x.target }}
                  </span>
                </span>
              </li>
            </ul>
          </section>

          <section v-if="profile.sounds.secure.length || profile.sounds.shaky.length">
            <h4>Sounds</h4>
            <p v-if="profile.sounds.secure.length" class="sp-chips">
              <span class="sp-muted">Secure</span>
              <span v-for="s in profile.sounds.secure" :key="s.sound" class="sp-chip good">{{ s.name }}</span>
            </p>
            <p v-if="profile.sounds.shaky.length" class="sp-chips">
              <span class="sp-muted">Shaky</span>
              <span v-for="s in profile.sounds.shaky" :key="s.sound" class="sp-chip work">{{ s.name }}</span>
            </p>
          </section>

          <section>
            <h4>Last four weeks</h4>
            <p class="sp-trend">{{ TRENDS[profile.trend.direction] }}</p>
            <ol class="sp-weeks" aria-label="Sounds right, week by week">
              <li v-for="w in profile.trend.weeks" :key="w.weeksAgo">
                <span class="sp-bar"><span :style="{ height: percent(w.sounds) || '0' }" /></span>
                <small>{{ w.sounds === null ? "—" : percent(w.sounds) }}</small>
                <small class="sp-muted">{{ w.weeksAgo ? `${w.weeksAgo}w ago` : "this week" }}</small>
              </li>
            </ol>
          </section>
        </template>

        <section v-if="profile.heart.mastered.length || profile.heart.tricky.length" class="sp-heart">
          <h4>Heart words</h4>
          <p class="sp-chips">
            <span v-for="w in profile.heart.mastered" :key="w" class="sp-chip good">✓ {{ w }}</span>
            <span v-for="w in profile.heart.tricky" :key="w" class="sp-chip work">♥ {{ w }}</span>
          </p>
          <p class="sp-muted">✓ right twice in a row without help · ♥ still tricky</p>
        </section>

        <section v-if="practice.items.length" class="sp-practice">
          <h4>Suggested practice</h4>
          <ul class="sp-chips">
            <li v-for="item in practice.items" :key="item.word" class="sp-chip" :title="item.why">
              <span aria-hidden="true">{{ item.picture }}</span> {{ item.word }}
            </li>
          </ul>
          <template v-if="canEdit">
            <button type="button" class="sp-use" :disabled="saved === 'saving' || saved === 'done'" @click="useAsList">
              {{ saved === "done" ? "Saved as lesson list" : `Use as ${child.name}'s lesson list` }}
            </button>
            <p class="sp-muted" role="status">
              {{ saved === "failed" ? "Couldn't save. Try again when online." : saved === "done" ? "Open Sound Splash → Spell a word to play it." : "Replaces the current list." }}
            </p>
          </template>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.sp { margin-top: 0.6rem; border-top: 1px solid #f1f5f9; padding-top: 0.5rem; }
.sp-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: none;
  border-radius: 999px;
  padding: 0.35rem 0.8rem;
  background: #f3e8ff;
  color: #5a2e91;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.sp-toggle .material-symbols-rounded { font-size: 18px; }
.sp-body { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 0.6rem; }
.sp-body p, .sp-body h4 { margin: 0; }
.sp-body h4 { margin-bottom: 0.3rem; font-size: 0.9rem; color: #334155; }
.sp-muted { color: #64748b; font-size: 0.82rem; }
.sp-buddy { display: flex; flex-direction: row; align-items: flex-start; gap: 0.5rem; cursor: pointer; }
.sp-buddy input { margin-top: 0.2rem; }
.sp-buddy span { display: flex; flex-direction: column; }
.sp-error { color: #b91c1c; }
.sp-stage { background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 12px; padding: 0.6rem 0.8rem; }
.sp-stage strong { display: block; font-size: 1.15rem; color: #5a2e91; }
.sp-stage p { font-size: 0.88rem; color: #334155; }
.sp-label { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; }
.sp-summary { font-size: 0.92rem; color: #1e293b; }
.sp-patterns { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
.sp-patterns li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.5rem; }
.sp-pattern { font-weight: 700; }
.sp-count { font-size: 0.78rem; color: #64748b; }
.sp-examples { display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; flex-basis: 100%; font-size: 0.85rem; color: #475569; }
.sp-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
.sp-chips + .sp-chips { margin-top: 0.35rem !important; }
.sp-chip { border-radius: 999px; padding: 0.15rem 0.65rem; background: #eef2ff; font-size: 0.85rem; font-weight: 600; }
.sp-chip.good { background: #dcfce7; color: #166534; }
.sp-chip.work { background: #ffe4ec; color: #9d174d; }
.sp-weeks { display: flex; gap: 0.75rem; margin: 0.4rem 0 0; padding: 0; list-style: none; }
.sp-weeks li { display: flex; flex-direction: column; align-items: center; gap: 0.1rem; min-width: 52px; }
.sp-bar { display: flex; align-items: flex-end; width: 22px; height: 44px; border-radius: 6px; background: #f1f5f9; overflow: hidden; }
.sp-bar span { width: 100%; background: #a78bfa; }
.sp-use { margin: 0.5rem 0 0.25rem; padding: 0.55rem 1rem; border: none; border-radius: 10px; background: #0b1f3a; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.sp-use:disabled { opacity: 0.6; cursor: default; }
</style>
