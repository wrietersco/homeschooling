import { describe, it, expect, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";

// Firebase may tell its listeners about a sign-out after signOut() resolves.
const fb = vi.hoisted(() => ({ listener: null }));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, fn) => { fb.listener = fn; },
  signOut: vi.fn(async () => {}),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  signInWithPopup: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock("firebase/firestore", () => ({ doc: vi.fn(), onSnapshot: vi.fn(() => () => {}) }));
vi.mock("@/lib/firebase", () => ({ auth: {}, db: {} }));
vi.mock("@/services/admin", () => ({ getMySubscription: vi.fn() }));

import { useAuthStore } from "./auth";

describe("auth store logout", () => {
  it("resolves only once the user is gone, even if Firebase reports it late", async () => {
    setActivePinia(createPinia());
    const store = useAuthStore();
    await fb.listener({ uid: "u1", getIdTokenResult: async () => ({ claims: {} }) });

    let done = false;
    const leaving = store.logout().then(() => { done = true; });
    await new Promise((r) => setTimeout(r, 10));
    expect(done).toBe(false);

    await fb.listener(null);
    await leaving;
    expect(store.user).toBeNull();
  });
});
