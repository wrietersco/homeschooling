<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import owlMark from "@/assets/home/owl-mark.webp";

const auth = useAuthStore();

// Line icons, so the header needs no icon font.
const ICONS = {
  home: "M3 11 12 4l9 7M6 10v9h12v-9",
  planner: "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4",
  play: "M9 6l9 6-9 6z",
  games: "M7 8h10a4 4 0 014 5l-1 4-3 1-3-3h-4l-3 3-3-1-1-4a4 4 0 014-5zM8 11v4M6 13h4M16 12h.1",
  learning: "M4 6c3-1 6 0 8 2 2-2 5-3 8-2v12c-3-1-6 0-8 2-2-2-5-3-8-2zM12 8v12",
  guide: "M5 5h14v11h-8l-4 4v-4H5z",
  down: "M7 10l5 5 5-5",
  menu: "M5 7h14M5 12h14M5 17h14",
  close: "M6 6l12 12M18 6L6 18",
};
const route = useRoute();
const router = useRouter();

const inFamily = computed(() => Boolean(auth.user && auth.hasFamily));
const homeTo = computed(() => (inFamily.value ? "/dashboard" : "/"));
const userName = computed(() => auth.user?.displayName || auth.user?.email?.split("@")[0] || "Account");
const firstName = computed(() => userName.value.trim().split(/\s+/)[0]);
const initial = computed(() => firstName.value.charAt(0).toUpperCase());

// Menus are plain disclosures (a button with aria-expanded over ordinary
// links), not ARIA menus: no arrow-key widget is implemented, so none is
// promised. Only one is open at a time. On small screens the same groups are
// shown open inside one sheet.
const openMenu = ref(null); // "games" | "learning" | "account" | null
const sheetOpen = ref(false);
const navEl = ref(null);

const under = (...prefixes) => computed(() => prefixes.some((p) => route.path === p || route.path.startsWith(`${p}/`)));
const gamesActive = under("/games", "/explore", "/phonics", "/wikido");
const learningActive = under("/curriculum", "/syllabus", "/skills");
const accountActive = under("/children", "/guardians", "/profile", "/subscription", "/platform");

const toggle = (name) => { openMenu.value = openMenu.value === name ? null : name; };
const shown = (name) => sheetOpen.value || openMenu.value === name;
function closeAll() {
  openMenu.value = null;
  sheetOpen.value = false;
}

function onDocClick(e) {
  if (!navEl.value) return;
  if (!navEl.value.contains(e.target)) return closeAll();
  if (openMenu.value && !e.target.closest?.(`[data-menu="${openMenu.value}"]`)) openMenu.value = null;
}
function onKeydown(e) {
  if (e.key !== "Escape") return;
  // Hand focus back to whatever opened the thing being closed.
  const opener = openMenu.value
    ? navEl.value?.querySelector(`[data-menu="${openMenu.value}"] > button`)
    : sheetOpen.value ? navEl.value?.querySelector(".menu-toggle") : null;
  closeAll();
  opener?.focus();
}

// Close on navigation, but not when the first page arrives: on a slow load the
// header is usable before then, and a menu just opened must stay open.
const stopClosing = router.afterEach((to, from) => { if (from.matched.length) closeAll(); });

async function signOut() {
  closeAll();
  await auth.logout();
  await router.push("/");
}

