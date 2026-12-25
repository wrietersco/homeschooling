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
  triangle: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zm8 0h4v14h-4z",
  skipBack: "M6 6h2v12H6zm3.5 6 8.5 6V6z",
  skip: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 17.9A8 8 0 0 1 4.3 10L9 14.700V16a2 2 0 0 0 2 2zm6.900-2.500A2 2 0 0 0 16 16h-1v-3a1 1 0 0 0-1-1H8v-2h2a1 1 0 0 0 1-1V7h2a2 2 0 0 0 2-2v-.4a8 8 0 0 1 2.900 12.800z",
  book: "M21 5c-3-1.3-6.5-.7-9 1-2.5-1.7-6-2.3-9-1v14c3-1.3 6.5-.7 9 1 2.5-1.7 6-2.3 9-1z",
};
</script>

<template>
  <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path :d="PATHS[name]" /></svg>
</template>
