(function (App) {
    'use strict';

    let expandedOpacityLayerId = null;

    function getDefaultStyleName() {
        const idx = parseInt(App.dom?.styleSelect?.value, 10);
        if (!isNaN(idx) && App.sketchStyles[idx]) {
            return App.sketchStyles[idx].name;
        }
        return App.sketchStyles[0]?.name || 'Ink Pen';
    }

    function getNextLayerName() {
        const existing = App.state.layers || [];
        let maxNum = 0;
        const usedNames = new Set();
        for (const layer of existing) {
            const trimmed = (layer.name || '').trim();
            usedNames.add(trimmed.toLowerCase());
            const match = trimmed.match(/^layer\s+(\d+)$/i);
            if (match) {
                const n = parseInt(match[1], 10);
                if (n > maxNum) maxNum = n;
            }
        }
        let nextNum = Math.max(maxNum, existing.length) + 1;
        while (usedNames.has(`layer ${nextNum}`)) {
            nextNum++;
        }
        return `Layer ${nextNum}`;
    }

    function createLayer(name = null, id = null, styleName = null, opacity = 1.0, styleObj = null) {
        const layerId = id || `layer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const resolvedName = (typeof name === 'string' && name.trim()) ? name.trim() : getNextLayerName();
        const activeLayer = getActiveLayer();
        const activeStyleName = styleName || activeLayer?.styleName || getDefaultStyleName();
        const inheritedStyle = styleObj
            ? App.styleEditor?.normalizeStyleValues(styleObj)
            : (styleName
                ? App.styleEditor?.buildLayerStyle(activeStyleName)
                : App.styleEditor?.buildLayerStyle(activeStyleName, activeLayer?.style));
        return {
            id: layerId,
            name: resolvedName,
            isVisible: true,
            styleName: activeStyleName,
            style: inheritedStyle || null,
            opacity: typeof opacity === 'number' ? Math.min(1, Math.max(0.05, opacity)) : 1.0,
            layerHistory: []
        };
    }

    function normalizeLayers(fallbackStyleName, legacyGlobal = null) {
        const fallback = fallbackStyleName || getDefaultStyleName();
        App.state.layers.forEach((layer) => {
            if (!layer.styleName || !App.sketchStyles.some((s) => s.name === layer.styleName)) {
                layer.styleName = fallback;
            }
            if (!layer.style || typeof layer.style !== 'object') {
                layer.style = App.styleEditor.buildLayerStyle(layer.styleName);
                if (legacyGlobal) {
                    if (typeof legacyGlobal.fidelity === 'number') layer.style.fidelity = legacyGlobal.fidelity;
                    if (typeof legacyGlobal.pathRandomness === 'number') layer.style.pathRandomness = legacyGlobal.pathRandomness;
                    if (legacyGlobal.fxRunner && typeof legacyGlobal.fxRunner === 'object') {
                        layer.style.fxRunner = App.styleEditor.normalizeFxRunner(legacyGlobal.fxRunner);
                    }
                }
            } else {
                App.styleEditor.ensureLayerStyle(layer);
            }
            if (typeof layer.opacity !== 'number' || isNaN(layer.opacity)) {
                layer.opacity = 1.0;
            } else {
                layer.opacity = Math.min(1, Math.max(0.05, layer.opacity));
            }
        });
    }

    function getDuplicateLayerName(sourceName) {
        const existing = App.state.layers || [];
        const used = new Set(existing.map((l) => (l.name || '').trim().toLowerCase()));
        const base = (sourceName || 'Layer').trim().replace(/\s+copy(?:\s+\d+)?$/i, '') || 'Layer';
        let candidate = `${base} Copy`;
        let counter = 2;
        while (used.has(candidate.toLowerCase())) {
            candidate = `${base} Copy ${counter}`;
            counter++;
        }
        return candidate;
    }

    function syncActiveLayerControls() {
        const layer = getActiveLayer();
        if (!layer) return;
        if (App.styleEditor?.displayActiveLayerStyle) {
            App.styleEditor.displayActiveLayerStyle();
        }
    }

    function getActiveLayer() {
        const { activeLayerId, layers } = App.state;
        if (!activeLayerId) return null;
        return layers.find((l) => l.id === activeLayerId) || null;
    }

    function setActiveLayer(layerId) {
        const state = App.state;
        if (state.activeLayerId === layerId) {
            syncActiveLayerControls();
            return;
        }
        const layerExists = state.layers.some((l) => l.id === layerId);
        if (!layerExists && layerId !== null) {
            console.error('Attempted to activate non-existent layer:', layerId);
            state.activeLayerId = state.layers[0]?.id || null;
        } else {
            state.activeLayerId = layerId;
        }
        syncActiveLayerControls();
        populateLayerList();
        if (App.pathEditor?.refresh) {
            App.pathEditor.refresh(true);
        }
    }

    function setActiveLayerStyle(styleName, recordHistory = true) {
        const idx = App.sketchStyles.findIndex((s) => s.name === styleName);
        if (idx >= 0 && App.styleEditor?.applyPresetToActiveLayer) {
            App.styleEditor.applyPresetToActiveLayer(idx, recordHistory);
        }
    }

    function addLayer() {
        const state = App.state;
        const beforeState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };
        const newLayer = createLayer();
        state.layers.push(newLayer);
        const newActiveLayerId = newLayer.id;
        const afterState = { layers: App.utils.deepCopy(state.layers), activeLayerId: newActiveLayerId };
        setActiveLayer(newActiveLayerId);
        App.history.saveLayerState('add_layer', null, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
        updateLayerDeleteButton();
    }

    function duplicateLayer(sourceLayerId = null) {
        const state = App.state;
        if (state.isAnimating) return;
        const targetId = sourceLayerId || state.activeLayerId;
        const sourceIdx = state.layers.findIndex((l) => l.id === targetId);
        if (sourceIdx === -1) return;
        const source = state.layers[sourceIdx];

        const beforeState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };
        const copyId = `layer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const duplicated = {
            id: copyId,
            name: getDuplicateLayerName(source.name),
            isVisible: source.isVisible,
            styleName: source.styleName || getDefaultStyleName(),
            style: App.styleEditor ? App.utils.deepCopy(App.styleEditor.ensureLayerStyle(source)) : null,
            opacity: typeof source.opacity === 'number' ? source.opacity : 1.0,
            layerHistory: App.utils.deepCopy(source.layerHistory || [])
        };
        // Insert right above the original layer in visual stack order
        state.layers.splice(sourceIdx + 1, 0, duplicated);
        const afterState = { layers: App.utils.deepCopy(state.layers), activeLayerId: copyId };

        setActiveLayer(copyId);
        App.history.saveLayerState('add_layer', copyId, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        App.ui?.showToast?.(`Duplicated "${source.name}"`);
    }

    function deleteLayer(targetLayerId = null) {
        const state = App.state;
        const idToDelete = targetLayerId || state.activeLayerId;
        if (state.isAnimating || state.layers.length <= 1 || !idToDelete) {
            return;
        }
        const layerIndex = state.layers.findIndex((l) => l.id === idToDelete);
        if (layerIndex === -1) return;
        const layerToDelete = state.layers[layerIndex];

        const beforeState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };
        state.layers.splice(layerIndex, 1);
        if (expandedOpacityLayerId === idToDelete) expandedOpacityLayerId = null;

        let newActiveLayerId = state.activeLayerId;
        if (idToDelete === state.activeLayerId) {
            const newActiveIndex = Math.min(layerIndex, state.layers.length - 1);
            newActiveLayerId = state.layers[newActiveIndex]?.id || null;
        }

        const afterState = { layers: App.utils.deepCopy(state.layers), activeLayerId: newActiveLayerId };
        App.history.saveLayerState('delete_layer', layerToDelete.id, beforeState, afterState);
        setActiveLayer(newActiveLayerId);
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
    }

    function deleteActiveLayer() {
        deleteLayer(App.state.activeLayerId);
    }

    function reorderLayer(sourceLayerId, targetVisualIndex) {
        const state = App.state;
        if (state.isAnimating || !sourceLayerId) return false;
        const n = state.layers.length;
        if (n < 2) return false;

        // Visual list is reversed: visual index 0 = top = state.layers[n - 1]
        const visualOrder = [...state.layers].reverse();
        const fromVisualIdx = visualOrder.findIndex((l) => l.id === sourceLayerId);
        if (fromVisualIdx === -1) return false;

        let toVisualIdx = Math.max(0, Math.min(n, targetVisualIndex));
        if (toVisualIdx > fromVisualIdx) toVisualIdx -= 1;
        toVisualIdx = Math.max(0, Math.min(n - 1, toVisualIdx));
        if (toVisualIdx === fromVisualIdx) return false;

        const beforeState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };
        const [moved] = visualOrder.splice(fromVisualIdx, 1);
        visualOrder.splice(toVisualIdx, 0, moved);
        state.layers = visualOrder.reverse();
        const afterState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };

        App.history.saveLayerState('move_layer', sourceLayerId, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        return true;
    }

    function toggleLayerVisibility(layerId) {
        if (App.state.isAnimating) return;
        const layer = App.state.layers.find((l) => l.id === layerId);
        if (!layer) return;
        const beforeState = { isVisible: layer.isVisible };
        layer.isVisible = !layer.isVisible;
        const afterState = { isVisible: layer.isVisible };
        App.history.saveLayerState('visibility', layerId, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
    }

    function moveLayer(direction) {
        const state = App.state;
        if (state.isAnimating || !state.activeLayerId) return;

        const currentIndex = state.layers.findIndex((l) => l.id === state.activeLayerId);
        if (currentIndex === -1) return;

        let newIndex = currentIndex;
        if (direction === 'up' && currentIndex > 0) {
            newIndex = currentIndex - 1;
        } else if (direction === 'down' && currentIndex < state.layers.length - 1) {
            newIndex = currentIndex + 1;
        } else {
            return;
        }

        const beforeState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };
        const [movedLayer] = state.layers.splice(currentIndex, 1);
        state.layers.splice(newIndex, 0, movedLayer);
        const afterState = { layers: App.utils.deepCopy(state.layers), activeLayerId: state.activeLayerId };

        App.history.saveLayerState('move_layer', state.activeLayerId, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
    }

    function renderLayerThumbnail(layer, thumbCanvas) {
        const thumbSize = App.constants.LAYER_THUMB_SIZE;
        const { canvas } = App.dom;
        const tctx = thumbCanvas.getContext('2d');
        tctx.clearRect(0, 0, thumbSize, thumbSize);

        const scale = Math.min(thumbSize / canvas.width, thumbSize / canvas.height);
        const drawW = canvas.width * scale;
        const drawH = canvas.height * scale;
        const offsetX = (thumbSize - drawW) / 2;
        const offsetY = (thumbSize - drawH) / 2;

        tctx.fillStyle = App.state.currentBackgroundColor;
        tctx.fillRect(offsetX, offsetY, drawW, drawH);

        if (!layer.layerHistory || layer.layerHistory.length === 0 || scale <= 0) return;

        tctx.save();
        tctx.beginPath();
        tctx.rect(offsetX, offsetY, drawW, drawH);
        tctx.clip();
        tctx.translate(offsetX, offsetY);
        tctx.scale(scale, scale);
        tctx.lineCap = 'round';
        tctx.lineJoin = 'round';
        tctx.globalAlpha = 1.0;
        tctx.globalCompositeOperation = 'source-over';

        for (const stroke of layer.layerHistory) {
            if (!stroke.points || stroke.points.length < 2) continue;
            tctx.strokeStyle = stroke.color;
            tctx.lineWidth = Math.max(stroke.size, 1 / scale);
            tctx.beginPath();
            tctx.moveTo(stroke.points[0].x, stroke.points[0].y);
            for (let i = 1; i < stroke.points.length; i++) {
                tctx.lineTo(stroke.points[i].x, stroke.points[i].y);
            }
            tctx.stroke();
        }
        tctx.restore();
    }

    function startRenamingLayer(layer, nameSpan) {
        if (App.state.isAnimating) return;
        const currentName = layer.name;

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'layer-name-input';
        input.value = currentName;
        input.maxLength = 60;

        let finished = false;
        const finish = (shouldCommit) => {
            if (finished) return;
            finished = true;
            if (shouldCommit) {
                const newName = input.value.trim();
                layer.name = newName !== '' ? newName : currentName;
                if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
            }
            populateLayerList();
            if (App.styleEditor?.updateLayerStyleHeader) App.styleEditor.updateLayerStyleHeader();
        };

        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                finish(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                finish(false);
            }
        });
        input.addEventListener('blur', () => finish(true));

        nameSpan.replaceWith(input);
        input.focus();
        input.select();
    }

    const DRAG_HANDLE_SVG = `<svg viewBox="0 0 12 16" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="3" r="1.2"/><circle cx="8.5" cy="3" r="1.2"/><circle cx="3.5" cy="8" r="1.2"/><circle cx="8.5" cy="8" r="1.2"/><circle cx="3.5" cy="13" r="1.2"/><circle cx="8.5" cy="13" r="1.2"/></svg>`;
    const EYE_VISIBLE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    const EYE_HIDDEN_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`;
    const OPACITY_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/></svg>`;
    const DUPLICATE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="11" height="14" rx="2"/><path d="M15 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-1" stroke-dasharray="2.4 2"/></svg>`;
    const RENAME_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;
    const DELETE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

    let dragReorder = null;

    function clearDropIndicators() {
        const { layerList } = App.dom;
        if (!layerList) return;
        layerList.querySelectorAll('li').forEach((item) => {
            item.classList.remove('drop-before', 'drop-after', 'is-dragging');
        });
    }

    function computeDropSlot(clientY) {
        const items = Array.from(App.dom.layerList.querySelectorAll('li'));
        if (items.length === 0) return { targetVisualIdx: 0, indicatorEl: null, position: null };
        for (let i = 0; i < items.length; i++) {
            const rect = items[i].getBoundingClientRect();
            const mid = rect.top + rect.height * 0.5;
            if (clientY < mid) {
                return { targetVisualIdx: i, indicatorEl: items[i], position: 'before' };
            }
        }
        return { targetVisualIdx: items.length, indicatorEl: items[items.length - 1], position: 'after' };
    }

    function startLayerDrag(e, layer, li, handleEl) {
        if (App.state.isAnimating || App.state.layers.length < 2) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        dragReorder = {
            pointerId: e.pointerId,
            layerId: layer.id,
            li,
            handleEl,
            targetVisualIdx: null
        };
        li.classList.add('is-dragging');
        try { handleEl.setPointerCapture(e.pointerId); } catch {}
    }

    function moveLayerDrag(e) {
        if (!dragReorder || e.pointerId !== dragReorder.pointerId) return;
        e.preventDefault();
        e.stopPropagation();

        const { layerList } = App.dom;
        layerList.querySelectorAll('li').forEach((item) => {
            item.classList.remove('drop-before', 'drop-after');
        });
        const slot = computeDropSlot(e.clientY);
        dragReorder.targetVisualIdx = slot.targetVisualIdx;
        if (slot.indicatorEl) {
            slot.indicatorEl.classList.add(slot.position === 'before' ? 'drop-before' : 'drop-after');
        }
    }

    function endLayerDrag(e) {
        if (!dragReorder || (e && e.pointerId !== dragReorder.pointerId)) return;
        const finished = dragReorder;
        dragReorder = null;
        try { finished.handleEl.releasePointerCapture(finished.pointerId); } catch {}
        clearDropIndicators();
        if (finished.targetVisualIdx !== null) {
            reorderLayer(finished.layerId, finished.targetVisualIdx);
        }
    }

    function populateLayerList() {
        const { layerList } = App.dom;
        const { layers, activeLayerId, isAnimating } = App.state;
        const thumbSize = App.constants.LAYER_THUMB_SIZE;
        const canDelete = layers.length > 1;
        const canReorder = layers.length > 1;

        if (expandedOpacityLayerId && !layers.some((l) => l.id === expandedOpacityLayerId)) {
            expandedOpacityLayerId = null;
        }

        layerList.innerHTML = '';
        [...layers].reverse().forEach((layer) => {
            const li = document.createElement('li');
            li.dataset.layerId = layer.id;
            li.title = `Layer: ${layer.name}`;
            if (layer.id === activeLayerId) {
                li.classList.add('active-layer');
            }
            if (!layer.isVisible) {
                li.classList.add('layer-hidden');
            }

            const row = document.createElement('div');
            row.classList.add('layer-row');

            const dragHandle = document.createElement('button');
            dragHandle.type = 'button';
            dragHandle.classList.add('layer-drag-handle');
            dragHandle.innerHTML = DRAG_HANDLE_SVG;
            dragHandle.title = 'Drag to reorder layer';
            dragHandle.setAttribute('aria-label', `Reorder ${layer.name}`);
            dragHandle.disabled = isAnimating || !canReorder;
            dragHandle.addEventListener('click', (e) => e.stopPropagation());
            dragHandle.addEventListener('pointerdown', (e) => startLayerDrag(e, layer, li, dragHandle));
            dragHandle.addEventListener('pointermove', moveLayerDrag);
            dragHandle.addEventListener('pointerup', endLayerDrag);
            dragHandle.addEventListener('pointercancel', endLayerDrag);

            const visibilityToggle = document.createElement('button');
            visibilityToggle.type = 'button';
            visibilityToggle.classList.add('layer-visibility');
            if (!layer.isVisible) visibilityToggle.classList.add('is-hidden');
            visibilityToggle.innerHTML = layer.isVisible ? EYE_VISIBLE_SVG : EYE_HIDDEN_SVG;
            visibilityToggle.title = layer.isVisible ? 'Hide Layer' : 'Show Layer';
            visibilityToggle.setAttribute('aria-label', layer.isVisible ? `Hide ${layer.name}` : `Show ${layer.name}`);
            visibilityToggle.setAttribute('aria-pressed', String(layer.isVisible));
            visibilityToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleLayerVisibility(layer.id);
            });

            const thumbCanvas = document.createElement('canvas');
            thumbCanvas.classList.add('layer-thumbnail');
            thumbCanvas.width = thumbSize;
            thumbCanvas.height = thumbSize;
            thumbCanvas.title = `Preview: ${layer.name}`;
            renderLayerThumbnail(layer, thumbCanvas);

            const infoWrap = document.createElement('div');
            infoWrap.classList.add('layer-info');

            const nameRow = document.createElement('div');
            nameRow.classList.add('layer-name-row');

            const nameSpan = document.createElement('span');
            nameSpan.classList.add('layer-name');
            nameSpan.textContent = layer.name;
            nameSpan.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                startRenamingLayer(layer, nameSpan);
            });

            const renameBtn = document.createElement('button');
            renameBtn.type = 'button';
            renameBtn.classList.add('layer-action-btn', 'layer-rename-btn');
            renameBtn.innerHTML = RENAME_SVG;
            renameBtn.title = 'Rename Layer';
            renameBtn.setAttribute('aria-label', `Rename ${layer.name}`);
            renameBtn.disabled = isAnimating;
            renameBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                startRenamingLayer(layer, nameSpan);
            });

            nameRow.appendChild(nameSpan);
            nameRow.appendChild(renameBtn);

            const metaRow = document.createElement('span');
            metaRow.classList.add('layer-meta');
            const styleTag = document.createElement('span');
            styleTag.classList.add('layer-style-tag');
            styleTag.textContent = layer.styleName || getDefaultStyleName();
            metaRow.appendChild(styleTag);

            const isEdited = App.styleEditor?.layerMatchesPreset ? !App.styleEditor.layerMatchesPreset(layer) : false;
            const editedDot = document.createElement('span');
            editedDot.classList.add('layer-edited-dot');
            editedDot.title = 'Modified from base preset';
            editedDot.textContent = '•';
            editedDot.style.display = isEdited ? 'inline' : 'none';
            metaRow.appendChild(editedDot);

            const hasFxRunner = Boolean(layer.style?.fxRunner?.enabled);
            const fxBadge = document.createElement('span');
            fxBadge.classList.add('layer-fx-badge');
            fxBadge.title = 'FX Runner enabled on this layer';
            fxBadge.textContent = 'FX';
            fxBadge.style.display = hasFxRunner ? 'inline-block' : 'none';
            metaRow.appendChild(fxBadge);

            const opacityPct = Math.round((layer.opacity ?? 1) * 100);
            const opTag = document.createElement('span');
            opTag.classList.add('layer-opacity-tag');
            opTag.textContent = opacityPct < 100 ? `${opacityPct}%` : '';
            metaRow.appendChild(opTag);

            infoWrap.appendChild(nameRow);
            infoWrap.appendChild(metaRow);

            const actionsWrap = document.createElement('div');
            actionsWrap.classList.add('layer-row-actions');

            const isOpacityOpen = expandedOpacityLayerId === layer.id;

            const opacityBtn = document.createElement('button');
            opacityBtn.type = 'button';
            opacityBtn.classList.add('layer-action-btn', 'layer-opacity-btn');
            if (isOpacityOpen) opacityBtn.classList.add('is-active');
            if (opacityPct < 100) opacityBtn.classList.add('has-custom-opacity');
            opacityBtn.innerHTML = OPACITY_SVG;
            opacityBtn.title = `Layer Opacity (${opacityPct}%)`;
            opacityBtn.setAttribute('aria-label', `Adjust opacity for ${layer.name}`);
            opacityBtn.setAttribute('aria-expanded', String(isOpacityOpen));
            opacityBtn.disabled = isAnimating;

            const duplicateBtn = document.createElement('button');
            duplicateBtn.type = 'button';
            duplicateBtn.classList.add('layer-action-btn', 'layer-duplicate-btn');
            duplicateBtn.innerHTML = DUPLICATE_SVG;
            duplicateBtn.title = 'Duplicate Layer';
            duplicateBtn.setAttribute('aria-label', `Duplicate ${layer.name}`);
            duplicateBtn.disabled = isAnimating;
            duplicateBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                duplicateLayer(layer.id);
            });

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.classList.add('layer-action-btn', 'layer-delete-btn');
            deleteBtn.innerHTML = DELETE_SVG;
            deleteBtn.title = canDelete ? `Delete ${layer.name}` : 'Cannot delete the last layer';
            deleteBtn.setAttribute('aria-label', `Delete ${layer.name}`);
            deleteBtn.disabled = isAnimating || !canDelete;
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteLayer(layer.id);
            });

            actionsWrap.appendChild(opacityBtn);
            actionsWrap.appendChild(duplicateBtn);
            actionsWrap.appendChild(deleteBtn);

            row.appendChild(dragHandle);
            row.appendChild(visibilityToggle);
            row.appendChild(thumbCanvas);
            row.appendChild(infoWrap);
            row.appendChild(actionsWrap);

            // Expandable inline opacity bar drawer inside the layer card
            const opacityDrawer = document.createElement('div');
            opacityDrawer.classList.add('layer-opacity-drawer');
            if (isOpacityOpen) opacityDrawer.classList.add('is-open');
            opacityDrawer.addEventListener('click', (e) => e.stopPropagation());

            const opLabel = document.createElement('label');
            opLabel.textContent = 'Opacity';
            const opSlider = document.createElement('input');
            opSlider.type = 'range';
            opSlider.classList.add('layer-inline-opacity-slider');
            opSlider.min = '5';
            opSlider.max = '100';
            opSlider.step = '1';
            opSlider.value = String(opacityPct);
            opSlider.title = `Opacity of ${layer.name}`;
            opSlider.setAttribute('aria-label', `Opacity of ${layer.name}`);
            opSlider.disabled = isAnimating;

            const opReadout = document.createElement('span');
            opReadout.classList.add('layer-opacity-readout');
            opReadout.textContent = `${opacityPct}%`;

            let opacityBeforeDrag = null;
            const captureBefore = () => {
                if (opacityBeforeDrag === null) {
                    opacityBeforeDrag = layer.opacity ?? 1.0;
                }
            };
            opSlider.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                captureBefore();
            });
            opSlider.addEventListener('focus', captureBefore);
            opSlider.addEventListener('input', (e) => {
                e.stopPropagation();
                if (App.state.isAnimating) return;
                const pct = Math.min(100, Math.max(5, parseInt(e.target.value, 10) || 100));
                const nextOpacity = Number((pct / 100).toFixed(2));
                opReadout.textContent = `${pct}%`;
                opTag.textContent = pct < 100 ? `${pct}%` : '';
                opacityBtn.title = `Layer Opacity (${pct}%)`;
                opacityBtn.classList.toggle('has-custom-opacity', pct < 100);
                if (layer.opacity === nextOpacity) return;
                layer.opacity = nextOpacity;
                App.renderer.updateCanvasView();
            });
            opSlider.addEventListener('change', (e) => {
                e.stopPropagation();
                if (opacityBeforeDrag !== null && opacityBeforeDrag !== layer.opacity) {
                    App.history.saveLayerState(
                        'layer_opacity',
                        layer.id,
                        { opacity: opacityBeforeDrag },
                        { opacity: layer.opacity }
                    );
                }
                opacityBeforeDrag = null;
            });

            opacityBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (App.state.isAnimating) return;
                const willOpen = expandedOpacityLayerId !== layer.id;
                expandedOpacityLayerId = willOpen ? layer.id : null;
                populateLayerList();
            });

            opacityDrawer.appendChild(opLabel);
            opacityDrawer.appendChild(opSlider);
            opacityDrawer.appendChild(opReadout);

            li.appendChild(row);
            li.appendChild(opacityDrawer);
            li.addEventListener('click', () => {
                if (!App.state.isAnimating) setActiveLayer(layer.id);
            });
            layerList.appendChild(li);
        });

        updateLayerDeleteButton();
        updateMoveLayerButtons();
    }

    function updateLayerDeleteButton(globallyDisabled = false) {
        const disabled = App.state.layers.length <= 1 || App.state.isAnimating || globallyDisabled;
        if (App.dom.layerList) {
            App.dom.layerList.querySelectorAll('.layer-delete-btn').forEach((btn) => {
                btn.disabled = disabled;
            });
        }
    }

    function updateMoveLayerButtons(globallyDisabled = false) {
        const disabled = App.state.layers.length <= 1 || App.state.isAnimating || globallyDisabled;
        if (App.dom.layerList) {
            App.dom.layerList.querySelectorAll('.layer-drag-handle').forEach((btn) => {
                btn.disabled = disabled;
            });
        }
    }

    function refreshLayerMetaBadges() {
        const { layerList } = App.dom;
        if (!layerList) return;
        layerList.querySelectorAll('li[data-layer-id]').forEach((li) => {
            const layer = App.state.layers.find((l) => l.id === li.dataset.layerId);
            if (!layer) return;
            const styleTag = li.querySelector('.layer-style-tag');
            if (styleTag) styleTag.textContent = layer.styleName || getDefaultStyleName();
            const editedDot = li.querySelector('.layer-edited-dot');
            if (editedDot && App.styleEditor?.layerMatchesPreset) {
                editedDot.style.display = !App.styleEditor.layerMatchesPreset(layer) ? 'inline' : 'none';
            }
            const fxBadge = li.querySelector('.layer-fx-badge');
            if (fxBadge) {
                fxBadge.style.display = layer.style?.fxRunner?.enabled ? 'inline-block' : 'none';
            }
        });
    }

    App.layers = {
        createLayer,
        normalizeLayers,
        syncActiveLayerControls,
        setActiveLayerStyle,
        refreshLayerMetaBadges,
        addLayer,
        duplicateLayer,
        deleteLayer,
        deleteActiveLayer,
        setActiveLayer,
        getActiveLayer,
        toggleLayerVisibility,
        moveLayer,
        reorderLayer,
        renderLayerThumbnail,
        populateLayerList,
        startRenamingLayer,
        updateLayerDeleteButton,
        updateMoveLayerButtons
    };
})(window.DrawApp = window.DrawApp || {});
