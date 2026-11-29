(function (App) {
    'use strict';

    const MIN_SCALE = 0.25;
    const MAX_SCALE = 5.0;

    let panStartX = 0;
    let panStartY = 0;
    let panOriginX = 0;
    let panOriginY = 0;
    let panPointerId = null;

    function applyTransform() {
        const { canvasFrame, zoomLevelLabel } = App.dom;
        const vp = App.state.viewport;
        if (canvasFrame) {
            canvasFrame.style.transform = `translate(${vp.panX}px, ${vp.panY}px) scale(${vp.scale})`;
            canvasFrame.style.setProperty('--vp-scale', String(vp.scale));
        }
        if (zoomLevelLabel) {
            zoomLevelLabel.textContent = `${Math.round(vp.scale * 100)}%`;
        }
        if (App.pathEditor?.isActive()) {
            App.pathEditor.renderOverlay();
        }
    }

    function resetView() {
        const vp = App.state.viewport;
        vp.scale = 1;
        vp.panX = 0;
        vp.panY = 0;
        applyTransform();
    }

    function setZoom(nextScale, clientX = null, clientY = null) {
        const vp = App.state.viewport;
        const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(nextScale.toFixed(3))));
        if (clamped === vp.scale) return;

        if (clientX !== null && clientY !== null && App.dom.canvasStage) {
            const stageRect = App.dom.canvasStage.getBoundingClientRect();
            const stageCenterX = stageRect.left + stageRect.width / 2;
            const stageCenterY = stageRect.top + stageRect.height / 2;
            const dx = clientX - stageCenterX - vp.panX;
            const dy = clientY - stageCenterY - vp.panY;
            const ratio = clamped / vp.scale;
            vp.panX -= dx * (ratio - 1);
            vp.panY -= dy * (ratio - 1);
        }

        vp.scale = clamped;
        applyTransform();
    }

    function zoomByStep(direction) {
        const factor = direction > 0 ? 1.25 : 0.8;
        setZoom(App.state.viewport.scale * factor);
    }

    function isPanModeActive(event) {
        const vp = App.state.viewport;
        if (event && event.button === 1) return true;
        if (vp.spacePressed) return true;
        if (App.state.currentTool === 'hand') return true;
        return false;
    }

    function updateStageCursor() {
        const { canvasStage, canvas } = App.dom;
        const vp = App.state.viewport;
        if (!canvasStage) return;

        const panActive = vp.isPanning || vp.spacePressed || App.state.currentTool === 'hand';
        canvasStage.classList.toggle('is-pan-ready', panActive && !vp.isPanning);
        canvasStage.classList.toggle('is-panning', vp.isPanning);

        if (panActive) {
            App.drawing.hideCustomCursor();
            if (canvas) canvas.style.cursor = vp.isPanning ? 'grabbing' : 'grab';
        } else if (App.state.reference?.isEditing || App.state.currentTool === 'pathEditor') {
            App.drawing.hideCustomCursor();
            if (canvas) canvas.style.cursor = 'default';
        } else if (canvas) {
            canvas.style.cursor = (App.state.currentTool === 'eyedropper' || App.state.currentTool === 'shape') ? 'crosshair' : 'none';
        }
    }

    function startPan(e) {
        const vp = App.state.viewport;
        vp.isPanning = true;
        panStartX = e.clientX;
        panStartY = e.clientY;
        panOriginX = vp.panX;
        panOriginY = vp.panY;
        panPointerId = e.pointerId;
        try { App.dom.canvasStage.setPointerCapture(e.pointerId); } catch {}
        updateStageCursor();
    }

    function movePan(e) {
        const vp = App.state.viewport;
        if (!vp.isPanning || (panPointerId !== null && e.pointerId !== panPointerId)) return;
        vp.panX = panOriginX + (e.clientX - panStartX);
        vp.panY = panOriginY + (e.clientY - panStartY);
        applyTransform();
    }

    function endPan(e) {
        const vp = App.state.viewport;
        if (!vp.isPanning) return;
        if (e && panPointerId !== null && e.pointerId !== panPointerId) return;
        vp.isPanning = false;
        if (panPointerId !== null) {
            try { App.dom.canvasStage.releasePointerCapture(panPointerId); } catch {}
            panPointerId = null;
        }
        updateStageCursor();
    }

    function handleStageWheel(e) {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        setZoom(App.state.viewport.scale * factor, e.clientX, e.clientY);
    }

    function handleStagePointerDown(e) {
        if (isPanModeActive(e)) {
            if (e.button === 1 || e.button === 0 || e.pointerType !== 'mouse') {
                e.preventDefault();
                startPan(e);
            }
        }
    }

    function setSpacePressed(pressed) {
        const vp = App.state.viewport;
        if (vp.spacePressed === pressed) return;
        vp.spacePressed = pressed;
        updateStageCursor();
        if (!pressed) {
            App.drawing?.restoreCustomCursorIfInside?.();
        }
    }

    App.viewport = {
        applyTransform,
        resetView,
        setZoom,
        zoomByStep,
        isPanModeActive,
        updateStageCursor,
        handleStageWheel,
        handleStagePointerDown,
        movePan,
        endPan,
        setSpacePressed
    };
})(window.DrawApp = window.DrawApp || {});
