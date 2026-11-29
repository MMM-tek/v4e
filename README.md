# V4E - Professional Video Editor

![V4E Logo](https://via.placeholder.com/200x60?text=V4E+Editor)

**V4E** is a modern, browser-based professional video editor featuring a custom **.v4e** project format. Designed for creativity — make crazy videos easily with powerful effects, timeline editing, and bilingual support (English / Español).

## Features

- **Custom .v4e Format**: Self-contained ZIP-based project files that include timeline, effects, and media assets.
- **Professional Timeline**: Multi-track editing, drag clips to move, change duration in Inspector or by dragging, split at playhead, scrub the playhead or use the seek bar to move in time.
- **Library Panel**: Easy place to grab content — import media, or add Solid Color backgrounds, Text, Gradients with one click.
- **Inspector Panel**: Select any clip and fully configure it (start, duration, opacity) + every effect has its own configuration controls (sliders, color pickers, etc.) that update the preview live.
- **Text & Fonts**: Add text clips, import custom fonts (.ttf/.otf), change size, color, position, font family.
- **Special Effects Engine**: Brightness, contrast, saturation, blur, glitch, pixelate, VHS, invert and more. Each with full configuration. Stack freely.
- **Crazy Presets**: One-click wild effects.
- **Bilingual UI**: Switch between English and Spanish instantly.
- **Real-time Preview**: Canvas-based preview with playback controls and seeking.
- Completely client-side — no server required.

## Quick Start

1. Open `index.html` in a modern browser (Chrome/Edge recommended).
2. Create a new project.
3. From the **Library** (left): add a Solid Color background, Text, or Import Media. Drag them to the timeline.
4. Click a clip → use the **Inspector** (right) to change duration, start time, color, text, font, and configure effects.
5. Scrub the timeline (click/drag the playhead or use the seek bar) to move the current time.
6. Save as `.v4e`.

## .v4e Format Specification

See [FORMAT.md](FORMAT.md) for full details.

## Development

Pure HTML/CSS/JS + JSZip. No build step required.

```bash
# Just open index.html
# Or serve locally
python -m http.server 8080
```

## License

MIT
