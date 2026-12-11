// Which audio a real word gets: verified clip → live TTS (no cue) → device.
import { describe, expect, it, vi } from "vitest";
import {
  HINT_MANIFEST_PATH, WORD_MANIFEST_PATH, createWordSpeaker, loadClipManifest, publicStorageUrl,
} from "./phonicsWordAudio";

const manifest = { voice: "Leda", clips: { said: "public/phonics-words/Leda/said.1.wav" } };

const hints = { voice: "Leda", clips: { "You did it!": "public/phonics-hints/Leda/did.wav" } };

function setup({ pref = "auto", voices = [], clips = manifest } = {}) {
  const calls = { speak: vi.fn(), playAudio: vi.fn(), deviceSpeak: vi.fn() };
  const say = createWordSpeaker({
    ...calls, urlFor: (p) => `url:${p}`, getPref: () => pref, getSystemVoices: () => voices, getManifests: () => [clips, hints],
  });
  return { say, ...calls };
}

describe("createWordSpeaker", () => {
  it("prefers the verified clip", () => {
    const { say, playAudio, speak } = setup();
    say("said");
    expect(playAudio.mock.calls[0][0]).toBe(`url:${manifest.clips.said}`);
    expect(speak).not.toHaveBeenCalled();
  });

  it("falls back to live TTS with no tone cue when the clip can't play", () => {
    const { say, playAudio, speak } = setup();
    const onEnd = () => {};
    say("said", { onEnd });
    playAudio.mock.calls[0][1].onError();
    expect(speak).toHaveBeenCalledWith("said", "en", expect.objectContaining({
      contentKind: "phonicsWord", provider: "gemini", voiceName: "Leda", onEnd,
    }));
  });

  it("goes straight to live TTS for words without a clip", () => {
    for (const word of ["cat", "constructor"]) {
      const { say, playAudio, speak } = setup();
      say(word);
      expect(playAudio).not.toHaveBeenCalled();
      expect(speak).toHaveBeenCalledOnce();
    }
  });

  it("uses live TTS for a Gemini voice the clips weren't made with", () => {
    const { say, playAudio, speak } = setup({ pref: "gemini|Puck" });
    say("said");
    expect(playAudio).not.toHaveBeenCalled();
    expect(speak.mock.calls[0][2].voiceName).toBe("Puck");
  });

  it("works before (or without) a manifest", () => {
    const { say, speak } = setup({ clips: null });
    say("said");
    expect(speak).toHaveBeenCalledOnce();
  });

  it("plays a hint sentence's clip first, then falls back to live speech", () => {
    const { say, playAudio, speak } = setup();
    say("You did it!");
    expect(playAudio.mock.calls[0][0]).toBe(`url:${hints.clips["You did it!"]}`);
    playAudio.mock.calls[0][1].onError();
    expect(speak).toHaveBeenCalledWith("You did it!", "en", expect.objectContaining({ contentKind: "phonicsWord" }));
  });

  it("respects a picked device voice", () => {
    const voice = { voiceURI: "device-1" };
    const { say, deviceSpeak, speak, playAudio } = setup({ pref: "device-1", voices: [voice] });
    say("said");
    expect(deviceSpeak).toHaveBeenCalledWith("said", voice, null, 0.75);
    expect(speak).not.toHaveBeenCalled();
    expect(playAudio).not.toHaveBeenCalled();
  });
});

describe("loadWordClipManifest", () => {
  const urlFor = (p) => p;

  it("reads the published manifest", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => manifest }));
    expect(await loadClipManifest(urlFor, WORD_MANIFEST_PATH, fetchImpl)).toEqual(manifest);
    await loadClipManifest(urlFor, HINT_MANIFEST_PATH, fetchImpl);
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual([WORD_MANIFEST_PATH, HINT_MANIFEST_PATH]);
  });

  it("is empty when nothing is published, offline, or malformed", async () => {
    const cases = [
      async () => ({ ok: false }),
      async () => { throw new Error("offline"); },
      async () => ({ ok: true, json: async () => ({ nope: 1 }) }),
    ];
    for (const f of cases) expect((await loadClipManifest(urlFor, WORD_MANIFEST_PATH, f)).clips).toEqual({});
  });
});

