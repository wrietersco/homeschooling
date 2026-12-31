import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { hasActiveSubscription } from "@/lib/subscriptionGate";
import { installChunkReload } from "@/lib/chunkReload";
import { isDemo, DEMO_BASE } from "@/lib/demo";
import { demoRoutes } from "./demoRoutes";

// Route map mirrors the plan's feature modules. Most are placeholders in
// Phase 0 and get fleshed out in their respective phases. `meta.requiresAuth`
// and `meta.role` drive the navigation guard below.
const routes = [
  // `stage`: a full-bleed painted scene (App.vue).
  { path: "/", name: "home", component: () => import("@/views/HomeView.vue"), meta: { stage: true } },
  { path: "/login", name: "login", component: () => import("@/views/LoginView.vue"), meta: { public: true } },
  // Packages and prices, the one place they are shown: open to visitors, and the
  // page works out who is looking.
  { path: "/pricing", name: "pricing", component: () => import("@/views/PricingView.vue"), meta: { public: true } },
  { path: "/subscription", redirect: "/pricing" }, // keeps query and hash
  {
    path: "/onboarding",
    name: "onboarding",
    component: () => import("@/views/OnboardingView.vue"),
    meta: { requiresAuth: true, allowNoFamily: true },
  },
  {
    path: "/dashboard",
    name: "dashboard",
    component: () => import("@/views/DashboardView.vue"),
    meta: { requiresAuth: true, stage: true },
  },
  {
    path: "/profile",
    name: "profile",
    component: () => import("@/views/ProfileView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/guardians",
    name: "guardians",
    component: () => import("@/views/GuardiansView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/children",
    name: "children",
    component: () => import("@/views/ChildrenView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/skills",
    name: "skills",
    component: () => import("@/views/SkillsView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/guide",
    name: "guide",
    component: () => import("@/views/GuideView.vue"),
    meta: { requiresAuth: true },
  },
  // Phonics Playground — free-play sound building, open to every child in the
  // family (no assignment needed).
  {
    path: "/phonics",
    name: "phonics",
    component: () => import("@/views/PhonicsPlaygroundView.vue"),
    meta: { requiresAuth: true },
  },
  // Explore — live voice conversations with a companion (Gemini Live).
  {
    path: "/explore",
    name: "explore",
    component: () => import("@/views/ExploreView.vue"),
    meta: { requiresAuth: true },
  },
  // Games — the playful listing page that gathers every game in one place.
  // PUBLIC, like Wikido: no account, family or package needed. The games on it
  // that do need one (Explore, Phonics) are still guarded by their own routes.
  // Math Games itself is a static page under /games/math/ (plain files in
  // public/, served before this SPA rewrite can ever see the URL).
  {
    path: "/games",
    name: "games",
    component: () => import("@/views/GamesView.vue"),
    meta: { public: true },
    // wait to know who is looking, so the cards are drawn once, in their order
    beforeEnter: () => useAuthStore().ready(),
  },
  // Wikido — immersive picture encyclopedia for children. `immersive` hides the
  // app nav: the scene owns the whole screen (App.vue). The route itself is
  // PUBLIC: anyone reads Wikido, signed in or not — no account, family,
  // onboarding, or subscription (skipping the guard is what exempts signed-in
  // users from those redirects too).
  {
    // Deep links: /wikido/:topicId/:sceneId?card=<spot>&at=lat,lng,zoom&intro=0|1
    // (see lib/wikido/urlState.js). One route record, so moving between scenes
    // never remounts the view.
    path: "/wikido/:topicId?/:sceneId?",
    name: "wikido",
    component: () => import("@/views/WikidoView.vue"),
    meta: { public: true, immersive: true },
  },
  {
    path: "/curriculum",
    name: "curriculum",
    component: () => import("@/views/CurriculumView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/syllabus",
    name: "syllabus",
    component: () => import("@/views/SyllabusView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/planner",
    name: "planner",
    component: () => import("@/views/PlannerView.vue"),
    // `wide`: the planner matrix runs edge to edge (no 1100px content column).
    meta: { requiresAuth: true, wide: true },
  },
  {
    path: "/session",
    name: "session",
    component: () => import("@/views/ActivityPlayerView.vue"),
    // `wide`: the player uses the full screen (tile rail + activity + parent panel).
    meta: { requiresAuth: true, wide: true },
  },
  {
    path: "/activity/:activityId",
    name: "activity",
    component: () => import("@/views/ActivityView.vue"),
    meta: { requiresAuth: true },
  },
  {
    // /platform (default section) and /platform/<section>[/…]: see lib/platformNav.js.
    // topicId/sceneId are for the Wikido Studio section. One record, so moving
    // between sections never remounts the view.
    path: "/platform/:section?/:topicId?/:sceneId?",
    name: "platform",
    component: () => import("@/views/PlatformView.vue"),
    meta: { requiresAuth: true, role: "superadmin", wide: true },
  },
  // What visit statistics are collected. Public, linked from home, sign-in and /learn.
  { path: "/privacy", name: "privacy", component: () => import("@/views/PrivacyView.vue"), meta: { public: true } },
  // Family invite acceptance — public so uninvited users see a sign-in prompt.
  {
    path: "/invite/:token",
    name: "invite",
    component: () => import("@/views/InviteView.vue"),
    meta: { public: true },
  },
  // Child Activity Player — link-scoped, intentionally public (token in URL).
  {
    path: "/play/:token",
    name: "child-player",
    component: () => import("@/views/ChildPlayerView.vue"),
    meta: { public: true },
  },
  { path: "/:pathMatch(.*)*", name: "not-found", component: () => import("@/views/NotFoundView.vue"), meta: { public: true } },
];

const router = createRouter({
  history: createWebHistory(isDemo ? DEMO_BASE : undefined),
  routes: isDemo ? demoRoutes : routes,
});

router.beforeEach(async (to) => {
  if (isDemo || to.meta.public) return true; // nobody is signed in to guard in the demo
  const authStore = useAuthStore();
  await authStore.ready();
  if (to.meta.requiresAuth && !authStore.user) {
    return { name: "login", query: { redirect: to.fullPath } };
  }
  // One home: a signed-in family starts on its dashboard. "/" stays the landing
  // page for visitors and for people with no family.
  if (to.name === "home" && authStore.user && authStore.hasFamily) {
    return { name: "dashboard" };
  }
  // Signed-in users without a family must finish onboarding before reaching
  // family-scoped pages; superadmins are exempt.
  if (
    authStore.user &&
    !authStore.hasFamily &&
    !authStore.isSuperAdmin &&
    to.meta.requiresAuth &&
    !to.meta.allowNoFamily
  ) {
    return { name: "onboarding" };
  }
  // Once onboarded, keep them out of the onboarding screen.
  if (to.name === "onboarding" && authStore.hasFamily) {
    return { name: "dashboard" };
  }
  if (to.meta.role === "superadmin" && !authStore.isSuperAdmin) {
    return { name: "home" };
  }
  if (authStore.user && authStore.hasFamily && !authStore.isSuperAdmin && to.meta.requiresAuth && to.name !== "onboarding") {
    if (!(await hasActiveSubscription(authStore.user.uid, authStore.familyId))) return { name: "pricing" };
  }
  return true;
});

installChunkReload(router);

export default router;
