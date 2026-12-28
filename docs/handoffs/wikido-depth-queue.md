# Wikido depth queue: Our Amazing Earth (`our-earth`)

The scheduled task `wikido-depth-weekly` takes the first place not marked done, once per run (Monday and Thursday, so about 2 a week and 8 a month).

Target for each place:
- 10 perspectives (lenses), not counting the Overview. Existing ones count.
- At least 4 levels of depth: place scene (level 1) → step inside → level 2 → level 3 → level 4. At least 2 separate paths from the place's Overview reach level 4.

Storage: since 2026-12-20 (commit `e5b117d`, deployed and migrated) each scene of Our Amazing Earth is its own Firestore document, so the world no longer has a 1 MiB size limit. The world document still holds a stale old copy of the 53 scenes until it is removed. The scheduled task's own size check (stop at 786,000 bytes) is now out of date; it would only trigger after several more places.

| # | Place | Kind | Status | Lenses | Deepest level | Pictures used | Date | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Asia (`asia-continent-wonder`) | continent | done | 10 | 4 | 11 | 2026-12-21 | Two paths to level 4: Karakoram and Mount Everest |
| 2 | Pakistan | country | todo | | | | | |
| 3 | Lahore | city | todo | | | | | |
| 4 | India | country | todo | | | | | |
| 5 | Saudi Arabia | country | todo | | | | | |
| 6 | Africa | continent | todo | | | | | |
| 7 | Antarctica | continent | todo | | | | | |
| 8 | Europe (`europe-continent`) | continent | todo | 2 | 1 | | | Depth pass 2026-12-19/20 added Food and Animals & plants |
| 9 | United Kingdom | country | todo | 1 | 3 | | | |
| 10 | London | city | todo | 1 | 2 | | | |
| 11 | Paris (`paris-france`) | city | todo | 0 | 1 | | | |
| 12 | Edinburgh | city | todo | 1 | 1 | | | |
| 13 | Türkiye (`turkiye-wonderland`) | country | done, pin ON (live 2026-12-25) | 10 | 4 | 44 | 2026-12-25 | New place, requested by the owner. 30 scenes; more step-inside depth added the same day |

## Run log

- **2026-12-21, run stopped before any work.** The approval prompt for Claude in Chrome (opening the Studio) went unanswered for 5 minutes. Nothing was opened, added, painted or saved. Pictures used: 0. World size not measured. Asia stays `todo`. Checked in git only: both required commits are on `origin/main` (`7a393f6`, `6315e45`); the live site, the model list and the child view were not checked.

- **2026-12-21, Asia done (run started by hand after the stopped one).**
  - Added perspectives on `asia-continent-wonder`: `-geography`, `-wildlife`, `-landscapes`, `-climate`, `-architecture`, `-food`, `-transport` (each id is `asia-continent-wonder-<suffix>`).
  - Added scenes: `balti-mountain-village` (under `karakoram-mountaineers`) → `inside-balti-stone-home`; `porters-climbing-gear` (under `mount-everest-sherpas`, titled "Base Camp Gear Spread", doorway labelled "The Porter's Climbing Gear") → `inside-mountain-tent`. Each has one new doorway spot on its parent.
  - 11 pictures, no repaints. New items voiced with the paid premium voice; edited new cards were re-recorded (new items only). Auto-perspectives was on, switched off for the run, switched back on.
  - World: 53 scenes / 275 discoveries before, 64 / 351 after. Size in bytes not measured: scenes are stored as separate documents, so the 1 MiB limit no longer applies.
  - Facts: checked online only for the Jeju lava column, Everest oxygen, Western Ghats age, Borneo plant count, Chocolate Hills, Trans-Siberian, Kamchatka geysers (card corrected). All other new cards were checked from the assistant's own knowledge, not an outside source.
  - Writer gave only one spot for `porters-climbing-gear`; five were written by hand.
  - Old content seen, not changed: `karakoram-mountaineers` narration and its 4 original cards have no voice; the Studio shows 46 clips missing across the world (same number before and after); the Sherpa card says Sherpas "can breathe easily at very high altitudes" (overstated); the Shehbaz Sharif scene shows a serving politician.
  - To remove: a perspective: open Asia in the Studio, pick its chip, Remove, Save edits. A scene: delete the deeper one first in the map (delete the branch), then Remove the leftover doorway spot on the parent if it stays, Save edits.
