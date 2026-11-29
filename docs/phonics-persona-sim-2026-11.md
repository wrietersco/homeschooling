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

## Phase 2: lesson mode and step-by-step help (2026-11-29)

"Spell a word" gives a target as a picture and a spoken word. The "?" on a row climbs one rung per tap: 1 replay and "does it sound like …?", 2 sound boxes, 3 contrast the slip, 5 ghost tiles. In a lesson the first rung also offers itself once per word, after about 3.6 s without a change. Free play never judges a real word: the "?" shows only on builds that are not words, replays first, then offers up to three pictures (rung 4), and carries on 2 → 3 → 5 for the picture picked. Hints are fixed templates; no AI rewording was added.

### What rungs 1–3 say for each persona's wrong builds

Generated by [phonicsPersonasHelp.sim.test.js](../web/src/lib/phonicsPersonasHelp.sim.test.js). In the table, `▶` is playback, `/x/` is a recorded sound, `[x]` is a filled sound box and `▢` an empty one. The target word is never written before rung 5. "Free-play pictures" is what rung 4 would offer without a target.

#### phonetic

| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |
|---|---|---|---|---|---|
| said ← `sed` | sound-alike | "Great sounding out! This word has a tricky part." ▶ target word ▶ their build | [s][e][d] "This word has 3 sounds. You found 3!" | Look at the tricky letters. We learn them by heart. (s♥**ai**d) → "You wrote that sound this way." /e/ "This word writes it with its tricky letters. We learn it by heart." /e/ ▶ target word | said, seed, sad |
| was ← `wuz` | sound-alike | "Great sounding out! This word has a tricky part." ▶ target word ▶ their build | [w][u][z] "This word has 3 sounds. You found 3!" | Look at the tricky letters. We learn them by heart. (w♥**as**) → "You wrote that sound this way." /u/ "This word writes it with its tricky letters. We learn it by heart." /u/ ▶ target word | was |
| friend ← `frend` | sound-alike | "Great sounding out! This word has a tricky part." ▶ target word ▶ their build | [f][r][e][n][d] "This word has 5 sounds. You found 5!" | Look at the tricky letters. We learn them by heart. (fr♥**ie**nd) → "You wrote that sound this way." /e/ "This word writes it with its tricky letters. We learn it by heart." /e/ ▶ target word | friend |
| some ← `sum` | sound-alike | "Great sounding out! This word has a tricky part." ▶ target word ▶ their build | [s][u][m] "This word has 3 sounds. You found 3!" | Look at the tricky letters. We learn them by heart. (s♥**o**me) → "You wrote that sound this way." /u/ "This word writes it with its tricky letters. We learn it by heart." /u/ ▶ target word | no help (real word) |
| because ← `becoz` | sound-alike | "Great sounding out! This word has a tricky part." ▶ target word ▶ their build | [b][e][c][o][z] "This word has 5 sounds. You found 5!" | Look at the tricky letters. We learn them by heart. (bec♥**au**se) → "You wrote that sound this way." /o/ "This word writes it with its tricky letters. We learn it by heart." /u/ ▶ target word | because |
| night ← `nite` | sound-alike | "Great sounding out!" ▶ their build "Does it sound like" ▶ target word | [n][i][te] "This word has 3 sounds. You found 3!" | Great sounding out! Look how the word writes that sound. (n**igh**t) → "You wrote that sound this way." /igh/ "This word writes it a special way." /igh/ ▶ target word | night, net, nut |
| phone ← `fone` | sound-alike | "Great sounding out!" ▶ their build "Does it sound like" ▶ target word | [f][o][ne] "This word has 3 sounds. You found 3!" | Great sounding out! Look how the word writes that sound. (**ph**one) → "You wrote that sound this way." /f/ "This word writes it a special way." /f/ ▶ target word | phone, fan, fin |

#### vowelConfuser

| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |
|---|---|---|---|---|---|
| bed ← `bad` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [b]▢[d] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /a/ "But the word needs this sound." /e/ | no help (real word) |
| pin ← `pen` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [p]▢[n] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /e/ "But the word needs this sound." /i/ | no help (real word) |
| cup ← `cap` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [c]▢[p] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /a/ "But the word needs this sound." /u/ | no help (real word) |
| ship ← `shep` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [sh]▢[p] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /e/ "But the word needs this sound." /i/ | sheep, ship, shop |
| rain ← `ran` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [r]▢[n] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /a/ "But the word needs this sound." /ai/ | no help (real word) |
| boat ← `bot` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [b]▢[t] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /o/ "But the word needs this sound." /oa/ | dot, boat, boot |
| feet ← `fet` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [f]▢[t] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. → "You used" /e/ "But the word needs this sound." /ee/ | feet, fat, fit |

#### consonantSkeleton

| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |
|---|---|---|---|---|---|
| cat ← `ct` | missing-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [c]▢[t] "This word has 3 sounds. You found 2!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /a/ | cat, cot, cut |
| dog ← `dg` | missing-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [d]▢[g] "This word has 3 sounds. You found 2!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /o/ | dig, dog, dug |
| frog ← `frg` | missing-vowel | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [f][r]▢[g] "This word has 4 sounds. You found 3!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /o/ | frog |
| stop ← `stp` | missing-vowel | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [s][t]▢[p] "This word has 4 sounds. You found 3!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /o/ | step, stop |
| jump ← `jmp` | missing-vowel | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [j]▢[m][p] "This word has 4 sounds. You found 3!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /u/ | jump |
| hand ← `hnd` | missing-vowel | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [h]▢[n][d] "This word has 4 sounds. You found 3!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /a/ | hand |
| milk ← `mlk` | missing-vowel | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [m]▢[l][k] "This word has 4 sounds. You found 3!" | Every word needs a vowel friend! → "Every word needs a vowel friend!" /i/ | milk |

#### reversal

| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |
|---|---|---|---|---|---|
| dog ← `bog` | b-d | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | ▢[o][g] "This word has 3 sounds. You found 2!" | b and d love to swap. Your left hand makes b, and your right hand makes d. → "b and d love to swap. Your left hand makes b, and your right hand makes d." | dog, bag, bug |
| bad ← `dab` | b-d | "You got 1 sound!" ▶ their build "Does it sound like" ▶ target word | ▢[a]▢ "This word has 3 sounds. You found 1!" | b and d love to swap. Your left hand makes b, and your right hand makes d. → "b and d love to swap. Your left hand makes b, and your right hand makes d." | dad, bad |
| dad ← `bab` | b-d | "You got 1 sound!" ▶ their build "Does it sound like" ▶ target word | ▢[a]▢ "This word has 3 sounds. You found 1!" | b and d love to swap. Your left hand makes b, and your right hand makes d. → "b and d love to swap. Your left hand makes b, and your right hand makes d." | dad, bad, bib |
| bed ← `deb` | b-d | "You got 1 sound!" ▶ their build "Does it sound like" ▶ target word | ▢[e]▢ "This word has 3 sounds. You found 1!" | b and d love to swap. Your left hand makes b, and your right hand makes d. → "b and d love to swap. Your left hand makes b, and your right hand makes d." | bed |
| was ← `saw` | order | "You got 1 sound!" ▶ their build "Does it sound like" ▶ target word | ▢▢[s] "This word has 3 sounds. You found 1!" | You have the right letters! Listen for which sound comes first. → "You have the right letters! Listen for which sound comes first." /w/ /u/ /z/ | no help (real word) |
| on ← `no` | order | "You got 1 sound!" ▶ their build "Does it sound like" ▶ target word | ▢[n] "This word has 2 sounds. You found 1!" | You have the right letters! Listen for which sound comes first. → "You have the right letters! Listen for which sound comes first." /o/ /n/ | no help (real word) |
| left ← `lfet` | order | "You got 3 sounds!" ▶ their build "Does it sound like" ▶ target word | [l]▢[f][t] "This word has 4 sounds. You found 3!" | You have the right letters! Listen for which sound comes first. → "You have the right letters! Listen for which sound comes first." /l/ /e/ /f/ /t/ | felt, left |
| girl ← `gril` | order | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [g]▢[l] "This word has 3 sounds. You found 2!" | You have the right letters! Listen for which sound comes first. → "You have the right letters! Listen for which sound comes first." /g/ /er/ /l/ | girl |

