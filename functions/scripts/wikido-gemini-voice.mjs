// The Gemini voice of the picture worlds: platform `tts` settings, the "story"
// tone, the shared capacity limit, cost logging and a 64k mono mp3. Used by
// generate-wikido-gemini-audio.mjs and make-wikido-branch-assets.mjs.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { TTS_PROVIDERS, resolveTtsSelection, ttsPayloadForKind, pcmToWav, synthesizeSpeakable } from "../agents/tts.js";
import { loadAgentConfig } from "../agents/agentConfig.js";
import { wikidoTtsEvent, recordWikidoCost } from "../agents/wikido.js";
import { enforcePaidTtsCapacity } from "../platform/quota.js";

export const geminiApiKey = () =>
  readFileSync(new URL("../.secret.local", import.meta.url), "utf8").match(/^GEMINI_API_KEY=(.+)$/m)[1].trim().replace(/^["']|["']$/g, "");

export function toMp3(out) {
  const ff = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-b:a", "64k", "-f", "mp3", "pipe:1"],
    { input: pcmToWav(out.pcm, { sampleRate: out.sampleRate }), maxBuffer: 64 * 1024 * 1024 });
  if (ff.status !== 0 || !ff.stdout.length) throw new Error("ffmpeg failed: " + ff.stderr);
  return ff.stdout;
}

// Too short for its words is a cut-off clip; far too long is rambling.
export function plausibleLength(seconds, text) {
  return seconds >= text.length / 26 && seconds <= text.length / 6 + 3;
}

export async function loadGeminiVoice(db, source) {
  const config = await loadAgentConfig(db, "tts");
  const { model, voiceName } = resolveTtsSelection({ config: { ...config, provider: "gemini" }, isAvailable: (p) => p === "gemini" });
  const apiKey = geminiApiKey();
  const synthParams = (text) => ({ ...ttsPayloadForKind(text, "story", "gemini", model), voiceName, model, apiKey });
  // No signed-in user here, so the cost lands on the "platform" family. Writes run
  // alongside the recording and are awaited once by flush().
  const costWrites = [];
  const spent = { input: 0, output: 0, seconds: 0, calls: 0 };
  const logCost = (out, extra = {}) => {
    const event = wikidoTtsEvent(out, { model, source, ...extra });
    spent.calls += 1;
    spent.seconds += event.usage.audioSeconds || 0;
    spent.input += Number(event.usage.inputTokens ?? event.usage.promptTokens) || 0;
    spent.output += Number(event.usage.outputTokens ?? event.usage.completionTokens) || 0;
    costWrites.push(recordWikidoCost(db, null, event));
  };
  return {
    model, voiceName, apiKey, synthParams, logCost, spent,
    async speak(text) {
      await enforcePaidTtsCapacity(db, model);
      const out = await synthesizeSpeakable(TTS_PROVIDERS.gemini.synth, synthParams(text));
      logCost(out);
      return out;
    },
    flush: () => Promise.all(costWrites),
  };
}

// `limit` jobs at a time, each tried up to five times. An error that waiting
// cannot fix (no money, no capacity left today) stops the whole run.
export async function runVoicePool(jobs, work, { limit = 4, onDone = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const queue = [...jobs];
  const failed = [];
  let stopped = "";
  let ok = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    for (let job; !stopped && (job = queue.shift()); ) {
      for (let attempt = 1; !stopped; attempt++) {
        try { await work(job); onDone(++ok); break; }
        catch (e) {
          const message = String(e?.message || e);
          if (/\b402\b|capacity reached|per ?day|daily/i.test(message)) stopped = message.slice(0, 300);
          else if (attempt < 5) await wait(attempt * 8000);
          else { failed.push({ job, message: message.slice(0, 200) }); break; }
        }
      }
    }
  }));
  return { ok, failed, stopped };
}
