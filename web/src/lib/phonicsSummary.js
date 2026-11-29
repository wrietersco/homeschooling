// The short plain-language note for the parent, and a tip for next time. A fixed
// template today. parentSummary() is the hook for an AI-written version: it is
// handed only these computed facts (never the log), and its text is used only if
// it stays within them. Pure, apart from the rewrite it is given.

const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const quoted = (words) => list(words.map((w) => `"${w}"`));

// Everything a summary may mention.
export function summaryFacts(profile, practice) {
  return {
    stage: profile.stage?.label ?? null,
    tries: profile.triesCount,
    correct: profile.correctCount,
    trend: profile.trend.direction,
    patterns: profile.patterns.slice(0, 2).map((p) => ({
      label: p.label,
      count: p.count,
      examples: p.examples.slice(0, 2),
    })),
    trickyHeartWords: profile.heart.tricky.slice(0, 5),
    practiceWords: practice.items.slice(0, 5).map((i) => i.word),
  };
}

export function templateSummary(facts) {
  const first = `Over the last four weeks, ${facts.correct} of ${facts.tries} word tries were spelled right first time.`;
  const [top] = facts.patterns;
  const second = top
    ? `The clearest pattern: ${top.label.charAt(0).toLowerCase()}${top.label.slice(1)}, as in ${list(top.examples.map((x) => `"${x.built}" for "${x.target}"`))}.`
    : "No single slip stands out yet.";
  const tip = facts.practiceWords.length
    ? `Next time, praise the sounds they got, then practise ${quoted(facts.practiceWords.slice(0, 3))}.`
    : "Next time, play a few more words together and praise the sounds they get.";
  return `${first} ${second} ${tip}`;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

// Does a rewritten summary stay within the facts? Every number it states and
// every word it quotes must come from them. (Rewriters are told to quote every
// spelling word.) "one" and "four weeks" are ordinary English here.
export function staysWithinFacts(text, facts) {
  const body = String(text || "").trim();
  if (!body || body.length > 500 || body.split(/[.!?]+(?:\s|$)/).filter(Boolean).length > 3) return false;
  const numbers = new Set([facts.tries, facts.correct, ...facts.patterns.map((p) => p.count), 1, 4]);
  const outsideQuotes = body.replace(/["“][^"”]*["”]/g, " ").toLowerCase();
  const stated = [
    ...(outsideQuotes.match(/\d+(?:\.\d+)?/g) ?? []).map(Number),
    ...outsideQuotes.split(/[^a-z]+/).map((w) => NUMBER_WORDS.indexOf(w)).filter((n) => n >= 0),
  ];
  if (/%|percent|half|twice|dozen/.test(outsideQuotes) || stated.some((n) => !numbers.has(n))) return false;
  const words = new Set([
    ...facts.patterns.flatMap((p) => p.examples.flatMap((x) => [x.built, x.target])),
    ...facts.trickyHeartWords,
    ...facts.practiceWords,
  ]);
  return [...body.matchAll(/["“]([^"”]*)["”]/g)].every(([, q]) => words.has(q.toLowerCase().replace(/[.,!?]$/, "")));
}

// rewrite(facts) → Promise<string>, optional. Any failure or stray fact falls
// back to the template.
export async function parentSummary(profile, practice, rewrite = null) {
  const facts = summaryFacts(profile, practice);
  if (rewrite) {
    try {
      const text = await rewrite(facts);
      if (staysWithinFacts(text, facts)) return { text: text.trim(), source: "ai" };
    } catch {
      /* the template will do */
    }
  }
  return { text: templateSummary(facts), source: "template" };
}