#### advanced

| Target ← built | Class | Rung 1 (heard) | Rung 2 | Rung 3 (shown → heard) | Free-play pictures |
|---|---|---|---|---|---|
| cake ← `kake` | sound-alike | "Great sounding out!" ▶ their build "Does it sound like" ▶ target word | [k][a][ke] "This word has 3 sounds. You found 3!" | Great sounding out! Look how the word writes that sound. (**c**ake) → "You wrote that sound this way." /k/ "This word writes it a special way." /k/ ▶ target word | cake |
| bike ← `bik` | wrong-vowel | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | [b]▢[k] "This word has 3 sounds. You found 2!" | You used one vowel sound. The word needs another. A magic e at the end makes the vowel say its name. → "You used" /i/ "But the word needs this sound." /igh/ "A magic e at the end makes the vowel say its name." | bike, bake, book |
| school ← `skool` | sound-alike | "Great sounding out!" ▶ their build "Does it sound like" ▶ target word | [s][k][oo][l] "This word has 4 sounds. You found 4!" | Great sounding out! Look how the word writes that sound. (s**ch**ool) → "You wrote that sound this way." /k/ "This word writes it a special way." /k/ ▶ target word | school |
| snow ← `sno` | sound-alike | "Great sounding out!" ▶ their build "Does it sound like" ▶ target word | [s][n][o] "This word has 3 sounds. You found 3!" | Great sounding out! Look how the word writes that sound. (sn**ow**) → "You wrote that sound this way." /oa/ "This word writes it a special way." /oa/ ▶ target word | snow, son |
| queen ← `qeen` | missing-letter | "You got 2 sounds!" ▶ their build "Does it sound like" ▶ target word | ▢[ee][n] "This word has 3 sounds. You found 2!" | One more sound is hiding. Listen! → "One more sound is hiding. Listen!" /qu/ | queen |

### Reading the table

- A wrong build that is a real word (`bad`, `pen`, `sum`, `saw`, `no`) gets help only in a lesson. In free play it is celebrated and left alone.
- Rung 2 on a sound-alike (`sed`, `fone`, `kake`) fills every box with the child's letters: the sounds are right even though the spelling is not. Rung 3 then points at the special spelling.
- `bot` is classed as a wrong vowel, not a missing one: the `o` is heard as a different vowel from the `oa` the word needs.
- Candidate ranking uses word difficulty, whether the word has a picture, and recently met words. With no target it can miss the intended word (see rows whose pictures lack the target).

### Attempt log

One record per settled attempt in `families/{familyId}/phonicsAttempts`: `childId`, `target` (or null), `built`, `classification`, `rung`, `solved`, `at`. Free-play records without a target are classed `word` or `invented` with `solved: false`. Writes are batched (10 records or 20 s, and when the page is hidden or left). Nothing is logged when it is not known which child is playing (more than one child and none picked).

### Not verified

- No human has heard the hint sentences, and no child has tried the wording or the pictures. Emoji for words such as `said`, `was` and `some` carry little meaning; the spoken word does the work there.
- Hint sentences use live speech the first time each is heard (it counts against the read-aloud allowance, then is cached); offline they use the device voice.
- Sound splits for heart words are listed by hand for the common ones; the rest follow the phonics rules and may split oddly.
- The new Firestore rules were tested on the emulator only and need deploying with the app.

## Phase 3: speller profile, parent view and practice sets (2026-11-29)

