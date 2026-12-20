// Wikido background music — superadmin generates a world's own tracks with
// Google Lyria and removes them again. Tracks live in Storage under
// wikido/<topicId>/music/ and are listed in the topic doc's `music` array, which
// only these callables write (saveWikidoTopic never takes it from the Studio).
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { randomUUID } from "node:crypto";
import { requireSuperAdmin, recordWikidoCost } from "./wikido.js";
import { MODEL_CATALOG } from "./modelCatalog.js";
import { slugify } from "../lib/wikidoPack.js";

export const DEFAULT_MUSIC_MODEL = "lyria-4";
export const MAX_WORLD_TRACKS = 8;

export function buildMusicPrompt(pack) {
  const about = [pack?.title, pack?.tagline].filter(Boolean).join(" — ").slice(0, 200);
  return (
    "Instrumental only, no vocals: no singing, humming, choir or spoken words. " +
    `Calm, gentle, child-friendly background music for a children's picture encyclopedia world about ${about}. ` +
    "Soft instruments, warm and curious, slow tempo, even volume with no sudden loud moments. About 2 minutes long."
  );
}

// One Lyria generateContent call → { audio, mime, title }.
export async function generateLyria({ model, prompt, apiKey, fetchImpl = globalThis.fetch }) {
  const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!res.ok) throw new Error(`Music model HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const part = parts.find((p) => p.inlineData);
  if (!part) throw new Error("The music model returned no audio (the prompt may have been blocked).");
  const audio = Buffer.from(part.inlineData.data, "base64");
  if (!audio.length) throw new Error("The music model returned empty audio.");
  // Lyria 4 names the piece in a markdown heading beside the audio; others don't
  const heading = /^#\s+(.+)$/m.exec(parts.find((p) => typeof p.text === "string")?.text || "");
  return { audio, mime: part.inlineData.mimeType || "audio/mpeg", title: heading ? heading[1].trim().slice(0, 80) : "" };
}

async function loadTopic(db, topicId) {
  const ref = db.collection("wikidoTopics").doc(topicId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Save this world in the Studio first — it has no saved copy yet.");
  return { ref, pack: snap.data() };
}

export const generateWikidoMusic = onCall(
  { secrets: ["GEMINI_API_KEY"], timeoutSeconds: 300 },
  async (request) => {
    const uid = requireSuperAdmin(request);
    const topicId = slugify(String(request.data?.topicId || ""));
    if (!topicId) throw new HttpsError("invalid-argument", "Missing topic.");
    const model = String(request.data?.model || DEFAULT_MUSIC_MODEL);
    if (!MODEL_CATALOG.music.some((m) => m.id === model)) throw new HttpsError("invalid-argument", "Unknown music model.");
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new HttpsError("failed-precondition", "Set the GEMINI_API_KEY secret.");

    const db = getFirestore();
    const { ref, pack } = await loadTopic(db, topicId);
    if ((pack.music || []).length >= MAX_WORLD_TRACKS) {
      throw new HttpsError("failed-precondition", `This world already has ${MAX_WORLD_TRACKS} tracks — remove one first.`);
    }

    let out;
    try {
      out = await generateLyria({ model, prompt: buildMusicPrompt(pack), apiKey });
    } catch (e) {
      console.error(`[generateWikidoMusic] ${topicId}:`, e);
      throw new HttpsError("internal", e?.message || "Music generation failed.");
    }
    // billed per song as soon as it came back — meter it before storage
    await recordWikidoCost(db, uid, { kind: "music", agentKey: "music", model, source: "generateWikidoMusic", usage: { songs: 1 } });

    const id = `music-${randomUUID().slice(0, 8)}`;
    const ext = out.mime.includes("wav") ? "wav" : "mp3";
    const filePath = `wikido/${topicId}/music/${id}.${ext}`;
    const token = randomUUID();
    const bucket = getStorage().bucket();
    await bucket.file(filePath).save(out.audio, {
      resumable: false,
      contentType: out.mime,
      metadata: { cacheControl: "public, max-age=86400", metadata: { firebaseStorageDownloadTokens: token } },
    });
    const track = {
      id,
      title: out.title || `${pack.title} theme`,
      src: `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(filePath)}?alt=media&token=${token}`,
      path: filePath,
      model,
      createdAt: Date.now(),
    };
    const music = await db.runTransaction(async (tx) => {
      const next = [...((await tx.get(ref)).data()?.music || []), track];
      tx.update(ref, { music: next, updatedAt: Date.now() });
      return next;
    });
    return { track, music };
  }
);

export const removeWikidoMusic = onCall(async (request) => {
  requireSuperAdmin(request);
  const topicId = slugify(String(request.data?.topicId || ""));
  const trackId = String(request.data?.trackId || "");
  if (!topicId || !trackId) throw new HttpsError("invalid-argument", "Missing topic or track.");
  const db = getFirestore();
  const { ref } = await loadTopic(db, topicId);
  let removed = null;
  const music = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data()?.music || [];
    removed = current.find((t) => t.id === trackId) || null;
    const next = current.filter((t) => t.id !== trackId);
    tx.update(ref, { music: next, updatedAt: Date.now() });
    return next;
  });
  // the world no longer lists it either way; a leftover file is only reported
  let fileFailed = false;
  if (removed?.path?.startsWith(`wikido/${topicId}/music/`)) {
    try { await getStorage().bucket().file(removed.path).delete(); }
    catch (e) { console.warn(`[removeWikidoMusic] ${removed.path}:`, e?.message || e); fileFailed = true; }
  }
  return { music, fileFailed };
});