onMounted(() => {
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  stopClosing();
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <header ref="navEl" class="nav">
    <RouterLink :to="homeTo" class="brand" @click="closeAll">
      <img class="brand-mark" :src="owlMark" alt="" width="40" height="49" />
      <span class="brand-text">Dar-al-Hikmah OS</span>
    </RouterLink>

    <button
      class="menu-toggle"
      type="button"
      :aria-expanded="sheetOpen"
      aria-controls="main-nav-links"
      :aria-label="sheetOpen ? 'Close menu' : 'Open menu'"
      @click="sheetOpen = !sheetOpen; openMenu = null"
    >
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[sheetOpen ? 'close' : 'menu']" /></svg>
    </button>

    <nav id="main-nav-links" class="links" :class="{ 'menu-open': sheetOpen }" aria-label="Main">
      <RouterLink :to="homeTo" class="nav-link item-home"><svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.home" /></svg>Home</RouterLink>

      <template v-if="inFamily">
        <RouterLink to="/planner" class="nav-link item-planner"><svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.planner" /></svg>Planner</RouterLink>
        <RouterLink to="/session" class="nav-link item-play"><svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.play" /></svg>Play</RouterLink>

        <div class="menu item-games" data-menu="games">
          <button
            class="nav-link menu-btn games-toggle"
            :class="{ 'router-link-active': gamesActive }"
            type="button"
            :aria-expanded="openMenu === 'games'"
            aria-controls="games-submenu"
            @click="toggle('games')"
          >
            <svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.games" /></svg>Games<svg class="icon caret" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.down" /></svg>
          </button>
          <div v-if="shown('games')" id="games-submenu" class="panel games-dropdown">
            <p class="group-title">Games</p>
            <RouterLink to="/games" class="nav-link" @click="closeAll">All games</RouterLink>
            <RouterLink to="/explore" class="nav-link" @click="closeAll">Explore</RouterLink>
            <RouterLink to="/wikido" class="nav-link" @click="closeAll">Wikido</RouterLink>
            <RouterLink to="/phonics" class="nav-link" @click="closeAll">Phonics</RouterLink>
            <!-- Math Games are static pages under /games/math/, so ordinary
                 anchors with a full load. ?from is their way back here. -->
            <a href="/games/math/index.html?from=/games" class="nav-link" @click="closeAll">Math Games</a>
            <a href="/games/math/division.html?from=/games" class="nav-link child-link" @click="closeAll">Division Playland</a>
          </div>
        </div>

        <div class="menu item-learning" data-menu="learning">
          <button
            class="nav-link menu-btn learning-toggle"
            :class="{ 'router-link-active': learningActive }"
            type="button"
            :aria-expanded="openMenu === 'learning'"
            aria-controls="learning-submenu"
            @click="toggle('learning')"
          >
            <svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.learning" /></svg>Learning<svg class="icon caret" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.down" /></svg>
          </button>
          <div v-if="shown('learning')" id="learning-submenu" class="panel">
            <p class="group-title">Learning</p>
            <RouterLink to="/curriculum" class="nav-link" @click="closeAll">Curriculum</RouterLink>
            <RouterLink to="/syllabus" class="nav-link" @click="closeAll">Syllabus</RouterLink>
            <RouterLink to="/skills" class="nav-link" @click="closeAll">Skills</RouterLink>
          </div>
        </div>

        <RouterLink to="/guide" class="nav-link item-guide"><svg class="icon lead" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.guide" /></svg>Guide</RouterLink>
      </template>

      <div v-if="auth.user" class="menu item-account" data-menu="account">
        <button
          class="nav-link menu-btn account-toggle"
          :class="{ 'router-link-active': accountActive }"
          type="button"
          :aria-expanded="openMenu === 'account'"
          aria-controls="account-submenu"
          :aria-label="`Account: ${userName}`"
          @click="toggle('account')"
        >
          <span class="initial" aria-hidden="true">{{ initial }}</span>
          <span class="who">{{ firstName }}</span>
          <svg class="icon caret" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.down" /></svg>
        </button>
        <div v-if="shown('account')" id="account-submenu" class="panel panel-right">
          <p class="group-title">{{ userName }}</p>
          <template v-if="inFamily">
            <RouterLink to="/children" class="nav-link" @click="closeAll">Children</RouterLink>
            <RouterLink to="/guardians" class="nav-link" @click="closeAll">Guardians</RouterLink>
            <RouterLink to="/profile" class="nav-link" @click="closeAll">Family profile</RouterLink>
            <RouterLink to="/subscription" class="nav-link" @click="closeAll">Learning package</RouterLink>
          </template>
          <RouterLink v-if="auth.isSuperAdmin" to="/platform" class="nav-link" @click="closeAll">Platform</RouterLink>
          <button class="nav-link nav-signout" type="button" @click="signOut">Sign out</button>
        </div>
      </div>

      <RouterLink v-if="!auth.user" to="/login" class="nav-link item-signin">Sign in</RouterLink>
    </nav>
  </header>
</template>

<style scoped>
.nav {
  --nav-ink: #3A2745;
  --nav-cream: #FFFDF8;
  --nav-honey: #FFD98A;
  --nav-hover: #FCEACB;
  --nav-lift: 0 10px 28px rgba(74, 46, 60, 0.28), 0 2px 6px rgba(74, 46, 60, 0.16);
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(0.5rem, 1.4vw, 1.75rem);
  min-height: 64px;
  padding: 0.5rem clamp(0.75rem, 1.6vw, 1.75rem);
  background: linear-gradient(#FFFDF8, #FFF3E0);
  box-shadow: 0 6px 20px rgba(92, 60, 50, 0.18);
  color: var(--nav-ink);
  font-family: "Nunito Variable", system-ui, sans-serif;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  flex-shrink: 0;
  color: var(--nav-ink);
  text-decoration: none;
}
.brand-mark { display: block; width: auto; height: 46px; }
.brand-text { font: 700 1.4rem/1.2 "Baloo 2", system-ui, sans-serif; white-space: nowrap; }

.icon { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

.menu-toggle {
  display: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: none;
  border-radius: 16px;
  background: var(--nav-honey);
  box-shadow: 0 3px 8px rgba(150, 95, 20, 0.25);
  color: var(--nav-ink);
  cursor: pointer;
}
.menu-toggle .icon { width: 26px; height: 26px; }

.links { flex: 1; display: flex; align-items: center; justify-content: flex-start; gap: 0.25rem; }
/* The account menu and Sign in sit at the far right; the rest follow the brand. */
.item-account, .item-signin { margin-left: auto; }

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 46px;
  padding: 0 1rem;
  border: none;
  border-radius: 999px;
  background: none;
  color: var(--nav-ink);
  font: 800 1.05rem/1.2 "Nunito Variable", system-ui, sans-serif;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s;
}
.nav-link:hover, .menu-btn[aria-expanded="true"] { background: var(--nav-hover); }
.nav-link.router-link-active {
  background: var(--nav-honey);
  box-shadow: inset 0 -2px 4px rgba(150, 95, 20, 0.22), 0 3px 8px rgba(150, 95, 20, 0.22);
}
.nav :focus-visible { outline: 3px solid #4B1E8A; outline-offset: 2px; }

.menu { position: relative; display: flex; }
.caret { width: 16px; height: 16px; transition: transform 0.15s; }
.menu-btn[aria-expanded="true"] .caret { transform: rotate(180deg); }

.panel {
  position: absolute;
  top: calc(100% + 0.6rem);
  left: 0;
  z-index: 120;
  display: flex;
  flex-direction: column;
  min-width: 14rem;
  padding: 0.5rem;
  background: var(--nav-cream);
  border-radius: 20px;
  box-shadow: var(--nav-lift);
}
.panel .nav-link { border-radius: 13px; font-size: 1rem; }
.panel-right { left: auto; right: 0; }
.group-title { display: none; }
.child-link { padding-left: 1.9rem; font-weight: 600; }

.account-toggle { padding-left: 0.4rem; background: var(--nav-cream); box-shadow: 0 3px 10px rgba(92, 60, 50, 0.16); }
.initial {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(#8250BC, #5E3391);
  color: #fff;
  font-size: 0.95rem;
}
.who { max-width: 9rem; overflow: hidden; text-overflow: ellipsis; }
.item-signin { background: var(--nav-honey); }
.nav-signout { width: 100%; }
.nav-signout:hover { background: #FEE2E2; color: #991B1B; }

/* Between the sheet and a wide screen the pills drop their icons so the app
   name still fits. */
@media (max-width: 1179.98px) {
  .nav-link { padding: 0 0.6rem; font-size: 0.98rem; }
  .brand-text { font-size: 1.2rem; }
  .lead { display: none; }
  .who { display: none; }
}

@media (max-width: 1023.98px) {
  .nav { min-height: 60px; padding: 0.4rem 1rem; }
  .menu-toggle { display: inline-flex; }
  .brand-mark { height: 42px; }
  .lead { display: block; }
  .who { display: inline; }

  .links { display: none; }
  .links.menu-open {
    display: flex;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 0.15rem;
    max-height: calc(100vh - 60px);
    max-height: calc(100dvh - 60px);
    overflow-y: auto;
    padding: 0.75rem 1rem 1.25rem;
    background: var(--nav-cream);
    box-shadow: 0 20px 30px rgba(74, 46, 60, 0.28);
  }
  .links .nav-link { min-height: 48px; flex-shrink: 0; font-size: 1.05rem; border-radius: 14px; }
  .item-account, .item-signin { margin-left: 0; }

  /* Plain links first, then the headed groups. */
  .item-home { order: 1; }
  .item-planner { order: 2; }
  .item-play { order: 3; }
  .item-guide { order: 4; }
  .item-games { order: 5; }
  .item-learning { order: 6; }
  .item-account { order: 7; }
  .item-signin { order: 8; }

  .menu { flex-direction: column; flex-shrink: 0; border-top: 1px solid #EBDDC8; margin-top: 0.5rem; padding-top: 0.5rem; }
  .menu-btn { display: none; }
  .panel { position: static; min-width: 0; padding: 0; background: none; box-shadow: none; }
  .group-title {
    display: block;
    margin: 0.25rem 1rem;
    font: 700 1.15rem/1.3 "Baloo 2", system-ui, sans-serif;
    overflow-wrap: anywhere;
  }
}

@media (prefers-reduced-motion: reduce) {
  .caret, .nav-link { transition: none; }
}
</style>
