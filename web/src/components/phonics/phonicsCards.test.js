// The lesson setup (with its parent list editor), target card and hint card.
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PhonicsHintCard from "./PhonicsHintCard.vue";
import PhonicsLessonSetup from "./PhonicsLessonSetup.vue";
import PhonicsTargetCard from "./PhonicsTargetCard.vue";
import { assessAttempt } from "@/lib/phonicsAttempt";
import { hintFor } from "@/lib/phonicsHelp";
import { saveSpellList, watchSpellList } from "@/services/phonics";

vi.mock("@/services/phonics", () => ({ saveSpellList: vi.fn(), watchSpellList: vi.fn() }));

const card = (rung, built, target, choices = []) => {
  const assessment = built ? assessAttempt(built, target) : null;
  return mount(PhonicsHintCard, { props: { card: { hint: hintFor(rung, assessment), assessment, choices } } });
};

describe("PhonicsHintCard", () => {
  it("draws a box per sound, filled where the child was right", () => {
    const boxes = card(2, "ct", "cat").findAll(".ph-box");
    expect(boxes.map((b) => b.text())).toEqual(["c", "", "t"]);
    expect(boxes.map((b) => b.classes("filled"))).toEqual([true, false, true]);
  });

  it("highlights the missing vowel's empty box", () => {
    expect(card(3, "ct", "cat").findAll(".ph-box")[1].classes()).toContain("focus");
  });

  it("offers both sounds to compare for a wrong vowel", async () => {
    const w = card(3, "bad", "bed");
    for (const pill of w.findAll(".ph-contrast button")) await pill.trigger("click");
    expect(w.emitted("sound")).toEqual([["a"], ["e"]]);
  });

  it("shows the bed for b/d and a heart for a tricky word", () => {
    expect(card(3, "bog", "dog").find(".ph-bed").exists()).toBe(true);
    expect(card(1, "sed", "said").find(".ph-heart").exists()).toBe(true);
    expect(card(1, "sed", "said").findAll(".ph-box")).toHaveLength(0);
  });

  it("puts the heart over the tricky letters, beside the child's build", () => {
    const w = card(3, "sed", "said");
    expect(w.findAll(".ph-yours .ph-part").map((p) => p.text())).toEqual(["s", "e", "d"]);
    expect(w.findAll(".ph-word .ph-part").map((p) => p.text().replace("❤️", "").trim())).toEqual(["s", "ai", "d"]);
    const over = w.findAll(".ph-word .ph-part").filter((p) => p.find(".ph-over").exists());
    expect(over).toHaveLength(1);
    expect(over[0].text()).toContain("ai");
    expect(w.find(".ph-yours .mark").text()).toBe("e");
  });

  it("highlights a special spelling without a heart, and plays both", async () => {
    const w = card(3, "nite", "night");
    expect(w.find(".ph-word .mark").text()).toBe("igh");
    expect(w.find(".ph-over").exists()).toBe(false);
    for (const pill of w.findAll(".ph-contrast button")) await pill.trigger("click");
    expect(w.emitted("sound")).toEqual([["igh"], ["igh"]]);
  });

  it("otherwise spells the word only on the ghost rung", () => {
    for (const rung of [1, 2, 3]) expect(card(rung, "ct", "cat").text()).not.toContain("cat");
    expect(card(5, "ct", "cat").findAll(".ph-ghost-tile").map((t) => t.text()).join("")).toBe("cat");
  });

  it("offers pictures without writing the words, plus something else", async () => {
    const w = card(4, "", "", [{ word: "cat", picture: "🐱" }, { word: "cut", picture: "" }]);
    expect(w.text()).not.toMatch(/cat|cut/);
    await w.findAll(".ph-pick")[0].trigger("click");
    await w.find(".ph-other").trigger("click");
    expect(w.emitted("choose")).toEqual([["cat"]]);
    expect(w.emitted("other")).toHaveLength(1);
  });
});

describe("PhonicsTargetCard", () => {
  it("shows the picture, never the word", async () => {
    const w = mount(PhonicsTargetCard, { props: { target: { word: "cat", picture: "🐱" }, position: 1, total: 3 } });
    expect(w.text()).toContain("🐱");
    expect(w.html()).not.toContain("cat");
    await w.find(".pt-picture").trigger("click");
    await w.findAll(".pt-btn")[0].trigger("click");
    expect(Object.keys(w.emitted())).toEqual(expect.arrayContaining(["hear", "next"]));
    await w.setProps({ solved: true });
    expect(w.text()).toContain("Next word");
  });
});

describe("PhonicsLessonSetup", () => {
  let stop;
  beforeEach(() => {
    vi.clearAllMocks();
    stop = vi.fn();
    watchSpellList.mockImplementation((familyId, childId, onChange) => {
      onChange(childId === "c1" ? [{ word: "ship", picture: "🚢" }] : []);
      return stop;
    });
    saveSpellList.mockResolvedValue();
  });
  const setup = () => mount(PhonicsLessonSetup, {
    props: { familyId: "f", childId: "c1", children: [{ id: "c1", name: "Hadi" }, { id: "c2", name: "Sara" }] },
  });
  const edit = async (w) => w.find(".pls-link").trigger("click");

  it("starts the child's list or a starter set", async () => {
    const w = setup();
    await w.find(".pls-set.mine").trigger("click");
    await w.findAll(".pls-set")[1].trigger("click");
    const [mine, starter] = w.emitted("start");
    expect(mine[0]).toEqual([{ word: "ship", picture: "🚢" }]);
    expect(starter[0][0]).toMatchObject({ word: "cat" });
  });

  it("switches child and follows that child's list", async () => {
    const w = setup();
    await w.findAll(".pls-chip")[1].trigger("click");
    expect(w.emitted("update:childId")).toEqual([["c2"]]);
    await w.setProps({ childId: "c2" });
    expect(stop).toHaveBeenCalled();
    expect(w.find(".pls-set.mine").exists()).toBe(false);
  });

  it("adds and removes words, refusing unknown ones", async () => {
    const w = setup();
    await edit(w);
    await w.find("input").setValue("zorp");
    await w.find("form").trigger("submit");
    expect(w.find(".pls-problem").text()).toContain("zorp");
    expect(saveSpellList).not.toHaveBeenCalled();
    await w.find("input").setValue("Frog");
    await w.find("form").trigger("submit");
    expect(saveSpellList).toHaveBeenLastCalledWith("f", "c1", [{ word: "ship", picture: "🚢" }, { word: "frog", picture: "🐸" }]);
    await w.find('[aria-label="Remove ship"]').trigger("click");
    expect(saveSpellList).toHaveBeenLastCalledWith("f", "c1", [{ word: "frog", picture: "🐸" }]);
  });

  it("says so and restores the list when saving fails", async () => {
    saveSpellList.mockRejectedValue(new Error("permission-denied"));
    const w = setup();
    await edit(w);
    await w.find('[aria-label="Remove ship"]').trigger("click");
    await flushPromises();
    expect(w.find(".pls-problem").text()).toContain("Couldn't save");
    expect(w.find(".pls-words").text()).toContain("ship");
  });
});
