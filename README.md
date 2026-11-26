# Boilboard — Sketch Animation Studio

A **100% offline, zero-build** client-side sketch animation studio for hand-drawn **line-boil** art, stylized media FX, vector path editing, traveling path FX, and multi-format animation export.

Open `index.html` directly in any modern browser—no build tools, servers, or external dependencies required.

<p align="center">
  <img src="docs/media/05-animated-demo.gif" alt="Boilboard live studio animation demo" width="900">
</p>

---

## Workflow Showcase

### 1. Draw Shapes Across Layers
Sketch freehand or hold `Shift` for straight lines with stylus pressure support, floating Brush/Eraser size pills, a 12-color quick rail + 72-color palette flyout (`Studio`, `Neon`, `Pastel`, `Ink`, plus pinned swatches), and drag-to-reorder layers with inline opacity drawers.

![Drawing clean shapes across multiple layers](docs/media/01-drawing-shapes.png)

---

### 2. Apply Stylized FX & Live Style Preview
Assign independent presets per layer (such as **Watercolor**, **Neon Glow**, and **Ink Pen**) and switch to **Style Preview** to inspect deterministic boiling frames (`Frame 1 / N`) without starting playback.

![Applying multi-layer Watercolor, Neon Glow, and Ink Pen FX in Style Preview](docs/media/02-apply-fx-preview.png)

---

### 3. Switch Presets, Customize Parameters & Enable FX Runner
Swap presets on the fly (e.g., **VHS Glitch**), fine-tune any slider with per-parameter `↺` reset buttons, randomize or save custom preset defaults, and toggle **FX Runner** inside **Motion & Path** to animate style FX traveling node-by-node along each stroke (`Start → End`, `End → Start`, `Ping-Pong ⇄`, `Center → Out`, `Plain / Fade / Hide` off-styles, loop spacing, stroke stagger, and per-redraw randomization of `Start pos %`, `FX length %`, and `Speed %`).

![Switching to VHS Glitch, customizing parameters, and enabling FX Runner](docs/media/03-change-preset-settings.png)

---

### 4. Customize Geometry in the Path Editor
Press `P` to open the **Path Editor**: unselected paths dim automatically and light up on hover. Drag individual nodes, insert or remove points, resample path density, connect paths, or transform the selected path with the bounding box (proportional/free resize, `Shift`-snapped rotation, Flip H/V, Rotate 90°, and Duplicate `Ctrl+D`).

![Path Editor bounding box transform handles and dimmed unselected paths](docs/media/04-path-editor-customize.png)

---

### 5. Animate & Export
Hit `Enter` (or **Start Animation**) to preview the seamless loop, then export directly from your browser—with optional transparent background (`Alpha`) and layer scope selection (`Visible Layers`, `Selected Layer`, `Split by Layer`, or `All (+Hidden)`).

<p align="center">
  <img src="docs/media/06-boil-output.gif" alt="Exported multi-layer boil and FX Runner loop" width="420">
</p>

---

## Features

- **9 Built-in Style Presets + Custom Presets**
  - *Ink Pen*, *Chisel Marker*, *Charcoal*, *Watercolor*, *Stipple*, *Scratchy Etch*, *Neon Glow*, *VHS Glitch*, and *Wild Splatter*
  - Create, rename, randomize (dice button), save custom default snapshots, and reset per-parameter or full presets.
- **Stylized Media & Texture FX**
  - Smooth curve joins, End taper, Chisel nib, Paper grain, Line breakup, Ink splatter, Neon glow, Chromatic RGB split, Watercolor glaze, Stipple dotwork, and tapered Pointy line caps.
- **FX Runner (Global Motion & Path Group)**
  - Runs style FX dynamically along path nodes across frames (excluded from style presets; saved per project).
- **Path Editor (`P`)**
  - Node editing (`Move`, `+ Node`, `− Node`, `Connect`), arc-length `Density` resampling, on-canvas resize & rotate gizmo, Flip H/V, Rotate 90°, Duplicate (`Ctrl+D`), and automatic dimming of unselected paths.
- **Layers & Reference Tracing**
  - Per-layer styles, drag-handle reordering, inline opacity drawer, duplicate/rename/delete, and a non-exported Reference Image tracing overlay with 8-handle transform controls, rotation, flip, and B&W mode.
- **7 Offline Export Formats**
  - **PNG Frames** (`.zip`), **WebM** (alpha supported), **MP4** (H.264), **GIF** (1-bit transparency supported), **APNG**, **Animated SVG**, and **Sprite Sheet** (`.png`).
- **Portable Projects & Autosave**
  - Automatic local draft persistence plus `.drawapp` JSON save/load files.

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
