(function (App) {
    'use strict';

    function getStyleParamConfigs() {
        const d = App.dom;
        return [
            { prop: 'redraws', range: d.redrawsRangeInput, number: d.redrawsInput, isInt: true, fallback: 1 },
            { prop: 'redrawsRandomSeed', range: d.redrawsRandomSeedRangeInput, number: d.redrawsRandomSeedInput, isInt: true, fallback: 0 },
            { prop: 'fidelity', range: d.fidelityInput, number: d.fidelityNumberInput, isInt: true, fallback: 100 },
            { prop: 'pathRandomness', range: d.pathRandomInput, number: d.pathRandomNumberInput, isInt: true, fallback: 0 },
            {
                prop: 'offsetMin', range: d.offsetMinRangeInput, number: d.offsetMinInput, decimals: 1, fallback: 0,
                clamp: (style, v) => Math.min(v, style.offsetMax ?? v)
            },
            {
                prop: 'offsetMax', range: d.offsetMaxRangeInput, number: d.offsetMaxInput, decimals: 1, fallback: 1,
                clamp: (style, v) => Math.max(v, style.offsetMin ?? v)
            },
            {
                prop: 'thicknessVarMin', range: d.thicknessVarMinRangeInput, number: d.thicknessVarMinInput, decimals: 1, fallback: 0,
                clamp: (style, v) => Math.min(v, style.thicknessVarMax ?? v)
            },
            {
                prop: 'thicknessVarMax', range: d.thicknessVarMaxRangeInput, number: d.thicknessVarMaxInput, decimals: 1, fallback: 1,
                clamp: (style, v) => Math.max(v, style.thicknessVarMin ?? v)
            },
            {
                prop: 'rotationVarMin', range: d.rotationVarMinRangeInput, number: d.rotationVarMinInput, decimals: 0, fallback: 0,
                clamp: (style, v) => Math.min(v, style.rotationVarMax ?? v)
            },
            {
                prop: 'rotationVarMax', range: d.rotationVarMaxRangeInput, number: d.rotationVarMaxInput, decimals: 0, fallback: 0,
                clamp: (style, v) => Math.max(v, style.rotationVarMin ?? v)
            },
            { prop: 'rotationPosition', range: d.rotationPositionRangeInput, number: d.rotationPositionInput, isInt: true, fallback: 0 },
            { prop: 'rotationPositionRandomSeed', range: d.rotationPositionRandomSeedRangeInput, number: d.rotationPositionRandomSeedInput, isInt: true, fallback: 0 },
            { prop: 'rotationRandomSeed', range: d.rotationRandomSeedRangeInput, number: d.rotationRandomSeedInput, isInt: true, fallback: 0 },
            { prop: 'alpha', range: d.alphaInput, number: d.alphaNumberInput, decimals: 2, fallback: 0.05 },
            { prop: 'curveAmount', range: d.curveAmountInput, number: d.curveAmountNumberInput, decimals: 1, fallback: 0 },
            { prop: 'curveFrequency', range: d.curveFrequencyInput, number: d.curveFrequencyNumberInput, decimals: 1, fallback: 0 },
            { prop: 'curvePhaseRandomness', range: d.curvePhaseRandomnessInput, number: d.curvePhaseRandomnessNumberInput, decimals: 2, fallback: 0 },
            { prop: 'lineExtension', range: d.lineExtensionInput, number: d.lineExtensionNumberInput, decimals: 1, fallback: 0 },
            { prop: 'taper', range: d.taperRangeInput, number: d.taperInput, isInt: true, fallback: 0 },
            { prop: 'chisel', range: d.chiselRangeInput, number: d.chiselInput, isInt: true, fallback: 0 },
            { prop: 'grain', range: d.grainRangeInput, number: d.grainInput, isInt: true, fallback: 0 },
            { prop: 'breakup', range: d.breakupRangeInput, number: d.breakupInput, isInt: true, fallback: 0 },
            { prop: 'splatter', range: d.splatterRangeInput, number: d.splatterInput, isInt: true, fallback: 0 },
            { prop: 'glow', range: d.glowRangeInput, number: d.glowInput, isInt: true, fallback: 0 },
            { prop: 'chromatic', range: d.chromaticRangeInput, number: d.chromaticInput, isInt: true, fallback: 0 },
            { prop: 'wash', range: d.washRangeInput, number: d.washInput, isInt: true, fallback: 0 },
            { prop: 'stipple', range: d.stippleRangeInput, number: d.stippleInput, isInt: true, fallback: 0 },
            { prop: 'patternSpacing', range: d.patternSpacingRangeInput, number: d.patternSpacingInput, isInt: true, fallback: 10 },
            { prop: 'patternAngle', range: d.patternAngleRangeInput, number: d.patternAngleInput, isInt: true, fallback: 45 },
            { prop: 'patternSize', range: d.patternSizeRangeInput, number: d.patternSizeInput, isInt: true, fallback: 48 },
            { prop: 'patternBaseTint', range: d.patternBaseTintRangeInput, number: d.patternBaseTintInput, isInt: true, fallback: 0 },
            { prop: 'fillOffsetX', range: d.fillOffsetXRangeInput, number: d.fillOffsetXInput, isInt: true, fallback: 0 },
            { prop: 'fillOffsetY', range: d.fillOffsetYRangeInput, number: d.fillOffsetYInput, isInt: true, fallback: 0 },
            { prop: 'cutoutWidth', range: d.cutoutWidthRangeInput, number: d.cutoutWidthInput, isInt: true, fallback: 0 },
            { prop: 'shadowX', range: d.shadowXRangeInput, number: d.shadowXInput, isInt: true, fallback: 0 },
            { prop: 'shadowY', range: d.shadowYRangeInput, number: d.shadowYInput, isInt: true, fallback: 0 },
            { prop: 'shadowBlur', range: d.shadowBlurRangeInput, number: d.shadowBlurInput, isInt: true, fallback: 0 },
            { prop: 'shadowAlpha', range: d.shadowAlphaRangeInput, number: d.shadowAlphaInput, decimals: 2, fallback: 0.35 },
            { prop: 'pixelSize', range: d.pixelSizeRangeInput, number: d.pixelSizeInput, isInt: true, fallback: 1 },
            { prop: 'ditherThreshold', range: d.ditherThresholdRangeInput, number: d.ditherThresholdInput, isInt: true, fallback: 128 }
        ];
    }

    const styleParamConfigs = getStyleParamConfigs();
    const RESET_ICON_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M393-132q-103-29-168-113.5T160-440q0-57 19-108.5t54-94.5q11-12 27-12.5t29 12.5q11 11 11.5 27T290-586q-24 31-37 68t-13 78q0 81 47.5 144.5T410-209q13 4 21.5 15t8.5 24q0 20-14 31.5t-33 6.5Zm174 0q-19 5-33-7t-14-32q0-12 8.5-23t21.5-15q75-24 122.5-87T720-440q0-100-70-170t-170-70h-3l16 16q11 11 11 28t-11 28q-11 11-28 11t-28-11l-84-84q-6-6-8.5-13t-2.5-15q0-8 2.5-15t8.5-13l84-84q11-11 28-11t28 11q11 11 11 28t-11 28l-16 16h3q134 0 227 93t93 227q0 109-65 194T567-132Z"/></svg>`;

    const FX_RUNNER_DEFAULTS = App.constants?.FX_RUNNER_DEFAULTS || {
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

    const GLOBAL_TIMING_DEFAULTS = {
        fps: 6,
        loopFrames: 4,
        boilSeed: 1
    };

    const paramResetEntries = [];

    const LAYER_MOTION_DEFAULTS = App.constants?.LAYER_MOTION_DEFAULTS || {
        preset: 'none',
        amount: 14,
        phase: 0,
        pivot: 'layer',
        cycles: 1,
        reverse: false
    };

    const VALID_MOTION_PRESETS = new Set(['none', 'float', 'sway', 'pulse', 'spin', 'orbit']);
    const VALID_MOTION_PIVOTS = new Set(['layer', 'bottom', 'canvas']);

    function getDefaultFxRunner() {
        return { ...FX_RUNNER_DEFAULTS };
    }

    function getDefaultLayerMotion() {
        return { ...LAYER_MOTION_DEFAULTS };
    }

    function normalizeLayerMotion(raw) {
        const base = getDefaultLayerMotion();
        if (!raw || typeof raw !== 'object') return base;
        const preset = VALID_MOTION_PRESETS.has(raw.preset) ? raw.preset : base.preset;
        const pivot = VALID_MOTION_PIVOTS.has(raw.pivot) ? raw.pivot : base.pivot;
        const amount = typeof raw.amount === 'number' && !isNaN(raw.amount)
            ? Math.max(1, Math.min(80, raw.amount))
            : base.amount;
        const phase = typeof raw.phase === 'number' && !isNaN(raw.phase)
            ? Math.max(0, Math.min(360, raw.phase))
            : base.phase;
        const cycles = typeof raw.cycles === 'number' && !isNaN(raw.cycles)
            ? Math.max(1, Math.min(4, Math.round(raw.cycles)))
            : base.cycles;
        return {
            preset,
            amount,
            phase,
            pivot,
            cycles,
            reverse: Boolean(raw.reverse)
        };
    }

    function normalizeFxRunner(raw) {
        const base = getDefaultFxRunner();
        if (!raw || typeof raw !== 'object') return base;
        return {
            enabled: Boolean(raw.enabled),
            direction: typeof raw.direction === 'string' ? raw.direction : base.direction,
            offMode: typeof raw.offMode === 'string' ? raw.offMode : base.offMode,
            startPos: typeof raw.startPos === 'number' && !isNaN(raw.startPos) ? raw.startPos : base.startPos,
            fxLength: typeof raw.fxLength === 'number' && !isNaN(raw.fxLength) ? raw.fxLength : base.fxLength,
            speed: typeof raw.speed === 'number' && !isNaN(raw.speed) ? raw.speed : base.speed,
            loop: raw.loop !== undefined ? Boolean(raw.loop) : base.loop,
            loopSpace: typeof raw.loopSpace === 'number' && !isNaN(raw.loopSpace) ? raw.loopSpace : base.loopSpace,
            randomize: typeof raw.randomize === 'number' && !isNaN(raw.randomize) ? raw.randomize : base.randomize,
            stagger: typeof raw.stagger === 'number' && !isNaN(raw.stagger) ? raw.stagger : base.stagger
        };
    }

    function formatParamValue(config, numValue) {
        return config.decimals !== undefined ? Number(numValue.toFixed(config.decimals)) : numValue;
    }

    function normalizeStyleValues(raw) {
        const src = (raw && typeof raw === 'object') ? raw : (App.defaultSketchStyles[0] || App.renderer.FALLBACK_STYLE);
        const clean = {};
        styleParamConfigs.forEach((config) => {
            const val = src[config.prop] ?? config.fallback ?? 0;
            const parsed = config.isInt ? parseInt(val, 10) : parseFloat(val);
            clean[config.prop] = formatParamValue(config, isNaN(parsed) ? (config.fallback ?? 0) : parsed);
        });
        clean.lineCap = src.lineCap ?? 'round';
        clean.smoothCurve = Boolean(src.smoothCurve);
        clean.fxRunner = normalizeFxRunner(src.fxRunner);
        clean.motion = normalizeLayerMotion(src.motion);

        // Fill & Pattern (Phase 1 / 3)
        const validPatterns = new Set(['solid', 'halftone', 'hatch', 'crosshatch']);
        clean.fillPattern = validPatterns.has(src.fillPattern) ? src.fillPattern : 'solid';
        clean.fillOffsetX = Math.max(-24, Math.min(24, Math.round(Number(src.fillOffsetX) || 0)));
        clean.fillOffsetY = Math.max(-24, Math.min(24, Math.round(Number(src.fillOffsetY) || 0)));
        clean.patternSpacing = Math.max(4, Math.min(28, Math.round(Number(src.patternSpacing ?? 10) || 10)));
        clean.patternAngle = Math.max(0, Math.min(180, Math.round(Number(src.patternAngle ?? 45) || 0)));
        clean.patternSize = Math.max(15, Math.min(95, Math.round(Number(src.patternSize ?? 48) || 48)));
        clean.patternBaseTint = Math.max(0, Math.min(100, Math.round(Number(src.patternBaseTint ?? 0) || 0)));
        clean.patternShimmer = Boolean(src.patternShimmer);

        // Print Misregistration / Custom Chromatic (Phase 3)
        const cleanHex = (c, fb) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c.trim()) ? c.trim().toLowerCase() : fb);
        clean.chromaticColorA = cleanHex(src.chromaticColorA, '#ff2457');
        clean.chromaticColorB = cleanHex(src.chromaticColorB, '#00e5ff');
        clean.chromaticPrintMode = Boolean(src.chromaticPrintMode);

        // Cutout Rim & Drop Shadow (Phase 2)
        clean.cutoutWidth = Math.max(0, Math.min(24, Math.round(Number(src.cutoutWidth) || 0)));
        clean.cutoutColor = cleanHex(src.cutoutColor, '#ffffff');
        clean.shadowX = Math.max(-30, Math.min(30, Math.round(Number(src.shadowX) || 0)));
        clean.shadowY = Math.max(-30, Math.min(30, Math.round(Number(src.shadowY) || 0)));
        clean.shadowBlur = Math.max(0, Math.min(30, Math.round(Number(src.shadowBlur) || 0)));
        clean.shadowColor = cleanHex(src.shadowColor, '#000000');
        const rawShadowA = typeof src.shadowAlpha === 'number' && !isNaN(src.shadowAlpha) ? src.shadowAlpha : 0.35;
        clean.shadowAlpha = Number(Math.max(0, Math.min(1, rawShadowA)).toFixed(2));

        // Retro / 4x4 Bayer Dither & Pixel Snap (Phase 3)
        clean.pixelSize = Math.max(1, Math.min(12, Math.round(Number(src.pixelSize ?? 1) || 1)));
        clean.bayerDither = Boolean(src.bayerDither);
        clean.ditherMono = Boolean(src.ditherMono);
        clean.ditherThreshold = Math.max(16, Math.min(240, Math.round(Number(src.ditherThreshold ?? 128) || 128)));
        return clean;
    }

    function extractStyleValues(style) {
        return normalizeStyleValues(style);
    }

    function isBuiltinStyle(style) {
        return Boolean(style && App.defaultSketchStyles.some((s) => s.name === style.name));
    }

    function isBuiltinStyleName(name) {
        return Boolean(name && App.defaultSketchStyles.some((s) => s.name === name));
    }

    function findPresetByName(name) {
        if (!name) return null;
        return App.sketchStyles.find((s) => s.name === name) || null;
    }

    function getBasePresetForLayer(layer) {
        if (layer && layer.styleName) {
            const found = findPresetByName(layer.styleName);
            if (found) return found;
        }
        return App.sketchStyles[0] || App.defaultSketchStyles[0] || App.renderer.FALLBACK_STYLE;
    }

    function buildLayerStyle(styleName, cloneFromStyle = null) {
        if (cloneFromStyle && typeof cloneFromStyle === 'object') {
            return normalizeStyleValues(cloneFromStyle);
        }
        const preset = findPresetByName(styleName) || App.sketchStyles[0] || App.defaultSketchStyles[0];
        return normalizeStyleValues(preset);
    }

    function ensureLayerStyle(layer) {
        if (!layer) return normalizeStyleValues(App.sketchStyles[0]);
        if (!layer.style || typeof layer.style !== 'object') {
            layer.style = buildLayerStyle(layer.styleName);
        } else {
            // Ensure newer properties like fidelity/pathRandomness/fxRunner exist on restored layers
            if (layer.style.fidelity === undefined) layer.style.fidelity = 100;
            if (layer.style.pathRandomness === undefined) layer.style.pathRandomness = 0;
            if (!layer.style.fxRunner || typeof layer.style.fxRunner !== 'object') {
                layer.style.fxRunner = getDefaultFxRunner();
            } else {
                layer.style.fxRunner = normalizeFxRunner(layer.style.fxRunner);
            }
            if (!layer.style.motion || typeof layer.style.motion !== 'object') {
                layer.style.motion = getDefaultLayerMotion();
            } else {
                layer.style.motion = normalizeLayerMotion(layer.style.motion);
            }
        }
        return layer.style;
    }

    function getActiveLayerStyle() {
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        if (!layer) return normalizeStyleValues(App.sketchStyles[0]);
        return ensureLayerStyle(layer);
    }

    function ensureCustomDefaults(style) {
        if (!style || isBuiltinStyle(style)) return;
        const normalized = normalizeStyleValues(style);
        Object.assign(style, normalized);
        if (!style._defaults || typeof style._defaults !== 'object') {
            style._defaults = App.utils.deepCopy(normalized);
        }
    }

    function ensureAllCustomDefaults() {
        App.sketchStyles.forEach((s) => {
            if (!s.fxRunner) s.fxRunner = getDefaultFxRunner();
            if (!s.motion) s.motion = getDefaultLayerMotion();
            if (s.fidelity === undefined) s.fidelity = 100;
            if (s.pathRandomness === undefined) s.pathRandomness = 0;
            ensureCustomDefaults(s);
        });
    }

    function layerMotionMatches(a, b) {
        const ma = normalizeLayerMotion(a);
        const mb = normalizeLayerMotion(b);
        return ma.preset === mb.preset
            && ma.amount === mb.amount
            && ma.phase === mb.phase
            && ma.pivot === mb.pivot
            && ma.cycles === mb.cycles
            && ma.reverse === mb.reverse;
    }

    function fxRunnerMatches(a, b) {
        const fa = normalizeFxRunner(a);
        const fb = normalizeFxRunner(b);
        return fa.enabled === fb.enabled
            && fa.direction === fb.direction
            && fa.offMode === fb.offMode
            && fa.startPos === fb.startPos
            && fa.fxLength === fb.fxLength
            && fa.speed === fb.speed
            && fa.loop === fb.loop
            && fa.loopSpace === fb.loopSpace
            && fa.randomize === fb.randomize
            && fa.stagger === fb.stagger;
    }

    function styleValuesMatch(a, b) {
        if (!a || !b) return false;
        for (const config of styleParamConfigs) {
            const va = a[config.prop] ?? config.fallback ?? 0;
            const vb = b[config.prop] ?? config.fallback ?? 0;
            if (Math.abs(Number(va) - Number(vb)) >= 0.001) return false;
        }
        if ((a.lineCap ?? 'round') !== (b.lineCap ?? 'round')) return false;
        if (Boolean(a.smoothCurve) !== Boolean(b.smoothCurve)) return false;
        if ((a.fillPattern ?? 'solid') !== (b.fillPattern ?? 'solid')) return false;
        if ((a.fillOffsetX ?? 0) !== (b.fillOffsetX ?? 0) || (a.fillOffsetY ?? 0) !== (b.fillOffsetY ?? 0)) return false;
        if ((a.patternSpacing ?? 10) !== (b.patternSpacing ?? 10) || (a.patternAngle ?? 45) !== (b.patternAngle ?? 45)) return false;
        if ((a.patternSize ?? 48) !== (b.patternSize ?? 48) || (a.patternBaseTint ?? 0) !== (b.patternBaseTint ?? 0)) return false;
        if (Boolean(a.patternShimmer) !== Boolean(b.patternShimmer)) return false;
        if ((a.chromaticColorA || '#ff2457').toLowerCase() !== (b.chromaticColorA || '#ff2457').toLowerCase()) return false;
        if ((a.chromaticColorB || '#00e5ff').toLowerCase() !== (b.chromaticColorB || '#00e5ff').toLowerCase()) return false;
        if (Boolean(a.chromaticPrintMode) !== Boolean(b.chromaticPrintMode)) return false;
        if ((a.cutoutWidth ?? 0) !== (b.cutoutWidth ?? 0) || (a.cutoutColor || '#ffffff').toLowerCase() !== (b.cutoutColor || '#ffffff').toLowerCase()) return false;
        if ((a.shadowX ?? 0) !== (b.shadowX ?? 0) || (a.shadowY ?? 0) !== (b.shadowY ?? 0) || (a.shadowBlur ?? 0) !== (b.shadowBlur ?? 0)) return false;
        if ((a.shadowColor || '#000000').toLowerCase() !== (b.shadowColor || '#000000').toLowerCase()) return false;
        if (Math.abs((a.shadowAlpha ?? 0.35) - (b.shadowAlpha ?? 0.35)) >= 0.01) return false;
        if ((a.pixelSize ?? 1) !== (b.pixelSize ?? 1) || Boolean(a.bayerDither) !== Boolean(b.bayerDither) || Boolean(a.ditherMono) !== Boolean(b.ditherMono)) return false;
        if ((a.ditherThreshold ?? 128) !== (b.ditherThreshold ?? 128)) return false;
        if (!fxRunnerMatches(a.fxRunner, b.fxRunner)) return false;
        if (!layerMotionMatches(a.motion, b.motion)) return false;
        return true;
    }

    function layerMatchesPreset(layer) {
        if (!layer) return true;
        const preset = findPresetByName(layer.styleName);
        if (!preset) return false;
        return styleValuesMatch(ensureLayerStyle(layer), normalizeStyleValues(preset));
    }

    function createParamResetButton(title, onReset) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'param-reset-btn is-default';
        btn.innerHTML = RESET_ICON_SVG;
        btn.title = title;
        btn.setAttribute('aria-label', title);
        btn.addEventListener('click', () => {
            if (!App.state.isAnimating) onReset();
        });
        return btn;
    }

    function onActiveLayerStyleMutated() {
        updateLayerStyleHeader();
        updateParamResetButtons();
        updateDeleteButtonStyle();
        if (App.layers?.refreshLayerMetaBadges) {
            App.layers.refreshLayerMetaBadges();
        }
        syncExtraStyleControlsUI();
        App.animation.refreshStylePreviewIfActive();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function attachPerParamResetButtons() {
        if (paramResetEntries.length > 0) return;
        const d = App.dom;

        // 1. Per-layer style range+number parameters
        styleParamConfigs.forEach((config) => {
            const container = config.number?.closest('.range-container');
            if (!container) return;
            const btn = createParamResetButton(`Reset ${config.prop} to preset default`, () => {
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const beforeState = captureLayerStyleSnapshot(layer);
                const style = ensureLayerStyle(layer);
                const basePreset = normalizeStyleValues(getBasePresetForLayer(layer));
                const defVal = basePreset[config.prop] ?? config.fallback ?? 0;
                if (config.prop === 'offsetMin' && defVal > style.offsetMax) style.offsetMax = defVal;
                if (config.prop === 'offsetMax' && defVal < style.offsetMin) style.offsetMin = defVal;
                if (config.prop === 'thicknessVarMin' && defVal > style.thicknessVarMax) style.thicknessVarMax = defVal;
                if (config.prop === 'thicknessVarMax' && defVal < style.thicknessVarMin) style.thicknessVarMin = defVal;
                if (config.prop === 'rotationVarMin' && defVal > style.rotationVarMax) style.rotationVarMax = defVal;
                if (config.prop === 'rotationVarMax' && defVal < style.rotationVarMin) style.rotationVarMin = defVal;
                style[config.prop] = formatParamValue(config, parseFloat(defVal));
                commitLayerStyleHistory(layer, beforeState);
                displayActiveLayerStyle();
                onActiveLayerStyleMutated();
            });
            container.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => {
                    const layer = App.layers.getActiveLayer();
                    if (!layer) return true;
                    const style = ensureLayerStyle(layer);
                    const basePreset = normalizeStyleValues(getBasePresetForLayer(layer));
                    const defVal = formatParamValue(config, parseFloat(basePreset[config.prop] ?? config.fallback ?? 0));
                    const curVal = formatParamValue(config, parseFloat(style[config.prop] ?? config.fallback ?? 0));
                    return curVal === defVal;
                }
            });
        });

        // 2. Line Cap select
        if (d.lineCapSelect) {
            const wrap = document.createElement('div');
            wrap.className = 'control-with-reset';
            d.lineCapSelect.parentNode.insertBefore(wrap, d.lineCapSelect);
            wrap.appendChild(d.lineCapSelect);
            const btn = createParamResetButton('Reset line cap to preset default', () => {
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const beforeState = captureLayerStyleSnapshot(layer);
                const style = ensureLayerStyle(layer);
                style.lineCap = getBasePresetForLayer(layer).lineCap ?? 'round';
                commitLayerStyleHistory(layer, beforeState);
                displayActiveLayerStyle();
                onActiveLayerStyleMutated();
            });
            wrap.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => {
                    const layer = App.layers.getActiveLayer();
                    if (!layer) return true;
                    return (ensureLayerStyle(layer).lineCap ?? 'round') === (getBasePresetForLayer(layer).lineCap ?? 'round');
                }
            });
        }

        // 3. Smooth joins toggle
        if (d.smoothCurveInput) {
            const toggleRow = d.smoothCurveInput.closest('.toggle-row-control');
            if (toggleRow) {
                const wrap = document.createElement('div');
                wrap.className = 'control-with-reset';
                toggleRow.parentNode.insertBefore(wrap, toggleRow);
                wrap.appendChild(toggleRow);
                const btn = createParamResetButton('Reset smooth joins to preset default', () => {
                    const layer = App.layers.getActiveLayer();
                    if (!layer) return;
                    const beforeState = captureLayerStyleSnapshot(layer);
                    ensureLayerStyle(layer).smoothCurve = Boolean(getBasePresetForLayer(layer).smoothCurve);
                    commitLayerStyleHistory(layer, beforeState);
                    displayActiveLayerStyle();
                    onActiveLayerStyleMutated();
                });
                wrap.appendChild(btn);
                paramResetEntries.push({
                    btn,
                    isDefault: () => {
                        const layer = App.layers.getActiveLayer();
                        if (!layer) return true;
                        return Boolean(ensureLayerStyle(layer).smoothCurve) === Boolean(getBasePresetForLayer(layer).smoothCurve);
                    }
                });
            }
        }

        // 4. Global Timeline Loop parameters (All Layers: FPS, Loop frames, Boil seed)
        const globalSpecs = [
            { label: 'Animation FPS', el: d.fpsNumberInput, range: d.fpsInput, def: GLOBAL_TIMING_DEFAULTS.fps, getCur: () => App.state.currentAnimationFPS },
            { label: 'Loop frames', el: d.loopFramesNumberInput, range: d.loopFramesInput, def: GLOBAL_TIMING_DEFAULTS.loopFrames, getCur: () => App.state.loopFrames },
            { label: 'Boil seed', el: d.boilSeedInput, range: d.boilSeedInput, def: GLOBAL_TIMING_DEFAULTS.boilSeed, getCur: () => App.state.boilSeed }
        ];
        globalSpecs.forEach((spec) => {
            const container = spec.el?.closest('.range-container');
            if (!container) return;
            const btn = createParamResetButton(`Reset ${spec.label} to default (${spec.def})`, () => {
                spec.range.value = spec.def;
                spec.range.dispatchEvent(new Event('input'));
                updateParamResetButtons();
            });
            container.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => spec.getCur() === spec.def
            });
        });

        // 5. Per-layer FX Runner sub-group parameters (reset against base preset's fxRunner!)
        const fxRangeSpecs = [
            { label: 'Start pos %', key: 'startPos', el: d.fxRunnerStartPosNumberInput, range: d.fxRunnerStartPosInput },
            { label: 'FX length %', key: 'fxLength', el: d.fxRunnerLengthNumberInput, range: d.fxRunnerLengthInput },
            { label: 'Speed %', key: 'speed', el: d.fxRunnerSpeedNumberInput, range: d.fxRunnerSpeedInput },
            { label: 'Loop space %', key: 'loopSpace', el: d.fxRunnerSpaceNumberInput, range: d.fxRunnerSpaceInput, isExtraLocked: () => !getActiveLayerStyle().fxRunner.loop },
            { label: 'Randomize %', key: 'randomize', el: d.fxRunnerRandomNumberInput, range: d.fxRunnerRandomInput },
            { label: 'Stroke stagger %', key: 'stagger', el: d.fxRunnerStaggerNumberInput, range: d.fxRunnerStaggerInput }
        ];
        fxRangeSpecs.forEach((spec) => {
            const container = spec.el?.closest('.range-container');
            if (!container) return;
            const btn = createParamResetButton(`Reset ${spec.label} to preset default`, () => {
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const beforeState = captureLayerStyleSnapshot(layer);
                const defFx = normalizeFxRunner(getBasePresetForLayer(layer).fxRunner);
                const style = ensureLayerStyle(layer);
                style.fxRunner[spec.key] = defFx[spec.key];
                commitLayerStyleHistory(layer, beforeState);
                syncFxRunnerUI();
                onActiveLayerStyleMutated();
            });
            container.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => {
                    const layer = App.layers.getActiveLayer();
                    if (!layer) return true;
                    const curFx = normalizeFxRunner(ensureLayerStyle(layer).fxRunner);
                    const defFx = normalizeFxRunner(getBasePresetForLayer(layer).fxRunner);
                    return curFx[spec.key] === defFx[spec.key];
                },
                isExtraLocked: spec.isExtraLocked
            });
        });
    }

    function syncCanvasTextureUI() {
        const d = App.dom;
        const tex = App.state.canvasTexture || { type: 'none', intensity: 35 };
        if (d.canvasTextureSelect) d.canvasTextureSelect.value = tex.type || 'none';
        if (d.canvasTextureIntensityRow) {
            d.canvasTextureIntensityRow.style.display = tex.type && tex.type !== 'none' ? '' : 'none';
        }
        if (d.canvasTextureIntensityInput) d.canvasTextureIntensityInput.value = String(tex.intensity ?? 35);
        if (d.canvasTextureIntensityNumberInput) d.canvasTextureIntensityNumberInput.value = String(tex.intensity ?? 35);
    }

    function updateTimelineSummary() {
        const el = App.dom.timelineSummaryReadout;
        if (!el) return;
        const fps = App.state.currentAnimationFPS || 6;
        const frames = App.state.loopFrames || 4;
        const texType = App.state.canvasTexture?.type || 'none';
        const texLabels = { washi: 'Washi', watercolor: 'Paper', newsprint: 'Newsprint', scanlines: 'CRT' };
        el.textContent = texLabels[texType]
            ? `${fps} FPS · ${frames}f · ${texLabels[texType]}`
            : `${fps} FPS · ${frames}f`;
    }

    function syncExtraStyleControlsUI(styleOverride = null) {
        const d = App.dom;
        const curStyle = styleOverride || getActiveLayerStyle();
        if (d.chromaticOptionsRow) d.chromaticOptionsRow.style.display = (curStyle.chromatic ?? 0) > 0 ? 'flex' : 'none';
        if (d.chromaticColorAInput) d.chromaticColorAInput.value = curStyle.chromaticColorA || '#ff2457';
        if (d.chromaticColorBInput) d.chromaticColorBInput.value = curStyle.chromaticColorB || '#00e5ff';
        if (d.chromaticPrintModeInput) d.chromaticPrintModeInput.checked = Boolean(curStyle.chromaticPrintMode);
        if (d.fillPatternSelect) d.fillPatternSelect.value = curStyle.fillPattern || 'solid';
        if (d.patternShimmerInput) d.patternShimmerInput.checked = Boolean(curStyle.patternShimmer);
        if (d.cutoutColorInput) d.cutoutColorInput.value = curStyle.cutoutColor || '#ffffff';
        if (d.shadowColorInput) d.shadowColorInput.value = curStyle.shadowColor || '#000000';
        if (d.bayerDitherInput) d.bayerDitherInput.checked = Boolean(curStyle.bayerDither);
        if (d.ditherMonoInput) d.ditherMonoInput.checked = Boolean(curStyle.ditherMono);
        if (d.fillPatternActiveDot) {
            d.fillPatternActiveDot.classList.toggle('is-active', (curStyle.fillPattern || 'solid') !== 'solid' || (curStyle.fillOffsetX ?? 0) !== 0 || (curStyle.fillOffsetY ?? 0) !== 0);
        }
        if (d.cutoutShadowActiveDot) {
            const hasCS = (curStyle.cutoutWidth ?? 0) > 0 || ((curStyle.shadowAlpha ?? 0.35) > 0.01 && ((curStyle.shadowBlur ?? 0) > 0 || (curStyle.shadowX ?? 0) !== 0 || (curStyle.shadowY ?? 0) !== 0));
            d.cutoutShadowActiveDot.classList.toggle('is-active', hasCS);
        }
        if (d.retroDitherActiveDot) {
            d.retroDitherActiveDot.classList.toggle('is-active', (curStyle.pixelSize ?? 1) > 1 || Boolean(curStyle.bayerDither));
        }
    }

    function updateLayerStyleHeader() {
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        if (App.dom.activeLayerStyleBadge) {
            App.dom.activeLayerStyleBadge.textContent = layer ? layer.name : 'No Layer';
        }
        if (App.dom.layerStyleModifiedBadge) {
            const modified = Boolean(layer && !layerMatchesPreset(layer));
            App.dom.layerStyleModifiedBadge.style.display = modified ? 'inline-flex' : 'none';
        }
    }

    function syncFxRunnerUI() {
        const d = App.dom;
        const style = getActiveLayerStyle();
        const fx = normalizeFxRunner(style.fxRunner);
        const enabled = Boolean(fx.enabled);
        if (d.fxRunnerEnabledInput) d.fxRunnerEnabledInput.checked = enabled;
        if (d.fxRunnerCard) d.fxRunnerCard.classList.toggle('is-enabled', enabled);
        if (d.fxRunnerOptions) {
            d.fxRunnerOptions.dataset.open = String(enabled);
            d.fxRunnerOptions.setAttribute('aria-hidden', String(!enabled));
        }
        if (d.fxRunnerDirectionSelect) d.fxRunnerDirectionSelect.value = fx.direction || 'start-end';
        if (d.fxRunnerOffModeSelect) d.fxRunnerOffModeSelect.value = fx.offMode || 'hide';
        if (d.fxRunnerStartPosInput) d.fxRunnerStartPosInput.value = fx.startPos;
        if (d.fxRunnerStartPosNumberInput) d.fxRunnerStartPosNumberInput.value = fx.startPos;
        if (d.fxRunnerLengthInput) d.fxRunnerLengthInput.value = fx.fxLength;
        if (d.fxRunnerLengthNumberInput) d.fxRunnerLengthNumberInput.value = fx.fxLength;
        if (d.fxRunnerSpeedInput) d.fxRunnerSpeedInput.value = fx.speed;
        if (d.fxRunnerSpeedNumberInput) d.fxRunnerSpeedNumberInput.value = fx.speed;
        if (d.fxRunnerLoopInput) d.fxRunnerLoopInput.checked = Boolean(fx.loop);
        if (d.fxRunnerSpaceInput) d.fxRunnerSpaceInput.value = fx.loopSpace;
        if (d.fxRunnerSpaceNumberInput) d.fxRunnerSpaceNumberInput.value = fx.loopSpace;
        if (d.fxRunnerRandomInput) d.fxRunnerRandomInput.value = fx.randomize;
        if (d.fxRunnerRandomNumberInput) d.fxRunnerRandomNumberInput.value = fx.randomize;
        if (d.fxRunnerStaggerInput) d.fxRunnerStaggerInput.value = fx.stagger;
        if (d.fxRunnerStaggerNumberInput) d.fxRunnerStaggerNumberInput.value = fx.stagger;

        const spaceLocked = App.state.isAnimating || !fx.loop;
        if (d.fxRunnerSpaceRow) d.fxRunnerSpaceRow.classList.toggle('is-dimmed', !fx.loop);
        if (d.fxRunnerSpaceInput) d.fxRunnerSpaceInput.disabled = spaceLocked;
        if (d.fxRunnerSpaceNumberInput) d.fxRunnerSpaceNumberInput.disabled = spaceLocked;
        updateParamResetButtons();
    }

    function syncLayerMotionUI() {
        const d = App.dom;
        const style = getActiveLayerStyle();
        const m = normalizeLayerMotion(style.motion);
        const active = m.preset !== 'none';
        if (d.layerMotionPresetSelect) d.layerMotionPresetSelect.value = m.preset;
        if (d.layerMotionCard) d.layerMotionCard.classList.toggle('is-enabled', active);
        if (d.layerMotionOptions) {
            d.layerMotionOptions.dataset.open = String(active);
            d.layerMotionOptions.setAttribute('aria-hidden', String(!active));
        }
        if (d.layerMotionAmountLabel) {
            const labelMap = {
                float: 'Distance px',
                sway: 'Angle °',
                pulse: 'Scale %',
                spin: 'Amount',
                orbit: 'Radius px'
            };
            d.layerMotionAmountLabel.textContent = labelMap[m.preset] || 'Amount';
        }
        if (d.layerMotionAmountRow) {
            d.layerMotionAmountRow.style.display = m.preset === 'spin' ? 'none' : '';
        }
        if (d.layerMotionAmountInput) d.layerMotionAmountInput.value = m.amount;
        if (d.layerMotionAmountNumberInput) d.layerMotionAmountNumberInput.value = m.amount;
        if (d.layerMotionPhaseInput) d.layerMotionPhaseInput.value = m.phase;
        if (d.layerMotionPhaseNumberInput) d.layerMotionPhaseNumberInput.value = m.phase;
        if (d.layerMotionCyclesInput) d.layerMotionCyclesInput.value = m.cycles;
        if (d.layerMotionCyclesNumberInput) d.layerMotionCyclesNumberInput.value = m.cycles;
        if (d.layerMotionPivotSelect) d.layerMotionPivotSelect.value = m.pivot;
        if (d.layerMotionReverseRow) {
            const showRev = m.preset === 'spin' || m.preset === 'orbit' || m.preset === 'sway';
            d.layerMotionReverseRow.style.display = showRev ? '' : 'none';
        }
        if (d.layerMotionReverseInput) d.layerMotionReverseInput.checked = Boolean(m.reverse);
        updateParamResetButtons();
    }

    function updateParamResetButtons(globallyDisabled = false) {
        const animLocked = globallyDisabled || App.state.isAnimating;
        paramResetEntries.forEach(({ btn, isDefault, isExtraLocked }) => {
            const atDefault = isDefault();
            const extraLock = isExtraLocked ? isExtraLocked() : false;
            btn.classList.toggle('is-default', atDefault);
            btn.disabled = animLocked || atDefault || extraLock;
        });
        updateSaveDefaultButtonState(animLocked);
    }

    function updateSaveDefaultButtonState(locked = false) {
        const btn = App.dom.saveStyleDefaultBtn;
        if (!btn) return;
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        const preset = layer ? findPresetByName(layer.styleName) : null;
        const isCustom = Boolean(preset && !isBuiltinStyle(preset));
        btn.style.display = isCustom ? 'inline-flex' : 'none';
        if (!isCustom) {
            btn.disabled = true;
            return;
        }
        const atPreset = layerMatchesPreset(layer);
        btn.disabled = locked || App.state.isAnimating || atPreset;
        btn.title = atPreset
            ? `"${preset.name}" already matches this layer's values`
            : `Update custom preset "${preset.name}" with this layer's current values`;
    }

    let pendingStyleHistorySession = null;

    function captureLayerStyleSnapshot(layer) {
        if (!layer) return null;
        return {
            styleName: layer.styleName,
            style: App.utils.deepCopy(ensureLayerStyle(layer))
        };
    }

    function commitLayerStyleHistory(layer, beforeState) {
        if (!layer || !beforeState) return;
        const afterState = captureLayerStyleSnapshot(layer);
        if (JSON.stringify(beforeState) !== JSON.stringify(afterState)) {
            App.history.saveLayerState('layer_style', layer.id, beforeState, afterState);
        }
    }

    function beginStyleHistorySession() {
        if (pendingStyleHistorySession) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;
        pendingStyleHistorySession = {
            layerId: layer.id,
            beforeState: captureLayerStyleSnapshot(layer)
        };
    }

    function endStyleHistorySession() {
        if (!pendingStyleHistorySession) return;
        const session = pendingStyleHistorySession;
        pendingStyleHistorySession = null;
        const layer = App.state.layers.find((l) => l.id === session.layerId);
        if (layer) {
            commitLayerStyleHistory(layer, session.beforeState);
        }
    }

    function applyStyleParamChange(config, rawValue, fromNumberInput = false) {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;
        const style = ensureLayerStyle(layer);

        if (fromNumberInput) {
            const trimmed = String(rawValue ?? '').trim();
            if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
                return;
            }
        }

        let numValue = config.isInt ? parseInt(rawValue, 10) : parseFloat(rawValue);
        if (isNaN(numValue)) numValue = config.fallback ?? 0;

        const rangeMin = parseFloat(config.range.min);
        const rangeMax = parseFloat(config.range.max);
        if (!isNaN(rangeMin)) numValue = Math.max(rangeMin, numValue);
        if (!isNaN(rangeMax)) numValue = Math.min(rangeMax, numValue);

        if (config.clamp) numValue = config.clamp(style, numValue);
        numValue = formatParamValue(config, numValue);

        const prevValue = style[config.prop];
        config.range.value = numValue;
        if (!fromNumberInput) {
            config.number.value = numValue;
        }

        if (numValue === prevValue) return;

        style[config.prop] = numValue;
        onActiveLayerStyleMutated();
    }

    function bindStyleParamControls() {
        const d = App.dom;
        attachPerParamResetButtons();

        styleParamConfigs.forEach((config) => {
            config.range.addEventListener('pointerdown', beginStyleHistorySession);
            config.range.addEventListener('focus', beginStyleHistorySession);
            config.range.addEventListener('input', (e) => {
                beginStyleHistorySession();
                applyStyleParamChange(config, e.target.value, false);
            });
            config.range.addEventListener('change', endStyleHistorySession);
            config.range.addEventListener('blur', endStyleHistorySession);

            config.number.addEventListener('focus', beginStyleHistorySession);
            config.number.addEventListener('input', (e) => {
                beginStyleHistorySession();
                applyStyleParamChange(config, e.target.value, true);
            });
            const commitNumber = () => {
                applyStyleParamChange(config, config.number.value, false);
                endStyleHistorySession();
            };
            config.number.addEventListener('change', commitNumber);
            config.number.addEventListener('blur', commitNumber);
        });

        d.lineCapSelect.addEventListener('change', (e) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            const beforeState = captureLayerStyleSnapshot(layer);
            ensureLayerStyle(layer).lineCap = e.target.value;
            commitLayerStyleHistory(layer, beforeState);
            onActiveLayerStyleMutated();
        });

        const mutateActiveStyleField = (mutator) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            const beforeState = captureLayerStyleSnapshot(layer);
            const style = ensureLayerStyle(layer);
            mutator(style);
            commitLayerStyleHistory(layer, beforeState);
            syncExtraStyleControlsUI();
            onActiveLayerStyleMutated();
        };
        if (d.chromaticColorAInput) d.chromaticColorAInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.chromaticColorA = e.target.value; }));
        if (d.chromaticColorBInput) d.chromaticColorBInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.chromaticColorB = e.target.value; }));
        if (d.chromaticPrintModeInput) d.chromaticPrintModeInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.chromaticPrintMode = e.target.checked; }));
        if (d.fillPatternSelect) d.fillPatternSelect.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.fillPattern = e.target.value; }));
        if (d.patternShimmerInput) d.patternShimmerInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.patternShimmer = e.target.checked; }));
        if (d.cutoutColorInput) d.cutoutColorInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.cutoutColor = e.target.value; }));
        if (d.shadowColorInput) d.shadowColorInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.shadowColor = e.target.value; }));
        if (d.bayerDitherInput) d.bayerDitherInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.bayerDither = e.target.checked; }));
        if (d.ditherMonoInput) d.ditherMonoInput.addEventListener('change', (e) => mutateActiveStyleField((s) => { s.ditherMono = e.target.checked; }));

        if (d.smoothCurveInput) {
            d.smoothCurveInput.addEventListener('change', (e) => {
                if (App.state.isAnimating) return;
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const beforeState = captureLayerStyleSnapshot(layer);
                ensureLayerStyle(layer).smoothCurve = e.target.checked;
                commitLayerStyleHistory(layer, beforeState);
                onActiveLayerStyleMutated();
            });
        }

        // Per-layer FX Runner controls
        const mutateActiveFx = (updater) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            const beforeState = captureLayerStyleSnapshot(layer);
            const style = ensureLayerStyle(layer);
            updater(style.fxRunner);
            commitLayerStyleHistory(layer, beforeState);
            syncFxRunnerUI();
            onActiveLayerStyleMutated();
        };

        if (d.fxRunnerEnabledInput) {
            d.fxRunnerEnabledInput.addEventListener('change', (e) => {
                mutateActiveFx((fx) => { fx.enabled = e.target.checked; });
            });
        }
        if (d.fxRunnerDirectionSelect) {
            d.fxRunnerDirectionSelect.addEventListener('change', (e) => {
                mutateActiveFx((fx) => { fx.direction = e.target.value; });
            });
        }
        if (d.fxRunnerOffModeSelect) {
            d.fxRunnerOffModeSelect.addEventListener('change', (e) => {
                mutateActiveFx((fx) => { fx.offMode = e.target.value; });
            });
        }
        if (d.fxRunnerLoopInput) {
            d.fxRunnerLoopInput.addEventListener('change', (e) => {
                mutateActiveFx((fx) => { fx.loop = e.target.checked; });
            });
        }

        const bindFxRange = (rangeEl, numEl, key) => {
            if (!rangeEl || !numEl) return;
            rangeEl.addEventListener('pointerdown', beginStyleHistorySession);
            rangeEl.addEventListener('focus', beginStyleHistorySession);
            numEl.addEventListener('focus', beginStyleHistorySession);
            bindGlobalRangeNumber(rangeEl, numEl, (v) => {
                if (App.state.isAnimating) return;
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                beginStyleHistorySession();
                const style = ensureLayerStyle(layer);
                if (style.fxRunner[key] === v) return;
                style.fxRunner[key] = v;
                onActiveLayerStyleMutated();
            }, endStyleHistorySession);
        };
        bindFxRange(d.fxRunnerStartPosInput, d.fxRunnerStartPosNumberInput, 'startPos');
        bindFxRange(d.fxRunnerLengthInput, d.fxRunnerLengthNumberInput, 'fxLength');
        bindFxRange(d.fxRunnerSpeedInput, d.fxRunnerSpeedNumberInput, 'speed');
        bindFxRange(d.fxRunnerSpaceInput, d.fxRunnerSpaceNumberInput, 'loopSpace');
        bindFxRange(d.fxRunnerRandomInput, d.fxRunnerRandomNumberInput, 'randomize');
        bindFxRange(d.fxRunnerStaggerInput, d.fxRunnerStaggerNumberInput, 'stagger');

        // Per-layer Loop Motion controls
        const mutateActiveMotion = (updater) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            const beforeState = captureLayerStyleSnapshot(layer);
            const style = ensureLayerStyle(layer);
            updater(style.motion);
            commitLayerStyleHistory(layer, beforeState);
            syncLayerMotionUI();
            onActiveLayerStyleMutated();
        };

        if (d.layerMotionPresetSelect) {
            d.layerMotionPresetSelect.addEventListener('change', (e) => {
                mutateActiveMotion((m) => {
                    m.preset = VALID_MOTION_PRESETS.has(e.target.value) ? e.target.value : 'none';
                    if (m.preset === 'sway' && m.pivot === 'layer') m.pivot = 'bottom';
                });
            });
        }
        if (d.layerMotionPivotSelect) {
            d.layerMotionPivotSelect.addEventListener('change', (e) => {
                mutateActiveMotion((m) => {
                    m.pivot = VALID_MOTION_PIVOTS.has(e.target.value) ? e.target.value : 'layer';
                });
            });
        }
        if (d.layerMotionReverseInput) {
            d.layerMotionReverseInput.addEventListener('change', (e) => {
                mutateActiveMotion((m) => { m.reverse = e.target.checked; });
            });
        }

        // Global Canvas Texture (All Layers)
        let texBeforeSession = null;
        const captureTexBefore = () => {
            if (!texBeforeSession) {
                texBeforeSession = App.utils.deepCopy(App.state.canvasTexture || { type: 'none', intensity: 35 });
            }
        };
        const commitTexHistory = () => {
            if (!texBeforeSession) return;
            const before = texBeforeSession;
            texBeforeSession = null;
            const after = App.utils.deepCopy(App.state.canvasTexture || { type: 'none', intensity: 35 });
            if (before.type !== after.type || before.intensity !== after.intensity) {
                App.history.saveLayerState('canvas_texture', null, before, after);
            }
        };
        if (d.canvasTextureSelect) {
            d.canvasTextureSelect.addEventListener('change', (e) => {
                if (App.state.isAnimating) return;
                const before = App.utils.deepCopy(App.state.canvasTexture || { type: 'none', intensity: 35 });
                const validTex = new Set(['none', 'washi', 'watercolor', 'newsprint', 'scanlines']);
                const nextType = validTex.has(e.target.value) ? e.target.value : 'none';
                App.state.canvasTexture = { type: nextType, intensity: before.intensity ?? 35 };
                App.history.saveLayerState('canvas_texture', null, before, App.utils.deepCopy(App.state.canvasTexture));
                syncCanvasTextureUI();
                updateTimelineSummary();
                App.animation.refreshStylePreviewIfActive();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            });
        }
        if (d.canvasTextureIntensityInput && d.canvasTextureIntensityNumberInput) {
            d.canvasTextureIntensityInput.addEventListener('pointerdown', captureTexBefore);
            d.canvasTextureIntensityInput.addEventListener('focus', captureTexBefore);
            d.canvasTextureIntensityNumberInput.addEventListener('focus', captureTexBefore);
            bindGlobalRangeNumber(d.canvasTextureIntensityInput, d.canvasTextureIntensityNumberInput, (v) => {
                if (App.state.isAnimating) return;
                captureTexBefore();
                if (!App.state.canvasTexture) App.state.canvasTexture = { type: 'none', intensity: 35 };
                App.state.canvasTexture.intensity = Math.max(5, Math.min(100, Math.round(v)));
                App.animation.refreshStylePreviewIfActive();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            }, commitTexHistory);
        }
        syncCanvasTextureUI();

        const bindMotionRange = (rangeEl, numEl, key, isInt = true) => {
            if (!rangeEl || !numEl) return;
            rangeEl.addEventListener('pointerdown', beginStyleHistorySession);
            rangeEl.addEventListener('focus', beginStyleHistorySession);
            numEl.addEventListener('focus', beginStyleHistorySession);
            bindGlobalRangeNumber(rangeEl, numEl, (v) => {
                if (App.state.isAnimating) return;
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                beginStyleHistorySession();
                const style = ensureLayerStyle(layer);
                const val = isInt ? Math.round(v) : v;
                if (style.motion[key] === val) return;
                style.motion[key] = val;
                onActiveLayerStyleMutated();
            }, endStyleHistorySession);
        };
        bindMotionRange(d.layerMotionAmountInput, d.layerMotionAmountNumberInput, 'amount', true);
        bindMotionRange(d.layerMotionPhaseInput, d.layerMotionPhaseNumberInput, 'phase', true);
        bindMotionRange(d.layerMotionCyclesInput, d.layerMotionCyclesNumberInput, 'cycles', true);
    }

    function bindGlobalRangeNumber(rangeEl, numberEl, onChange, onCommit = null) {
        const clampVal = (rawValue) => {
            const min = parseFloat(rangeEl.min);
            const max = parseFloat(rangeEl.max);
            let numValue = parseFloat(rawValue);
            if (isNaN(numValue)) numValue = min;
            return Math.min(max, Math.max(min, numValue));
        };
        rangeEl.addEventListener('input', (e) => {
            const v = clampVal(e.target.value);
            rangeEl.value = v;
            numberEl.value = v;
            onChange(v);
        });
        rangeEl.addEventListener('change', () => {
            if (onCommit) onCommit();
        });
        numberEl.addEventListener('input', (e) => {
            const trimmed = String(e.target.value ?? '').trim();
            if (trimmed === '' || trimmed === '-' || trimmed === '.') return;
            const parsed = parseFloat(trimmed);
            if (isNaN(parsed)) return;
            const v = clampVal(parsed);
            rangeEl.value = v;
            onChange(v);
        });
        const commitNum = () => {
            const v = clampVal(numberEl.value);
            rangeEl.value = v;
            numberEl.value = v;
            onChange(v);
            if (onCommit) onCommit();
        };
        numberEl.addEventListener('change', commitNum);
        numberEl.addEventListener('blur', commitNum);
    }

    function populateStyleSelector() {
        const { styleSelect } = App.dom;
        const previousSelectedIndex = styleSelect.selectedIndex;
        styleSelect.innerHTML = '';

        App.sketchStyles.forEach((style, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = style.name || `Style ${index + 1}`;
            styleSelect.appendChild(option);
        });

        if (previousSelectedIndex >= 0 && previousSelectedIndex < App.sketchStyles.length) {
            styleSelect.selectedIndex = previousSelectedIndex;
        } else if (App.sketchStyles.length > 0) {
            styleSelect.selectedIndex = 0;
        }
        updateDeleteButtonStyle();
    }

    // Displays the ACTIVE LAYER's independent style values in the inspector UI
    function displayActiveLayerStyle() {
        const { styleSelect, lineCapSelect, smoothCurveInput } = App.dom;
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        const style = layer ? ensureLayerStyle(layer) : normalizeStyleValues(App.sketchStyles[0]);

        styleParamConfigs.forEach((config) => {
            const rawValue = style[config.prop] ?? config.fallback ?? 0;
            const numValue = formatParamValue(config, parseFloat(rawValue));
            config.range.value = numValue;
            config.number.value = numValue;
        });

        lineCapSelect.value = style.lineCap ?? 'round';
        if (smoothCurveInput) smoothCurveInput.checked = Boolean(style.smoothCurve);
        syncExtraStyleControlsUI(style);

        if (layer && layer.styleName) {
            const matchIdx = App.sketchStyles.findIndex((s) => s.name === layer.styleName);
            if (matchIdx >= 0 && styleSelect.selectedIndex !== matchIdx) {
                styleSelect.value = String(matchIdx);
            }
        }

        syncFxRunnerUI();
        syncLayerMotionUI();
        updateLayerStyleHeader();
        updateDeleteButtonStyle();
        updateParamResetButtons();
    }

    // Applies a preset template's initial values to ONLY the active layer
    function applyPresetToActiveLayer(index, recordHistory = true) {
        if (App.state.isAnimating) return;
        if (index < 0 || index >= App.sketchStyles.length) return;
        const preset = App.sketchStyles[index];
        if (!preset) return;
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        if (!layer) return;

        const beforeState = {
            styleName: layer.styleName,
            style: App.utils.deepCopy(ensureLayerStyle(layer))
        };
        layer.styleName = preset.name;
        layer.style = normalizeStyleValues(preset);
        const afterState = {
            styleName: layer.styleName,
            style: App.utils.deepCopy(layer.style)
        };

        if (recordHistory) {
            App.history.saveLayerState('layer_style', layer.id, beforeState, afterState);
        } else if (App.persistence?.scheduleAutosave) {
            App.persistence.scheduleAutosave();
        }
        displayActiveLayerStyle();
        App.layers.populateLayerList();
        App.animation.refreshStylePreviewIfActive();
        if (recordHistory) {
            App.ui?.showToast?.(`Applied "${preset.name}" to ${layer.name}`);
        }
    }

    // Back-compat helper used by older callers/tests: syncs active layer UI
    function displayStyleForEditing(index) {
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        if (layer) {
            displayActiveLayerStyle();
            return;
        }
        if (index >= 0 && index < App.sketchStyles.length) {
            App.dom.styleSelect.value = String(index);
        }
        displayActiveLayerStyle();
    }

    let styleModalMode = null; // 'add' | 'rename'

    function saveStylesToStorage() {
        try {
            localStorage.setItem(App.constants.CUSTOM_STYLES_KEY, JSON.stringify(App.sketchStyles));
        } catch (err) {
            console.warn('Could not save styles to storage:', err.message);
        }
    }

    function loadStylesFromStorage() {
        try {
            const raw = localStorage.getItem(App.constants.CUSTOM_STYLES_KEY);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed) || parsed.length === 0) return false;
            const validated = [];
            const seenNames = new Set();
            parsed.forEach((s) => {
                if (!s || typeof s !== 'object' || typeof s.name !== 'string') return;
                const trimmed = s.name.trim();
                if (!trimmed) return;
                const key = trimmed.toLowerCase();
                if (seenNames.has(key)) return;
                seenNames.add(key);
                const builtin = App.defaultSketchStyles.find((d) => d.name.toLowerCase() === key);
                if (builtin) {
                    validated.push(App.utils.deepCopy(builtin));
                } else {
                    const copy = App.utils.deepCopy(s);
                    copy.name = trimmed;
                    validated.push(copy);
                }
            });
            if (validated.length === 0) return false;
            // Ensure all built-in factory presets remain available in order while preserving custom presets
            const builtins = [];
            const customs = [];
            validated.forEach((s) => {
                if (App.defaultSketchStyles.some((d) => d.name.toLowerCase() === s.name.toLowerCase())) {
                    builtins.push(s);
                } else {
                    customs.push(s);
                }
            });
            App.defaultSketchStyles.forEach((builtin) => {
                if (!seenNames.has(builtin.name.toLowerCase())) {
                    builtins.push(App.utils.deepCopy(builtin));
                    seenNames.add(builtin.name.toLowerCase());
                }
            });
            App.sketchStyles.length = 0;
            builtins.concat(customs).forEach((s) => App.sketchStyles.push(s));
            ensureAllCustomDefaults();
            return true;
        } catch (err) {
            console.warn('Could not load saved styles:', err.message);
            return false;
        }
    }

    function clearStyleNameError() {
        const { styleNameFieldWrap, styleNameInput, styleNameErrorMsg } = App.dom;
        if (styleNameFieldWrap) styleNameFieldWrap.classList.remove('is-error');
        if (styleNameInput) {
            styleNameInput.classList.remove('is-error', 'is-shaking');
            styleNameInput.removeAttribute('aria-invalid');
        }
        if (styleNameErrorMsg) styleNameErrorMsg.textContent = '';
    }

    function openStyleNameModal(mode, initialValue) {
        const d = App.dom;
        styleModalMode = mode;
        clearStyleNameError();
        d.styleNameModalTitle.textContent = mode === 'rename' ? 'Rename custom preset' : 'Save layer style as preset';
        d.styleNameSaveBtn.textContent = mode === 'rename' ? 'Rename' : 'Save preset';
        d.styleNameInput.value = initialValue;
        if (App.ui?.openModal) {
            App.ui.openModal(d.styleNameModal, d.styleNameOverlay, 'block');
        } else {
            d.styleNameOverlay.style.display = 'block';
            d.styleNameModal.style.display = 'block';
        }
        d.styleNameInput.focus();
        d.styleNameInput.select();
    }

    function hideStyleNameModal() {
        clearStyleNameError();
        if (App.ui?.closeModal) {
            App.ui.closeModal(App.dom.styleNameModal, App.dom.styleNameOverlay);
        } else {
            App.dom.styleNameOverlay.style.display = 'none';
            App.dom.styleNameModal.style.display = 'none';
        }
        styleModalMode = null;
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
    }

    function showStyleNameError(message) {
        const { styleNameFieldWrap, styleNameInput, styleNameErrorMsg } = App.dom;
        if (styleNameErrorMsg) styleNameErrorMsg.textContent = message;
        if (styleNameFieldWrap) styleNameFieldWrap.classList.add('is-error');
        if (styleNameInput) {
            styleNameInput.classList.add('is-error');
            styleNameInput.setAttribute('aria-invalid', 'true');
            styleNameInput.classList.remove('is-shaking');
            void styleNameInput.offsetWidth;
            styleNameInput.classList.add('is-shaking');
            setTimeout(() => styleNameInput.classList.remove('is-shaking'), 300);
            styleNameInput.focus();
        }
    }

    function commitStyleNameModal() {
        const newName = App.dom.styleNameInput.value.trim();
        if (!newName) {
            showStyleNameError('Enter a preset name.');
            return;
        }
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        const normName = newName.toLowerCase();
        const collidesWithExisting = App.sketchStyles.some(
            (s, idx) => s && typeof s.name === 'string' && s.name.trim().toLowerCase() === normName
                && !(styleModalMode === 'rename' && idx === selectedIndex)
        );
        const collidesWithBuiltin = App.defaultSketchStyles.some(
            (d) => d.name.toLowerCase() === normName
        );
        if (collidesWithExisting || collidesWithBuiltin) {
            showStyleNameError(`"${newName}" is already used by an existing preset.`);
            return;
        }
        clearStyleNameError();

        if (styleModalMode === 'rename') {
            if (selectedIndex >= 0 && selectedIndex < App.sketchStyles.length) {
                const target = App.sketchStyles[selectedIndex];
                if (!isBuiltinStyle(target)) {
                    const oldName = target.name;
                    target.name = newName;
                    App.state.layers.forEach((l) => {
                        if (l.styleName === oldName) l.styleName = newName;
                    });
                    populateStyleSelector();
                    App.dom.styleSelect.value = String(selectedIndex);
                    displayActiveLayerStyle();
                    App.layers.populateLayerList();
                }
            }
        } else if (styleModalMode === 'add') {
            // Save the active layer's current style (including its FX Runner!) as a new custom preset
            const activeStyle = getActiveLayerStyle();
            const values = normalizeStyleValues(activeStyle);
            const newStyle = {
                name: newName,
                ...values,
                _defaults: App.utils.deepCopy(values)
            };
            App.sketchStyles.push(newStyle);
            const newIndex = App.sketchStyles.length - 1;
            populateStyleSelector();
            App.dom.styleSelect.value = String(newIndex);
            const layer = App.layers.getActiveLayer();
            if (layer) {
                layer.styleName = newStyle.name;
                layer.style = App.utils.deepCopy(values);
            }
            displayActiveLayerStyle();
            App.layers.populateLayerList();
        }

        const committedMode = styleModalMode;
        hideStyleNameModal();
        updateDeleteButtonStyle();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
        if (committedMode === 'add') {
            App.ui?.showToast?.(`Saved preset "${newName}"`, 'success');
        } else if (committedMode === 'rename') {
            App.ui?.showToast?.(`Renamed preset to "${newName}"`, 'success');
        }
    }

    function addNewStyle() {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        const baseName = layer?.styleName || App.sketchStyles[0]?.name || 'Custom';
        openStyleNameModal('add', `${baseName} Custom`);
    }

    function renameSelectedStyle() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const target = App.sketchStyles[selectedIndex];
        if (isBuiltinStyle(target)) return;
        openStyleNameModal('rename', target.name || `Style ${selectedIndex + 1}`);
    }

    function randomizeSelectedStyle() {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;

        const beforeState = {
            styleName: layer.styleName,
            style: App.utils.deepCopy(ensureLayerStyle(layer))
        };
        const style = ensureLayerStyle(layer);

        const randInt = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
        const randFloat = (min, max, dec = 1) => Number((min + Math.random() * (max - min)).toFixed(dec));
        const chance = (p) => Math.random() < p;

        const offsetMin = randFloat(0, 2.5, 1);
        const offsetMax = Number((offsetMin + randFloat(0.4, 5.0, 1)).toFixed(1));
        const thickMin = randFloat(0, 3.5, 1);
        const thickMax = Number((thickMin + randFloat(0.5, 6.0, 1)).toFixed(1));
        const rotSpread = chance(0.65) ? randInt(1, 9) : 0;
        const lineCaps = ['round', 'square', 'point'];

        style.redraws = randInt(1, 5);
        style.redrawsRandomSeed = chance(0.55) ? randInt(5, 40) : 0;
        style.offsetMin = offsetMin;
        style.offsetMax = offsetMax;
        style.thicknessVarMin = thickMin;
        style.thicknessVarMax = thickMax;
        style.alpha = randFloat(0.38, 1.0, 2);
        style.lineCap = lineCaps[randInt(0, lineCaps.length - 1)];
        style.lineExtension = chance(0.65) ? randFloat(0.5, 4.5, 1) : 0;

        style.smoothCurve = chance(0.72);
        style.curveAmount = chance(0.75) ? randFloat(0.3, 6.0, 1) : 0;
        style.curveFrequency = randFloat(0.4, 3.5, 1);
        style.curvePhaseRandomness = randFloat(0.1, 1.0, 2);

        style.rotationVarMin = -rotSpread;
        style.rotationVarMax = rotSpread;
        style.rotationPosition = randInt(0, 100);
        style.rotationPositionRandomSeed = chance(0.5) ? randInt(5, 40) : 0;
        style.rotationRandomSeed = randInt(0, 90);

        style.taper = chance(0.7) ? randInt(15, 100) : 0;
        style.chisel = chance(0.45) ? randInt(25, 95) : 0;
        style.grain = chance(0.55) ? randInt(15, 100) : 0;
        style.breakup = chance(0.45) ? randInt(10, 50) : 0;
        style.splatter = chance(0.42) ? randInt(10, 90) : 0;

        const stylizedKeys = ['glow', 'chromatic', 'wash', 'stipple'];
        stylizedKeys.forEach((k) => { style[k] = 0; });
        const featuredCount = chance(0.2) ? 0 : (chance(0.6) ? 1 : 2);
        const shuffled = stylizedKeys.slice().sort(() => Math.random() - 0.5);
        for (let i = 0; i < featuredCount; i++) {
            const key = shuffled[i];
            style[key] = i === 0 ? randInt(40, 100) : randInt(18, 65);
        }

        App.history.saveLayerState('layer_style', layer.id, beforeState, {
            styleName: layer.styleName,
            style: App.utils.deepCopy(style)
        });
        displayActiveLayerStyle();
        onActiveLayerStyleMutated();
        App.ui?.showToast?.(`Randomized ${layer.name} FX`);
    }

    // Updates a custom preset template with the active layer's current values (for future reuse)
    function saveSelectedStyleDefault() {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;
        const preset = findPresetByName(layer.styleName);
        if (!preset || isBuiltinStyle(preset)) return;

        const values = normalizeStyleValues(ensureLayerStyle(layer));
        Object.assign(preset, values);
        preset._defaults = App.utils.deepCopy(values);

        syncExtraStyleControlsUI(values);
        updateLayerStyleHeader();
        updateDeleteButtonStyle();
        updateParamResetButtons();
        if (App.layers?.refreshLayerMetaBadges) App.layers.refreshLayerMetaBadges();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
        App.ui?.showToast?.(`Updated preset "${preset.name}"`, 'success');
    }

    // Resets ONLY the active layer's style back to its base preset template values
    function resetSelectedStyle() {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;
        const basePreset = getBasePresetForLayer(layer);
        if (!basePreset) return;

        const beforeState = {
            styleName: layer.styleName,
            style: App.utils.deepCopy(ensureLayerStyle(layer))
        };
        layer.style = normalizeStyleValues(basePreset);
        App.history.saveLayerState('layer_style', layer.id, beforeState, {
            styleName: layer.styleName,
            style: App.utils.deepCopy(layer.style)
        });
        displayActiveLayerStyle();
        onActiveLayerStyleMutated();
        App.ui?.showToast?.(`Reset ${layer.name} to "${basePreset.name}"`);
    }

    function deleteSelectedStyle() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const target = App.sketchStyles[selectedIndex];
        if (!target || isBuiltinStyle(target) || App.sketchStyles.length <= 1) return;

        const deletedName = target.name;
        App.sketchStyles.splice(selectedIndex, 1);
        const fallbackName = App.sketchStyles[0]?.name || 'Ink Pen';

        // Existing layers KEEP their independent layer.style values — only update missing base name!
        App.state.layers.forEach((l) => {
            if (l.styleName === deletedName) {
                ensureLayerStyle(l);
                l.styleName = fallbackName;
            }
        });

        populateStyleSelector();
        displayActiveLayerStyle();
        App.layers.populateLayerList();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
        App.ui?.showToast?.(`Deleted preset "${deletedName}"`, 'amber');
    }

    function updateDeleteButtonStyle() {
        const disabled = App.state.isAnimating;
        const layer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        const preset = layer ? findPresetByName(layer.styleName) : App.sketchStyles[parseInt(App.dom.styleSelect.value, 10)];
        const builtin = isBuiltinStyle(preset);
        const matchesPreset = layer ? layerMatchesPreset(layer) : true;

        if (App.dom.deleteStyleBtn) {
            App.dom.deleteStyleBtn.disabled = App.sketchStyles.length <= 1 || disabled || builtin;
            App.dom.deleteStyleBtn.title = builtin
                ? 'Built-in presets cannot be deleted'
                : `Delete custom preset "${preset?.name || ''}"`;
        }
        if (App.dom.renameStyleBtn) {
            App.dom.renameStyleBtn.disabled = disabled || !preset || builtin;
            App.dom.renameStyleBtn.title = builtin
                ? 'Built-in presets cannot be renamed (click + to save a custom copy)'
                : `Rename custom preset "${preset?.name || ''}"`;
        }
        if (App.dom.resetStyleBtn) {
            App.dom.resetStyleBtn.disabled = disabled || !layer || matchesPreset;
            App.dom.resetStyleBtn.title = matchesPreset
                ? `Active layer already matches "${preset?.name || 'preset'}"`
                : `Reset "${layer?.name || 'layer'}" back to "${preset?.name || 'preset'}" values`;
        }
        updateSaveDefaultButtonState(disabled);
    }

    App.styleEditor = {
        populateStyleSelector,
        bindStyleParamControls,
        bindGlobalRangeNumber,
        displayStyleForEditing,
        displayActiveLayerStyle,
        applyPresetToActiveLayer,
        buildLayerStyle,
        ensureLayerStyle,
        getActiveLayerStyle,
        normalizeStyleValues,
        normalizeFxRunner,
        getDefaultFxRunner,
        normalizeLayerMotion,
        getDefaultLayerMotion,
        syncLayerMotionUI,
        LAYER_MOTION_DEFAULTS,
        layerMatchesPreset,
        isBuiltinStyleName,
        saveStylesToStorage,
        loadStylesFromStorage,
        ensureAllCustomDefaults,
        hideStyleNameModal,
        clearStyleNameError,
        commitStyleNameModal,
        addNewStyle,
        renameSelectedStyle,
        saveSelectedStyleDefault,
        randomizeSelectedStyle,
        resetSelectedStyle,
        deleteSelectedStyle,
        updateDeleteButtonStyle,
        updateParamResetButtons,
        updateLayerStyleHeader,
        updateTimelineSummary,
        syncCanvasTextureUI,
        syncFxRunnerUI,
        FX_RUNNER_DEFAULTS
    };
})(window.DrawApp = window.DrawApp || {});
