# Sound Splash: what children hear and see for right and wrong spellings

Date: 2026-11-29. Scope: `/phonics`. Test and report only; no product code changed.

## Answer in brief

**No, the AI voice cannot currently be relied on for either correct or incorrect builds.**

- With the exact request the app sends, **only 12 of 81 live calls for real words produced the word alone**. 67 returned HTTP 400, 1 returned no audio and 1 read the style instruction aloud.
- For the persona respellings and vowel-less strings, **0 of 57 calls produced a usable reading**: 53 errors, 3 read the instruction aloud, 1 spelled letter names.
- Independently of the voice, the on-screen reward is wrong in both directions: **11 of 32 correct spellings got no celebration** and **6 of 34 wrong spellings were celebrated**.

## How this was tested

| Layer | What ran | Limits |
|---|---|---|
| Logic (66 attempts) | [phonicsPersonas.sim.test.js](../web/src/lib/phonicsPersonas.sim.test.js): letters → tile ids as the view does, then `unitsForIds` and `rowSpeech` | Left-to-right building only |
| Real UI (6 cases) | [phonics-ui.spec.js](../tests/sim/phonics-ui.spec.js): real drag and drop on a local dev server with emulators and installed Chrome. All 6 matched the logic layer | Voice call stubbed, so nothing was heard. Not run on the deployed site |
| Live audio (267 synthesis calls) | [phonics-tts-roundtrip.mjs](../tests/sim/phonics-tts-roundtrip.mjs): the repo's `synthesizePcm` + retry, `gemini-2.5-flash-preview-tts`, voice Leda, `vocab` tone cue; audio transcribed blind by `gemini-2.5-flash` | See below |

Limits of the live audio check:

- It called Gemini directly with the **local development key**, not the deployed `synthesizeSpeech` function. The deployed code version was not checked, and production may already hold good cached clips for some words.
- "Heard" is one AI transcriber's judgement, not a human ear. It may lean toward real words. Listen to a few WAVs before relying on a single row.
- It is a preview model measured on one day. With-cue and no-cue runs were sequential, not interleaved.
- The device-voice fallback was **not** tested: how it reads `kt` or `nyt` is unknown.

To rerun:

```powershell
cd web; npx vitest run src/lib/phonicsPersonas.sim.test.js
```

```powershell
node --env-file=functions/.secret.local tests/sim/phonics-tts-roundtrip.mjs tts-out 3
```

```powershell
$env:PW_CHANNEL="chrome"; npx firebase emulators:exec --only auth,firestore,functions "npx playwright test -c tests/sim/playwright.config.js"
```

## Live audio results

The app asks for Gemini with contentKind `vocab`, so the server sends `Speak clearly and simply, like introducing a new word to a young learner.` + blank line + the text.

| Input set | With the app's cue | Without the cue (diagnostic only) |
|---|---|---|
| Real words and one phrase (81 / 60 calls) | 12 word only, 67 HTTP 400, 1 no audio, 1 cue read aloud | 58 audio, 2 no audio |
| Respellings and vowel-less strings (57 / 68 calls) | 0 usable, 53 HTTP 400, 3 cue read aloud, 1 letter names | 44 audio (several wrong, below), 21 no audio, 3 HTTP 400 |

The 400 message is `Model tried to generate text, but it should only be used for TTS`. `cat` succeeded 6 of 6 with the cue while `bed`, `said`, `friend` failed every time, so this depends on the input and is not a general outage. **The tone cue is the main cause**: removing it turns most failures into audio. Removing it is not a complete fix, because bare short strings are still misread.

What the app does with a failure (from the code, not observed live):

- `synthesizeSpeakable` retries only "no audio", not the 400 ([tts.js:302](../functions/agents/tts.js)).
- The child gets the device voice and the "AI voice unavailable" toast. Confetti still fires.
- Plan TTS allowance is consumed before synthesis ([tts.js:381](../functions/agents/tts.js)), with no refund in that function.
- A clip that "succeeds" but is wrong (instruction read aloud, `was` → "yes") is cached by content hash and replayed to every family.

### Per text

`E` = HTTP 400, `Ø` = no audio, `CUE` = instruction read aloud (9–12 s clip). Counts are per render.

