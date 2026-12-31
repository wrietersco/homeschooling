<!-- The one place packages are shown (/pricing), for everyone. A visitor can sign
     in from it; a family also sees its own package and can request another. -->
<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { getMySubscription, getPublicPlans, requestPlanChange } from "@/services/admin";
import { trackEvent } from "@/lib/analytics";
import { learningAllowances, packageDescriptions, packageIncludes, packageStates } from "@/lib/packageCopy";
import { everyTerm, perMonth, money, priceSentence, refillsMonthly } from "@/lib/billingTerm";
import { DEMO_ENABLED, DEMO_BASE } from "@/lib/demo";

const auth = useAuthStore();
// who is looking is known only once sign-in (and the family pointer) has loaded
const known = computed(() => auth.initialized && (!auth.user || auth.profileLoaded));
const viewer = computed(() => {
  if (!known.value) return "unknown";
  if (!auth.user) return "visitor";
  if (auth.hasFamily) return "family";
  return auth.isSuperAdmin ? "admin" : "no-family";
});

const plans = ref(null), pricesError = ref(false);
async function loadPrices() {
  pricesError.value = false;
  try { plans.value = (await getPublicPlans()).plans; } catch { pricesError.value = true; }
}

const mine = ref(null), mineError = ref(""), mineLoading = ref(false), submitting = ref(false), message = ref(""), error = ref("");
async function loadMine() {
  if (viewer.value !== "family") { mine.value = null; return; }
  mineLoading.value = true; mineError.value = ""; message.value = "";
  try { mine.value = await getMySubscription(); }
  catch (e) { mineError.value = e.message; } finally { mineLoading.value = false; }
}
watch(() => `${viewer.value}/${auth.user?.uid}`, loadMine, { immediate: true });

async function choose(planId) {
  submitting.value = true; error.value = ""; message.value = "";
  try {
    const r = await requestPlanChange(planId);
    trackEvent("subscription_request");
    mine.value.planRequest = r.request;
    message.value = "Request submitted. Arrange payment with the administrator; your package changes after approval.";
  } catch (e) { error.value = e.message; } finally { submitting.value = false; }
}

const sub = computed(() => mine.value?.subscription);
const state = computed(() => sub.value?.effectiveStatus);
const current = computed(() => mine.value?.plans[sub.value.planId]);
const monthly = computed(() => refillsMonthly(sub.value));
const isCurrent = (id) => state.value === "active" && sub.value.planId === id;
const pending = computed(() => mine.value?.planRequest?.status === "pending");

const fmt = (v) => (v === "unlimited" ? "Unlimited" : Number(v || 0).toLocaleString("en-US"));
const day = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const limit = (kind) => mine.value.effective?.limits[kind] ?? current.value?.limits[kind];
const dailyLimit = (kind) => mine.value.effective?.daily[kind] ?? current.value?.daily[kind];
const METERS = [["activities", "Prepared activities"], ["tts", "Read-aloud recordings"], ["liveMinutes", "Companion minutes"]];

// the search engines' and the tab's name for this page
let before = null;
onMounted(() => {
  loadPrices();
  const meta = document.querySelector('meta[name="description"]');
  before = { title: document.title, description: meta?.getAttribute("content") };
  document.title = "Pricing | Dar-al-Hikmah";
  meta?.setAttribute("content", "Packages and prices for Dar-al-Hikmah family learning: a curriculum, ready-to-use activities and a planner for your homeschool.");
});
onUnmounted(() => {
  document.title = before.title;
  if (before.description) document.querySelector('meta[name="description"]')?.setAttribute("content", before.description);
});
</script>

