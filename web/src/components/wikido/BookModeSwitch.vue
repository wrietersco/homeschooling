<script setup>
// Two ways to enjoy a page: read it, or watch it as a story.
import BookIcon from "./BookIcon.vue";

defineProps({
  mode: { type: String, required: true }, // "read" | "story"
  hint: { type: Boolean, default: false }, // draw the eye to the other one, briefly
  explore: { type: Boolean, default: false }, // on a globe world the first side is "Explore"
});
defineEmits(["pick"]);
</script>

<template>
  <nav class="sw" :class="{ hint }" aria-label="How to enjoy this page">
    <button type="button" data-mode="read" :aria-pressed="mode === 'read'" @click="$emit('pick', 'read')"><BookIcon :name="explore ? 'globe' : 'book'" />{{ explore ? "Explore" : "Read" }}</button>
    <button type="button" data-mode="story" :aria-pressed="mode === 'story'" @click="$emit('pick', 'story')"><BookIcon name="triangle" />Story</button>
  </nav>
</template>

<style scoped>
.sw { display: flex; gap: 4px; padding: 5px; border-radius: 999px; background: rgba(20, 11, 32, .88); box-shadow: 0 8px 24px rgba(0, 0, 0, .45), 0 0 0 1px rgba(255, 255, 255, .18); }
.sw button { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: none; color: #fff3dc; font: 700 17px "Literata Variable", Georgia, serif; white-space: nowrap; cursor: pointer; touch-action: manipulation; }
.sw button[aria-pressed="true"] { background: #ffc94d; color: #2b2118; }
.sw button:focus-visible { outline: 4px solid #6fb1ff; outline-offset: 2px; }
.sw :deep(svg) { width: 22px; height: 22px; fill: currentColor; }
.sw.hint button[aria-pressed="false"] { animation: sw-hint 1.6s ease-in-out 3; }
@keyframes sw-hint { 50% { background: rgba(255, 201, 77, .35); box-shadow: 0 0 0 6px rgba(255, 201, 77, .18); } }
@media (max-width: 700px) { .sw button { padding: 0 18px; } }
</style>