describe("publicStorageUrl", () => {
  it("addresses the live bucket or the emulator", () => {
    expect(publicStorageUrl("public/a b.wav", { bucket: "bkt" }))
      .toBe("https://firebasestorage.googleapis.com/v0/b/bkt/o/public%2Fa%20b.wav?alt=media");
    expect(publicStorageUrl("x", { bucket: "bkt", emulatorHost: "localhost" }))
      .toBe("http://localhost:9199/v0/b/bkt/o/x?alt=media");
  });
});

describe("createWordSpeaker: a word with no clip is always audible", () => {
  const make = (extra = {}) => {
    const calls = { speak: vi.fn(), stop: vi.fn(), browserSpeak: vi.fn(), playAudio: vi.fn() };
    const say = createWordSpeaker({
      speak: calls.speak,
      playAudio: calls.playAudio,
      deviceSpeak: vi.fn(),
      urlFor: (p) => `url:${p}`,
      getPref: () => "auto",
      getSystemVoices: () => [],
      getManifests: () => [{ voice: "Leda", clips: { cat: "public/phonics-words/Leda/cat.wav" } }],
      stop: calls.stop,
      browserSpeak: calls.browserSpeak,
      ...extra,
    });
    return { say, ...calls };
  };

  it("asks live TTS for a word that has no manifest entry (pine)", () => {
    const { say, speak, playAudio } = make();
    say("pine", { id: "w" });
    expect(playAudio).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith("pine", "en", expect.objectContaining({ provider: "gemini", contentKind: "phonicsWord", voiceName: "Leda" }));
  });

  it("falls to the device voice when the teacher voice is still not playing", () => {
    vi.useFakeTimers();
    const onEnd = vi.fn();
    const { say, stop, browserSpeak } = make({ isSpeaking: () => false });
    say("pine", { id: "w", onEnd });
    vi.advanceTimersByTime(2499);
    expect(browserSpeak).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(browserSpeak).toHaveBeenCalledWith("pine", "en", expect.objectContaining({ id: "w" }));
    vi.useRealTimers();
  });

  it("leaves a teacher voice that has started alone", () => {
    vi.useFakeTimers();
    const { say, stop, browserSpeak } = make({ isSpeaking: () => true });
    say("pine", { id: "w" });
    vi.advanceTimersByTime(10000);
    expect(stop).not.toHaveBeenCalled();
    expect(browserSpeak).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("cancel() and a finished word both drop the pending fallback", () => {
    vi.useFakeTimers();
    const a = make();
    a.say("pine", { id: "w" });
    a.say.cancel();
    vi.advanceTimersByTime(10000);
    expect(a.browserSpeak).not.toHaveBeenCalled();

    const b = make();
    b.say("pine", { id: "w" });
    b.speak.mock.calls[0][2].onEnd(); // synthesis played and ended
    vi.advanceTimersByTime(10000);
    expect(b.browserSpeak).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("a recorded word never touches TTS", () => {
    const { say, speak, playAudio } = make();
    say("cat", { id: "w" });
    expect(playAudio).toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });
});

describe("createWordSpeaker: normal, then slow", () => {
  const make = (extra = {}) => {
    const calls = { speak: vi.fn(), stop: vi.fn(), browserSpeak: vi.fn(), playAudio: vi.fn(), deviceSpeak: vi.fn() };
    const say = createWordSpeaker({
      ...calls, urlFor: (p) => `url:${p}`, getPref: () => "auto", getSystemVoices: () => [],
      getManifests: () => [{ voice: "Leda", clips: { cat: "public/phonics-words/Leda/cat.wav" } }], ...extra,
    });
    return { say, ...calls };
  };
  const opts = (fn) => fn.mock.calls[0][2];

  it("the first say is at a normal pace, the second slowed (same text, same TTS)", () => {
    const a = make();
    a.say("pine", { slow: false });
    expect(opts(a.speak)).toMatchObject({ rate: 1, audioRate: 1, contentKind: "phonicsWord" });
    const b = make();
    b.say("pine", { slow: true });
    expect(b.speak).toHaveBeenCalledWith("pine", "en", expect.objectContaining({ rate: 0.6, audioRate: 0.6, contentKind: "phonicsWord" }));
  });

  it("a recorded clip is replayed slowed for the second say", () => {
    const { say, playAudio } = make();
    say("cat", { slow: true });
    expect(playAudio.mock.calls[0][1]).toMatchObject({ rate: 0.6 });
  });

  it("the device-voice fallback says it at rate 1, then 0.6", () => {
    vi.useFakeTimers();
    const n = make({ isSpeaking: () => false });
    n.say("pine", { id: "w", slow: false });
    vi.advanceTimersByTime(2600);
    expect(n.browserSpeak.mock.calls[0][2]).toMatchObject({ rate: 1 });
    const s = make({ isSpeaking: () => false });
    s.say("pine", { id: "w", slow: true });
    vi.advanceTimersByTime(2600);
    expect(s.browserSpeak.mock.calls[0][2]).toMatchObject({ rate: 0.6 });
    vi.useRealTimers();
  });

  it("a picked device voice speaks at rate 1, then 0.6", () => {
    const voice = { voiceURI: "d" };
    const { say, deviceSpeak } = make({ getPref: () => "d", getSystemVoices: () => [voice] });
    say("pine", { slow: false });
    say("pine", { slow: true });
    expect(deviceSpeak.mock.calls.map((c) => c[3])).toEqual([1, 0.6]);
  });
});

describe("createWordSpeaker: patience for a slow synthesis, and prefetch", () => {
  const make = (extra = {}) => {
    const calls = { speak: vi.fn(), stop: vi.fn(), browserSpeak: vi.fn(), playAudio: vi.fn(), deviceSpeak: vi.fn(), prefetch: vi.fn() };
    const say = createWordSpeaker({
      ...calls, urlFor: (p) => p, getPref: () => "auto", getSystemVoices: () => [],
      getManifests: () => [{ voice: "Leda", clips: { cat: "public/phonics-words/Leda/cat.wav" } }], ...extra,
    });
    return { say, ...calls };
  };

  it("does not abandon the teacher voice at 2.5 s while the request is still in flight", () => {
    vi.useFakeTimers();
    const a = make({ isLoading: () => true });
    a.say("canes", { id: "w" });
    vi.advanceTimersByTime(11000);
    expect(a.browserSpeak).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1500); // past the 12 s limit
    expect(a.stop).toHaveBeenCalledTimes(1);
    expect(a.browserSpeak).toHaveBeenCalledWith("canes", "en", expect.objectContaining({ rate: 0.75 }));
    vi.useRealTimers();
  });

  it("steps in at 2.5 s when nothing is in flight or playing", () => {
    vi.useFakeTimers();
    const a = make({ isLoading: () => false, isSpeaking: () => false });
    a.say("canes", { id: "w" });
    vi.advanceTimersByTime(2600);
    expect(a.browserSpeak).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("prefetch warms the TTS for an unrecorded word with the voice that will say it", () => {
    const a = make();
    a.say.prefetch("canes");
    expect(a.prefetch).toHaveBeenCalledWith("canes", "en", { voiceName: "Leda", provider: "gemini", contentKind: "phonicsWord" });
  });

  it("prefetch skips recorded words and device voices", () => {
    const a = make();
    a.say.prefetch("cat");
    expect(a.prefetch).not.toHaveBeenCalled();
    const b = make({ getPref: () => "d", getSystemVoices: () => [{ voiceURI: "d" }] });
    b.say.prefetch("canes");
    expect(b.prefetch).not.toHaveBeenCalled();
  });
});
