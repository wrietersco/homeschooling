// Answers "may this family use the paid pages?" for the route guard without
// calling the cloud function on every click.
//
// Only a CONFIRMED active answer is remembered. It is trusted for a few minutes,
// and reused if a later refresh fails (a network blip must not send a paying
// family to the package page). Nothing is ever assumed active.
import { getMySubscription } from "@/services/admin";

export const ACTIVE_TTL_MS = 5 * 60 * 1000;

let confirmed = null; // { key, at }
let generation = 0; // bumped on clear, so an in-flight answer is not stored

export function clearSubscriptionCache() {
  confirmed = null;
  generation += 1;
}

export async function hasActiveSubscription(uid, familyId) {
  const key = `${uid}/${familyId}`;
  const known = confirmed?.key === key ? confirmed : null;
  if (known && Date.now() - known.at < ACTIVE_TTL_MS) return true;

  const started = generation;
  try {
    const result = await getMySubscription();
    const active = result.subscription.effectiveStatus === "active";
    if (started === generation) confirmed = active ? { key, at: Date.now() } : null;
    return active;
  } catch {
    return Boolean(known) && started === generation;
  }
}
