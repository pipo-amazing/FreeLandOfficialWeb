# FreeLand Developer Tutorials

The tutorial page reads `vdoList.json` and builds season and episode selectors. Video, poster, and thumbnail paths are relative to this folder.

```json
[
  {
    "S": "Get Started!",
    "EP": [
      {
        "name": "EP 1 What is FreeLand Extension API",
        "vdo": "vdo/1.mp4",
        "thumble": "tmb/1.jpg"
      }
    ]
  }
]
```

Put video files in `vdo/` and thumbnail images in `tmb/`. The page supports native video seeking/volume, play and pause, previous/next episode, and 1×/1.5×/2× speed. Serve the page over HTTP/HTTPS so it can fetch `vdoList.json`.

The **Read Extension API** button opens `read.html`, which renders `EXTENSION_API.md` from this folder. Add the Markdown file at `developer/tutorial/EXTENSION_API.md` when its content is ready.

## Files

- `index.html` — tutorial player page.
- `css/tutorial.css` — player layout and FreeLand-styled controls.
- `js/tutorial.js` — JSON loading, episode selection, and video controls.
- `read.html` — Markdown reader page.
- `css/reader.css`, `js/reader.js` — reader styles and safe Markdown rendering.
- `vdoList.json` — season and episode metadata.
- `vdo/`, `tmb/` — video and thumbnail assets.
