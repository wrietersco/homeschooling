import { expect } from "@playwright/test";

// The main nav groups some links behind disclosure buttons. These helpers open
// the right group, then click the link inside the header, like a parent would.
const GROUPS = {
  games: ["All games", "Explore", "Wikido", "Phonics", "Math Games", "Division Playland"],
  learning: ["Curriculum", "Syllabus", "Skills"],
  account: ["Children", "Guardians", "Family profile", "Learning package", "Platform"],
};

async function openGroup(page, group) {
  const toggle = page.locator(`header.nav .${group}-toggle`);
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

export async function clickNav(page, name) {
  const group = Object.keys(GROUPS).find((g) => GROUPS[g].includes(name));
  if (group) await openGroup(page, group);
  await page.locator("header.nav").getByRole("link", { name, exact: true }).click();
}

export async function signOut(page) {
  await openGroup(page, "account");
  await page.locator("header.nav").getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator("header.nav").getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
}
