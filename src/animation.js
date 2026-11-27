(function (App) {
    'use strict';

    function setAnimateButtonLabel(btn, text) {
        if (!btn) return;
        const labelEl = btn.querySelector('.anim-btn-label');
        if (labelEl) labelEl.textContent = text;
        else btn.textContent = text;
    }

    function startDrawingAnimation() {
        const state = App.state;
        const { statusOverlay, animateDrawingBtn } = App.dom;

        if (state.isAnimating || !App.utils.hasDrawableStrokes()) {
            alert('Nothing to animate.');
            return;
        }
        state.isAnimating = true;
        state.animationFrameCounter = 0;
        App.ui.setControlsDisabled(true);
        statusOverlay.style.display = 'block';
        setAnimateButtonLabel(animateDrawingBtn, 'Stop Animation');
        animateDrawingBtn.classList.add('is-animating');
        animateDrawingBtn.disabled = false;
        const updatePlaybackFrameLabel = () => {
            const maxFrame = Math.max(1, state.loopFrames || 4);
            if (App.dom.previewFrameLabel) {
                App.dom.previewFrameLabel.textContent = `Frame ${state.animationFrameCounter + 1} / ${maxFrame}`;
            }
        };
        updatePlaybackFrameLabel();
        App.renderer.renderAnimationFrame(App.ctx, 0);
        state.animationIntervalId = setInterval(() => {
            state.animationFrameCounter = (state.animationFrameCounter + 1) % Math.max(1, state.loopFrames || 4);
            updatePlaybackFrameLabel();
            App.renderer.renderAnimationFrame(App.ctx, state.animationFrameCounter);
        }, 1000 / state.currentAnimationFPS);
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
        const { previewFrameLabel, previewFramePrevBtn, previewFrameNextBtn } = App.dom;
        const maxFrame = Math.max(1, state.loopFrames || 4);
        if (state.previewFrameIndex > maxFrame) {
            state.previewFrameIndex = maxFrame;
        }
        previewFrameLabel.textContent = `Frame ${state.previewFrameIndex} / ${maxFrame}`;
        previewFramePrevBtn.disabled = state.previewFrameIndex <= 1;
        previewFrameNextBtn.disabled = state.previewFrameIndex >= maxFrame;
    }

    function setStylePreviewMode(enabled) {
        const state = App.state;
        const { viewModeDrawingBtn, viewModePreviewBtn, previewFrameControls } = App.dom;
        if (state.isAnimating) return;

        state.isStylePreviewMode = enabled;
        viewModeDrawingBtn.classList.toggle('active', !enabled);
        viewModePreviewBtn.classList.toggle('active', enabled);
        App.ui?.syncSlidingPill?.(App.dom.viewModeSegmentedControl, '.seg-btn.active', false);
        if (App.ui?.setPopoverOpen) {
            App.ui.setPopoverOpen(previewFrameControls, enabled, 'inline-flex');
        } else {
            previewFrameControls.style.display = enabled ? 'inline-flex' : 'none';
        }
        if (enabled) {
            state.previewFrameIndex = 1;
            updatePreviewFrameLabel();
        }
        App.renderer.updateCanvasView();
    }

    function stepPreviewFrame(delta) {
        const state = App.state;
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
        updatePreviewFrameLabel,
        setStylePreviewMode,
        stepPreviewFrame,
        refreshStylePreviewIfActive
    };
})(window.DrawApp = window.DrawApp || {});
