import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";

vi.mock("@/services/wikido", () => ({ loadWikidoChapter: vi.fn(async () => null) }));
vi.mock("@/lib/wikido/book", async (actual) => ({
  ...(await actual()),
  stickersOf: (id) => (id === "tools" ? [{ key: "a", title: "A", img: "a.jpg" }] : []),
}));

import WikidoContents from "./WikidoContents.vue";

const world = (id, sceneCount) => ({ id, title: id, tagline: "t", view: "pictures", sceneCount });

describe("Wikido contents stickers", () => {
  beforeEach(() => localStorage.clear());

  it("shows earned stickers and only a short row of empty places", () => {
    const wrapper = mount(WikidoContents, {
      props: { worlds: [world("animals", 24), world("army", 3), world("tools", 4)], totalFor: () => 0 },
    });
    const albums = Object.fromEntries(wrapper.findAll(".book").map((b) => [b.find(".open-ch b").text(), b]));
    const count = (id, sel) => albums[id].findAll(sel).length;
    expect(count("animals", ".slot")).toBe(5);
    expect(count("army", ".slot")).toBe(3);
    expect(count("tools", ".sticker")).toBe(1);
    expect(count("tools", ".slot")).toBe(3);
  });
});