<template>
  <div class="pricing">
    <header class="head">
      <h1>Packages and prices</h1>
      <p>One package covers your whole family.</p>
    </header>

    <section v-if="viewer === 'family'" class="panel mine" aria-labelledby="mine-h">
      <div class="mine-head">
        <h2 id="mine-h">Your package</h2>
        <button class="linkish" type="button" :disabled="mineLoading" @click="loadMine">Refresh</button>
      </div>
      <p v-if="mineError" role="alert" class="error">Your package could not be loaded: {{ mineError }} <button class="linkish" type="button" @click="loadMine">Try again</button></p>
      <p v-else-if="!mine" class="soft">Loading your package…</p>
      <template v-if="mine">
        <p class="name">
          <strong>{{ state === "pending" ? "No package yet" : current?.name }}</strong>
          <span class="badge" :class="state">{{ packageStates[state] || state }}</span>
        </p>
        <p v-if="state === 'active'" class="soft">Active until {{ day(sub.endsAt) }}<template v-if="mine.refillsAt"> · allowances refill on {{ day(mine.refillsAt) }}</template></p>
        <p v-else class="soft">Request a package below. It starts once the administrator approves it.</p>
        <p v-if="sub.agreedPrice" class="soft agreed">Agreed price: {{ priceSentence(sub.agreedPrice, sub.currency, sub) }} · payment {{ sub.paymentStatus }}</p>
        <template v-if="state !== 'pending' && current">
          <ul class="meters" :aria-label="monthly ? 'Used this month' : 'Used in this package'">
            <li v-for="[kind, label] in METERS" :key="kind">
              <strong>{{ fmt(mine.usage[kind]) }} / {{ fmt(limit(kind)) }}</strong>
              <span>{{ label }}{{ monthly ? " this month" : "" }}</span>
              <small v-if="mine.grants?.[kind]">Includes a bonus from the administrator</small>
            </li>
          </ul>
          <details>
            <summary>All limits</summary>
            <table>
              <thead><tr><th scope="col">Allowance</th><th scope="col">Used / {{ monthly ? "month" : "package" }}</th><th scope="col">Per day</th></tr></thead>
              <tbody>
                <tr v-for="(item, kind) in learningAllowances" :key="kind">
                  <th scope="row">{{ item.label }}<small>{{ item.description }}</small></th>
                  <td>{{ fmt(mine.usage[kind]) }} / {{ fmt(limit(kind)) }}</td>
                  <td>{{ fmt(dailyLimit(kind)) }}</td>
                </tr>
              </tbody>
            </table>
          </details>
        </template>
        <!-- an approved request is the package above: nothing more to say -->
        <div v-if="mine.planRequest && mine.planRequest.status !== 'approved'" class="request">
          <p><strong>Package request · {{ mine.planRequest.status }}</strong> {{ mine.planRequest.planName }}, {{ priceSentence(mine.planRequest.price, mine.planRequest.currency, mine.planRequest) }}</p>
          <p v-if="pending" class="soft">Awaiting superadmin review. Your current package stays as it is until then.</p>
          <p v-if="mine.planRequest.rejectionReason" class="soft">{{ mine.planRequest.rejectionReason }}</p>
        </div>
      </template>
    </section>

    <p v-if="message" role="status" class="notice">{{ message }}</p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <div v-if="pricesError" role="alert" class="panel prices-error">
      <p>Prices could not be loaded.</p>
      <button class="cta" type="button" @click="loadPrices">Try again</button>
    </div>
    <p v-else-if="!plans" class="soft center">Loading prices…</p>
    <ul v-else class="cards">
      <li v-for="(p, id) in plans" :key="id" class="panel card" :data-plan="id">
        <h2>{{ p.name }}</h2>
        <p class="line">{{ packageDescriptions[id]?.description }}</p>
        <div class="price">
          <strong>{{ money(p.price, p.currency) }}</strong>
          <span>{{ everyTerm(p) }}</span>
          <small>{{ perMonth(p.price, p.currency, p) }}</small>
        </div>
        <p class="basis">{{ refillsMonthly(p) ? "Allowances each month" : "Allowances for the whole period" }}</p>
        <ul class="facts">
          <li><b>{{ fmt(p.limits.activities) }}</b> prepared activities</li>
          <li><b>{{ fmt(p.limits.tts) }}</b> read-aloud recordings</li>
          <li><b>{{ fmt(p.limits.liveMinutes) }}</b> companion minutes</li>
        </ul>
        <div class="action">
          <RouterLink v-if="viewer === 'visitor'" class="cta" :to="{ path: '/login', query: { redirect: '/pricing' } }">Sign in to request</RouterLink>
          <RouterLink v-else-if="viewer === 'no-family'" class="cta" to="/onboarding">Set up your family first</RouterLink>
          <RouterLink v-else-if="viewer === 'admin'" class="cta quiet" to="/platform/plans">Edit in Platform</RouterLink>
          <button v-else-if="viewer === 'family'" class="cta" type="button" :disabled="!mine || submitting || pending || isCurrent(id)" @click="choose(id)">{{ mine && isCurrent(id) ? "Current package" : "Request this package" }}</button>
        </div>
      </li>
    </ul>
    <p v-if="viewer === 'visitor'" class="center soft new-here">New here? <RouterLink :to="{ path: '/login', query: { mode: 'register', redirect: '/pricing' } }">Create an account</RouterLink></p>

    <section class="included" aria-labelledby="included-h">
      <h2 id="included-h">Every package includes</h2>
      <ul>
        <li v-for="item in packageIncludes" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section class="free" aria-labelledby="free-h">
      <h2 id="free-h">Free without a package</h2>
      <p>
        <RouterLink to="/wikido">Wikido, our picture encyclopedia</RouterLink>
        <RouterLink to="/games">Games</RouterLink>
        <!-- a full page load: the demo starts its own copy of the app -->
        <a v-if="DEMO_ENABLED" :href="DEMO_BASE">A live example family</a>
      </p>
    </section>

    <section class="faq" aria-labelledby="faq-h">
      <h2 id="faq-h">Questions</h2>
      <h3>What counts as an activity?</h3>
      <p>One new or refreshed item with ready-to-use content, such as an exercise, story, reading task or language practice. Versions of it for each child count once, and a preparation that fails does not count. All your children share the total.</p>
      <h3>How does payment work?</h3>
      <p>Request a package, then pay the administrator outside the app. It starts when they approve it. Nothing is charged automatically, and every package is paid, the one-day one included.</p>
      <h3>How do renewal and allowances work?</h3>
      <p>A monthly allowance refills on the same day each month; a whole-period allowance has to last until the package ends. Unused amounts do not carry over, and renewing starts a new allowance. There are also daily limits, which reset at midnight UTC.</p>
    </section>
  </div>
