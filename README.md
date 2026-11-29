# Boilboard — Sketch Animation Studio

A **100% offline, zero-build** client-side sketch animation studio for hand-drawn **line-boil** art, **SVG-to-boil vector import**, per-layer **Loop Motion** transforms, stylized media FX, **40 prepared vector shapes**, reference image tracing, vector path editing, per-layer traveling **FX Runner** trails, multi-layer compositing, one-click embeddable SVG copy, and 8-format offline animation export.

Open [`index.html`](index.html) directly in any modern browser—no build tools, servers, or external dependencies required.

<p align="center">
  <img src="docs/media/00-hero-studio-animated.gif" alt="Boilboard studio animating the traced Solstice IV multi-layer artwork live with Charcoal, Watercolor, Ink Pen, and Neon Glow FX Runner" width="920">
</p>

---

## 9 Built-in Style Presets (Live Boil Gallery)

Every layer runs its own independent style and **FX Runner** settings—pick a preset as a starting point, fine-tune any slider (tracked by blue `↺` single-parameter reset buttons), randomize with the dice button, or save custom presets and default snapshots.

<p align="center">
  <img src="docs/media/03-preset-gallery-animated.gif" alt="Live animated 3x3 comparison grid of all 9 built-in Boilboard presets boiling simultaneously" width="880">
</p>

---

## End-to-End Showcase: Original Artwork → Reference Trace → Living Animation

To demonstrate Boilboard's full creative pipeline, we first designed an original archival poster artwork—***Solstice IV: Study of Oscillating Light & Horizon*** (created under the [*Harmonic Cartography*](docs/media/harmonic-cartography-philosophy.md) design philosophy)—imported it into Boilboard as a **Reference Image**, traced and layered over it, and exported a looping multi-style animation offline.

### Step 1 — Reference Artwork & Multi-Layer Tracing in Boilboard
Load any local artwork with **Ref** (adjustable opacity, on-canvas 8-handle move/resize/rotate, Fit/Fill/Stretch/1:1, Flip, and B&W tracing mode—never included in exports). Trace across organized layers (`Mountains & Horizon`, `Harmonic Sea`, `Solar Disk & Rays`, `Observatory Tower`, and `Orbital Trails`).

<p align="center">
  <img src="docs/media/00-canvas-design-artwork.png" alt="Original Solstice IV archival poster artwork created for reference tracing" width="435">
  &nbsp;&nbsp;
  <img src="docs/media/01-ref-trace.png" alt="Solstice IV loaded as a semi-transparent Reference Image inside Boilboard with 5 traced vector layers" width="435">
</p>

### Step 2 — Hide Reference, Style Each Layer & Export Looping Animation
Assign **Charcoal** to the mountain ridges, **Watercolor** to the oscillating sea and solar wash, **Ink Pen** to the observatory silhouette, and **Neon Glow + FX Runner** to the tilted orbits—then export the seamless boiling loop directly from Boilboard.

<p align="center">
  <img src="docs/media/02-solstice-animated.gif" alt="Final animated Boilboard export of Solstice IV with Charcoal mountains, Watercolor waves, Ink Pen tower, and Neon Glow FX Runner orbital trails" width="760">
</p>

> Try it yourself: click **Load** in Boilboard and open [`examples/solstice-iv-trace.drawapp`](examples/solstice-iv-trace.drawapp).

---

## Tooling & Workflow Highlights

### Prepared Shape Tool (`U`) — 40 Vector Shapes Ready for Boil & FX
Press `U` (or click the **Shape Tool** in the left rail) to browse **40 parametric vector shapes** across 4 categories (**Basic**, **Stars**, **Arrows**, **Icons**). Hold `Shift` (or toggle `1:1`) for locked proportions and 15° line/arrow snapping, `Alt` to draw from center, and `Esc` to cancel. Every shape commits as clean subdivided Boilboard paths that react organically to all 9 media styles, **FX Runner**, and **Path Editor**.

