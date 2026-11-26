(function (App) {
    'use strict';

    function setControlsDisabled(globallyDisabled) {
        const state = App.state;
        const d = App.dom;
        const isHistoryAvailableForUndo = state.layerHistoryIndex >= 0;
        const isHistoryAvailableForRedo = state.layerHistoryIndex < state.layerHistory.length - 1;
        const canSaveLoad = !state.isAnimating && !globallyDisabled;
        const activeLayer = App.layers.getActiveLayer();
        const areAnyLayersDrawable = App.utils.hasDrawableStrokes();
        const canDeleteLayer = state.layers.length > 1;
        const canDeleteStyle = App.sketchStyles.length > 1;

        d.newCanvasBtn.disabled = globallyDisabled || state.isAnimating;
        d.saveBtn.disabled = !canSaveLoad || !areAnyLayersDrawable;
        d.loadBtn.disabled = !canSaveLoad;
        d.clearBtn.disabled = globallyDisabled || !activeLayer || state.isAnimating;
        d.backgroundColorPicker.disabled = globallyDisabled || state.isAnimating;
        d.colorPicker.disabled = globallyDisabled || (state.currentTool !== 'brush' && state.currentTool !== 'pathEditor') || state.isAnimating;
        if (d.colorPaletteBtn) d.colorPaletteBtn.disabled = globallyDisabled || state.isAnimating;
        if (state.isAnimating && state.paletteOpen && App.drawing?.toggleColorPalette) {
            App.drawing.toggleColorPalette(false);
        }
        d.brushSizeSlider.disabled = globallyDisabled || state.isAnimating;
        d.eraserSizeSlider.disabled = globallyDisabled || state.isAnimating;
        if (d.pressureToggleBtn) d.pressureToggleBtn.disabled = globallyDisabled || state.isAnimating;
        d.toolBrushBtn.disabled = globallyDisabled || state.isAnimating;
        d.toolEraserBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolPathEditorBtn) d.toolPathEditorBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolHandBtn) d.toolHandBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolEyedropperBtn) d.toolEyedropperBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.refImageBtn) d.refImageBtn.disabled = globallyDisabled || state.isAnimating;
        const refHudLocked = globallyDisabled || state.isAnimating;
        if (d.refToggleBtn) d.refToggleBtn.disabled = refHudLocked;
        if (d.refOpacitySlider) d.refOpacitySlider.disabled = refHudLocked;
        if (d.refEditBtn) d.refEditBtn.disabled = refHudLocked;
        if (d.refSettingsBtn) d.refSettingsBtn.disabled = refHudLocked;
        if (d.refClearBtn) d.refClearBtn.disabled = refHudLocked;
        if (state.isAnimating && App.reference) {
            if (state.reference.isEditing) App.reference.setEditMode(false);
            if (state.reference.panelOpen) App.reference.toggleSettingsPanel(false);
        }
        if (App.pathEditor?.syncToolbarUI) {
            App.pathEditor.syncToolbarUI();
        }

        d.undoBtn.disabled = globallyDisabled || !isHistoryAvailableForUndo || state.isAnimating;
        d.redoBtn.disabled = globallyDisabled || !isHistoryAvailableForRedo || state.isAnimating;

        d.addLayerBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.layerList) {
            const lockInline = globallyDisabled || state.isAnimating;
            d.layerList.querySelectorAll('.layer-action-btn, .layer-inline-opacity-slider').forEach((el) => {
                el.disabled = lockInline;
            });
        }
        App.layers.updateLayerDeleteButton(globallyDisabled);
        App.layers.updateMoveLayerButtons(globallyDisabled);

        d.styleEditorDiv.querySelectorAll('input, select, button').forEach((el) => {
            el.disabled = globallyDisabled;
        });
        if (globallyDisabled || state.isAnimating) {
            d.deleteStyleBtn.disabled = true;
            d.resetStyleBtn.disabled = true;
            d.renameStyleBtn.disabled = true;
            if (d.saveStyleDefaultBtn) d.saveStyleDefaultBtn.disabled = true;
            App.styleEditor.updateParamResetButtons(true);
        } else {
            App.styleEditor.updateDeleteButtonStyle();
            App.styleEditor.updateParamResetButtons(false);
        }

        const exportFmt = d.exportFormatSelect?.value || state.exportFormat || 'frames';
        const isLoopOnlyFormat = exportFmt === 'spritesheet' || exportFmt === 'apng' || exportFmt === 'svg';
        const isNoAlphaFormat = exportFmt === 'mp4';
        d.exportDurationInput.disabled = globallyDisabled || state.isAnimating || isLoopOnlyFormat;
        if (d.exportTransparentBtn) d.exportTransparentBtn.disabled = globallyDisabled || state.isAnimating || isNoAlphaFormat;
        if (d.exportFormatSelect) d.exportFormatSelect.disabled = globallyDisabled || state.isAnimating;
        if (d.exportScopeSelect) d.exportScopeSelect.disabled = globallyDisabled || state.isAnimating;
        d.fidelityInput.disabled = globallyDisabled || state.isAnimating;
        d.fidelityNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.pathRandomInput.disabled = globallyDisabled || state.isAnimating;
        d.pathRandomNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.fpsInput.disabled = globallyDisabled || state.isAnimating;
        d.fpsNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.loopFramesInput.disabled = globallyDisabled || state.isAnimating;
        d.loopFramesNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.boilSeedInput.disabled = globallyDisabled || state.isAnimating;
        d.reseedBoilBtn.disabled = globallyDisabled || state.isAnimating;
        const fxLocked = globallyDisabled || state.isAnimating;
        if (d.fxRunnerEnabledInput) d.fxRunnerEnabledInput.disabled = fxLocked;
        if (d.fxRunnerDirectionSelect) d.fxRunnerDirectionSelect.disabled = fxLocked;
        if (d.fxRunnerOffModeSelect) d.fxRunnerOffModeSelect.disabled = fxLocked;
        if (d.fxRunnerLoopInput) d.fxRunnerLoopInput.disabled = fxLocked;
        if (d.fxRunnerStartPosInput) d.fxRunnerStartPosInput.disabled = fxLocked;
        if (d.fxRunnerStartPosNumberInput) d.fxRunnerStartPosNumberInput.disabled = fxLocked;
        if (d.fxRunnerLengthInput) d.fxRunnerLengthInput.disabled = fxLocked;
        if (d.fxRunnerLengthNumberInput) d.fxRunnerLengthNumberInput.disabled = fxLocked;
        if (d.fxRunnerSpeedInput) d.fxRunnerSpeedInput.disabled = fxLocked;
        if (d.fxRunnerSpeedNumberInput) d.fxRunnerSpeedNumberInput.disabled = fxLocked;
        if (d.fxRunnerSpaceInput) d.fxRunnerSpaceInput.disabled = fxLocked || !state.fxRunner.loop;
        if (d.fxRunnerSpaceNumberInput) d.fxRunnerSpaceNumberInput.disabled = fxLocked || !state.fxRunner.loop;
        if (d.fxRunnerRandomInput) d.fxRunnerRandomInput.disabled = fxLocked;
        if (d.fxRunnerRandomNumberInput) d.fxRunnerRandomNumberInput.disabled = fxLocked;
        if (d.fxRunnerStaggerInput) d.fxRunnerStaggerInput.disabled = fxLocked;
        if (d.fxRunnerStaggerNumberInput) d.fxRunnerStaggerNumberInput.disabled = fxLocked;

        d.viewModeDrawingBtn.disabled = globallyDisabled || state.isAnimating;
        d.viewModePreviewBtn.disabled = globallyDisabled || state.isAnimating;
        d.previewFramePrevBtn.disabled = globallyDisabled || state.isAnimating || state.previewFrameIndex <= 1;
        d.previewFrameNextBtn.disabled = globallyDisabled || state.isAnimating || state.previewFrameIndex >= Math.max(1, state.loopFrames || 4);

        const canExport = App.exporter?.hasExportableContent ? App.exporter.hasExportableContent() : areAnyLayersDrawable;
        if (state.isAnimating) {
            d.animateDrawingBtn.disabled = false;
            d.animateDrawingBtn.textContent = 'Stop Animation';
            d.animateDrawingBtn.classList.add('is-animating');
            if (d.exportBtn) d.exportBtn.disabled = true;
        } else {
            d.animateDrawingBtn.textContent = 'Start Animation';
            d.animateDrawingBtn.classList.remove('is-animating');
            d.animateDrawingBtn.disabled = globallyDisabled || !areAnyLayersDrawable;
            if (d.exportBtn) d.exportBtn.disabled = globallyDisabled || !canExport;
        }
    }

    function bindEvents() {
        const d = App.dom;
        const state = App.state;

        // Style Editor
        d.styleSelect.addEventListener('change', (e) => {
            const idx = parseInt(e.target.value, 10);
            App.styleEditor.displayStyleForEditing(idx);
            const selectedStyle = App.sketchStyles[idx];
            if (selectedStyle) {
                App.layers.setActiveLayerStyle(selectedStyle.name, true);
            }
            App.animation.refreshStylePreviewIfActive();
        });
        App.styleEditor.bindStyleParamControls();
        d.addNewStyleBtn.addEventListener('click', App.styleEditor.addNewStyle);
        d.renameStyleBtn.addEventListener('click', App.styleEditor.renameSelectedStyle);
        if (d.saveStyleDefaultBtn) d.saveStyleDefaultBtn.addEventListener('click', App.styleEditor.saveSelectedStyleDefault);
        if (d.randomizeStyleBtn) d.randomizeStyleBtn.addEventListener('click', App.styleEditor.randomizeSelectedStyle);
        d.resetStyleBtn.addEventListener('click', App.styleEditor.resetSelectedStyle);
        d.deleteStyleBtn.addEventListener('click', App.styleEditor.deleteSelectedStyle);
        d.styleNameCancelBtn.addEventListener('click', App.styleEditor.hideStyleNameModal);
        d.styleNameOverlay.addEventListener('click', App.styleEditor.hideStyleNameModal);
        d.styleNameSaveBtn.addEventListener('click', App.styleEditor.commitStyleNameModal);
        d.styleNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                App.styleEditor.commitStyleNameModal();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                App.styleEditor.hideStyleNameModal();
            }
        });

        // Save / Load
        d.saveBtn.addEventListener('click', App.persistence.saveDrawingState);
        d.loadBtn.addEventListener('click', App.persistence.triggerLoadFile);
        d.loadFileInput.addEventListener('change', App.persistence.handleFileLoad);

        // Layers
        d.addLayerBtn.addEventListener('click', App.layers.addLayer);

        // Tools & Drawing Controls
        d.toolBrushBtn.addEventListener('click', () => App.drawing.switchTool('brush'));
        d.toolEraserBtn.addEventListener('click', () => App.drawing.switchTool('eraser'));
        if (d.toolHandBtn) d.toolHandBtn.addEventListener('click', () => App.drawing.switchTool('hand'));
        if (d.toolEyedropperBtn) d.toolEyedropperBtn.addEventListener('click', () => App.drawing.switchTool('eyedropper'));

        // Reference Tracing Image Overlay (excluded from exports)
        App.reference.bindEvents();

        // Path Editor Tool (edit nodes, density, add/delete & connect paths)
        App.pathEditor.bindEvents();

        // Color Palette Popover (Studio, Neon, Pastel, Ink + Pinned colors)
        App.drawing.bindColorPaletteEvents();

        // Help Modal (Guide, Shortcuts, Styles & FX, Tips)
        function showHelpModal(tabName = null) {
            if (!d.helpModal || !d.helpOverlay) return;
            d.helpOverlay.style.display = 'block';
            d.helpModal.style.display = 'flex';
            if (tabName) setHelpTab(tabName);
        }
        function hideHelpModal() {
            if (!d.helpModal || !d.helpOverlay) return;
            d.helpOverlay.style.display = 'none';
            d.helpModal.style.display = 'none';
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
        }
        function setHelpTab(tabName) {
            if (!d.helpModal) return;
            d.helpModal.querySelectorAll('.help-tab').forEach((btn) => {
                const isMatch = btn.dataset.helpTab === tabName;
                btn.classList.toggle('active', isMatch);
                btn.setAttribute('aria-selected', String(isMatch));
            });
            d.helpModal.querySelectorAll('.help-panel').forEach((panel) => {
                panel.classList.toggle('active', panel.dataset.helpPanel === tabName);
            });
        }
        if (d.helpBtn) {
            d.helpBtn.addEventListener('click', () => showHelpModal());
        }
        if (d.helpCloseBtn) {
            d.helpCloseBtn.addEventListener('click', hideHelpModal);
        }
        if (d.helpOverlay) {
            d.helpOverlay.addEventListener('click', hideHelpModal);
        }
        if (d.helpModal) {
            d.helpModal.querySelectorAll('.help-tab').forEach((btn) => {
                btn.addEventListener('click', () => setHelpTab(btn.dataset.helpTab));
            });
        }

        // Viewport Zoom & Pan Controls
        if (d.zoomInBtn) d.zoomInBtn.addEventListener('click', () => App.viewport.zoomByStep(1));
        if (d.zoomOutBtn) d.zoomOutBtn.addEventListener('click', () => App.viewport.zoomByStep(-1));
        if (d.zoomResetBtn) d.zoomResetBtn.addEventListener('click', App.viewport.resetView);
        if (d.canvasStage) {
            d.canvasStage.addEventListener('wheel', App.viewport.handleStageWheel, { passive: false });
            d.canvasStage.addEventListener('pointerdown', App.viewport.handleStagePointerDown);
            d.canvasStage.addEventListener('pointermove', App.viewport.movePan);
            d.canvasStage.addEventListener('pointerup', App.viewport.endPan);
            d.canvasStage.addEventListener('pointercancel', App.viewport.endPan);
        }
        d.brushSizeSlider.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            state.currentBrushSize = parseInt(e.target.value, 10);
            d.brushSizeValueSpan.textContent = state.currentBrushSize;
            App.utils.updateBrushPreviewDot();
            if (state.currentTool === 'brush' && d.customCursor.style.display !== 'none') {
                App.drawing.updateCustomCursor(
                    parseFloat(d.customCursor.style.left),
                    parseFloat(d.customCursor.style.top),
                    Math.max(2, state.currentBrushSize || 2)
                );
            }
        });
        d.eraserSizeSlider.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            state.currentEraserSize = parseInt(e.target.value, 10);
            state.eraserRadius = Math.max(1, state.currentEraserSize / 2);
            d.eraserSizeValueSpan.textContent = state.currentEraserSize;
            App.utils.updateEraserPreviewDot();
            if (state.currentTool === 'eraser' && d.customCursor.style.display !== 'none') {
                App.drawing.updateCustomCursor(
                    parseFloat(d.customCursor.style.left),
                    parseFloat(d.customCursor.style.top),
                    Math.max(2, state.currentEraserSize || 2)
                );
            }
        });
        if (d.pressureToggleBtn) {
            d.pressureToggleBtn.addEventListener('click', () => {
                if (state.isAnimating) return;
                state.pressureEnabled = !state.pressureEnabled;
                d.pressureToggleBtn.classList.toggle('active', state.pressureEnabled);
                d.pressureToggleBtn.setAttribute('aria-pressed', String(state.pressureEnabled));
            });
        }
        d.backgroundColorPicker.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            state.currentBackgroundColor = e.target.value;
            App.renderer.updateCanvasView();
            App.layers.populateLayerList();
            App.persistence.scheduleAutosave();
        });
        d.colorPicker.addEventListener('input', (e) => {
            if (!state.isAnimating) {
                App.drawing.setInkColor(e.target.value, false);
            }
        });
        d.colorPicker.addEventListener('change', (e) => {
            if (!state.isAnimating) {
                App.drawing.pushRecentColor(e.target.value);
            }
        });
        d.clearBtn.addEventListener('click', App.drawing.clearActiveLayer);

        // Modals
        d.newCanvasBtn.addEventListener('click', () => {
            if (App.utils.hasDrawableStrokes()) {
                App.persistence.showConfirmDialog(
                    'Starting a new canvas will discard your current drawing and undo history. Continue?',
                    App.persistence.showNewCanvasModal
                );
            } else {
                App.persistence.showNewCanvasModal();
            }
        });
        d.confirmModalCancelBtn.addEventListener('click', App.persistence.hideConfirmDialog);
        d.confirmOverlay.addEventListener('click', App.persistence.hideConfirmDialog);
        d.confirmModalOkBtn.addEventListener('click', () => {
            const action = state.pendingConfirmAction;
            App.persistence.hideConfirmDialog();
            if (action) action();
        });
        d.cancelNewCanvasBtn.addEventListener('click', App.persistence.hideNewCanvasModal);
        d.modalOverlay.addEventListener('click', App.persistence.hideNewCanvasModal);
        d.resolutionTypeRadios.forEach((radio) => {
            radio.addEventListener('change', App.persistence.handleResolutionTypeChange);
        });
        d.createNewCanvasBtn.addEventListener('click', () => {
            const selectedType = document.querySelector('input[name="resolutionType"]:checked').value;
            let width, height;
            const name = d.drawingNameInput.value.trim();
            if (selectedType === 'preset') {
                [width, height] = d.presetResolutionSelect.value.split('x').map(Number);
            } else {
                width = parseInt(d.customWidthInput.value, 10);
                height = parseInt(d.customHeightInput.value, 10);
            }
            App.persistence.createNewCanvas(width, height, name);
        });

        // Animation, Preview & Export
        d.animateDrawingBtn.addEventListener('click', App.animation.toggleDrawingAnimation);
        d.viewModeDrawingBtn.addEventListener('click', () => App.animation.setStylePreviewMode(false));
        d.viewModePreviewBtn.addEventListener('click', () => App.animation.setStylePreviewMode(true));
        d.previewFramePrevBtn.addEventListener('click', () => App.animation.stepPreviewFrame(-1));
        d.previewFrameNextBtn.addEventListener('click', () => App.animation.stepPreviewFrame(1));
        if (d.exportBtn) d.exportBtn.addEventListener('click', App.exporter.handleExport);
        if (d.exportFormatSelect) {
            d.exportFormatSelect.addEventListener('change', (e) => {
                state.exportFormat = e.target.value;
                App.exporter.refreshExportButtonsAvailability();
                App.persistence.scheduleAutosave();
            });
        }
        if (d.exportScopeSelect) {
            d.exportScopeSelect.addEventListener('change', (e) => {
                state.exportScope = e.target.value;
                App.exporter.refreshExportButtonsAvailability();
                App.persistence.scheduleAutosave();
            });
        }
        if (d.exportTransparentBtn) {
            d.exportTransparentBtn.addEventListener('click', () => {
                if (state.isAnimating) return;
                state.exportTransparentBg = !state.exportTransparentBg;
                d.exportTransparentBtn.classList.toggle('active', state.exportTransparentBg);
                d.exportTransparentBtn.setAttribute('aria-pressed', String(state.exportTransparentBg));
                App.persistence.scheduleAutosave();
            });
        }

        App.styleEditor.bindGlobalRangeNumber(d.fidelityInput, d.fidelityNumberInput, (v) => {
            if (v === state.currentFidelity) return;
            state.currentFidelity = v;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        });
        App.styleEditor.bindGlobalRangeNumber(d.pathRandomInput, d.pathRandomNumberInput, (v) => {
            if (v === state.currentPathRandomness) return;
            state.currentPathRandomness = v;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        });
        App.styleEditor.bindGlobalRangeNumber(d.fpsInput, d.fpsNumberInput, (v) => {
            if (v === state.currentAnimationFPS) return;
            state.currentAnimationFPS = v;
            App.styleEditor.updateParamResetButtons();
            if (state.isAnimating) {
                clearInterval(state.animationIntervalId);
                state.animationIntervalId = setInterval(() => {
                    state.animationFrameCounter = (state.animationFrameCounter + 1) % Math.max(1, state.loopFrames || 4);
                    App.renderer.renderAnimationFrame(App.ctx, state.animationFrameCounter);
                }, 1000 / state.currentAnimationFPS);
            }
            App.persistence.scheduleAutosave();
        });
        App.styleEditor.bindGlobalRangeNumber(d.loopFramesInput, d.loopFramesNumberInput, (v) => {
            const nextLoop = Math.max(1, Math.round(v));
            if (nextLoop === state.loopFrames) return;
            state.loopFrames = nextLoop;
            App.styleEditor.updateParamResetButtons();
            if (state.isStylePreviewMode) {
                App.animation.updatePreviewFrameLabel();
                App.animation.refreshStylePreviewIfActive();
            }
            App.persistence.scheduleAutosave();
        });
        d.boilSeedInput.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            let nextSeed = parseInt(e.target.value, 10);
            if (isNaN(nextSeed)) return;
            nextSeed = Math.min(99999, Math.max(1, nextSeed));
            d.boilSeedInput.value = nextSeed;
            if (nextSeed === state.boilSeed) return;
            state.boilSeed = nextSeed;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        });
        d.reseedBoilBtn.addEventListener('click', () => {
            if (state.isAnimating) return;
            state.boilSeed = Math.floor(Math.random() * 99999) + 1;
            d.boilSeedInput.value = state.boilSeed;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        });

        // Global FX Runner Sub-group (excluded from style presets)
        const onFxRunnerChanged = () => {
            App.styleEditor.syncFxRunnerUI();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        };
        if (d.fxRunnerEnabledInput) {
            d.fxRunnerEnabledInput.addEventListener('change', (e) => {
                if (state.isAnimating) return;
                state.fxRunner.enabled = e.target.checked;
                onFxRunnerChanged();
            });
        }
        if (d.fxRunnerDirectionSelect) {
            d.fxRunnerDirectionSelect.addEventListener('change', (e) => {
                if (state.isAnimating) return;
                state.fxRunner.direction = e.target.value;
                onFxRunnerChanged();
            });
        }
        if (d.fxRunnerOffModeSelect) {
            d.fxRunnerOffModeSelect.addEventListener('change', (e) => {
                if (state.isAnimating) return;
                state.fxRunner.offMode = e.target.value;
                onFxRunnerChanged();
            });
        }
        if (d.fxRunnerLoopInput) {
            d.fxRunnerLoopInput.addEventListener('change', (e) => {
                if (state.isAnimating) return;
                state.fxRunner.loop = e.target.checked;
                onFxRunnerChanged();
            });
        }
        const bindFxRange = (rangeEl, numEl, key) => {
            if (!rangeEl || !numEl) return;
            App.styleEditor.bindGlobalRangeNumber(rangeEl, numEl, (v) => {
                if (v === state.fxRunner[key]) return;
                state.fxRunner[key] = v;
                App.styleEditor.updateParamResetButtons();
                App.animation.refreshStylePreviewIfActive();
                App.persistence.scheduleAutosave();
            });
        };
        bindFxRange(d.fxRunnerStartPosInput, d.fxRunnerStartPosNumberInput, 'startPos');
        bindFxRange(d.fxRunnerLengthInput, d.fxRunnerLengthNumberInput, 'fxLength');
        bindFxRange(d.fxRunnerSpeedInput, d.fxRunnerSpeedNumberInput, 'speed');
        bindFxRange(d.fxRunnerSpaceInput, d.fxRunnerSpaceNumberInput, 'loopSpace');
        bindFxRange(d.fxRunnerRandomInput, d.fxRunnerRandomNumberInput, 'randomize');
        bindFxRange(d.fxRunnerStaggerInput, d.fxRunnerStaggerNumberInput, 'stagger');
        App.styleEditor.syncFxRunnerUI();

        window.addEventListener('beforeunload', App.persistence.flushAutosave);

        // Canvas unified Pointer Events (mouse, touch, stylus pressure)
        d.canvas.addEventListener('pointerdown', App.drawing.startDrawing);
        d.canvas.addEventListener('pointermove', App.drawing.handlePointerMove);
        d.canvas.addEventListener('pointerup', App.drawing.stopDrawing);
        d.canvas.addEventListener('pointercancel', App.drawing.stopDrawing);
        d.canvas.addEventListener('pointerleave', () => {
            if (!state.isDrawing && !state.isErasing) {
                App.drawing.hideCustomCursor();
            }
        });

        // History & Keyboard Shortcuts
        d.undoBtn.addEventListener('click', App.history.undo);
        d.redoBtn.addEventListener('click', App.history.redo);
        const TEXT_INPUT_TYPES = new Set(['text', 'number', 'search', 'email', 'password', 'url', 'tel']);
        function isTextInputFocused() {
            const el = document.activeElement;
            if (!el) return false;
            if (el.isContentEditable) return true;
            if (el.tagName === 'TEXTAREA') return true;
            if (el.tagName === 'INPUT') {
                return TEXT_INPUT_TYPES.has((el.type || 'text').toLowerCase());
            }
            return false;
        }
        // Release focus from selects after picking a value so global shortcuts stay active
        document.addEventListener('change', (e) => {
            if (e.target && e.target.tagName === 'SELECT') {
                e.target.blur();
            }
        });

        document.addEventListener('keydown', (e) => {
            const activeEl = document.activeElement;
            const tag = activeEl?.tagName;
            const isRangeFocused = tag === 'INPUT' && activeEl.type === 'range';

            if (d.helpModal && d.helpModal.style.display === 'flex') {
                if (e.key === 'Escape' || (e.key === '?' && !isTextInputFocused())) {
                    e.preventDefault();
                    hideHelpModal();
                }
                return;
            }
            if (state.paletteOpen && e.key === 'Escape') {
                e.preventDefault();
                App.drawing.toggleColorPalette(false);
                return;
            }
            if (d.confirmModal.style.display === 'block') {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    App.persistence.hideConfirmDialog();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    d.confirmModalOkBtn.click();
                }
                return;
            }
            if (d.newCanvasModal.style.display === 'block') {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    App.persistence.hideNewCanvasModal();
                    return;
                }
                if (e.key === 'Enter' && tag !== 'SELECT') {
                    e.preventDefault();
                    d.createNewCanvasBtn.click();
                    return;
                }
                if (e.key === '?' && !isTextInputFocused() && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    e.preventDefault();
                    showHelpModal();
                    return;
                }
                return;
            }
            if (d.styleNameModal.style.display === 'block') return;
            if (isTextInputFocused()) return;
            if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                showHelpModal();
                return;
            }

            if (e.code === 'Space') {
                e.preventDefault();
                if (isRangeFocused || tag === 'SELECT' || tag === 'BUTTON') activeEl.blur();
                if (!e.repeat) App.viewport.setSpacePressed(true);
                return;
            }
            if (state.reference?.isEditing) {
                if (e.key === 'Escape' || e.key === 'Enter') {
                    e.preventDefault();
                    App.reference.setEditMode(false);
                    return;
                }
                if (!isRangeFocused) {
                    const step = e.shiftKey ? 10 : 1;
                    if (e.key === 'ArrowLeft') { e.preventDefault(); App.reference.nudge(-step, 0); return; }
                    if (e.key === 'ArrowRight') { e.preventDefault(); App.reference.nudge(step, 0); return; }
                    if (e.key === 'ArrowUp') { e.preventDefault(); App.reference.nudge(0, -step); return; }
                    if (e.key === 'ArrowDown') { e.preventDefault(); App.reference.nudge(0, step); return; }
                }
            }
            if (!isRangeFocused && App.pathEditor?.handleKeyDown(e)) {
                return;
            }
            if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'SELECT') {
                e.preventDefault();
                if (!d.animateDrawingBtn.disabled) App.animation.toggleDrawingAnimation();
                return;
            }
            if (e.ctrlKey || e.metaKey) {
                if (e.key === '0') {
                    e.preventDefault();
                    App.viewport.resetView();
                    return;
                } else if (e.key === '=' || e.key === '+') {
                    e.preventDefault();
                    App.viewport.zoomByStep(1);
                    return;
                } else if (e.key === '-') {
                    e.preventDefault();
                    App.viewport.zoomByStep(-1);
                    return;
                }
            }
            if (state.isAnimating) return;

            if (e.ctrlKey || e.metaKey) {
                if (e.key === 'z' || e.key === 'Z') {
                    e.preventDefault();
                    if (e.shiftKey) App.history.redo();
                    else App.history.undo();
                } else if (e.key === 'y' || e.key === 'Y') {
                    e.preventDefault();
                    App.history.redo();
                }
            } else if (!e.altKey) {
                if (e.key === 'b' || e.key === 'B') {
                    App.drawing.switchTool('brush');
                } else if (e.key === 'e' || e.key === 'E') {
                    App.drawing.switchTool('eraser');
                } else if (e.key === 'p' || e.key === 'P') {
                    App.drawing.switchTool('pathEditor');
                } else if (e.key === 'h' || e.key === 'H') {
                    App.drawing.switchTool('hand');
                } else if (e.key === 'i' || e.key === 'I') {
                    App.drawing.switchTool('eyedropper');
                } else if (e.key === '[' || e.key === ']') {
                    const delta = e.key === '[' ? -2 : 2;
                    const activeSlider = state.currentTool === 'eraser' ? d.eraserSizeSlider : d.brushSizeSlider;
                    const min = parseInt(activeSlider.min, 10);
                    const max = parseInt(activeSlider.max, 10);
                    const current = parseInt(activeSlider.value, 10);
                    activeSlider.value = Math.min(max, Math.max(min, current + delta));
                    activeSlider.dispatchEvent(new Event('input'));
                }
            }
        });
        document.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                App.viewport.setSpacePressed(false);
            }
        });
        window.addEventListener('blur', () => {
            App.viewport.setSpacePressed(false);
            App.viewport.endPan();
        });
    }

    function initializeApp() {
        const state = App.state;
        const d = App.dom;

        state.currentColor = d.colorPicker.value;
        state.currentBackgroundColor = d.backgroundColorPicker.value;
        state.currentBrushSize = parseInt(d.brushSizeSlider.value, 10);
        state.currentEraserSize = parseInt(d.eraserSizeSlider.value, 10);
        state.eraserRadius = Math.max(1, state.currentEraserSize / 2);
        state.currentFidelity = parseInt(d.fidelityInput.value, 10);
        state.currentPathRandomness = parseInt(d.pathRandomInput.value, 10);
        state.currentAnimationFPS = parseInt(d.fpsInput.value, 10);
        state.loopFrames = parseInt(d.loopFramesInput.value, 10) || 4;
        state.boilSeed = parseInt(d.boilSeedInput.value, 10) || 1;

        if (state.layers.length === 0) {
            state.layers.push(App.layers.createLayer('Layer 1'));
        }
        if (!state.activeLayerId || !state.layers.find((l) => l.id === state.activeLayerId)) {
            state.activeLayerId = state.layers[0]?.id || null;
        }

        App.layers.populateLayerList();
        App.renderer.updateCanvasView();

        App.styleEditor.loadStylesFromStorage();
        App.styleEditor.populateStyleSelector();
        if (App.sketchStyles.length > 0) {
            App.styleEditor.displayStyleForEditing(d.styleSelect.selectedIndex >= 0 ? d.styleSelect.selectedIndex : 0);
        }
        App.layers.normalizeLayers();
        App.layers.syncActiveLayerControls();

        bindEvents();

        App.utils.updateResolutionDisplay();
        App.utils.updateDrawingNameDisplay();
        App.utils.updateBrushPreviewDot();
        App.utils.updateEraserPreviewDot();
        App.drawing.renderRecentColors();
        App.history.updateUndoRedoButtons();
        App.styleEditor.updateDeleteButtonStyle();
        App.layers.populateLayerList();
        setControlsDisabled(false);
        App.drawing.switchTool('brush');
    }

    App.ui = { setControlsDisabled };
    App.initializeApp = initializeApp;

    initializeApp();
    if (!App.persistence.restoreDraftFromStorage()) {
        App.persistence.showNewCanvasModal();
    }
})(window.DrawApp = window.DrawApp || {});
