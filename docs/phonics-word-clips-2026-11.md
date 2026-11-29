# Sound Splash word clips: production upload (2026-11-29)

Verified word clips are in production Storage, under `public/phonics-words/` in `homeschooling-b3e57.firebasestorage.app`. No deployed client reads the manifest yet; it takes effect when phase 1 ships.

Voice `Leda`, `gemini-2.5-flash-preview-tts`, bare word with no tone cue. Each clip was transcribed blind by `gemini-2.5-flash` and kept only if it heard that word (or a listed homophone), with no letter names, no extra speech and a plausible length and level.

## Totals

| | Words |
|---|---|
| Word list (981 in `WORDS`, 160 heart words) | 1,141 |
| Passed on the first render | 769 |
| Passed on the second or third render | 225 (174 + 51) |
| **Passed and uploaded** | **994** (87%) |
| Failed all 3 renders (14 of them heart words) | 147 |

1,711 renders were tried in total and 1,278 returned audio. A failed word has no manifest entry, so the app voices it with live TTS, then the device voice.

## Checks after upload

- The bucket holds 995 objects under `public/phonics-words/`: 994 clips and the manifest.
- The manifest, fetched anonymously through the client's `publicStorageUrl`, returns 200, `application/json`, `no-cache`, voice `Leda`, and the same 994 entries as the local copy.
- 5 random clips (`score`, `wink`, `rob`, `raft`, `school`) returned 200, `audio/wav`, `immutable`, a RIFF header, and content matching the hash in the file name.
- All 994 listed clips answered a ranged read.
- **CORS:** applied to the bucket and matching [cors.json](../cors.json) (`gcloud storage buckets describe … --format="json(cors_config)"`; `gsutil` does not start on this machine because it cannot find its Python). The three production origins were echoed in `Access-Control-Allow-Origin`; `https://example.com` got no such header. Bucket CORS was not changed.
- Storage path and manifest format match the client: both import `WORD_CLIP_ROOT` / `WORD_MANIFEST_PATH` from [phonicsWordAudio.js](../web/src/lib/phonicsWordAudio.js), the manifest is `{ voice, clips: { word: path } }`, and its voice equals `GEMINI_TEACHER_VOICE`.

## Not verified

- No human has listened to any clip. "Verified" means one AI transcriber agreed once.
- The homophone list includes pairs that differ in a US accent (`saw`/`sore`, `paw`/`pour`, `read`/`red`). The transcript of a passing render is not stored. A second transcription of the 10 uploaded words in such groups (`raw`, `paw`, `poor`, `saw`, `red`, `herd`, `deer`, `hole`, `or`, `mom`) gave the word or a true homophone each time.
- Playback was not tried in a browser on a production origin; only HTTP headers were checked.
- The cost below is an estimate, not a billing figure.

## Cost estimate

About **US$0.60 to $2**, at the rates in [costMeter.js](../functions/lib/costMeter.js):

- Speech: about 1,330 s of returned audio at 25 tokens/s and $10 per million is about $0.35.
- Checking: about 1,300 transcriptions at roughly $0.0002 each is about $0.25. The checker does not turn off the model's thinking, which could add up to about $1.

## Failed words

`*` marks a heart word. 76 words never produced audio, which looks like the model refusing very short input more than a wrong pronunciation; another run may well recover many. Some rejections are spelling-only and the audio is probably right (`cane` heard "Cain", `sight` "site", `mist` "missed", `nun` "none", `dam` "damn"): those pairs are not in the homophone list.

### No render produced audio (76 words)

Every try returned no audio or a 400, so nothing was heard.

all *, an, any *, ate, beep, bell, bib, bin, blew, block (400), bunny, by, call *, check (400), child * (400), chorus, claw, coach (400), cry, dawn, eye *, full *, got, growl, hear (400), her, hoe, hot, huff, hum (400), inch, kid, line, loud, mail, male (400), might, mum, pail, pit, pop, read, rock, rocky, rush, sage, see (400), shore (400), shy, sigh, silly, sing, slow, sob, soft, song, space, sparrow, spell (400), stomach, stop (400), story, sun, sung, tale, their *, this, thumb *, wait (400), what * (400), willow, wood, write *, yell, zip, zoo

### At least one render was heard and rejected (71 words)

