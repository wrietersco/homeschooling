# Project rules

## Gemini TTS: 10 or more recordings always go through the Batch API
- Count the clips before recording. For 10 or more Gemini TTS clips in a job, always use the Gemini Batch API (`models/<model>:batchGenerateContent`), never one live request per clip. Don't split a job into smaller runs to stay under 10.
- It is half price, but Google may take up to 24 hours, so plan for the wait.
- Working example to reuse: `functions/scripts/generate-wikido-gemini-audio.mjs` (`--batch submit`, then `--batch collect`; `--state <file>` remembers the sent batches). Without `--batch` it records live, so only use that for fewer than 10 clips.
- Any new script that can record 10 or more clips must support batch.
- This covers recordings we make ahead of time, not speech the app makes live for a child.
- Put this rule in the brief of any session or agent that will record audio.
