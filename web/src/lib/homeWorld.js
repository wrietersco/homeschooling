// The painted home: where each landmark sits on the picture, the image files
// (hashed by Vite, so the year-long image cache is safe), and the character
// that stands for a child without a photo.
import { onBeforeUnmount, ref } from "vue";

import scene1280 from "@/assets/home/scene-1280.webp";
import scene1920 from "@/assets/home/scene-1920.webp";
import scene2752 from "@/assets/home/scene-2752.webp";
import hero780 from "@/assets/home/hero-780.webp";
import hero1170 from "@/assets/home/hero-1170.webp";
import tileObservatory from "@/assets/home/tile-observatory.webp";
import tileLibrary from "@/assets/home/tile-library.webp";
import tileTent from "@/assets/home/tile-tent.webp";
import tileGarden from "@/assets/home/tile-garden.webp";
import tileLighthouse from "@/assets/home/tile-lighthouse.webp";
import fox from "@/assets/home/fox.webp";
import cat from "@/assets/home/cat.webp";
import lion from "@/assets/home/lion.webp";
import bear from "@/assets/home/bear.webp";
import rabbit from "@/assets/home/rabbit.webp";

export const SCENE = { src: scene1920, srcset: `${scene1280} 1280w, ${scene1920} 1920w, ${scene2752} 2752w` };
export const HERO = { src: hero780, srcset: `${hero780} 780w, ${hero1170} 1170w` };

// box: the hit area in % of the scene picture (left, top, width, height).
export const PLACES = [
  { id: "observatory", box: [36.5, 22, 10, 20], tile: tileObservatory },
  { id: "library", box: [51, 26, 19, 35], tile: tileLibrary },
  { id: "tent", box: [71.5, 27, 16.5, 21], tile: tileTent },
  { id: "garden", box: [35.5, 61, 19.5, 22], tile: tileGarden },
  { id: "lighthouse", box: [86, 48, 7.5, 24], tile: tileLighthouse },
];

export const LEARNING_LINKS = [
  { label: "Curriculum", to: "/curriculum" },
  { label: "Syllabus", to: "/syllabus" },
  { label: "Skills", to: "/skills" },
];

const CHARACTERS = [
  { src: fox, tint: "#FFE3C7" },
  { src: cat, tint: "#DCE9FF" },
  { src: lion, tint: "#FFF0B8" },
  { src: bear, tint: "#FFD9D3" },
  { src: rabbit, tint: "#E6DCFF" },
];

// By the child's place in the family list; a sixth child starts over.
export const characterFor = (index) => CHARACTERS[((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length];

// Below this width the nav collapses and the home stacks (same breakpoint as AppNav).
export const PHONE_QUERY = "(max-width: 1023.98px)";

export function useMediaQuery(query) {
  const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query) : null;
  const matches = ref(Boolean(mq?.matches));
  const update = (e) => { matches.value = e.matches; };
  mq?.addEventListener?.("change", update);
  onBeforeUnmount(() => mq?.removeEventListener?.("change", update));
  return matches;
}
