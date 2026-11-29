<!-- One rung of the help ladder (lib/phonicsHelp.js): the template sentence and
     its picture — sound boxes, a sound contrast, the b/d bed, a heart, picture
     choices or the ghost word. Only the last rung ever spells the target. -->
<script setup>
import { computed } from "vue";
import { clipForSound } from "@/lib/phonicsHelp";

const props = defineProps({
  // { hint, assessment, choices } from usePhonicsCoach
  card: { type: Object, required: true },
});
defineEmits(["replay", "close", "choose", "other", "hear", "sound"]);

const hint = computed(() => props.card.hint);
const boxes = computed(() => props.card.assessment?.boxes ?? []);
const showBoxes = computed(() => ["boxes", "contrast"].includes(hint.value.visual) && boxes.value.length);
const focused = computed(() => boxes.value[hint.value.focus] ?? null);
const ghost = computed(() => (hint.value.visual === "ghost" ? [...(props.card.assessment?.target ?? "")] : []));
</script>

<template>
  <section class="ph-card" aria-live="polite" aria-label="Help" :data-hint="hint.id" :data-rung="hint.rung">
    <header class="ph-head">
      <p class="ph-text">{{ hint.text }}</p>
      <button class="ph-round" type="button" aria-label="Hear the clue again" @click="$emit('replay')">
        <span class="material-symbols-rounded">volume_up</span>
      </button>
      <button class="ph-round" type="button" aria-label="Close help" @click="$emit('close')">
        <span class="material-symbols-rounded">close</span>
      </button>
    </header>

    <div v-if="hint.visual === 'heart'" class="ph-heart" aria-hidden="true">❤️</div>

    <ol v-if="showBoxes" class="ph-boxes" :aria-label="`${boxes.length} sound boxes`">
      <li
        v-for="(b, i) in boxes"
        :key="i"
        class="ph-box"
        :class="{ filled: b.status === 'right', focus: i === hint.focus }"
        :aria-label="b.status === 'right' ? `sound ${i + 1}: ${b.got}` : `sound ${i + 1}: empty`"
      >
        <span v-if="b.status === 'right'">{{ b.got }}</span>
      </li>
    </ol>

    <dl v-if="hint.compare" class="ph-compare">
      <template v-for="row in ['yours', 'word']" :key="row">
        <dt>{{ row === "yours" ? "Yours" : "The word" }}</dt>
        <dd :class="`ph-${row}`">
          <span v-for="(part, i) in hint.compare[row]" :key="i" class="ph-part" :class="{ mark: part.mark }">
            <span v-if="row === 'word' && part.mark && hint.compare.heart" class="ph-over" role="img" aria-label="tricky part">❤️</span>
            {{ part.text }}
          </span>
        </dd>
      </template>
    </dl>
    <div v-if="hint.compare && focused" class="ph-contrast">
      <button v-if="focused.gotSound" type="button" class="ph-pill" @click="$emit('sound', clipForSound(focused.gotSound))">
        <span class="material-symbols-rounded">volume_up</span> yours: <b>{{ focused.got }}</b>
      </button>
      <button type="button" class="ph-pill need" @click="$emit('sound', clipForSound(focused.sound))">
        <span class="material-symbols-rounded">volume_up</span> the word: <b>{{ focused.letters }}</b>
      </button>
    </div>

    <div v-if="hint.visual === 'contrast' && focused" class="ph-contrast">
      <button type="button" class="ph-pill" @click="$emit('sound', clipForSound(focused.gotSound))">
        <span class="material-symbols-rounded">volume_up</span> yours: <b>{{ focused.got }}</b>
      </button>
      <button type="button" class="ph-pill need" @click="$emit('sound', clipForSound(focused.sound))">
        <span class="material-symbols-rounded">volume_up</span> the word needs
      </button>
    </div>

    <svg v-if="hint.visual === 'bd'" class="ph-bed" viewBox="0 0 200 90" role="img" aria-label="A bed: b is the head end, d is the foot end">
      <rect x="40" y="48" width="120" height="16" rx="6" fill="#C39BFF" />
      <ellipse cx="62" cy="44" rx="18" ry="7" fill="#fff" stroke="#7B3FD1" stroke-width="2" />
      <text x="34" y="66" text-anchor="middle" font-size="62" font-weight="800" fill="#D6457C">b</text>
      <text x="166" y="66" text-anchor="middle" font-size="62" font-weight="800" fill="#1D7FBE">d</text>
      <text x="34" y="86" text-anchor="middle" font-size="16">👍</text>
      <text x="166" y="86" text-anchor="middle" font-size="16">👍</text>
    </svg>

    <div v-if="hint.visual === 'choices'" class="ph-choices">
      <div v-for="(c, i) in card.choices" :key="c.word" class="ph-choice">
        <button type="button" class="ph-pick" :aria-label="`Choose picture ${i + 1}: ${c.word}`" @click="$emit('choose', c.word)">
          <span v-if="c.picture" class="ph-picture" aria-hidden="true">{{ c.picture }}</span>
          <span v-else class="ph-number" aria-hidden="true">{{ i + 1 }}</span>
        </button>
        <button type="button" class="ph-round" :aria-label="`Hear picture ${i + 1}`" @click="$emit('hear', c.word)">
          <span class="material-symbols-rounded">volume_up</span>
        </button>
      </div>
      <button type="button" class="ph-pill ph-other" @click="$emit('other')">Something else</button>
    </div>

    <ol v-if="ghost.length" class="ph-ghost" aria-label="The word, to build with your blocks">
      <li v-for="(letter, i) in ghost" :key="i" class="ph-ghost-tile">{{ letter }}</li>
    </ol>
  </section>