- **2026-12-21, owner decision:** keep the Shehbaz Sharif scene as it is. Do not raise it again in later runs.

- **2026-12-25, Türkiye added (owner request, outside the queue order). Pin left switched OFF for review.**
  - **Incident, fixed:** an assistant script matched the wrong scene by title and overwrote the existing `inside-prayer-hall` (under Badshahi Mosque, live Pakistan): title, narration, art prompt, 3 cards, plus 2 extra spots, saved and live for a few minutes. Restored from the 2026-12-21 backup, the 2 extra spots removed, then compared field by field after a reload: no differences in title, narration, prompt or card fields; pin positions match; 4/4 voice clips present; child view shows 3 spots. Picture and audio files were never changed. The hidden per-spot picture notes of that scene were not touched.
  - Added: hub place `turkiye` (label Türkiye, `enabled: false`, card mentions Turkey) → Overview `turkiye-wonderland` (7 spots).
  - Path A: `istanbul-waterway` (7) → `grand-bazaar` (6) → `lamp-makers-workshop` (6, level 4).
  - Path B: `cappadocia-fairy-chimneys` (6) → `derinkuyu-underground-city` (6) → `underground-kitchen` (5, level 4).
  - 10 perspectives, 5 spots each, ids `turkiye-wonderland-<key>`: `history`, `culture`, `architecture`, `food`, `map`, `geography`, `wildlife`, `people`, `beliefs`, `languages`.
  - Pictures: 24 (the cap): 17 scenes plus 7 repaints (Istanbul, Derinkuyu, culture twice, food, wildlife, languages). No credit or quota errors.
  - Voice: paid premium, new items only. The Studio's missing-clip count is 46, the same as before the run.
  - Auto-perspectives was on, switched off for the run, switched back on.
  - Child view (pin off): the world opens, Türkiye is not shown, a direct link goes back to the globe. So the new scenes were checked in the Studio only, not in the child view.
  - Picture issues left (a repaint each would fix): `-people` has a blue evil-eye charm at top right; `-beliefs` shows a whirling dervish with no card, a cross carved on a rock door and no prayer hall; `-history` has an extra theatre mask; `istanbul-waterway` shows 4 minarets on the Blue Mosque (card says the real one has six, some hidden); `derinkuyu-underground-city` paints the stable low (card says stables were on upper floors).
  - Some spots still carry out-of-date hidden picture notes (path scenes, Overview, people). Check the notes under "What the artwork will include" before any repaint.
  - Sources: Derinkuyu https://en.wikipedia.org/wiki/Derinkuyu_underground_city and https://www.history.com/articles/derinkuyu-turkey-underground-city ; Göreme https://whc.unesco.org/en/list/357/ ; lokum 1777 https://hacibekir.com/history ; Grand Bazaar https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul ; Blue Mosque https://www.thecollector.com/istanbul-historic-sites/ ; Rize tea https://en.wikipedia.org/wiki/Rize_tea ; Göbekli Tepe https://www.nationalgeographic.com/travel/article/best-must-see-ancient-sites-in-turkiye ; Ararat https://www.worldhistory.org/Mount_Ararat/ ; Lake Van https://lakepedia.com/lake/van.html ; Van cat https://ktb.gov.tr/EN-100044/van-cat.html ; İztuzu https://en.wikipedia.org/wiki/%C4%B0ztuzu_Beach ; Turkish coffee https://ich.unesco.org/en/rl/turkish-coffee-culture-and-tradition-00645 ; Selimiye https://www.ktb.gov.tr/EN-113784/selimiye-mosque.html ; alphabet 1928 https://en.wikipedia.org/wiki/Turkish_alphabet_reform ; mahya https://en.wikipedia.org/wiki/Mahya_lights ; hazelnuts and apricots https://www.dailysabah.com/business/2019/08/19/turkey-top-producer-exporter-of-hazelnuts-cherries-figs-apricots ; Avanos https://en.wikipedia.org/wiki/Avanos .
  - Not confirmed by an outside source (assistant's own knowledge): Marmaray tunnel; Galata Tower age and fire lookout; İstiklal red tram; street cats being fed; simit; tea tray; carpet knots, copper, spices; mosaic lamp, brass and glass making; some Hittite details; Library of Celsus age; Ankara 1923; Safranbolu UNESCO listing; İshak Pasha date; Maiden's Tower uses; Euphrates source; plateau and Black Sea rainfall; coast length; Kangal name; Birecik ibis programme; wild tulips; baklava, pide, dolma, ayran details; Angora name; tandır ovens; soot evidence; hand mill; the coffee saying; Nasreddin Hodja donkey story; yufka; pronunciations, Merhaba from Arabic, Günaydın; wudu, adhan and Bayram descriptions.
  - To switch on: Studio → Our Amazing Earth → open "Our Amazing Earth list" → Türkiye spot → tick "Show this place to children" → Save edits.
  - To remove: perspectives: open Türkiye in the Studio, pick the chip, Remove, Save edits. Scenes: delete the deepest first in the map, remove the leftover doorway spot on the parent, Save edits. Then remove the Türkiye spot on the hub and save.
  - **Review fixes, same day (pin still off).** 3 more repaints, 27 pictures in all (cap raised to 29): `turkiye-wonderland-beliefs` (no dervish, no cross or rock door, open prayer hall), `turkiye-wonderland-people` (evil-eye charm gone), `underground-kitchen` (no sky or peanuts; the smoke shaft shows grey rock). Hidden notes and artwork prompts set first; pins moved to match.
  - Beliefs "Washing Fountain" card corrected (head is wiped, feet washed); only that clip re-recorded, paid voice. Missing-clip count still 46. The Beliefs and People picture flaws listed above are fixed.
  - Read-only check: `asia-continent-wonder-landscapes` spot 4 (`kamchatka-geyser`) has no `audioEngine` marker now, but its clip is the same file as in the 21 December backup and plays (25 s). The Türkiye run never opened or referenced that scene. Cause unknown; not changed.
  - **Pin switched ON, 2026-12-25** (owner approval, relayed by the reviewing session). Only the `turkiye` switch changed; it held after a reload (13 places, 12 on).
  - Live child view checked signed out, at 1366x768 and 375x812 (emulated): pin on Turkey opens the Overview; all 17 scenes load their pictures; every card opens with the matching text; narration and one card voice play in each (not listened to for wording); both paths reach level 4 and the breadcrumbs lead back to the globe; direct links open; no console errors. Wikido opens without sign-in; platform pages ask to sign in.
  - Flaws left (pin stays on): at 1366x768 the wrapped breadcrumbs hide the `underground-kitchen` "Sooty Ceiling" pin completely (cannot be tapped there; fine on phone) and cover the top of "Glowing Lamps" in `lamp-makers-workshop`; on phones deep breadcrumbs squash into unreadable stubs (same on existing Asia scenes, still tappable); the open narration panel covers the Overview "Sweet Treats" pin; the History clay tablet has garbled letter-like marks, plus the extra mask; Istanbul minarets and Derinkuyu stable as before.
  - Not checked: a real phone or touch, a signed-in child account, other window sizes.
  - To switch off again: same spot, untick "Show this place to children", Save edits.
  - **Sooty Ceiling pin moved, same day:** `underground-kitchen` only, from across 65 / down 8 to 78 / 24 (inside the black smoke shaft). Live child view: tappable at 1366x768 and 375x812, card opens, nearest pin far away. This replaces the hidden-pin flaw listed above; on a phone the Music button can overlap the top of its label, not the pin.
- **2026-12-25, Türkiye: 13 more step-inside scenes (owner request, pin stays on, no new perspectives).**
  - A: Overview "Cotton Castle" → `pamukkale-white-terraces` → `hierapolis-ruins` → `hierapolis-theatre` (level 4).
  - B: Overview "Time for Çay" → `rize-tea-hills` → `inside-tea-factory`.
  - C: Overview "Painted Plate" → `iznik-tile-workshop` → `tile-kiln-room`.
  - D: `istanbul-waterway` "Blue Mosque" → `blue-mosque-prayer-hall` → `blue-mosque-tiles` (level 4).
  - E: `istanbul-waterway` "City Ferry" → `istanbul-ferry-deck` → `istanbul-ferry-wheelhouse` (level 4).
  - F: `cappadocia-fairy-chimneys` "Balloon Ride" → `inside-the-balloon-basket`.
  - G: `cappadocia-fairy-chimneys` "Cave Home" → `inside-cappadocia-cave-home`.
  - 78 new spots. Existing scenes: only the seven doorway spots changed to open a scene; their wording and audio are unchanged.
  - Swaps: the tile wall is tiles only ("Up Close: The Blue Tiles", no calligraphy). In the prayer hall the "Great Dome" card became "Giant Pillars", with the view framed below the dome.
  - Pictures: 17 (13 scenes, 3 repaints of the prayer hall for script-like lettering, 1 of the ferry deck for a peace-sign-like life ring). Voice: paid premium, narration and every new card. No credit or quota errors. One writer call returned unreadable text and was retried (nothing was created by it). Cost by the app's own log: about $0.03 a picture; month total $2.34 including earlier work.
  - Auto-perspectives switched off for the run and back on.
  - Live while building: the Studio has no draft for a new scene, so each new doorway was public for a few minutes before its picture and voice were ready. A leftover automatic second "Tea Factory" doorway on `rize-tea-hills` was also public for part of the run, then removed.
  - Child view, signed out, 1366x768 and 375x812 (emulated): 13 scenes load, every card opens and its audio starts, narration plays, all 13 doorways open and the breadcrumb goes back, no unreachable pins, no console errors. Audio not listened to for wording. Phone breadcrumbs still squash into stubs at depth (app-wide).
  - Sources: https://whc.unesco.org/en/list/485 ; https://en.wikipedia.org/wiki/Pamukkale ; https://en.wikivoyage.org/wiki/Pamukkale ; https://ancienttheatrearchive.com/theatre/hieropolis-modern-pamukkale-turkey ; https://whitman.edu/theatre/theatretour/hierapolis/introduction/hierapolis.intro2.htm ; https://en.wikipedia.org/wiki/Rize_tea ; https://www.jica.go.jp/project/turkey/0604279/pdf/SpotNews_090526.pdf ; https://islamicceramics.ashmolean.org/Iznik/intro.htm ; https://www.ktb.gov.tr/EN-99946/the-characteristics-of-iznik-tiles.html ; https://smarthistory.org/the-blue-mosque-sultan-ahmet-camii ; https://turkeytravelplanner.com/Religion/mosque_etiquette.html ; https://en.wikipedia.org/wiki/Ferries_in_Istanbul ; https://www.law.cornell.edu/cfr/text/33/83.34 ; https://en.wikipedia.org/wiki/Marine_radar ; https://en.wikipedia.org/wiki/Hot_air_ballooning ; https://rainbowryders.com/about/blog/hot-air-balloon-basket/ ; https://en.wikipedia.org/wiki/Rock-cut_architecture_of_Cappadocia ; https://aa.com.tr/en/life/cappadocia-a-natural-cold-room-in-central-turkey/185598 .
  - Not confirmed by an outside source (assistant's own knowledge): area "bigger than a thousand football pitches" is derived from 12 sq km; visitors "for more than two thousand years" at the springs; three-arched gate and its use; "some tombs look like small houses"; Rize as one of the rainiest places (from the earlier run); tea bushes evergreen; the Black Sea's water colour; four pillars under the dome; chains, carpet-care and Friday-prayer wording; mihrab facing the Kaaba is general knowledge backed by a visitor guide only; cypress, carnation and "turquoise" word facts; "some tiles about four hundred years old"; glazes and kiln handling in simple terms; wheel, compass, windows, VHF radio and busy-strait wording; store rooms keeping food "all year"; rugs, kilims and sedir wording; balloon "holding on" and pilot-checks-fuel wording.
