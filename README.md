<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
  <img src="assets/banner-light.png" alt="v0id experiments">
</picture>

Small interface ideas, built properly. Each one is a working component you can open, use and take apart.

### [Webhook retries](experiments/029-webhook-retries)

Drag across failed deliveries to replay them in order, or replay one on its own. Each one shows its tries and why it failed. The deliveries are simulated.

<img src="experiments/029-webhook-retries/preview.gif" width="480" alt="Replaying one failed webhook, then dragging across an outage and replaying nine more, with one rejected for a missing currency">

### [Focal point picker](experiments/028-focal-point)

Drag the point on a photo and every crop follows it. Hover a crop to see what it leaves out, or drag inside one to adjust it alone. Photo by [Roberto Nickson](https://unsplash.com/photos/7BjmDICVloE) on Unsplash.

<img src="experiments/028-focal-point/preview.gif" width="480" alt="Dragging a focal point across a photo of a canoe while banner, thumbnail, square and story crops follow, then adjusting the story crop alone">

### [Audience filter](experiments/027-audience-filter)

Drag a rule and watch people move in or out of the group. Both charts show who still matches, so each filter reacts to the others. The customers are made up.

<img src="experiments/027-audience-filter/preview.gif" width="480" alt="Dragging filters under a field of dots while matching customers slide to the left, then switching from all rules to any rule">

### [Version history](experiments/026-version-history)

Drag back through a document to see who changed what, then restore a version without losing the newer ones. The document is a sample.

<img src="experiments/026-version-history/preview.gif" width="480" alt="Dragging a playhead through edits while words are highlighted or struck through, then restoring an older version and playing the history">

### [CSV import](experiments/025-csv-import)

Drag each column to the field it belongs to. You see the converted value before you let go, and the wrong type tells you why. The import is simulated.

<img src="experiments/025-csv-import/preview.gif" width="480" alt="Drawing wires from CSV columns to customer fields, one turning amber on the wrong field, then rows travelling along the wires">

### [Contrast picker](experiments/024-contrast-picker)

A color picker that draws the line where text gets too hard to read. Fix contrast moves to the nearest color that passes, and light and dark mode each keep their own.

<img src="experiments/024-contrast-picker/preview.gif" width="480" alt="Dragging a color past the 4.5 to 1 contrast line, fixing it, changing the hue and doing the same in dark mode">

### [Data table](experiments/023-data-table)

Drag a column to the top to group by it, with a subtotal for each group. Click a column to sort. Invoices are sample data.

<img src="experiments/023-data-table/preview.gif" width="480" alt="Dragging the status column into a slot so invoices regroup under overdue, due and paid, sorting by amount, then grouping by owner instead">

### [Spend limit](experiments/022-spend-limit)

Drag the limit to see which day you'd reach it, then choose what happens next. Spending is sample data.

<img src="experiments/022-spend-limit/preview.gif" width="480" alt="Dragging a limit line over a chart of monthly spending while the date it is reached moves, then switching between alert, slow down and pause">

### [API keys](experiments/021-api-keys)

See whether a key is still in use before you revoke it. Hold to confirm, or let go to cancel. Keys are made up, and the hold timing is from [microinteractions.dev](https://microinteractions.dev/hold-confirm/) (MIT).

<img src="experiments/021-api-keys/preview.gif" width="480" alt="Showing and copying an API key, then holding a button to revoke an unused one while its usage chart turns red, and creating a new key">

### [Role permissions](experiments/020-role-permissions)

Drag someone to another role and see what they would gain or lose before you let go.

<img src="experiments/020-role-permissions/preview.gif" width="480" alt="Dragging a teammate between viewer, editor and admin while a permission list highlights what changes">

### [Notification settings](experiments/019-notification-settings)

Drag across the switches to change several at once, and see how many alerts a day you'd get. Volumes are sample data.

<img src="experiments/019-notification-settings/preview.gif" width="480" alt="Dragging down the email column and across the deploys row to switch them off, while a chart of daily alerts shrinks from 64 to 22">

### [Command menu](experiments/018-command-menu)

Commands read like a sentence. Each answer becomes a chip, and Backspace takes you back a step.

<img src="experiments/018-command-menu/preview.gif" width="480" alt="Typing to assign an issue to a teammate with the keyboard, then changing the status of another issue with the pointer in dark mode">

### [Gradual rollout](experiments/017-rollout)

Drag a new version out to more traffic, and roll back when errors pass the limit. The traffic is simulated.

<img src="experiments/017-rollout/preview.gif" width="480" alt="Dragging a release to 60 percent of traffic until squares turn red, rolling back, then taking the fixed version to everyone">

### [Date range picker](experiments/016-date-range)

Drag across the days or pull either end, with the total and chart following along. Order counts are sample data.

<img src="experiments/016-date-range/preview.gif" width="480" alt="Dragging across a December calendar to pick a range, pulling its end back, then choosing the last 7 and 14 days">

### [Prompt builder](experiments/015-prompt-builder)

A prompt field that shows which details are missing, sketches the result as you type, then builds it. Uses keyword rules and a simulated build, no AI.

<img src="experiments/015-prompt-builder/preview.gif" width="480" alt="Typing a prompt for a pricing page while a preview sketches each detail, then building the finished page">

### [Morning alarm](experiments/014-morning-alarm)

Every snooze takes nine minutes out of your morning, starting with the shower.

<img src="experiments/014-morning-alarm/preview.gif" width="480" alt="Snoozing an alarm five times while the shower becomes deodorant, breakfast becomes a banana and the walk becomes a run">

### [Animation performance](experiments/013-animation-performance)

Two janky animations and the property that fixes each one. The timings are simulated to show the pattern, not measured on your machine.

<img src="experiments/013-animation-performance/preview.gif" width="480" alt="Two cards charting slow frames in red, which drop to one square per frame after switching to transform and opacity">

### [File upload](experiments/012-file-upload)

Fold it away and the files tuck into the header. Pause everything, or retry the one that drops without starting over. Uploads are simulated. Icons are from [Phosphor](https://phosphoricons.com) (MIT).

<img src="experiments/012-file-upload/preview.gif" width="480" alt="A file upload tray where one file loses its connection and resumes after Retry, then the tray folds into its header, pauses, and finishes in dark mode">

### [Frame budget](experiments/011-frame-budget)

Why animating `left` drops frames and `transform` doesn't. The timings are simulated to show the pattern, not measured on your machine.

<img src="experiments/011-frame-budget/preview.gif" width="480" alt="A live chart of frame times going over the 16.7 ms line, then dropping well under it after switching from left to transform">

### [Find the bad commit](experiments/010-bisect)

Sixty-four commits, six tests. A binary search you can follow row by row.

<img src="experiments/010-bisect/preview.gif" width="480" alt="A card testing commits, halving the suspects each time until it finds the one that broke checkout, then reverting it">

### [On my way](experiments/009-on-my-way)

Everyone says they're five minutes away. Open a card to see what they're really doing.

<img src="experiments/009-on-my-way/preview.gif" width="480" alt="Opening cards for three friends who all say they are five minutes away, showing one still in the shower, one changing outfits and one asleep">

### [Get me home](experiments/008-battery)

Nine percent left. Switch apps off and the same charge gets flatter and lasts longer.

<img src="experiments/008-battery/preview.gif" width="480" alt="Switching off videos and the screen so a stack of battery use stretches out until it reaches a house">

### [Still a sandwich?](experiments/007-sandwich)

Restack the layers and find out what you've made. The bread has opinions.

<img src="experiments/007-sandwich/preview.gif" width="480" alt="Dragging cheese and bread around a sandwich while its name changes from sandwich to open sandwich, bread sandwich and salad with a hat">

### [Watch your tone](experiments/006-tone)

The same word, with different punctuation. Type your own and see how it lands.

<img src="experiments/006-tone/preview.gif" width="480" alt="Typing fine with a full stop, dots, exclamation marks and a smile, while the bubble, the letters and the other person's face change">

### [Five more minutes](experiments/005-snooze)

Hold to snooze. Your shower goes first, then breakfast.

<img src="experiments/005-snooze/preview.gif" width="480" alt="Holding a snooze button while sleep grows and squeezes a shower into deodorant, breakfast into a banana and a walk into a run">

### [Dinner, all at once](experiments/004-dinner)

Move one dish and the others follow, so everything is ready together.

<img src="experiments/004-dinner/preview.gif" width="480" alt="Dragging rice later on a cooking timeline while chicken and sauce move with it, then all three finishing at the same moment">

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
