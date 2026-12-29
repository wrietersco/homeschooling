// Auth store — Firebase Auth state + the user's family pointer (users/{uid}).
// Membership/role for access decisions is enforced server-side by Security
// Rules; this store just drives UI and routing.
import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import {
  onAuthStateChanged,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  getAdditionalUserInfo,
  updateProfile,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { clearSubscriptionCache } from "@/lib/subscriptionGate";
import { trackEvent } from "@/lib/analytics";
import { isDemo, DEMO_FAMILY_ID } from "@/lib/demo";

// What the screens see in the demo: nobody signed in, looking at the example
// family with a read-only role. Firebase Auth is never asked.
function demoAuth() {
  const no = async () => {};
  return {
    user: ref(null), profile: ref({ familyId: DEMO_FAMILY_ID, role: "viewer" }), claims: ref({}),
    initialized: ref(true), profileLoaded: ref(true),
    isSuperAdmin: computed(() => false), familyId: computed(() => DEMO_FAMILY_ID),
    role: computed(() => "viewer"), hasFamily: computed(() => true),
    ready: no, register: no, login: no, loginWithGoogle: no, logout: no, refreshClaims: no,
  };
}

export const useAuthStore = defineStore("auth", () => {
  if (isDemo) return demoAuth();
  const user = ref(null);
  const profile = ref(null); // users/{uid} doc: { familyId, role, ... }
  const claims = ref({});
  const initialized = ref(false);
  // True once the family-pointer snapshot for the CURRENT user has arrived at
  // least once (doc present or not). Reset on each auth change so post-sign-in
  // navigation can wait for an accurate hasFamily, not just a logged-in user.
  const profileLoaded = ref(false);

  let resolveReady;
  const readyPromise = new Promise((resolve) => {
    resolveReady = resolve;
  });
  let stopProfile = null;

  onAuthStateChanged(auth, async (fbUser) => {
    if (user.value?.uid !== fbUser?.uid) clearSubscriptionCache();
    user.value = fbUser;
    claims.value = fbUser ? (await fbUser.getIdTokenResult()).claims : {};

    if (stopProfile) {
      stopProfile();
      stopProfile = null;
    }

    if (!fbUser) {
      profile.value = null;
      profileLoaded.value = true; // nothing to load when signed out
      finishInit();
      return;
    }

    // A new user is in: the pointer is not yet known for them.
    profileLoaded.value = false;

    // Live-subscribe to the user's pointer doc so onboarding (which creates it
    // server-side) flips hasFamily reactively without a manual refetch.
    let first = true;
    stopProfile = onSnapshot(
      doc(db, "users", fbUser.uid),
      (snap) => {
        profile.value = snap.exists() ? snap.data() : null;
        if (profile.value?.disabled || (profile.value?.sessionValidAfterSeconds && Number(claims.value.auth_time || 0) < profile.value.sessionValidAfterSeconds)) {
          signOut(auth).catch(() => {});
        }
        profileLoaded.value = true;
        if (first) {
          first = false;
          finishInit();
        }
      },
      () => {
        profile.value = null;
        profileLoaded.value = true;
        finishInit();
      }
    );
  });

  function finishInit() {
    if (!initialized.value) {
      initialized.value = true;
      resolveReady();
    }
  }

  function ready() {
    return readyPromise;
  }

  const isSuperAdmin = computed(() => claims.value.platformRole === "superadmin");
  const familyId = computed(() => profile.value?.familyId || null);
  const role = computed(() => profile.value?.role || null);
  const hasFamily = computed(() => !!familyId.value);

  async function register(email, password, displayName) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    trackEvent("sign_up", "password");
    if (displayName) await updateProfile(cred.user, { displayName });
    return cred.user;
  }
  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    trackEvent("login", "password");
    return cred.user;
  }
  async function loginWithGoogle() {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    let isNew = false;
    try { isNew = !!getAdditionalUserInfo(cred)?.isNewUser; } catch { /* count it as a sign-in */ }
    trackEvent(isNew ? "sign_up" : "login", "google");
    return cred.user;
  }
  // Resolves only once the store shows nobody signed in. Callers navigate
  // straight afterwards, and the route guard must not see the old user.
  async function logout() {
    await signOut(auth);
    if (!user.value) return;
    await new Promise((resolve) => {
      const stop = watch(user, (u) => {
        if (u) return;
        stop();
        resolve();
      });
    });
  }
  // Pull fresh custom claims after a server-side claim change (e.g. onboarding).
  async function refreshClaims() {
    if (!user.value) return;
    claims.value = (await user.value.getIdTokenResult(true)).claims;
  }

  return {
    user, profile, claims, initialized, profileLoaded,
    isSuperAdmin, familyId, role, hasFamily,
    ready, register, login, loginWithGoogle, logout, refreshClaims,
  };
});
