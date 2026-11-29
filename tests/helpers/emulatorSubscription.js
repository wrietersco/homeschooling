import { expect } from "@playwright/test";

// New families start with a "pending" subscription, which the router gates.
// Emulator only: the throwaway family is activated through the local REST API.
export async function activateEmulatorSubscriptions(request) {
  const docs = "http://127.0.0.1:8080/v1/projects/homeschooling-b3e57/databases/(default)/documents";
  const headers = { Authorization: "Bearer owner" };
  const found = await (await request.post(`${docs}:runQuery`, {
    headers,
    data: { structuredQuery: { from: [{ collectionId: "billing", allDescendants: true }] } },
  })).json();
  const names = found.map((r) => r.document?.name).filter(Boolean);
  expect(names.length, "a subscription doc to activate").toBeGreaterThan(0);
  for (const name of names) {
    const res = await request.patch(`http://127.0.0.1:8080/v1/${name}`, {
      headers,
      data: { fields: {
        planId: { stringValue: "trial" },
        status: { stringValue: "active" },
        startsAt: { timestampValue: new Date(Date.now() - 86_400_000).toISOString() },
        endsAt: { timestampValue: new Date(Date.now() + 86_400_000).toISOString() },
      } },
    });
    expect(res.ok()).toBe(true);
  }
}
