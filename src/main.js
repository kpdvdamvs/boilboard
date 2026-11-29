(function (App) {
    'use strict';

    const closeTimers = new WeakMap();
    const modalReturnFocus = new WeakMap();
    let toastTimerId = null;

    function getFocusableElements(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )).filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));
    }

    function getActiveOpenModal() {
        const d = App.dom;
        if (!d) return null;
        return [d.confirmModal, d.autoTraceModal, d.svgImportModal, d.styleNameModal, d.helpModal, d.newCanvasModal]
            .find((m) => isModalOpen(m)) || null;
    }

    function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function syncSlidingPill(container, activeSelector = '.active', instant = false) {
        if (!container) return;
        const pill = container.querySelector('.t-tabs-pill');
        const activeBtn = container.querySelector(activeSelector);
        if (!pill || !activeBtn) return;
        const left = activeBtn.offsetLeft;
        const width = activeBtn.offsetWidth;
        if (width <= 0) return;
        if (instant || prefersReducedMotion()) {
            pill.style.transition = 'none';
            pill.style.width = `${width}px`;
            pill.style.transform = `translateX(${left}px)`;
            void pill.offsetWidth;
            pill.style.transition = '';
        } else {
            pill.style.width = `${width}px`;
            pill.style.transform = `translateX(${left}px)`;
        }
    }

    function clearPendingClose(el) {
        if (!el) return;
        const id = closeTimers.get(el);
        if (id) {
            clearTimeout(id);
            closeTimers.delete(el);
        }
    }

    function openModal(modalEl, overlayEl, displayMode = 'block') {
        if (!modalEl) return;
        clearPendingClose(modalEl);
        clearPendingClose(overlayEl);
        if (document.activeElement && document.activeElement !== document.body && !modalEl.contains(document.activeElement)) {
            modalReturnFocus.set(modalEl, document.activeElement);
        }
        if (overlayEl) {
            overlayEl.classList.remove('is-closing');
            overlayEl.style.display = 'block';
        }
        modalEl.classList.remove('is-closing');
        modalEl.style.display = displayMode;
        void modalEl.offsetWidth;
        if (overlayEl) overlayEl.classList.add('is-open');
        modalEl.classList.add('is-open');
    }

    function closeModal(modalEl, overlayEl) {
        if (!modalEl) return;
        clearPendingClose(modalEl);
        clearPendingClose(overlayEl);
        const returnFocusEl = modalReturnFocus.get(modalEl);
        modalReturnFocus.delete(modalEl);
        const wasVisible = modalEl.style.display !== 'none' && modalEl.style.display !== '';
        modalEl.classList.remove('is-open');
        if (overlayEl) overlayEl.classList.remove('is-open');
        const restoreFocus = () => {
            if (returnFocusEl && returnFocusEl.isConnected && !returnFocusEl.disabled && typeof returnFocusEl.focus === 'function') {
                returnFocusEl.focus();
            }
        };
        if (!wasVisible || prefersReducedMotion()) {
            modalEl.classList.remove('is-closing');
            modalEl.style.display = 'none';
            if (overlayEl) {
                overlayEl.classList.remove('is-closing');
                overlayEl.style.display = 'none';
            }
            restoreFocus();
            return;
        }
        modalEl.classList.add('is-closing');
        if (overlayEl) overlayEl.classList.add('is-closing');
        const id = setTimeout(() => {
            modalEl.classList.remove('is-closing');
            modalEl.style.display = 'none';
            if (overlayEl) {
                overlayEl.classList.remove('is-closing');
                overlayEl.style.display = 'none';
            }
            closeTimers.delete(modalEl);
            restoreFocus();
        }, 160);
        closeTimers.set(modalEl, id);
    }

    function isModalOpen(modalEl) {
        return Boolean(modalEl && modalEl.classList.contains('is-open'));
    }

    function setPopoverOpen(el, open, displayMode = 'flex') {
        if (!el) return;
        clearPendingClose(el);
        if (open) {
            el.classList.remove('is-closing');
            if (el.style.display !== displayMode) {
                el.style.display = displayMode;
                void el.offsetWidth;
            }
            el.classList.add('is-open');
        } else {
            const wasOpen = el.classList.contains('is-open') || (el.style.display !== 'none' && el.style.display !== '');
            el.classList.remove('is-open');
            if (!wasOpen || prefersReducedMotion()) {
                el.classList.remove('is-closing');
                el.style.display = 'none';
                return;
            }
            el.classList.add('is-closing');
            const id = setTimeout(() => {
                el.classList.remove('is-closing');
                el.style.display = 'none';
                closeTimers.delete(el);
            }, 160);
            closeTimers.set(el, id);
        }
    }

    function showToast(message, tone = 'default', durationMs = 2100) {
        const el = App.dom?.studioToast;
        if (!el || !message) return;
        if (toastTimerId) {
            clearTimeout(toastTimerId);
            toastTimerId = null;
        }
        el.textContent = message;
        el.classList.remove('tone-success', 'tone-amber', 'tone-danger');
        if (tone === 'success') el.classList.add('tone-success');
        else if (tone === 'amber') el.classList.add('tone-amber');
        else if (tone === 'danger') el.classList.add('tone-danger');
        el.classList.add('is-open');
        toastTimerId = setTimeout(() => {
            el.classList.remove('is-open');
            toastTimerId = null;
        }, durationMs);
    }

    function setControlsDisabled(globallyDisabled) {
        const state = App.state;
        const d = App.dom;
        const isHistoryAvailableForUndo = state.layerHistoryIndex >= 0;
        const isHistoryAvailableForRedo = state.layerHistoryIndex < state.layerHistory.length - 1;
        const canSaveLoad = !state.isAnimating && !globallyDisabled;
        const activeLayer = App.layers.getActiveLayer();
        const areAnyLayersDrawable = App.utils.hasDrawableStrokes();
        const hasVisibleDrawable = App.utils.hasVisibleDrawableStrokes();
        const canDeleteLayer = state.layers.length > 1;
        const canDeleteStyle = App.sketchStyles.length > 1;

        d.newCanvasBtn.disabled = globallyDisabled || state.isAnimating;
        d.saveBtn.disabled = !canSaveLoad;
        d.loadBtn.disabled = !canSaveLoad;
        d.clearBtn.disabled = globallyDisabled || !activeLayer || state.isAnimating;
        d.backgroundColorPicker.disabled = globallyDisabled || state.isAnimating;
        d.colorPicker.disabled = globallyDisabled || (state.currentTool !== 'brush' && state.currentTool !== 'pathEditor' && state.currentTool !== 'shape') || state.isAnimating;
        if (d.colorPaletteBtn) d.colorPaletteBtn.disabled = globallyDisabled || state.isAnimating;
        if (state.isAnimating && state.paletteOpen && App.drawing?.toggleColorPalette) {
            App.drawing.toggleColorPalette(false);
        }
        if (state.isAnimating && state.shapeTool?.pickerOpen && App.shapes?.toggleShapePicker) {
            App.shapes.toggleShapePicker(false);
        }
        if (state.isAnimating && state.shapeTool?.fillOpen && App.shapes?.toggleFillPopover) {
            App.shapes.toggleFillPopover(false);
        }
        if (state.isAnimating && App.pathEditor?.toggleFillPopover) {
            App.pathEditor.toggleFillPopover(false);
        }
        if (d.shapeFillBtn) d.shapeFillBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.brushFillColorInput) d.brushFillColorInput.disabled = globallyDisabled || state.isAnimating;
        if (d.brushFillAlphaSlider) d.brushFillAlphaSlider.disabled = globallyDisabled || state.isAnimating;
        if (d.brushFillInvertBtn) d.brushFillInvertBtn.disabled = globallyDisabled || state.isAnimating || (state.brushFillMode || 'stroke') === 'stroke';
        if (d.brushFillModeGroup) {
            d.brushFillModeGroup.querySelectorAll('button').forEach((b) => { b.disabled = globallyDisabled || state.isAnimating; });
        }
        d.brushSizeSlider.disabled = globallyDisabled || state.isAnimating;
        if (d.brushOptionsBtn) d.brushOptionsBtn.disabled = globallyDisabled || state.isAnimating;
        if (state.isAnimating && d.brushOptionsPopover && d.brushOptionsPopover.classList.contains('is-open')) {
            setPopoverOpen(d.brushOptionsPopover, false, 'flex');
            if (d.brushOptionsBtn) {
                d.brushOptionsBtn.classList.remove('active');
                d.brushOptionsBtn.setAttribute('aria-expanded', 'false');
            }
        }
        if (d.brushSmoothSlider) d.brushSmoothSlider.disabled = globallyDisabled || state.isAnimating;
        d.eraserSizeSlider.disabled = globallyDisabled || state.isAnimating;
        if (d.shapeSizeSlider) d.shapeSizeSlider.disabled = globallyDisabled || state.isAnimating;
        if (d.shapePickerToggleBtn) d.shapePickerToggleBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.shapeSquareLockBtn) d.shapeSquareLockBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.pressureToggleBtn) d.pressureToggleBtn.disabled = globallyDisabled || state.isAnimating;
        d.toolBrushBtn.disabled = globallyDisabled || state.isAnimating;
        d.toolEraserBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolPathEditorBtn) d.toolPathEditorBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolHandBtn) d.toolHandBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolEyedropperBtn) d.toolEyedropperBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.toolShapeBtn) d.toolShapeBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.refImageBtn) d.refImageBtn.disabled = globallyDisabled || state.isAnimating;
        if (d.importSvgBtn) d.importSvgBtn.disabled = globallyDisabled || state.isAnimating;
        const refHudLocked = globallyDisabled || state.isAnimating;
        if (d.refToggleBtn) d.refToggleBtn.disabled = refHudLocked;
        if (d.refOpacitySlider) d.refOpacitySlider.disabled = refHudLocked;
        if (d.refAutoTraceBtn) d.refAutoTraceBtn.disabled = refHudLocked;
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
            d.layerList.querySelectorAll('.layer-action-btn, .layer-inline-opacity-slider, .layer-blend-select').forEach((el) => {
                el.disabled = lockInline;
            });
        }
        App.layers.updateLayerDeleteButton(globallyDisabled);
        App.layers.updateLayerSoloButtons?.(globallyDisabled);
        App.layers.updateMoveLayerButtons(globallyDisabled);
        App.layers.updateMergeSplitButtons(globallyDisabled);

        d.styleEditorDiv.querySelectorAll('input, select, button').forEach((el) => {
            el.disabled = globallyDisabled || state.isAnimating;
        });
        if (d.timelinePanel) {
            d.timelinePanel.querySelectorAll('input, select, button').forEach((el) => {
                el.disabled = globallyDisabled || state.isAnimating;
            });
        }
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
        const isLoopOnlyFormat = exportFmt === 'spritesheet' || exportFmt === 'spritesheet-json' || exportFmt === 'apng' || exportFmt === 'svg';
        const isNoAlphaFormat = exportFmt === 'mp4';
        d.exportDurationInput.disabled = globallyDisabled || state.isAnimating || isLoopOnlyFormat;
        if (d.exportTransparentBtn) d.exportTransparentBtn.disabled = globallyDisabled || state.isAnimating || isNoAlphaFormat;
        if (d.exportFormatSelect) d.exportFormatSelect.disabled = globallyDisabled || state.isAnimating;
        if (d.exportScopeSelect) d.exportScopeSelect.disabled = globallyDisabled || state.isAnimating;
        d.fpsInput.disabled = globallyDisabled || state.isAnimating;
        d.fpsNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.loopFramesInput.disabled = globallyDisabled || state.isAnimating;
        d.loopFramesNumberInput.disabled = globallyDisabled || state.isAnimating;
        d.boilSeedInput.disabled = globallyDisabled || state.isAnimating;
        d.reseedBoilBtn.disabled = globallyDisabled || state.isAnimating;
        const fxLocked = globallyDisabled || state.isAnimating;
        const activeFxLoop = Boolean(App.styleEditor?.getActiveLayerStyle?.()?.fxRunner?.loop);
        if (d.fxRunnerSpaceInput) d.fxRunnerSpaceInput.disabled = fxLocked || !activeFxLoop;
        if (d.fxRunnerSpaceNumberInput) d.fxRunnerSpaceNumberInput.disabled = fxLocked || !activeFxLoop;

        d.viewModeDrawingBtn.disabled = globallyDisabled || state.isAnimating;
        d.viewModePreviewBtn.disabled = globallyDisabled || state.isAnimating;
        const previewFrameLocked = globallyDisabled || state.isAnimating || !state.isStylePreviewMode;
        if (d.previewFrameControls) {
            d.previewFrameControls.classList.toggle('is-disabled', previewFrameLocked);
            d.previewFrameControls.setAttribute('aria-disabled', String(previewFrameLocked));
        }
        d.previewFramePrevBtn.disabled = previewFrameLocked || state.previewFrameIndex <= 1;
        d.previewFrameNextBtn.disabled = previewFrameLocked || state.previewFrameIndex >= Math.max(1, state.loopFrames || 4);

        const canExport = App.exporter?.hasExportableContent ? App.exporter.hasExportableContent() : areAnyLayersDrawable;
        const setAnimLabel = (text) => {
            const lbl = d.animateDrawingBtn?.querySelector('.anim-btn-label');
            if (lbl) lbl.textContent = text;
            else if (d.animateDrawingBtn) d.animateDrawingBtn.textContent = text;
        };
        if (state.isAnimating) {
            d.animateDrawingBtn.disabled = false;
            setAnimLabel('Stop Animation');
            d.animateDrawingBtn.classList.add('is-animating');
            if (d.exportBtn) d.exportBtn.disabled = true;
            if (d.copySvgBtn) d.copySvgBtn.disabled = true;
        } else {
            setAnimLabel('Start Animation');
            d.animateDrawingBtn.classList.remove('is-animating');
            d.animateDrawingBtn.disabled = globallyDisabled || !hasVisibleDrawable;
            if (d.exportBtn) d.exportBtn.disabled = globallyDisabled || !canExport;
            if (d.copySvgBtn) d.copySvgBtn.disabled = globallyDisabled || !canExport;
        }
    }

    function bindEvents() {
        const d = App.dom;
        const state = App.state;

        // Layer Style & Preset Template Controls
        d.styleSelect.addEventListener('change', (e) => {
            const idx = parseInt(e.target.value, 10);
            App.styleEditor.applyPresetToActiveLayer(idx, true);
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
        d.styleNameInput.addEventListener('input', App.styleEditor.clearStyleNameError);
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
        if (d.mergeLayersBtn) d.mergeLayersBtn.addEventListener('click', App.layers.mergeSelectedLayers);
        if (d.splitLayerBtn) d.splitLayerBtn.addEventListener('click', () => App.layers.splitActiveLayer());

        // Draggable splitter between Layers card and Timeline/Style cards
        if (d.inspectorSplitHandle && d.layerPanel) {
            const SPLIT_STORAGE_KEY = 'boilboard_layers_panel_h_v1';
            try {
                const savedH = parseInt(localStorage.getItem(SPLIT_STORAGE_KEY), 10);
                if (Number.isFinite(savedH) && savedH >= 175 && savedH <= 640) {
                    d.layerPanel.style.height = `${savedH}px`;
                }
            } catch {}

            let splitDrag = null;
            const clampPanelHeight = (rawH) => {
                const sidebar = d.layerPanel.parentElement;
                const maxH = sidebar ? Math.max(220, Math.floor(sidebar.clientHeight * 0.68)) : 560;
                return Math.max(175, Math.min(maxH, Math.round(rawH)));
            };
            d.inspectorSplitHandle.addEventListener('pointerdown', (e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                splitDrag = {
                    pointerId: e.pointerId,
                    startY: e.clientY,
                    startH: d.layerPanel.getBoundingClientRect().height
                };
                d.inspectorSplitHandle.classList.add('is-dragging');
                try { d.inspectorSplitHandle.setPointerCapture(e.pointerId); } catch {}
            });
            d.inspectorSplitHandle.addEventListener('pointermove', (e) => {
                if (!splitDrag || e.pointerId !== splitDrag.pointerId) return;
                const nextH = clampPanelHeight(splitDrag.startH + (e.clientY - splitDrag.startY));
                d.layerPanel.style.height = `${nextH}px`;
            });
            const endSplitDrag = (e) => {
                if (!splitDrag || (e && e.pointerId !== splitDrag.pointerId)) return;
                const pid = splitDrag.pointerId;
                splitDrag = null;
                d.inspectorSplitHandle.classList.remove('is-dragging');
                try { d.inspectorSplitHandle.releasePointerCapture(pid); } catch {}
                const finalH = Math.round(d.layerPanel.getBoundingClientRect().height);
                try { localStorage.setItem(SPLIT_STORAGE_KEY, String(finalH)); } catch {}
            };
            d.inspectorSplitHandle.addEventListener('pointerup', endSplitDrag);
            d.inspectorSplitHandle.addEventListener('pointercancel', endSplitDrag);
            d.inspectorSplitHandle.addEventListener('dblclick', () => {
                d.layerPanel.style.height = '';
                try { localStorage.removeItem(SPLIT_STORAGE_KEY); } catch {}
            });
        }

        // Tools & Drawing Controls
        d.toolBrushBtn.addEventListener('click', () => App.drawing.switchTool('brush'));
        d.toolEraserBtn.addEventListener('click', () => App.drawing.switchTool('eraser'));
        if (d.toolHandBtn) d.toolHandBtn.addEventListener('click', () => App.drawing.switchTool('hand'));
        if (d.toolEyedropperBtn) d.toolEyedropperBtn.addEventListener('click', () => App.drawing.switchTool('eyedropper'));

        // Reference Tracing Image Overlay & Auto-Trace (excluded from exports)
        App.reference.bindEvents();
        App.autoTrace?.init?.();

        // Path Editor Tool (edit nodes, density, add/delete & connect paths)
        App.pathEditor.bindEvents();

        // Shape Tool (prepared vector shapes with live preview)
        App.shapes?.bindEvents?.();

        // SVG Import (upload, drop, or Ctrl+V raw SVG as editable boiling strokes)
        App.svgImport?.bindEvents?.();

        // Color Palette Popover (Studio, Neon, Pastel, Ink + Pinned colors)
        App.drawing.bindColorPaletteEvents();

        // Help Modal (Guide, Shortcuts, Styles & FX, Tips)
        function showHelpModal(tabName = null) {
            if (!d.helpModal || !d.helpOverlay) return;
            openModal(d.helpModal, d.helpOverlay, 'flex');
            if (tabName) {
                setHelpTab(tabName, true);
            } else {
                syncSlidingPill(d.helpTabsContainer, '.help-tab.active', true);
            }
        }
        function hideHelpModal() {
            if (!d.helpModal || !d.helpOverlay) return;
            closeModal(d.helpModal, d.helpOverlay);
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
        }
        function setHelpTab(tabName, instant = false) {
            if (!d.helpModal) return;
            d.helpModal.querySelectorAll('.help-tab').forEach((btn) => {
                const isMatch = btn.dataset.helpTab === tabName;
                btn.classList.toggle('active', isMatch);
                btn.setAttribute('aria-selected', String(isMatch));
            });
            d.helpModal.querySelectorAll('.help-panel').forEach((panel) => {
                panel.classList.toggle('active', panel.dataset.helpPanel === tabName);
            });
            syncSlidingPill(d.helpTabsContainer, '.help-tab.active', instant);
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
        const setBrushOptionsOpen = (open) => {
            if (!d.brushOptionsPopover || !d.brushOptionsBtn) return;
            const next = state.isAnimating ? false : Boolean(open);
            setPopoverOpen(d.brushOptionsPopover, next, 'flex');
            d.brushOptionsBtn.classList.toggle('active', next);
            d.brushOptionsBtn.setAttribute('aria-expanded', String(next));
        };
        if (d.brushOptionsBtn && d.brushOptionsPopover) {
            d.brushOptionsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                setBrushOptionsOpen(!d.brushOptionsPopover.classList.contains('is-open'));
            });
            document.addEventListener('pointerdown', (e) => {
                if (!d.brushOptionsPopover.classList.contains('is-open')) return;
                if (d.brushOptionsPopover.contains(e.target) || d.brushOptionsBtn.contains(e.target)) return;
                setBrushOptionsOpen(false);
            });
        }
        if (d.brushSmoothSlider) {
            d.brushSmoothSlider.addEventListener('input', (e) => {
                if (state.isAnimating) return;
                const val = parseInt(e.target.value, 10);
                state.brushSmoothing = isNaN(val) ? 0 : Math.max(0, Math.min(100, val));
                if (d.brushSmoothValueSpan) d.brushSmoothValueSpan.textContent = String(state.brushSmoothing);
                App.drawing.syncBrushFillUI();
            });
        }
        if (d.brushFillModeGroup) {
            d.brushFillModeGroup.querySelectorAll('button[data-fill-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (state.isAnimating) return;
                    state.brushFillMode = btn.dataset.fillMode || 'stroke';
                    App.drawing.syncBrushFillUI();
                });
            });
        }
        if (d.brushFillColorInput) {
            const onBrushFillColor = (e) => {
                state.brushFillColor = e.target.value;
            };
            d.brushFillColorInput.addEventListener('input', onBrushFillColor);
            d.brushFillColorInput.addEventListener('change', onBrushFillColor);
        }
        if (d.brushFillAlphaSlider) {
            d.brushFillAlphaSlider.addEventListener('input', (e) => {
                const pct = Math.max(5, Math.min(100, parseInt(e.target.value, 10) || 100));
                state.brushFillAlpha = pct / 100;
                App.drawing.syncBrushFillUI();
            });
        }
        if (d.brushFillInvertBtn) {
            d.brushFillInvertBtn.addEventListener('click', () => {
                if (state.isAnimating || state.brushFillMode === 'stroke') return;
                state.brushFillInverted = !state.brushFillInverted;
                App.drawing.syncBrushFillUI();
            });
        }
        App.drawing.syncBrushFillUI();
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
                App.drawing.syncBrushFillUI();
            });
        }
        let bgColorFxTimerId = null;
        let bgColorDraftRafId = null;
        const flushBgColorPreview = (refreshLayers = true) => {
            if (bgColorFxTimerId) { clearTimeout(bgColorFxTimerId); bgColorFxTimerId = null; }
            if (bgColorDraftRafId) { cancelAnimationFrame(bgColorDraftRafId); bgColorDraftRafId = null; }
            App.renderer.updateCanvasView();
            if (refreshLayers) App.layers.populateLayerList();
        };
        d.backgroundColorPicker.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            state.currentBackgroundColor = e.target.value;
            if (state.isStylePreviewMode) {
                if (!bgColorDraftRafId) {
                    bgColorDraftRafId = requestAnimationFrame(() => {
                        bgColorDraftRafId = null;
                        App.renderer.renderSimpleVisibleCanvas();
                        if (App.pathEditor?.isActive()) App.pathEditor.renderOverlay();
                    });
                }
                if (bgColorFxTimerId) clearTimeout(bgColorFxTimerId);
                bgColorFxTimerId = setTimeout(() => flushBgColorPreview(true), 180);
            } else {
                App.renderer.updateCanvasView();
            }
            App.persistence.scheduleAutosave();
        });
        d.backgroundColorPicker.addEventListener('change', () => {
            if (state.isAnimating) return;
            flushBgColorPreview(true);
        });
        d.colorPicker.addEventListener('input', (e) => {
            if (state.isAnimating) return;
            App.drawing.setInkColor(e.target.value, false);
            if (state.currentTool === 'pathEditor' && state.pathEditor?.mode !== 'connect' && state.pathEditor?.selectedStrokeIdx >= 0) {
                App.pathEditor?.previewSelectedPathColor?.(e.target.value);
            }
        });
        d.colorPicker.addEventListener('change', (e) => {
            if (state.isAnimating) return;
            App.drawing.pushRecentColor(e.target.value);
            if (state.currentTool === 'pathEditor' && state.pathEditor?.mode !== 'connect' && state.pathEditor?.selectedStrokeIdx >= 0) {
                App.pathEditor?.previewSelectedPathColor?.(e.target.value);
                App.pathEditor?.finishColorSession?.(true);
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
        if (d.loadFromNewModalBtn) {
            d.loadFromNewModalBtn.addEventListener('click', () => {
                App.persistence.triggerLoadFile();
            });
        }
        d.modalOverlay.addEventListener('click', App.persistence.hideNewCanvasModal);
        d.resolutionTypeRadios.forEach((radio) => {
            radio.addEventListener('change', App.persistence.handleResolutionTypeChange);
        });
        [d.customWidthInput, d.customHeightInput].forEach((inputEl) => {
            if (!inputEl) return;
            inputEl.addEventListener('input', App.persistence.clearNewCanvasError);
        });
        d.createNewCanvasBtn.addEventListener('click', () => {
            const selectedType = document.querySelector('input[name="resolutionType"]:checked').value;
            let width, height;
            const name = d.drawingNameInput.value.trim();
            if (selectedType === 'preset') {
                [width, height] = d.presetResolutionSelect.value.split('x').map(Number);
            } else {
                const rawW = d.customWidthInput.value.trim();
                const rawH = d.customHeightInput.value.trim();
                width = rawW === '' ? NaN : Number(rawW);
                height = rawH === '' ? NaN : Number(rawH);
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
        if (d.copySvgBtn) d.copySvgBtn.addEventListener('click', () => App.exporter.handleCopyEmbeddableSvg());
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

        App.styleEditor.bindGlobalRangeNumber(d.fpsInput, d.fpsNumberInput, (v) => {
            if (v === state.currentAnimationFPS) return;
            state.currentAnimationFPS = v;
            App.styleEditor.updateTimelineSummary();
            App.styleEditor.updateParamResetButtons();
            if (state.isAnimating && App.animation?.restartIntervalIfRunning) {
                App.animation.restartIntervalIfRunning();
            }
            App.persistence.scheduleAutosave();
        });
        App.styleEditor.bindGlobalRangeNumber(d.loopFramesInput, d.loopFramesNumberInput, (v) => {
            const nextLoop = Math.max(1, Math.round(v));
            if (nextLoop === state.loopFrames) return;
            state.loopFrames = nextLoop;
            App.styleEditor.updateTimelineSummary();
            App.styleEditor.updateParamResetButtons();
            if (state.isStylePreviewMode) {
                App.animation.updatePreviewFrameLabel();
                App.animation.refreshStylePreviewIfActive();
            }
            App.persistence.scheduleAutosave();
        });
        const commitBoilSeed = (isFinal = false) => {
            if (state.isAnimating) return;
            const raw = String(d.boilSeedInput.value ?? '').trim();
            if (!raw) {
                if (isFinal) d.boilSeedInput.value = state.boilSeed;
                return;
            }
            let nextSeed = parseInt(raw, 10);
            if (isNaN(nextSeed)) {
                if (isFinal) d.boilSeedInput.value = state.boilSeed;
                return;
            }
            nextSeed = Math.min(99999, Math.max(1, nextSeed));
            if (isFinal) d.boilSeedInput.value = nextSeed;
            if (nextSeed === state.boilSeed) return;
            state.boilSeed = nextSeed;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
        };
        d.boilSeedInput.addEventListener('input', () => commitBoilSeed(false));
        d.boilSeedInput.addEventListener('change', () => commitBoilSeed(true));
        d.boilSeedInput.addEventListener('blur', () => commitBoilSeed(true));
        d.reseedBoilBtn.addEventListener('click', () => {
            if (state.isAnimating) return;
            state.boilSeed = Math.floor(Math.random() * 99999) + 1;
            d.boilSeedInput.value = state.boilSeed;
            App.styleEditor.updateParamResetButtons();
            App.animation.refreshStylePreviewIfActive();
            App.persistence.scheduleAutosave();
            showToast(`Boil seed #${state.boilSeed}`);
        });
        App.styleEditor.updateTimelineSummary();

        window.addEventListener('beforeunload', App.persistence.flushAutosave);

        // Canvas unified Pointer Events (mouse, touch, stylus pressure)
        d.canvas.addEventListener('pointerdown', App.drawing.startDrawing);
        d.canvas.addEventListener('pointermove', App.drawing.handlePointerMove);
        d.canvas.addEventListener('pointerup', App.drawing.stopDrawing);
        d.canvas.addEventListener('pointercancel', App.drawing.stopDrawing);
        d.canvas.addEventListener('pointerleave', () => {
            if (!state.isDrawing && !state.isErasing) {
                App.drawing.setCanvasPointerOutside();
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
        // Release focus from selects after picking a value so global shortcuts stay active;
        // also arm spring toggle switches only after the first user interaction (transitions.dev 27-toggle)
        document.addEventListener('change', (e) => {
            if (e.target && e.target.tagName === 'SELECT') {
                e.target.blur();
            }
            const toggleWrap = e.target?.closest?.('.toggle-switch');
            if (toggleWrap) {
                toggleWrap.classList.add('is-init');
            }
        });

        window.addEventListener('resize', () => {
            syncSlidingPill(d.viewModeSegmentedControl, '.seg-btn.active', true);
            if (isModalOpen(d.helpModal)) {
                syncSlidingPill(d.helpTabsContainer, '.help-tab.active', true);
            }
            if (state.paletteOpen) {
                syncSlidingPill(d.paletteTabsContainer, '.pal-tab.active', true);
            }
            if (state.shapeTool?.pickerOpen) {
                syncSlidingPill(d.shapeTabsContainer, '.shape-tab.active', true);
            }
        });

        document.addEventListener('keydown', (e) => {
            const activeEl = document.activeElement;
            const tag = activeEl?.tagName;
            const isRangeFocused = tag === 'INPUT' && activeEl.type === 'range';

            // Accessibility: Trap Tab focus inside whichever modal dialog is open
            if (e.key === 'Tab') {
                const openModalEl = getActiveOpenModal();
                if (openModalEl) {
                    const focusables = getFocusableElements(openModalEl);
                    if (focusables.length > 0) {
                        const first = focusables[0];
                        const last = focusables[focusables.length - 1];
                        if (e.shiftKey) {
                            if (activeEl === first || !openModalEl.contains(activeEl)) {
                                e.preventDefault();
                                last.focus();
                            }
                        } else if (activeEl === last || !openModalEl.contains(activeEl)) {
                            e.preventDefault();
                            first.focus();
                        }
                    }
                    return;
                }
            }

            if (isModalOpen(d.helpModal)) {
                if (e.key === 'Escape' || (e.key === '?' && !isTextInputFocused())) {
                    e.preventDefault();
                    hideHelpModal();
                }
                return;
            }
            if (App.shapes?.isDraggingShape?.() && e.key === 'Escape') {
                e.preventDefault();
                App.shapes.cancelShapeDrag();
                return;
            }
            if (state.shapeTool?.pickerOpen && e.key === 'Escape') {
                e.preventDefault();
                App.shapes.toggleShapePicker(false);
                return;
            }
            if (state.shapeTool?.fillOpen && e.key === 'Escape') {
                e.preventDefault();
                App.shapes.toggleFillPopover(false);
                return;
            }
            if (d.pathFillPopover?.classList.contains('is-open') && e.key === 'Escape') {
                e.preventDefault();
                App.pathEditor?.toggleFillPopover?.(false);
                return;
            }
            if (isModalOpen(d.autoTraceModal)) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    App.autoTrace?.closeModal?.();
                }
                return;
            }
            if (state.paletteOpen && e.key === 'Escape') {
                e.preventDefault();
                App.drawing.toggleColorPalette(false);
                return;
            }
            if (d.brushOptionsPopover?.classList.contains('is-open') && e.key === 'Escape') {
                e.preventDefault();
                setBrushOptionsOpen(false);
                return;
            }
            if (isModalOpen(d.confirmModal)) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    App.persistence.hideConfirmDialog();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    d.confirmModalOkBtn.click();
                }
                return;
            }
            if (isModalOpen(d.newCanvasModal)) {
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
            if (isModalOpen(d.svgImportModal)) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    App.svgImport?.hideImportModal?.();
                } else if (e.key === 'Enter' && tag !== 'SELECT') {
                    e.preventDefault();
                    App.svgImport?.commitPendingImport?.();
                }
                return;
            }
            if (isModalOpen(d.styleNameModal)) return;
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
                } else if (e.key === 'u' || e.key === 'U') {
                    if (state.currentTool !== 'shape') {
                        App.drawing.switchTool('shape');
                        App.shapes?.toggleShapePicker?.(true);
                    } else {
                        App.shapes?.toggleShapePicker?.();
                    }
                } else if (e.key === '[' || e.key === ']') {
                    const delta = e.key === '[' ? -2 : 2;
                    const activeSlider = state.currentTool === 'eraser'
                        ? d.eraserSizeSlider
                        : (state.currentTool === 'shape' && d.shapeSizeSlider ? d.shapeSizeSlider : d.brushSizeSlider);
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
            App.shapes?.cancelShapeDrag?.();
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
        App.animation.updatePreviewFrameLabel();
        App.drawing.switchTool('brush');
        syncSlidingPill(d.viewModeSegmentedControl, '.seg-btn.active', true);
    }

    App.ui = {
        setControlsDisabled,
        syncSlidingPill,
        openModal,
        closeModal,
        isModalOpen,
        setPopoverOpen,
        showToast
    };
    App.initializeApp = initializeApp;

    initializeApp();
    if (!App.persistence.restoreDraftFromStorage()) {
        App.persistence.showNewCanvasModal();
    }
})(window.DrawApp = window.DrawApp || {});
