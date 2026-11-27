(function (App) {
    'use strict';

    let autosaveTimerId = null;

    const STYLES_SCHEMA_VERSION = 4;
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
            exportTransparentBg: state.exportTransparentBg,
            exportFormat: state.exportFormat,
            exportScope: state.exportScope
        };
    }

    function applyProjectSnapshot(loadedState, fallbackName = 'Untitled Drawing', options = {}) {
        if (!loadedState || typeof loadedState !== 'object' || !Array.isArray(loadedState.layers) || !loadedState.canvasWidth || !loadedState.canvasHeight) {
            throw new Error('Project data is invalid or corrupted.');
        }

        const state = App.state;
        const d = App.dom;
        if (state.isAnimating) App.animation.stopDrawingAnimation();

        state.currentDrawingName = loadedState.drawingName || fallbackName;
        d.canvas.width = loadedState.canvasWidth;
        d.canvas.height = loadedState.canvasHeight;
        state.currentBackgroundColor = loadedState.backgroundColor || '#8f8f8f';
        d.backgroundColorPicker.value = state.currentBackgroundColor;

        state.layers = App.utils.deepCopy(loadedState.layers);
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
            App.sketchStyles.length = 0;
            loadedState.sketchStyles.forEach((s) => App.sketchStyles.push(App.utils.deepCopy(s)));
            if (App.styleEditor?.ensureAllCustomDefaults) App.styleEditor.ensureAllCustomDefaults();
        }
        if (typeof loadedState.fidelity === 'number') state.currentFidelity = loadedState.fidelity;
        if (typeof loadedState.pathRandomness === 'number') state.currentPathRandomness = loadedState.pathRandomness;
        if (typeof loadedState.animationFPS === 'number') state.currentAnimationFPS = loadedState.animationFPS;
        if (typeof loadedState.loopFrames === 'number') state.loopFrames = Math.max(1, Math.min(30, loadedState.loopFrames));
        if (typeof loadedState.boilSeed === 'number') state.boilSeed = Math.max(1, Math.min(99999, Math.round(loadedState.boilSeed)));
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
            const hasContent = parsed.layers.some((l) => l.layerHistory && l.layerHistory.length > 0)
                || parsed.layers.length > 1
                || (parsed.drawingName && parsed.drawingName !== 'Untitled Drawing');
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
        const { confirmModalMessage, confirmOverlay, confirmModal } = App.dom;
        confirmModalMessage.textContent = message;
        App.state.pendingConfirmAction = onConfirm;
        if (App.ui?.openModal) {
            App.ui.openModal(confirmModal, confirmOverlay, 'block');
        } else {
            confirmOverlay.style.display = 'block';
            confirmModal.style.display = 'block';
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
            alert('Cannot save while animating.');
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
            alert(`Failed to prepare drawing state for saving. Error: ${error.message}`);
        }
    }

    function triggerLoadFile() {
        if (App.state.isAnimating) {
            alert('Cannot load while animating.');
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
                saveDraftNow();
                App.ui?.showToast?.(`Loaded "${App.state.currentDrawingName}"`, 'success');
            } catch (error) {
                console.error('Error loading drawing state from file:', error);
                alert(`Failed to load drawing state from file "${file.name}". Error: ${error.message}`);
            } finally {
                event.target.value = null;
            }
        };

        reader.onerror = function () {
            alert(`Failed to read file "${file.name}".`);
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