<p align="center">
  <img src="docs/media/04-shape-tool-studio.png" alt="Boilboard Shape Tool active with floating Shape Bar, 4-category Shape Picker popover, and stylized vector shapes on canvas" width="880">
</p>

<p align="center">
  <img src="docs/media/05-shapes-fx-animated.gif" alt="Animated showcase built entirely from Boilboard's Shape Tool using Neon Glow FX Runner, VHS Glitch, Watercolor, and Wild Splatter" width="720">
</p>

---

### Vector Path Editor (`P`) & Multi-Layer Power (`Merge`, `Split`, `Solo`)
Press `P` to edit any stroke on the active layer—recolor or resize the selected path inline (`Color` & `Size` with deferred FX while dragging), adjust node `Density`, move/add/delete/connect nodes, or resize, rotate (`Shift` snaps `15°`), flip, and duplicate (`Ctrl+D`) directly on canvas.

In the resizable **Layers** card, `Ctrl+Click` or `Shift+Click` layers for ordered multi-selection (numbered merge badges `1`, `2`, `3`), **Merge** paths in exact selection order, **Split** multi-path layers (`Layer 1 → Layer 1_1, Layer 1_2, …`), or click **Solo** on any layer to isolate it and restore prior visibility in one click.

<p align="center">
  <img src="docs/media/06-path-editor-layers.png" alt="Path Editor showing active node handles, bounding box, Color/Size/Density controls, and multi-selected layers with Merge, Split, and Solo buttons" width="880">
</p>

---

## More Animated Examples Across Genres

Boilboard adapts from cozy hand-painted illustration to electric retro motion graphics and analog zine sketching—every animation below was rendered and exported 100% offline in Boilboard, and its editable `.drawapp` project is included in [`examples/`](examples/).

| Cozy Lo-Fi Coffee Steam | One-Line Neon Pulse Cat | Playful Paper Airplane Loop |
| :---: | :---: | :---: |
| <img src="docs/media/07-coffee-steam-watercolor.gif" alt="Cozy terracotta coffee mug with rising Ink Pen FX Runner steam wisps and Watercolor wash" width="290"> | <img src="docs/media/08-neon-cat-pulse.gif" alt="Minimalist continuous one-line neon cat silhouette animated with Neon Glow FX Runner and chromatic VHS stars" width="290"> | <img src="docs/media/09-paper-plane-sketch.gif" alt="Origami paper airplane flying out of a playful Stipple FX Runner loop-de-loop trail on a Charcoal sketchbook sky" width="290"> |
| **Morning Coffee Steam**<br>`Watercolor` · `Ink Pen + FX` · `Stipple`<br>[`morning-coffee-boil.drawapp`](examples/morning-coffee-boil.drawapp) | **One-Line Neon Pulse Cat**<br>`Neon Glow + FX` · `VHS Glitch`<br>[`neon-pulse-cat.drawapp`](examples/neon-pulse-cat.drawapp) | **Paper Airplane Loop**<br>`Ink Pen` · `Stipple + FX` · `Chisel Marker` · `Charcoal`<br>[`paper-plane-sketch.drawapp`](examples/paper-plane-sketch.drawapp) |

---

## 43 Stylized Art Styles Gallery

Explore **43 stylized art styles** across **5 genres**—each paired with a reference artwork, a 3-layer traced **Boilboard** animated render, and a downloadable `.drawapp` project in [`examples/style-catalog/`](examples/style-catalog/):

- **Interactive Offline Studio Gallery:** Open [`docs/style-gallery/index.html`](docs/style-gallery/index.html) for live search, genre filters, instant Animated GIF / Static PNG switching, and full 3-layer parameter recipes.
- **GitHub Markdown Gallery:** Browse all 43 styles inline in [`docs/style-gallery/CATALOG_GALLERY.md`](docs/style-gallery/CATALOG_GALLERY.md).

