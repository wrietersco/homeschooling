<script setup>
// The painted world shared by the signed-in home and the visitor page. The
// places are real links; the parent supplies the panel and what the owl says.
//
// places: [{ id, name, to?, menu?: [{ label, to }], note? }] — `note` is shown on
// the label before the click (for example "Sign in").
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { HERO, PHONE_QUERY, PLACES, SCENE, useMediaQuery } from "@/lib/homeWorld";
import owl from "@/assets/home/owl.webp";
import "./world.css";

const props = defineProps({ places: { type: Array, required: true } });

const phone = useMediaQuery(PHONE_QUERY);
const items = computed(() =>
  props.places.map((p) => ({ ...PLACES.find((g) => g.id === p.id), ...p }))
);

// Hit box as CSS, plus where to draw the same slice of the picture for the lift.
function boxStyle({ box: [x, y, w, h] }) {
  return { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` };
}
const sceneUrl = ref("");
function liftStyle({ box: [x, y, w, h] }) {
  return {
    backgroundImage: sceneUrl.value ? `url("${sceneUrl.value}")` : "none",
    backgroundPosition: `${(x / (100 - w)) * 100}% ${(y / (100 - h)) * 100}%`,
    backgroundSize: `${10000 / w}% ${10000 / h}%`,
  };
}
const onSceneLoad = (e) => { sceneUrl.value = e.target.currentSrc || e.target.src; };

const openId = ref(null);
const root = ref(null);
const toggle = (id) => { openId.value = openId.value === id ? null : id; };
function onDocClick(e) {
  if (openId.value && !e.target.closest?.(`[data-place="${openId.value}"]`)) openId.value = null;
}
function onKeydown(e) {
  if (e.key !== "Escape" || !openId.value) return;
  root.value?.querySelector(`[data-place="${openId.value}"] > button`)?.focus();
  openId.value = null;
}
onMounted(() => {
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("keydown", onKeydown);
});

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 9) % 97}%`, top: `${30 + ((i * 23) % 60)}%`,
  animationDelay: `-${i * 1.7}s`, animationDuration: `${11 + (i % 5) * 2}s`,
}));
// window light, library door and the two meadow lanterns
const GLOWS = [[89.4, 52.5, 6], [60.4, 56, 7], [23.8, 91, 7], [5.6, 84, 7]].map(([x, y, s], i) => ({
  left: `${x}%`, top: `${y}%`, width: `${s}%`, animationDelay: `-${i}s`,
}));
</script>

<template>
  <div ref="root">
    <!-- Phone and tablet: greeting, panel, then the places as picture tiles. -->
    <div v-if="phone" class="world-phone">
      <div class="hero">
        <img class="hero-art" :src="HERO.src" :srcset="HERO.srcset" sizes="100vw" alt="" fetchpriority="high" />
        <div class="bubble"><slot name="greeting" /></div>
        <img class="owl" :src="owl" alt="Hikmah the owl, waving" width="520" height="640" />
      </div>
      <slot name="panel" />
      <h2 class="where">Where to next?</h2>
      <ul class="tiles">
        <li v-for="p in items" :key="p.id" :data-place="p.id">
          <component
            :is="p.menu ? 'button' : RouterLink"
            class="tile"
            v-bind="p.menu ? { type: 'button', 'aria-expanded': openId === p.id } : { to: p.to }"
            @click="p.menu && toggle(p.id)"
          >
            <img :src="p.tile" alt="" loading="lazy" />
            <span class="label">{{ p.name }}<small v-if="p.note">{{ p.note }}</small></span>
          </component>
          <ul v-if="p.menu && openId === p.id" class="choice">
            <li v-for="link in p.menu" :key="link.to"><RouterLink :to="link.to">{{ link.label }}</RouterLink></li>
          </ul>
        </li>
      </ul>
    </div>

    <!-- Desktop: one picture edge to edge, everything else on top of it. -->
    <div v-else class="world">
      <div class="greeter" :class="{ quiet: openId }">
        <img class="owl" :src="owl" alt="Hikmah the owl, waving" width="520" height="640" />
        <div class="bubble"><slot name="greeting" /></div>
      </div>
      <slot name="panel" />
      <div class="stage">
        <img
          class="scene" :src="SCENE.src" :srcset="SCENE.srcset" alt="" fetchpriority="high"
          sizes="max(100vw, calc((100vh - 64px) * 1.7917))" @load="onSceneLoad"
        />
        <i v-for="(g, i) in GLOWS" :key="`g${i}`" class="glow" :style="g" aria-hidden="true" />
        <div v-for="p in items" :key="p.id" class="spot" :class="[p.id, { open: openId === p.id }]" :style="boxStyle(p)" :data-place="p.id">
          <component
            :is="p.menu ? 'button' : RouterLink"
            class="place"
            v-bind="p.menu ? { type: 'button', 'aria-expanded': openId === p.id } : { to: p.to }"
            @click="p.menu && toggle(p.id)"
          >
            <span class="lift" :style="liftStyle(p)" aria-hidden="true" />
            <span class="label">{{ p.name }}<small v-if="p.note">{{ p.note }}</small></span>
          </component>
          <ul v-if="p.menu && openId === p.id" class="choice">
            <li v-for="link in p.menu" :key="link.to"><RouterLink :to="link.to">{{ link.label }}</RouterLink></li>
          </ul>
        </div>
      </div>
      <div class="drift" aria-hidden="true"><i v-for="(m, i) in MOTES" :key="i" class="mote" :style="m" /></div>
    </div>
  </div>
</template>
