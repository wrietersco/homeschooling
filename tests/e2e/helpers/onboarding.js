import { expect, test } from "@playwright/test";

// createFamily plus the route guard's subscription check can take ~20 s when the
// Functions emulator is cold.
export const COLD_START_MS = 60_000;

// Submit the filled-in onboarding form and return the new family's id. A new
// family has a pending package, so the app sends it to the package page.
export async function submitNewFamily(page) {
  test.setTimeout(test.info().timeout + COLD_START_MS);
  const created = page.waitForResponse(
    (r) => r.url().endsWith("/createFamily") && r.request().method() === "POST",
    { timeout: COLD_START_MS },
  );
  await page.getByRole("button", { name: "Create family" }).click();
  const { familyId } = (await (await created).json()).result;
  await expect(page).toHaveURL(/\/subscription$/, { timeout: COLD_START_MS });
  return familyId;
}

// Submit, activate this family's package (family pages need one) and continue to
// the dashboard. Only this family: activating every family would race the other
// tests that expect a new one. Emulator only, through its owner REST access.
export async function createActiveFamily(page) {
  const familyId = await submitNewFamily(page);
  const res = await page.request.patch(
    `http://127.0.0.1:8080/v1/projects/homeschooling-b3e57/databases/(default)/documents/families/${familyId}/billing/subscription`,
    {
      headers: { Authorization: "Bearer owner" },
      data: { fields: {
        planId: { stringValue: "basic" },
        status: { stringValue: "active" },
        startsAt: { timestampValue: new Date(Date.now() - 86_400_000).toISOString() },
        endsAt: { timestampValue: new Date(Date.now() + 30 * 86_400_000).toISOString() },
      } },
    },
  );
  expect(res.ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  return familyId;
}
