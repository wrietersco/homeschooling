import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { DEFAULT_MOOD, musicTrack, shuffledTracks } from "@/lib/wikido/music";

const KEY = "wikido.music.v1";
const MAX_VOLUME = 0.25;
const DEFAULT_VOLUME = 0.12;
const DUCK_VOLUME = 0.025;

function readPreferences() {
  try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; }
  catch { return {}; }
}

// One player for the whole explorer, so the book and the full-screen picture
// share it. `mood` is the track id matching the open page ("" when no world is
// open); a world's own Studio tracks take its place, and the child (or parent)
// may instead pin one mood for everywhere.
export function useWikidoMusic({ speakingId, loadingId, mood, ownTracks = ref([]) }) {
  const preferences = readPreferences();
  const muted = ref(preferences.muted === true);
  const volume = ref(typeof preferences.volume === "number" && Number.isFinite(preferences.volume)
    ? Math.max(0, Math.min(MAX_VOLUME, preferences.volume)) : DEFAULT_VOLUME);
  const choice = ref(musicTrack(preferences.choice) ? preferences.choice : "auto");
  const playing = ref(false);
  const blocked = ref(false);
  const unavailable = ref(false);
  const track = ref(null);
  const narrationActive = computed(() => Boolean(speakingId?.value || loadingId?.value));
  const targetVolume = computed(() => narrationActive.value ? Math.min(volume.value, DUCK_VOLUME) : volume.value);
  const wanted = computed(() => {
    if (!mood.value) return [];
    if (choice.value !== "auto") return [musicTrack(choice.value)];
    if (ownTracks.value.length) return ownTracks.value;
    return [musicTrack(mood.value) || musicTrack(DEFAULT_MOOD)];
  });
  let audio = null;
  let queue = [];
  let destroyed = false;
  let playToken = 0;
  let fadeTimer = null;
  let pending; // the track we are fading out towards
  const failed = new Set();

  function fadeVolume() {
    if (pending !== undefined) return; // let the change of track finish
    clearInterval(fadeTimer);
    if (!audio) return;
    fadeTimer = setInterval(() => {
      const delta = targetVolume.value - audio.volume;
      if (Math.abs(delta) <= 0.008) {
        audio.volume = targetVolume.value;
        clearInterval(fadeTimer);
      } else audio.volume = Math.max(0, Math.min(1, audio.volume + Math.sign(delta) * 0.008));
    }, 40);
  }

  function pause() {
    playToken += 1;
    clearInterval(fadeTimer);
    audio?.pause();
    playing.value = false;
    if (pending !== undefined) load(pending);
  }

  async function play() {
    if (!audio || !track.value || muted.value || document.hidden || destroyed || unavailable.value) return;
    const token = ++playToken;
    try {
      await audio.play();
      if (destroyed || token !== playToken) return;
      playing.value = true;
      blocked.value = false;
      fadeVolume();
    } catch (error) {
      if (destroyed || token !== playToken) return;
      playing.value = false;
      if (error?.name === "NotAllowedError") blocked.value = true;
      else if (error?.name !== "AbortError") failTrack();
    }
  }

  function load(nextTrack) {
    pending = undefined;
    if (!audio) return;
    track.value = nextTrack;
    if (!nextTrack) { audio.removeAttribute("src"); return; }
    audio.src = nextTrack.src;
    audio.volume = 0;
  }

  // Fade the old mood out before the new one starts.
  function switchTo(nextTrack) {
    clearInterval(fadeTimer);
    const from = playing.value && audio ? audio.volume : 0;
    if (from <= 0) {
      pause();
      load(nextTrack);
      void play();
      return;
    }
    pending = nextTrack;
    fadeTimer = setInterval(() => {
      audio.volume = Math.max(0, audio.volume - Math.max(0.004, from / 20));
      if (audio.volume > 0) return;
      pause(); // loads the pending track
      void play();
    }, 40);
  }

  // The next track of the wanted set; a broken set falls back to the default mood.
  function next() {
    if (!audio || destroyed) return;
    const usable = (t) => t && !failed.has(t.id);
    let available = wanted.value.filter(usable);
    if (!available.length && wanted.value.length) available = [musicTrack(DEFAULT_MOOD)].filter(usable);
    unavailable.value = Boolean(wanted.value.length && !available.length);
    queue = queue.filter((t) => available.some((a) => a.id === t.id));
    if (!queue.length) queue = shuffledTracks(available, track.value?.id);
    switchTo(queue.shift() || null);
  }

  // Keep playing when the new page wants the music that is already on.
  function follow() {
    queue = [];
    const current = pending === undefined ? track.value : pending;
    if (current && wanted.value.some((t) => t.id === current.id)) return;
    next();
  }

  function failTrack() {
    // An error event and a rejected play() can both report the same failure.
    // Loading the replacement changes playToken, so the stale rejection is ignored.
    if (!track.value) return;
    failed.add(track.value.id);
    playing.value = false;
    next();
  }

  function ended() {
    playing.value = false;
    if (wanted.value.length > 1) next();
    else if (audio) {
      audio.currentTime = 0;
      void play();
    }
  }

  function toggleMute() {
    if (blocked.value || unavailable.value) {
      muted.value = false;
      if (unavailable.value) { failed.clear(); unavailable.value = false; queue = []; next(); }
      else void play();
    } else {
      muted.value = !muted.value;
      if (muted.value) pause();
      else void play();
    }
  }

  function retryAutoplay(event) {
    if (event.target?.closest?.(".wd-music")) return;
    if (blocked.value && !muted.value) void play();
  }

  function visibilityChanged() {
    if (document.hidden) pause();
    else void play();
  }

  watch([muted, volume, choice], () => {
    try { localStorage.setItem(KEY, JSON.stringify({ muted: muted.value, volume: volume.value, choice: choice.value })); }
    catch { /* Music controls work when browser storage is disabled. */ }
  });
  watch(targetVolume, fadeVolume);
  watch(() => wanted.value.map((t) => t.id).join("|"), follow);

  onMounted(() => {
    audio = new Audio();
    audio.preload = "auto";
    audio.addEventListener("ended", ended);
    audio.addEventListener("error", failTrack);
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("pointerdown", retryAutoplay, true);
    window.addEventListener("keydown", retryAutoplay, true);
    follow();
  });

  onBeforeUnmount(() => {
    destroyed = true;
    pause();
    document.removeEventListener("visibilitychange", visibilityChanged);
    window.removeEventListener("pointerdown", retryAutoplay, true);
    window.removeEventListener("keydown", retryAutoplay, true);
    audio?.removeEventListener("ended", ended);
    audio?.removeEventListener("error", failTrack);
    audio?.removeAttribute("src");
    audio?.load();
    audio = null;
  });

  return reactive({ muted, volume, choice, playing, blocked, unavailable, track, toggleMute });
}