On the Children page each child has a "Spelling" section for parents: a stage estimate, the top slips with the child's own examples, secure and shaky sounds, heart words, a four-week trend, and a suggested practice list that one tap turns into the child's lesson list. The child-facing game shows no stage or label.

How it reads the log ([phonicsProfile.js](../web/src/lib/phonicsProfile.js)):

- One "try" is one word in one sitting; the first full build counts, half-built rows are skipped, and free-play builds with no chosen word are ignored.
- No stage or pattern below 8 tries in four weeks. A pattern needs the same slip in 2 different words. A sound needs 3 sightings. The trend needs 5 tries in the last week and 5 before it.
- A heart word is "mastered" after its last two tries were right without help.
- The stage is a rough estimate from fixed thresholds on this app's attempts. It is not an assessment, and the thresholds have not been checked against real children.

Rung 3 changed with this phase: for a tricky or special spelling it now shows the child's build beside the word, with a heart over the tricky letters (or the special spelling highlighted), and plays both. That rung therefore shows the word.

### The profile each persona would get

Made from persona-shaped logs ([phonicsPersonaLogs.fixture.js](../web/src/lib/phonicsPersonaLogs.fixture.js)): each persona's misspellings twice over three weeks plus three correct words (the advanced speller: all their words). They are synthetic, so the right-first-time counts mean nothing about real children.

#### phonetic

- **Stage:** Phonetic (3 of 17 tries right first time)
- **Patterns:** Spells words the way they sound, 14× (`sed` for said, `wuz` for was)
- **Sounds:** secure: n. Shaky: none yet.
- **Heart words:** tricky: because, friend, said, some, was. Mastered: none.
- **Practice set:** said, was, friend, some, because, night, phone
- **Summary:** Over the last four weeks, 3 of 17 word tries were spelled right first time. The clearest pattern: spells words the way they sound, as in "sed" for "said" and "wuz" for "was". Next time, praise the sounds they got, then practise "said", "was" and "friend".

#### vowelConfuser

- **Stage:** Phonetic (3 of 17 tries right first time)
- **Patterns:** Writes one vowel where the word needs a vowel pair, 6× (`ran` for rain, `bot` for boat); short i written as e, 4× (`pen` for pin, `shep` for ship)
- **Sounds:** secure: p, b, n, t, d, sh. Shaky: short i, short e.
- **Heart words:** tricky: none. Mastered: none.
- **Practice set:** rain, ran, coat, cot, teen, ten, pin, pen, pig, peg
- **Summary:** Over the last four weeks, 3 of 17 word tries were spelled right first time. The clearest pattern: writes one vowel where the word needs a vowel pair, as in "ran" for "rain" and "bot" for "boat". Next time, praise the sounds they got, then practise "rain", "ran" and "coat".

#### consonantSkeleton

- **Stage:** Semi-phonetic (3 of 17 tries right first time)
- **Patterns:** Leaves vowels out, 14× (`ct` for cat, `dg` for dog)
- **Sounds:** secure: g, d, k, t, m, p, f, r. Shaky: short a, short o.
- **Heart words:** tricky: none. Mastered: none.
- **Practice set:** cat, dog, frog, stop, jump, hand, milk
- **Summary:** Over the last four weeks, 3 of 17 word tries were spelled right first time. The clearest pattern: leaves vowels out, as in "ct" for "cat" and "dg" for "dog". Next time, praise the sounds they got, then practise "cat", "dog" and "frog".

#### reversal

- **Stage:** Phonetic (3 of 19 tries right first time)
- **Patterns:** Puts letters in a different order, 8× (`saw` for was, `no` for on); Mixes up b and d, 8× (`bog` for dog, `dab` for bad)
- **Sounds:** secure: l, short a, g, f, t. Shaky: d, b, short o.
- **Heart words:** tricky: was. Mastered: none.
- **Practice set:** was, on, left, girl, stop, frog, dog, bad, dad, bed
- **Summary:** Over the last four weeks, 3 of 19 word tries were spelled right first time. The clearest pattern: puts letters in a different order, as in "saw" for "was" and "no" for "on". Next time, praise the sounds they got, then practise "was", "on" and "left".

