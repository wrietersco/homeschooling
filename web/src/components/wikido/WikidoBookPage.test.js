import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { ref } from "vue";

const speech = vi.hoisted(() => ({}));
vi.mock("@/composables/useSpeech", () => ({ useSpeech: () => speech }));
vi.mock("@/lib/firebase", () => ({ isEmulator: false }));

import WikidoBookPage from "./WikidoBookPage.vue";
import { useWikidoProgress } from "@/lib/wikido/progress";
import { readStickers } from "@/lib/wikido/book";

const spot = (id, label, x, extra = {}) => ({
  id, label, x, y: 40,
  info: { title: label, body: [`About ${label}.`, "More."], fact: `${label} fact.` },
  ...extra,
});
const scene = {
  id: "jungle", title: "The Jungle", narration: "Trees. Rivers.", audio: "/n.mp3",
  image: { src: "/j.jpg", alt: "A lion and a parrot" },
  hotspots: [spot("lion", "Lion", 20, { factAudio: "/f.mp3" }), spot("parrot", "Parrot", 70, { childSceneId: "nest" })],
};
const topic = {
  id: "w", title: "World",
  scenes: { jungle: scene, nest: { id: "nest", title: "The Nest", image: { src: "/nest.jpg", alt: "nest" }, hotspots: [] } },
};
const page = () => mount(WikidoBookPage, { props: { topic, scene, chapter: 1 }, attachTo: document.body });
const flap = (w, i) => w.findAll(".flap")[i];

beforeEach(() => {
  localStorage.clear();
  Object.assign(speech, {
    speakingId: ref(null), loadingId: ref(null), sequenceIndex: ref(-1),
    speakSequence: vi.fn(() => { speech.sequenceIndex.value = 0; }),
    playAudio: vi.fn((url, o) => { speech.speakingId.value = o.id; }),
    prefetch: vi.fn(),
    stop: vi.fn(() => { speech.sequenceIndex.value = -1; speech.speakingId.value = null; }),
  });
});

describe("WikidoBookPage", () => {
  it("prints a section per spot, with a ticket where it leads deeper", async () => {
    const w = page();
    expect(w.findAll("section.topic")).toHaveLength(2);
    expect(w.find(".ticket").text()).toContain("The Nest");
    await w.find(".ticket").trigger("click");
    expect(w.emitted("open-scene")[0]).toEqual(["nest"]);
    await w.find('[aria-label="Look closer: Lion"]').trigger("click");
    expect(w.emitted("explore")[0]).toEqual(["lion"]);
    await w.find(".explore").trigger("click");
    expect(w.emitted("explore")[1]).toEqual([""]);
  });

  it("lifting every flap records the discoveries and earns the sticker", async () => {
    const w = page();
    await flap(w, 0).trigger("click");
    expect(flap(w, 0).attributes("aria-expanded")).toBe("true");
    expect(readStickers()["w/jungle"]).toBeUndefined();
    await flap(w, 1).trigger("click");
    expect(readStickers()["w/jungle"].title).toBe("The Jungle");
    expect(useWikidoProgress().countSeen("w")).toBe(2);
    expect(w.text()).toContain("You got a sticker!");
    await flap(w, 0).trigger("click");
    expect(flap(w, 0).attributes("aria-expanded")).toBe("false");
  });

  it("find it: Show me finds each spot and earns the sticker", async () => {
    const w = page();
    for (let i = 0; i < 2; i++) await w.findAll(".game .small-btn")[0].trigger("click");
    expect(w.find(".game").text()).toContain("You found them all!");
    expect(readStickers()["w/jungle"]).toBeTruthy();
  });

  it("plays the narration's recording and marks the sentence being heard", async () => {
    const w = page();
    await w.find(".page-read").trigger("click");
    const [url, options] = speech.playAudio.mock.calls[0];
    expect(url).toBe("/n.mp3");
    options.onTime(9, 10);
    await w.vm.$nextTick();
    expect(w.find(".intro .s.now").text()).toBe("Rivers.");
    options.onEnd();
    await w.vm.$nextTick();
    expect(w.find(".s.now").exists()).toBe(false);
  });

  it("uses the app's voice where there is no recording, or it will not play", async () => {
    const w = page();
    await w.findAll(".topic .words .read")[1].trigger("click");
    expect(speech.speakSequence.mock.calls[0][0].map((t) => t.text)).toEqual(["Parrot", "About Parrot.", "More."]);
    await w.vm.$nextTick();
    expect(w.findAll("section.topic")[1].find(".s.now").text()).toBe("Parrot");
    await w.find(".page-read").trigger("click");
    speech.playAudio.mock.calls[0][1].onError();
    expect(speech.speakSequence.mock.calls[1][0].map((t) => t.text)).toEqual(["The Jungle", "Trees.", "Rivers."]);
  });

  it("Hear the secret plays the fact's own clip and leaves the flap open", async () => {
    const w = page();
    await flap(w, 0).trigger("click");
    await w.find(".pocket .read").trigger("click");
    expect(speech.playAudio.mock.calls[0][0]).toBe("/f.mp3");
    expect(flap(w, 0).attributes("aria-expanded")).toBe("true");
  });

  it("Read this never gives the secret away", async () => {
    const hotspots = [
      spot("lion", "Lion", 20, { audio: "/with-fact.mp3", bodyAudio: "/body.mp3" }),
      spot("parrot", "Parrot", 70, { audio: "/with-fact-2.mp3" }),
    ];
    const w = mount(WikidoBookPage, { props: { topic, scene: { ...scene, hotspots }, chapter: 1 } });
    const read = w.findAll("section.topic button").filter((b) => b.text().includes("Read this"));
    await read[0].trigger("click");
    expect(speech.playAudio.mock.calls.at(-1)[0]).toContain("body.mp3");
    await read[1].trigger("click"); // no fact-free recording yet: the app's voice, fact left out
    expect(speech.playAudio).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(speech.speakSequence.mock.calls.at(-1))).not.toContain("Parrot fact");
  });

  it("stops speaking when the picture opens over the page", async () => {
    const w = page();
    await w.find(".page-read").trigger("click");
    await w.setProps({ covered: true });
    expect(speech.speakingId.value).toBeNull();
  });
});
