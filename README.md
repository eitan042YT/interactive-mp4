# Interactive MP4

Videos that stop and ask questions. Two programs:

- **Interactive MP4 Player** – plays `.mp4int` files. The video pauses at a question; answer with the mouse or the keys 1–4. Space = play/pause, F or F11 = full screen.
- **Interactive MP4 Maker** – add questions and info cards to any MP4 and save it as `.mp4int` (the video is copied, not re-encoded).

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
