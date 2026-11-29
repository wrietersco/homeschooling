// Phase 2 of the persona simulation: what the help ladder tells each persona's
// wrong builds in a lesson, rungs 1–3.
//
//   npx vitest run src/lib/phonicsPersonasHelp.sim.test.js
//   PHONICS_HELP_OUT=help.md npx vitest run …   → also writes the report tables
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessAttempt, suggestWords } from "./phonicsAttempt";
import { hintFor } from "./phonicsHelp";
import { PERSONAS } from "./phonicsPersonas.fixture";
import { pictureFor } from "./phonicsTargets";
import { HEART_WORDS, WORDS } from "./phonicsData";

const isRealWordSpelling = (w) => WORDS.has(w) || HEART_WORDS.has(w);

const rows = Object.entries(PERSONAS).flatMap(([persona, list]) =>
  list.filter(([target, built]) => target !== built).map(([target, built]) => {
    const assessment = assessAttempt(built, target);
    return {
      persona,
      target,
      built,
      assessment,
      hints: [1, 2, 3].map((rung) => hintFor(rung, assessment)),
      choices: suggestWords(built, { prefer: (w) => Boolean(pictureFor(w)) }).map((c) => c.word),
    };
  }),
);

const heard = (hint) => hint.play.map((p) =>
  p.kind === "say" ? `"${p.text}"` : p.kind === "built" ? "▶ their build" : p.kind === "target" ? "▶ target word" : `/${p.clip}/`).join(" ");
const shown = (hint) => (hint.compare
  ? `${hint.text} (${hint.compare.word.map((p) => (p.mark ? `${hint.compare.heart ? "♥" : ""}**${p.text}**` : p.text)).join("")})`
  : hint.text);
const boxes = (a) => a.boxes.map((b) => (b.status === "right" ? `[${b.got}]` : "▢")).join("");

function report() {
  const out = [];
  for (const persona of Object.keys(PERSONAS)) {
    out.push(`#### ${persona}`, "",
      "| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |",
      "|---|---|---|---|---|---|");
    for (const r of rows.filter((x) => x.persona === persona)) {
      const [one, two, three] = r.hints;
      const choices = isRealWordSpelling(r.built) ? "no help (real word)" : r.choices.join(", ") || "none";
      out.push(`| ${r.target} ← \`${r.built}\` | ${r.assessment.kind} | ${heard(one)} | ${boxes(r.assessment)} "${two.text}" | ${shown(three)} → ${heard(three)} | ${choices} |`);
    }
    out.push("");
  }
  return out.join("\n");
}

if (process.env.PHONICS_HELP_OUT) writeFileSync(process.env.PHONICS_HELP_OUT, report());

describe("persona simulation: the help ladder", () => {
  it("classifies every wrong build as something other than unrelated", () => {
    expect(rows.filter((r) => ["unrelated", "correct"].includes(r.assessment.kind))).toEqual([]);
  });

  it("praises at least one right sound in every build", () => {
    expect(rows.filter((r) => r.assessment.rightSounds === 0).map((r) => r.built)).toEqual([]);
  });

  it("gives free play the intended word among its pictures for most inventions", () => {
    const invented = rows.filter((r) => !isRealWordSpelling(r.built));
    const found = invented.filter((r) => r.choices.includes(r.target));
    expect(found.length / invented.length).toBeGreaterThanOrEqual(0.8);
  });

  it("offers no free-play pictures for a real word", () => {
    for (const r of rows.filter((x) => isRealWordSpelling(x.built))) expect(r.choices, r.built).toEqual([]);
  });
});
