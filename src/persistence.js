(function (App) {
    'use strict';

    let autosaveTimerId = null;

    const STYLES_SCHEMA_VERSION = 5;
    const LEGACY_STYLE_MIGRATION = {
        'Marker': 'Chisel Marker',
        'Ink': 'Ink Pen',
        'Pencil': 'Charcoal',
        'Shaky': 'Scratchy Etch',
        'Wild': 'Wild Splatter'
    };

    function buildProjectSnapshot() {
        const state = App.state;
        return {
            version: 2,
            stylesSchemaVersion: STYLES_SCHEMA_VERSION,
            savedAt: Date.now(),
            drawingName: state.currentDrawingName,
            canvasWidth: App.dom.canvas.width,
            canvasHeight: App.dom.canvas.height,
            backgroundColor: state.currentBackgroundColor,
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            sketchStyles: App.utils.deepCopy(App.sketchStyles),
            selectedStyleIndex: parseInt(App.dom.styleSelect.value, 10),
            fidelity: state.currentFidelity,
            pathRandomness: state.currentPathRandomness,
            animationFPS: state.currentAnimationFPS,
            loopFrames: state.loopFrames,
            boilSeed: state.boilSeed,
            canvasTexture: App.utils.deepCopy(state.canvasTexture || { type: 'none', intensity: 35 }),
            exportTransparentBg: state.exportTransparentBg,
            exportFormat: state.exportFormat,
            exportScope: state.exportScope
        };
    }

    let lastQuotaWarnAt = 0;

    function sanitizeHexColor(raw, fallback = '#8f8f8f') {
        if (typeof raw !== 'string') return fallback;
        const trimmed = raw.trim();
        if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
        if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
            return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
        }
        return fallback;
    }

    function applyProjectSnapshot(loadedState, fallbackName = 'Untitled Drawing', options = {}) {
        const { MIN_CANVAS_DIM, MAX_CANVAS_WIDTH, MAX_CANVAS_HEIGHT } = App.constants;
        if (!loadedState || typeof loadedState !== 'object' || !Array.isArray(loadedState.layers)) {
            throw new Error('Project data is invalid or corrupted.');
        }
        const cw = Number(loadedState.canvasWidth);
        const ch = Number(loadedState.canvasHeight);
        if (
            !Number.isFinite(cw) || !Number.isInteger(cw) || cw < MIN_CANVAS_DIM || cw > MAX_CANVAS_WIDTH
            || !Number.isFinite(ch) || !Number.isInteger(ch) || ch < MIN_CANVAS_DIM || ch > MAX_CANVAS_HEIGHT
        ) {
            throw new Error(`Invalid canvas dimensions (${loadedState.canvasWidth}×${loadedState.canvasHeight}). Must be ${MIN_CANVAS_DIM}–${MAX_CANVAS_WIDTH} × ${MIN_CANVAS_DIM}–${MAX_CANVAS_HEIGHT} px.`);
        }

        const state = App.state;
        const d = App.dom;
        if (state.isAnimating) App.animation.stopDrawingAnimation();

        state.currentDrawingName = (typeof loadedState.drawingName === 'string' && loadedState.drawingName.trim())
            ? loadedState.drawingName.trim()
            : fallbackName;
        d.canvas.width = cw;
        d.canvas.height = ch;
        state.currentBackgroundColor = sanitizeHexColor(loadedState.backgroundColor, '#8f8f8f');
        d.backgroundColorPicker.value = state.currentBackgroundColor;

        const cleanLayers = App.utils.deepCopy(loadedState.layers).filter((l) => l && typeof l === 'object');
        cleanLayers.forEach((l) => {
            if (!Array.isArray(l.layerHistory)) {
                l.layerHistory = [];
            } else {
                l.layerHistory = l.layerHistory
                    .filter((s) => s && typeof s === 'object' && Array.isArray(s.points))
                    .map((s) => {
                        const stroke = {
                            points: s.points,
                            color: sanitizeHexColor(s.color, '#000000'),
                            size: (typeof s.size === 'number' && Number.isFinite(s.size)) ? Math.max(1, Math.min(100, s.size)) : 5
                        };
                        if (s.closed) stroke.closed = true;
                        if (s.filled) {
                            stroke.filled = true;
                            stroke.fillColor = sanitizeHexColor(s.fillColor, stroke.color);
                            stroke.fillAlpha = (typeof s.fillAlpha === 'number' && Number.isFinite(s.fillAlpha))
                                ? Math.min(1, Math.max(0.05, s.fillAlpha))
                                : 1.0;
                            if (s.strokeHidden) stroke.strokeHidden = true;
                            if (s.fillInverted) stroke.fillInverted = true;
                        }
                        return stroke;
                    });
            }
        });
        state.layers = cleanLayers;
        const savedActiveId = loadedState.activeLayerId;
        if (savedActiveId && state.layers.some((l) => l.id === savedActiveId)) {
            state.activeLayerId = savedActiveId;
        } else if (state.layers.length > 0) {
            state.activeLayerId = state.layers[state.layers.length - 1].id;
        } else {
            state.layers = [App.layers.createLayer('Layer 1')];
            state.activeLayerId = state.layers[0].id;
        }
        state.selectedLayerIds = state.activeLayerId ? [state.activeLayerId] : [];

        if (options.migrateLegacyPresets) {
            state.layers.forEach((layer) => {
                if (layer.styleName && LEGACY_STYLE_MIGRATION[layer.styleName]) {
                    layer.styleName = LEGACY_STYLE_MIGRATION[layer.styleName];
                }
            });
        } else if (Array.isArray(loadedState.sketchStyles) && loadedState.sketchStyles.length > 0) {
            // Non-destructive merge: preserve built-ins and user's custom presets, append only missing valid presets
            const existingNames = new Set(
                App.sketchStyles
                    .filter((s) => s && typeof s.name === 'string')
                    .map((s) => s.name.trim().toLowerCase())
            );
            loadedState.sketchStyles.forEach((s) => {
                if (!s || typeof s !== 'object' || typeof s.name !== 'string') return;
                const trimmed = s.name.trim();
                if (!trimmed || existingNames.has(trimmed.toLowerCase())) return;
                const copy = App.utils.deepCopy(s);
                copy.name = trimmed;
                App.sketchStyles.push(copy);
                existingNames.add(trimmed.toLowerCase());
            });
            if (App.styleEditor?.ensureAllCustomDefaults) App.styleEditor.ensureAllCustomDefaults();
        }
        if (typeof loadedState.fidelity === 'number') state.currentFidelity = loadedState.fidelity;
        if (typeof loadedState.pathRandomness === 'number') state.currentPathRandomness = loadedState.pathRandomness;
        if (typeof loadedState.animationFPS === 'number') state.currentAnimationFPS = loadedState.animationFPS;
        if (typeof loadedState.loopFrames === 'number') state.loopFrames = Math.max(1, Math.min(30, loadedState.loopFrames));
        if (typeof loadedState.boilSeed === 'number') state.boilSeed = Math.max(1, Math.min(99999, Math.round(loadedState.boilSeed)));
        const validTexTypes = new Set(['none', 'washi', 'watercolor', 'newsprint', 'scanlines']);
        const rawTex = loadedState.canvasTexture;
        state.canvasTexture = {
            type: (rawTex && validTexTypes.has(rawTex.type)) ? rawTex.type : 'none',
            intensity: (rawTex && typeof rawTex.intensity === 'number' && !isNaN(rawTex.intensity))
                ? Math.max(0, Math.min(100, Math.round(rawTex.intensity)))
                : 35
        };
        App.styleEditor?.syncCanvasTextureUI?.();
        const legacyGlobal = {
            fidelity: typeof loadedState.fidelity === 'number' ? loadedState.fidelity : undefined,
            pathRandomness: typeof loadedState.pathRandomness === 'number' ? loadedState.pathRandomness : undefined,
            fxRunner: (loadedState.fxRunner && typeof loadedState.fxRunner === 'object') ? loadedState.fxRunner : undefined
        };
        if (typeof loadedState.exportTransparentBg === 'boolean') state.exportTransparentBg = loadedState.exportTransparentBg;
        if (typeof loadedState.exportFormat === 'string') state.exportFormat = loadedState.exportFormat;
        if (typeof loadedState.exportScope === 'string') state.exportScope = loadedState.exportScope;
        if (d.exportTransparentBtn) {
            d.exportTransparentBtn.classList.toggle('active', state.exportTransparentBg);
            d.exportTransparentBtn.setAttribute('aria-pressed', String(state.exportTransparentBg));
        }
        if (d.exportFormatSelect) d.exportFormatSelect.value = state.exportFormat || 'frames';
        if (d.exportScopeSelect) d.exportScopeSelect.value = state.exportScope || 'visible';

        d.fpsInput.value = state.currentAnimationFPS;
        d.fpsNumberInput.value = state.currentAnimationFPS;
        d.loopFramesInput.value = state.loopFrames;
        d.loopFramesNumberInput.value = state.loopFrames;
        d.boilSeedInput.value = state.boilSeed;
        if (App.styleEditor?.updateTimelineSummary) App.styleEditor.updateTimelineSummary();

        App.styleEditor.populateStyleSelector();
        let styleIndexToShow = 0;
        if (
            typeof loadedState.selectedStyleIndex === 'number' &&
            loadedState.selectedStyleIndex >= 0 &&
            loadedState.selectedStyleIndex < App.sketchStyles.length
        ) {
            styleIndexToShow = loadedState.selectedStyleIndex;
        }
        d.styleSelect.value = styleIndexToShow;
        const fallbackStyleName = App.sketchStyles[styleIndexToShow]?.name || App.sketchStyles[0]?.name || 'Ink Pen';
        App.layers.normalizeLayers(fallbackStyleName, legacyGlobal);
        App.layers.syncActiveLayerControls();

        state.layerHistory = [];
        state.layerHistoryIndex = -1;
        state.currentStrokeForRecording = null;
        App.layers.clearSoloSnapshot?.();

        App.utils.updateResolutionDisplay();
        App.utils.updateDrawingNameDisplay();
        App.reference?.handleCanvasResized();
        App.layers.populateLayerList();
        App.renderer.updateCanvasView();
        App.history.updateUndoRedoButtons();
        App.ui.setControlsDisabled(false);
    }

    function saveDraftNow() {
        try {
            const snapshot = buildProjectSnapshot();
            localStorage.setItem(App.constants.AUTOSAVE_KEY, JSON.stringify(snapshot));
        } catch (err) {
            console.warn('Autosave skipped:', err.message);
            const now = Date.now();
            if (now - lastQuotaWarnAt > 15000) {
                lastQuotaWarnAt = now;
                App.ui?.showToast?.('Autosave skipped (browser storage full). Use Save (.drawapp) to back up.', 'amber', 3800);
            }
        }
    }

    function scheduleAutosave() {
        if (autosaveTimerId) clearTimeout(autosaveTimerId);
        autosaveTimerId = setTimeout(() => {
            autosaveTimerId = null;
            saveDraftNow();
        }, 450);
    }

    function flushAutosave() {
        if (autosaveTimerId) {
            clearTimeout(autosaveTimerId);
            autosaveTimerId = null;
            saveDraftNow();
        }
    }

    function restoreDraftFromStorage() {
        try {
            const raw = localStorage.getItem(App.constants.AUTOSAVE_KEY);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            if (!parsed || !Array.isArray(parsed.layers)) return false;
            const hasCustomCanvas = parsed.canvasWidth !== 800 || parsed.canvasHeight !== 800
                || (typeof parsed.backgroundColor === 'string' && parsed.backgroundColor.toLowerCase() !== '#8f8f8f')
                || (parsed.layers[0]?.styleName && parsed.layers[0].styleName !== 'Ink Pen');
            const hasContent = parsed.layers.some((l) => l && Array.isArray(l.layerHistory) && l.layerHistory.length > 0)
                || parsed.layers.length > 1
                || (parsed.drawingName && parsed.drawingName !== 'Untitled Drawing')
                || hasCustomCanvas;
            if (!hasContent) return false;
            const isLegacySchema = parsed.stylesSchemaVersion !== STYLES_SCHEMA_VERSION;
            applyProjectSnapshot(parsed, 'Restored Draft', { migrateLegacyPresets: isLegacySchema });
            return true;
        } catch (err) {
            console.warn('Could not restore autosaved draft:', err.message);
            return false;
        }
    }

    function showConfirmDialog(message, onConfirm) {
        const { confirmModalMessage, confirmOverlay, confirmModal, confirmModalOkBtn } = App.dom;
        confirmModalMessage.textContent = message;
        App.state.pendingConfirmAction = onConfirm;
        if (App.ui?.openModal) {
            App.ui.openModal(confirmModal, confirmOverlay, 'block');
        } else {
            confirmOverlay.style.display = 'block';
            confirmModal.style.display = 'block';
        }
        if (confirmModalOkBtn) {
            confirmModalOkBtn.focus();
        }
    }

    function hideConfirmDialog() {
        if (App.ui?.closeModal) {
            App.ui.closeModal(App.dom.confirmModal, App.dom.confirmOverlay);
        } else {
            App.dom.confirmOverlay.style.display = 'none';
            App.dom.confirmModal.style.display = 'none';
        }
        App.state.pendingConfirmAction = null;
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
    }

    function clearNewCanvasError() {
        const { customResWrap, customWidthInput, customHeightInput, newCanvasErrorMsg } = App.dom;
        if (customResWrap) {
            if (customResWrap._revertTimer) {
                clearTimeout(customResWrap._revertTimer);
                customResWrap._revertTimer = null;
            }
            customResWrap.classList.remove('is-error');
        }
        [customWidthInput, customHeightInput].forEach((el) => {
            if (!el) return;
            el.classList.remove('is-error', 'is-shaking');
            el.removeAttribute('aria-invalid');
        });
        if (newCanvasErrorMsg) newCanvasErrorMsg.textContent = '';
    }

    function showNewCanvasError(message, invalidFields = []) {
        const { customResWrap, customWidthInput, customHeightInput, newCanvasErrorMsg } = App.dom;
        if (newCanvasErrorMsg) newCanvasErrorMsg.textContent = message;
        if (customResWrap) customResWrap.classList.add('is-error');

        const fields = invalidFields.length > 0 ? invalidFields : [customWidthInput, customHeightInput];
        [customWidthInput, customHeightInput].forEach((el) => {
            if (!el) return;
            const isBad = fields.includes(el);
            el.classList.toggle('is-error', isBad);
            if (isBad) {
                el.setAttribute('aria-invalid', 'true');
                el.classList.remove('is-shaking');
                void el.offsetWidth;
                el.classList.add('is-shaking');
                setTimeout(() => el.classList.remove('is-shaking'), 300);
            } else {
                el.removeAttribute('aria-invalid');
            }
        });

        const firstBad = fields.find((el) => el && !el.disabled);
        if (firstBad) {
            firstBad.focus();
            firstBad.select?.();
        }
    }

    function showNewCanvasModal() {
        const {
            modalOverlay, newCanvasModal, presetResolutionSelect,
            customWidthInput, customHeightInput, drawingNameInput
        } = App.dom;
        clearNewCanvasError();
        if (App.ui?.openModal) {
            App.ui.openModal(newCanvasModal, modalOverlay, 'block');
        } else {
            modalOverlay.style.display = 'block';
            newCanvasModal.style.display = 'block';
        }

        const presetRadio = document.querySelector('input[name="resolutionType"][value="preset"]');
        if (presetRadio) presetRadio.checked = true;
        presetResolutionSelect.disabled = false;
        customWidthInput.disabled = true;
        customHeightInput.disabled = true;
        customWidthInput.value = '';
        customHeightInput.value = '';
        drawingNameInput.value = App.state.currentDrawingName || 'Untitled Drawing';
        if (App.dom.createNewCanvasBtn) {
            App.dom.createNewCanvasBtn.focus();
        }
    }

    function hideNewCanvasModal() {
        clearNewCanvasError();
        if (App.ui?.closeModal) {
            App.ui.closeModal(App.dom.newCanvasModal, App.dom.modalOverlay);
        } else {
            App.dom.modalOverlay.style.display = 'none';
            App.dom.newCanvasModal.style.display = 'none';
        }
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
    }

    function handleResolutionTypeChange() {
        const selectedType = document.querySelector('input[name="resolutionType"]:checked').value;
        const { presetResolutionSelect, customWidthInput, customHeightInput } = App.dom;
        clearNewCanvasError();
        if (selectedType === 'preset') {
            presetResolutionSelect.disabled = false;
            customWidthInput.disabled = true;
            customHeightInput.disabled = true;
        } else {
            presetResolutionSelect.disabled = true;
            customWidthInput.disabled = false;
            customHeightInput.disabled = false;
            customWidthInput.focus();
        }
    }

    function createNewCanvas(width, height, name) {
        const state = App.state;
        const { MIN_CANVAS_DIM, MAX_CANVAS_WIDTH, MAX_CANVAS_HEIGHT } = App.constants;
        const { canvas, customWidthInput, customHeightInput } = App.dom;

        if (state.isAnimating) {
            App.animation.stopDrawingAnimation();
        }

        const widthBad = !Number.isFinite(width) || !Number.isInteger(width) || width < MIN_CANVAS_DIM || width > MAX_CANVAS_WIDTH;
        const heightBad = !Number.isFinite(height) || !Number.isInteger(height) || height < MIN_CANVAS_DIM || height > MAX_CANVAS_HEIGHT;

        if (widthBad || heightBad) {
            const badFields = [];
            if (widthBad && customWidthInput) badFields.push(customWidthInput);
            if (heightBad && customHeightInput) badFields.push(customHeightInput);
            let msg;
            if (widthBad && heightBad) {
                msg = `Width (${MIN_CANVAS_DIM}–${MAX_CANVAS_WIDTH}) & height (${MIN_CANVAS_DIM}–${MAX_CANVAS_HEIGHT}) required.`;
            } else if (widthBad) {
                msg = `Width must be a whole number from ${MIN_CANVAS_DIM} to ${MAX_CANVAS_WIDTH} px.`;
            } else {
                msg = `Height must be a whole number from ${MIN_CANVAS_DIM} to ${MAX_CANVAS_HEIGHT} px.`;
            }
            showNewCanvasError(msg, badFields);
            return false;
        }
        clearNewCanvasError();

        state.currentDrawingName = (name && name.trim()) ? name.trim() : 'Untitled Drawing';
        canvas.width = width;
        canvas.height = height;
        App.utils.updateResolutionDisplay();
        App.utils.updateDrawingNameDisplay();
        App.reference?.handleCanvasResized();

        state.layers = [App.layers.createLayer('Layer 1')];
        state.activeLayerId = state.layers[0].id;
        state.selectedLayerIds = [state.activeLayerId];
        App.layers.clearSoloSnapshot?.();
        App.layers.syncActiveLayerControls();
        App.layers.populateLayerList();

        state.layerHistory = [];
        state.layerHistoryIndex = -1;
        state.currentStrokeForRecording = null;

        App.renderer.updateCanvasView();
        App.history.updateUndoRedoButtons();
        App.ui.setControlsDisabled(false);
        App.layers.updateLayerDeleteButton();
        if (App.viewport?.resetView) App.viewport.resetView();
        hideNewCanvasModal();
        saveDraftNow();
        return true;
    }

    function saveDrawingState() {
        const state = App.state;
        if (state.isAnimating) {
            App.ui?.showToast?.('Stop animation before saving.', 'amber', 2600);
            return;
        }

        try {
            const stateToSave = buildProjectSnapshot();
            const blob = new Blob([JSON.stringify(stateToSave, null, 2)], { type: 'application/json' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `${App.utils.sanitizeFilename(state.currentDrawingName)}${App.constants.SAVE_FILE_EXTENSION}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            App.ui?.showToast?.(`Saved ${state.currentDrawingName}${App.constants.SAVE_FILE_EXTENSION}`, 'success');
        } catch (error) {
            console.error('Error preparing drawing state for saving:', error);
            App.ui?.showToast?.(`Save failed: ${error.message}`, 'danger', 3600);
        }
    }

    function triggerLoadFile() {
        if (App.state.isAnimating) {
            App.ui?.showToast?.('Stop animation before loading a file.', 'amber', 2600);
            return;
        }
        App.dom.loadFileInput.click();
    }

    function handleFileLoad(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (e) {
            try {
                const loadedState = JSON.parse(e.target.result);
                const fallbackName = `Loaded_${file.name.replace(App.constants.SAVE_FILE_EXTENSION, '')}`;
                applyProjectSnapshot(loadedState, fallbackName);
                if (App.ui?.isModalOpen?.(App.dom.newCanvasModal)) {
                    hideNewCanvasModal();
                }
                saveDraftNow();
                App.ui?.showToast?.(`Loaded "${App.state.currentDrawingName}"`, 'success');
            } catch (error) {
                console.error('Error loading drawing state from file:', error);
                App.ui?.showToast?.(`Load failed (${file.name}): ${error.message}`, 'danger', 4200);
            } finally {
                event.target.value = null;
            }
        };

        reader.onerror = function () {
            App.ui?.showToast?.(`Failed to read file "${file.name}".`, 'danger', 3600);
            event.target.value = null;
        };

        reader.readAsText(file);
    }

    App.persistence = {
        buildProjectSnapshot,
        applyProjectSnapshot,
        saveDraftNow,
        scheduleAutosave,
        flushAutosave,
        restoreDraftFromStorage,
        showConfirmDialog,
        hideConfirmDialog,
        showNewCanvasModal,
        hideNewCanvasModal,
        clearNewCanvasError,
        handleResolutionTypeChange,
        createNewCanvas,
        saveDrawingState,
        triggerLoadFile,
        handleFileLoad
    };
})(window.DrawApp = window.DrawApp || {});
