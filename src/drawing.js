(function (App) {
    'use strict';

    let eraserGestureBeforeState = null;
    let eraserGestureModified = false;

    function updateCustomCursor(x, y, size) {
        const { customCursor, canvas } = App.dom;
        if (!customCursor) return;
        const safeSize = Math.max(2, parseInt(size, 10) || 2);
        const rect = canvas.getBoundingClientRect();
        const displayScale = rect.width > 0 ? (rect.width / canvas.width) : 1;
        const displaySize = Math.max(2, safeSize * displayScale);

        customCursor.style.left = `${x}px`;
        customCursor.style.top = `${y}px`;
        customCursor.style.width = `${displaySize}px`;
        customCursor.style.height = `${displaySize}px`;

        if (App.state.currentTool === 'eraser') {
            customCursor.style.borderColor = 'rgba(255, 50, 50, 0.9)';
            customCursor.style.backgroundColor = 'rgba(255, 100, 100, 0.3)';
        } else {
            customCursor.style.borderColor = 'rgba(0, 0, 0, 0.8)';
            customCursor.style.backgroundColor = 'rgba(200, 200, 200, 0.3)';
        }
        customCursor.style.display = 'block';
    }

    function hideCustomCursor() {
        if (App.dom.customCursor) {
            App.dom.customCursor.style.display = 'none';
        }
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    }

    const COLOR_PALETTES = {
        studio: [
            '#000000', '#334155', '#64748b', '#94a3b8', '#cbd5e1', '#ffffff',
            '#dc2626', '#ea580c', '#d97706', '#eab308', '#65a30d', '#16a34a',
            '#0d9488', '#0284c7', '#2563eb', '#7c3aed', '#db2777', '#92400e'
        ],
        neon: [
            '#ffffff', '#00f5ff', '#00e5ff', '#38bdf8', '#818cf8', '#c084fc',
            '#ff2a85', '#ff007f', '#ff3b30', '#ff6b00', '#ffe600', '#a3ff12',
            '#00ff9d', '#00ffa6', '#ff4ecd', '#f43f5e', '#fb923c', '#0e1015'
        ],
        pastel: [
            '#fecdd3', '#fda4af', '#fed7aa', '#fde68a', '#fef08a', '#d9f99d',
            '#bbf7d0', '#a7f3d0', '#99f6e4', '#bae6fd', '#bfdbfe', '#c7d2fe',
            '#ddd6fe', '#e9d5ff', '#f5d0fe', '#fbcfe8', '#e7e5e4', '#fafaf9'
        ],
        earth: [
            '#1c1917', '#292524', '#44403c', '#78716c', '#d6d3d1', '#f5f5f4',
            '#451a03', '#78350f', '#92400e', '#b45309', '#d97706', '#d4a373',
            '#7f1d1d', '#991b1b', '#14532d', '#1e3a5f', '#1e293b', '#312e81'
        ]
    };

    function loadSavedColors() {
        try {
            const raw = localStorage.getItem(App.constants.CUSTOM_PALETTE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                App.state.savedColors = parsed.filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 18);
            }
        } catch {}
    }

    function persistSavedColors() {
        try {
            localStorage.setItem(App.constants.CUSTOM_PALETTE_KEY, JSON.stringify(App.state.savedColors));
        } catch {}
    }

    function renderColorPalette() {
        const d = App.dom;
        const state = App.state;
        const currentHex = (state.currentColor || '#000000').toLowerCase();

        if (d.paletteHexReadout) {
            d.paletteHexReadout.textContent = currentHex.toUpperCase();
        }
        if (d.colorPalettePopover) {
            d.colorPalettePopover.querySelectorAll('.pal-tab').forEach((tab) => {
                const isMatch = tab.dataset.palette === state.activePaletteName;
                tab.classList.toggle('active', isMatch);
                tab.setAttribute('aria-selected', String(isMatch));
            });
            if (state.paletteOpen) {
                App.ui?.syncSlidingPill?.(d.paletteTabsContainer, '.pal-tab.active', false);
            }
        }

        if (d.paletteSwatchesGrid) {
            d.paletteSwatchesGrid.innerHTML = '';
            const colors = COLOR_PALETTES[state.activePaletteName] || COLOR_PALETTES.studio;
            colors.forEach((hex) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pal-swatch-btn' + (hex.toLowerCase() === currentHex ? ' active' : '');
                btn.style.backgroundColor = hex;
                btn.title = `Use ${hex.toUpperCase()}`;
                btn.setAttribute('aria-label', `Select color ${hex}`);
                btn.addEventListener('click', () => {
                    if (state.isAnimating) return;
                    setInkColor(hex, true);
                    if (state.currentTool === 'pathEditor' && state.pathEditor?.mode !== 'connect' && state.pathEditor?.selectedStrokeIdx >= 0) {
                        App.pathEditor?.setSelectedPathColor?.(hex, true);
                    } else if (state.currentTool !== 'brush' && state.currentTool !== 'pathEditor' && state.currentTool !== 'shape') {
                        switchTool('brush');
                    }
                });
                d.paletteSwatchesGrid.appendChild(btn);
            });
        }

        if (d.savedSwatchesGrid && d.savedSwatchesEmpty) {
            d.savedSwatchesGrid.innerHTML = '';
            const saved = state.savedColors || [];
            d.savedSwatchesEmpty.style.display = saved.length === 0 ? 'block' : 'none';
            saved.forEach((hex) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pal-swatch-btn' + (hex.toLowerCase() === currentHex ? ' active' : '');
                btn.style.backgroundColor = hex;
                btn.title = `Use ${hex.toUpperCase()} (right-click to unpin)`;
                btn.setAttribute('aria-label', `Pinned color ${hex}`);
                btn.addEventListener('click', () => {
                    if (state.isAnimating) return;
                    setInkColor(hex, true);
                    if (state.currentTool === 'pathEditor' && state.pathEditor?.mode !== 'connect' && state.pathEditor?.selectedStrokeIdx >= 0) {
                        App.pathEditor?.setSelectedPathColor?.(hex, true);
                    } else if (state.currentTool !== 'brush' && state.currentTool !== 'pathEditor' && state.currentTool !== 'shape') {
                        switchTool('brush');
                    }
                });
                btn.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    state.savedColors = state.savedColors.filter((c) => c.toLowerCase() !== hex.toLowerCase());
                    persistSavedColors();
                    renderColorPalette();
                });
                d.savedSwatchesGrid.appendChild(btn);
            });
        }
    }

    function toggleColorPalette(forceOpen = null) {
        const state = App.state;
        const d = App.dom;
        if (!d.colorPalettePopover) return;
        const next = state.isAnimating ? false : (forceOpen === null ? !state.paletteOpen : Boolean(forceOpen));
        state.paletteOpen = next;
        if (App.ui?.setPopoverOpen) {
            App.ui.setPopoverOpen(d.colorPalettePopover, next, 'flex');
        } else {
            d.colorPalettePopover.style.display = next ? 'flex' : 'none';
        }
        if (d.colorPaletteBtn) {
            d.colorPaletteBtn.classList.toggle('active', next);
            d.colorPaletteBtn.setAttribute('aria-expanded', String(next));
        }
        if (next) {
            if (state.shapeTool?.pickerOpen && App.shapes?.toggleShapePicker) {
                App.shapes.toggleShapePicker(false);
            }
            renderColorPalette();
            App.ui?.syncSlidingPill?.(d.paletteTabsContainer, '.pal-tab.active', true);
        }
    }

    function pinCurrentColor() {
        const state = App.state;
        const hex = (state.currentColor || '#000000').toLowerCase();
        const filtered = (state.savedColors || []).filter((c) => c.toLowerCase() !== hex);
        filtered.unshift(hex);
        state.savedColors = filtered.slice(0, 18);
        persistSavedColors();
        renderColorPalette();
        App.ui?.showToast?.(`Pinned ${hex.toUpperCase()}`);
    }

    function bindColorPaletteEvents() {
        const d = App.dom;
        loadSavedColors();
        if (d.colorPaletteBtn) {
            d.colorPaletteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleColorPalette();
            });
        }
        if (d.pinColorBtn) {
            d.pinColorBtn.addEventListener('click', pinCurrentColor);
        }
        if (d.colorPalettePopover) {
            d.colorPalettePopover.querySelectorAll('.pal-tab').forEach((tab) => {
                tab.addEventListener('click', () => {
                    App.state.activePaletteName = tab.dataset.palette || 'studio';
                    renderColorPalette();
                });
            });
        }
        document.addEventListener('pointerdown', (e) => {
            if (!App.state.paletteOpen) return;
            if (d.colorPalettePopover?.contains(e.target) || d.colorPaletteBtn?.contains(e.target)) return;
            toggleColorPalette(false);
        });
    }

    function renderRecentColors() {
        const list = App.dom.recentColorsList;
        if (!list) return;
        list.innerHTML = '';
        const currentHex = (App.state.currentColor || '#000000').toLowerCase();
        App.state.recentColors.slice(0, 12).forEach((hex) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'recent-swatch-btn' + (hex.toLowerCase() === currentHex ? ' active' : '');
            btn.style.backgroundColor = hex;
            btn.title = `Use color ${hex.toUpperCase()}`;
            btn.setAttribute('aria-label', `Select color ${hex}`);
            btn.addEventListener('click', () => {
                if (App.state.isAnimating) return;
                setInkColor(hex, false);
                if (App.state.currentTool === 'pathEditor' && App.state.pathEditor?.mode !== 'connect' && App.state.pathEditor?.selectedStrokeIdx >= 0) {
                    App.pathEditor?.setSelectedPathColor?.(hex, true);
                } else if (App.state.currentTool !== 'brush' && App.state.currentTool !== 'pathEditor' && App.state.currentTool !== 'shape') {
                    switchTool('brush');
                }
            });
            list.appendChild(btn);
        });
    }

    function pushRecentColor(hex) {
        if (!hex) return;
        const norm = hex.toLowerCase();
        const filtered = App.state.recentColors.filter((c) => c.toLowerCase() !== norm);
        filtered.unshift(norm);
        App.state.recentColors = filtered.slice(0, 12);
        renderRecentColors();
    }

    function setInkColor(hex, addToRecent = true) {
        App.state.currentColor = hex;
        if (App.dom.colorPicker) App.dom.colorPicker.value = hex;
        App.utils.updateBrushPreviewDot();
        App.shapes?.syncShapeDrawerUI?.();
        if (addToRecent) pushRecentColor(hex);
        else renderRecentColors();
        if (App.state.paletteOpen) renderColorPalette();
    }

    function sampleCanvasColorAt(x, y) {
        const { canvas } = App.dom;
        const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(x)));
        const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(y)));
        const data = App.ctx.getImageData(px, py, 1, 1).data;
        const hex = rgbToHex(data[0], data[1], data[2]);
        setInkColor(hex, true);
        switchTool('brush');
        App.ui?.showToast?.(`Picked ${hex.toUpperCase()}`);
    }

    function switchTool(tool) {
        const state = App.state;
        const { toolBrushBtn, toolEraserBtn, toolPathEditorBtn, toolHandBtn, toolEyedropperBtn, toolShapeBtn, brushSizeDrawer, eraserSizeDrawer, shapeToolDrawer, colorPicker } = App.dom;
        if (state.isAnimating) return;

        const wasPathEditor = state.currentTool === 'pathEditor';
        const wasShape = state.currentTool === 'shape';
        state.currentTool = tool;
        state.isDrawing = false;
        state.isErasing = false;
        state.straightLineOrigin = null;
        if (wasShape && tool !== 'shape') {
            App.shapes?.cancelShapeDrag?.();
            if (state.shapeTool?.pickerOpen) App.shapes?.toggleShapePicker?.(false);
        }
        if (state.reference?.isEditing && App.reference?.setEditMode) {
            App.reference.setEditMode(false);
        }

        const isBrush = tool === 'brush';
        const isEraser = tool === 'eraser';
        const isPathEditor = tool === 'pathEditor';
        const isHand = tool === 'hand';
        const isEyedropper = tool === 'eyedropper';
        const isShape = tool === 'shape';
        toolBrushBtn.classList.toggle('active', isBrush);
        toolEraserBtn.classList.toggle('active', isEraser);
        if (toolPathEditorBtn) toolPathEditorBtn.classList.toggle('active', isPathEditor);
        if (toolHandBtn) toolHandBtn.classList.toggle('active', isHand);
        if (toolEyedropperBtn) toolEyedropperBtn.classList.toggle('active', isEyedropper);
        if (toolShapeBtn) toolShapeBtn.classList.toggle('active', isShape);
        if (brushSizeDrawer) brushSizeDrawer.classList.toggle('is-open', isBrush);
        if (eraserSizeDrawer) eraserSizeDrawer.classList.toggle('is-open', isEraser);
        if (shapeToolDrawer) shapeToolDrawer.classList.toggle('is-open', isShape);
        colorPicker.disabled = !(isBrush || isPathEditor || isShape);

        if (isEyedropper || isPathEditor || isShape) hideCustomCursor();
        if (isShape) App.shapes?.syncShapeDrawerUI?.();
        if (App.pathEditor?.refresh) {
            App.pathEditor.refresh(!isPathEditor);
        }
        if (wasPathEditor && !isPathEditor && App.renderer?.updateCanvasView) {
            App.renderer.updateCanvasView();
        }
        if (App.viewport?.updateStageCursor) {
            App.viewport.updateStageCursor();
        }
        App.utils.updateBrushPreviewDot();
        App.utils.updateEraserPreviewDot();
    }

    function getPointerPos(canvasDom, event) {
        const rect = canvasDom.getBoundingClientRect();
        const scaleX = canvasDom.width / rect.width;
        const scaleY = canvasDom.height / rect.height;
        const usePressure = App.state.pressureEnabled && event.pointerType === 'pen';
        const rawPressure = typeof event.pressure === 'number' && event.pressure > 0 ? event.pressure : 0.5;
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY,
            p: usePressure ? Math.max(0.15, Math.min(1, rawPressure)) : 1
        };
    }

    function getMousePos(canvasDom, event) {
        return getPointerPos(canvasDom, event);
    }

    function getTouchPos(canvasDom, touchEvent) {
        const rect = canvasDom.getBoundingClientRect();
        const scaleX = canvasDom.width / rect.width;
        const scaleY = canvasDom.height / rect.height;
        const touch = touchEvent.touches[0];
        return {
            x: (touch.clientX - rect.left) * scaleX,
            y: (touch.clientY - rect.top) * scaleY,
            p: 1
        };
    }

    function eraseSegmentsNear(layer, x, y, radius) {
        if (!layer) return false;
        let modified = false;
        const radiusSquared = radius * radius;
        const historyToModify = layer.layerHistory;

        for (let strokeIndex = historyToModify.length - 1; strokeIndex >= 0; strokeIndex--) {
            const stroke = historyToModify[strokeIndex];
            const points = stroke.points;

            for (let i = points.length - 2; i >= 0; i--) {
                const p1 = points[i];
                const p2 = points[i + 1];
                const distSq = App.utils.pointSegmentDistanceSquared(x, y, p1.x, p1.y, p2.x, p2.y);

                if (distSq <= radiusSquared) {
                    modified = true;
                    const originalProps = { color: stroke.color, size: stroke.size };

                    if (points.length <= 2) {
                        historyToModify.splice(strokeIndex, 1);
                    } else if (i === 0) {
                        historyToModify[strokeIndex] = { ...originalProps, points: points.slice(1) };
                    } else if (i === points.length - 2) {
                        historyToModify[strokeIndex] = { ...originalProps, points: points.slice(0, points.length - 1) };
                    } else {
                        const strokePart1 = { ...originalProps, points: points.slice(0, i + 1) };
                        const strokePart2 = { ...originalProps, points: points.slice(i + 1) };
                        historyToModify.splice(strokeIndex, 1, strokePart2);
                        historyToModify.splice(strokeIndex, 0, strokePart1);
                    }
                    break;
                }
            }
        }
        return modified;
    }

    function startDrawing(e) {
        const state = App.state;
        const { canvas } = App.dom;
        const ctx = App.ctx;
        if (state.isAnimating) return;
        if (state.reference?.isEditing) return;
        if (state.currentTool === 'pathEditor') return;
        if (App.viewport?.isPanModeActive(e)) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const activeLayer = App.layers.getActiveLayer();
        if (!activeLayer) return;

        if (typeof e.pointerId === 'number') {
            state.activePointerId = e.pointerId;
            try { canvas.setPointerCapture(e.pointerId); } catch {}
        }

        const pos = getPointerPos(canvas, e);
        state.lastX = pos.x;
        state.lastY = pos.y;

        if (state.currentTool === 'eyedropper') {
            sampleCanvasColorAt(pos.x, pos.y);
            if (state.activePointerId !== null) {
                try { canvas.releasePointerCapture(state.activePointerId); } catch {}
                state.activePointerId = null;
            }
            return;
        }

        if (state.currentTool === 'shape') {
            App.shapes?.startShapeDrag?.(pos, e);
            return;
        }

        if (state.currentTool === 'brush') {
            state.isDrawing = true;
            const point = pos.p < 0.999 ? { x: pos.x, y: pos.y, p: Number(pos.p.toFixed(3)) } : { x: pos.x, y: pos.y };
            state.straightLineOrigin = e.shiftKey ? { ...point } : null;
            state.currentStrokeForRecording = {
                points: [point],
                color: state.currentColor,
                size: state.currentBrushSize
            };
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = state.currentColor;
            ctx.lineWidth = Math.max(1, state.currentBrushSize * pos.p);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(state.lastX, state.lastY);
        } else if (state.currentTool === 'eraser') {
            eraserGestureBeforeState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
            eraserGestureModified = false;
            state.isErasing = true;
            const modified = eraseSegmentsNear(activeLayer, pos.x, pos.y, state.eraserRadius);
            if (modified) {
                eraserGestureModified = true;
                App.renderer.updateCanvasView();
            }
        }
    }

    function handlePointerMove(e) {
        const state = App.state;
        const { canvas } = App.dom;
        const ctx = App.ctx;
        if (App.viewport?.isPanModeActive()) {
            hideCustomCursor();
            return;
        }
        const activeLayer = App.layers.getActiveLayer();
        const isTrackedPointer = state.activePointerId === null || e.pointerId === state.activePointerId;
        const pos = getPointerPos(canvas, e);

        if (state.currentTool === 'eyedropper' || state.currentTool === 'pathEditor' || state.reference?.isEditing) {
            hideCustomCursor();
            return;
        }
        if (state.currentTool === 'shape') {
            hideCustomCursor();
            if (state.isDrawing && activeLayer && isTrackedPointer) {
                App.shapes?.updateShapeDrag?.(pos, e);
            }
            return;
        }

        if (state.isDrawing && state.currentTool === 'brush' && activeLayer && isTrackedPointer) {
            if (e.pointerType !== 'touch') {
                updateCustomCursor(e.clientX, e.clientY, state.currentBrushSize * pos.p);
            }
            const point = pos.p < 0.999 ? { x: pos.x, y: pos.y, p: Number(pos.p.toFixed(3)) } : { x: pos.x, y: pos.y };

            if (e.shiftKey || state.straightLineOrigin) {
                if (!state.straightLineOrigin && state.currentStrokeForRecording?.points?.length) {
                    state.straightLineOrigin = state.currentStrokeForRecording.points[0];
                }
                const origin = state.straightLineOrigin;
                // Subdivide straight line into ~10px steps so wave & fidelity styles apply smoothly
                const dist = Math.hypot(point.x - origin.x, point.y - origin.y);
                const steps = Math.max(2, Math.ceil(dist / 10));
                const pts = [];
                for (let s = 0; s <= steps; s++) {
                    const t = s / steps;
                    pts.push({ x: origin.x + (point.x - origin.x) * t, y: origin.y + (point.y - origin.y) * t });
                }
                if (state.currentStrokeForRecording) {
                    state.currentStrokeForRecording.points = pts;
                }
                App.renderer.updateCanvasView();
                ctx.save();
                ctx.strokeStyle = state.currentColor;
                ctx.lineWidth = Math.max(1, state.currentBrushSize);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(origin.x, origin.y);
                ctx.lineTo(point.x, point.y);
                ctx.stroke();
                ctx.restore();
            } else {
                if (state.currentStrokeForRecording) {
                    state.currentStrokeForRecording.points.push(point);
                }
                ctx.strokeStyle = state.currentColor;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.lineWidth = Math.max(1, state.currentBrushSize * pos.p);
                ctx.beginPath();
                ctx.moveTo(state.lastX, state.lastY);
                ctx.lineTo(pos.x, pos.y);
                ctx.stroke();
            }
            state.lastX = pos.x;
            state.lastY = pos.y;
        } else if (state.isErasing && state.currentTool === 'eraser' && activeLayer && isTrackedPointer) {
            if (e.pointerType !== 'touch') {
                updateCustomCursor(e.clientX, e.clientY, state.eraserRadius * 2);
            }
            const modified = eraseSegmentsNear(activeLayer, pos.x, pos.y, state.eraserRadius);
            if (modified) {
                eraserGestureModified = true;
                App.renderer.updateCanvasView();
            }
            state.lastX = pos.x;
            state.lastY = pos.y;
        } else if (!state.isAnimating && e.pointerType !== 'touch') {
            updateCustomCursor(e.clientX, e.clientY, state.currentTool === 'eraser' ? state.eraserRadius * 2 : state.currentBrushSize);
        }
    }

    function stopDrawing(e) {
        const state = App.state;
        const { canvas } = App.dom;
        if (e && typeof e.pointerId === 'number' && state.activePointerId !== null && e.pointerId !== state.activePointerId) {
            return;
        }
        if (state.activePointerId !== null) {
            try { canvas.releasePointerCapture(state.activePointerId); } catch {}
            state.activePointerId = null;
        }
        if (state.isAnimating) return;

        const activeLayer = App.layers.getActiveLayer();
        if (!activeLayer || (!state.isDrawing && !state.isErasing)) {
            state.isDrawing = false;
            state.isErasing = false;
            return;
        }

        if (state.isDrawing && state.currentTool === 'shape') {
            App.shapes?.finishShapeDrag?.(e);
            state.isDrawing = false;
            state.isErasing = false;
            return;
        }

        if (state.isDrawing && state.currentTool === 'brush') {
            state.isDrawing = false;
            if (state.currentStrokeForRecording && state.currentStrokeForRecording.points.length > 1) {
                const beforeState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
                activeLayer.layerHistory.push(state.currentStrokeForRecording);
                const afterState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
                App.history.saveLayerState('draw/erase', activeLayer.id, beforeState, afterState);
                pushRecentColor(state.currentStrokeForRecording.color);
                App.renderer.updateCanvasView();
                App.layers.populateLayerList();
            }
            state.currentStrokeForRecording = null;
            state.straightLineOrigin = null;
        } else if (state.isErasing && state.currentTool === 'eraser') {
            state.isErasing = false;
            if (eraserGestureModified && eraserGestureBeforeState) {
                const afterState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
                App.history.saveLayerState('draw/erase', activeLayer.id, eraserGestureBeforeState, afterState);
                App.renderer.updateCanvasView();
            }
            eraserGestureBeforeState = null;
            eraserGestureModified = false;
            App.layers.populateLayerList();
        }

        state.isDrawing = false;
        state.isErasing = false;
        App.ui.setControlsDisabled(false);
    }

    function clearActiveLayer() {
        if (App.state.isAnimating) return;
        const activeLayer = App.layers.getActiveLayer();
        if (!activeLayer || !activeLayer.layerHistory || activeLayer.layerHistory.length === 0) return;

        App.persistence.showConfirmDialog(
            `Clear all strokes on "${activeLayer.name}"? You can still undo this with Ctrl+Z.`,
            () => {
                const layer = App.layers.getActiveLayer();
                if (!layer) return;
                const beforeState = { layerHistory: App.utils.deepCopy(layer.layerHistory) };
                layer.layerHistory = [];
                const afterState = { layerHistory: [] };
                App.history.saveLayerState('clear_layer', layer.id, beforeState, afterState);
                App.renderer.updateCanvasView();
                App.layers.populateLayerList();
                App.ui.setControlsDisabled(false);
            }
        );
    }

    App.drawing = {
        updateCustomCursor,
        hideCustomCursor,
        renderRecentColors,
        renderColorPalette,
        toggleColorPalette,
        pinCurrentColor,
        bindColorPaletteEvents,
        pushRecentColor,
        setInkColor,
        sampleCanvasColorAt,
        switchTool,
        getPointerPos,
        getMousePos,
        getTouchPos,
        eraseSegmentsNear,
        startDrawing,
        handlePointerMove,
        stopDrawing,
        clearActiveLayer
    };
})(window.DrawApp = window.DrawApp || {});
