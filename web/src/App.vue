<script setup>
import { RouterView, useRoute } from "vue-router";
import AppNav from "@/components/AppNav.vue";
import ContentBackfill from "@/components/ContentBackfill.vue";
import DemoBanner from "@/components/DemoBanner.vue";
import { isDemo } from "@/lib/demo";
const route = useRoute();
</script>

<template>
  <div class="app-shell" :class="{ 'is-demo': isDemo }">
    <DemoBanner v-if="isDemo" />
    <!-- Immersive routes (Wikido) own the whole screen — no nav chrome. -->
    <AppNav v-if="!route.meta.immersive" />
    <main
      class="app-main"
      :class="{ 'app-main-wide': route.meta.wide, 'app-main-immersive': route.meta.immersive, 'app-main-stage': route.meta.stage }"
    >
      <RouterView />
    </main>
    <ContentBackfill v-if="!isDemo" />
  </div>
</template>

<style scoped>
/* sticky headers and full-height pages leave room for the demo bar */
.app-shell.is-demo { --demo-bar: 36px; }
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.app-main {
  flex: 1;
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}
</style>
<style scoped>
.app-main-wide { max-width: none; padding: 0; background: #f5f6fa; }
.app-main-immersive { max-width: none; padding: 0; overflow: hidden; }
/* Home is one full-bleed painted scene. */
.app-main-stage { max-width: none; padding: 0; }
</style>
