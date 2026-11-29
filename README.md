# V4E - Professional Video Editor

![V4E Logo](https://via.placeholder.com/200x60?text=V4E+Editor)

**V4E** is a modern, browser-based professional video editor featuring a custom **.v4e** project format. Designed for creativity — make crazy videos easily with powerful effects, timeline editing, and bilingual support (English / Español).

## Features

- **Custom .v4e Format**: Self-contained ZIP-based project files that include timeline, effects, and media assets.
- **Professional Timeline**: Multi-track editing (video, audio, overlays), drag-and-drop clips, trim, split, move.
- **Special Effects Engine**: 30+ effects including color grading, glitch, VHS, blur, pixelate, chromatic aberration, speed ramps, text, particles, and more. Stack them freely.
- **Keyframe Animation**: Animate any effect parameter over time.
- **Crazy Presets**: One-click wild effects like Cyberpunk Glitch, Retro VHS, Matrix Rain, Psychedelic Warp, Explosion Burst, etc.
- **Bilingual UI**: Switch between English and Spanish instantly.
- **Real-time Preview**: Canvas-based preview with playback controls.
- **Export**: Render to MP4 (using WebCodecs where available, fallback to MediaRecorder).
- **Undo/Redo**, **Auto-save**, **Project templates**.
- Completely client-side — no server required. Works offline after load.

## Quick Start

1. Open `index.html` in a modern browser (Chrome/Edge recommended for best WebCodecs support).
2. Create a new project or open a `.v4e` file.
3. Import media (video, audio, images).
4. Drag to timeline, apply effects, go wild.
5. Save as `.v4e` or export video.

## .v4e Format Specification

See [FORMAT.md](FORMAT.md) for full details.

A `.v4e` file is a ZIP archive containing:

- `manifest.json` — metadata and version
- `project.json` — full timeline, tracks, clips, effects, keyframes
- `assets/` — all media files referenced by ID
- Optional `presets/` and `custom-effects/`

## Development

Pure HTML/CSS/JS + JSZip + optional WebCodecs. No build step required.

```bash
# Just open index.html
# Or serve locally
python -m http.server 8080
```

## Contributing

PRs welcome! Add more crazy effects, improve the renderer, etc.

## License

MIT
