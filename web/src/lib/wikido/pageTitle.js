// The browser-tab title while reading Wikido. It matches the titles the build
// puts on the prerendered /wikido/... pages (scripts/seo/build.mjs).
export const APP_TITLE = "Dar-al-Hikmah OS";
export const SHELF_TITLE = "Wikido: Interactive Picture Encyclopedia for Children";

// null = the place is still loading: leave the title as the page arrived with it
export function wikidoPageTitle({ topicId, topic, scene } = {}) {
  if (!topicId) return SHELF_TITLE;
  if (!topic || !scene || topic.id !== topicId) return null;
  const name = scene.id === topic.rootSceneId ? topic.title : scene.title;
  return name ? `${name} – interactive picture | Wikido` : null;
}
