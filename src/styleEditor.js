(function (App) {
    'use strict';

    function getStyleParamConfigs() {
        const d = App.dom;
        return [
            { prop: 'redraws', range: d.redrawsRangeInput, number: d.redrawsInput, isInt: true, fallback: 1 },
            { prop: 'redrawsRandomSeed', range: d.redrawsRandomSeedRangeInput, number: d.redrawsRandomSeedInput, isInt: true, fallback: 0 },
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
    const RESET_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
    const GLOBAL_DEFAULTS = {
        fps: 6,
        loopFrames: 4,
        boilSeed: 1,
        fidelity: 100,
        pathRandomness: 0,
        fxRunner: {
            enabled: false,
            direction: 'start-end',
            offMode: 'plain',
            startPos: 20,
            fxLength: 65,
            speed: 100,
            loop: true,
            loopSpace: 35,
            randomize: 0,
            stagger: 0
        }
    };
    const paramResetEntries = [];

    function extractStyleValues(style) {
        const clean = {};
        if (!style || typeof style !== 'object') return clean;
        Object.keys(style).forEach((key) => {
            if (key === 'name' || key === '_defaults') return;
            clean[key] = style[key];
        });
        return App.utils.deepCopy(clean);
    }

    function isBuiltinStyle(style) {
        return Boolean(style && App.defaultSketchStyles.some((s) => s.name === style.name));
    }

    function ensureCustomDefaults(style) {
        if (!style || isBuiltinStyle(style)) return;
        if (!style._defaults || typeof style._defaults !== 'object') {
            style._defaults = extractStyleValues(style);
        }
    }

    function ensureAllCustomDefaults() {
        App.sketchStyles.forEach((s) => ensureCustomDefaults(s));
    }

    function getDefaultStyleFor(style) {
        if (style) {
            const builtin = App.defaultSketchStyles.find((s) => s.name === style.name);
            if (builtin) return builtin;
            if (style._defaults && typeof style._defaults === 'object') {
                return { name: style.name, ...style._defaults };
            }
        }
        return App.defaultSketchStyles[0] || App.renderer.FALLBACK_STYLE;
    }

    function styleMatchesDefault(style) {
        if (!style) return true;
        const defStyle = getDefaultStyleFor(style);
        for (const config of styleParamConfigs) {
            const cur = style[config.prop] ?? config.fallback ?? 0;
            const def = defStyle[config.prop] ?? config.fallback ?? 0;
            if (Math.abs(Number(cur) - Number(def)) >= 0.001) return false;
        }
        if ((style.lineCap ?? 'round') !== (defStyle.lineCap ?? 'round')) return false;
        if (Boolean(style.smoothCurve) !== Boolean(defStyle.smoothCurve)) return false;
        return true;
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

    function attachPerParamResetButtons() {
        if (paramResetEntries.length > 0) return;
        const d = App.dom;

        // 1. Style range+number parameters
        styleParamConfigs.forEach((config) => {
            const container = config.number?.closest('.range-container');
            if (!container) return;
            const btn = createParamResetButton(`Reset ${config.prop} to preset default`, () => {
                const idx = parseInt(d.styleSelect.value, 10);
                const style = App.sketchStyles[idx];
                if (!style) return;
                const defStyle = getDefaultStyleFor(style);
                const defVal = defStyle[config.prop] ?? config.fallback ?? 0;
                // Handle min/max pairs cleanly if resetting would cross the paired bound
                if (config.prop === 'offsetMin' && defVal > style.offsetMax) style.offsetMax = defVal;
                if (config.prop === 'offsetMax' && defVal < style.offsetMin) style.offsetMin = defVal;
                if (config.prop === 'thicknessVarMin' && defVal > style.thicknessVarMax) style.thicknessVarMax = defVal;
                if (config.prop === 'thicknessVarMax' && defVal < style.thicknessVarMin) style.thicknessVarMin = defVal;
                if (config.prop === 'rotationVarMin' && defVal > style.rotationVarMax) style.rotationVarMax = defVal;
                if (config.prop === 'rotationVarMax' && defVal < style.rotationVarMin) style.rotationVarMin = defVal;
                style[config.prop] = formatParamValue(config, parseFloat(defVal));
                displayStyleForEditing(idx);
                App.animation.refreshStylePreviewIfActive();
                saveStylesToStorage();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            });
            container.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => {
                    const style = App.sketchStyles[parseInt(d.styleSelect.value, 10)];
                    if (!style) return true;
                    const defStyle = getDefaultStyleFor(style);
                    const defVal = formatParamValue(config, parseFloat(defStyle[config.prop] ?? config.fallback ?? 0));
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
                const idx = parseInt(d.styleSelect.value, 10);
                const style = App.sketchStyles[idx];
                if (!style) return;
                style.lineCap = getDefaultStyleFor(style).lineCap ?? 'round';
                displayStyleForEditing(idx);
                App.animation.refreshStylePreviewIfActive();
                saveStylesToStorage();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            });
            wrap.appendChild(btn);
            paramResetEntries.push({
                btn,
                isDefault: () => {
                    const style = App.sketchStyles[parseInt(d.styleSelect.value, 10)];
                    if (!style) return true;
                    return (style.lineCap ?? 'round') === (getDefaultStyleFor(style).lineCap ?? 'round');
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
                    const idx = parseInt(d.styleSelect.value, 10);
                    const style = App.sketchStyles[idx];
                    if (!style) return;
                    style.smoothCurve = Boolean(getDefaultStyleFor(style).smoothCurve);
                    displayStyleForEditing(idx);
                    App.animation.refreshStylePreviewIfActive();
                    saveStylesToStorage();
                    if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
                });
                wrap.appendChild(btn);
                paramResetEntries.push({
                    btn,
                    isDefault: () => {
                        const style = App.sketchStyles[parseInt(d.styleSelect.value, 10)];
                        if (!style) return true;
                        return Boolean(style.smoothCurve) === Boolean(getDefaultStyleFor(style).smoothCurve);
                    }
                });
            }
        }

        // 4. Global Motion & Path parameters (FPS, Loop frames, Path fidelity, Path random)
        const globalSpecs = [
            {
                label: 'Animation FPS',
                el: d.fpsNumberInput,
                range: d.fpsInput,
                def: GLOBAL_DEFAULTS.fps,
                getCur: () => App.state.currentAnimationFPS
            },
            {
                label: 'Loop frames',
                el: d.loopFramesNumberInput,
                range: d.loopFramesInput,
                def: GLOBAL_DEFAULTS.loopFrames,
                getCur: () => App.state.loopFrames
            },
            {
                label: 'Boil seed',
                el: d.boilSeedInput,
                range: d.boilSeedInput,
                def: GLOBAL_DEFAULTS.boilSeed,
                getCur: () => App.state.boilSeed
            },
            {
                label: 'Path fidelity %',
                el: d.fidelityNumberInput,
                range: d.fidelityInput,
                def: GLOBAL_DEFAULTS.fidelity,
                getCur: () => App.state.currentFidelity
            },
            {
                label: 'Path random',
                el: d.pathRandomNumberInput,
                range: d.pathRandomInput,
                def: GLOBAL_DEFAULTS.pathRandomness,
                getCur: () => App.state.currentPathRandomness
            }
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

        // 5. Global FX Runner sub-group parameters (not included in presets)
        const fxDef = GLOBAL_DEFAULTS.fxRunner;
        const fxRangeSpecs = [
            { label: 'Start pos %', el: d.fxRunnerStartPosNumberInput, range: d.fxRunnerStartPosInput, def: fxDef.startPos, getCur: () => App.state.fxRunner.startPos },
            { label: 'FX length %', el: d.fxRunnerLengthNumberInput, range: d.fxRunnerLengthInput, def: fxDef.fxLength, getCur: () => App.state.fxRunner.fxLength },
            { label: 'Speed %', el: d.fxRunnerSpeedNumberInput, range: d.fxRunnerSpeedInput, def: fxDef.speed, getCur: () => App.state.fxRunner.speed },
            { label: 'Loop space %', el: d.fxRunnerSpaceNumberInput, range: d.fxRunnerSpaceInput, def: fxDef.loopSpace, getCur: () => App.state.fxRunner.loopSpace, isExtraLocked: () => !App.state.fxRunner.loop },
            { label: 'Randomize %', el: d.fxRunnerRandomNumberInput, range: d.fxRunnerRandomInput, def: fxDef.randomize, getCur: () => App.state.fxRunner.randomize },
            { label: 'Stroke stagger %', el: d.fxRunnerStaggerNumberInput, range: d.fxRunnerStaggerInput, def: fxDef.stagger, getCur: () => App.state.fxRunner.stagger }
        ];
        fxRangeSpecs.forEach((spec) => {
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
                isDefault: () => spec.getCur() === spec.def,
                isExtraLocked: spec.isExtraLocked
            });
        });
    }

    function syncFxRunnerUI() {
        const d = App.dom;
        const fx = App.state.fxRunner;
        if (!fx) return;
        const enabled = Boolean(fx.enabled);
        if (d.fxRunnerEnabledInput) d.fxRunnerEnabledInput.checked = enabled;
        if (d.fxRunnerCard) d.fxRunnerCard.classList.toggle('is-enabled', enabled);
        if (d.fxRunnerOptions) d.fxRunnerOptions.style.display = enabled ? 'flex' : 'none';
        if (d.fxRunnerDirectionSelect) d.fxRunnerDirectionSelect.value = fx.direction || 'start-end';
        if (d.fxRunnerOffModeSelect) d.fxRunnerOffModeSelect.value = fx.offMode || 'plain';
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
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        const current = App.sketchStyles[selectedIndex];
        const isCustom = Boolean(current && !isBuiltinStyle(current));
        btn.style.display = isCustom ? 'inline-flex' : 'none';
        if (!isCustom) {
            btn.disabled = true;
            return;
        }
        ensureCustomDefaults(current);
        const atDefault = styleMatchesDefault(current);
        btn.disabled = locked || App.state.isAnimating || atDefault;
        btn.title = atDefault
            ? `"${current.name}" already matches its saved default`
            : `Save current values as default for "${current.name}"`;
    }

    function formatParamValue(config, numValue) {
        return config.decimals !== undefined ? Number(numValue.toFixed(config.decimals)) : numValue;
    }

    function applyStyleParamChange(config, rawValue) {
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const style = App.sketchStyles[selectedIndex];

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
        updateParamResetButtons();
        App.animation.refreshStylePreviewIfActive();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function bindStyleParamControls() {
        const { styleSelect, lineCapSelect, smoothCurveInput } = App.dom;
        attachPerParamResetButtons();
        styleParamConfigs.forEach((config) => {
            config.range.addEventListener('input', (e) => applyStyleParamChange(config, e.target.value));
            config.number.addEventListener('input', (e) => applyStyleParamChange(config, e.target.value));
        });

        lineCapSelect.addEventListener('change', (e) => {
            const selectedIndex = parseInt(styleSelect.value, 10);
            if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
            App.sketchStyles[selectedIndex].lineCap = e.target.value;
            updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            saveStylesToStorage();
            if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
        });

        if (smoothCurveInput) {
            smoothCurveInput.addEventListener('change', (e) => {
                const selectedIndex = parseInt(styleSelect.value, 10);
                if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
                App.sketchStyles[selectedIndex].smoothCurve = e.target.checked;
                updateParamResetButtons();
                App.animation.refreshStylePreviewIfActive();
                saveStylesToStorage();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            });
        }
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

    function displayStyleForEditing(index) {
        const { styleSelect, lineCapSelect, smoothCurveInput } = App.dom;
        if (index < 0 || index >= App.sketchStyles.length) {
            if (App.sketchStyles.length > 0) index = 0;
            else return;
        }
        const style = App.sketchStyles[index];

        styleParamConfigs.forEach((config) => {
            const rawValue = style[config.prop] ?? config.fallback ?? 0;
            const numValue = formatParamValue(config, parseFloat(rawValue));
            config.range.value = numValue;
            config.number.value = numValue;
        });

        lineCapSelect.value = style.lineCap ?? 'round';
        if (smoothCurveInput) smoothCurveInput.checked = Boolean(style.smoothCurve);

        if (styleSelect.selectedIndex !== index) {
            styleSelect.value = index;
        }
        updateDeleteButtonStyle();
        updateParamResetButtons();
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
            parsed.forEach((s) => App.sketchStyles.push(App.utils.deepCopy(s)));
            ensureAllCustomDefaults();
            return true;
        } catch (err) {
            console.warn('Could not load saved styles:', err.message);
            return false;
        }
    }

    function openStyleNameModal(mode, initialValue) {
        const d = App.dom;
        styleModalMode = mode;
        d.styleNameModalTitle.textContent = mode === 'rename' ? 'Rename style preset' : 'New style preset';
        d.styleNameSaveBtn.textContent = mode === 'rename' ? 'Rename' : 'Create preset';
        d.styleNameInput.value = initialValue;
        d.styleNameOverlay.style.display = 'block';
        d.styleNameModal.style.display = 'block';
        d.styleNameInput.focus();
        d.styleNameInput.select();
    }

    function hideStyleNameModal() {
        App.dom.styleNameOverlay.style.display = 'none';
        App.dom.styleNameModal.style.display = 'none';
        styleModalMode = null;
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
    }

    function commitStyleNameModal() {
        const newName = App.dom.styleNameInput.value.trim();
        if (!newName) {
            App.dom.styleNameInput.focus();
            return;
        }
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);

        if (styleModalMode === 'rename') {
            if (selectedIndex >= 0 && selectedIndex < App.sketchStyles.length) {
                const target = App.sketchStyles[selectedIndex];
                const oldName = target.name;
                const oldDefault = getDefaultStyleFor(target);
                target.name = newName;
                if (!isBuiltinStyle(target)) {
                    target._defaults = extractStyleValues(oldDefault);
                } else {
                    delete target._defaults;
                }
                // Keep any layers referencing oldName synced
                App.state.layers.forEach((l) => {
                    if (l.styleName === oldName) l.styleName = newName;
                });
                populateStyleSelector();
                App.dom.styleSelect.value = selectedIndex;
                displayStyleForEditing(selectedIndex);
                App.layers.populateLayerList();
            }
        } else if (styleModalMode === 'add') {
            const sourceStyle = (selectedIndex >= 0 && selectedIndex < App.sketchStyles.length)
                ? App.sketchStyles[selectedIndex]
                : App.renderer.FALLBACK_STYLE;
            const values = extractStyleValues(sourceStyle);
            const newStyle = {
                name: newName,
                ...values,
                _defaults: App.utils.deepCopy(values)
            };
            App.sketchStyles.push(newStyle);
            const newIndex = App.sketchStyles.length - 1;
            populateStyleSelector();
            App.dom.styleSelect.value = newIndex;
            displayStyleForEditing(newIndex);
            App.layers.setActiveLayerStyle(newStyle.name, true);
        }

        hideStyleNameModal();
        updateDeleteButtonStyle();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function addNewStyle() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        const currentName = App.sketchStyles[selectedIndex]?.name || 'Custom';
        openStyleNameModal('add', `${currentName} Copy`);
    }

    function renameSelectedStyle() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        openStyleNameModal('rename', App.sketchStyles[selectedIndex].name || `Style ${selectedIndex + 1}`);
    }

    function randomizeSelectedStyle() {
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const style = App.sketchStyles[selectedIndex];
        if (!style) return;

        const randInt = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
        const randFloat = (min, max, dec = 1) => Number((min + Math.random() * (max - min)).toFixed(dec));
        const chance = (p) => Math.random() < p;

        // Motion & Stroke Jitter (always keep min <= max and readable alpha)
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

        // Wave & Curve
        style.smoothCurve = chance(0.72);
        style.curveAmount = chance(0.75) ? randFloat(0.3, 6.0, 1) : 0;
        style.curveFrequency = randFloat(0.4, 3.5, 1);
        style.curvePhaseRandomness = randFloat(0.1, 1.0, 2);

        // Rotation
        style.rotationVarMin = -rotSpread;
        style.rotationVarMax = rotSpread;
        style.rotationPosition = randInt(0, 100);
        style.rotationPositionRandomSeed = chance(0.5) ? randInt(5, 40) : 0;
        style.rotationRandomSeed = randInt(0, 90);

        // Texture & Nib FX
        style.taper = chance(0.7) ? randInt(15, 100) : 0;
        style.chisel = chance(0.45) ? randInt(25, 95) : 0;
        style.grain = chance(0.55) ? randInt(15, 100) : 0;
        style.breakup = chance(0.45) ? randInt(10, 50) : 0;
        style.splatter = chance(0.42) ? randInt(10, 90) : 0;

        // Stylized FX: feature 1–2 complementary FX strongly so each roll stays distinct and artistic
        const stylizedKeys = ['glow', 'chromatic', 'wash', 'stipple'];
        stylizedKeys.forEach((k) => { style[k] = 0; });
        const featuredCount = chance(0.2) ? 0 : (chance(0.6) ? 1 : 2);
        const shuffled = stylizedKeys.slice().sort(() => Math.random() - 0.5);
        for (let i = 0; i < featuredCount; i++) {
            const key = shuffled[i];
            style[key] = i === 0 ? randInt(40, 100) : randInt(18, 65);
        }

        displayStyleForEditing(selectedIndex);
        App.animation.refreshStylePreviewIfActive();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function saveSelectedStyleDefault() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const current = App.sketchStyles[selectedIndex];
        if (!current || isBuiltinStyle(current)) return;

        current._defaults = extractStyleValues(current);
        updateDeleteButtonStyle();
        updateParamResetButtons();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function resetSelectedStyle() {
        if (App.state.isAnimating) return;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) return;
        const current = App.sketchStyles[selectedIndex];
        if (!current) return;

        const builtin = App.defaultSketchStyles.find((s) => s.name === current.name);
        if (builtin) {
            App.sketchStyles[selectedIndex] = App.utils.deepCopy(builtin);
        } else {
            ensureCustomDefaults(current);
            const savedDefaults = App.utils.deepCopy(current._defaults);
            App.sketchStyles[selectedIndex] = {
                name: current.name,
                ...savedDefaults,
                _defaults: App.utils.deepCopy(savedDefaults)
            };
        }
        displayStyleForEditing(selectedIndex);
        App.animation.refreshStylePreviewIfActive();
        saveStylesToStorage();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function deleteSelectedStyle() {
        if (App.sketchStyles.length <= 1) {
            alert('Cannot delete the last style template.');
            return;
        }
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex < 0 || selectedIndex >= App.sketchStyles.length) {
            alert('Error: Invalid style selected.');
            return;
        }

        const styleNameToDelete = App.sketchStyles[selectedIndex].name || `Style ${selectedIndex + 1}`;
        App.persistence.showConfirmDialog(
            `Are you sure you want to delete the style "${styleNameToDelete}"?`,
            () => {
                App.sketchStyles.splice(selectedIndex, 1);
                const fallbackName = App.sketchStyles[0]?.name;
                App.state.layers.forEach((l) => {
                    if (l.styleName === styleNameToDelete) l.styleName = fallbackName;
                });
                populateStyleSelector();
                App.dom.styleSelect.value = 0;
                if (App.sketchStyles.length > 0) {
                    displayStyleForEditing(0);
                }
                updateDeleteButtonStyle();
                App.layers.populateLayerList();
                App.animation.refreshStylePreviewIfActive();
                saveStylesToStorage();
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            }
        );
    }

    function updateDeleteButtonStyle() {
        const disabled = App.state.isAnimating;
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        const current = App.sketchStyles[selectedIndex];
        const builtin = isBuiltinStyle(current);
        if (current && !builtin) ensureCustomDefaults(current);
        const hasDefaults = Boolean(current && (builtin || current._defaults));

        App.dom.deleteStyleBtn.disabled = App.sketchStyles.length <= 1 || disabled;
        if (App.dom.resetStyleBtn) {
            App.dom.resetStyleBtn.disabled = !hasDefaults || disabled;
            App.dom.resetStyleBtn.title = builtin
                ? `Reset "${current.name}" to factory defaults`
                : (current ? `Reset "${current.name}" to saved default` : 'Reset preset to defaults');
        }
        if (App.dom.renameStyleBtn) {
            App.dom.renameStyleBtn.disabled = disabled || !current;
        }
        updateSaveDefaultButtonState(disabled);
    }

    App.styleEditor = {
        populateStyleSelector,
        bindStyleParamControls,
        bindGlobalRangeNumber,
        displayStyleForEditing,
        saveStylesToStorage,
        loadStylesFromStorage,
        ensureAllCustomDefaults,
        hideStyleNameModal,
        commitStyleNameModal,
        addNewStyle,
        renameSelectedStyle,
        saveSelectedStyleDefault,
        randomizeSelectedStyle,
        resetSelectedStyle,
        deleteSelectedStyle,
        updateDeleteButtonStyle,
        updateParamResetButtons,
        syncFxRunnerUI,
        FX_RUNNER_DEFAULTS: GLOBAL_DEFAULTS.fxRunner
    };
})(window.DrawApp = window.DrawApp || {});