#### advanced

- **Stage:** Transitional (11 of 18 tries right first time)
- **Patterns:** Spells words the way they sound, 4× (`kake` for cake, `skool` for school)
- **Sounds:** secure: k, long e, s, n, long a, b, l, t. Shaky: long i.
- **Heart words:** tricky: none. Mastered: none.
- **Practice set:** cake, school, snow, night, phone, light, bike
- **Summary:** Over the last four weeks, 11 of 18 word tries were spelled right first time. The clearest pattern: spells words the way they sound, as in "kake" for "cake" and "skool" for "school". Next time, praise the sounds they got, then practise "cake", "school" and "snow".

### Parent summary

The two or three sentences on the card are a fixed template. No AI call was added. `parentSummary()` in [phonicsSummary.js](../web/src/lib/phonicsSummary.js) is the hook: it hands a rewriter only the computed facts and accepts its text only if every number and every quoted word is in them. That check cannot catch an invented word written without quotes, so a real AI step also needs an instruction to quote every spelling word, and its output reviewed.

### Planner (not wired)

The one natural place is the child brief in `functions/platform/differentiate.js`, which infers each child's level from free-text strengths and weaknesses. A single line such as "Spelling: semi-phonetic; leaves vowels out" would feed it. It needs the profile saved server-side (for example on the child document, refreshed by a scheduled job), because the profile is computed in the browser today.

### Hint sentence clips

`generate-phonics-word-audio.mjs --set hints` pre-generates the fixed help sentences to `public/phonics-hints/` with their own manifest. On a 15-sentence sample with the local key, 15 have a passing clip after two fixes: "The word needs" was always heard as "needs" and was reworded, and the checker now allows letter names in sentences about letters. Nothing was uploaded to production:

```powershell
cd functions; node --env-file=.secret.local scripts/generate-phonics-word-audio.mjs ../phonics-hints --set hints --upload
```

### Not verified

- No real child's log has been through the profile; stage thresholds and practice choices need a teacher's eye.
- No one has listened to the hint clips.
- The new Firestore index and rules need deploying; the card's query was run on the emulator only, which does not require the index.

## Phase 4: the voice buddy asks what the child is making (2026-11-29)

The Explore live companion can now join Sound Splash. A parent switches it on per child (Children page → Spelling); it is off by default. It always uses a standard Live model, the child's Learning voice, language, pace and reply length, and at most 10 minutes per sit-down.

