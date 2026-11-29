# .v4e Format Specification v1.0

**V4E Project Format** — designed for professional, portable, and extensible video editing projects.

## Overview

A `.v4e` file is a standard ZIP archive with the following structure:

```
project.v4e (ZIP)
├── manifest.json
├── project.json
├── assets/
│   ├── {assetId}.mp4
│   ├── {assetId}.mp3
│   └── {assetId}.png
└── (optional) presets.json
```

## manifest.json

```json
{
  "format": "v4e",
  "version": "1.0",
  "created": "2026-11-29T15:00:00Z",
  "modified": "2026-11-29T15:30:00Z",
  "name": "My Crazy Project",
  "author": "MMM-tek",
  "resolution": { "width": 1920, "height": 1080 },
  "fps": 30,
  "duration": 45.5,
  "assetCount": 5
}
```

## project.json

Core editing data.

```json
{
  "tracks": [
    {
      "id": "v1",
      "type": "video",
      "name": "Video Track 1",
      "muted": false,
      "locked": false,
      "clips": [
        {
          "id": "clip-abc123",
          "assetId": "asset-xyz",
          "start": 0.0,
          "duration": 10.5,
          "inPoint": 2.0,
          "outPoint": 12.5,
          "speed": 1.0,
          "volume": 1.0,
          "opacity": 1.0,
          "position": { "x": 0, "y": 0, "scale": 1, "rotation": 0 },
          "effects": [
            {
              "id": "fx-1",
              "type": "glitch",
              "enabled": true,
              "params": {
                "intensity": 0.7,
                "speed": 2.0
              },
              "keyframes": [
                { "time": 0, "intensity": 0 },
                { "time": 5, "intensity": 1 }
              ]
            }
          ]
        }
      ]
    }
  ],
  "markers": [],
  "settings": {
    "background": "#000000",
    "exportCodec": "h264"
  }
}
```

## Assets

Assets are stored by their unique ID as filename (with original extension preserved in metadata inside project.json).

## Effect Types (built-in)

- brightness, contrast, saturation, hue
- blur, pixelate, vignette
- glitch, vhs, chromatic, invert, sepia
- text, image-overlay
- speed, reverse
- particle, matrix, explosion (procedural)
- custom (JS snippet)

## Extensibility

Future versions will support custom effect plugins as JS modules inside the ZIP.

---

This format makes it trivial to version control projects, share them, and extend with new effects.
