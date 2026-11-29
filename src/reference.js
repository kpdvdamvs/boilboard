(function (App) {
    'use strict';

    const MIN_DIM = 20;
    let dragState = null;
    let cachedSourceUrl = null;
    let cachedEdgeUrl = null;
    let cachedEdgeForUrl = null;

    function computeEdgeDataUrl(srcUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const maxDim = 512;
                const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
                const w = Math.max(8, Math.round((img.naturalWidth || 1) * scale));
                const h = Math.max(8, Math.round((img.naturalHeight || 1) * scale));
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const src = imgData.data;
                const lum = new Float32Array(w * h);
                for (let i = 0; i < w * h; i++) {
                    lum[i] = 0.299 * src[i * 4] + 0.587 * src[i * 4 + 1] + 0.114 * src[i * 4 + 2];
                }
                const out = ctx.createImageData(w, h);
                const d = out.data;
                for (let y = 1; y < h - 1; y++) {
                    for (let x = 1; x < w - 1; x++) {
                        const gx = -lum[(y - 1) * w + (x - 1)] + lum[(y - 1) * w + (x + 1)]
                            - 2 * lum[y * w + (x - 1)] + 2 * lum[y * w + (x + 1)]
                            - lum[(y + 1) * w + (x - 1)] + lum[(y + 1) * w + (x + 1)];
                        const gy = -lum[(y - 1) * w + (x - 1)] - 2 * lum[(y - 1) * w + x] - lum[(y - 1) * w + (x + 1)]
                            + lum[(y + 1) * w + (x - 1)] + 2 * lum[(y + 1) * w + x] + lum[(y + 1) * w + (x + 1)];
                        const mag = Math.min(255, Math.round(Math.hypot(gx, gy) * 0.75));
                        const v = 255 - mag;
                        const p = (y * w + x) * 4;
                        d[p] = v; d[p + 1] = v; d[p + 2] = v; d[p + 3] = 255;
                    }
                }
                ctx.putImageData(out, 0, 0);
                resolve(c.toDataURL('image/png'));
            };
            img.onerror = () => resolve(null);
            img.src = srcUrl;
        });
    }

    function getRef() {
        return App.state.reference;
    }

    function hasImage() {
        return Boolean(getRef().objectUrl && getRef().naturalWidth > 0 && getRef().naturalHeight > 0);
    }

    function clamp(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }

    function normalizeAngle(deg) {
        let a = ((deg + 180) % 360 + 360) % 360 - 180;
        if (Math.abs(a) < 0.01) a = 0;
        return Math.round(a);
    }

    function getFitScaleBase() {
        const ref = getRef();
        const cw = App.dom.canvas.width || 800;
        const ch = App.dom.canvas.height || 800;
        if (!ref.naturalWidth || !ref.naturalHeight) return 1;
        return Math.min(cw / ref.naturalWidth, ch / ref.naturalHeight);
    }

    function computeScalePercent() {
        const ref = getRef();
        const base = getFitScaleBase();
        if (!ref.naturalWidth || !base) return 100;
        const sx = ref.w / (ref.naturalWidth * base);
        const sy = ref.h / (ref.naturalHeight * base);
        return Math.round(((sx + sy) * 0.5) * 100);
    }

    function applyFitMode(mode) {
        const ref = getRef();
        if (!hasImage()) return;
        const cw = App.dom.canvas.width || 800;
        const ch = App.dom.canvas.height || 800;
        const nw = ref.naturalWidth;
        const nh = ref.naturalHeight;

        ref.x = cw / 2;
        ref.y = ch / 2;
        ref.rotation = 0;

        if (mode === 'contain') {
            const s = Math.min(cw / nw, ch / nh);
            ref.w = nw * s;
            ref.h = nh * s;
            ref.lockAspect = true;
            ref.fitMode = 'contain';
        } else if (mode === 'cover') {
            const s = Math.max(cw / nw, ch / nh);
            ref.w = nw * s;
            ref.h = nh * s;
            ref.lockAspect = true;
            ref.fitMode = 'cover';
        } else if (mode === 'stretch') {
            ref.w = cw;
            ref.h = ch;
            ref.lockAspect = false;
            ref.fitMode = 'stretch';
        } else if (mode === 'original') {
            ref.w = nw;
            ref.h = nh;
            ref.lockAspect = true;
            ref.fitMode = 'original';
        }

        applyTransform();
    }

    function resetTransform() {
        const ref = getRef();
        if (!hasImage()) return;
        ref.flipX = false;
        ref.flipY = false;
        ref.grayscale = false;
        ref.highContrast = false;
        ref.edgeHighlight = false;
        ref.rotation = 0;
        ref.lockAspect = true;
        applyFitMode('contain');
    }

    function centerReference() {
        const ref = getRef();
        if (!hasImage()) return;
        ref.x = (App.dom.canvas.width || 800) / 2;
        ref.y = (App.dom.canvas.height || 800) / 2;
        applyTransform();
    }

    function setScalePercent(pct) {
        const ref = getRef();
        if (!hasImage()) return;
        const clampedPct = clamp(pct, 10, 400);
        const base = getFitScaleBase();
        const factor = clampedPct / 100;

        if (ref.lockAspect) {
            ref.w = Math.max(MIN_DIM, ref.naturalWidth * base * factor);
            ref.h = Math.max(MIN_DIM, ref.naturalHeight * base * factor);
        } else {
            const curPct = Math.max(1, computeScalePercent());
            const ratio = clampedPct / curPct;
            ref.w = Math.max(MIN_DIM, ref.w * ratio);
            ref.h = Math.max(MIN_DIM, ref.h * ratio);
        }
        ref.fitMode = 'custom';
        applyTransform();
    }

    function applyTransform() {
        const ref = getRef();
        const d = App.dom;
        const cw = d.canvas.width || 800;
        const ch = d.canvas.height || 800;
        const loaded = hasImage();

        if (d.referenceOverlayImg) {
            if (loaded && ref.visible) {
                if (!cachedSourceUrl || cachedSourceUrl !== ref.objectUrl) {
                    cachedSourceUrl = ref.objectUrl;
                    cachedEdgeUrl = null;
                    cachedEdgeForUrl = null;
                }
                if (ref.edgeHighlight) {
                    if (cachedEdgeForUrl === ref.objectUrl && cachedEdgeUrl) {
                        if (d.referenceOverlayImg.src !== cachedEdgeUrl) d.referenceOverlayImg.src = cachedEdgeUrl;
                    } else {
                        const targetUrl = ref.objectUrl;
                        computeEdgeDataUrl(targetUrl).then((edgeUrl) => {
                            if (edgeUrl && getRef().objectUrl === targetUrl) {
                                cachedEdgeUrl = edgeUrl;
                                cachedEdgeForUrl = targetUrl;
                                if (getRef().edgeHighlight) d.referenceOverlayImg.src = edgeUrl;
                            }
                        });
                    }
                } else if (ref.objectUrl && d.referenceOverlayImg.src !== ref.objectUrl) {
                    d.referenceOverlayImg.src = ref.objectUrl;
                }
                d.referenceOverlayImg.style.display = 'block';
                d.referenceOverlayImg.style.left = `${(ref.x / cw) * 100}%`;
                d.referenceOverlayImg.style.top = `${(ref.y / ch) * 100}%`;
                d.referenceOverlayImg.style.width = `${(ref.w / cw) * 100}%`;
                d.referenceOverlayImg.style.height = `${(ref.h / ch) * 100}%`;
                d.referenceOverlayImg.style.opacity = String(ref.opacity);
                const sx = ref.flipX ? -1 : 1;
                const sy = ref.flipY ? -1 : 1;
                d.referenceOverlayImg.style.transform = `translate(-50%, -50%) rotate(${ref.rotation}deg) scale(${sx}, ${sy})`;
                const filters = [];
                if (ref.grayscale) filters.push('grayscale(100%)');
                if (ref.highContrast) filters.push('contrast(2.15) brightness(1.06)');
                d.referenceOverlayImg.style.filter = filters.length > 0 ? filters.join(' ') : 'none';
            } else {
                d.referenceOverlayImg.style.display = 'none';
            }
        }

        if (d.refTransformOverlay && d.refTransformBox) {
            const showBox = loaded && ref.visible && ref.isEditing && !App.state.isAnimating;
            d.refTransformOverlay.style.display = showBox ? 'block' : 'none';
            if (showBox) {
                d.refTransformBox.style.left = `${(ref.x / cw) * 100}%`;
                d.refTransformBox.style.top = `${(ref.y / ch) * 100}%`;
                d.refTransformBox.style.width = `${(ref.w / cw) * 100}%`;
                d.refTransformBox.style.height = `${(ref.h / ch) * 100}%`;
                d.refTransformBox.style.transform = `translate(-50%, -50%) rotate(${ref.rotation}deg)`;
                if (d.refTransformBadge) {
                    const degStr = ref.rotation !== 0 ? ` · ${ref.rotation}°` : '';
                    d.refTransformBadge.textContent = `${Math.round(ref.w)} × ${Math.round(ref.h)}${degStr}`;
                }
            }
        }

        syncControlsUI();
    }

    function syncControlsUI() {
        const ref = getRef();
        const d = App.dom;
        const cw = d.canvas.width || 800;
        const ch = d.canvas.height || 800;

        if (d.refToggleBtn) d.refToggleBtn.classList.toggle('active', ref.visible);
        if (d.refEditBtn) {
            d.refEditBtn.classList.toggle('active', ref.isEditing);
            d.refEditBtn.setAttribute('aria-pressed', String(ref.isEditing));
        }
        if (d.refSettingsBtn) {
            d.refSettingsBtn.classList.toggle('active', ref.panelOpen);
            d.refSettingsBtn.setAttribute('aria-expanded', String(ref.panelOpen));
        }
        if (d.refSettingsPopover) {
            const shouldShow = hasImage() && ref.panelOpen && !App.state.isAnimating;
            if (App.ui?.setPopoverOpen) {
                App.ui.setPopoverOpen(d.refSettingsPopover, shouldShow, 'flex');
            } else {
                d.refSettingsPopover.style.display = shouldShow ? 'flex' : 'none';
            }
        }

        const opPct = Math.round(ref.opacity * 100);
        if (d.refOpacitySlider && document.activeElement !== d.refOpacitySlider) {
            d.refOpacitySlider.value = opPct;
        }
        if (d.refOpacityValue) d.refOpacityValue.textContent = `${opPct}%`;

        // Fit mode buttons
        const fitMap = {
            contain: d.refFitContainBtn,
            cover: d.refFitCoverBtn,
            stretch: d.refFitStretchBtn,
            original: d.refFitOriginalBtn
        };
        Object.entries(fitMap).forEach(([mode, btn]) => {
            if (btn) btn.classList.toggle('active', ref.fitMode === mode);
        });

        // Scale slider & readout
        const scalePct = clamp(computeScalePercent(), 10, 400);
        if (d.refScaleSlider && document.activeElement !== d.refScaleSlider) {
            d.refScaleSlider.value = Math.min(300, Math.max(10, scalePct));
        }
        if (d.refScaleValue) d.refScaleValue.textContent = `${scalePct}%`;

        // Width / Height numeric inputs
        if (d.refWidthInput && document.activeElement !== d.refWidthInput) {
            d.refWidthInput.value = Math.round(ref.w);
        }
        if (d.refHeightInput && document.activeElement !== d.refHeightInput) {
            d.refHeightInput.value = Math.round(ref.h);
        }

        // Offset X / Y from canvas center
        const offX = Math.round(ref.x - cw / 2);
        const offY = Math.round(ref.y - ch / 2);
        if (d.refPosXInput && document.activeElement !== d.refPosXInput) {
            d.refPosXInput.value = offX;
        }
        if (d.refPosYInput && document.activeElement !== d.refPosYInput) {
            d.refPosYInput.value = offY;
        }

        // Rotation slider & readout
        if (d.refRotateSlider && document.activeElement !== d.refRotateSlider) {
            d.refRotateSlider.value = ref.rotation;
        }
        if (d.refRotateValue) d.refRotateValue.textContent = `${ref.rotation}°`;

        // Toggles
        if (d.refLockAspectBtn) {
            d.refLockAspectBtn.classList.toggle('active', ref.lockAspect);
            d.refLockAspectBtn.setAttribute('aria-pressed', String(ref.lockAspect));
            d.refLockAspectBtn.title = ref.lockAspect ? 'Aspect ratio locked (click to unlock for free stretch)' : 'Aspect ratio unlocked (free stretch)';
        }
        if (d.refFlipHBtn) d.refFlipHBtn.classList.toggle('active', ref.flipX);
        if (d.refFlipVBtn) d.refFlipVBtn.classList.toggle('active', ref.flipY);
        if (d.refGrayscaleBtn) d.refGrayscaleBtn.classList.toggle('active', ref.grayscale);
        if (d.refContrastBtn) d.refContrastBtn.classList.toggle('active', Boolean(ref.highContrast));
        if (d.refEdgesBtn) d.refEdgesBtn.classList.toggle('active', Boolean(ref.edgeHighlight));
    }

    function setVisible(visible) {
        const ref = getRef();
        if (!hasImage()) return;
        ref.visible = Boolean(visible);
        if (!ref.visible) {
            ref.isEditing = false;
            ref.panelOpen = false;
        }
        applyTransform();
        App.viewport?.updateStageCursor?.();
    }

    function getSourceUrl() {
        return getRef().objectUrl || cachedSourceUrl || null;
    }

    function setEditMode(enabled) {
        const ref = getRef();
        const next = Boolean(enabled) && hasImage() && !App.state.isAnimating;
        if (next && !ref.visible) {
            ref.visible = true;
        }
        ref.isEditing = next;
        if (next) {
            App.drawing.hideCustomCursor();
        }
        applyTransform();
        App.viewport.updateStageCursor();
    }

    function toggleSettingsPanel(forceState = null) {
        const ref = getRef();
        if (!hasImage() || App.state.isAnimating) {
            ref.panelOpen = false;
        } else {
            ref.panelOpen = forceState === null ? !ref.panelOpen : Boolean(forceState);
        }
        syncControlsUI();
    }

    function loadImageFile(file) {
        if (!file) return;
        const ref = getRef();
        const d = App.dom;
        const probeUrl = URL.createObjectURL(file);
        const probeImg = new Image();

        probeImg.onload = () => {
            const natW = probeImg.naturalWidth || 0;
            const natH = probeImg.naturalHeight || 0;
            if (natW <= 0 || natH <= 0) {
                URL.revokeObjectURL(probeUrl);
                App.ui?.showToast?.('Could not load reference image — invalid or unsupported file.', 'danger', 3600);
                return;
            }
            if (ref.objectUrl) URL.revokeObjectURL(ref.objectUrl);
            ref.objectUrl = probeUrl;
            ref.naturalWidth = natW;
            ref.naturalHeight = natH;
            ref.visible = true;
            ref.flipX = false;
            ref.flipY = false;
            ref.grayscale = false;
            ref.rotation = 0;
            ref.lockAspect = true;
            d.referenceOverlayImg.onload = null;
            d.referenceOverlayImg.onerror = null;
            d.referenceOverlayImg.src = probeUrl;
            d.refControlsBar.style.display = 'inline-flex';
            applyFitMode('contain');
        };
        probeImg.onerror = () => {
            URL.revokeObjectURL(probeUrl);
            App.ui?.showToast?.('Could not load reference image — invalid or unsupported file.', 'danger', 3600);
        };
        probeImg.src = probeUrl;
    }

    function clearReference() {
        const ref = getRef();
        const d = App.dom;
        if (ref.objectUrl) {
            URL.revokeObjectURL(ref.objectUrl);
            ref.objectUrl = null;
        }
        ref.naturalWidth = 0;
        ref.naturalHeight = 0;
        ref.isEditing = false;
        ref.panelOpen = false;
        d.referenceOverlayImg.removeAttribute('src');
        d.referenceOverlayImg.style.display = 'none';
        if (d.refTransformOverlay) d.refTransformOverlay.style.display = 'none';
        if (d.refSettingsPopover) d.refSettingsPopover.style.display = 'none';
        if (d.refControlsBar) d.refControlsBar.style.display = 'none';
        App.viewport.updateStageCursor();
    }

    function handleCanvasResized() {
        if (!hasImage()) return;
        const ref = getRef();
        if (ref.fitMode === 'contain' || ref.fitMode === 'cover' || ref.fitMode === 'stretch' || ref.fitMode === 'original') {
            applyFitMode(ref.fitMode);
        } else {
            applyTransform();
        }
    }

    function nudge(dx, dy) {
        if (!hasImage() || !getRef().isEditing) return false;
        const ref = getRef();
        ref.x += dx;
        ref.y += dy;
        ref.fitMode = 'custom';
        applyTransform();
        return true;
    }

    // --- Interactive On-Canvas Transform Dragging ---

    function screenDeltaToCanvas(dxScreen, dyScreen) {
        const rect = App.dom.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return { dx: dxScreen, dy: dyScreen };
        return {
            dx: (dxScreen / rect.width) * App.dom.canvas.width,
            dy: (dyScreen / rect.height) * App.dom.canvas.height
        };
    }

    function handleBoxPointerDown(e) {
        const ref = getRef();
        if (!ref.isEditing || App.state.isAnimating) return;
        if (App.viewport.isPanModeActive(e)) return; // Let Space-drag / middle-click pan work!
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        e.preventDefault();
        e.stopPropagation();

        const handleEl = e.target.closest('[data-handle]');
        const mode = handleEl ? handleEl.dataset.handle : 'move';
        const box = App.dom.refTransformBox;
        const rect = App.dom.canvas.getBoundingClientRect();
        const centerScreenX = rect.left + (ref.x / App.dom.canvas.width) * rect.width;
        const centerScreenY = rect.top + (ref.y / App.dom.canvas.height) * rect.height;

        dragState = {
            pointerId: e.pointerId,
            mode,
            startClientX: e.clientX,
            startClientY: e.clientY,
            centerScreenX,
            centerScreenY,
            startAnglePointer: Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX) * (180 / Math.PI),
            origX: ref.x,
            origY: ref.y,
            origW: ref.w,
            origH: ref.h,
            origRot: ref.rotation,
            aspect: ref.w / Math.max(1, ref.h)
        };

        try { box.setPointerCapture(e.pointerId); } catch {}
        box.classList.add('is-dragging');
    }

    function handleBoxPointerMove(e) {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        const ref = getRef();
        e.preventDefault();
        e.stopPropagation();

        if (dragState.mode === 'move') {
            const { dx, dy } = screenDeltaToCanvas(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
            let nx = dragState.origX + dx;
            let ny = dragState.origY + dy;
            // Gentle magnetic snap to canvas center when not holding Alt
            if (!e.altKey) {
                const cx = App.dom.canvas.width / 2;
                const cy = App.dom.canvas.height / 2;
                if (Math.abs(nx - cx) <= 6) nx = cx;
                if (Math.abs(ny - cy) <= 6) ny = cy;
            }
            ref.x = nx;
            ref.y = ny;
            ref.fitMode = 'custom';
            applyTransform();
            return;
        }

        if (dragState.mode === 'rotate') {
            const curAngle = Math.atan2(e.clientY - dragState.centerScreenY, e.clientX - dragState.centerScreenX) * (180 / Math.PI);
            let nextRot = dragState.origRot + (curAngle - dragState.startAnglePointer);
            if (e.shiftKey) {
                nextRot = Math.round(nextRot / 15) * 15;
            }
            ref.rotation = normalizeAngle(nextRot);
            ref.fitMode = 'custom';
            applyTransform();
            return;
        }

        // Resize handle (corner or edge) in local rotated frame, anchored on opposite side
        const { dx, dy } = screenDeltaToCanvas(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
        const rad = (dragState.origRot * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        // Project canvas delta onto box local axes
        const localDx = dx * cos + dy * sin;
        const localDy = -dx * sin + dy * cos;

        const m = dragState.mode;
        const hasE = m.includes('e');
        const hasW = m.includes('w');
        const hasS = m.includes('s');
        const hasN = m.includes('n');
        const isCorner = (hasE || hasW) && (hasN || hasS);

        let newW = dragState.origW;
        let newH = dragState.origH;

        if (hasE) newW = Math.max(MIN_DIM, dragState.origW + localDx);
        if (hasW) newW = Math.max(MIN_DIM, dragState.origW - localDx);
        if (hasS) newH = Math.max(MIN_DIM, dragState.origH + localDy);
        if (hasN) newH = Math.max(MIN_DIM, dragState.origH - localDy);

        // Corner handles respect lockAspect (Shift temporarily inverts lock); edge handles free-stretch without mutating lockAspect
        const preserveAspect = isCorner ? (e.shiftKey ? !ref.lockAspect : ref.lockAspect) : false;
        if (preserveAspect) {
            const scaleW = newW / dragState.origW;
            const scaleH = newH / dragState.origH;
            const uniform = Math.abs(scaleW - 1) >= Math.abs(scaleH - 1) ? scaleW : scaleH;
            newW = Math.max(MIN_DIM, dragState.origW * uniform);
            newH = Math.max(MIN_DIM, newW / dragState.aspect);
        }

        // Shift center so the opposite edge/corner remains anchored in world space
        const dW = newW - dragState.origW;
        const dH = newH - dragState.origH;
        let shiftLocalX = 0;
        let shiftLocalY = 0;
        if (hasE) shiftLocalX = dW * 0.5;
        else if (hasW) shiftLocalX = -dW * 0.5;
        if (hasS) shiftLocalY = dH * 0.5;
        else if (hasN) shiftLocalY = -dH * 0.5;

        ref.w = newW;
        ref.h = newH;
        ref.x = dragState.origX + (shiftLocalX * cos - shiftLocalY * sin);
        ref.y = dragState.origY + (shiftLocalX * sin + shiftLocalY * cos);
        ref.fitMode = 'custom';
        applyTransform();
    }

    function handleBoxPointerUp(e) {
        if (!dragState || (e && e.pointerId !== dragState.pointerId)) return;
        const box = App.dom.refTransformBox;
        try { box.releasePointerCapture(dragState.pointerId); } catch {}
        box.classList.remove('is-dragging');
        dragState = null;
    }

    function bindEvents() {
        const d = App.dom;
        const ref = getRef();

        if (d.refImageBtn && d.refImageInput) {
            d.refImageBtn.addEventListener('click', () => {
                if (!App.state.isAnimating) d.refImageInput.click();
            });
            d.refImageInput.addEventListener('change', (e) => {
                const file = e.target.files?.[0];
                if (file) loadImageFile(file);
                e.target.value = null;
            });
        }

        if (d.refReplaceBtn && d.refImageInput) {
            d.refReplaceBtn.addEventListener('click', () => {
                if (!App.state.isAnimating) d.refImageInput.click();
            });
        }

        if (d.refToggleBtn) {
            d.refToggleBtn.addEventListener('click', () => {
                ref.visible = !ref.visible;
                if (!ref.visible) ref.isEditing = false;
                applyTransform();
                App.viewport.updateStageCursor();
            });
        }

        if (d.refOpacitySlider) {
            d.refOpacitySlider.addEventListener('input', (e) => {
                const pct = clamp(parseInt(e.target.value, 10) || 35, 5, 100);
                ref.opacity = pct / 100;
                applyTransform();
            });
        }

        if (d.refEditBtn) {
            d.refEditBtn.addEventListener('click', () => {
                setEditMode(!ref.isEditing);
            });
        }

        if (d.refSettingsBtn) {
            d.refSettingsBtn.addEventListener('click', () => {
                toggleSettingsPanel();
            });
        }

        if (d.refClearBtn) {
            d.refClearBtn.addEventListener('click', clearReference);
        }

        // Fit preset buttons
        if (d.refFitContainBtn) d.refFitContainBtn.addEventListener('click', () => applyFitMode('contain'));
        if (d.refFitCoverBtn) d.refFitCoverBtn.addEventListener('click', () => applyFitMode('cover'));
        if (d.refFitStretchBtn) d.refFitStretchBtn.addEventListener('click', () => applyFitMode('stretch'));
        if (d.refFitOriginalBtn) d.refFitOriginalBtn.addEventListener('click', () => applyFitMode('original'));

        // Scale slider
        if (d.refScaleSlider) {
            d.refScaleSlider.addEventListener('input', (e) => {
                const pct = parseInt(e.target.value, 10) || 100;
                setScalePercent(pct);
            });
        }

        // Lock aspect ratio
        if (d.refLockAspectBtn) {
            d.refLockAspectBtn.addEventListener('click', () => {
                ref.lockAspect = !ref.lockAspect;
                syncControlsUI();
            });
        }

        // Width & Height direct numeric inputs
        if (d.refWidthInput) {
            d.refWidthInput.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (isNaN(val) || val < MIN_DIM) return;
                const prevW = Math.max(1, ref.w);
                ref.w = clamp(val, MIN_DIM, 6000);
                if (ref.lockAspect) {
                    ref.h = clamp(ref.h * (ref.w / prevW), MIN_DIM, 6000);
                }
                ref.fitMode = 'custom';
                applyTransform();
            });
        }
        if (d.refHeightInput) {
            d.refHeightInput.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (isNaN(val) || val < MIN_DIM) return;
                const prevH = Math.max(1, ref.h);
                ref.h = clamp(val, MIN_DIM, 6000);
                if (ref.lockAspect) {
                    ref.w = clamp(ref.w * (ref.h / prevH), MIN_DIM, 6000);
                }
                ref.fitMode = 'custom';
                applyTransform();
            });
        }

        // Position X / Y offset inputs & Center button
        if (d.refPosXInput) {
            d.refPosXInput.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (isNaN(val)) return;
                ref.x = (d.canvas.width / 2) + clamp(val, -4000, 4000);
                ref.fitMode = 'custom';
                applyTransform();
            });
        }
        if (d.refPosYInput) {
            d.refPosYInput.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (isNaN(val)) return;
                ref.y = (d.canvas.height / 2) + clamp(val, -4000, 4000);
                ref.fitMode = 'custom';
                applyTransform();
            });
        }
        if (d.refCenterBtn) {
            d.refCenterBtn.addEventListener('click', centerReference);
        }

        // Rotation controls
        if (d.refRotateSlider) {
            d.refRotateSlider.addEventListener('input', (e) => {
                const deg = parseInt(e.target.value, 10) || 0;
                ref.rotation = normalizeAngle(deg);
                ref.fitMode = 'custom';
                applyTransform();
            });
            d.refRotateSlider.addEventListener('dblclick', () => {
                ref.rotation = 0;
                applyTransform();
            });
        }
        if (d.refRotateCCWBtn) {
            d.refRotateCCWBtn.addEventListener('click', () => {
                ref.rotation = normalizeAngle(ref.rotation - 90);
                ref.fitMode = 'custom';
                applyTransform();
            });
        }
        if (d.refRotateCWBtn) {
            d.refRotateCWBtn.addEventListener('click', () => {
                ref.rotation = normalizeAngle(ref.rotation + 90);
                ref.fitMode = 'custom';
                applyTransform();
            });
        }

        // Flip H, Flip V, Grayscale, Reset
        if (d.refFlipHBtn) {
            d.refFlipHBtn.addEventListener('click', () => {
                ref.flipX = !ref.flipX;
                applyTransform();
            });
        }
        if (d.refFlipVBtn) {
            d.refFlipVBtn.addEventListener('click', () => {
                ref.flipY = !ref.flipY;
                applyTransform();
            });
        }
        if (d.refGrayscaleBtn) {
            d.refGrayscaleBtn.addEventListener('click', () => {
                ref.grayscale = !ref.grayscale;
                applyTransform();
            });
        }
        if (d.refContrastBtn) {
            d.refContrastBtn.addEventListener('click', () => {
                ref.highContrast = !ref.highContrast;
                applyTransform();
            });
        }
        if (d.refEdgesBtn) {
            d.refEdgesBtn.addEventListener('click', () => {
                ref.edgeHighlight = !ref.edgeHighlight;
                applyTransform();
            });
        }
        if (d.refAutoTraceBtn) {
            d.refAutoTraceBtn.addEventListener('click', () => {
                if (hasImage() && !App.state.isAnimating) {
                    App.autoTrace?.openModal?.();
                }
            });
        }
        if (d.refResetBtn) {
            d.refResetBtn.addEventListener('click', resetTransform);
        }

        // On-canvas transform box pointer events
        if (d.refTransformBox) {
            d.refTransformBox.addEventListener('pointerdown', handleBoxPointerDown);
            d.refTransformBox.addEventListener('pointermove', handleBoxPointerMove);
            d.refTransformBox.addEventListener('pointerup', handleBoxPointerUp);
            d.refTransformBox.addEventListener('pointercancel', handleBoxPointerUp);
            d.refTransformBox.addEventListener('dblclick', (e) => {
                if (!e.target.closest('[data-handle]')) {
                    setEditMode(false);
                }
            });
        }
    }

    App.reference = {
        bindEvents,
        hasImage,
        loadImageFile,
        applyFitMode,
        applyTransform,
        resetTransform,
        centerReference,
        setScalePercent,
        setEditMode,
        setVisible,
        getSourceUrl,
        toggleSettingsPanel,
        clearReference,
        handleCanvasResized,
        nudge
    };
})(window.DrawApp = window.DrawApp || {});
