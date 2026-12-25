<script setup>
// The landing page, for visitors and for accounts with no family yet. Signed-in
// families never see it: the router sends them to their dashboard.
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import HikmahOwl from "@/components/home/HikmahOwl.vue";

const auth = useAuthStore();

const cta = computed(() => {
  if (!auth.user) return { to: "/login", label: "Start the adventure" };
  if (auth.isSuperAdmin) return { to: "/platform", label: "Open Platform" };
  return { to: "/onboarding", label: "Finish setting up" };
});

// A real sequence: each step feeds the next.
const STEPS = [
  { to: "/curriculum", title: "Shape your curriculum", text: "Choose your family's guiding light, then design subjects your own way." },
  { to: "/syllabus", title: "Draft the syllabus", text: "Chat with an AI agent and it builds a six-month learning plan with you." },
  { to: "/planner", title: "Plan the week", text: "Drag activities onto a weekly calendar. It works with one hand on a phone." },
  { to: "/session", title: "Teach today", text: "Go through the day one activity at a time: instructions for you, content for your child." },
];

const ALSO = [
  { to: "/guide", title: "Ask the guide", text: "An assistant that knows your family and answers from your values." },
  { to: "/games", title: "Games for children", text: "Sound and letter play, maths games, and a live companion to explore with." },
  { to: "/wikido", title: "Wikido", text: "A free picture encyclopedia for children. No account needed." },
];
</script>

<template>
  <div class="landing">
    <section class="hero">
      <div class="copy">
        <h1>Plan your homeschool day, then teach it from one screen.</h1>
        <p class="lede">
          Dar-al-Hikmah helps you build a curriculum around your family's values, turn it into a weekly plan,
          and guide each child through today's lessons.
        </p>
        <div class="actions">
          <RouterLink class="primary" :to="cta.to">{{ cta.label }}</RouterLink>
          <RouterLink class="secondary" to="/wikido">Try Wikido without an account</RouterLink>
        </div>
      </div>
      <HikmahOwl class="hero-owl" />
    </section>

    <section class="how" aria-labelledby="how-h">
      <h2 id="how-h">From your values to today's lesson</h2>
      <ol>
        <li v-for="step in STEPS" :key="step.to">
          <h3><RouterLink :to="step.to">{{ step.title }}</RouterLink></h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section class="also" aria-labelledby="also-h">
      <h2 id="also-h">Also in the house</h2>
      <ul>
        <li v-for="item in ALSO" :key="item.to">
          <h3><RouterLink :to="item.to">{{ item.title }}</RouterLink></h3>
          <p>{{ item.text }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.landing { color: var(--ink); background: var(--paper); }
section { max-width: 1080px; margin: 0 auto; padding-left: 1.5rem; padding-right: 1.5rem; }
h1, h2, h3 { margin: 0; font-family: var(--font-display); line-height: 1.15; }
p { margin: 0; line-height: 1.65; color: var(--ink-2); }

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(1.5rem, 6vw, 5rem);
  padding-top: clamp(2.5rem, 8vh, 5.5rem);
  padding-bottom: clamp(2.5rem, 8vh, 5rem);
}
h1 { font-size: clamp(2.2rem, 5.2vw, 3.8rem); letter-spacing: -0.015em; max-width: 16ch; text-wrap: balance; }
.lede { margin-top: 1.25rem; font-size: 1.2rem; max-width: 34rem; }
.hero-owl { width: clamp(150px, 24vw, 280px); }

.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.5rem; margin-top: 2rem; }
.primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 54px;
  padding: 0 1.8rem;
  border-radius: 14px;
  background: var(--accent);
  color: #fff;
  font-weight: 700;
  font-size: 1.1rem;
  text-decoration: none;
}
.primary:hover { background: var(--accent-strong); }
.secondary { display: inline-flex; align-items: center; min-height: 44px; color: var(--accent-strong); font-weight: 600; text-underline-offset: 4px; }

h2 { font-size: clamp(1.5rem, 3vw, 2rem); }
h3 { font-size: 1.2rem; }
h3 a { display: inline-block; padding: 0.4rem 0; color: var(--ink); text-decoration-color: var(--saffron, #F2B84B); text-decoration-thickness: 3px; text-underline-offset: 6px; }
h3 a:hover { color: var(--accent-strong); }

/* The steps hang off one thread, in order. */
.how { padding-top: 1rem; padding-bottom: 4rem; }
ol { list-style: none; counter-reset: step; margin: 2rem 0 0; padding: 0; max-width: 46rem; }
ol li { counter-increment: step; position: relative; padding: 0 0 1.75rem 4.25rem; }
ol li::before {
  content: counter(step);
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--accent-wash);
  color: var(--accent-strong);
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 700;
}
ol li:not(:last-child)::after { content: ""; position: absolute; left: calc(1.375rem - 1px); top: 3rem; bottom: 0.25rem; width: 2px; background: var(--line); }

.also { padding-top: 2.5rem; padding-bottom: 4rem; border-top: 1px solid var(--line); }
.also ul { list-style: none; margin: 1.25rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2rem; }

@media (max-width: 720px) {
  .hero { grid-template-columns: minmax(0, 1fr); }
  .hero-owl { order: -1; width: 120px; }
  .also ul { grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
  .primary { width: 100%; }
}
</style>
