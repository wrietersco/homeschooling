// The route table under /demo (the router's base there, so every ordinary link
// such as "/planner" stays inside the demo). The screens are the real ones.
const locked = () => import("@/views/DemoLockedView.vue");

// Pages that live outside the demo: a full page load leaves it.
const leave = (to) => {
  window.location.assign(to.fullPath);
  return false;
};

export const demoRoutes = [
  { path: "/", redirect: "/dashboard" },
  { path: "/dashboard", name: "dashboard", component: () => import("@/views/DashboardView.vue"), meta: { stage: true } },
  { path: "/profile", name: "profile", component: () => import("@/views/ProfileView.vue") },
  { path: "/guardians", name: "guardians", component: () => import("@/views/GuardiansView.vue") },
  { path: "/children", name: "children", component: () => import("@/views/ChildrenView.vue") },
  { path: "/skills", name: "skills", component: () => import("@/views/SkillsView.vue") },
  { path: "/curriculum", name: "curriculum", component: () => import("@/views/CurriculumView.vue") },
  { path: "/syllabus", name: "syllabus", component: () => import("@/views/SyllabusView.vue") },
  { path: "/planner", name: "planner", component: () => import("@/views/PlannerView.vue"), meta: { wide: true } },
  { path: "/session", name: "session", component: () => import("@/views/ActivityPlayerView.vue"), meta: { wide: true } },
  { path: "/activity/:activityId", name: "activity", component: () => import("@/views/ActivityView.vue") },
  // Guide chat, the live voice buddy, phonics and admin.
  { path: "/:page(guide|explore|phonics|platform|onboarding|invite|play)/:rest(.*)*", name: "demo-locked", component: locked },
  { path: "/login", name: "login", component: locked, beforeEnter: leave },
  { path: "/privacy", name: "privacy", component: () => import("@/views/PrivacyView.vue"), beforeEnter: leave },
  { path: "/wikido/:rest(.*)*", name: "wikido", component: locked, beforeEnter: leave },
  { path: "/games", name: "games", component: locked, beforeEnter: leave },
  { path: "/pricing", name: "pricing", component: locked, beforeEnter: leave },
  { path: "/subscription", redirect: "/pricing" },
  { path: "/:pathMatch(.*)*", name: "not-found", component: () => import("@/views/NotFoundView.vue") },
];
