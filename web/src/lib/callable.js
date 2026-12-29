// The one way the app calls a Cloud Function. The demo may never call one (they
// cost money and belong to signed-in families), so the refusal lives here.
// lib/callable.test.js fails if any other file imports firebase/functions.
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { isDemo } from "@/lib/demo";

export class DemoCallableError extends Error {
  constructor(name) {
    super(`"${name}" is available when you start your own family.`);
    this.name = "DemoCallableError";
  }
}

export function callable(name, options) {
  return (data) => {
    if (isDemo) return Promise.reject(new DemoCallableError(name));
    const call = options ? httpsCallable(functions, name, options) : httpsCallable(functions, name);
    return call(data);
  };
}
