# Boilboard — Sketch Animation Studio

A **100% offline, zero-build** client-side sketch animation studio for hand-drawn **line-boil** art, stylized media FX, reference image tracing, kinetic hand-lettering, vector path editing, traveling path FX, and multi-format animation export.

Open `index.html` directly in any modern browser—no build tools, servers, or external dependencies required.

<p align="center">
  <img src="docs/media/06-hero-studio-animated.gif" alt="Boilboard live studio animating hand-lettered BOIL! typography with FX Runner" width="900">
</p>

---

## 9 Built-in Style Presets

Every layer can run its own preset independently—or customize any slider, randomize with the dice button, and save custom default snapshots.

<p align="center">
  <img src="docs/media/05-preset-gallery.png" alt="Comparison grid of all 9 built-in Boilboard presets" width="880">
</p>

---

## Creative Workflow Showcase

### 1. Load a Reference Image & Trace
Import any local reference image onto the canvas with adjustable opacity, 8-handle on-canvas transform/rotation, flip, and B&W mode (never included in exports). Trace crisp ink strokes across separate layers right on top.

![Tracing a ramen bowl illustration over a semi-transparent reference image](docs/media/01-ref-trace.png)

---

### 2. Turn Traced Lines into Hand-Painted Boiled Art
Hide the reference overlay, assign **Watercolor**, **Ink Pen**, and **Charcoal** across your layers, and toggle **Style Preview** to inspect deterministic frames (`Frame 1 / N`)—or hit Play for a cozy hand-painted boiling loop.

![Finished ramen illustration rendered with Watercolor, Ink Pen, and Charcoal presets](docs/media/02-art-painted-fx.png)

---

### 3. Hand-Drawn Typography, Customized FX & FX Runner
Sketch bold kinetic lettering (**`BOIL!`**), layer **Neon Glow** and **Wild Splatter**, fine-tune individual FX sliders (`Taper`, `Glow`, `Chromatic`, `Splatter` — tracked by blue `↺` reset icons), and enable **FX Runner** inside **Motion & Path** (`Off style: Hide` by default) to animate glowing streaks racing along each stroke with per-redraw randomization of `Start pos %`, `FX length %`, and `Speed %`.

![Hand-lettered BOIL! typography with customized Neon Glow, Wild Splatter, and FX Runner](docs/media/03-kinetic-text-fx.png)

---

### 4. Customize Vector Art with the Path Editor
Press `P` to enter the **Path Editor**. Unselected paths and background layers dim automatically and light up on hover. Edit individual nodes, adjust node `Density`, connect paths, or resize, stretch, rotate (`Shift` snaps `15°`), flip, and duplicate (`Ctrl+D`) whole paths directly on canvas.

![Synthwave Sunset and Mountain Waves in Path Editor with active bounding box handles](docs/media/04-path-editor-art.png)

---

### 5. Live Animated Exports (Cozy Art → Electric FX)
Export seamless loops offline in **7 formats** (**PNG Frames**, **WebM**, **MP4**, **GIF**, **APNG**, **Animated SVG**, and **Sprite Sheet**) with optional transparent background (`Alpha`) and layer scope control (`Visible Layers`, `Selected Layer`, `Split by Layer`, or `All (+Hidden)`).

<p align="center">
  <img src="docs/media/07-ramen-art-animated.gif" alt="Hand-painted watercolor and charcoal ramen bowl boil loop" width="400">
  &nbsp;&nbsp;
  <img src="docs/media/08-synthwave-fx-animated.gif" alt="Retro synthwave horizon animated with Neon Glow and FX Runner" width="400">
</p>

---

## Feature Summary

- **Drawing & Color Tools** — Smooth freehand brush with stylus pressure (`Pen`), `Shift` straight-line drawing, Eraser, Eyedropper (`I`), Hand pan (`H`), floating Brush/Eraser size pills, 12-color quick rail + 72-color palette flyout (`Studio`, `Neon`, `Pastel`, `Ink`, plus custom pinned swatches).
- **Stylized Media & Texture FX** — Smooth curve joins, End taper, Chisel nib, Paper grain, Line breakup, Ink splatter, Neon glow, Chromatic RGB split, Watercolor glaze, Stipple dotwork, and tapered Pointy line caps.
- **FX Runner (Global Motion & Path Group)** — Animates style FX traveling along path nodes (`Start → End`, `End → Start`, `Ping-Pong ⇄`, `Center → Out`), `Hide / Plain / Fade` off-styles, loop spacing, stroke stagger, and per-redraw randomization scoped strictly to `Start pos %`, `FX length %`, and `Speed %` (excluded from presets; saved per project).
- **Path Editor (`P`)** — Node move/add/delete/connect, arc-length `Density` slider & halving/doubling, on-canvas 8-handle resize + rotation gizmo, Flip H/V, Rotate 90°, Duplicate (`Ctrl+D`), and hover-reveal dimming.
- **Layers & Reference Tracing** — Per-layer styles, drag-to-reorder handles, inline expandable opacity sliders, duplicate/rename/delete, and a non-exported Reference Image tracing overlay with transform handles.
- **Offline Persistence & Export** — Automatic local draft autosave, portable `.drawapp` project files, and 7 client-side export formats.

---

## Quick Start

1. Clone or download the repository:
   ```bash
   git clone https://github.com/kpdvdamvs/boilboard.git
   cd boilboard
   ```
2. Open **`index.html`** directly in Chrome, Edge, Firefox, or Safari.

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Brush / Eraser / Path Editor / Hand / Eyedropper | `B` / `E` / `P` / `H` / `I` |
| Decrease / Increase tool size | `[` / `]` |
| Draw straight line | `Shift` + Drag |
| Play / Stop animation | `Enter` |
| Pan / Zoom / Reset view | `Space` + Drag / `Ctrl` + Scroll / `Ctrl+0` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` or `Ctrl+Shift+Z` |
| Duplicate selected path (Path Editor) | `Ctrl+D` |
| Delete selected node or path | `Del` / `Backspace` |
| Help & Shortcuts modal | `?` |

---

## Project Structure

```text
├── index.html          # Studio UI shell & modals
├── styles/             # Modular CSS (tokens, layout, inspector, modals)
├── src/                # Zero-build classic JS modules under window.DrawApp
│   ├── state.js        # Default presets & global application state
│   ├── renderer.js     # Line-boil, media FX, tapered caps & FX Runner engine
│   ├── pathEditor.js   # Vector node editing, density resampling & transform gizmo
│   ├── styleEditor.js  # Preset management, sliders & per-parameter resets
│   ├── layers.js       # Multi-layer management & drag-to-reorder UI
│   ├── drawing.js      # Brush, eraser, stylus pressure & color palettes
│   ├── exporter.js     # Offline PNG/WebM/MP4/GIF/APNG/SVG/Sprite Sheet export
│   ├── reference.js    # Reference tracing image overlay & transform handles
│   ├── persistence.js  # Autosave & .drawapp project import/export
│   ├── animation.js    # Loop playback & deterministic frame preview
│   ├── viewport.js     # Smooth zoom & pan stage transforms
│   ├── history.js      # Multi-layer Undo/Redo stack
│   ├── dom.js          # Cached DOM element references
│   ├── utils.js        # Seeded PRNG & helpers
│   └── main.js         # App initialization & event bindings
├── lib/                # Vendored offline libraries (JSZip, gif.js)
└── docs/media/         # README screenshots & animated GIF demos
```