| Word | Try 1 | Try 2 | Try 3 |
|---|---|---|---|
| ban | heard "Dan" | no audio | no audio |
| bang | heard "bank" | no audio | no audio |
| bark | no audio | no audio | heard "dark" |
| be | no audio | no audio | letter names, heard "B" |
| beach | heard "bitch" | heard "each" | heard "ditch" |
| been | no audio | heard "Ben" | heard "bin" |
| bet | heard "that" | no audio | no audio |
| bowl | heard "ball" | no audio | no audio |
| bud | heard "but" | heard "good" | heard "but" |
| cane | heard "Cain" | heard "Cain" | heard "Cain" |
| cod | heard "code" | heard "God" | heard "code" |
| comb * | heard "come" | no audio | heard "come" |
| cop | no audio | heard "cup" | no audio |
| cot | heard "caught" | no audio | no audio |
| dam | heard "Damn" | heard "Dan" | heard "damn" |
| die | letter names, heard "D" | letter names, heard "D" | letter names, heard "D" |
| do * | heard "Do you" | no audio | no audio |
| fed | no audio | no audio | heard "said" |
| feed | heard "seed" | no audio | heard "seed" |
| fig | heard "" | heard "sig" | heard "" |
| fill | no audio | no audio | heard "Phil" |
| fin | heard "send" | no audio | heard "thin" |
| free | heard "three" | heard "three" | heard "three" |
| gong | heard "gone" | heard "gone" | heard "" |
| grace | heard "Gracie" | no audio | no audio |
| gut | no audio | heard "guide" | no audio |
| hem | heard "Mmm-hmm" | heard "Mmm" | heard "Mm" |
| hid | no audio | heard "hide" | heard "head" |
| hollow | no audio | heard "hello" | heard "Hello" |
| hoot | heard "hood" | heard "holed" | extra speech "Hoot" |
| howl | no audio | no audio | heard "How" |
| laugh * | heard "hee hee" | no audio | heard "" |
| leaf | heard "lice" | heard "lease" | heard "lease" |
| lung | heard "one" | heard "Lunn" | heard "long" |
| main | heard "mate" | heard "mate" | heard "me" |
| mast | heard "last" | heard "nest" | heard "" |
| mist | heard "missed" | heard "missed" | heard "missed" |
| mommy | 400 (model tried to write text) | no audio | heard "Oh" |
| moo | heard "move" | extra speech "moo", heard "no" | no audio |
| mouse | no audio | no audio | extra speech "mouse" |
| mummy | no audio | no audio | heard "numbly" |
| neck | heard "deck" | no audio | no audio |
| nun | heard "noon" | heard "none" | heard "none" |
| pea | letter names, heard "P" | letter names, heard "P" | letter names, heard "T" |
| pear * | heard "care" | heard "care" | heard "care" |
| peep | no audio | heard "keep" | no audio |
| penny | letter names, heard "E" | no audio | no audio |
| pin | heard "pen" | heard "kin" | heard "thin" |
| pipe | no audio | no audio | heard "plate" |
| poke | no audio | no audio | heard "talk" |
| pole | heard "Paul" | heard "call" | heard "call" |
| pup | heard "Pope" | no audio | no audio |
| rang | no audio | heard "ring" | no audio |
| rid | no audio | no audio | heard "red" |
| rip | heard "rep" | no audio | no audio |
| rot | heard "rat" | heard "What" | no audio |
| sea | letter names, heard "" | letter names, heard "C" | letter names, heard "C" |
| sight | heard "site" | heard "site" | heard "site" |
| star | no audio | heard "start" | no audio |
| tea | letter names, heard "tee" | letter names, heard "T" | letter names, heard "" |
| than | heard "then" | heard "then" | heard "ding" |
| thank | heard "think" | heard "paint" | heard "think" |
| tight | heard "Kate" | heard "tape" | heard "Kate" |
| tin | no audio | heard "ten" | heard "ten" |
| us | letter names, heard "S" | letter names, extra speech "US" | no audio |
| use | no audio | letter names, heard "E" | no audio |
| van | no audio | heard "then" | heard "then" |
| weed | heard "need" | heard "weaned" | heard "weeds" |
| wipe | heard "light" | heard "white" | heard "white" |
| wool | heard "roll" | heard "wall" | no audio |
| yawn | heard "" | heard "Ah" | heard "" |

## Rerunning

The run folder (clips, rejected renders, `results.json`, `report.md`, logs; 64 MB) is outside the repo:

`C:\Users\User\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_6cded69b-597f-413f-8c93-000227c43386\phonics-word-clips-run`

Needs `functions/.secret.local`, `npm ci` in `functions`, and `gcloud auth application-default login`. `<outDir>` below is that folder, or any new one.

New words (after adding them to `phonicsData.js`; the upload keeps what earlier runs published):

```powershell
cd functions; node --env-file=.secret.local scripts/generate-phonics-word-audio.mjs <outDir> --words newword,another --concurrency 6 --upload
```

Without `--words`, an existing run folder renders only words it has not judged yet. A new, empty folder renders and pays for all of them.

Another 3 renders for every failed word in the run folder:

```powershell
cd functions; node --env-file=.secret.local scripts/generate-phonics-word-audio.mjs <outDir> --retry-failed --concurrency 6 --upload
```

A word that fails in a run folder is withdrawn from the published manifest on upload.

## Script changes made for this run

[generate-phonics-word-audio.mjs](../functions/scripts/generate-phonics-word-audio.mjs):

- `--concurrency` (the run used 6).
- A rate limit or outage that outlasts the retries now stops the run with exit code 2, uploading nothing and marking no word failed. Network errors and 502/504 are retried too. Checked against a stubbed 429.
- Words already judged as failed are no longer re-rendered on a rerun unless `--retry-failed` is given, so `--upload` on a finished folder costs nothing.
