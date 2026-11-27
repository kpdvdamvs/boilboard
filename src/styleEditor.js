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
            { prop: 'stipple', range: d.stippleRangeInput, number: d.stippleInput, isInt: true, fallback: 0 }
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

    function getDefaultFxRunner() {
        return { ...FX_RUNNER_DEFAULTS };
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
            if (s.fidelity === undefined) s.fidelity = 100;
            if (s.pathRandomness === undefined) s.pathRandomness = 0;
            ensureCustomDefaults(s);
        });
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
        if (!fxRunnerMatches(a.fxRunner, b.fxRunner)) return false;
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
                const style = ensureLayerStyle(layer);
                style.lineCap = getBasePresetForLayer(layer).lineCap ?? 'round';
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
                    ensureLayerStyle(layer).smoothCurve = Boolean(getBasePresetForLayer(layer).smoothCurve);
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
                const defFx = normalizeFxRunner(getBasePresetForLayer(layer).fxRunner);
                spec.range.value = defFx[spec.key];
                spec.range.dispatchEvent(new Event('input'));
                updateParamResetButtons();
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

    function updateTimelineSummary() {
        const el = App.dom.timelineSummaryReadout;
        if (!el) return;
        const fps = App.state.currentAnimationFPS || 6;
        const frames = App.state.loopFrames || 4;
        el.textContent = `${fps} FPS · ${frames}f`;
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

    function applyStyleParamChange(config, rawValue) {
        if (App.state.isAnimating) return;
        const layer = App.layers.getActiveLayer();
        if (!layer) return;
        const style = ensureLayerStyle(layer);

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
        config.number.value = numValue;

        if (numValue === prevValue) return;

        style[config.prop] = numValue;
        onActiveLayerStyleMutated();
    }

    function bindStyleParamControls() {
        const d = App.dom;
        attachPerParamResetButtons();

        styleParamConfigs.forEach((config) => {
            config.range.addEventListener('input', (e) => applyStyleParamChange(config, e.target.value));
            config.number.addEventListener('input', (e) => applyStyleParamChange(config, e.target.value));
        });

        d.lineCapSelect.addEventListener('change', (e) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            ensureLayerStyle(layer).lineCap = e.target.value;
            onActiveLayerStyleMutated();
        });

        if (d.smoothCurveInput) {
            d.smoothCurveInput.addEventListener('change', (e) => {
                if (App.state.isAnimating) return;
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                ensureLayerStyle(layer).smoothCurve = e.target.checked;
                onActiveLayerStyleMutated();
            });
        }

        // Per-layer FX Runner controls
        const mutateActiveFx = (updater) => {
            if (App.state.isAnimating) return;
            const layer = App.layers.getActiveLayer();
            if (!layer) return;
            const style = ensureLayerStyle(layer);
            updater(style.fxRunner);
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
            bindGlobalRangeNumber(rangeEl, numEl, (v) => {
                if (App.state.isAnimating) return;
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const style = ensureLayerStyle(layer);
                if (style.fxRunner[key] === v) return;
                style.fxRunner[key] = v;
                onActiveLayerStyleMutated();
            });
        };
        bindFxRange(d.fxRunnerStartPosInput, d.fxRunnerStartPosNumberInput, 'startPos');
        bindFxRange(d.fxRunnerLengthInput, d.fxRunnerLengthNumberInput, 'fxLength');
        bindFxRange(d.fxRunnerSpeedInput, d.fxRunnerSpeedNumberInput, 'speed');
        bindFxRange(d.fxRunnerSpaceInput, d.fxRunnerSpaceNumberInput, 'loopSpace');
        bindFxRange(d.fxRunnerRandomInput, d.fxRunnerRandomNumberInput, 'randomize');
        bindFxRange(d.fxRunnerStaggerInput, d.fxRunnerStaggerNumberInput, 'stagger');
    }

    function bindGlobalRangeNumber(rangeEl, numberEl, onChange) {
        const sync = (rawValue) => {
            const min = parseFloat(rangeEl.min);
            const max = parseFloat(rangeEl.max);
            let numValue = parseFloat(rawValue);
            if (isNaN(numValue)) numValue = min;
            numValue = Math.min(max, Math.max(min, numValue));
            rangeEl.value = numValue;
            numberEl.value = numValue;
            onChange(numValue);
        };
        rangeEl.addEventListener('input', (e) => sync(e.target.value));
        numberEl.addEventListener('input', (e) => sync(e.target.value));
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

        if (layer && layer.styleName) {
            const matchIdx = App.sketchStyles.findIndex((s) => s.name === layer.styleName);
            if (matchIdx >= 0 && styleSelect.selectedIndex !== matchIdx) {
                styleSelect.value = String(matchIdx);
            }
        }

        syncFxRunnerUI();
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
            App.sketchStyles.length = 0;
            parsed.forEach((s) => {
                // Keep factory built-in presets clean & authoritative
                const builtin = App.defaultSketchStyles.find((d) => d.name === s.name);
                if (builtin) {
                    App.sketchStyles.push(App.utils.deepCopy(builtin));
                } else {
                    App.sketchStyles.push(App.utils.deepCopy(s));
                }
            });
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

    function commitStyleNameModal() {
        const newName = App.dom.styleNameInput.value.trim();
        if (!newName) {
            const { styleNameFieldWrap, styleNameInput, styleNameErrorMsg } = App.dom;
            if (styleNameErrorMsg) styleNameErrorMsg.textContent = 'Enter a preset name.';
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
            return;
        }
        clearStyleNameError();
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);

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
        syncFxRunnerUI,
        FX_RUNNER_DEFAULTS
    };
})(window.DrawApp = window.DrawApp || {});
