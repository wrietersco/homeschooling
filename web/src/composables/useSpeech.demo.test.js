import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";

// The demo plays saved clips and recorded recitation only: never the server,
// never a synthetic device voice.
vi.mock("@/lib/firebase", () => ({ auth: { currentUser: null } }));
vi.mock("@/lib/demo", () => ({ isDemo: true }));
const synthesizeSpeech = vi.fn();
vi.mock("@/services/tts", () => ({ synthesizeSpeech: (...a) => synthesizeSpeech(...a) }));
vi.mock("@/components/VoicePicker.vue", () => ({ default: { template: "<div />" } }));

const spoken = [];
const played = [];
vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(text) { this.text = text; } });
window.speechSynthesis = { getVoices: () => [], cancel: () => {}, speak: (u) => spoken.push(u.text) };
vi.stubGlobal("Audio", class {
  constructor(url) { this.url = url; }
  play() {
    if (!this.url.startsWith("data:")) played.push(this.url);
    if (this.url.endsWith("broken.mp3")) queueMicrotask(() => this.onerror?.());
    else queueMicrotask(() => this.onended?.());
    return Promise.resolve();
  }
  pause() {}
});

const { useSpeech } = await import("./useSpeech");
const { default: SpeakButton } = await import("@/components/SpeakButton.vue");
const { overrideKey } = await import("@/lib/ttsOverrides");
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => { spoken.length = 0; played.length = 0; synthesizeSpeech.mockClear(); });

describe("useSpeech in the demo", () => {
  it("stays silent for text with no clip and still finishes", async () => {
    const { speak, prefetch, browserSpeak } = useSpeech();
    const done = vi.fn();
    prefetch("بِسْمِ", "ar");
    speak("بِسْمِ", "ar", { onEnd: done });
    browserSpeak("Hello", "en", { onEnd: done });
    await settle();
    expect(done).toHaveBeenCalledTimes(2);
    expect(spoken).toEqual([]);
    expect(played).toEqual([]);
    expect(synthesizeSpeech).not.toHaveBeenCalled();
  });

  it("plays the recordings in a sequence and skips what has none", async () => {
    const { speakSequence } = useSpeech();
    speakSequence([{ text: "one", audioUrl: "/one.mp3" }, { text: "no clip" }, { text: "two", audioUrl: "/broken.mp3" }, { text: "three", audioUrl: "/three.mp3" }]);
    for (let i = 0; i < 8; i++) await settle();
    expect(played).toEqual(["/one.mp3", "/broken.mp3", "/three.mp3"]);
    expect(spoken).toEqual([]);
    expect(synthesizeSpeech).not.toHaveBeenCalled();
  });
});

describe("SpeakButton in the demo", () => {
  const button = (props) => mount(SpeakButton, { props });

  it("is not shown for text with no saved clip", () => {
    expect(button({ text: "No clip" }).find("button").exists()).toBe(false);
  });

  it("plays recorded recitation", async () => {
    const w = button({ text: "آية", lang: "ar", audioUrl: "/ayah.mp3" });
    await w.find("button").trigger("click");
    await settle();
    expect(played).toEqual(["/ayah.mp3"]);
  });

  it("plays a saved clip", async () => {
    const w = button({ text: "Say this", savedClips: { [overrideKey("Say this", "en")]: { url: "/clip.wav" } } });
    await w.find("button").trigger("click");
    await settle();
    expect(played).toEqual(["/clip.wav"]);
    expect(w.findAll("button")).toHaveLength(1); // no voice picker
  });

  it("makes no sound at all when a recording cannot load", async () => {
    const w = button({ text: "آية", lang: "ar", audioUrl: "/broken.mp3" });
    await w.find("button").trigger("click");
    await settle();
    expect(spoken).toEqual([]);
    expect(synthesizeSpeech).not.toHaveBeenCalled();
  });
});