| Traditional Media | Printmaking | Animation & Motion | Comics & Editorial | Game Shaders & Digital |
| :---: | :---: | :---: | :---: | :---: |
| <img src="docs/style-gallery/renders/01-sumi-e.gif" alt="Sumi-e Boilboard render" width="165"> | <img src="docs/style-gallery/renders/08-ukiyo-e.gif" alt="Ukiyo-e Boilboard render" width="165"> | <img src="docs/style-gallery/renders/19-spider-verse.gif" alt="Spider-Verse Halftone Boilboard render" width="165"> | <img src="docs/style-gallery/renders/26-art-nouveau.gif" alt="Art Nouveau Boilboard render" width="165"> | <img src="docs/style-gallery/renders/41-synthwave-outrun.gif" alt="Synthwave Outrun Boilboard render" width="165"> |
| **Sumi-e**<br>[`01-sumi-e.drawapp`](examples/style-catalog/01-sumi-e.drawapp) | **Ukiyo-e**<br>[`08-ukiyo-e.drawapp`](examples/style-catalog/08-ukiyo-e.drawapp) | **Spider-Verse**<br>[`19-spider-verse.drawapp`](examples/style-catalog/19-spider-verse.drawapp) | **Art Nouveau**<br>[`26-art-nouveau.drawapp`](examples/style-catalog/26-art-nouveau.drawapp) | **Synthwave**<br>[`41-synthwave-outrun.drawapp`](examples/style-catalog/41-synthwave-outrun.drawapp) |

---

## Feature Summary

- **Drawing, Stabilizer, Shapes & Color Tools** — Smooth freehand **Brush** (`B`) with live **Stroke Stabilizer (`Smooth 0–100%`)**, per-point stylus pressure (`Pen` in both plain & smooth-curve styles), and `Shift` straight-line drawing; **Shape Tool** (`U`) with 40 prepared shapes across 4 categories; **Eraser** (`E`), **Eyedropper** (`I`), **Hand** pan (`H`), and 72-color palette flyout + custom pinned swatches.
- **SVG Import → Boiling Editable Strokes** — Upload, drag-and-drop, or paste (`Ctrl+V`) `.svg` artwork from Figma, Illustrator, Excalidraw, or icon libraries; sanitizes markup, splits compound subpaths, preserves `<g>` transforms & colors, fits to canvas, and imports into a single layer or split by color/group as editable Boilboard paths.
- **Per-Layer Loop Motion & FX Runner** — Add seamless loopable layer transforms (**Float/Bob**, **Sway**, **Pulse**, **Spin**, **Orbit/Drift**) with phase offset, cycles, and pivot control alongside **FX Runner** trails—working identically across live preview and all raster & vector exports.
- **Stylized Media & Texture FX** — 9 curated presets (`Ink Pen`, `Chisel Marker`, `Charcoal`, `Watercolor`, `Stipple`, `Scratchy Etch`, `Neon Glow`, `VHS Glitch`, `Wild Splatter`) powered by smooth curve joins, end taper, chisel nib, paper grain, line breakup, ink splatter, neon glow, chromatic RGB split, watercolor glaze, stipple dotwork, and tapered pointy caps.
- **Path Editor (`P`)** — Node move/add/delete/connect, inline selected-path **Color** & **Size** (`1–50px`) editing, arc-length **Density** resampling, 8-handle resize + rotation gizmo, Flip H/V, Rotate 90°, Duplicate (`Ctrl+D`), and hover-reveal dimming.
- **Spacious Multi-Layer Studio & Reference Tracing** — Resizable Layers card with drag-to-reorder handles, **Solo Layer** isolation toggle, ordered `Ctrl`/`Shift` multi-selection with **Merge** & **Split**, inline expandable opacity sliders, and a non-exported Reference Image tracing overlay.
- **Creator & Game-Dev Offline Export** — One-click **Copy Embeddable SVG** (scoped CSS keyframes + path-batched optimization), portable `.drawapp` autosave/projects, and offline export to **PNG Frames (ZIP)**, **WebM**, **MP4**, **GIF**, **APNG**, **Optimized Animated SVG** (with size guard), **Sprite Sheet (.png)**, and **Sprite Sheet + JSON (.zip)** (Aseprite/TexturePacker-compatible atlas for Godot, Unity & Phaser).

