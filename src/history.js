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
            case 'move_layer': {
                if (stateData.layers && stateData.activeLayerId !== undefined) {
                    state.layers = App.utils.deepCopy(stateData.layers);
                    state.activeLayerId = stateData.activeLayerId;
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
                    needsRepopulate = true;
                } else {
                    console.error(`Undo/Redo Error: Layer ${targetLayerId} not found or invalid state for ${actionType}`);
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
