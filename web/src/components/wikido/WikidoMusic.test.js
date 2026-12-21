import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { useSpeech } from "@/composables/useSpeech";
import { wikidoMusicTracks } from "@/lib/wikido/music";
import { useWikidoMusic } from "@/composables/useWikidoMusic";
import WikidoMusic from "./WikidoMusic.vue";

vi.mock("@/composables/useSpeech", async () => {
  const { ref } = await import("vue");
  const speakingId = ref(null), loadingId = ref(null);
  return { useSpeech: () => ({ speakingId, loadingId }) };
});

const { speakingId, loadingId } = useSpeech();
let instances, wrapper, hidden, rejectFirstPlay;

class TestAudio extends EventTarget {
  constructor() {
    super();
    this.volume = 1;
    this.currentTime = 0;
    this.src = "";
    this.play = vi.fn(async () => {
      if (rejectFirstPlay) {
        rejectFirstPlay = false;
        throw new DOMException("Gesture required", "NotAllowedError");
      }
    });
    this.pause = vi.fn();
    this.load = vi.fn();
    instances.push(this);
  }
  removeAttribute(name) { if (name === "src") this.src = ""; }
}

let mood, ownTracks;

// The view owns the player; this stands in for it.
const Harness = defineComponent({
  setup() {
    const player = useWikidoMusic({ speakingId, loadingId, mood, ownTracks });
    return () => h(WikidoMusic, { player });
  },
});

async function open() {
  wrapper = mount(Harness, { attachTo: document.body });
  await flushPromises();
  vi.advanceTimersByTime(2000);
  return instances[0];
}

async function settle() {
  await flushPromises();
  vi.advanceTimersByTime(2000);
  await flushPromises();
  vi.advanceTimersByTime(2000);
  await flushPromises();
}