---

## Quick Start

1. Clone or download the repository:
   ```bash
   git clone https://github.com/kpdvdamvs/boilboard.git
   cd boilboard
   ```
2. Open **`index.html`** directly in Chrome 99+, Edge 99+, Firefox 112+, or Safari 15.4+.
3. *(Optional)* Click **Load .drawapp** right in the startup dialog (or **Load** in the top bar) and open any file in [`examples/`](examples/) to explore the live multi-layer showcase animations.

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Brush / Eraser / Path Editor / Hand / Eyedropper / Shapes | `B` / `E` / `P` / `H` / `I` / `U` |
| Decrease / Increase active tool size (Brush, Shape, or Eraser) | `[` / `]` |
| Straight line (Brush) / Lock 1:1 or 15° snap (Shapes) | `Shift` + Drag |
| Draw shape from center | `Alt` + Drag |
| Multi-select layers for Merge | `Ctrl` + Click / `Shift` + Click |
| Play / Stop animation | `Enter` |
| Pan / Zoom / Reset view | `Space` + Drag / `Middle` Drag / `Ctrl` + Scroll / `Ctrl+0` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` or `Ctrl+Shift+Z` |
| Path Editor: Resize from center / Free corner or 15° rotate | `Alt` + Handle / `Shift` + Handle |
| Path Editor: Move whole stroke from node / Insert node | `Shift` + Node / `Double-Click` connector |
| Path Editor: Nudge selected node or path | `↑↓←→` (`Shift` for 10px) |
| Path Editor: Duplicate / Delete / Finish Connect chain | `Ctrl+D` / `Del` or `Backspace` / `Enter`, `Dbl-Click`, or `Right-Click` |
| Reference Edit mode: Nudge / Snap 15° / Free center / Exit | `↑↓←→` / `Shift` + Rotate / `Alt` + Drag / `Esc` or `Enter` |
| Cancel active drag or close popover/modal | `Esc` |
| Help & Shortcuts modal | `?` |

---

## Project Structure

```text
├── index.html          # Studio UI shell, toolbars & modals (Material Symbols Rounded)
├── styles/             # Modular CSS (tokens, layout, inspector, modals)
├── src/                # Zero-build classic JS modules under window.DrawApp
│   ├── state.js        # Default presets & global application state
│   ├── renderer.js     # Line-boil, media FX, tapered caps & per-layer FX Runner engine
│   ├── shapes.js       # 40-shape parametric vector catalog, live preview & picker popover
│   ├── pathEditor.js   # Vector node editing, Color/Size/Density controls & transform gizmo
│   ├── styleEditor.js  # Preset management, sliders & per-parameter resets
│   ├── layers.js       # Multi-layer stack, Solo isolation, Merge/Split & drag-to-reorder
│   ├── drawing.js      # Brush, eraser, stylus pressure & color palettes
│   ├── exporter.js     # Offline PNG/WebM/MP4/GIF/APNG/SVG/Sprite Sheet export
│   ├── reference.js    # Reference tracing image overlay & transform handles
│   ├── persistence.js  # Autosave, inline modal validation & .drawapp project files
│   ├── animation.js    # Loop playback & deterministic frame preview
│   ├── viewport.js     # Smooth zoom & pan stage transforms
│   ├── history.js      # Multi-layer Undo/Redo stack
│   ├── dom.js          # Cached DOM element references
│   ├── utils.js        # Seeded PRNG & helpers
│   └── main.js         # App initialization, splitter persistence & event bindings
├── lib/                # Vendored offline libraries (JSZip, gif.js)
├── examples/           # Ready-to-load .drawapp showcase & 43-style catalog projects
├── docs/media/         # Canvas-design philosophy, artwork, studio screenshots & GIF demos
└── docs/style-gallery/ # Offline 43-Style Gallery UI, Markdown catalog, refs & renders
```
