# v0id experiments

Small interface ideas, built properly. Each one is a working component you can open and use, plus the video made from it.

| | Experiment | Idea |
|-|-|-|
| 001 | [Tape undo](experiments/001-tape-undo) | Deleted recordings go onto a tape. Drag it back to restore them. |

## Run it

```
npm install
npm run dev
```

Open http://127.0.0.1:4173. The experiments are plain HTML, CSS and JavaScript with no build step.

## Record a video

```
npm run record -- 001-tape-undo
```

This needs Chrome and ffmpeg. The recorder uses real mouse input and advances the animation 1/60 of a second per frame, so a slow computer still gives a smooth video.

## Font

[Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), under the SIL Open Font License.
