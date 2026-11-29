<!-- "Spell a word": pick who is playing and which words — the parent's own list
     for that child (edited here) or a starter set. -->
<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { saveSpellList, watchSpellList } from "@/services/phonics";
import { STARTER_SETS, normalizeTargets, starterTargets, targetProblem } from "@/lib/phonicsTargets";

const props = defineProps({
  familyId: { type: String, default: "" },
  children: { type: Array, default: () => [] }, // [{ id, name }]
  childId: { type: String, default: "" },
});
const emit = defineEmits(["update:childId", "start", "close"]);

const list = ref([]);
const editing = ref(false);
const word = ref("");
const picture = ref("");
const problem = ref("");

let stopWatching = null;
function unwatch() {
  stopWatching?.();
  stopWatching = null;
}
watch(
  () => [props.familyId, props.childId],
  ([familyId, childId]) => {
    unwatch();
    list.value = [];
    problem.value = "";
    if (familyId && childId) stopWatching = watchSpellList(familyId, childId, (words) => (list.value = words));
  },
  { immediate: true },
);
onBeforeUnmount(unwatch);

const childName = computed(() => props.children.find((c) => c.id === props.childId)?.name ?? "");

async function save(next) {
  problem.value = "";
  const before = list.value;
  list.value = normalizeTargets(next);
  try {
    await saveSpellList(props.familyId, props.childId, list.value);
  } catch {
    list.value = before;
    problem.value = "Couldn't save. Only parents can change the list, and you need to be online.";
  }
}

function add() {
  problem.value = targetProblem(word.value, list.value);
  if (problem.value) return;
  const entry = { word: word.value, picture: picture.value };
  word.value = picture.value = "";
  save([...list.value, entry]);
}

const remove = (w) => save(list.value.filter((t) => t.word !== w));
const start = (targets) => emit("start", targets);
</script>

<template>
  <section class="pls" aria-label="Spell a word">
    <header class="pls-head">
      <strong>Spell a word</strong>
      <button type="button" class="pls-x" aria-label="Close" @click="emit('close')">
        <span class="material-symbols-rounded">close</span>
      </button>
    </header>

    <div v-if="children.length" class="pls-row" role="radiogroup" aria-label="Who is playing?">
      <button
        v-for="c in children"
        :key="c.id"
        type="button"
        role="radio"
        class="pls-chip"
        :class="{ on: c.id === childId }"
        :aria-checked="c.id === childId"
        @click="emit('update:childId', c.id)"
      >
        {{ c.name }}
      </button>
    </div>
    <p v-else class="pls-note">Add a child on the Children page to keep word lists and progress.</p>

    <p class="pls-sub">Choose the words</p>
    <div class="pls-sets">
      <button v-if="list.length" type="button" class="pls-set mine" @click="start(list)">
        {{ childName }}'s list <small>{{ list.length }}</small>
      </button>
      <button v-for="s in STARTER_SETS" :key="s.id" type="button" class="pls-set" @click="start(starterTargets(s.id))">
        {{ s.name }}
      </button>
    </div>

    <template v-if="childId">
      <button type="button" class="pls-link" :aria-expanded="editing" @click="editing = !editing">
        {{ editing ? "Done editing" : `Edit ${childName}'s list (parents)` }}
      </button>
      <div v-if="editing" class="pls-editor">
        <ul class="pls-words">
          <li v-for="t in list" :key="t.word">
            <span aria-hidden="true">{{ t.picture || "🔊" }}</span> {{ t.word }}
            <button type="button" class="pls-x" :aria-label="`Remove ${t.word}`" @click="remove(t.word)">
              <span class="material-symbols-rounded">close</span>
            </button>
          </li>
        </ul>
        <form class="pls-add" @submit.prevent="add">
          <input v-model="word" aria-label="New word" placeholder="word" maxlength="24" autocapitalize="off" />
          <input v-model="picture" aria-label="Picture (emoji, optional)" placeholder="picture" maxlength="8" />
          <button type="submit" class="pls-set">Add</button>
        </form>
      </div>
      <p v-if="problem" class="pls-problem" role="alert">{{ problem }}</p>
    </template>
  </section>
</template>

<style scoped>
.pls {
  width: min(400px, 92vw);
  max-height: 100%;
  overflow: auto;
  padding: 0.7rem 0.9rem;
  background: #fff;
  border-radius: 22px;
  box-shadow: 0 14px 34px rgba(58, 43, 82, 0.28), inset 0 -4px 0 #f3e8ff;
  user-select: text;
  cursor: default;
}
.pls-head { display: flex; align-items: center; justify-content: space-between; }
.pls-row, .pls-sets { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.4rem; }
.pls-sub { margin: 0.6rem 0 0; font-size: 0.8rem; font-weight: 700; opacity: 0.7; }
.pls-note { margin: 0.4rem 0 0; font-size: 0.8rem; }
.pls-chip, .pls-set, .pls-link {
  border: 2px solid transparent;
  border-radius: 999px;
  padding: 0.35rem 0.8rem;
  background: #f3e8ff;
  color: #3a2b52;
  font: inherit;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
}
.pls-chip.on { border-color: #7b3fd1; background: #fff; }
.pls-set { background: #ffe9a8; }
.pls-set.mine { background: #7fe3a6; }
.pls-link { margin-top: 0.6rem; background: none; padding-left: 0; text-decoration: underline; }
.pls-words { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.3rem 0; padding: 0; list-style: none; }
.pls-words li { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.1rem 0.2rem 0.1rem 0.6rem; border-radius: 999px; background: #eef9ff; font-weight: 700; }
.pls-x { display: grid; place-items: center; border: none; background: none; color: #5a2e91; cursor: pointer; }
.pls-x .material-symbols-rounded { font-size: 17px; }
.pls-add { display: flex; gap: 0.35rem; }
.pls-add input { min-width: 0; flex: 1; padding: 0.35rem 0.6rem; border: 2px solid #d9c6ff; border-radius: 12px; font: inherit; }
.pls-add input:last-of-type { max-width: 84px; }
.pls-problem { margin: 0.35rem 0 0; color: #b3261e; font-size: 0.8rem; font-weight: 700; }
</style>
