<template>
  <aside class="demo-bar" aria-label="Example family">
    <span>This is an example family</span>
    <!-- a full page load: leaving the demo starts the ordinary app afresh -->
    <a href="/login?mode=register">Start your own</a>
  </aside>
</template>

<style scoped>
/* in the page flow and stuck to the top, so it never lies over content */
.demo-bar {
  position: sticky; top: 0; z-index: 101;
  box-sizing: border-box; height: var(--demo-bar);
  display: flex; align-items: center; justify-content: center; gap: 0.75rem;
  padding: 0 0.75rem; background: #0b1f3a; color: #fff;
  font: 700 0.85rem/1 "Nunito Variable", system-ui, sans-serif; white-space: nowrap;
}
.demo-bar a { color: #ffd93d; text-decoration: underline; padding: 0.55rem 0.2rem; }
</style>
