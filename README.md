<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
  <img src="assets/banner-light.png" alt="v0id experiments">
</picture>

Small interface ideas, built properly. Each one is a working component you can open, use and take apart.

### [Split the bill](experiments/002-split-bill)

Drag to change who pays what. Everyone has feelings about it.

<img src="experiments/002-split-bill/preview.gif" width="480" alt="Dragging dividers between three people to change how a dinner bill is split, while their faces react">

### [Find the overlap](experiments/003-overlap)

Slide through the day until nobody is asleep.

<img src="experiments/003-overlap/preview.gif" width="480" alt="Sliding a line across three time zones until everyone is awake and the invite button turns green">

### [Tape undo](experiments/001-tape-undo)

Deleted recordings go onto a tape. Drag it back to restore them.

<img src="experiments/001-tape-undo/preview.gif" width="480" alt="Deleting voice recordings onto a tape, then dragging the tape back to restore them">

## Run them

```
npm install
npm run dev
```

Then open http://127.0.0.1:4173. It's plain HTML, CSS and JavaScript with no build step. They also work with a keyboard and respect reduced motion.

## Record a video

```
npm run record -- 002-split-bill
```

You need Chrome and ffmpeg. The recorder uses real mouse input and moves time forward one frame at a time, so the video is smooth even on a slow computer.

## Fonts

[Allo](https://allo.joshpuckett.me) by Josh Puckett, [Geist and Geist Mono](https://github.com/vercel/geist-font), and [Inter](https://github.com/rsms/inter), all under the SIL Open Font License.
