// Read-along for the book: a recorded clip when there is one, else the app's
// voice (useSpeech), with the sentence being spoken marked. One voice at a time
// is already useSpeech's rule; this only tracks which button and sentence it is.
import { computed, ref, watch } from "vue";
import { useSpeech } from "@/composables/useSpeech";
import { resolveWikidoAudioUrl } from "@/lib/wikido/audio";

export function useBookReader() {
  const { speakingId, loadingId, sequenceIndex, speakSequence, playAudio, prefetch, stop } = useSpeech();
  const active = ref("");     // key of the button that is playing
  const mode = ref("");       // "clip" | "voice"
  const clipIndex = ref(-1);  // part being heard, for a recording
  let parts = [];

  const idOf = (key) => `wikido-book:${key}`;
  const playing = (key) => active.value === key;
  /** Index (into the parts given to read) of the sentence to highlight. */
  const at = (key) => {
    if (active.value !== key) return -1;
    return mode.value === "clip" ? clipIndex.value : sequenceIndex.value;
  };

  function reset() {
    active.value = "";
    clipIndex.value = -1;
    parts = [];
  }

  function halt() {
    reset();
    stop();
  }

  function voice(key) {
    mode.value = "voice";
    const turns = parts.map((text, i) => ({ text, lang: "en", id: `${idOf(key)}:${i}`, contentKind: "story" }));
    for (const t of turns.slice(1)) prefetch?.(t.text, "en", { contentKind: "story" }); // no gap between sentences
    speakSequence(turns);
  }

  // where in a recording each sentence starts, by share of the text
  function onTime(time, duration) {
    if (!Number.isFinite(duration) || !duration) return;
    const total = parts.reduce((n, p) => n + p.length, 0);
    let pos = (time / duration) * total;
    let i = 0;
    while (i < parts.length - 1 && pos > parts[i].length) { pos -= parts[i].length; i++; }
    clipIndex.value = i;
  }

  /** Play `texts` (or stop, if this button is already playing). */
  function read(key, texts, audio = "") {
    const same = active.value === key;
    halt();
    if (same) return;
    parts = texts.filter(Boolean);
    if (!parts.length) return;
    active.value = key;
    const url = audio ? resolveWikidoAudioUrl(audio) : "";
    if (!url) { voice(key); return; }
    mode.value = "clip";
    clipIndex.value = 0;
    playAudio(url, {
      id: idOf(key),
      onTime,
      onEnd: () => { if (active.value === key) reset(); },
      onError: () => { if (active.value === key) voice(key); },
    });
  }

  // another button or screen took the voice over
  watch([speakingId, loadingId, sequenceIndex], () => {
    if (!active.value) return;
    const mine = idOf(active.value);
    const owns = mode.value === "clip"
      ? speakingId.value === mine
      : sequenceIndex.value >= 0 && [speakingId.value, loadingId.value].every((v) => !v || String(v).startsWith(mine));
    if (!owns) reset();
  });

  return { read, halt, playing, at, active: computed(() => active.value) };
}
