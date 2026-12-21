<script setup>
// A die-cut sticker: the page's picture, zoomed on one subject so it reads small.
import { computed } from "vue";
import { chapterTheme, tiltOf } from "@/lib/wikido/book";

const props = defineProps({
  topicId: { type: String, required: true },
  title: { type: String, default: "" },
  img: { type: String, default: "" },
  x: { type: Number, default: null },
  y: { type: Number, default: null },
});
const at = (v) => Math.round(Math.max(0, Math.min(100, (v - 20) / 0.6)));
const picture = computed(() => ({
  backgroundImage: `url("${props.img}")`,
  ...(props.x != null && props.y != null ? { backgroundSize: "auto 250%", backgroundPosition: `${at(props.x)}% ${at(props.y)}%` } : {}),
}));
</script>

<template>
  <span class="sticker" :style="[chapterTheme(topicId), { '--r': `${tiltOf(title)}deg` }]" role="img" :aria-label="`Sticker: ${title}`">
    <i :style="picture"></i>
  </span>
</template>
