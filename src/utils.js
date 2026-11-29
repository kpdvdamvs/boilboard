(function (App) {
    'use strict';

    function createSeededRandom(seed) {
        let a = (seed >>> 0) || 1;
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function deepCopy(data) {
        try {
            return JSON.parse(JSON.stringify(data));
        } catch (e) {
            console.error('Deep copy failed:', e);
            return null;
        }
    }

    function pointSegmentDistanceSquared(px, py, ax, ay, bx, by) {
        const l2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
        if (l2 === 0) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
        let t = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2;
        t = Math.max(0, Math.min(1, t));
        const projectionX = ax + t * (bx - ax);
        const projectionY = ay + t * (by - ay);
        const dx = px - projectionX;
        const dy = py - projectionY;
        return dx * dx + dy * dy;
    }

    function sanitizeFilename(name) {
        if (!name || typeof name !== 'string') {
            return 'Untitled';
        }
        return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
    }

    function hasDrawableStrokes() {
        return App.state.layers.some(
            (l) => l.layerHistory && l.layerHistory.some((stroke) => stroke && stroke.points && stroke.points.length > 1)
        );
    }

    function hasVisibleDrawableStrokes() {
        return App.state.layers.some(
            (l) => l && l.isVisible && l.layerHistory && l.layerHistory.some((stroke) => stroke && stroke.points && stroke.points.length > 1)
        );
    }

    function updateResolutionDisplay() {
        const { canvasResolutionDisplay, canvas } = App.dom;
        if (!canvasResolutionDisplay) return;
        canvasResolutionDisplay.textContent = `${canvas.width} × ${canvas.height}`;
    }

    function updateDrawingNameDisplay() {
        const { drawingNameDisplay } = App.dom;
        if (!drawingNameDisplay) return;
        const name = App.state.currentDrawingName || 'Untitled Drawing';
        drawingNameDisplay.textContent = name;
        drawingNameDisplay.title = name;
    }

    function updateBrushPreviewDot() {
        const { brushSizeDot } = App.dom;
        if (!brushSizeDot) return;
        const { currentBrushSize, currentColor } = App.state;
        const visualSize = Math.max(3, Math.min(20, Math.round(currentBrushSize * 0.36 + 2)));
        brushSizeDot.style.width = `${visualSize}px`;
        brushSizeDot.style.height = `${visualSize}px`;
        brushSizeDot.style.backgroundColor = currentColor;
    }

    function updateEraserPreviewDot() {
        const { eraserSizeDot } = App.dom;
        if (!eraserSizeDot) return;
        const visualSize = Math.max(4, Math.min(20, Math.round(App.state.currentEraserSize * 0.3 + 2)));
        eraserSizeDot.style.width = `${visualSize}px`;
        eraserSizeDot.style.height = `${visualSize}px`;
    }

    App.utils = {
        createSeededRandom,
        deepCopy,
        pointSegmentDistanceSquared,
        sanitizeFilename,
        hasDrawableStrokes,
        hasVisibleDrawableStrokes,
        updateResolutionDisplay,
        updateDrawingNameDisplay,
        updateBrushPreviewDot,
        updateEraserPreviewDot
    };
})(window.DrawApp = window.DrawApp || {});
