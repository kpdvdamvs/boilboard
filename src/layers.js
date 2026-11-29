(function (App) {
    'use strict';

    let expandedOpacityLayerId = null;
    let preSoloVisibility = null;

    function clearSoloSnapshot() {
        preSoloVisibility = null;
    }

    function getSoloSnapshot() {
        return preSoloVisibility ? { ...preSoloVisibility } : null;
    }

    function setSoloSnapshot(snapshot) {
        preSoloVisibility = (snapshot && typeof snapshot === 'object') ? { ...snapshot } : null;
    }

    function isLayerSoloed(layerId) {
        const layers = App.state.layers || [];
        if (layers.length <= 1) return false;
        let targetVisible = false;
        for (const layer of layers) {
            if (layer.id === layerId) {
                if (!layer.isVisible) return false;
                targetVisible = true;
            } else if (layer.isVisible) {
                return false;
            }
        }
        return targetVisible;
    }

    function getVisibilitySnapshot() {
        const snapshot = {};
        (App.state.layers || []).forEach((l) => {
            snapshot[l.id] = Boolean(l.isVisible);
        });
        return snapshot;
    }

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

    const VALID_BLEND_MODES = new Set(['source-over', 'multiply', 'screen', 'overlay', 'lighten', 'hard-light']);
    const BLEND_BADGE_MAP = {
        multiply: 'MUL',
        screen: 'SCR',
        overlay: 'OVL',
        lighten: 'LGT',
        'hard-light': 'HLD'
    };
    const BLEND_OPTIONS = [
        { value: 'source-over', label: 'Normal' },
        { value: 'multiply', label: 'Multiply' },
        { value: 'screen', label: 'Screen' },
        { value: 'overlay', label: 'Overlay' },
        { value: 'lighten', label: 'Lighten' },
        { value: 'hard-light', label: 'Hard Light' }
    ];

    function normalizeBlendMode(mode) {
        return VALID_BLEND_MODES.has(mode) ? mode : 'source-over';
    }

    function createLayer(name = null, id = null, styleName = null, opacity = 1.0, styleObj = null, blendMode = 'source-over') {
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
            blendMode: normalizeBlendMode(blendMode),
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
            layer.blendMode = normalizeBlendMode(layer.blendMode);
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

    function syncSelectedLayers() {
        const state = App.state;
        const validIds = new Set(state.layers.map((l) => l.id));
        const seen = new Set();
        const cleaned = [];
        if (Array.isArray(state.selectedLayerIds)) {
            state.selectedLayerIds.forEach((id) => {
                if (validIds.has(id) && !seen.has(id)) {
                    seen.add(id);
                    cleaned.push(id);
                }
            });
        }
        if (cleaned.length === 0 && state.activeLayerId && validIds.has(state.activeLayerId)) {
            cleaned.push(state.activeLayerId);
        }
        state.selectedLayerIds = cleaned;
        return cleaned;
    }

    function getSelectedLayersInOrder() {
        const ids = syncSelectedLayers();
        return ids
            .map((id) => App.state.layers.find((l) => l.id === id))
            .filter(Boolean);
    }

    function setActiveLayer(layerId, options = {}) {
        const state = App.state;
        const preserveSelection = Boolean(options.preserveSelection);
        const layerExists = state.layers.some((l) => l.id === layerId);
        const nextId = (!layerExists && layerId !== null) ? (state.layers[0]?.id || null) : layerId;

        const selectionCollapsed = !preserveSelection
            && (state.selectedLayerIds.length !== 1 || state.selectedLayerIds[0] !== nextId);

        if (state.activeLayerId === nextId && !selectionCollapsed) {
            syncActiveLayerControls();
            updateMergeSplitButtons();
            return;
        }
        state.activeLayerId = nextId;
        if (!preserveSelection) {
            state.selectedLayerIds = nextId ? [nextId] : [];
        } else {
            syncSelectedLayers();
        }
        syncActiveLayerControls();
        populateLayerList();
        if (App.pathEditor?.refresh) {
            App.pathEditor.refresh(true);
        }
    }

    function toggleLayerSelection(layerId) {
        const state = App.state;
        if (state.isAnimating || !state.layers.some((l) => l.id === layerId)) return;
        const sel = syncSelectedLayers();
        const idx = sel.indexOf(layerId);
        if (idx >= 0) {
            if (sel.length <= 1) return;
            sel.splice(idx, 1);
            if (state.activeLayerId === layerId) {
                state.activeLayerId = sel[sel.length - 1] || state.layers[0]?.id || null;
            }
        } else {
            sel.push(layerId);
            state.activeLayerId = layerId;
        }
        state.selectedLayerIds = sel;
        syncActiveLayerControls();
        populateLayerList();
        if (App.pathEditor?.refresh) {
            App.pathEditor.refresh(true);
        }
    }

    function rangeSelectLayer(layerId) {
        const state = App.state;
        if (state.isAnimating || !state.layers.some((l) => l.id === layerId)) return;
        const sel = syncSelectedLayers();
        const visualLayers = [...state.layers].reverse();
        const anchorId = sel[sel.length - 1] || state.activeLayerId || layerId;
        const anchorIdx = visualLayers.findIndex((l) => l.id === anchorId);
        const targetIdx = visualLayers.findIndex((l) => l.id === layerId);
        if (anchorIdx === -1 || targetIdx === -1) {
            setActiveLayer(layerId);
            return;
        }
        const step = targetIdx >= anchorIdx ? 1 : -1;
        for (let i = anchorIdx; step > 0 ? i <= targetIdx : i >= targetIdx; i += step) {
            const id = visualLayers[i].id;
            if (!sel.includes(id)) {
                sel.push(id);
            }
        }
        state.selectedLayerIds = sel;
        state.activeLayerId = layerId;
        syncActiveLayerControls();
        populateLayerList();
        if (App.pathEditor?.refresh) {
            App.pathEditor.refresh(true);
        }
    }

    function mergeSelectedLayers() {
        const state = App.state;
        if (state.isAnimating) return false;
        const ordered = getSelectedLayersInOrder();
        if (ordered.length < 2) return false;

        const beforeState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...state.selectedLayerIds]
        };

        // First selected layer anchors name, style, opacity, visibility, and stack slot;
        // paths are concatenated strictly in selection order.
        const baseLayer = ordered[0];
        const removeIds = new Set(ordered.slice(1).map((l) => l.id));
        const mergedHistory = [];
        ordered.forEach((layer) => {
            if (Array.isArray(layer.layerHistory)) {
                layer.layerHistory.forEach((stroke) => {
                    mergedHistory.push(App.utils.deepCopy(stroke));
                });
            }
        });

        baseLayer.layerHistory = mergedHistory;
        state.layers = state.layers.filter((l) => !removeIds.has(l.id));
        if (expandedOpacityLayerId && removeIds.has(expandedOpacityLayerId)) {
            expandedOpacityLayerId = null;
        }
        state.activeLayerId = baseLayer.id;
        state.selectedLayerIds = [baseLayer.id];
        if (preSoloVisibility && isLayerSoloed(baseLayer.id)) {
            const pruned = {};
            state.layers.forEach((l) => {
                if (Object.prototype.hasOwnProperty.call(preSoloVisibility, l.id)) {
                    pruned[l.id] = Boolean(preSoloVisibility[l.id]);
                }
            });
            preSoloVisibility = Object.keys(pruned).length > 1 ? pruned : null;
        } else {
            clearSoloSnapshot();
        }

        const afterState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...state.selectedLayerIds]
        };

        App.history.saveLayerState('merge_layers', baseLayer.id, beforeState, afterState);
        syncActiveLayerControls();
        populateLayerList();
        App.renderer.updateCanvasView();
        if (App.pathEditor?.refresh) App.pathEditor.refresh(true);
        App.ui.setControlsDisabled(false);
        App.exporter?.refreshExportButtonsAvailability?.();
        App.ui?.showToast?.(`Merged ${ordered.length} layers into "${baseLayer.name}"`, 'success');
        return true;
    }

    function splitActiveLayer(targetLayerId = null) {
        const state = App.state;
        if (state.isAnimating) return false;
        const idToSplit = targetLayerId || state.activeLayerId;
        const layerIndex = state.layers.findIndex((l) => l.id === idToSplit);
        if (layerIndex === -1) return false;
        const source = state.layers[layerIndex];
        if (!source || !Array.isArray(source.layerHistory) || source.layerHistory.length <= 1) {
            return false;
        }

        const beforeState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...state.selectedLayerIds]
        };

        const usedNames = new Set(
            state.layers
                .filter((l) => l.id !== source.id)
                .map((l) => (l.name || '').trim().toLowerCase())
        );
        const baseName = (source.name || 'Layer').trim() || 'Layer';
        const baseStyle = App.styleEditor
            ? App.styleEditor.ensureLayerStyle(source)
            : source.style;
        const stamp = Date.now();

        const splitLayers = source.layerHistory.map((stroke, idx) => {
            let candidate = `${baseName}_${idx + 1}`;
            let suffix = 2;
            while (usedNames.has(candidate.toLowerCase())) {
                candidate = `${baseName}_${idx + 1} (${suffix})`;
                suffix++;
            }
            usedNames.add(candidate.toLowerCase());
            return {
                id: `layer_${stamp}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
                name: candidate,
                isVisible: source.isVisible,
                styleName: source.styleName || getDefaultStyleName(),
                style: baseStyle ? App.utils.deepCopy(baseStyle) : null,
                opacity: typeof source.opacity === 'number' ? source.opacity : 1.0,
                blendMode: normalizeBlendMode(source.blendMode),
                layerHistory: [App.utils.deepCopy(stroke)]
            };
        });

        state.layers.splice(layerIndex, 1, ...splitLayers);
        if (expandedOpacityLayerId === source.id) {
            expandedOpacityLayerId = null;
        }
        state.activeLayerId = splitLayers[0].id;
        state.selectedLayerIds = [splitLayers[0].id];
        clearSoloSnapshot();

        const afterState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...state.selectedLayerIds]
        };

        App.history.saveLayerState('split_layer', null, beforeState, afterState);
        syncActiveLayerControls();
        populateLayerList();
        App.renderer.updateCanvasView();
        if (App.pathEditor?.refresh) App.pathEditor.refresh(true);
        App.ui.setControlsDisabled(false);
        App.ui?.showToast?.(`Split "${source.name}" into ${splitLayers.length} layers`, 'success');
        return true;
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
        clearSoloSnapshot();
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
            blendMode: normalizeBlendMode(source.blendMode),
            layerHistory: App.utils.deepCopy(source.layerHistory || [])
        };
        // Insert right above the original layer in visual stack order
        state.layers.splice(sourceIdx + 1, 0, duplicated);
        clearSoloSnapshot();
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
        clearSoloSnapshot();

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
        clearSoloSnapshot();
        const beforeState = { isVisible: layer.isVisible };
        layer.isVisible = !layer.isVisible;
        const afterState = { isVisible: layer.isVisible };
        App.history.saveLayerState('visibility', layerId, beforeState, afterState);
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        App.exporter?.refreshExportButtonsAvailability?.();
    }

    function soloLayer(layerId) {
        const state = App.state;
        if (state.isAnimating) return false;
        const layers = state.layers || [];
        if (layers.length <= 1) return false;
        const target = layers.find((l) => l.id === layerId);
        if (!target) return false;

        const beforeVis = getVisibilitySnapshot();
        const beforeSoloSnap = getSoloSnapshot();
        const alreadySoloed = isLayerSoloed(layerId);

        if (alreadySoloed) {
            let usedSnapshot = false;
            if (preSoloVisibility) {
                const wouldRestoreOther = layers.some(
                    (l) => l.id !== layerId && Boolean(preSoloVisibility[l.id])
                );
                if (wouldRestoreOther) {
                    layers.forEach((l) => {
                        if (Object.prototype.hasOwnProperty.call(preSoloVisibility, l.id)) {
                            l.isVisible = Boolean(preSoloVisibility[l.id]);
                        }
                    });
                    usedSnapshot = true;
                }
            }
            if (!usedSnapshot) {
                layers.forEach((l) => {
                    l.isVisible = true;
                });
            }
            clearSoloSnapshot();
        } else {
            const anySoloActive = layers.some((l) => isLayerSoloed(l.id));
            if (!anySoloActive || !preSoloVisibility) {
                preSoloVisibility = { ...beforeVis };
            }
            layers.forEach((l) => {
                l.isVisible = l.id === layerId;
            });
        }

        const afterVis = getVisibilitySnapshot();
        const afterSoloSnap = getSoloSnapshot();
        const changed = layers.some((l) => beforeVis[l.id] !== afterVis[l.id]);
        if (!changed) return false;

        App.history.saveLayerState(
            'layers_visibility',
            layerId,
            { visibilityById: beforeVis, soloSnapshot: beforeSoloSnap },
            { visibilityById: afterVis, soloSnapshot: afterSoloSnap }
        );
        populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        App.exporter?.refreshExportButtonsAvailability?.();
        App.ui?.showToast?.(
            alreadySoloed ? 'Restored layer visibility' : `Soloed "${target.name}"`,
            alreadySoloed ? 'default' : 'amber'
        );
        return true;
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
            const committedName = shouldCommit ? (input.value.trim() || currentName) : currentName;
            const changed = committedName !== currentName;
            if (changed) {
                layer.name = committedName;
                App.history.saveLayerState('rename_layer', layer.id, { name: currentName }, { name: committedName });
            }
            // Update the name span in-place instead of wiping layerList.innerHTML so clicks on other rows are never swallowed
            nameSpan.textContent = layer.name;
            if (input.isConnected) {
                input.replaceWith(nameSpan);
            }
            const li = nameSpan.closest('li[data-layer-id]');
            if (li) {
                const delBtn = li.querySelector('.layer-delete-btn');
                if (delBtn && App.state.layers.length > 1) delBtn.title = `Delete ${layer.name}`;
            }
            if (App.styleEditor?.updateLayerStyleHeader) App.styleEditor.updateLayerStyleHeader();
            updateMergeSplitButtons();
        };

        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                finish(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                finish(false);
            }
        });
        input.addEventListener('blur', () => finish(true));

        nameSpan.replaceWith(input);
        input.focus();
        input.select();
    }

    const DRAG_HANDLE_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M360-160q-33 0-56.5-23.5T280-240q0-33 23.5-56.5T360-320q33 0 56.5 23.5T440-240q0 33-23.5 56.5T360-160Zm240 0q-33 0-56.5-23.5T520-240q0-33 23.5-56.5T600-320q33 0 56.5 23.5T680-240q0 33-23.5 56.5T600-160ZM360-400q-33 0-56.5-23.5T280-480q0-33 23.5-56.5T360-560q33 0 56.5 23.5T440-480q0 33-23.5 56.5T360-400Zm240 0q-33 0-56.5-23.5T520-480q0-33 23.5-56.5T600-560q33 0 56.5 23.5T680-480q0 33-23.5 56.5T600-400ZM360-640q-33 0-56.5-23.5T280-720q0-33 23.5-56.5T360-800q33 0 56.5 23.5T440-720q0 33-23.5 56.5T360-640Zm240 0q-33 0-56.5-23.5T520-720q0-33 23.5-56.5T600-800q33 0 56.5 23.5T680-720q0 33-23.5 56.5T600-640Z"/></svg>`;
    const EYE_VISIBLE_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M480-320q75 0 127.5-52.5T660-500q0-75-52.5-127.5T480-680q-75 0-127.5 52.5T300-500q0 75 52.5 127.5T480-320Zm0-72q-45 0-76.5-31.5T372-500q0-45 31.5-76.5T480-608q45 0 76.5 31.5T588-500q0 45-31.5 76.5T480-392Zm0 192q-134 0-244.5-72T61-462q-5-9-7.5-18.5T51-500q0-10 2.5-19.5T61-538q64-118 174.5-190T480-800q134 0 244.5 72T899-538q5 9 7.5 18.5T909-500q0 10-2.5 19.5T899-462q-64 118-174.5 190T480-200Zm0-300Zm0 220q113 0 207.5-59.5T832-500q-50-101-144.5-160.5T480-720q-113 0-207.5 59.5T128-500q50 101 144.5 160.5T480-280Z"/></svg>`;
    const EYE_HIDDEN_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M607-627q29 29 42.5 66t9.5 76q0 15-11 25.5T622-449q-15 0-25.5-10.5T586-485q5-26-3-50t-25-41q-17-17-41-26t-51-4q-15 0-25.5-11T430-643q0-15 10.5-25.5T466-679q38-4 75 9.5t66 42.5Zm-127-93q-19 0-37 1.5t-36 5.5q-17 3-30.5-5T358-742q-5-16 3.5-31t24.5-18q23-5 46.5-7t47.5-2q137 0 250.5 72T904-534q4 8 6 16.5t2 17.5q0 9-1.5 17.5T905-466q-18 40-44.5 75T802-327q-12 11-28 9t-26-16q-10-14-8.5-30.5T753-392q24-23 44-50t35-58q-50-101-144.5-160.5T480-720Zm0 520q-134 0-245-72.5T60-463q-5-8-7.5-17.5T50-500q0-10 2-19t7-18q20-40 46.5-76.5T166-680l-83-84q-11-12-10.5-28.5T84-820q11-11 28-11t28 11l680 680q11 11 11.5 27.5T820-84q-11 11-28 11t-28-11L624-222q-35 11-71 16.5t-73 5.5ZM222-624q-29 26-53 57t-41 67q50 101 144.5 160.5T480-280q20 0 39-2.5t39-5.5l-36-38q-11 3-21 4.5t-21 1.5q-75 0-127.5-52.5T300-500q0-11 1.5-21t4.5-21l-84-82Zm319 93Zm-151 75Z"/></svg>`;
    const SOLO_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M200-120q-33 0-56.5-23.5T120-200v-120q0-17 11.5-28.5T160-360q17 0 28.5 11.5T200-320v120h120q17 0 28.5 11.5T360-160q0 17-11.5 28.5T320-120H200Zm560 0H640q-17 0-28.5-11.5T600-160q0-17 11.5-28.5T640-200h120v-120q0-17 11.5-28.5T800-360q17 0 28.5 11.5T840-320v120q0 33-23.5 56.5T760-120ZM120-640v-120q0-33 23.5-56.5T200-840h120q17 0 28.5 11.5T360-800q0 17-11.5 28.5T320-760H200v120q0 17-11.5 28.5T160-600q-17 0-28.5-11.5T120-640Zm640 0v-120H640q-17 0-28.5-11.5T600-800q0-17 11.5-28.5T640-840h120q33 0 56.5 23.5T840-760v120q0 17-11.5 28.5T800-600q-17 0-28.5-11.5T760-640ZM480-360q-50 0-85-35t-35-85q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35Zm0-80q17 0 28.5-11.5T520-480q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480q0 17 11.5 28.5T480-440Z"/></svg>`;
    const OPACITY_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M480-120q-133 0-226.5-92T160-436q0-65 25-121.5T254-658l184-181q9-8 20-12.5t22-4.5q11 0 22 4.5t20 12.5l184 181q44 44 69 100.5T800-436q0 132-93.5 224T480-120ZM242-400h474q12-72-13.5-123T650-600L480-768 310-600q-27 26-53 77t-15 123Z"/></svg>`;
    const DUPLICATE_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-520q0-17 11.5-28.5T160-720q17 0 28.5 11.5T200-680v520h400q17 0 28.5 11.5T640-120q0 17-11.5 28.5T600-80H200Zm160-240v-480 480Z"/></svg>`;
    const RENAME_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M200-200h57l391-391-57-57-391 391v57Zm-40 80q-17 0-28.5-11.5T120-160v-97q0-16 6-30.5t17-25.5l505-504q12-11 26.5-17t30.5-6q16 0 31 6t26 18l55 56q12 11 17.5 26t5.5 30q0 16-5.5 30.5T817-647L313-143q-11 11-25.5 17t-30.5 6h-97Zm600-584-56-56 56 56Zm-141 85-28-29 57 57-29-28Z"/></svg>`;
    const DELETE_SVG = `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M280-120q-33 0-56.5-23.5T200-200v-520q-17 0-28.5-11.5T160-760q0-17 11.5-28.5T200-800h160q0-17 11.5-28.5T400-840h160q17 0 28.5 11.5T600-800h160q17 0 28.5 11.5T800-760q0 17-11.5 28.5T760-720v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520ZM400-280q17 0 28.5-11.5T440-320v-280q0-17-11.5-28.5T400-640q-17 0-28.5 11.5T360-600v280q0 17 11.5 28.5T400-280Zm160 0q17 0 28.5-11.5T600-320v-280q0-17-11.5-28.5T560-640q-17 0-28.5 11.5T520-600v280q0 17 11.5 28.5T560-280ZM280-720v520-520Z"/></svg>`;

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

        const selectedIds = syncSelectedLayers();
        const isMultiSelect = selectedIds.length >= 2;

        layerList.innerHTML = '';
        [...layers].reverse().forEach((layer) => {
            const li = document.createElement('li');
            li.dataset.layerId = layer.id;
            li.tabIndex = 0;
            li.setAttribute('role', 'option');
            const selOrderIdx = selectedIds.indexOf(layer.id);
            const isSelected = selOrderIdx >= 0;
            li.setAttribute('aria-selected', String(isSelected || layer.id === activeLayerId));
            li.title = isMultiSelect
                ? `Layer: ${layer.name} (Ctrl+Click to toggle selection, Shift+Click for range)`
                : `Layer: ${layer.name} (Ctrl+Click or Shift+Click to multi-select for Merge)`;
            if (layer.id === activeLayerId) {
                li.classList.add('active-layer');
            }
            if (isMultiSelect && isSelected) {
                li.classList.add('is-selected');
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

            if (isMultiSelect && isSelected) {
                const orderBadge = document.createElement('span');
                orderBadge.classList.add('layer-sel-order');
                orderBadge.textContent = String(selOrderIdx + 1);
                orderBadge.title = `Merge order #${selOrderIdx + 1}`;
                nameRow.appendChild(orderBadge);
            }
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

            const motionPreset = layer.style?.motion?.preset;
            const hasMotion = Boolean(motionPreset && motionPreset !== 'none');
            const motionBadge = document.createElement('span');
            motionBadge.classList.add('layer-motion-badge');
            motionBadge.title = hasMotion ? `Loop Motion: ${motionPreset}` : 'Loop Motion';
            motionBadge.textContent = hasMotion ? motionPreset.toUpperCase() : '';
            motionBadge.style.display = hasMotion ? 'inline-block' : 'none';
            metaRow.appendChild(motionBadge);

            const blendMode = normalizeBlendMode(layer.blendMode);
            const blendBadgeCode = BLEND_BADGE_MAP[blendMode] || '';
            const blendBadge = document.createElement('span');
            blendBadge.classList.add('layer-blend-badge');
            blendBadge.title = blendBadgeCode ? `Blend mode: ${blendMode}` : '';
            blendBadge.textContent = blendBadgeCode;
            blendBadge.style.display = blendBadgeCode ? 'inline-block' : 'none';
            metaRow.appendChild(blendBadge);

            const opacityPct = Math.round((layer.opacity ?? 1) * 100);
            const opTag = document.createElement('span');
            opTag.classList.add('layer-opacity-tag');
            opTag.textContent = opacityPct < 100 ? `${opacityPct}%` : '';
            metaRow.appendChild(opTag);

            const pathCount = Array.isArray(layer.layerHistory) ? layer.layerHistory.length : 0;
            if (pathCount > 1) {
                const pathTag = document.createElement('span');
                pathTag.classList.add('layer-path-count');
                pathTag.textContent = `· ${pathCount}p`;
                pathTag.title = `${pathCount} paths (can be split)`;
                metaRow.appendChild(pathTag);
            }

            infoWrap.appendChild(nameRow);
            infoWrap.appendChild(metaRow);

            const actionsWrap = document.createElement('div');
            actionsWrap.classList.add('layer-row-actions');

            const isSoloed = isLayerSoloed(layer.id);
            const canSolo = layers.length > 1;
            const soloBtn = document.createElement('button');
            soloBtn.type = 'button';
            soloBtn.classList.add('layer-action-btn', 'layer-solo-btn');
            if (isSoloed) soloBtn.classList.add('is-solo-active');
            soloBtn.innerHTML = SOLO_SVG;
            soloBtn.title = !canSolo
                ? 'Solo Layer (requires 2+ layers)'
                : (isSoloed ? `Exit Solo (restore other layers)` : `Solo ${layer.name} (hide all other layers)`);
            soloBtn.setAttribute('aria-label', isSoloed ? `Exit solo for ${layer.name}` : `Solo ${layer.name}`);
            soloBtn.setAttribute('aria-pressed', String(isSoloed));
            soloBtn.disabled = isAnimating || !canSolo;
            soloBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                soloLayer(layer.id);
            });

            const isOpacityOpen = expandedOpacityLayerId === layer.id;

            const opacityBtn = document.createElement('button');
            opacityBtn.type = 'button';
            opacityBtn.classList.add('layer-action-btn', 'layer-opacity-btn');
            if (isOpacityOpen) opacityBtn.classList.add('is-active');
            if (opacityPct < 100 || blendMode !== 'source-over') opacityBtn.classList.add('has-custom-opacity');
            opacityBtn.innerHTML = OPACITY_SVG;
            opacityBtn.title = `Opacity (${opacityPct}%) & Blend (${BLEND_OPTIONS.find((o) => o.value === blendMode)?.label || 'Normal'})`;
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

            actionsWrap.appendChild(soloBtn);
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

            const opRow = document.createElement('div');
            opRow.classList.add('layer-drawer-row');
            while (opacityDrawer.firstChild) opRow.appendChild(opacityDrawer.firstChild);
            opacityDrawer.appendChild(opRow);

            const blendRow = document.createElement('div');
            blendRow.classList.add('layer-drawer-row');
            const blendLabel = document.createElement('label');
            blendLabel.textContent = 'Blend';
            const blendSelect = document.createElement('select');
            blendSelect.classList.add('layer-blend-select');
            blendSelect.setAttribute('aria-label', `Blend mode of ${layer.name}`);
            blendSelect.disabled = isAnimating;
            BLEND_OPTIONS.forEach((opt) => {
                const optionEl = document.createElement('option');
                optionEl.value = opt.value;
                optionEl.textContent = opt.label;
                if (opt.value === blendMode) optionEl.selected = true;
                blendSelect.appendChild(optionEl);
            });
            blendSelect.addEventListener('change', (e) => {
                e.stopPropagation();
                if (App.state.isAnimating) return;
                const prevMode = normalizeBlendMode(layer.blendMode);
                const nextMode = normalizeBlendMode(e.target.value);
                if (prevMode === nextMode) return;
                layer.blendMode = nextMode;
                App.history.saveLayerState(
                    'layer_blend',
                    layer.id,
                    { blendMode: prevMode },
                    { blendMode: nextMode }
                );
                populateLayerList();
                App.renderer.updateCanvasView();
            });
            if (App.state.exportTransparentBg && blendMode !== 'source-over') {
                blendSelect.title = 'Blend modes look best with a solid BG or a lower layer when Alpha is on';
            }
            blendRow.appendChild(blendLabel);
            blendRow.appendChild(blendSelect);
            opacityDrawer.appendChild(blendRow);

            li.appendChild(row);
            li.appendChild(opacityDrawer);
            li.addEventListener('click', (e) => {
                if (App.state.isAnimating) return;
                if (e.ctrlKey || e.metaKey) {
                    toggleLayerSelection(layer.id);
                } else if (e.shiftKey) {
                    rangeSelectLayer(layer.id);
                } else {
                    setActiveLayer(layer.id);
                }
            });
            li.addEventListener('keydown', (e) => {
                if (e.target !== li || App.state.isAnimating) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.ctrlKey || e.metaKey) toggleLayerSelection(layer.id);
                    else if (e.shiftKey) rangeSelectLayer(layer.id);
                    else setActiveLayer(layer.id);
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const items = Array.from(layerList.querySelectorAll('li[data-layer-id]'));
                    const curIdx = items.indexOf(li);
                    const nextIdx = e.key === 'ArrowDown'
                        ? Math.min(items.length - 1, curIdx + 1)
                        : Math.max(0, curIdx - 1);
                    items[nextIdx]?.focus();
                }
            });
            layerList.appendChild(li);
        });

        updateLayerDeleteButton();
        updateLayerSoloButtons();
        updateMoveLayerButtons();
        updateMergeSplitButtons();
    }

    function updateMergeSplitButtons(globallyDisabled = false) {
        const locked = Boolean(globallyDisabled || App.state.isAnimating);
        const ordered = getSelectedLayersInOrder();
        const canMerge = !locked && ordered.length >= 2;
        const activeLayer = getActiveLayer();
        const pathCount = Array.isArray(activeLayer?.layerHistory) ? activeLayer.layerHistory.length : 0;
        const canSplit = !locked && Boolean(activeLayer) && pathCount > 1;

        if (App.dom.mergeLayersBtn) {
            App.dom.mergeLayersBtn.disabled = !canMerge;
            App.dom.mergeLayersBtn.classList.toggle('is-ready', canMerge);
            if (ordered.length >= 2) {
                const orderPreview = ordered.map((l) => l.name).join(' → ');
                App.dom.mergeLayersBtn.title = `Merge ${ordered.length} layers in selection order: ${orderPreview}`;
            } else {
                App.dom.mergeLayersBtn.title = 'Merge selected layers in selection order (Ctrl+Click or Shift+Click layers to select multiple)';
            }
        }
        if (App.dom.mergeLayersCount) {
            App.dom.mergeLayersCount.style.display = ordered.length >= 2 ? 'inline-block' : 'none';
            App.dom.mergeLayersCount.textContent = String(ordered.length);
        }
        if (App.dom.splitLayerBtn) {
            App.dom.splitLayerBtn.disabled = !canSplit;
            App.dom.splitLayerBtn.classList.toggle('is-ready', canSplit);
            if (activeLayer && pathCount > 1) {
                App.dom.splitLayerBtn.title = `Split "${activeLayer.name}" (${pathCount} paths) into ${activeLayer.name}_1 … ${activeLayer.name}_${pathCount}`;
            } else {
                App.dom.splitLayerBtn.title = 'Split active layer into one layer per path (requires 2+ paths on active layer)';
            }
        }
    }

    function updateLayerDeleteButton(globallyDisabled = false) {
        const disabled = App.state.layers.length <= 1 || App.state.isAnimating || globallyDisabled;
        if (App.dom.layerList) {
            App.dom.layerList.querySelectorAll('.layer-delete-btn').forEach((btn) => {
                btn.disabled = disabled;
            });
        }
    }

    function updateLayerSoloButtons(globallyDisabled = false) {
        const disabled = App.state.layers.length <= 1 || App.state.isAnimating || globallyDisabled;
        if (App.dom.layerList) {
            App.dom.layerList.querySelectorAll('.layer-solo-btn').forEach((btn) => {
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
            const motionBadge = li.querySelector('.layer-motion-badge');
            if (motionBadge) {
                const mp = layer.style?.motion?.preset;
                const activeMotion = Boolean(mp && mp !== 'none');
                motionBadge.textContent = activeMotion ? mp.toUpperCase() : '';
                motionBadge.title = activeMotion ? `Loop Motion: ${mp}` : 'Loop Motion';
                motionBadge.style.display = activeMotion ? 'inline-block' : 'none';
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
        syncSelectedLayers,
        getSelectedLayersInOrder,
        toggleLayerSelection,
        rangeSelectLayer,
        mergeSelectedLayers,
        splitActiveLayer,
        toggleLayerVisibility,
        soloLayer,
        isLayerSoloed,
        getSoloSnapshot,
        setSoloSnapshot,
        clearSoloSnapshot,
        moveLayer,
        reorderLayer,
        renderLayerThumbnail,
        populateLayerList,
        startRenamingLayer,
        updateLayerDeleteButton,
        updateLayerSoloButtons,
        updateMoveLayerButtons,
        updateMergeSplitButtons
    };
})(window.DrawApp = window.DrawApp || {});
