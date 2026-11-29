<!-- The word being spelled in a lesson: its picture and voice — never its
     letters. -->
<script setup>
defineProps({
  target: { type: Object, required: true }, // { word, picture }
  position: { type: Number, required: true },
  total: { type: Number, required: true },
  solved: { type: Boolean, default: false },
  single: { type: Boolean, default: false }, // one word the child asked for
});
defineEmits(["hear", "next", "stop"]);
</script>

<template>
  <section class="pt-card" aria-label="Spell this word">
    <button type="button" class="pt-picture" aria-label="Hear the word" @click="$emit('hear')">
      <span v-if="target.picture" class="pt-emoji" aria-hidden="true">{{ target.picture }}</span>
      <span class="material-symbols-rounded pt-hear">volume_up</span>
    </button>
    <div class="pt-body">
      <span class="pt-label">{{ solved ? "You spelled it!" : "Spell this word" }}</span>
      <span v-if="!single" class="pt-count">{{ position }} of {{ total }}</span>
      <div class="pt-actions">
        <button v-if="!single" type="button" class="pt-btn" :class="{ go: solved }" @click="$emit('next')">
          {{ solved ? "Next word" : "Skip" }}
        </button>
        <button type="button" class="pt-btn" :class="{ go: single && solved }" @click="$emit('stop')">
          {{ single && solved ? "Done" : "Stop" }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pt-card {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.7rem 0.5rem 0.5rem;
  background: #fff;
  border-radius: 22px;
  box-shadow: 0 10px 26px rgba(58, 43, 82, 0.25), inset 0 -4px 0 #f3e8ff;
  cursor: default;
}
.pt-picture {
  position: relative;
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border: 3px solid #ffd93d;
  border-radius: 18px;
  background: #fff8dc;
  cursor: pointer;
}
.pt-emoji { font-size: 40px; }
.pt-hear { position: absolute; right: -6px; bottom: -6px; padding: 2px; border-radius: 50%; background: #ffd93d; color: #7a5a00; font-size: 20px; }
.pt-picture .pt-hear:only-child { position: static; font-size: 34px; }
.pt-body { display: flex; flex-direction: column; gap: 2px; }
.pt-label { font-weight: 800; font-size: 0.95rem; }
.pt-count { font-size: 0.75rem; opacity: 0.7; }
.pt-actions { display: flex; gap: 0.35rem; }
.pt-btn {
  padding: 0.25rem 0.7rem;
  border: none;
  border-radius: 999px;
  background: #f3e8ff;
  color: #3a2b52;
  font: inherit;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}
.pt-btn.go { background: #7fe3a6; }
</style>
