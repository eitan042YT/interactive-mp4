# Interactive MP4

Videos that stop and ask questions. Two programs:

- **Interactive MP4 Player** – plays `.mp4int` files. The video pauses at a question; answer with the mouse or the keys 1–4. Space = play/pause, F or F11 = full screen.
- **Interactive MP4 Maker** – add questions and info cards to any MP4 and save it as `.mp4int` (the video is copied, not re-encoded).

## Video editing

The Maker joins several videos and cuts them: cut at the playhead (S), delete a clip (Delete), drag a clip to
move it, drag its edge to trim it, undo (Ctrl+Z). Nothing is re-encoded: the file keeps the original videos
and a list of clips, and the Player plays them as one video. Parts that were cut out therefore stay inside the file.

## Presentations during or after the video

In the Maker's **Presentation** tab add a share link (Gamma, Google Slides, Canva, Prezi...) or a PowerPoint file. When the video ends the Player shows it:
links open live inside the Player (internet needed, and the deck must be shared with anyone who has the link); PowerPoint files run as a slide show in the PowerPoint installed on the computer.

While a presentation loads, an animation loops until it is ready. After its last slide an "End of presentation" screen appears: the back arrow returns to the slides, Space continues the video (or finishes, if nothing is left).

## Download

Get the installer for your computer from the [latest release](https://github.com/eitan042YT/interactive-mp4/releases/latest):

| System | File |
| --- | --- |
| Windows | `Interactive-MP4-Setup-…-windows.exe` (Player + Maker) |
| macOS | `…-mac-arm64.dmg` (Apple Silicon) or `…-mac-x64.dmg` (Intel) |
| Linux | `.AppImage` or `.deb` |

The installers are not code-signed, so the system warns the first time:
Windows – "More info" → "Run anyway". macOS – right-click the app → Open.

## Build from source

```
npm install
npm run dist
```

`node build.js` alone produces single-file HTML versions that run in any browser.
`node tools/mp4int-pack.js video.mp4 project.json out.mp4int` packs from the command line.
