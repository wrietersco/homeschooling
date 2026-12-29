// Client wrapper for the createFamily callable.
import { callable } from "@/lib/callable";

export async function createFamily({ familyName, guidingLight, timezone, displayName }) {
  const call = callable("createFamily");
  const res = await call({ familyName, guidingLight, timezone, displayName });
  return res.data; // { familyId, role }
}
