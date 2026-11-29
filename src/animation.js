(function (App) {
    'use strict';

    function setAnimateButtonLabel(btn, text) {
        if (!btn) return;
        const labelEl = btn.querySelector('.anim-btn-label');
        if (labelEl) labelEl.textContent = text;
        else btn.textContent = text;
    }

    function updatePlaybackFrameLabel() {
        const state = App.state;
        const maxFrame = Math.max(1, state.loopFrames || 4);
        if (App.dom.previewFrameLabel) {
            App.dom.previewFrameLabel.textContent = `Frame ${state.animationFrameCounter + 1} / ${maxFrame}`;
        }
    }

    function schedulePlaybackInterval() {
        const state = App.state;
        if (state.animationIntervalId) {
            clearInterval(state.animationIntervalId);
            state.animationIntervalId = null;
        }
        const safeFps = Math.max(1, Number(state.currentAnimationFPS) || 6);
        state.animationIntervalId = setInterval(() => {
            state.animationFrameCounter = (state.animationFrameCounter + 1) % Math.max(1, state.loopFrames || 4);
            updatePlaybackFrameLabel();
            App.renderer.renderAnimationFrame(App.ctx, state.animationFrameCounter);
        }, 1000 / safeFps);
    }

    function restartIntervalIfRunning() {
        if (!App.state.isAnimating) return;
        schedulePlaybackInterval();
    }

    function startDrawingAnimation() {
        const state = App.state;
        const { statusOverlay, animateDrawingBtn } = App.dom;

        if (state.isAnimating || !App.utils.hasVisibleDrawableStrokes()) {
            App.ui?.showToast?.('Nothing visible to animate.', 'amber', 2600);
            return;
        }
        state.isAnimating = true;
        state.animationFrameCounter = 0;
        App.ui.setControlsDisabled(true);
        statusOverlay.style.display = 'block';
        setAnimateButtonLabel(animateDrawingBtn, 'Stop Animation');
        animateDrawingBtn.classList.add('is-animating');
        animateDrawingBtn.disabled = false;
        updatePlaybackFrameLabel();
        App.renderer.renderAnimationFrame(App.ctx, 0);
        schedulePlaybackInterval();
    }

    function stopDrawingAnimation() {
        const state = App.state;
        const { statusOverlay, animateDrawingBtn } = App.dom;
        if (!state.isAnimating) return;

        state.isAnimating = false;
        clearInterval(state.animationIntervalId);
        state.animationIntervalId = null;

        App.ui.setControlsDisabled(false);
        statusOverlay.style.display = 'none';
        setAnimateButtonLabel(animateDrawingBtn, 'Start Animation');
        animateDrawingBtn.classList.remove('is-animating');
        App.styleEditor.updateDeleteButtonStyle();
        updatePreviewFrameLabel();
        App.renderer.updateCanvasView();
    }

    function toggleDrawingAnimation() {
        if (App.state.isAnimating) {
            stopDrawingAnimation();
        } else {
            startDrawingAnimation();
        }
    }

    function updatePreviewFrameLabel() {
        const state = App.state;
        const { previewFrameControls, previewFrameLabel, previewFramePrevBtn, previewFrameNextBtn } = App.dom;
        const maxFrame = Math.max(1, state.loopFrames || 4);
        if (state.previewFrameIndex > maxFrame) {
            state.previewFrameIndex = maxFrame;
        }
        if (previewFrameLabel) {
            previewFrameLabel.textContent = `Frame ${state.previewFrameIndex} / ${maxFrame}`;
        }
        const inactive = !state.isStylePreviewMode || state.isAnimating;
        if (previewFrameControls) {
            previewFrameControls.classList.toggle('is-disabled', inactive);
            previewFrameControls.setAttribute('aria-disabled', String(inactive));
        }
        if (previewFramePrevBtn) previewFramePrevBtn.disabled = inactive || state.previewFrameIndex <= 1;
        if (previewFrameNextBtn) previewFrameNextBtn.disabled = inactive || state.previewFrameIndex >= maxFrame;
    }

    function setStylePreviewMode(enabled) {
        const state = App.state;
        const { viewModeDrawingBtn, viewModePreviewBtn } = App.dom;
        if (state.isAnimating) return;

        state.isStylePreviewMode = enabled;
        viewModeDrawingBtn.classList.toggle('active', !enabled);
        viewModePreviewBtn.classList.toggle('active', enabled);
        App.ui?.syncSlidingPill?.(App.dom.viewModeSegmentedControl, '.seg-btn.active', false);
        if (enabled) {
            state.previewFrameIndex = 1;
        }
        updatePreviewFrameLabel();
        App.renderer.updateCanvasView();
    }

    function stepPreviewFrame(delta) {
        const state = App.state;
        if (!state.isStylePreviewMode || state.isAnimating) return;
        const maxFrame = Math.max(1, state.loopFrames || 4);
        const nextIndex = state.previewFrameIndex + delta;
        if (nextIndex >= 1 && nextIndex <= maxFrame) {
            state.previewFrameIndex = nextIndex;
            updatePreviewFrameLabel();
            App.renderer.updateCanvasView();
        }
    }

    function refreshStylePreviewIfActive() {
        if (App.state.isStylePreviewMode && !App.state.isAnimating) {
            App.renderer.updateCanvasView();
        }
    }

    App.animation = {
        startDrawingAnimation,
        stopDrawingAnimation,
        toggleDrawingAnimation,
        restartIntervalIfRunning,
        updatePreviewFrameLabel,
        setStylePreviewMode,
        stepPreviewFrame,
        refreshStylePreviewIfActive
    };
})(window.DrawApp = window.DrawApp || {});
