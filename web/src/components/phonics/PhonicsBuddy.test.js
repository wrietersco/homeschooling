// The buddy button with the Live session stubbed.
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import PhonicsBuddy from "./PhonicsBuddy.vue";
import { useLiveExplore } from "@/composables/useLiveExplore";
import { usePhonicsCoach } from "@/composables/usePhonicsCoach";
import { soundIdForLetter } from "@/lib/phonicsData";

vi.mock("@/composables/useLiveExplore", () => ({ useLiveExplore: vi.fn() }));

let live;
let hooks;
beforeEach(() => {
  vi.useFakeTimers();
  useLiveExplore.mockImplementation((h) => {
    hooks = h;
    const state = ref("idle");
    const isLive = { get value() { return state.value === "live"; } };
    live = {
      state, isLive, error: ref(""), turns: ref([]), speaking: ref(false), muted: ref(false),
      start: vi.fn(() => (state.value = "live")),
      stop: vi.fn(),
      reset: vi.fn(() => (state.value = "idle")),
      toggleMute: vi.fn(),
      sendNote: vi.fn(),
      cheer: vi.fn(),
      msUntilQuiet: () => 0,
    };
    return live;
  });
});
afterEach(() => vi.useRealTimers());

function setup() {
  const coach = usePhonicsCoach({ play: () => {}, record: () => {}, getChildId: () => "kid" });
  const sounding = ref(false);
  const onStart = vi.fn();
  const w = mount(PhonicsBuddy, { props: { childId: "kid", coach, isGameSounding: () => sounding.value, onStart } });
  const build = (text) => coach.sync([{ key: 1, ids: [...text].map(soundIdForLetter) }]);
  return { w, coach, sounding, onStart, build };
}
const talk = async (w) => w.find('[aria-label="Talk to your buddy"]').trigger("click");
const run = (ms) => vi.advanceTimersByTimeAsync(ms);

describe("PhonicsBuddy", () => {
  it("starts a phonics session for this child on a tap", async () => {
    const { w, onStart } = setup();
    await talk(w);
    expect(live.start).toHaveBeenCalledWith({ childId: "kid", mode: "phonics" });
    expect(onStart).toHaveBeenCalled();
    expect(hooks.praiseSafetyNet).toBe(false);
    expect(hooks.hello).toMatch(/Sound Splash/);
    expect(w.find(".pb-bye").exists()).toBe(true);
  });

  it("answers the model's tools on the device", async () => {
    const { w, coach } = setup();
    await talk(w);
    const result = hooks.handleTool("set_target_word", { word: "dog" });
    await run(1000);
    expect((await result).started).toBe(true);
    expect(coach.target.value.word).toBe("dog");
  });

  it("keeps the microphone shut while the game sounds, and briefly after", async () => {
    const { w, sounding } = setup();
    await talk(w);
    expect(hooks.micBlocked()).toBe(false);
    sounding.value = true;
    expect(hooks.micBlocked()).toBe(true);
    sounding.value = false;
    expect(hooks.micBlocked()).toBe(true);
    await run(700);
    expect(hooks.micBlocked()).toBe(false);
  });

  it("waits for the game to finish before answering a tool", async () => {
    const { w, sounding } = setup();
    await talk(w);
    sounding.value = true;
    let done = false;
    hooks.handleTool("set_target_word", { word: "dog" }).then(() => (done = true));
    await run(2000);
    expect(done).toBe(false);
    sounding.value = false;
    await run(300);
    expect(done).toBe(true);
  });

  it("passes a pause on as a note", async () => {
    const { w, build } = setup();
    await talk(w);
    build("dg");
    await run(5000);
    expect(live.sendNote).toHaveBeenCalledWith(expect.stringContaining('read "dg"'));
  });

  it("cuts the buddy off if it spells the word, and reminds it", async () => {
    const { w } = setup();
    await talk(w);
    hooks.handleTool("set_target_word", { word: "dog" });
    expect(hooks.onGuideText("Nice sounds")).toBe(false);
    expect(hooks.onGuideText("d, o, g")).toBe(true);
    expect(live.sendNote).toHaveBeenCalledWith(expect.stringContaining("Never spell"));
  });

  it("says goodbye cleanly: no more notes", async () => {
    const { w, build } = setup();
    await talk(w);
    await w.find(".pb-bye").trigger("click");
    expect(live.stop).toHaveBeenCalled();
    build("dg");
    await run(10_000);
    expect(live.sendNote).not.toHaveBeenCalled();
  });

  it.each([
    ["Today's conversation allowance is used.", "can't join right now"],
    ["Can't reach the buddy's server.", "can't join right now"],
    ["Please allow the microphone so we can talk.", "needs the microphone"],
  ])("shows one gentle line when it can't join (%s)", async (error, shown) => {
    const { w, coach } = setup();
    live.start.mockImplementation(() => {
      live.error.value = error;
      live.state.value = "error";
    });
    await talk(w);
    await flushPromises();
    expect(w.find(".pb-notice").text()).toContain(shown);
    expect(w.text()).not.toContain(error);
    expect(w.find('[aria-label="Talk to your buddy"]').exists()).toBe(true);
    await run(6000);
    expect(w.find(".pb-notice").exists()).toBe(false);
    coach.dispose();
  });
});
