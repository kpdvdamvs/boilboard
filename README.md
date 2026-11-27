# Boilboard — Sketch Animation Studio

A **100% offline, zero-build** client-side sketch animation studio for hand-drawn **line-boil** art, stylized media FX, **40 prepared vector shapes**, reference image tracing, vector path editing, per-layer traveling **FX Runner** trails, multi-layer compositing, and 7-format offline animation export.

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

## Feature Summary

- **Drawing, Shape & Color Tools** — Smooth freehand **Brush** (`B`) with stylus pressure (`Pen`) and `Shift` straight-line drawing, **Shape Tool** (`U`) with 40 prepared shapes across 4 categories, **Eraser** (`E`), **Eyedropper** (`I`), **Hand** pan (`H`), 12-color quick rail + 72-color palette flyout (`Studio`, `Neon`, `Pastel`, `Ink`, plus custom pinned swatches).
- **Stylized Media & Texture FX** — 9 curated presets (`Ink Pen`, `Chisel Marker`, `Charcoal`, `Watercolor`, `Stipple`, `Scratchy Etch`, `Neon Glow`, `VHS Glitch`, `Wild Splatter`) powered by smooth curve joins, end taper, chisel nib, paper grain, line breakup, ink splatter, neon glow, chromatic RGB split, watercolor glaze, stipple dotwork, and tapered pointy caps.
- **Per-Layer FX Runner** — Animates style FX racing along stroke paths (`Start → End`, `End → Start`, `Ping-Pong ⇄`, `Center → Out`), `Hide / Plain / Fade` off-styles, loop spacing, stroke stagger, and per-redraw randomization—independently configurable per layer and saved with presets.
- **Path Editor (`P`)** — Node move/add/delete/connect, inline selected-path **Color** & **Size** (`1–50px`) editing, arc-length **Density** resampling, 8-handle resize + rotation gizmo, Flip H/V, Rotate 90°, Duplicate (`Ctrl+D`), and hover-reveal dimming.
- **Spacious Multi-Layer Studio & Reference Tracing** — Resizable Layers card with drag-to-reorder handles, **Solo Layer** isolation toggle, ordered `Ctrl`/`Shift` multi-selection with **Merge** & **Split**, inline expandable opacity sliders, and a non-exported Reference Image tracing overlay.
- **Offline Persistence & 7-Format Export** — Automatic local draft autosave, portable `.drawapp` project files, and offline export to **PNG Frames (ZIP)**, **WebM**, **MP4**, **GIF**, **APNG**, **Animated SVG**, and **Sprite Sheet** with optional transparent background (`Alpha`) and layer scope control (`Visible Layers`, `Selected Layer`, `Split by Layer`, `All (+Hidden)`).

---

## Quick Start

1. Clone or download the repository:
   ```bash
   git clone https://github.com/kpdvdamvs/boilboard.git
   cd boilboard
   ```
2. Open **`index.html`** directly in Chrome, Edge, Firefox, or Safari.
3. *(Optional)* Click **Load** in the top bar and open any file in [`examples/`](examples/) to explore the live multi-layer showcase animations.

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Brush / Eraser / Path Editor / Hand / Eyedropper / Shapes | `B` / `E` / `P` / `H` / `I` / `U` |
| Decrease / Increase Brush, Shape, or Eraser size | `[` / `]` |
| Straight line (Brush) / Lock 1:1 or 15° snap (Shapes) | `Shift` + Drag |
| Draw shape from center | `Alt` + Drag |
| Play / Stop animation | `Enter` |
| Pan / Zoom / Reset view | `Space` + Drag / `Ctrl` + Scroll / `Ctrl+0` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` or `Ctrl+Shift+Z` |
| Duplicate selected path (Path Editor) | `Ctrl+D` |
| Delete selected node or path | `Del` / `Backspace` |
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
├── examples/           # Ready-to-load .drawapp showcase animation projects
└── docs/media/         # Canvas-design philosophy, artwork, studio screenshots & GIF demos
```
