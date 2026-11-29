// Firestore for Sound Splash (rules: firestore.rules):
//   families/{f}/children/{c}/phonics/spellList  the parent's words for a child
//   families/{f}/phonicsAttempts/{id}            the append-only attempt log
import {
  collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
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

export function writeAttempts(familyId, records) {
  const batch = writeBatch(db);
  const log = collection(db, "families", familyId, "phonicsAttempts");
  for (const record of records) batch.set(doc(log), record);
  return batch.commit();
}
