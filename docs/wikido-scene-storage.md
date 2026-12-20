# Wikido scene storage

## Layout

| | Single-document (old) | Split (new) |
| --- | --- | --- |
| World doc `wikidoTopics/{id}` | everything, `scenes` map | metadata, `sceneStore: "split"`, `shelf {sceneCount, discoveryCount, cover}` |
| Scenes | in the map | `wikidoTopics/{id}/scenes/{sceneId}` |

Both layouts work everywhere. New worlds are created split. Code: `functions/lib/wikidoStore.js` (read and write), `wikidoMerge.js` (Studio saves), `wikidoPrune.js` (what children see), `wikidoMigrate.js` (moving a world).

- The shelf reads only world docs. A world's scenes load when it opens.
- Writes are transactions that touch only the changed scenes.
- The Studio sends only what the curator changed. A field that someone else changed differently is refused, never overwritten.
- A migrated world keeps its old `scenes` map, frozen, so app tabs opened earlier still work. They show the old content, and their Studio saves are refused. Until the copy is dropped the shelf still downloads it, and `scenes` on the world doc is **not** current.

## Release

Status 2026-12-20: steps 1-8 are done and `our-earth` is split. The other worlds are still single documents. Step 10 (drop the frozen copy) is done too; the `wikido-depth-weekly` size guard in step 9 is still to be updated. Each step needs the owner's approval. Choose a time away from the `wikido-depth-weekly` task (Monday and Thursday, 10:00), or switch it off first.

1. Give this laptop a credential that can read the live database, signed in as the project owner. It replaces the current Application Default Credential.

   ```powershell
   gcloud auth application-default login
   ```

2. Report on the live worlds (writes nothing), then export them. Backups go to `C:\Users\User\wikido-backups\<project>-<time>\<world>.json`. Run from the repository root.

   ```powershell
   node functions/scripts/migrate-wikido-scenes.mjs
   ```

   ```powershell
   node functions/scripts/migrate-wikido-scenes.mjs --backup
   ```

3. Merge this branch into the latest `main`, and deploy from a clean checkout of it (copy `web/.env.production` into it first).
4. Rules (the new `scenes` block):

   ```powershell
   firebase deploy --only firestore:rules
   ```

5. Wikido functions only:

   ```powershell
   firebase deploy --only "functions:generateWikidoTopic,functions:createWikidoGlobeTopic,functions:generateWikidoGlobeScene,functions:addWikidoChildScene,functions:suggestWikidoScenes,functions:planWikidoOutline,functions:generateWikidoSceneImage,functions:generateWikidoImages,functions:adjustWikidoSpots,functions:adjustWikidoAllSpots,functions:saveWikidoTopic,functions:setWikidoTopicStatus,functions:deleteWikidoTopic,functions:attachWikidoAudio,functions:generateWikidoAudios,functions:generateWikidoKokoroAudios,functions:generateWikidoSpotDetails,functions:planWikidoDepth,functions:planWikidoRelinks,functions:reorderWikidoTopics,functions:writeWikidoPerspective,functions:requestWikidoKokoroJob,functions:stopWikidoKokoroJob,functions:getWikidoKokoroJob,functions:wikidoKokoroWorker,functions:generateWikidoMusic,functions:removeWikidoMusic"
   ```

   Check that it exits cleanly. A large deploy can hit Cloud Run 429 errors and leave functions on the old code; redeploy any that failed.

6. App:

   ```powershell
   npm --prefix web run build
   ```

   ```powershell
   firebase deploy --only hosting
   ```

7. Check the live shelf and a world, and reload any open Studio tab.
8. Move one world. The script backs it up again, moves it in one transaction and compares the result with the backup.

   ```powershell
   node functions/scripts/migrate-wikido-scenes.mjs --apply --topic our-earth
   ```

9. Check the child view and one Studio save. Then update step 13 of the `wikido-depth-weekly` task: its 75% size guard no longer applies.
10. A few days later, when no old tab can still be open, drop the frozen copy. This is what lifts the size limit.

    ```powershell
    node functions/scripts/migrate-wikido-scenes.mjs --drop-frozen --topic our-earth
    ```

## Undo

Put a world back into one document, keeping edits made since the move (only while it still fits in 1 MiB):

```powershell
node functions/scripts/migrate-wikido-scenes.mjs --reverse --topic our-earth
```

Do this before rolling the functions or the app back to an older version. There is no command that restores a backup file; the JSON holds the world doc and every scene.

## Tests

`functions/test/wikidoStore.test.js`, `web/src/services/wikido.cloud.test.js`, `tests/rules`, `tests/e2e/wikido-split.spec.js`, and the callables plus migration script in `tests/agents/wikido-scenes.e2e.mjs`. Start the storage emulator too, or `deleteWikidoTopic` reaches for the live bucket.
