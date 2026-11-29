(function (App) {
    'use strict';

    function saveLayerState(actionType, targetLayerId, beforeStateData, afterStateData) {
        const state = App.state;
        if (state.isAnimating) return;
        if (state.layerHistoryIndex < state.layerHistory.length - 1) {
            state.layerHistory = state.layerHistory.slice(0, state.layerHistoryIndex + 1);
        }
        state.layerHistory.push({
            type: actionType,
            layerId: targetLayerId,
            beforeState: beforeStateData,
            afterState: afterStateData
        });
        state.layerHistoryIndex = state.layerHistory.length - 1;
        updateUndoRedoButtons();
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function applyLayerState(actionType, targetLayerId, stateData) {
        const state = App.state;
        let needsRepopulate = false;
        let needsRender = true;

        switch (actionType) {
            case 'draw/erase':
            case 'clear_layer': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer && stateData.layerHistory) {
                    layer.layerHistory = App.utils.deepCopy(stateData.layerHistory);
                    needsRepopulate = true;
                } else {
                    console.error(`Undo/Redo Error: Layer ${targetLayerId} not found for ${actionType}`);
                }
                break;
            }
            case 'add_layer':
            case 'delete_layer':
            case 'move_layer':
            case 'merge_layers':
            case 'split_layer': {
                if (stateData.layers && stateData.activeLayerId !== undefined) {
                    state.layers = App.utils.deepCopy(stateData.layers);
                    state.activeLayerId = stateData.activeLayerId;
                    if (Array.isArray(stateData.selectedLayerIds)) {
                        state.selectedLayerIds = [...stateData.selectedLayerIds];
                    } else {
                        state.selectedLayerIds = state.activeLayerId ? [state.activeLayerId] : [];
                    }
                    App.layers.syncActiveLayerControls();
                    if (App.pathEditor?.refresh) App.pathEditor.refresh(true);
                    needsRepopulate = true;
                } else {
                    console.error(`Undo/Redo Error: Invalid state data for ${actionType}`);
                }
                break;
            }
            case 'visibility': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer && stateData.isVisible !== undefined) {
                    layer.isVisible = stateData.isVisible;
                    if (App.layers?.clearSoloSnapshot) App.layers.clearSoloSnapshot();
                    needsRepopulate = true;
                } else {
                    console.error(`Undo/Redo Error: Layer ${targetLayerId} not found or invalid state for ${actionType}`);
                }
                break;
            }
            case 'layers_visibility': {
                if (stateData && stateData.visibilityById && typeof stateData.visibilityById === 'object') {
                    state.layers.forEach((layer) => {
                        if (Object.prototype.hasOwnProperty.call(stateData.visibilityById, layer.id)) {
                            layer.isVisible = Boolean(stateData.visibilityById[layer.id]);
                        }
                    });
                    if (App.layers?.setSoloSnapshot) {
                        App.layers.setSoloSnapshot(stateData.soloSnapshot ?? null);
                    } else if (App.layers?.clearSoloSnapshot) {
                        App.layers.clearSoloSnapshot();
                    }
                    needsRepopulate = true;
                } else {
                    console.error(`Undo/Redo Error: Invalid state data for ${actionType}`);
                }
                break;
            }
            case 'rename_layer': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer && typeof stateData?.name === 'string') {
                    layer.name = stateData.name;
                    if (App.styleEditor?.updateLayerStyleHeader) App.styleEditor.updateLayerStyleHeader();
                    needsRepopulate = true;
                    needsRender = false;
                }
                break;
            }
            case 'layer_style': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer) {
                    if (stateData.styleName !== undefined) layer.styleName = stateData.styleName;
                    if (stateData.style && typeof stateData.style === 'object') {
                        layer.style = App.utils.deepCopy(stateData.style);
                    }
                    App.layers.syncActiveLayerControls();
                    needsRepopulate = true;
                }
                break;
            }
            case 'layer_opacity': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer && typeof stateData.opacity === 'number') {
                    layer.opacity = stateData.opacity;
                    App.layers.syncActiveLayerControls();
                    needsRepopulate = true;
                }
                break;
            }
            case 'layer_blend': {
                const layer = state.layers.find((l) => l.id === targetLayerId);
                if (layer && typeof stateData?.blendMode === 'string') {
                    layer.blendMode = stateData.blendMode;
                    App.layers.syncActiveLayerControls();
                    needsRepopulate = true;
                }
                break;
            }
            case 'canvas_texture': {
                if (stateData && typeof stateData === 'object') {
                    state.canvasTexture = {
                        type: typeof stateData.type === 'string' ? stateData.type : 'none',
                        intensity: typeof stateData.intensity === 'number' ? stateData.intensity : 35
                    };
                    App.styleEditor?.syncCanvasTextureUI?.();
                    App.styleEditor?.updateTimelineSummary?.();
                }
                break;
            }
            default:
                console.warn(`Undo/Redo: Unknown action type "${actionType}"`);
                needsRender = false;
        }

        if (needsRepopulate) {
            App.layers.populateLayerList();
        }
        if (needsRender) {
            App.renderer.updateCanvasView();
        }
    }

    function undo() {
        const state = App.state;
        if (state.layerHistoryIndex < 0 || state.isAnimating) return;
        const entry = state.layerHistory[state.layerHistoryIndex];
        applyLayerState(entry.type, entry.layerId, entry.beforeState);
        state.layerHistoryIndex--;
        updateUndoRedoButtons();
        App.ui.setControlsDisabled(false);
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function redo() {
        const state = App.state;
        if (state.layerHistoryIndex >= state.layerHistory.length - 1 || state.isAnimating) return;
        state.layerHistoryIndex++;
        const entry = state.layerHistory[state.layerHistoryIndex];
        applyLayerState(entry.type, entry.layerId, entry.afterState);
        updateUndoRedoButtons();
        App.ui.setControlsDisabled(false);
        if (App.persistence?.scheduleAutosave) App.persistence.scheduleAutosave();
    }

    function updateUndoRedoButtons() {
        const state = App.state;
        App.dom.undoBtn.disabled = state.layerHistoryIndex < 0 || state.isAnimating;
        App.dom.redoBtn.disabled = state.layerHistoryIndex >= state.layerHistory.length - 1 || state.isAnimating;
    }

    App.history = {
        saveLayerState,
        applyLayerState,
        undo,
        redo,
        updateUndoRedoButtons
    };
})(window.DrawApp = window.DrawApp || {});