| Text sent | With cue | Without cue: heard |
|---|---|---|
| `kt` | E×3 | "K T" letters; Ø |
| `dg` | E×3 | "duh guh"; "D G" letters |
| `frg` | E×3 | "eff ar jee" letters; Ø |
| `stp` | E×3 | **"stop"** ×2 |
| `jmp` | **CUE×3** | **"jump"**; "Jay Em Pee" letters |
| `hnd` | E×2; "H O N D" letters | "H N D" letters; Ø |
| `kskw` | E×3 | "kay ess double-you"; "sk" |
| `sed` | E×3 | "said" ×3 (once doubled) |
| `sayd` | E×3 | "said" /sɛd/ ×2; /seɪd/ ×1 |
| `wuz` | E×3 | Ø×3 |
| `bekoz` | E×3 | Ø×3 |
| `bekaoos` | E×3 | **"because"**; "B because"; Ø |
| `freend` | E×3 | **"friend"** /frɛnd/ ×3 |
| `fohn` | E×3 | "phone" ×3 |
| `phohn` | E×3 | "phone" ×2; Ø |
| `nyt` | E×3 | "N Y T" letters ×2; Ø |
| `kayk` | E×3 | E×3 |
| `lfet` | E×3 | letters ×3 ("L F E T", "F E T", "L A F E") |
| `kwooen` | E×3 | "Cronie"; Ø×2 |
| `skool` | not run | "school" ×3 |
| `sno` | not run | "snow" ×3 |
| `bik` | not run | **"dick"**; Ø×2 |
| `gril` | not run | "grill" ×2; Ø |
| `deb` | not run | "Deb"; "dead"; Ø |
| `frij` | not run | Ø×3 |
| `cat` | ok 6/6 | cat ×3 |
| `cat sat` | ok 2, E×1 | not run |
| `dog` | ok 1, E×2 | dog ×3 |
| `bad` | ok 1, E×5 | bad ×3 |
| `school` | ok 1, E×2 | school ×3 |
| `snow` | ok 1, E×2 | snow ×3 |
| `teacher` | CUE×1, E×2 | teacher ×3 |
| `bed` | E×6 | bed; **"Ed"**; Ø |
| `said`, `friend` | E×6 each | correct ×3 each |
| `was` | E×5, Ø×1 | was ×2; **"yes"** |
| `pin` | E×3 | **"pen"**; **"content"**; Ø |
| `pen` | E×3 | pen ×2; **"ten"** |
| `ship` | E×3 | ship ×2; **"chip"** |
| `cake` | E×3 | cake; **"take"** ×2 |
| `sum`, `ran`, `boat`, `queen`, `jump`, `night` | E×3 each | correct ×3 each |

## Per-persona results

"Spoken text" is what goes to the voice. 🎉 = confetti, banner and score. The tile clips play first and are not repeated here.

