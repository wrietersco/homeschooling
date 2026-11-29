// What the Sound Splash buddy really says: a REAL Gemini Live session with the
// app's own prompt, tools, coach and tool handlers. The child is played by TTS
// audio (so speech → tool call is exercised) and the blocks by the coach; no
// browser. Billed API calls. Not part of any test run.
//
//   cd web
//   node --env-file=../functions/.secret.local node_modules/vite-node/vite-node.mjs scripts/phonics-buddy-live.mjs [out.md]
import { writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";
import { synthesizePcm } from "../../functions/agents/tts.js";
import { phonicsLiveConfig } from "../../functions/agents/explore.js";
import { buildPhonicsPrompt, STANDARD_LIVE_MODEL } from "../../functions/agents/phonicsBuddy.js";
import { usePhonicsCoach } from "../src/composables/usePhonicsCoach";
import { HELLO_NOTE, createPhonicsBuddy } from "../src/lib/phonicsBuddyTools";
import { soundIdForLetter } from "../src/lib/phonicsData";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("GEMINI_API_KEY is not set — skipping would invent results.");
const model = process.env.LIVE_MODEL || STANDARD_LIVE_MODEL;

const SCENARIOS = [
  { name: "\"I'm making cat\", builds ct, asks for help twice", steps: [
    { say: "I'm making cat." }, { say: "Cat.", ifNoWord: true }, { tap: "cat" }, { build: "ct" }, { say: "Can you help me?" }, { say: "I need more help please." },
  ] },
  { name: "\"I'm making said\", builds sed", steps: [{ say: "I'm making said." }, { say: "Said.", ifNoWord: true }, { tap: "said" }, { build: "sed" }, { say: "Help me." }] },
  { name: "\"just playing\", builds bad", steps: [{ say: "I'm just playing." }, { build: "bad" }, { say: "Look what I made!" }] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The child's voice: TTS at 24 kHz, resampled to the 16 kHz Live expects.
const voiceCache = new Map();
async function childVoice(text) {
  if (!voiceCache.has(text)) {
    let out;
    for (let attempt = 1; !out; attempt++) {
      try {
        out = await synthesizePcm({ text, voiceName: "Leda", model: "gemini-2.5-flash-preview-tts", apiKey });
      } catch (e) {
        if (attempt >= 5) throw e;
        await sleep(attempt * 3000);
      }
    }
    const from = new Int16Array(out.pcm.buffer, out.pcm.byteOffset, out.pcm.length / 2);
    const ratio = out.sampleRate / 16000;
    const to = new Int16Array(Math.floor(from.length / ratio));
    for (let i = 0; i < to.length; i++) to[i] = from[Math.floor(i * ratio)];
    voiceCache.set(text, Buffer.from(to.buffer));
  }
  return voiceCache.get(text);
}

async function run(scenario) {
  const log = [];
  let said = "";
  let heard = "";
  let lastActivity = Date.now();
  let turnDone = false;
  let session = null;

  const coach = usePhonicsCoach({
    play: (steps) => {
      const words = steps.map((s) => (s.kind === "word" ? `"${s.text}"` : "(sounds)")).join(" ");
      log.push(`- game plays: ${words}`);
    },
    record: (r) => log.push(`- log: built \`${r.built}\` target ${r.target ?? "none"} → ${r.classification}, rung ${r.rung}`),
    getChildId: () => "kid",
  });
  const buddy = createPhonicsBuddy({ coach, childId: () => "kid", cheer: (w) => log.push(`- game cheers (${w})`) });

  const note = (text) => {
    log.push(`- note to buddy: ${text}`);
    turnDone = false;
    session.sendRealtimeInput({ text });
  };
  coach.listen((event) => {
    const text = buddy.noteFor(event);
    if (text) note(text);
  });

  const flush = () => {
    if (heard.trim()) log.push(`- child heard as: “${heard.trim()}”`);
    if (said.trim()) log.push(`- **buddy says:** “${said.trim()}”`);
    heard = "";
    said = "";
  };

  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });
  const systemInstruction = buildPhonicsPrompt({ childName: "Zed", age: 6 });
  session = await ai.live.connect({
    model,
    config: phonicsLiveConfig({ systemInstruction, voiceName: "Puck" }),
    callbacks: {
      onopen: () => {},
      onmessage: async (m) => {
        lastActivity = Date.now();
        const sc = m.serverContent;
        if (sc?.inputTranscription?.text) {
          heard += sc.inputTranscription.text;
          buddy.childSpoke(heard);
        }
        if (sc?.outputTranscription?.text) {
          said += sc.outputTranscription.text;
          if (buddy.shouldSilence(said)) {
            log.push("- ⚠ the app would cut the buddy off here (spelling the word)");
            note(buddy.silencedNote);
          }
        }
        if (m.toolCall?.functionCalls?.length) {
          flush();
          const functionResponses = [];
          for (const fc of m.toolCall.functionCalls) {
            log.push(`- tool call: \`${fc.name}(${JSON.stringify(fc.args || {})})\``);
            const result = await buddy.handle(fc.name, fc.args || {});
            log.push(`  - result: \`${JSON.stringify(result)}\``);
            functionResponses.push({ id: fc.id, name: fc.name, response: { result } });
          }
          session.sendToolResponse({ functionResponses });
          turnDone = false;
        }
        if (sc?.turnComplete) {
          flush();
          turnDone = true;
        }
      },
      onerror: (e) => log.push(`- live error: ${e?.message || e}`),
      onclose: (e) => e?.reason && log.push(`- closed: ${e.reason}`),
    },
  });

  // Wait until the buddy has finished and stayed quiet.
  const settle = async (minimum = 2500) => {
    const start = Date.now();
    await sleep(minimum);
    while (Date.now() - start < 30_000 && !(turnDone && Date.now() - lastActivity > 3000)) await sleep(300);
    flush();
  };

  note(HELLO_NOTE);
  await settle();
  let blocks = 0;
  for (const step of scenario.steps) {
    // Say it again only when no word was set and no pictures are up.
    if (step.ifNoWord && (coach.lesson.value || coach.choosing())) continue;
    if (step.tap) {
      if (!coach.choosing()) continue;
      const shown = coach.card.value.choices.map((c) => c.word);
      if (!shown.includes(step.tap)) {
        log.push(`
**Child** cannot tap “${step.tap}”: the pictures are ${shown.join(", ")}`);
        continue;
      }
      log.push(`
**Child taps** the picture for “${step.tap}” (shown: ${shown.join(", ")})`);
      turnDone = false;
      lastActivity = Date.now();
      coach.choose(step.tap);
      await settle(3000);
      continue;
    }
    if (step.say) {
      const pcm = await childVoice(step.say);
      log.push(`\n**Child:** “${step.say}”`);
      turnDone = false;
      lastActivity = Date.now();
      const silence = Buffer.alloc(16000 * 2 * 1.6);
      for (const buf of [pcm, silence]) {
        for (let at = 0; at < buf.length; at += 3200) {
          session.sendRealtimeInput({ audio: { data: buf.subarray(at, at + 3200).toString("base64"), mimeType: "audio/pcm;rate=16000" } });
          await sleep(100);
        }
      }
      await settle(3000);
    } else {
      log.push(`\n**Blocks:** \`${step.build}\`, then a pause`);
      coach.sync([{ key: ++blocks, ids: [...step.build].map(soundIdForLetter) }]);
      await settle(5500);
    }
  }
  try { session.close(); } catch { /* already closed */ }
  coach.dispose();
  return `#### ${scenario.name}\n\n${log.join("\n")}\n`;
}

const only = process.env.SCENARIO ? [SCENARIOS[Number(process.env.SCENARIO)]] : SCENARIOS;
const out = [];
for (const scenario of only) {
  const text = await run(scenario);
  console.log(text);
  out.push(text);
  if (process.argv[2]) writeFileSync(process.argv[2], out.join("\n"));
}
process.exit(0);