</template>

<style scoped>
.ph-card {
  width: min(340px, 44vw);
  min-width: 250px;
  max-height: 100%;
  overflow: auto;
  padding: 0.6rem 0.7rem;
  background: #fff;
  border: 3px solid #ffd93d;
  border-radius: 22px;
  box-shadow: 0 12px 30px rgba(58, 43, 82, 0.28);
  cursor: default;
}
.ph-head { display: flex; align-items: flex-start; gap: 0.35rem; }
.ph-text { flex: 1; margin: 0; font-weight: 700; font-size: 0.95rem; line-height: 1.25; }
.ph-round {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 50%;
  background: #f3e8ff;
  color: #5a2e91;
  cursor: pointer;
}
.ph-round .material-symbols-rounded { font-size: 19px; }
.ph-heart { text-align: center; font-size: 30px; }
.ph-boxes, .ph-ghost {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin: 0.55rem 0 0.2rem;
  padding: 0;
  list-style: none;
}
.ph-box {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 42px;
  height: 42px;
  padding: 0 6px;
  border: 3px solid #7b3fd1;
  border-radius: 10px;
  font-size: 1.35rem;
  font-weight: 800;
}
.ph-box.filled { background: #d9f7e5; border-color: #1e9e5c; }
.ph-box.focus { border-style: dashed; border-color: #d6457c; animation: ph-pulse 0.8s ease-in-out infinite alternate; }
@keyframes ph-pulse { to { transform: scale(1.12); } }
.ph-compare { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.6rem; align-items: end; margin: 0.4rem 0 0; }
.ph-compare dt { font-size: 0.75rem; font-weight: 700; opacity: 0.7; padding-bottom: 0.4rem; }
.ph-compare dd { display: flex; gap: 3px; margin: 0; padding-top: 16px; }
.ph-part {
  position: relative;
  min-width: 26px;
  padding: 0.1rem 0.35rem;
  border-radius: 8px;
  background: #f3e8ff;
  text-align: center;
  font-size: 1.4rem;
  font-weight: 800;
}
.ph-part.mark { background: #ffe9a8; box-shadow: 0 0 0 3px #d6457c; }
.ph-over { position: absolute; left: 50%; top: -19px; transform: translateX(-50%); font-size: 15px; }
.ph-contrast { display: flex; justify-content: center; gap: 0.5rem; margin-top: 0.4rem; }
.ph-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.3rem 0.7rem;
  border: none;
  border-radius: 999px;
  background: #f3e8ff;
  color: #3a2b52;
  font: inherit;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
}
.ph-pill.need { background: #ffe9a8; }
.ph-pill .material-symbols-rounded { font-size: 17px; }
.ph-bed { display: block; width: 100%; max-height: 100px; margin-top: 0.3rem; }
.ph-choices { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-end; gap: 0.6rem; margin-top: 0.5rem; }
.ph-choice { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.ph-pick {
  width: 64px;
  height: 64px;
  border: 3px solid #6fd3ff;
  border-radius: 18px;
  background: #eef9ff;
  cursor: pointer;
}
.ph-picture { font-size: 36px; }
.ph-number { font-size: 26px; font-weight: 800; color: #1d7fbe; }
.ph-other { flex-basis: 100%; justify-content: center; }
.ph-ghost-tile {
  display: grid;
  place-items: center;
  width: 42px;
  height: 46px;
  border: 3px dashed rgba(123, 63, 209, 0.55);
  border-radius: 12px;
  color: rgba(123, 63, 209, 0.55);
  font-size: 1.6rem;
  font-weight: 800;
}
</style>
