(function (App) {
    'use strict';

    const FX_RUNNER_DEFAULTS = {
        enabled: false,
        direction: 'start-end',
        offMode: 'hide',
        startPos: 20,
        fxLength: 65,
        speed: 100,
        loop: true,
        loopSpace: 35,
        randomize: 0,
        stagger: 0
    };

    const LAYER_MOTION_DEFAULTS = {
        preset: 'none', // 'none' | 'float' | 'sway' | 'pulse' | 'spin' | 'orbit'
        amount: 14,
        phase: 0,
        pivot: 'layer', // 'layer' | 'bottom' | 'canvas'
        cycles: 1,
        reverse: false
    };

    App.constants = {
        MIN_CANVAS_DIM: 100,
        MAX_CANVAS_WIDTH: 2000,
        MAX_CANVAS_HEIGHT: 1600,
        SAVE_FILE_EXTENSION: '.drawapp',
        AUTOSAVE_KEY: 'boilboard_draft_v1',
        CUSTOM_STYLES_KEY: 'boilboard_styles_v4',
        CUSTOM_PALETTE_KEY: 'boilboard_palette_v1',
        LAYER_THUMB_SIZE: 32,
        AUTO_CLOSE_SNAP_PX: 18,
        GIF_WORKER_SCRIPT_URL: 'https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js',
        FX_RUNNER_DEFAULTS,
        LAYER_MOTION_DEFAULTS
    };

    const DEFAULT_SKETCH_STYLES = [
        {
            // 1. Crisp calligraphic sumi / comic brush pen with razor-tapered tails
            name: 'Ink Pen', redraws: 2, redrawsRandomSeed: 0,
            offsetMin: 0.1, offsetMax: 0.7, thicknessVarMin: 0.8, thicknessVarMax: 3.0,
            alpha: 0.96, lineCap: 'round', curveAmount: 0.5, curveFrequency: 0.9,
            curvePhaseRandomness: 0.2, smoothCurve: true, lineExtension: 1.5,
            taper: 86, chisel: 42, grain: 0, breakup: 0, splatter: 8,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 20
        },
        {
            // 2. Broad angled chisel-tip alcohol marker with thick/thin ribbon turns
            name: 'Chisel Marker', redraws: 2, redrawsRandomSeed: 0,
            offsetMin: 0.2, offsetMax: 1.5, thicknessVarMin: 6.0, thicknessVarMax: 9.0,
            alpha: 0.56, lineCap: 'square', curveAmount: 0.3, curveFrequency: 0.5,
            curvePhaseRandomness: 0.2, smoothCurve: true, lineExtension: 1.0,
            taper: 0, chisel: 90, grain: 10, breakup: 0, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 20
        },
        {
            // 3. Dry gritty vine charcoal on toothy sketch paper (William Kentridge feel)
            name: 'Charcoal', redraws: 4, redrawsRandomSeed: 25,
            offsetMin: 0.6, offsetMax: 2.8, thicknessVarMin: 2.5, thicknessVarMax: 6.5,
            alpha: 0.48, lineCap: 'round', curveAmount: 1.0, curveFrequency: 2.4,
            curvePhaseRandomness: 0.85, smoothCurve: true, lineExtension: 0.5,
            taper: 35, chisel: 48, grain: 100, breakup: 32, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -2, rotationVarMax: 2, rotationPosition: 50,
            rotationPositionRandomSeed: 25, rotationRandomSeed: 65
        },
        {
            // 4. Translucent wet-on-wet watercolor glaze with crisp dried pigment rim
            name: 'Watercolor', redraws: 2, redrawsRandomSeed: 20,
            offsetMin: 0.5, offsetMax: 2.4, thicknessVarMin: 3.5, thicknessVarMax: 7.0,
            alpha: 0.44, lineCap: 'round', curveAmount: 1.8, curveFrequency: 0.85,
            curvePhaseRandomness: 0.7, smoothCurve: true, lineExtension: 0.8,
            taper: 40, chisel: 0, grain: 10, breakup: 0, splatter: 0,
            glow: 0, chromatic: 0, wash: 96, stipple: 0,
            rotationVarMin: -2, rotationVarMax: 2, rotationPosition: 50,
            rotationPositionRandomSeed: 20, rotationRandomSeed: 40
        },
        {
            // 5. Shimmering hand-stippled pointillism & vintage ink dotwork
            name: 'Stipple', redraws: 2, redrawsRandomSeed: 15,
            offsetMin: 0.4, offsetMax: 2.2, thicknessVarMin: 1.0, thicknessVarMax: 3.0,
            alpha: 0.88, lineCap: 'round', curveAmount: 0.8, curveFrequency: 1.5,
            curvePhaseRandomness: 0.6, smoothCurve: true, lineExtension: 0.0,
            taper: 45, chisel: 0, grain: 35, breakup: 8, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 100,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 35
        },
        {
            // 6. Frantic dry-nib etching scratches with choppy multi-angle strokes
            name: 'Scratchy Etch', redraws: 6, redrawsRandomSeed: 30,
            offsetMin: 0.5, offsetMax: 2.6, thicknessVarMin: 0.0, thicknessVarMax: 0.5,
            alpha: 0.48, lineCap: 'point', curveAmount: 1.2, curveFrequency: 3.5,
            curvePhaseRandomness: 0.9, smoothCurve: false, lineExtension: 2.5,
            taper: 60, chisel: 0, grain: 45, breakup: 34, splatter: 15,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -6, rotationVarMax: 6, rotationPosition: 50,
            rotationPositionRandomSeed: 30, rotationRandomSeed: 85
        },
        {
            // 7. Blazing electric neon light tube with luminous halo & white-hot core
            name: 'Neon Glow', redraws: 2, redrawsRandomSeed: 0,
            offsetMin: 0.1, offsetMax: 1.0, thicknessVarMin: 1.5, thicknessVarMax: 3.0,
            alpha: 0.95, lineCap: 'round', curveAmount: 0.7, curveFrequency: 1.2,
            curvePhaseRandomness: 0.5, smoothCurve: true, lineExtension: 0.5,
            taper: 15, chisel: 0, grain: 0, breakup: 0, splatter: 0,
            glow: 92, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 20
        },
        {
            // 8. Retro VHS / Spider-Verse RGB chromatic aberration split & digital jitter
            name: 'VHS Glitch', redraws: 2, redrawsRandomSeed: 25,
            offsetMin: 1.2, offsetMax: 4.2, thicknessVarMin: 0.0, thicknessVarMax: 2.0,
            alpha: 0.88, lineCap: 'square', curveAmount: 0.6, curveFrequency: 2.5,
            curvePhaseRandomness: 0.9, smoothCurve: false, lineExtension: 3.0,
            taper: 0, chisel: 0, grain: 15, breakup: 28, splatter: 0,
            glow: 18, chromatic: 88, wash: 0, stipple: 0,
            rotationVarMin: -2, rotationVarMax: 2, rotationPosition: 50,
            rotationPositionRandomSeed: 30, rotationRandomSeed: 60
        },
        {
            // 9. Explosive kinetic paint strokes with whipping tapers & flung ink droplets
            name: 'Wild Splatter', redraws: 3, redrawsRandomSeed: 35,
            offsetMin: 2.0, offsetMax: 6.0, thicknessVarMin: 0.0, thicknessVarMax: 4.0,
            alpha: 0.78, lineCap: 'point', curveAmount: 6.2, curveFrequency: 0.9,
            curvePhaseRandomness: 1.0, smoothCurve: true, lineExtension: 4.5,
            taper: 75, chisel: 35, grain: 25, breakup: 18, splatter: 82,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            rotationVarMin: -10, rotationVarMax: 10, rotationPosition: 50,
            rotationPositionRandomSeed: 40, rotationRandomSeed: 75
        },
        {
            // 10. Soy-ink Risograph print with halftone texture, offset fill & 2-color plate misregistration
            name: 'Risograph', redraws: 1, redrawsRandomSeed: 0,
            offsetMin: 0.2, offsetMax: 1.1, thicknessVarMin: 0.2, thicknessVarMax: 1.4,
            alpha: 0.9, lineCap: 'round', curveAmount: 0.35, curveFrequency: 0.8,
            curvePhaseRandomness: 0.3, smoothCurve: true, lineExtension: 0,
            taper: 10, chisel: 0, grain: 36, breakup: 0, splatter: 0,
            glow: 0, chromatic: 34, chromaticColorA: '#ff48b0', chromaticColorB: '#0078bf', chromaticPrintMode: true,
            wash: 0, stipple: 0,
            fillPattern: 'halftone', fillOffsetX: 3, fillOffsetY: -2, patternSpacing: 8, patternAngle: 15, patternSize: 52, patternBaseTint: 32, patternShimmer: false,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 15
        },
        {
            // 11. Bold comic outline with crisp 45-deg Ben-Day screentone halftone fills
            name: 'Halftone Comic', redraws: 2, redrawsRandomSeed: 0,
            offsetMin: 0.1, offsetMax: 0.8, thicknessVarMin: 0.5, thicknessVarMax: 2.0,
            alpha: 0.96, lineCap: 'round', curveAmount: 0.3, curveFrequency: 0.7,
            curvePhaseRandomness: 0.2, smoothCurve: true, lineExtension: 0.5,
            taper: 30, chisel: 20, grain: 0, breakup: 0, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            fillPattern: 'halftone', patternSpacing: 8, patternAngle: 45, patternSize: 50, patternBaseTint: 28, patternShimmer: false,
            rotationVarMin: -1, rotationVarMax: 1, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 15
        },
        {
            // 12. Hand-carved woodcut & engraving print with directional cross-hatch fills
            name: 'Woodcut Print', redraws: 2, redrawsRandomSeed: 10,
            offsetMin: 0.2, offsetMax: 1.4, thicknessVarMin: 0.6, thicknessVarMax: 2.4,
            alpha: 0.95, lineCap: 'round', curveAmount: 0.7, curveFrequency: 1.8,
            curvePhaseRandomness: 0.45, smoothCurve: false, lineExtension: 1.2,
            taper: 42, chisel: 55, grain: 32, breakup: 12, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            fillPattern: 'crosshatch', patternSpacing: 7, patternAngle: 35, patternSize: 56, patternBaseTint: 0, patternShimmer: false,
            rotationVarMin: -2, rotationVarMax: 2, rotationPosition: 50,
            rotationPositionRandomSeed: 15, rotationRandomSeed: 35
        },
        {
            // 13. Die-cut layered paper art with crisp white rim & soft directional shadow
            name: 'Paper Cutout', redraws: 1, redrawsRandomSeed: 0,
            offsetMin: 0.1, offsetMax: 0.7, thicknessVarMin: 0, thicknessVarMax: 0.8,
            alpha: 0.98, lineCap: 'round', curveAmount: 0.3, curveFrequency: 0.6,
            curvePhaseRandomness: 0.15, smoothCurve: true, lineExtension: 0,
            taper: 0, chisel: 0, grain: 0, breakup: 0, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            cutoutWidth: 7, cutoutColor: '#ffffff', shadowX: 5, shadowY: 7, shadowBlur: 10, shadowColor: '#000000', shadowAlpha: 0.35,
            rotationVarMin: 0, rotationVarMax: 0, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 10
        },
        {
            // 14. Crisp 1-Bit Macintosh / Obra Dinn ordered 4x4 Bayer pixel dither
            name: '1-Bit Dither', redraws: 1, redrawsRandomSeed: 0,
            offsetMin: 0.1, offsetMax: 0.9, thicknessVarMin: 0, thicknessVarMax: 1.0,
            alpha: 0.98, lineCap: 'round', curveAmount: 0.25, curveFrequency: 0.7,
            curvePhaseRandomness: 0.2, smoothCurve: false, lineExtension: 0,
            taper: 0, chisel: 0, grain: 12, breakup: 0, splatter: 0,
            glow: 0, chromatic: 0, wash: 0, stipple: 0,
            pixelSize: 4, bayerDither: true, ditherMono: true, ditherThreshold: 132,
            rotationVarMin: 0, rotationVarMax: 0, rotationPosition: 50,
            rotationPositionRandomSeed: 0, rotationRandomSeed: 10
        }
    ];

    App.defaultSketchStyles = DEFAULT_SKETCH_STYLES.map((s) => ({ ...s }));
    App.sketchStyles = DEFAULT_SKETCH_STYLES.map((s) => ({ ...s }));

    App.state = {
        isDrawing: false,
        isErasing: false,
        currentTool: 'brush',
        currentBrushSize: 5,
        brushSmoothing: 0,
        brushFillMode: 'stroke', // 'stroke' | 'fill' | 'both'
        brushFillColor: '#e63946',
        brushFillAlpha: 1.0,
        brushFillInverted: false,
        currentEraserSize: 12,
        eraserRadius: 6,
        pressureEnabled: true,
        activePointerId: null,
        viewport: {
            scale: 1,
            panX: 0,
            panY: 0,
            isPanning: false,
            spacePressed: false
        },
        lastX: 0,
        lastY: 0,
        currentColor: '#000000',
        recentColors: [
            '#000000', '#ffffff', '#6b7280',
            '#ef4444', '#f97316', '#eab308',
            '#22c55e', '#06b6d4', '#2563eb',
            '#8b5cf6', '#ec4899', '#92400e'
        ],
        savedColors: [],
        activePaletteName: 'studio',
        paletteOpen: false,
        currentBackgroundColor: '#8f8f8f',
        reference: {
            objectUrl: null,
            naturalWidth: 0,
            naturalHeight: 0,
            visible: true,
            opacity: 0.35,
            isEditing: false,
            panelOpen: false,
            fitMode: 'contain',
            lockAspect: true,
            x: 400,
            y: 400,
            w: 800,
            h: 800,
            rotation: 0,
            flipX: false,
            flipY: false,
            grayscale: false,
            highContrast: false,
            edgeHighlight: false
        },
        pathEditor: {
            mode: 'move', // 'move' | 'add' | 'delete' | 'connect'
            selectedStrokeIdx: -1,
            selectedNodeIdx: -1,
            hoverStrokeIdx: -1,
            hoverHandle: null,
            hoverNode: null,
            hoverSegment: null,
            connectPoints: [],
            connectCursor: null
        },
        shapeTool: {
            activeShapeId: 'rectangle',
            activeCategory: 'basic',
            pickerOpen: false,
            lockAspect: false,
            strokeSize: 5,
            fillMode: 'stroke', // 'stroke' | 'fill' | 'both'
            fillColor: '#e63946',
            fillAlpha: 1.0,
            fillInverted: false
        },
        straightLineOrigin: null,
        layers: [],
        activeLayerId: null,
        selectedLayerIds: [],
        currentFidelity: 100,
        currentPathRandomness: 0,
        currentAnimationFPS: 6,
        loopFrames: 4,
        boilSeed: 1,
        fxRunner: {
            enabled: false,
            direction: 'start-end',
            offMode: 'hide',
            startPos: 20,
            fxLength: 65,
            speed: 100,
            loop: true,
            loopSpace: 35,
            randomize: 0,
            stagger: 0
        },
        canvasTexture: {
            type: 'none', // 'none' | 'washi' | 'watercolor' | 'newsprint' | 'scanlines'
            intensity: 35
        },
        exportTransparentBg: false,
        exportFormat: 'frames',
        exportScope: 'visible',
        animationFrameCounter: 0,
        isAnimating: false,
        animationIntervalId: null,
        isStylePreviewMode: false,
        previewFrameIndex: 1,
        currentStrokeForRecording: null,
        currentDrawingName: 'Untitled Drawing',
        layerHistory: [],
        layerHistoryIndex: -1,
        pendingConfirmAction: null
    };
})(window.DrawApp = window.DrawApp || {});
