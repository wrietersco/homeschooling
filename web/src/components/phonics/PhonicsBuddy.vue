<!-- The voice buddy in Sound Splash: the Explore live companion (Gemini Live),
     started by a tap. Loaded only for a child whose parent switched it on. If it
     can't join (offline, no voice minutes, no microphone) the game carries on
     exactly as without it. -->
<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useLiveExplore } from "@/composables/useLiveExplore";
import { HELLO_NOTE, createPhonicsBuddy } from "@/lib/phonicsBuddyTools";

const QUIET_MAX_MS = 15_000; // never hold a tool answer longer than this
const ECHO_MS = 600; // the microphone stays shut this long after the game's sound

const props = defineProps({
  childId: { type: String, required: true },
  coach: { type: Object, required: true },
  isGameSounding: { type: Function, required: true },
  onStart: { type: Function, default: () => {} },
});

let lastGameSound = 0;
const gameSounding = () => {
  if (props.isGameSounding()) lastGameSound = Date.now();
  return Date.now() - lastGameSound < ECHO_MS;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Wait for the buddy and then the game to stop sounding.
async function quiet() {
  const until = Date.now() + QUIET_MAX_MS;
  await sleep(Math.min(live.msUntilQuiet(), QUIET_MAX_MS));
  while (props.isGameSounding() && Date.now() < until) await sleep(150);
}

let buddy = null;
const live = useLiveExplore({
  handleTool: (name, args) => buddy?.handle(name, args),
  micBlocked: gameSounding,
  praiseSafetyNet: false, // praise for a sound is not a win
  hello: HELLO_NOTE,
  onGuideText: (said) => {
    if (!buddy?.shouldSilence(said)) return false;
    live.sendNote(buddy.silencedNote);
    return true;
  },
});

// A note must not cut across the game's own voice.
async function deliver(event) {
  if (!live.isLive.value || !buddy) return;
  const note = buddy.noteFor(event);
  if (!note) return;
  const mine = buddy;
  await quiet();
  if (buddy === mine) live.sendNote(note);
}

let unlisten = null;
function start() {
  props.onStart();
  buddy = createPhonicsBuddy({
    coach: props.coach,
    childId: () => props.childId,
    quiet,
    cheer: (word) => live.cheer(word),
  });
  unlisten?.();
  unlisten = props.coach.listen(deliver);
  live.start({ childId: props.childId, mode: "phonics" });
}

function end() {
  unlisten?.();
  unlisten = null;
  buddy = null;
  live.stop();
  live.reset();
}

watch(
  () => live.turns.value.filter((t) => t.role === "child").map((t) => t.text).join("|"),
  () => buddy?.childSpoke(live.turns.value.filter((t) => t.role === "child").at(-1)?.text),
);
// A conversation that ends or fails hands the game back untouched.
let noticeTimer = 0;
const notice = ref("");
watch(live.state, (state) => {
  if (state !== "ended" && state !== "error") return;
  if (state === "error") {
    notice.value = /microphone/i.test(live.error.value)
      ? "Your buddy needs the microphone."
      : "Your buddy can't join right now. Keep playing!";
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (notice.value = ""), 5000);
  }
  end();
});
watch(() => props.childId, end);
onBeforeUnmount(() => {
  clearTimeout(noticeTimer);
  unlisten?.();
});

const busy = computed(() => live.state.value === "connecting");
const talking = computed(() => live.state.value === "live");
</script>

<template>
  <div class="pb">
    <p v-if="notice" class="pb-notice" role="status">{{ notice }}</p>
    <button
      v-if="!talking"
      type="button"
      class="pb-face"
      :class="{ busy }"
      :disabled="busy"
      :aria-label="busy ? 'Your buddy is coming' : 'Talk to your buddy'"
      title="Talk to your buddy"
      @click="start"
    >
      <span class="material-symbols-rounded">{{ busy ? "hourglass_top" : "record_voice_over" }}</span>
    </button>
    <template v-else>
      <button
        type="button"
        class="pb-face live"
        :class="{ speaking: live.speaking.value }"
        :aria-label="live.muted.value ? 'Turn the microphone on' : 'Turn the microphone off'"
        :aria-pressed="live.muted.value"
        @click="live.toggleMute()"
      >
        <span class="material-symbols-rounded">{{ live.muted.value ? "mic_off" : live.speaking.value ? "graphic_eq" : "mic" }}</span>
      </button>
      <button type="button" class="pb-bye" aria-label="Say goodbye to your buddy" @click="end">Bye</button>
    </template>
  </div>
</template>

<style scoped>
.pb { display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem; }
.pb-face {
  display: grid;
  place-items: center;
  width: 62px;
  height: 62px;
  border: 4px solid #fff;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 28%, #fff 0%, #6fe3d2 55%, #149485 100%);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 6px 0 rgba(58, 43, 82, 0.25), 0 10px 20px rgba(58, 43, 82, 0.28);
}
.pb-face .material-symbols-rounded { font-size: 30px; text-shadow: 0 1px 3px #0b5c52; }
.pb-face.busy { animation: pb-pulse 0.9s ease-in-out infinite alternate; cursor: default; }
.pb-face.live { background: radial-gradient(circle at 32% 28%, #fff 0%, #ff8fb1 55%, #d6457c 100%); }
.pb-face.speaking { animation: pb-pulse 0.45s ease-in-out infinite alternate; }
@keyframes pb-pulse { to { transform: scale(1.1); } }
.pb-bye {
  border: none;
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  background: #fff;
  color: #3a2b52;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(58, 43, 82, 0.22);
}
.pb-notice {
  max-width: 220px;
  margin: 0;
  padding: 0.4rem 0.8rem;
  border-radius: 16px;
  background: #fff7e0;
  border: 2px solid #ffd93d;
  font-size: 0.82rem;
  font-weight: 700;
}
</style>
