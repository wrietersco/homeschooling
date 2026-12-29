// Firestore for Sound Splash (rules: firestore.rules):
//   families/{f}/children/{c}/phonics/spellList  the parent's words for a child
//   families/{f}/phonicsAttempts/{id}            the append-only attempt log
import {
  collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { isDemo } from "@/lib/demo";
import { normalizeTargets } from "@/lib/phonicsTargets";

const spellListDoc = (familyId, childId) =>
  doc(db, "families", familyId, "children", childId, "phonics", "spellList");

// Live list for a child; returns the unsubscribe function.
export function watchSpellList(familyId, childId, onChange) {
  return onSnapshot(
    spellListDoc(familyId, childId),
    (snap) => onChange(normalizeTargets(snap.data()?.words)),
    () => onChange([]),
  );
}

export function saveSpellList(familyId, childId, words) {
  if (isDemo) return Promise.resolve();
  return setDoc(spellListDoc(familyId, childId), { words: normalizeTargets(words), updatedAt: serverTimestamp() });
}

// One child's attempts since `since`, newest first (firestore.indexes.json:
// childId + at). The cap is far above four weeks of play.
export const MAX_ATTEMPTS_READ = 1500;
export function watchAttempts(familyId, childId, since, onChange, onError = () => {}) {
  return onSnapshot(
    query(
      collection(db, "families", familyId, "phonicsAttempts"),
      where("childId", "==", childId),
      where("at", ">=", since),
      orderBy("at", "desc"),
      limit(MAX_ATTEMPTS_READ),
    ),
    (snap) => onChange(snap.docs.map((d) => d.data())),
    onError,
  );
}

// The parent's switch for the voice buddy in Sound Splash (read again by the
// server before it starts a session: functions/agents/phonicsBuddy.js).
const buddyDoc = (familyId, childId) => doc(db, "families", familyId, "meta", `phonicsBuddy_${childId}`);

export function watchBuddyEnabled(familyId, childId, onChange) {
  return onSnapshot(buddyDoc(familyId, childId), (snap) => onChange(snap.data()?.enabled === true), () => onChange(false));
}

export function setBuddyEnabled(familyId, childId, enabled) {
  if (isDemo) return Promise.resolve();
  return setDoc(buddyDoc(familyId, childId), { enabled: Boolean(enabled), childId, updatedAt: serverTimestamp() });
}

export function writeAttempts(familyId, records) {
  if (isDemo) return Promise.resolve();
  const batch = writeBatch(db);
  const log = collection(db, "families", familyId, "phonicsAttempts");
  for (const record of records) batch.set(doc(log), record);
  return batch.commit();
}
