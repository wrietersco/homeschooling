import { describe, expect, it } from "vitest";
import { SHELF_TITLE, wikidoPageTitle } from "./pageTitle";

const topic = { id: "animals", title: "Animals", rootSceneId: "overview" };

describe("wikidoPageTitle", () => {
  it("names the shelf, a world and a scene", () => {
    expect(wikidoPageTitle({ topicId: "" })).toBe(SHELF_TITLE);
    expect(wikidoPageTitle({ topicId: "animals", topic, scene: { id: "overview", title: "The Animal Kingdom" } }))
      .toBe("Animals – interactive picture | Wikido");
    expect(wikidoPageTitle({ topicId: "animals", topic, scene: { id: "cats", title: "Big Cats" } }))
      .toBe("Big Cats – interactive picture | Wikido");
  });

  it("leaves the title alone while the place is loading", () => {
    expect(wikidoPageTitle({ topicId: "animals", topic: null, scene: null })).toBeNull();
    expect(wikidoPageTitle({ topicId: "army", topic, scene: { id: "overview" } })).toBeNull();
  });
});
