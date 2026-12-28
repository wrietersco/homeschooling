<script setup>
// The music button and its options. The player itself lives in WikidoView.
import { computed } from "vue";
import { wikidoMusicGroups } from "@/lib/wikido/music";

const props = defineProps({ player: { type: Object, required: true } });
const silent = computed(() => props.player.muted || props.player.blocked || props.player.unavailable);
const actionLabel = computed(() => (silent.value ? "Play background music" : "Mute background music"));
const volumePercent = computed({
  get: () => Math.round(props.player.volume * 100),
  set: (n) => { props.player.volume = Math.min(25, Math.max(0, Number(n))) / 100; },
});
// eslint-disable-next-line vue/no-mutating-props -- the player is a shared store
const choice = computed({ get: () => props.player.choice, set: (id) => { props.player.choice = id; } });
</script>

<template>
  <div class="wd-music">
    <button type="button" class="music-toggle" :aria-label="actionLabel" :title="actionLabel" :aria-pressed="player.playing" @click="player.toggleMute">
      <span class="material-symbols-rounded" aria-hidden="true">{{ silent ? 'music_off' : 'music_note' }}</span>
      <span>{{ player.muted ? 'Music off' : silent ? 'Play music' : 'Music on' }}</span>
    </button>
    <details class="music-options">
      <summary aria-label="Music options" title="Music options"><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></summary>
      <div class="music-panel">
        <strong>Exploration music</strong>
        <p class="now-playing">{{ player.track?.title }}</p>
        <p v-if="player.unavailable" role="status">Music could not load. Press Play music to try again.</p>
        <p v-else-if="player.blocked" role="status">Press Play music to start listening.</p>
        <label>Music volume <span>{{ volumePercent }}%</span>
          <input v-model="volumePercent" type="range" min="0" max="25" step="1" aria-label="Music volume" />
        </label>
        <label>Mood
          <select v-model="choice" aria-label="Music mood">
            <option value="auto">Match the page</option>
            <optgroup v-for="group in wikidoMusicGroups" :key="group.label" :label="group.label">
              <option v-for="item in group.tracks" :key="item.id" :value="item.id">{{ item.title }}</option>
            </optgroup>
          </select>
        </label>
        <p class="music-hint">Music becomes quieter while you listen to a story.</p>
        <p class="music-hint">Music made with AI (Google Lyria).</p>
      </div>
    </details>
  </div>
</template>

<style scoped>
.wd-music { position: relative; display: flex; align-items: center; border: 1.5px solid rgba(255,255,255,.35); border-radius: 22px; color: #fff7ea; background: rgba(30,18,52,.8); backdrop-filter: blur(6px); }
.music-toggle { display: flex; gap: .3rem; align-items: center; padding: .45rem .65rem; background: none; border: 0; color: inherit; font: inherit; font-size: .8rem; cursor: pointer; border-radius: 22px; }
.music-toggle .material-symbols-rounded { font-size: 20px; }
.music-options > summary { display: flex; cursor: pointer; padding: .3rem .3rem .3rem 0; list-style: none; border-radius: 18px; }
.music-options > summary::-webkit-details-marker { display: none; }
.music-panel { position: absolute; right: 0; top: calc(100% + .65rem); width: 280px; max-height: calc(100vh - 110px); overflow: auto; padding: 1rem; border: 1px solid rgba(255,255,255,.3); border-radius: 16px; background: #241533; box-shadow: 0 12px 32px #0005; font-size: .85rem; }
.now-playing { color: #fde68a; margin: .4rem 0 1rem; }
.music-panel label { display: block; margin: .8rem 0; }
.music-panel label span { float: right; }
.music-hint { font-size: .75rem; line-height: 1.5; color: #fff7ead9; }
.music-panel input, .music-panel select { display: block; width: 100%; margin-top: .4rem; accent-color: #fde68a; }
.music-panel select { color: #fff7ea; background: #3b1d5e; border: 1px solid #ffffff55; padding: .4rem; border-radius: 8px; font: inherit; }
.music-panel optgroup, .music-panel option { color: #fff7ea; background: #3b1d5e; }
.music-toggle:focus-visible, summary:focus-visible, select:focus-visible { outline: 3px solid #fde68a; outline-offset: 3px; }
</style>
