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
        <!-- /free-encyclopedia-for-kids is a static page, not an app route: a full page load -->
        <p class="free">Free, no account needed. <a class="tap" href="/free-encyclopedia-for-kids">What's inside</a></p>
        <div class="foot">
          <RouterLink class="tap" to="/pricing">Pricing</RouterLink>
          <RouterLink class="tap" to="/privacy">Privacy</RouterLink>
        </div>
      </section>
    </template>
  </WorldScene>
</template>

<style scoped>
/* one even edge all round, and one even step between the buttons */
.welcome.plan { padding: 14px; }
.welcome .start { margin: 10px 0 0; }
.welcome h1 { font: 700 clamp(26px, 2.1vw, 34px)/1.15 "Baloo 2", system-ui, sans-serif; text-wrap: balance; padding: 2px 4px 4px; }
.welcome .secondary {
  display: flex; align-items: center; justify-content: center; min-height: 52px; margin-top: 10px; border-radius: 999px;
  background: #FFD98A; box-shadow: 0 4px 10px rgba(150, 95, 20, .25); font: 700 20px "Baloo 2", system-ui, sans-serif;
}
.free { font-size: 13px; line-height: 20px; color: var(--soft); padding-top: 12px; text-align: center; white-space: nowrap; }
.foot {
  display: flex; justify-content: center; gap: 40px; margin-top: 12px; padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--soft) 28%, transparent); font-size: 14px; line-height: 20px;
}
/* text-sized to look at and to focus, 44px to tap */
.welcome .tap { position: relative; color: #5E3391; font-weight: 800; text-decoration: underline; text-underline-offset: 3px; border-radius: 4px; }
.welcome .tap::after { content: ""; position: absolute; left: -8px; right: -8px; top: 50%; height: 44px; translate: 0 -50%; }
/* a slimmer ring than the scene's, so it doesn't cover the words beside it */
.welcome .tap:focus-visible { outline-width: 2px; outline-offset: 1px; box-shadow: none; }
</style>
