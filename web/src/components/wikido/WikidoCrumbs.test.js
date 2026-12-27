import { describe, it, expect, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import WikidoCrumbs from "./WikidoCrumbs.vue";

const trail = [
  { topicId: "astronomy", sceneId: "space", title: "Looking Up" },
  { topicId: "astronomy", sceneId: "solar", title: "Our Solar System" },
];

const mounted = [];
function mountCrumbs(props = {}) {
  const w = mount(WikidoCrumbs, {
    props: { trail, current: "Asteroid Impacts", ...props },
    attachTo: document.body,
  });
  mounted.push(w);
  return w;
}
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount());
});

const list = (w) => w.find(".wd-trail").element;
const isOpen = (w) => list(w).style.display !== "none";

describe("WikidoCrumbs", () => {
  it("keeps the full row of crumbs for wide screens", () => {
    const w = mountCrumbs();
    expect(w.findAll(".wd-crumb").map((c) => c.text())).toEqual(["Looking Up", "Our Solar System", "Asteroid Impacts"]);
  });

  it("offers one Back button that names the parent and goes to it", async () => {
    const w = mountCrumbs();
    const back = w.find(".wd-back");
    expect(back.attributes("aria-label")).toBe("Back to Our Solar System");
    expect(back.find(".wd-back-title").text()).toBe("Our Solar System");
    await back.trigger("click");
    expect(w.emitted("navigate")[0][0]).toEqual(trail[1]);
  });

  it("opens the whole trail, marks where you are, and navigates from it", async () => {
    const w = mountCrumbs();
    const toggle = w.find(".wd-trail-toggle");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(isOpen(w)).toBe(false);

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(toggle.attributes("aria-controls")).toBe(list(w).id);
    expect(isOpen(w)).toBe(true);
    expect(w.find('.wd-trail [aria-current="location"]').text()).toBe("Asteroid Impacts");
    expect(document.activeElement.textContent.trim()).toBe("Our Solar System");

    await w.findAll("button.wd-trail-item")[0].trigger("click");
    expect(w.emitted("navigate")[0][0]).toEqual(trail[0]);
    expect(isOpen(w)).toBe(false);
  });

  it("closes on Escape without letting it reach the page, and returns focus", async () => {
    const w = mountCrumbs();
    let reached = 0;
    const onKey = () => { reached += 1; };
    window.addEventListener("keydown", onKey);
    await w.find(".wd-trail-toggle").trigger("click");
    await w.find("button.wd-trail-item").trigger("keydown", { key: "Escape" });
    window.removeEventListener("keydown", onKey);
    expect(isOpen(w)).toBe(false);
    expect(reached).toBe(0);
    expect(document.activeElement).toBe(w.find(".wd-trail-toggle").element);
  });

  it("closes on a tap outside and when the scene changes", async () => {
    const w = mountCrumbs();
    await w.find(".wd-trail-toggle").trigger("click");
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await w.vm.$nextTick();
    expect(isOpen(w)).toBe(false);

    await w.find(".wd-trail-toggle").trigger("click");
    await w.setProps({ current: "When Planets Crash" });
    expect(isOpen(w)).toBe(false);
  });

  it("needs no list one step down, and no Back button at the top", () => {
    const one = mountCrumbs({ trail: trail.slice(0, 1) });
    expect(one.find(".wd-back").exists()).toBe(true);
    expect(one.find(".wd-trail-toggle").exists()).toBe(false);

    const root = mountCrumbs({ trail: [] });
    expect(root.find(".wd-back").exists()).toBe(false);
    expect(root.find(".wd-trail-toggle").exists()).toBe(false);
  });

  it("shows the home button it is given and emits exit", async () => {
    const w = mountCrumbs({ homeLabel: "Back to the page", homeIcon: "menu_book" });
    const home = w.find(".wd-home");
    expect(home.attributes("aria-label")).toBe("Back to the page");
    expect(home.text()).toBe("menu_book");
    await home.trigger("click");
    expect(w.emitted("exit")).toHaveLength(1);
  });
});
