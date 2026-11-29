// The parent's "Spelling" section on a child's card.
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ChildSpellingCard from "./ChildSpellingCard.vue";
import { saveSpellList, setBuddyEnabled, watchAttempts, watchBuddyEnabled } from "@/services/phonics";
import { NOW, personaLog, record } from "@/lib/phonicsPersonaLogs.fixture";

vi.mock("@/services/phonics", () => ({
  saveSpellList: vi.fn(), watchAttempts: vi.fn(), setBuddyEnabled: vi.fn(), watchBuddyEnabled: vi.fn(),
}));

let stop;
function give(records) {
  watchAttempts.mockImplementation((f, c, since, onChange) => {
    onChange(records);
    return stop;
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  stop = vi.fn();
  saveSpellList.mockResolvedValue();
  setBuddyEnabled.mockResolvedValue();
  watchBuddyEnabled.mockImplementation((f, c, onChange) => {
    onChange(false);
    return stop;
  });
});

async function open(props = {}) {
  const w = mount(ChildSpellingCard, { props: { familyId: "f", child: { id: "kid", name: "Zed" }, canEdit: true, ...props } });
  await w.find(".sp-toggle").trigger("click");
  await flushPromises();
  return w;
}

describe("ChildSpellingCard", () => {
  it("reads nothing until the parent opens it, and stops when closed", async () => {
    give([]);
    const w = mount(ChildSpellingCard, { props: { familyId: "f", child: { id: "kid", name: "Zed" } } });
    expect(watchAttempts).not.toHaveBeenCalled();
    await w.find(".sp-toggle").trigger("click");
    expect(watchAttempts).toHaveBeenCalledWith("f", "kid", expect.any(Date), expect.any(Function), expect.any(Function));
    await w.find(".sp-toggle").trigger("click");
    expect(stop).toHaveBeenCalled();
  });

  it("says there isn't enough yet instead of guessing", async () => {
    give([record("cat", "ct", 1)]);
    const w = await open();
    expect(w.text()).toContain("Not enough attempts yet");
    expect(w.text()).toContain("1 of 8 word tries");
    expect(w.find(".sp-stage").exists()).toBe(false);
  });

  it("shows the stage, patterns with examples, sounds, trend and a summary", async () => {
    give(personaLog("consonantSkeleton"));
    const w = await open();
    expect(w.find(".sp-stage").text()).toContain("Semi-phonetic");
    expect(w.find(".sp-patterns").text()).toContain("Leaves vowels out");
    expect(w.find(".sp-examples").text()).toMatch(/ct for cat/);
    expect(w.text()).toContain("Shaky");
    expect(w.findAll(".sp-weeks li")).toHaveLength(4);
    expect(w.find(".sp-summary").text()).toContain("spelled right first time");
  });

  it("chips the heart words", async () => {
    give(personaLog("phonetic"));
    const w = await open();
    expect(w.find(".sp-heart .sp-chip.work").text()).toContain("♥");
  });

  it("makes the practice set the child's lesson list in one tap", async () => {
    give(personaLog("consonantSkeleton"));
    const w = await open();
    const words = w.findAll(".sp-practice li").map((li) => li.text().replace(/[^a-z]/g, ""));
    await w.find(".sp-use").trigger("click");
    await flushPromises();
    const [familyId, childId, items] = saveSpellList.mock.calls[0];
    expect([familyId, childId]).toEqual(["f", "kid"]);
    expect(items.map((i) => i.word)).toEqual(words);
    expect(w.find(".sp-use").text()).toContain("Saved");
  });

  it("lets a parent switch the voice buddy on, and says so when it can't", async () => {
    give([]);
    const w = await open();
    const box = w.find(".sp-buddy input");
    expect(box.element.checked).toBe(false);
    await box.setValue(true);
    await flushPromises();
    expect(setBuddyEnabled).toHaveBeenCalledWith("f", "kid", true);
    expect(box.element.checked).toBe(true);
    setBuddyEnabled.mockRejectedValue(new Error("offline"));
    await box.setValue(false);
    await flushPromises();
    expect(box.element.checked).toBe(true);
    expect(w.text()).toContain("Couldn't change that");
  });

  it("offers no buddy switch to a viewer", async () => {
    give([]);
    expect((await open({ canEdit: false })).find(".sp-buddy").exists()).toBe(false);
  });

  it("offers no save button to a viewer", async () => {
    give(personaLog("consonantSkeleton"));
    const w = await open({ canEdit: false });
    expect(w.find(".sp-practice").exists()).toBe(true);
    expect(w.find(".sp-use").exists()).toBe(false);
  });

  it("reports a failed save and a failed load", async () => {
    give(personaLog("consonantSkeleton"));
    saveSpellList.mockRejectedValue(new Error("denied"));
    const w = await open();
    await w.find(".sp-use").trigger("click");
    await flushPromises();
    expect(w.text()).toContain("Couldn't save");

    watchAttempts.mockImplementation((f, c, since, onChange, onError) => {
      onError(new Error("index"));
      return stop;
    });
    expect((await open()).find('[role="alert"]').text()).toContain("Couldn't load");
  });
});