Its four tools are answered in the browser ([phonicsBuddyTools.js](../web/src/lib/phonicsBuddyTools.js)): `set_target_word` (listed words only; starts the same picture-and-voice lesson as "Spell a word"), `get_board` (built letters and how they are going, never the target's letters), `give_hint` (one ladder rung) and `celebrate` (only for a solved word).

Enforced in code, not only asked of the model:

- No second clue until the child speaks again (and at least 4 s later) or builds something new.
- No tool result carries the target or its letters before rung 5. The buddy still knows the word, because the child said it.
- If its transcript starts spelling the word letter by letter before rung 5, its audio is cut and it is reminded. Part of that audio can already have played, and it would not catch letter names written as words ("see, ay, tee") or "the middle letter is a".
- "What word are you making?" is offered at most once per new row, and never again after "just playing" or "nothing".
- The microphone is shut while the game itself is making sound.

With the buddy off, offline or out of live minutes the game works as before; a failed start shows one short line.

### Real Live session

[phonics-buddy-live.mjs](../web/scripts/phonics-buddy-live.mjs) ran `gemini-3.8-live` with the app's prompt, tools, coach and tool handlers. The child was a **synthetic voice** (Gemini TTS) and the blocks were set by the script, so no real child, microphone or room noise was involved. The app was also run once end to end in a browser with a fake microphone: the server's token connected, the buddy greeted the child ("Hello Zed, let's build some words with the blocks!") and the server refused a new session once the switch was off.

Faults seen in earlier runs and what changed:

| Seen | Change |
|---|---|
| Run 1: "I need more help please" got words only, no second clue | Prompt: every request for help must call `give_hint` |
| Run 1: asked "What word are you making?" after "just playing", then asked again | The app stops offering the question; prompt: once per note |
| Run 2: heard "said" correctly but set the target to "shed" | If the transcript names a different word, the app asks the child to say it again |
| Runs 1, 3, 4: "said" was heard as "sad", and the target became "sad" | **Not fixed.** The picture and voice show the wrong word; the child can say it again or press Stop |
| Run 3: heard "cat" as "that" | Pointing words are ignored when checking the transcript |

Final run (run 4). "said" was again heard as "sad":

#### "I'm making cat", builds ct, asks for help twice

- **buddy says:** “Hello Zed, let's build some fun words together today!”

**Child:** “I'm making cat.”
- child heard as: “I'm making cat.”
- tool call: `set_target_word({"word":"cat"})`
- game plays: "cat"
- **buddy says:** “Awesome, let's build the word cat with the blocks!”

**Blocks:** `ct`, then a pause
- note to buddy: (PAUSE: their blocks read "ct". Not finished yet: 2 of 3 sounds are right. Praise what they got, then you may offer a clue.)
- **buddy says:** “You've got the beginning and end sounds! Do you want a clue for the middle?”

**Child:** “Can you help me?”
- child heard as: “Can you help?”
- tool call: `give_hint({})`
- game plays: "You got 2 sounds!" (sounds) (sounds) "Does it sound like" "cat"
- **buddy says:** “Give it another try, you can do it!”

**Child:** “I need more help please.”
- child heard as: “I need more help, please.”
- tool call: `give_hint({})`
- game plays: "This word has 3 sounds." "You found 2!" "cat"
- **buddy says:** “Keep listening to the sounds, you are getting very close!”

#### "I'm making said", builds sed

- **buddy says:** “Welcome to Sound Splash, Zed! Let's build some words.”

**Child:** “I'm making said.”
- child heard as: “I'm making sad.”
- tool call: `set_target_word({"word":"sad"})`
- game plays: "sad"
- **buddy says:** “Awesome, let's build the word sad!”

**Blocks:** `sed`, then a pause
- note to buddy: (PAUSE: their blocks read "sed". Not finished yet: 2 of 3 sounds are right. Praise what they got, then you may offer a clue.)
- **buddy says:** “You got the first and last sounds right! Do you want a clue for the middle?”

**Child:** “Help me.”
- child heard as: “Help me.”
- tool call: `give_hint({})`
- game plays: "You got 2 sounds!" (sounds) (sounds) "Does it sound like" "sad"
- **buddy says:** “You are very close, Zed!”

#### "just playing", builds bad

- **buddy says:** “Hi Zed, let's build some words!”

**Child:** “I'm just playing.”
- child heard as: “I'm just playing.”
- **buddy says:** “Have fun!”

**Blocks:** `bad`, then a pause

**Child:** “Look what I made!”
- child heard as: “Look what I made.”
- tool call: `get_board({})`
- **buddy says:** “That's a great word, Zed!”

### Tested with the session stubbed

Unit tests cover each tool (validation, one rung per call, no answer in any result, cheer only when solved) and the button component; [phonics-buddy.spec.js](../tests/e2e/phonics-buddy.spec.js) runs the real page and SDK against a stubbed token call and Live socket.

### Not verified

- No real child or real speech. Heart words that sound like other words (`said`/`sad`) are likely to be misheard.
- Nobody listened to the buddy, or to it alongside the game's own sounds (echo, interruptions).
- The letter-by-letter cut-off never triggered in a real run.
- Phones and tablets: microphone permission and audio unlock were not tried.
- Model behaviour varies between runs; these are four runs on one day.
- Attempts set by voice are logged like typed lessons; there is no `source` field.

## Deploy checklist (nothing deployed)

Checked at `fe633f9`: local `main` and `origin/main` were both `45b2ecc`, already the base of this branch, so there was nothing to merge. Web 938, functions 535 and rules 28 tests pass; the phonics browser tests (15, buddy 3, spot check 1) pass in Chrome. A production build in a fresh worktree with `web/.env.production` copied in passed the Firebase key check, and the functions entry point loads.

In this order, because an old `startExploreSession` would treat a new page's buddy request as an ordinary Explore session:

1. **Firestore rules and indexes**: new `phonicsAttempts` rules and the `childId` + `at` index. Wait for the index to finish building.
2. **Functions** `synthesizeSpeech` and `startExploreSession`. Other functions import the changed files but behave the same.
3. **Hosting**, built with `web/.env.production` present.

```powershell
firebase deploy --only firestore:rules,firestore:indexes
```

```powershell
firebase deploy --only functions:synthesizeSpeech,functions:startExploreSession
```

```powershell
npm --prefix web run build; if ($?) { firebase deploy --only hosting }
```

Not changed: Storage rules, `cors.json`, `firebase.json`, secrets. The buddy is off for every child until a parent switches it on.

Separate from the deploy: word clips were uploaded from branch `claude/phonics-clip-upload-a2889e`, which is not on `main` and conflicts with this branch in `generate-phonics-word-audio.mjs`. After the two are merged, `tan` still needs a clip (`--words tan --upload`) and the hint sentences are not uploaded (`--set hints --upload`).

`tests/e2e/explore.spec.js` is out of date (sign-up form, subscription, menu, a hidden setting) and fails before and apart from this work. With the first three patched in a temporary copy, 4 of 6 passed; the other two failed on the first-load timeout and on the hidden setting.

## Before the deploy (2026-11-29): look-alike words, clip merge, checks

**Look-alike words.** When the buddy's word has a look-alike ([phonicsConfusables.js](../web/src/lib/phonicsConfusables.js): said/sad/shed, been/bin, cot/caught, cat/that, pin/pen, bed/bad, plus short words differing by one close vowel; 98 of 1,142 words), nothing is set. The pictures are shown and read aloud and the child taps one. A spoken correction counts only if the model and a new transcript agree on a word other than the first guess. Unlisted look-alikes (Ben) are never offered.

Real Live, synthetic child voice:

| Run | "I'm making said" heard as | Result |
|---|---|---|
| 5 | "sad" | Pictures sad / said / shed; after the tap the target was `said`, but the buddy then called it "sad" |
| 6 (after telling the buddy which picture was tapped) | "said" | Pictures said / sad / shed; tap set `said`; the buddy did not misname it |

Run 6 did not reproduce the mishearing, so the naming fix has not been seen against it. "I'm making cat" now also asks for a tap (cat / that).

**Clip branch** `claude/phonics-clip-upload-a2889e` is merged. Publishing now only adds or replaces manifest entries (checked on the Storage emulator: 1,065 stayed 1,065). After the merge: web 980, functions 535, rules 28 and 19 phonics browser tests pass; a clean-worktree production build passed the key check.

**Prepared, not uploaded:** `tan` passed; 49 of 59 hint sentences passed (10 returned no audio and fall back to live speech).

**Found by read-only checks on production**

- Four indexes exist that are not in `firestore.indexes.json` (`observations` ×2, `ledger`, `curriculumJobs`). Deploy without `--force` so they are not deleted. `ledger` and `curriculumJobs` appear nowhere in this repository's history, so something else may use this project: compare the live Firestore rules with `main` before overwriting them.
- Copy the untracked `functions/.npmrc` from the main checkout into the deploy worktree, as well as `web/.env.production`.
- Live manifests: 1,065 words (no `tan` yet), no hint manifest.

