<script setup>
// The book's few solid icons, inline so they never wait for an icon font.
defineProps({ name: { type: String, required: true } });
const PATHS = {
  play: "M3 9v6h4l5 5V4L7 9zm13.5 3c0-1.8-1-3.3-2.5-4v8c1.5-.7 2.5-2.2 2.5-4zM14 3.2v2.1c2.9.9 5 3.5 5 6.7s-2.1 5.8-5 6.7v2.1c4-.9 7-4.5 7-8.8s-3-7.9-7-8.8z",
  stop: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
  down: "M10 3h4v11l4.5-4.5 2.8 2.8L12 21.6l-9.3-9.3 2.8-2.8L10 14z",
  open: "M4 4h7v2.5H6.5V11H4zm9 0h7v7h-2.5V6.5H13zM4 13h2.5v4.5H11V20H4zm13.5 0H20v7h-7v-2.5h4.5z",
  tick: "m9.5 17.5-5-5 2.4-2.4 2.6 2.6 7.6-7.6 2.4 2.4z",
  prev: "M15.5 3 6.5 12l9 9 2.6-2.6L11.7 12l6.4-6.4z",
  next: "M8.5 3 5.9 5.6l6.4 6.4-6.4 6.4L8.5 21l9-9z",
};
</script>

<template>
  <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path :d="PATHS[name]" /></svg>
</template>
