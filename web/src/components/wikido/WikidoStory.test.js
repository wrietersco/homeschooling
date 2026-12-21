import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { ref } from "vue";

const speech = vi.hoisted(() => ({}));
vi.mock("@/composables/useSpeech", () => ({ useSpeech: () => speech }));
vi.mock("@/lib/firebase", () => ({ isEmulator: false }));

import WikidoStory from "./WikidoStory.vue";
import { camera, captionAt, captionParts, storyAudio, storyBeats } from "@/lib/wikido/story";
import { useWikidoProgress } from "@/lib/wikido/progress";
import { readStickers } from "@/lib/wikido/book";
import { buildWikidoLocation, parseWikidoLocation } from "@/lib/wikido/urlState";
import pakistan from "@/lib/wikido/topics/pakistan-a-trust.js";

const spot = (id, label, extra = {}) => ({ id, label, x: 30, y: 40, info: { title: label, body: [`About ${label}.`], fact: `${label} fact.` }, ...extra });
const topic = {
  id: "w", title: "World", rootSceneId: "one",
  scenes: {
    one: { id: "one", title: "Page One", narration: "Here we begin.", image: { src: "/1.jpg", alt: "one" }, audio: "/one.mp3", hotspots: [spot("a", "Apple", { audio: "/a.mp3", childSceneId: "two" })] },
    two: { id: "two", title: "Page Two", narration: "Then this.", image: { src: "/2.jpg", alt: "two" }, hotspots: [] },
  },
};

let playResult;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  playResult = () => Promise.resolve();
  const audio = storyAudio();
  audio.play = vi.fn(() => playResult());
  audio.pause = vi.fn();
  Object.assign(speech, {
    speakingId: ref(null), loadingId: ref(null),
    speak: vi.fn((text, lang, o) => o.onEnd?.()), stop: vi.fn(), prefetch: vi.fn(),
  });
});
afterEach(() => vi.useRealTimers());

const story = (sceneId = "one") => mount(WikidoStory, { props: { topic, sceneId }, attachTo: document.body });
const caption = (w) => w.find(".st-cap").text().replace(/\s+/g, " ").trim();

describe("the story's order and words", () => {
  it("tells each page then each of its spots, fact included, in the book's order", () => {
    expect(storyBeats(topic).map((b) => [b.sceneId, b.k, b.head])).toEqual([["one", 0, "Page One"], ["one", 1, "Apple"], ["two", 0, "Page Two"]]);
    expect(storyBeats(topic)[1].body).toBe("About Apple. Fun fact! Apple fact.");
  });
  it("shows a long sentence a phrase at a time, and follows a recording through them", () => {
    const parts = captionParts({ head: "H", body: "This land has a long story, with rich markets and mighty emperors, clever visitors, and brave people who asked for freedom." });
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.every((p) => p.length <= 90)).toBe(true);
    expect(captionAt(parts, 0)).toEqual({ k: 0, word: 0 });
    expect(captionAt(parts, 1).k).toBe(parts.length - 1);
  });
  it("keeps the camera inside the picture", () => {
    expect(camera({ x: 0, y: 0, zoom: 1, W: 1600, H: 900 })).toBe("translate(0px,0px) scale(1)");
    expect(camera({ x: 100, y: 100, zoom: 2, W: 1600, H: 900 })).toBe("translate(-1600px,-900px) scale(2)");
  });
  it("plays the whole Pakistan chapter from recordings", () => {
    const beats = storyBeats(pakistan);
    expect(beats.filter((b) => !b.audio)).toEqual([]);
    expect(beats[0].sceneId).toBe(pakistan.rootSceneId);
  });
  it("has its own address", () => {
    expect(buildWikidoLocation({ topicId: "w", sceneId: "two", story: true }).query).toEqual({ view: "story" });
    expect(parseWikidoLocation({ params: { topicId: "w" }, query: { view: "story" } }).story).toBe(true);
  });
});

describe("WikidoStory", () => {
  it("plays the recordings, moves on by itself, then speaks what has none, and ends", async () => {
    const w = story();
    const audio = storyAudio();
    expect(audio.src).toContain("/one.mp3");
    expect(audio.play).toHaveBeenCalled();
    audio.onended();
    await vi.advanceTimersByTimeAsync(800);
    expect(audio.src).toContain("/a.mp3");
    expect(w.find(".st-chip").classes()).toContain("on");
    audio.onended();
    await vi.advanceTimersByTimeAsync(800);
    expect(w.find(".st-card.on").text()).toContain("Next picture");
    expect(w.emitted("page").at(-1)).toEqual(["two"]);
    await vi.advanceTimersByTimeAsync(1800);
    expect(speech.speak.mock.calls[0][0]).toBe("Page Two");
    await vi.advanceTimersByTimeAsync(15000);
    expect(speech.speak.mock.calls.map((c) => c[0])).toContain("Then this.");
    expect(w.find(".st-card.on").text()).toContain("The end");
    w.unmount();
  });

  it("lights the word being heard", async () => {
    const w = story();
    const audio = storyAudio();
    Object.defineProperty(audio, "duration", { value: 10, configurable: true });
    Object.defineProperty(audio, "currentTime", { value: 9, configurable: true });
    await vi.advanceTimersByTimeAsync(50);
    expect(caption(w)).toBe("Here we begin.");
    expect(w.find(".st-cap .now").exists()).toBe(true);
    delete audio.duration;
    delete audio.currentTime;
    w.unmount();
  });

  it("records what it shows and gives no sticker", async () => {
    const w = story();
    await w.find('[aria-label="Skip"]').trigger("click");
    expect(useWikidoProgress().countSeen("w")).toBe(1);
    expect(readStickers()).toEqual({});
    w.unmount();
  });

  it("starts at the page it was opened on, and Read hands back the page it reached", async () => {
    const w = story("two");
    await w.vm.$nextTick();
    expect(w.find(".st-name h2").text()).toBe("Page Two");
    await w.find('[aria-label="Back"]').trigger("click");
    await w.find('.sw [data-mode="read"]').trigger("click");
    expect(w.emitted("close")[0]).toEqual(["one"]);
    w.unmount();
  });

  it("waits for a tap when the browser will not start the sound", async () => {
    playResult = () => Promise.reject(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
    const w = story();
    await vi.advanceTimersByTimeAsync(50);
    expect(w.find(".st-ctl .big").attributes("aria-label")).toBe("Play");
    expect(speech.speak).not.toHaveBeenCalled();
    playResult = () => Promise.resolve();
    await w.find(".st-ctl .big").trigger("click");
    expect(storyAudio().play.mock.calls.length).toBeGreaterThan(1);
    w.unmount();
  });

  it("falls back to the app's voice when a recording will not load", async () => {
    const w = story();
    storyAudio().onerror();
    expect(speech.speak.mock.calls[0][0]).toBe("Page One");
    w.unmount();
  });

  it("pauses on a tap or space, and stops everything on leaving", async () => {
    const w = story();
    await w.find(".st-art").trigger("click");
    expect(w.emitted("talking").at(-1)).toEqual([false]);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    await vi.advanceTimersByTimeAsync(10);
    expect(w.emitted("talking").at(-1)).toEqual([true]);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(w.emitted("close")[0]).toEqual(["one"]);
    storyAudio().pause.mockClear();
    w.unmount();
    expect(storyAudio().pause).toHaveBeenCalled();
    expect(storyAudio().onended).toBeNull();
  });
});