beforeEach(() => {
  localStorage.clear();
  instances = [];
  hidden = false;
  rejectFirstPlay = false;
  speakingId.value = null;
  loadingId.value = null;
  mood = ref("ocean");
  ownTracks = ref([]);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  vi.stubGlobal("Audio", TestAudio);
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Wikido exploration music", () => {
  it("ships all 15 mood recordings as MP3 files", () => {
    expect(wikidoMusicTracks).toHaveLength(15);
    expect(new Set(wikidoMusicTracks.map((t) => t.id)).size).toBe(15);
    for (const track of wikidoMusicTracks) {
      const path = resolve("public", track.src.slice(1));
      expect(statSync(path).size).toBeGreaterThan(1_000_000);
      expect(readFileSync(path).subarray(0, 3).toString()).toBe("ID3");
    }
  });

  it("starts softly, remembers mute, and resumes the same track and position", async () => {
    const audio = await open();
    expect(audio.volume).toBeCloseTo(0.12);
    expect(wrapper.find(".music-toggle").attributes("aria-label")).toBe("Mute background music");
    audio.currentTime = 37;
    const src = audio.src;
    await wrapper.find(".music-toggle").trigger("click");
    expect(audio.pause).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("wikido.music.v1")).muted).toBe(true);
    await wrapper.find(".music-toggle").trigger("click");
    await flushPromises();
    expect(audio.src).toBe(src);
    expect(audio.currentTime).toBe(37);
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("true");
  });

  it("loads saved preferences without playing when muted", async () => {
    localStorage.setItem("wikido.music.v1", JSON.stringify({ muted: true, volume: 0.08, choice: "desert" }));
    const audio = await open();
    expect(audio.play).not.toHaveBeenCalled();
    expect(wrapper.find("select").element.value).toBe("desert");
    expect(audio.src).toContain("desert.mp3");
    expect(wrapper.find("input").element.value).toBe("8");
    await wrapper.find(".music-toggle").trigger("click");
    await flushPromises();
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeCloseTo(0.08);
  });

  it("fades to the mood of the next page, and keeps playing when the mood is the same", async () => {
    const audio = await open();
    expect(audio.src).toBe("/wikido/music/ocean.mp3");
    const calls = audio.play.mock.calls.length;
    mood.value = "ocean";
    await settle();
    expect(audio.play).toHaveBeenCalledTimes(calls);
    mood.value = "space";
    await flushPromises();
    expect(audio.src).toBe("/wikido/music/ocean.mp3"); // still fading out
    await settle();
    expect(audio.src).toBe("/wikido/music/space.mp3");
    expect(audio.volume).toBeCloseTo(0.12);
    expect(wrapper.find(".now-playing").text()).toBe("Among the stars");
  });

  it("loops the mood, lets one be pinned, and saves volume and choice", async () => {
    const audio = await open();
    audio.currentTime = 60;
    audio.dispatchEvent(new Event("ended"));
    await flushPromises();
    expect(audio.src).toBe("/wikido/music/ocean.mp3");
    expect(audio.currentTime).toBe(0);
    await wrapper.find("select").setValue("city");
    await settle();
    mood.value = "space";
    await settle();
    expect(audio.src).toBe("/wikido/music/city.mp3");
    await wrapper.find("select").setValue("auto");
    await settle();
    expect(audio.src).toBe("/wikido/music/space.mp3");
    await wrapper.find("input").setValue("9");
    await settle();
    expect(audio.volume).toBeCloseTo(0.09);
    expect(JSON.parse(localStorage.getItem("wikido.music.v1"))).toEqual({ muted: false, volume: 0.09, choice: "auto" });
  });

  it("is silent with no world open and finishes a change interrupted by mute", async () => {
    mood.value = "";
    const audio = await open();
    expect(audio.play).not.toHaveBeenCalled();
    mood.value = "ocean";
    await settle();
    mood.value = "forest";
    await flushPromises();
    await wrapper.find(".music-toggle").trigger("click");
    expect(audio.src).toBe("/wikido/music/forest.mp3");
    mood.value = "";
    await settle();
    expect(audio.src).toBe("");
  });

  it("ducks under narration and TTS loading, then returns to the chosen volume", async () => {
    const audio = await open();
    speakingId.value = "narration";
    await flushPromises();
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeCloseTo(0.025);
    speakingId.value = null;
    loadingId.value = "fact";
    await flushPromises();
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeCloseTo(0.025);
    loadingId.value = null;
    await flushPromises();
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeCloseTo(0.12);
  });

  it("recovers from autoplay restrictions with one Play music click", async () => {
    rejectFirstPlay = true;
    const audio = await open();
    expect(wrapper.find(".music-toggle").text()).toContain("Play music");
    await wrapper.find(".music-toggle").trigger("pointerdown");
    expect(audio.play).toHaveBeenCalledTimes(1); // capture listener leaves controls to their handlers
    await wrapper.find(".music-toggle").trigger("click");
    await flushPromises();
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("true");
  });

  it("pauses in a hidden tab and releases audio when leaving the explorer", async () => {
    const audio = await open();
    hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("true"); // Vue updates on the next tick
    await flushPromises();
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("false");
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("true");
    wrapper.unmount();
    wrapper = null;
    const calls = audio.play.mock.calls.length;
    audio.dispatchEvent(new Event("ended"));
    window.dispatchEvent(new Event("pointerdown"));
    expect(audio.play).toHaveBeenCalledTimes(calls);
    expect(audio.src).toBe("");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("falls back to the default mood, then gives up with a manual retry", async () => {
    const audio = await open();
    audio.dispatchEvent(new Event("error"));
    await settle();
    expect(audio.src).toBe("/wikido/music/wonder.mp3");
    audio.dispatchEvent(new Event("error"));
    await settle();
    expect(wrapper.text()).toContain("Music could not load");
    expect(wrapper.find(".music-toggle").attributes("aria-label")).toBe("Play background music");
    await wrapper.find(".music-toggle").trigger("click");
    await settle();
    expect(audio.src).toBe("/wikido/music/ocean.mp3");
    expect(wrapper.find(".music-toggle").attributes("aria-pressed")).toBe("true");
  });

  it("plays a world's own tracks in turn instead of the mood", async () => {
    ownTracks.value = [{ id: "music-a", title: "A", src: "https://cdn/a.mp3" }, { id: "music-b", title: "B", src: "https://cdn/b.mp3" }];
    const audio = await open();
    const heard = [audio.src];
    for (let i = 0; i < 3; i += 1) { audio.dispatchEvent(new Event("ended")); await settle(); heard.push(audio.src); }
    expect(new Set(heard)).toEqual(new Set(["https://cdn/a.mp3", "https://cdn/b.mp3"]));
    for (let i = 1; i < heard.length; i += 1) expect(heard[i]).not.toBe(heard[i - 1]);
    ownTracks.value = [];
    await settle();
    expect(audio.src).toBe("/wikido/music/ocean.mp3");
  });
});
