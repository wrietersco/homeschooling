<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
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
      <span class="material-symbols-rounded brand-icon" aria-hidden="true">auto_stories</span>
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
      <span class="material-symbols-rounded" aria-hidden="true">{{ sheetOpen ? "close" : "menu" }}</span>
    </button>

    <nav id="main-nav-links" class="links" :class="{ 'menu-open': sheetOpen }" aria-label="Main">
      <RouterLink :to="homeTo" class="nav-link item-home">Home</RouterLink>

      <template v-if="inFamily">
        <RouterLink to="/planner" class="nav-link item-planner">Planner</RouterLink>
        <RouterLink to="/session" class="nav-link item-play">Play</RouterLink>

        <div class="menu item-games" data-menu="games">
          <button
            class="nav-link menu-btn games-toggle"
            :class="{ 'router-link-active': gamesActive }"
            type="button"
            :aria-expanded="openMenu === 'games'"
            aria-controls="games-submenu"
            @click="toggle('games')"
          >
            Games<span class="material-symbols-rounded caret" aria-hidden="true">expand_more</span>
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
            Learning<span class="material-symbols-rounded caret" aria-hidden="true">expand_more</span>
          </button>
          <div v-if="shown('learning')" id="learning-submenu" class="panel">
            <p class="group-title">Learning</p>
            <RouterLink to="/curriculum" class="nav-link" @click="closeAll">Curriculum</RouterLink>
            <RouterLink to="/syllabus" class="nav-link" @click="closeAll">Syllabus</RouterLink>
            <RouterLink to="/skills" class="nav-link" @click="closeAll">Skills</RouterLink>
          </div>
        </div>

        <RouterLink to="/guide" class="nav-link item-guide">Guide</RouterLink>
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
          <span class="material-symbols-rounded caret" aria-hidden="true">expand_more</span>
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
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 64px;
  padding: 0.5rem 1.5rem;
  background: #fff;
  border-bottom: 1px solid var(--line);
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  flex-shrink: 0;
  color: var(--ink);
  text-decoration: none;
}
.brand-icon { font-size: 28px; color: var(--accent); }
.brand-text { font-family: var(--font-display); font-weight: 700; font-size: 1.15rem; white-space: nowrap; }

.menu-toggle {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  color: var(--ink);
  cursor: pointer;
}
.menu-toggle .material-symbols-rounded { font-size: 26px; }

.links { flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 0.25rem; }
/* The account menu and Sign in sit at the far right; the rest follow the brand. */
.item-home { margin-left: clamp(0rem, 2vw, 1.5rem); }
.item-account, .item-signin { margin-left: auto; }

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 44px;
  padding: 0 0.85rem;
  border: none;
  border-radius: 10px;
  background: none;
  color: var(--ink-2);
  font: 600 1rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.nav-link:hover { background: var(--accent-wash); color: var(--ink); }
.nav-link.router-link-active { background: var(--accent-wash); color: var(--accent-strong); }

.menu { position: relative; display: flex; }
.caret { font-size: 20px; transition: transform 0.15s; }
.menu-btn[aria-expanded="true"] .caret { transform: rotate(180deg); }

.panel {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  z-index: 120;
  display: flex;
  flex-direction: column;
  min-width: 13rem;
  padding: 0.4rem;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 14px 32px rgba(42, 27, 69, 0.14);
}
.panel-right { left: auto; right: 0; }
.group-title { display: none; }
.child-link { padding-left: 1.8rem; font-weight: 500; }

.initial {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  margin-right: 0.2rem;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 0.9rem;
}
.who { max-width: 9rem; overflow: hidden; text-overflow: ellipsis; }
.nav-signout { width: 100%; border-radius: 10px; }
.nav-signout:hover { background: #FEE2E2; color: #991B1B; }

@media (max-width: 1023.98px) {
  .nav { min-height: 60px; padding: 0.5rem 1rem; }
  .menu-toggle { display: inline-flex; }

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
    background: #fff;
    border-bottom: 1px solid var(--line);
    box-shadow: 0 20px 30px rgba(42, 27, 69, 0.16);
  }
  .links .nav-link { min-height: 48px; flex-shrink: 0; font-size: 1.05rem; }
  .item-home, .item-account, .item-signin { margin-left: 0; }

  /* Plain links first, then the headed groups. */
  .item-home { order: 1; }
  .item-planner { order: 2; }
  .item-play { order: 3; }
  .item-guide { order: 4; }
  .item-games { order: 5; }
  .item-learning { order: 6; }
  .item-account { order: 7; }
  .item-signin { order: 8; }

  .menu { flex-direction: column; flex-shrink: 0; border-top: 1px solid var(--line); margin-top: 0.5rem; padding-top: 0.5rem; }
  .menu-btn { display: none; }
  .panel { position: static; min-width: 0; padding: 0; border: none; box-shadow: none; }
  .group-title {
    display: block;
    margin: 0.25rem 0.85rem;
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--ink);
  }
}

@media (prefers-reduced-motion: reduce) {
  .caret { transition: none; }
}
</style>
