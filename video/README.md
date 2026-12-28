# Lesson videos

Every video is built from the script in `content/chN/videos.json`. The spoken text, the captions and the drawings all come from that file.

1. **Narration.** `npm ci`, then `node voice.mjs`. It records every video that has no recording yet, or whose script has changed, into `build/voice/`. Pass ids to record only some, such as `node voice.mjs 5.2 7.4`. The voice model comes from Hugging Face the first time (about 330 MB).
2. **Caption timing.** `pip install pocketsphinx`, then `python align.py --write`. It lines up each caption with the recording. Running it again without `--write` should report 0 corrections.
3. **Look before rendering.** `node run-all.mjs --sheet` draws sample frames of every video into `build/sheets/` and fails if any text does not fit. Add `--draft` to use estimated timing for videos that are not recorded yet.
4. **Render.** `node run-all.mjs` makes the 9:16 and 16:9 versions in `../public/media/chN/`. It needs FFmpeg. Then run `node ../tools/media-manifest.mjs`.

The voice is Kokoro 82M, voice `af_heart` (Apache 2.0). Drawings are made with @napi-rs/canvas (MIT). Chapter 4 has its own drawings in `lib/scenes.mjs`. All other chapters use the scene types in `lib/kinds.mjs`.
