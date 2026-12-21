<script setup>
// Studio: one world's own background music — generate with Lyria, listen, remove.
// The server owns the list; this panel only shows what it returns.
import { ref } from "vue";
import { generateWikidoMusic, removeWikidoMusic } from "@/services/wikidoAdmin";

const props = defineProps({
  topicId: { type: String, required: true },
  tracks: { type: Array, default: () => [] },
});
const emit = defineEmits(["change"]);

const MODELS = [
  { id: "lyria-4", label: "Lyria 4 — full song, ~$0.10" },
  { id: "lyria-3.5", label: "Lyria 3.5 — full song, ~$0.08" },
  { id: "lyria-3-clip-preview", label: "Lyria 3 Clip — 30 s, ~$0.04" },
];
const model = ref(MODELS[0].id);
const busy = ref("");
const error = ref("");

async function run(key, work) {
  if (busy.value) return;
  busy.value = key;
  error.value = "";
  try {
    emit("change", (await work()).music);
  } catch (e) {
    error.value = e?.message || "That did not work. Please try again.";
  } finally {
    busy.value = "";
  }
}
const generate = () => run("generate", () => generateWikidoMusic({ topicId: props.topicId, model: model.value }));
const remove = (track) => {
  if (!window.confirm(`Remove “${track.title}” from this world? The file is deleted.`)) return;
  run(track.id, () => removeWikidoMusic({ topicId: props.topicId, trackId: track.id }));
};
</script>

<template>
  <details class="wm-panel">
    <summary>🎵 World music <span class="wm-count">{{ tracks.length ? `${tracks.length} own track${tracks.length === 1 ? '' : 's'}` : 'automatic mood music' }}</span></summary>
    <p class="wm-hint">Without its own tracks, each page plays a mood that matches it. Tracks made here replace those moods for the whole world.</p>
    <div class="wm-row">
      <select v-model="model" aria-label="Music model" :disabled="Boolean(busy)">
        <option v-for="m in MODELS" :key="m.id" :value="m.id">{{ m.label }}</option>
      </select>
      <button type="button" class="wm-generate" :disabled="Boolean(busy)" @click="generate">
        {{ busy === 'generate' ? 'Composing… about half a minute' : 'Generate music for this world' }}
      </button>
    </div>
    <p v-if="error" class="wm-error" role="alert">{{ error }}</p>
    <ul v-if="tracks.length">
      <li v-for="t in tracks" :key="t.id">
        <span class="wm-title">{{ t.title }} <small>{{ t.model }}</small></span>
        <audio controls preload="none" :src="t.src" :aria-label="`Listen to ${t.title}`"></audio>
        <button type="button" class="wm-remove" :disabled="Boolean(busy)" @click="remove(t)">{{ busy === t.id ? 'Removing…' : 'Remove' }}</button>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.wm-panel { margin: .75rem 0; padding: .6rem .8rem; border: 1px solid rgba(127,127,127,.3); border-radius: 12px; }
.wm-panel summary { cursor: pointer; font-weight: 600; }
.wm-count { font-weight: 400; opacity: .7; margin-left: .4rem; font-size: .85rem; }
.wm-hint { font-size: .85rem; opacity: .75; margin: .5rem 0; }
.wm-row { display: flex; gap: .5rem; flex-wrap: wrap; }
.wm-panel ul { list-style: none; padding: 0; margin: .75rem 0 0; }
.wm-panel li { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; padding: .35rem 0; }
.wm-title { flex: 1 1 10rem; }
.wm-title small { opacity: .6; margin-left: .3rem; }
.wm-panel audio { height: 32px; max-width: 100%; }
.wm-error { color: #b91c1c; font-size: .85rem; }
</style>
