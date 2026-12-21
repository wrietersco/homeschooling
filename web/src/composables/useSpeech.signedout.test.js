import { describe, it, expect, vi } from "vitest";

// Wikido is public: a visitor with no account must never reach the paid speech
// function, and must still hear the device voice.
vi.mock("@/lib/firebase", () => ({ auth: { currentUser: null } }));
const synthesizeSpeech = vi.fn();
vi.mock("@/services/tts", () => ({ synthesizeSpeech: (...a) => synthesizeSpeech(...a) }));

const spoken = [];
vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(text) { this.text = text; } });
window.speechSynthesis = {
  getVoices: () => [],
  cancel: () => {},
  speak: (u) => { if (u.text.trim()) spoken.push(u.text); u.onend?.(); },
};

const { useSpeech } = await import("./useSpeech");
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("useSpeech for a visitor who is not signed in", () => {
  it("speaks with the device voice and calls no cloud function", async () => {
    const { speak, speakSequence, prefetch, lastError, loadingId } = useSpeech();
    prefetch("Ahead of time");
    speak("One tap", "en", { contentKind: "story" });
    await settle();
    speakSequence([{ text: "First.", id: "a" }, { text: "Second.", id: "b" }]);
    await settle();
    await settle();
    expect(spoken).toEqual(["One tap", "First.", "Second."]);
    expect(synthesizeSpeech).not.toHaveBeenCalled();
    expect(lastError.value).toBe("");
    expect(loadingId.value).toBeNull();
  });
});
