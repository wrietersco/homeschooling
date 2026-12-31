<script setup>
// The landing page, for visitors and for accounts with no family yet. Signed-in
// families never see it: the router sends them to their dashboard.
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { DEMO_ENABLED, DEMO_BASE } from "@/lib/demo";
import { LEARNING_LINKS } from "@/lib/homeWorld";
import WorldScene from "@/components/home/WorldScene.vue";

const auth = useAuthStore();

const cta = computed(() => {
  if (!auth.user) return { to: "/login", label: "Start the adventure" };
  if (auth.isSuperAdmin) return { to: "/platform", label: "Open Platform" };
  return { to: "/onboarding", label: "Finish setting up" };
});

// What a place needs before it can be opened, said on its label.
function locked(path) {
  if (!auth.user) return { to: { path: "/login", query: { redirect: path } }, note: "Sign in" };
  if (auth.isSuperAdmin) return { to: path };
  return { to: "/onboarding", note: "Set up first" };
}

const places = computed(() => [
  { id: "observatory", name: "Wikido", to: "/wikido" },
  // A superadmin can open every page, so the library offers its choice.
  { id: "library", name: "Learning", ...(auth.user && auth.isSuperAdmin ? { menu: LEARNING_LINKS } : locked("/curriculum")) },
  // open to everyone, so no label and no sign-in on the way
  { id: "tent", name: "Games", to: "/games" },
  { id: "garden", name: "Planner", ...locked("/planner") },
  { id: "lighthouse", name: "Guide", ...locked("/guide") },
]);
</script>

<template>
  <WorldScene :places="places">
    <template #greeting>
      <strong>As-salaamu alaykum!</strong>
      <p>Choose a place to look inside.</p>
    </template>

    <template #panel>
      <section class="plan welcome" aria-labelledby="welcome-h">
        <h1 id="welcome-h">Plan your homeschool day, then teach it from one screen.</h1>
        <RouterLink class="start" :to="cta.to">{{ cta.label }}</RouterLink>
        <!-- a full page load: the demo starts its own copy of the app -->
        <a v-if="DEMO_ENABLED && !auth.user" class="secondary" :href="DEMO_BASE">See a live example</a>
        <RouterLink class="secondary" to="/wikido">Try Wikido</RouterLink>
        <p class="free">Wikido, our picture encyclopedia, needs no account.</p>
        <RouterLink class="privacy" to="/pricing">Pricing</RouterLink>
        <!-- a static page, not an app route: a full page load -->
        <a class="privacy" href="/free-encyclopedia-for-kids">What Wikido gives your child, free</a>
        <RouterLink class="privacy" to="/privacy">Privacy</RouterLink>
      </section>
    </template>
  </WorldScene>
</template>

<style scoped>
.welcome h1 { font: 700 clamp(26px, 2.1vw, 34px)/1.15 "Baloo 2", system-ui, sans-serif; text-wrap: balance; padding: 2px 4px 4px; }
.welcome .secondary {
  display: flex; align-items: center; justify-content: center; min-height: 52px; margin-top: 8px; border-radius: 999px;
  background: #FFD98A; box-shadow: 0 4px 10px rgba(150, 95, 20, .25); font: 700 20px "Baloo 2", system-ui, sans-serif;
}
.free { font-size: 14px; color: var(--soft); padding: 8px 4px 0; text-align: center; }
.privacy { display: block; padding: 8px 4px 2px; text-align: center; font-size: 13px; color: var(--soft); }
</style>
