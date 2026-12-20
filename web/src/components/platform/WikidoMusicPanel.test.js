import { afterEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import WikidoMusicPanel from "./WikidoMusicPanel.vue";
import { generateWikidoMusic, removeWikidoMusic } from "@/services/wikidoAdmin";

vi.mock("@/services/wikidoAdmin", () => ({ generateWikidoMusic: vi.fn(), removeWikidoMusic: vi.fn() }));
const track = { id: "music-1", title: "Wonder of Earth", src: "https://cdn/1.mp3", model: "lyria-4" };

afterEach(() => vi.clearAllMocks());

describe("WikidoMusicPanel", () => {
  it("generates with Lyria 4 by default and reports the new list", async () => {
    generateWikidoMusic.mockResolvedValue({ music: [track] });
    const w = mount(WikidoMusicPanel, { props: { topicId: "our-earth" } });
    await w.find(".wm-generate").trigger("click");
    await flushPromises();
    expect(generateWikidoMusic).toHaveBeenCalledWith({ topicId: "our-earth", model: "lyria-4" });
    expect(w.emitted("change")).toEqual([[[track]]]);
  });

  it("lists tracks and removes one only after confirming", async () => {
    removeWikidoMusic.mockResolvedValue({ music: [] });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const w = mount(WikidoMusicPanel, { props: { topicId: "our-earth", tracks: [track] } });
    expect(w.find("audio").attributes("src")).toBe(track.src);
    await w.find(".wm-remove").trigger("click");
    expect(removeWikidoMusic).not.toHaveBeenCalled();
    await w.find(".wm-remove").trigger("click");
    await flushPromises();
    expect(removeWikidoMusic).toHaveBeenCalledWith({ topicId: "our-earth", trackId: "music-1" });
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("shows why generation failed", async () => {
    generateWikidoMusic.mockRejectedValue(new Error("Music model HTTP 429"));
    const w = mount(WikidoMusicPanel, { props: { topicId: "our-earth" } });
    await w.find(".wm-generate").trigger("click");
    await flushPromises();
    expect(w.find('[role="alert"]').text()).toContain("429");
  });
});