Verdicts: **OK** right text and reward · **A** wrong build may be voiced as the intended word · **B** text likely garbled (letters, silence, wrong sound) · **C** wrong word celebrated, no hint · **X** correct spelling not rewarded · **M** correct spelling sent to the voice misspelled · **–** faithful text, no feedback. **D** (voice errors with the app's cue) is in the table above and affects nearly every row.

### 1. Phonetic speller

| Target | Built | Spoken text | 🎉 | Verdict |
|---|---|---|---|---|
| said | sed | `sed` | no | A: homophone, heard "said" |
| said | said | `sayd` | no | X, M |
| was | wuz | `wuz` | no | B: silent |
| was | was | `was` | no | X |
| friend | frend | `frend` | no | – (a faithful reading sounds like "friend") |
| friend | friend | `freend` | no | X, M (voice then autocorrects to "friend") |
| some | sum | `sum` | **yes** | **C**: homophone rewarded |
| some | some | `som` | no | X, M |
| because | becoz | `bekoz` | no | B: silent |
| because | because | `bekaoos` | no | X, M, B |
| night | nite | `nyt` | no | B: letter names, although the tile clips say "night" |
| night | night | `night` | yes | OK |
| phone | fone | `fohn` | no | A: heard "phone" |
| phone | phone | `phohn` | no | X, M |

### 2. Vowel confuser

| Target | Built | Spoken text | 🎉 | Verdict |
|---|---|---|---|---|
| bed | bad | `bad` | **yes** | **C** |
| bed | bed | `bed` | yes | OK |
| pin | pen | `pen` | **yes** | **C** |
| pin | pin | `pin` | yes | OK text; voice unreliable ("pen") |
| cup | cap | `cap` | **yes** | **C** |
| ship | shep | `shep` | no | – |
| ship | ship | `ship` | yes | OK |
| rain | ran | `ran` | **yes** | **C** |
| rain | rain | `rain` | yes | OK |
| boat | bot | `bot` | no | – |
| boat | boat | `boat` | yes | OK |
| feet | fet | `fet` | no | – |

### 3. Consonant skeleton

| Target | Built | Spoken text | 🎉 | Verdict |
|---|---|---|---|---|
| cat | ct | `kt` | no | B: letters or silent |
| cat | cat | `cat` | yes | OK |
| dog | dg | `dg` | no | B |
| dog | dog | `dog` | yes | OK |
| frog | frg | `frg` | no | B |
| frog | frog | `frog` | yes | OK |
| stop | stp | `stp` | no | **A**: heard "stop" |
| stop | stop | `stop` | yes | OK |
| jump | jmp | `jmp` | no | **A** ("jump") or B (letters; instruction read aloud) |
| jump | jump | `jump` | no | X |
| hand | hnd | `hnd` | no | B |
| milk | mlk | `mlk` | no | B (not sent live) |

### 4. Letter reversal and order

| Target | Built | Spoken text | 🎉 | Verdict |
|---|---|---|---|---|
| dog | bog | `bog` | no | – |
| bad | dab | `dab` | no | – |
| dad | bab | `bab` | no | – |
| bed | deb | `deb` | no | – (once heard "dead") |
| was | saw | `saw` | no | – |
| saw | saw | `saw` | no | X |
| on | no | `no` | no | – |
| no | no | `no` | no | X |
| left | lfet | `lfet` | no | B: letter names |
| left | left | `left` | no | X |
| girl | gril | `gril` | no | A/B: heard "grill" |
| girl | girl | `girl` | yes | OK |

### 5. Advanced / mostly correct

| Target | Built | Spoken text | 🎉 | Verdict |
|---|---|---|---|---|
| cake, bike, school, snow, city, happy, fridge, light, chair | same | the word | yes | OK (9 rows) |
| cake | kake | `kayk` | no | B: errors with and without cue |
| bike | bik | `bik` | no | B: heard "dick" once |
| school | skool | `skool` | no | A: heard "school" |
| snow | sno | `sno` | no | A: heard "snow" |
| queen | queen (tiles read **quueen**) | `kwooen` | no | **X, M, B** |
| queen | qeen (tiles read queen) | `queen` | **yes** | **C**: misspelled drag rewarded |
| teacher | teacher | `teacher` | yes | OK, but "tea" and "teach" were celebrated on the way |

## Top issues, ranked by harm to learning

1. **The AI voice usually fails on short text** (D). 12 of 81 real-word calls worked. The `vocab` tone cue is the main trigger, and the instruction itself is sometimes spoken to the child and would then be cached.
2. **Correct spellings are corrupted and refused** (X, M). `said` → "sayd", `friend` → "freend", `some` → "som", `because` → "bekaoos", `phone` → "phohn". The respelling rules run on any word missing from the 582-word list, as if it were nonsense. In an ad-hoc list of 280 common early-reader words, 185 are missing and 69 of those are sent to the voice altered (`the` → "thee", `you` → "yoo", `are` → "ar", `come` → "kom").
3. **Q is broken** (X, C). The Q block drops "qu", so adding U gives "quueen": `queen`, `quit`, `quiz`, `quick`, `quack` are not recognised when dragged as spelled. Dragging `qeen` or `qit` is celebrated.
4. **Wrong words are celebrated without any hint** (C): `bad` for bed, `pen` for pin, `cap` for cup, `ran` for rain, `sum` for some. The app has no idea of a target word.
5. **Vowel-less and scrambled builds give unusable audio** (B): `kt`, `dg`, `frg`, `hnd`, `lfet`, `nyt` produce errors, silence or letter names, which teaches letter names where the child needs sounds.
6. **The voice repairs mistakes** (A): `stp` → "stop", `jmp` → "jump", `sno` → "snow", `freend` → "friend", `bekaoos` → "because". A child can hear success for a wrong build. `sed`, `fone` and `skool` sound right because they are legitimate homophones; audio alone cannot signal those errors.
7. **Single words are sometimes mispronounced** even without the cue: `was` → "yes", `pin` → "pen", `cake` → "take", `ship` → "chip", `bed` → "Ed", and `bik` → "dick".
8. **Fragments are spoken and rewarded mid-build.** Every snap speaks the row so far. 43 of 582 listed words contain a listed shorter word at the start (`tea`, `teach` inside teacher; `kit` inside kite; `hop` inside hope; `not` inside note), so the score rises for unfinished words.

## Systemic versus incidental

Systemic (follows from the design):

- Short text plus a prepended tone cue to a preview TTS model, with no handling of the 400.
- One list decides both "is this celebrated?" and "is this safe to say as written?". Anything absent is respelled.
- Phonics rules applied to irregular words produce wrong respellings.
- No target word, so right/wrong cannot be judged and homophones cannot be caught.
- Free-form respellings sent to a model that guesses at words, so output is neither faithful nor repeatable.
- Reward on every snap.

Narrower defects: the Q block; missing common words (`said`, `was`, `jump`, `left`, `saw`, `no`).

## Notes for the "did you mean…?" design

- Do not infer correctness from the audio or from `realWords`.
- For nonsense builds the recorded tile clips are more dependable than the TTS respelling. They follow the same phonics rules, so they are still wrong for irregular words (`said` plays an "ai" sound).
- Verify synthesized audio, or pre-generate it for a fixed word set, before it enters the shared cache.

## Found in passing (not fixed)

`tests/e2e/phonics.spec.js` was not run. Its onboarding helper does not fill "Your name" or activate a subscription, and the new spot check needed both to reach `/phonics`, so it is probably stale.

## After phase 1: honest playback and heart words (2026-11-29)

Everything above describes the app **before** this change.

What changed: a non-word plays only the recorded sounds (slow, then a trimmed blended pass); real words use a verified clip, else live TTS with no tone cue, else the device voice; about 160 heart words are spoken whole and marked with a heart; the q block drops a plain "q"; celebration waits 1.8 s for the row to settle (or the row's speaker).

### Same 66 attempts, before and after

| Measure | Before | After |
|---|---|---|
| Correct spellings with no celebration (of 32) | 11 | **0** |
| Correct spellings sent to the voice misspelled | 6 | **0** |
| Finished builds sending text outside the word list to the voice (of 66) | 39 | **0** |
| Distinct such strings sent, mid-build snaps included | 120 | **0** |
| Non-words celebrated | 1 (`qeen`) | **0** |
| Wrong builds celebrated (of 34) | 6 | **7** |
| Builds whose tiles differ from what was dragged | 2 | **0** |
| Words rewarded on the way to `teacher` (about 1 s between blocks) | `tea`, `teach` | **none** |

**"Wrong builds celebrated" did not fall.** All 7 are real words that are not the persona's target: `bad`, `pen`, `cap`, `ran`, `sum`, and now also `saw` (for was) and `no` (for on), because those two were added to the word list as this phase asked. `qeen` is no longer among them. Free play has no target word and does not guess intent, so telling these apart waits for the lesson or voice-buddy phases.

A child who stops for longer than 1.8 s on `tea` or `teach` is still celebrated for it.

"Before" was computed by running the previous `phonicsData.js` and `phonicsRules.js` over the same list; "after" is [phonicsPersonas.sim.test.js](../web/src/lib/phonicsPersonas.sim.test.js).

### Word audio: sample run

[generate-phonics-word-audio.mjs](../functions/scripts/generate-phonics-word-audio.mjs) ran twice on 20 words with the local key (voice Leda, up to 3 renders per word, checked blind by `gemini-2.5-flash`). Each run passed 19 of 20.

| Run | Failed all 3 renders | Passed only after a rejected render |
|---|---|---|
| 1 | `ship` (heard "chip", then no audio twice) | `friend` ("fond"), `cake` ("take" twice) |
| 2 | `pin` ("pen", "tin", "pen") | `the` and `saw` (no audio), `are` (letter name R), `people`, `bed` ("dead" twice), `cake` ("Kate", "take") |

So **live TTS without a cue still mispronounces some short words**. A word is only dependable once it has a verified clip; until clips are published, every word takes the live path. The server's length check catches an instruction read aloud, not a wrong word.

Nothing was uploaded to production. To publish (needs Google Cloud default credentials):

```powershell
cd functions; node --env-file=.secret.local scripts/generate-phonics-word-audio.mjs ../phonics-words --upload
```

### Not verified

- No human has listened to any clip, or to how the trimmed blended pass sounds.
- The new server code is covered by unit tests and one local emulator call. The 400 retry and the allowance refund were not triggered against the live service.
- Bucket CORS for the manifest was checked on the local emulator only (`cors.json` lists the production origins; whether it is applied was not checked).
- The device voice was not heard.
- On the local emulator, `synthesizeSpeech` returns a production Storage URL, so live words fall back to the device voice there (behaviour that predates this change).
- Some letter recordings end in up to 2 s of silence, which still slows the slow pass.
