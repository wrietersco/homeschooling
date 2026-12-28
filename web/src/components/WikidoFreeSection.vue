<!-- On the packages page: what stays free, beside what a package adds. It loads
     on its own, so it shows while the packages load or fail. -->
<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { wikidoComparison } from "@/lib/packageCopy";
import { LANDING_PATH, STATS_URL, statFigures } from "@/lib/wikido/showcase";

const figures = ref([]);
onMounted(async () => {
  // written at deploy time: without it the section simply has no numbers
  try {
    const res = await fetch(STATS_URL);
    if (res.ok) figures.value = statFigures(await res.json());
  } catch { /* no numbers */ }
});
</script>

<template>
  <section class="wikido-free" aria-labelledby="wikido-free-h">
    <img class="art" src="/wikido/globe-cover.webp" width="1050" height="450" alt="The Wikido globe showing the continents in different colours" loading="lazy" />
    <div class="words">
      <h2 id="wikido-free-h">Wikido is free for everyone</h2>
      <p>Our picture encyclopedia for children needs no package and no account. A package is for planning and teaching at home.</p>
      <ul v-if="figures.length" class="figures" aria-label="Inside Wikido today">
        <li v-for="f in figures" :key="f.key"><strong>{{ f.value }}</strong> <span>{{ f.label }}</span></li>
      </ul>
      <p class="links">
        <RouterLink class="open" to="/wikido">Open Wikido</RouterLink>
        <!-- a static page: a full page load, not an app route -->
        <a :href="LANDING_PATH">See what Wikido includes</a>
      </p>
    </div>
    <table>
      <caption>Free Wikido compared with a family package</caption>
      <thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Package</th></tr></thead>
      <tbody>
        <tr v-for="row in wikidoComparison" :key="row.label">
          <th scope="row">{{ row.label }}</th>
          <td :class="row.free ? 'yes' : 'no'">{{ row.free ? "Yes" : "No" }}</td>
          <td :class="row.pack ? 'yes' : 'no'">{{ row.pack ? "Yes" : "No" }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.wikido-free { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:0 1.5rem; margin:1.5rem 0; background:#2f1b4e; color:#fff; border-radius:16px; overflow:hidden; }
.art { display:block; width:100%; height:100%; min-height:200px; object-fit:cover; grid-row:1; grid-column:2; }
.words { grid-row:1; grid-column:1; padding:1.5rem 0 1.5rem 1.5rem; }
h2 { margin:0 0 .6rem; font-size:1.6rem; }
p { line-height:1.65; margin:0 0 .8rem; }
.figures { display:grid; grid-template-columns:repeat(3,auto); justify-content:start; gap:.8rem 1.6rem; margin:1rem 0; padding:0; list-style:none; }
.figures li { display:flex; flex-direction:column; }
.figures strong { font-size:1.6rem; color:#ffc94a; line-height:1.2; }
.figures span { font-size:.85rem; }
.links { display:flex; flex-wrap:wrap; gap:.8rem 1.2rem; align-items:center; margin:1rem 0 0; }
.links a { color:#fff; font-weight:700; text-underline-offset:3px; min-height:44px; display:inline-flex; align-items:center; }
.links .open { background:#ffc94a; color:#2b2118; text-decoration:none; padding:0 1.4rem; border-radius:999px; }
.links a:focus-visible { outline:3px solid #ffc94a; outline-offset:3px; }
table { grid-column:1 / -1; width:100%; border-collapse:collapse; background:#fff; color:#2b2118; font-size:.9rem; }
caption { background:#fff; color:#2b2118; text-align:left; font-weight:700; padding:.9rem 1rem .4rem; }
th, td { padding:.6rem 1rem; border-bottom:1px solid #e8edf4; text-align:left; }
tbody th { font-weight:400; }
thead th { border-bottom:2px solid #d8dee8; }
th + th, td { text-align:center; width:5.5rem; }
.yes { color:#14603a; font-weight:700; }
.no { color:#6b6578; }
@media (max-width:750px) {
  .wikido-free { grid-template-columns:minmax(0,1fr); }
  .art { grid-column:1; height:auto; min-height:0; aspect-ratio:21/9; }
  .words { grid-row:2; padding:1.2rem; }
  .figures { grid-template-columns:repeat(2,auto); }
  th, td { padding:.55rem .5rem; }
  th + th, td { width:3.5rem; }
}
</style>