</template>

<style scoped>
.pricing { --ink: #3A2745; --soft: #6b6178; --line: #EBDDC8; --honey: #FFD98A; --plum: #5E3391; max-width: 960px; margin: 0 auto; color: var(--ink); font-family: "Nunito Variable", system-ui, sans-serif; line-height: 1.55; display: flex; flex-direction: column; gap: 2rem; }
h1, h2, h3 { font-family: "Baloo 2", system-ui, sans-serif; margin: 0; }
h1 { font-size: clamp(1.8rem, 5vw, 2.4rem); }
h2 { font-size: 1.35rem; }
h3 { font-size: 1.05rem; }
p { margin: 0; }
ul { margin: 0; padding: 0; list-style: none; }
.head { text-align: center; }
.head p, .soft { color: var(--soft); }
.center { text-align: center; }
.panel { background: #FFFDF8; border: 1px solid var(--line); border-radius: 20px; padding: 1.25rem; box-shadow: 0 6px 20px rgba(92, 60, 50, .08); }

.mine { display: flex; flex-direction: column; gap: .5rem; }
.mine-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.name { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; font-size: 1.2rem; }
.badge { font-size: .78rem; font-weight: 800; border-radius: 999px; padding: .15rem .7rem; background: #FCEACB; }
.badge.active { background: #d9f2e3; color: #14603a; }
.meters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; margin: .5rem 0; }
.meters li { display: flex; flex-direction: column; background: #f7f2fb; border-radius: 12px; padding: .7rem .9rem; }
.meters strong { font-size: 1.2rem; }
.meters span, .meters small { font-size: .85rem; color: var(--soft); }
summary { cursor: pointer; color: var(--plum); font-weight: 700; min-height: 32px; }
table { width: 100%; border-collapse: collapse; font-size: .85rem; }
th, td { text-align: left; vertical-align: top; padding: .5rem .4rem; border-bottom: 1px solid var(--line); }
tbody th { font-weight: 700; }
th small { display: block; font-weight: 400; color: var(--soft); }
.request { border-top: 1px solid var(--line); padding-top: .75rem; }
.linkish { background: none; border: 0; padding: .4rem; font: inherit; font-weight: 800; color: var(--plum); cursor: pointer; text-decoration: underline; }
.notice { background: #d9f2e3; color: #14603a; border-radius: 12px; padding: .75rem 1rem; }
.error { color: #b91c1c; }
.prices-error { display: flex; flex-direction: column; align-items: center; gap: .75rem; }

/* subgrid keeps each row (name, line, price, …) level across the three cards */
.cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1rem; row-gap: 0; }
.card { display: grid; grid-row: span 6; grid-template-rows: subgrid; row-gap: .75rem; }
.line { color: var(--soft); font-size: .95rem; }
.price { display: flex; flex-direction: column; }
.price strong { font: 800 1.9rem/1.2 "Baloo 2", system-ui, sans-serif; }
.price span { font-weight: 800; }
.price small { color: var(--soft); font-size: .82rem; min-height: 1.3em; }
.basis { font-size: .78rem; font-weight: 800; text-transform: uppercase; letter-spacing: .6px; color: var(--plum); border-top: 1px solid var(--line); padding-top: .75rem; }
.facts li { padding: .15rem 0; }
.action { display: flex; align-items: flex-end; min-height: 48px; }
.cta { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 48px; padding: .5rem 1rem; border: 0; border-radius: 999px; background: var(--honey); box-shadow: 0 4px 10px rgba(150, 95, 20, .25); color: var(--ink); font: 800 1rem "Nunito Variable", system-ui, sans-serif; text-align: center; text-decoration: none; cursor: pointer; }
.cta.quiet { background: #f0eafa; box-shadow: none; }
.cta:disabled { opacity: .55; cursor: default; box-shadow: none; }
.prices-error .cta { width: auto; min-width: 12rem; }
.new-here { margin-top: -1rem; }
a { color: var(--plum); }
.cta:focus-visible, a:focus-visible, button:focus-visible, summary:focus-visible { outline: 3px solid #4B1E8A; outline-offset: 2px; }

.included ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem 1.5rem; margin-top: .9rem; }
.included li { position: relative; padding-left: 1.6rem; }
.included li::before { content: "✓"; position: absolute; left: 0; font-weight: 800; color: #14603a; }
.free { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1.5rem; background: #FCEACB; border-radius: 16px; padding: .9rem 1.25rem; }
.free h2 { font-size: 1.1rem; }
.free p { display: flex; flex-wrap: wrap; gap: .25rem 1.5rem; }
.free a { display: inline-flex; align-items: center; min-height: 40px; font-weight: 800; }
.faq h3 { margin-top: 1.1rem; }
.faq p { color: var(--soft); max-width: 70ch; margin-top: .3rem; }

@media (max-width: 759.98px) {
  .cards { grid-template-columns: minmax(0, 1fr); row-gap: 1rem; }
  .card { grid-row: auto; grid-template-rows: none; }
  .price small { min-height: 0; }
  .price small:empty { display: none; }
  .included ul { grid-template-columns: minmax(0, 1fr); }
  .meters { grid-template-columns: minmax(0, 1fr); }
}
</style>
