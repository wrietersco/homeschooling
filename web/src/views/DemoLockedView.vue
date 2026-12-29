<script setup>
import { RouterLink } from "vue-router";
</script>

<template>
  <section class="locked">
    <h1>Available when you start your own family</h1>
    <p>This part works with your own children, so the example family doesn't include it.</p>
    <p class="actions">
      <a class="btn primary" href="/login?mode=register">Start your own</a>
      <RouterLink class="btn" to="/dashboard">Back to the example</RouterLink>
    </p>
  </section>
</template>

<style scoped>
.locked { max-width: 32rem; margin: 2.5rem auto; text-align: center; color: #334155; }
.locked h1 { font-size: 1.4rem; color: #0b1f3a; }
.actions { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; margin-top: 1.5rem; }
.btn { padding: 0.65rem 1.2rem; border-radius: 999px; border: 1.5px solid #0b1f3a; color: #0b1f3a; font-weight: 700; text-decoration: none; }
.btn.primary { background: #0b1f3a; color: #fff; }
</style>
