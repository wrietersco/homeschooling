# Wikido MCP server: evaluation and plan

Date: 2026-12-20
Status: proposed, not started

## Goal

Let Claude create Wikido scenes and encyclopedia content programmatically, through an MCP server.

## Verdict

Feasible. Validation, perspectives, artwork and voice already exist. Filling in "all" content needs a storage change first.

## What can be reused

| Step | Today | MCP work |
| --- | --- | --- |
| Write scenes and cards | Gemini, through Studio callables | Claude writes; new path that only validates and saves |
| Validate and normalise | `functions/lib/wikidoPack.js`, `functions/lib/wikidoHierarchy.js` | Reuse |
| Perspectives (History, Food…) | `writeWikidoPerspective` accepts a ready-written `draft` | Reuse |
| Artwork and pin placement | `functions/agents/wikido.js` (Gemini image model) | Expose as a tool; the painting function is not exported yet |
| Voice | Free Kokoro job queue (`functions/agents/wikidoAudioJob.js`) | Expose as a tool |
| Publish gate | `setWikidoTopicStatus` | Reuse |

## Constraints to solve

The size limit is a Wikido problem with or without MCP: Studio generation grows the same document. Treat it as its own piece of work; MCP only makes it arrive sooner.

1. **Size.** Each world is one Firestore document (1 MiB limit). Measured 2026-12-20, live Our Amazing Earth: about 263 KiB (25.7% of the limit), 53 scenes (8 of them perspectives), 275 spots, about 5 KB per scene. That leaves room for roughly 150 more scenes of the same size, fewer if more of them get voice links. All countries with a few perspectives each would be about 800. Separately, the Wikido shelf downloads every published Studio world in full (`fetchCloudTopics` in `web/src/services/wikido.js`). Scenes must move to separate documents before that scale, which touches the app, Studio and server.
2. **Live edits.** Saves to a published world reach children at once, and draft status is per world, not per scene. Needs a hidden or pending flag on scenes, or a draft copy that is merged after approval.
3. **Lost updates.** `saveWikidoTopic` replaces the whole document, so an open Studio tab and the MCP could overwrite each other. The MCP should update only the fields it changes.
4. **Accuracy.** Each card stores its source and is reviewed before children see it. Real Wikipedia text is CC BY-SA (attribution and share-alike), so use it to check facts and write our own wording.
5. **Access.** A local server needs a Google credential with write access. The credential on the laptop was refused on a read of `wikidoTopics`.

## Proposed design (version 1)

A local (stdio) MCP server, for example in `tools/wikido-mcp/`, importing the existing `functions/lib` rules.

| Tool | Does |
| --- | --- |
| `list_worlds`, `read_scene` | Read content |
| `find_gaps` | Report places and perspectives with no content |
| `upsert_scene` | Add or update a hidden draft scene, with sources |
| `add_perspective` | Add a hidden lens scene |
| `paint_scene`, `place_spots` | Generate artwork and position pins |
| `record_audio` | Queue Kokoro voice |
| `validate`, `publish` | Run the strict gate; publish only after approval |

Claude also checks each finished picture to confirm the pins sit on the right things.

## Phases

1. **Pilot.** Credentials, read tools, `upsert_scene` with hidden drafts and sources. Content for one country.
2. **Decide.** Check whether the children use the pilot content. Stop here if not.
3. **Media.** Artwork, pin and voice tools.
4. **Scale.** Move scenes to separate documents, then bulk generation.

## Cost

- Claude's writing uses the plan's quota.
- Artwork is listed at about $0.067 per picture (`functions/agents/modelCatalog.js`): about $54 for 800 pictures before repaints.
- Kokoro voice has no per-clip fee.

## Alternative

If this is only ever run from Claude Code, a plain script with the same functions does the job. MCP is worth it for use from the Claude desktop app too; the web app would also need a hosted server with sign-in.

## Open decisions

- Go ahead with the pilot, and which country.
- MCP server or script.
- How pending content is approved (in Studio, or in chat).
