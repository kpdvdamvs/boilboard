(function (App) {
    'use strict';

    let dragState = null;
    let densitySession = null;
    let colorSession = null;
    let colorFxDebounceId = null;
    let colorDraftRafId = null;
    let sizeSession = null;
    let sizeFxDebounceId = null;
    let sizeDraftRafId = null;
    let fillPopoverOpen = false;
    const COLOR_FX_DEBOUNCE_MS = 180;

    const HANDLE_CURSORS = {
        nw: 'nwse-resize',
        se: 'nwse-resize',
        ne: 'nesw-resize',
        sw: 'nesw-resize',
        n: 'ns-resize',
        s: 'ns-resize',
        e: 'ew-resize',
        w: 'ew-resize',
        rotate: 'grab',
        'move-box': 'move'
    };

    function getPE() {
        return App.state.pathEditor;
    }

    function isActive() {
        return App.state.currentTool === 'pathEditor' && !App.state.isAnimating;
    }

    function getActiveLayer() {
        return App.layers.getActiveLayer();
    }

    function getActiveStrokes() {
        const layer = getActiveLayer();
        return (layer && Array.isArray(layer.layerHistory)) ? layer.layerHistory : [];
    }

    function getDisplayScale() {
        const canvas = App.dom.canvas;
        if (!canvas || !canvas.width) return 1;
        const rect = canvas.getBoundingClientRect();
        return rect.width > 0 ? (rect.width / canvas.width) : 1;
    }

    function getCanvasPoint(event) {
        const canvas = App.dom.canvas;
        const rect = canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
        const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY
        };
    }

    function validateSelection() {
        const pe = getPE();
        const strokes = getActiveStrokes();
        if (pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= strokes.length) {
            pe.selectedStrokeIdx = -1;
            pe.selectedNodeIdx = -1;
        } else {
            const pts = strokes[pe.selectedStrokeIdx]?.points || [];
            if (pe.selectedNodeIdx < 0 || pe.selectedNodeIdx >= pts.length) {
                pe.selectedNodeIdx = -1;
            }
        }
        if (pe.hoverStrokeIdx >= strokes.length) {
            pe.hoverStrokeIdx = -1;
        }
    }

    function normalizeHexColor(color) {
        if (typeof color !== 'string') return '#000000';
        const c = color.trim();
        if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
        if (/^#[0-9a-f]{3}$/i.test(c)) {
            return ('#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]).toLowerCase();
        }
        return '#000000';
    }

    function clearSelection() {
        finishColorSession(false);
        finishSizeSession(false);
        const pe = getPE();
        pe.selectedStrokeIdx = -1;
        pe.selectedNodeIdx = -1;
        pe.hoverStrokeIdx = -1;
        pe.hoverHandle = null;
        pe.hoverNode = null;
        pe.hoverSegment = null;
        pe.connectPoints = [];
        pe.connectCursor = null;
        densitySession = null;
    }

    // --- Geometry, Bounds & Arc-Length Resampling ---

    function getPointsBounds(points, inv) {
        if (!points || points.length === 0) return null;
        let rawMinX = Infinity, rawMinY = Infinity, rawMaxX = -Infinity, rawMaxY = -Infinity;
        for (let i = 0; i < points.length; i++) {
            const p = points[i];
            if (p.x < rawMinX) rawMinX = p.x;
            if (p.y < rawMinY) rawMinY = p.y;
            if (p.x > rawMaxX) rawMaxX = p.x;
            if (p.y > rawMaxY) rawMaxY = p.y;
        }
        const rawW = rawMaxX - rawMinX;
        const rawH = rawMaxY - rawMinY;
        const cx = (rawMinX + rawMaxX) * 0.5;
        const cy = (rawMinY + rawMaxY) * 0.5;

        const pad = Math.max(10, 14 * inv);
        const minBox = 28 * inv;
        const halfW = Math.max(minBox * 0.5, rawW * 0.5 + pad);
        const halfH = Math.max(minBox * 0.5, rawH * 0.5 + pad);
        const left = cx - halfW;
        const right = cx + halfW;
        const top = cy - halfH;
        const bottom = cy + halfH;
        const width = right - left;
        const height = bottom - top;
        const rotStem = 24 * inv;

        const handles = {
            nw: { x: left, y: top },
            n: { x: cx, y: top },
            ne: { x: right, y: top },
            e: { x: right, y: cy },
            se: { x: right, y: bottom },
            s: { x: cx, y: bottom },
            sw: { x: left, y: bottom },
            w: { x: left, y: cy },
            rotate: { x: cx, y: top - rotStem }
        };

        return {
            rawMinX, rawMinY, rawMaxX, rawMaxY, rawW, rawH,
            cx, cy, left, top, right, bottom, width, height,
            rotStem, handles
        };
    }

    function getSelectedBounds(inv) {
        const pe = getPE();
        if (pe.mode !== 'move' || pe.selectedStrokeIdx < 0) return null;
        const stroke = getActiveStrokes()[pe.selectedStrokeIdx];
        if (!stroke || !stroke.points || stroke.points.length === 0) return null;
        return getPointsBounds(stroke.points, inv);
    }

    function hitTestTransformHandles(pos, bounds, inv) {
        if (!bounds || !bounds.handles) return null;
        const h = bounds.handles;
        const rRotate = 13 * inv;
        if (Math.hypot(pos.x - h.rotate.x, pos.y - h.rotate.y) <= rRotate) return 'rotate';

        const rCorner = 12 * inv;
        for (const id of ['nw', 'ne', 'se', 'sw']) {
            if (Math.hypot(pos.x - h[id].x, pos.y - h[id].y) <= rCorner) return id;
        }
        const rEdge = 11 * inv;
        for (const id of ['n', 'e', 's', 'w']) {
            if (Math.hypot(pos.x - h[id].x, pos.y - h[id].y) <= rEdge) return id;
        }
        return null;
    }

    function isPointInBounds(pos, bounds) {
        if (!bounds) return false;
        return pos.x >= bounds.left && pos.x <= bounds.right && pos.y >= bounds.top && pos.y <= bounds.bottom;
    }

    function projectPointToSegment(px, py, ax, ay, bx, by) {
        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        let t = 0;
        if (lenSq > 0.00001) {
            t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
        }
        const x = ax + t * dx;
        const y = ay + t * dy;
        const distSq = (px - x) * (px - x) + (py - y) * (py - y);
        return { x, y, t, distSq };
    }

    function findNearestNode(x, y, maxCanvasDist, onlyStrokeIdx = -1) {
        const strokes = getActiveStrokes();
        const maxDistSq = maxCanvasDist * maxCanvasDist;
        let best = null;
        let bestDistSq = maxDistSq;

        const pe = getPE();
        for (let sIdx = strokes.length - 1; sIdx >= 0; sIdx--) {
            if (onlyStrokeIdx >= 0 && sIdx !== onlyStrokeIdx) continue;
            const pts = strokes[sIdx]?.points;
            if (!pts) continue;
            for (let nIdx = 0; nIdx < pts.length; nIdx++) {
                const pt = pts[nIdx];
                const dSq = (pt.x - x) * (pt.x - x) + (pt.y - y) * (pt.y - y);
                const bias = (sIdx === pe.selectedStrokeIdx) ? 0.8 : 1.0;
                if (dSq * bias <= bestDistSq) {
                    bestDistSq = dSq * bias;
                    best = { strokeIdx: sIdx, nodeIdx: nIdx, x: pt.x, y: pt.y, distSq: dSq };
                }
            }
        }
        return best;
    }

    function findNearestSegment(x, y, maxCanvasDist) {
        const strokes = getActiveStrokes();
        const maxDistSq = maxCanvasDist * maxCanvasDist;
        let best = null;
        let bestDistSq = maxDistSq;
        const pe = getPE();

        for (let sIdx = strokes.length - 1; sIdx >= 0; sIdx--) {
            const stroke = strokes[sIdx];
            const pts = stroke?.points;
            if (!pts || pts.length < 2) continue;
            const bias = (sIdx === pe.selectedStrokeIdx) ? 0.85 : 1.0;
            const segCount = (stroke.closed && pts.length >= 3) ? pts.length : (pts.length - 1);
            for (let i = 0; i < segCount; i++) {
                const nxt = pts[(i + 1) % pts.length];
                const proj = projectPointToSegment(x, y, pts[i].x, pts[i].y, nxt.x, nxt.y);
                if (proj.distSq * bias <= bestDistSq) {
                    bestDistSq = proj.distSq * bias;
                    best = {
                        strokeIdx: sIdx,
                        segIdx: i,
                        x: proj.x,
                        y: proj.y,
                        t: proj.t,
                        distSq: proj.distSq
                    };
                }
            }
        }
        return best;
    }

    function resamplePolyline(points, targetCount, isClosed = false) {
        if (!points || points.length < 2) return App.utils.deepCopy(points || []);
        if (isClosed && points.length >= 3) {
            const count = Math.max(3, Math.round(targetCount));
            const ringPts = points.slice();
            if (ringPts.length > 3) {
                const f = ringPts[0], l = ringPts[ringPts.length - 1];
                if (Math.hypot(l.x - f.x, l.y - f.y) < 0.5) ringPts.pop();
            }
            const ring = [...ringPts, ringPts[0]];
            const cumDist = [0];
            for (let i = 1; i < ring.length; i++) {
                cumDist.push(cumDist[i - 1] + Math.hypot(ring[i].x - ring[i - 1].x, ring[i].y - ring[i - 1].y));
            }
            const totalLen = cumDist[cumDist.length - 1];
            if (totalLen < 0.001) return App.utils.deepCopy(ringPts);
            const hasPressure = ringPts.some((pt) => typeof pt.p === 'number');
            const out = [];
            let segIdx = 0;
            for (let k = 0; k < count; k++) {
                const targetDist = (totalLen * k) / count;
                while (segIdx < cumDist.length - 2 && cumDist[segIdx + 1] < targetDist) segIdx++;
                const segLen = cumDist[segIdx + 1] - cumDist[segIdx];
                const localT = segLen > 0.0001 ? (targetDist - cumDist[segIdx]) / segLen : 0;
                const a = ring[segIdx], b = ring[segIdx + 1];
                const pt = {
                    x: Number((a.x + (b.x - a.x) * localT).toFixed(2)),
                    y: Number((a.y + (b.y - a.y) * localT).toFixed(2))
                };
                if (hasPressure) {
                    pt.p = Number((((a.p ?? 1) + ((b.p ?? 1) - (a.p ?? 1)) * localT)).toFixed(3));
                }
                out.push(pt);
            }
            return out;
        }
        const count = Math.max(2, Math.round(targetCount));
        if (count === 2) {
            return [{ ...points[0] }, { ...points[points.length - 1] }];
        }

        const cumDist = [0];
        for (let i = 1; i < points.length; i++) {
            const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
            cumDist.push(cumDist[i - 1] + d);
        }
        const totalLen = cumDist[cumDist.length - 1];
        if (totalLen < 0.001) {
            return [{ ...points[0] }, { ...points[points.length - 1] }];
        }

        const hasPressure = points.some((pt) => typeof pt.p === 'number');
        const out = [];
        let segIdx = 0;
        for (let k = 0; k < count; k++) {
            if (k === 0) {
                out.push({ ...points[0] });
                continue;
            }
            if (k === count - 1) {
                out.push({ ...points[points.length - 1] });
                continue;
            }
            const targetDist = (totalLen * k) / (count - 1);
            while (segIdx < cumDist.length - 2 && cumDist[segIdx + 1] < targetDist) {
                segIdx++;
            }
            const segStart = cumDist[segIdx];
            const segEnd = cumDist[segIdx + 1];
            const segLen = segEnd - segStart;
            const localT = segLen > 0.0001 ? (targetDist - segStart) / segLen : 0;
            const a = points[segIdx];
            const b = points[segIdx + 1];
            const pt = {
                x: Number((a.x + (b.x - a.x) * localT).toFixed(2)),
                y: Number((a.y + (b.y - a.y) * localT).toFixed(2))
            };
            if (hasPressure) {
                const pa = typeof a.p === 'number' ? a.p : 1;
                const pb = typeof b.p === 'number' ? b.p : 1;
                pt.p = Number((pa + (pb - pa) * localT).toFixed(3));
            }
            out.push(pt);
        }
        return out;
    }

    // --- Commit & UI Sync ---

    function commitLayerChange(beforeHistory) {
        const layer = getActiveLayer();
        if (!layer) return;
        const afterHistory = App.utils.deepCopy(layer.layerHistory);
        App.history.saveLayerState('draw/erase', layer.id, { layerHistory: beforeHistory }, { layerHistory: afterHistory });
        App.layers.populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        syncToolbarUI();
        renderOverlay();
    }

    function setSubMode(mode) {
        const pe = getPE();
        if (!['move', 'add', 'delete', 'connect'].includes(mode)) return;
        pe.mode = mode;
        pe.connectPoints = [];
        pe.connectCursor = null;
        pe.hoverHandle = null;
        pe.hoverNode = null;
        pe.hoverSegment = null;
        syncToolbarUI();
        renderOverlay();
    }

    function updateOverlayCursor() {
        const overlay = App.dom.pathEditorOverlay;
        if (!overlay) return;
        const pe = getPE();
        if (dragState) {
            if (dragState.type === 'rotate') { overlay.style.cursor = 'grabbing'; return; }
            if (dragState.type === 'resize') { overlay.style.cursor = HANDLE_CURSORS[dragState.handle] || 'nwse-resize'; return; }
            if (dragState.type === 'stroke') { overlay.style.cursor = 'move'; return; }
            overlay.style.cursor = 'grabbing';
            return;
        }
        if (pe.mode === 'connect') { overlay.style.cursor = 'crosshair'; return; }
        if (pe.mode === 'add') { overlay.style.cursor = 'copy'; return; }
        if (pe.mode === 'delete') { overlay.style.cursor = pe.hoverNode ? 'pointer' : 'default'; return; }

        if (pe.hoverHandle && HANDLE_CURSORS[pe.hoverHandle]) {
            overlay.style.cursor = HANDLE_CURSORS[pe.hoverHandle];
        } else if (pe.hoverNode) {
            overlay.style.cursor = 'grab';
        } else if (pe.hoverSegment) {
            overlay.style.cursor = 'pointer';
        } else {
            overlay.style.cursor = 'default';
        }
    }

    function syncToolbarUI() {
        const pe = getPE();
        const d = App.dom;
        const active = isActive();

        if (d.pathEditorBar) {
            d.pathEditorBar.style.display = active ? 'inline-flex' : 'none';
        }
        if (d.pathEditorOverlay) {
            d.pathEditorOverlay.style.display = active ? 'block' : 'none';
        }
        if (!active) return;

        validateSelection();
        const strokes = getActiveStrokes();
        const modeMap = {
            move: d.pathModeMoveBtn,
            add: d.pathModeAddBtn,
            delete: d.pathModeDeleteBtn,
            connect: d.pathModeConnectBtn
        };
        Object.entries(modeMap).forEach(([m, btn]) => {
            if (btn) {
                btn.classList.toggle('active', pe.mode === m);
                btn.setAttribute('aria-pressed', String(pe.mode === m));
            }
        });

        const hasStrokes = strokes.length > 0;
        const selStroke = pe.selectedStrokeIdx >= 0 ? strokes[pe.selectedStrokeIdx] : null;
        const hasSel = Boolean(selStroke);
        const totalNodes = selStroke
            ? selStroke.points.length
            : strokes.reduce((acc, s) => acc + (s.points?.length || 0), 0);

        if (d.pathSelectionInfo) {
            if (pe.mode === 'connect' && pe.connectPoints.length >= 2) {
                d.pathSelectionInfo.textContent = `Connect: ${pe.connectPoints.length} pts (Enter/Dbl-click)`;
            } else if (pe.mode === 'connect' && pe.connectPoints.length === 1) {
                d.pathSelectionInfo.textContent = `Connect: 1 pt (click next)`;
            } else if (selStroke) {
                d.pathSelectionInfo.textContent = `Path ${pe.selectedStrokeIdx + 1} · ${selStroke.points.length} pts`;
            } else if (hasStrokes) {
                d.pathSelectionInfo.textContent = `${strokes.length} path${strokes.length === 1 ? '' : 's'} · ${totalNodes} pts`;
            } else {
                d.pathSelectionInfo.textContent = 'No paths';
            }
        }

        if (d.pathColorInput) {
            d.pathColorInput.disabled = !hasSel;
            if (hasSel) {
                const hex = normalizeHexColor(selStroke.color);
                if (d.pathColorInput.value.toLowerCase() !== hex) {
                    d.pathColorInput.value = hex;
                }
            }
            const swatchLabel = d.pathColorInput.closest('.path-color-swatch');
            if (swatchLabel) {
                swatchLabel.title = hasSel
                    ? `Path color (${normalizeHexColor(selStroke.color).toUpperCase()}) — click to change`
                    : 'Select a path to change its color';
            }
        }
        if (d.pathColorGroup) {
            d.pathColorGroup.classList.toggle('is-disabled', !hasSel);
        }
        if (d.pathSizeSlider) {
            d.pathSizeSlider.disabled = !hasSel;
            const curSize = hasSel ? Math.max(1, Math.min(50, Math.round(selStroke.size || 5))) : 5;
            if (!sizeSession) {
                d.pathSizeSlider.value = String(curSize);
            }
            d.pathSizeSlider.title = hasSel
                ? `Path thickness (${curSize}px)`
                : 'Select a path to change its thickness';
            if (d.pathSizeValue) {
                d.pathSizeValue.textContent = hasSel ? `${curSize}px` : '—';
            }
        }
        if (d.pathSizeGroup) {
            d.pathSizeGroup.classList.toggle('is-disabled', !hasSel);
        }
        if (d.pathDensitySlider) {
            d.pathDensitySlider.disabled = !hasStrokes;
            if (!densitySession) {
                d.pathDensitySlider.value = '100';
            }
        }
        if (d.pathDensityValue) {
            d.pathDensityValue.textContent = densitySession ? `${densitySession.percent}%` : `${totalNodes}p`;
        }
        if (d.pathDensityLessBtn) d.pathDensityLessBtn.disabled = !hasStrokes;
        if (d.pathDensityMoreBtn) d.pathDensityMoreBtn.disabled = !hasStrokes;
        if (d.pathFlipHBtn) d.pathFlipHBtn.disabled = !hasSel;
        if (d.pathFlipVBtn) d.pathFlipVBtn.disabled = !hasSel;
        if (d.pathFillBtn) d.pathFillBtn.disabled = !hasSel;
        if (!hasSel && fillPopoverOpen) toggleFillPopover(false);
        syncFillPopoverUI();
        if (d.pathRotateCWBtn) d.pathRotateCWBtn.disabled = !hasSel;
        if (d.pathDuplicateBtn) d.pathDuplicateBtn.disabled = !hasSel;
        if (d.pathDeleteBtn) {
            d.pathDeleteBtn.disabled = !hasSel;
            d.pathDeleteBtn.title = pe.selectedNodeIdx >= 0
                ? 'Delete selected node (Del)'
                : 'Delete selected path (Del)';
        }
        updateOverlayCursor();
    }

    // --- Overlay Rendering ---

    function drawTransformBox(ctx, bounds, inv) {
        const pe = getPE();
        const isDraggingBox = dragState && (dragState.type === 'resize' || dragState.type === 'rotate' || dragState.type === 'stroke');
        const rotAngle = (dragState && dragState.type === 'rotate') ? (dragState.currentAngle || 0) : 0;
        const box = (dragState && dragState.type === 'rotate' && dragState.origBounds) ? dragState.origBounds : bounds;

        ctx.save();
        if (rotAngle !== 0) {
            ctx.translate(box.cx, box.cy);
            ctx.rotate(rotAngle);
            ctx.translate(-box.cx, -box.cy);
        }

        // Subtle tint inside bounding box
        ctx.fillStyle = isDraggingBox ? 'rgba(96, 165, 250, 0.08)' : 'rgba(96, 165, 250, 0.04)';
        ctx.fillRect(box.left, box.top, box.width, box.height);

        // Dark contrast under-stroke for dashed bounding box
        ctx.lineWidth = Math.max(1.2, 2.4 * inv);
        ctx.strokeStyle = 'rgba(15, 17, 21, 0.65)';
        ctx.setLineDash(isDraggingBox ? [] : [6 * inv, 4 * inv]);
        ctx.strokeRect(box.left, box.top, box.width, box.height);

        // Crisp blue dashed bounding box
        ctx.lineWidth = Math.max(1, 1.4 * inv);
        ctx.strokeStyle = '#60a5fa';
        ctx.strokeRect(box.left, box.top, box.width, box.height);
        ctx.setLineDash([]);

        // Rotate stem + knob above top-center
        const h = box.handles;
        ctx.beginPath();
        ctx.moveTo(box.cx, box.top);
        ctx.lineTo(h.rotate.x, h.rotate.y);
        ctx.strokeStyle = 'rgba(15, 17, 21, 0.7)';
        ctx.lineWidth = Math.max(1.6, 2.8 * inv);
        ctx.stroke();
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = Math.max(1, 1.5 * inv);
        ctx.stroke();

        const rotActive = pe.hoverHandle === 'rotate' || (dragState && dragState.type === 'rotate');
        const rotR = (rotActive ? 6.5 : 5.5) * inv;
        ctx.beginPath();
        ctx.arc(h.rotate.x, h.rotate.y, rotR, 0, Math.PI * 2);
        ctx.fillStyle = rotActive ? '#3b82f6' : '#f8fafc';
        ctx.fill();
        ctx.lineWidth = Math.max(1.1, 1.7 * inv);
        ctx.strokeStyle = rotActive ? '#ffffff' : '#2563eb';
        ctx.stroke();

        // 4 Mid-edge stretch pill handles
        const edgeIds = ['n', 'e', 's', 'w'];
        for (const id of edgeIds) {
            const pt = h[id];
            const isHoriz = id === 'n' || id === 's';
            const active = pe.hoverHandle === id || (dragState && dragState.type === 'resize' && dragState.handle === id);
            const rw = (isHoriz ? 13 : 5.5) * inv * (active ? 1.15 : 1);
            const rh = (isHoriz ? 5.5 : 13) * inv * (active ? 1.15 : 1);
            ctx.beginPath();
            ctx.roundRect(pt.x - rw * 0.5, pt.y - rh * 0.5, rw, rh, 2.5 * inv);
            ctx.fillStyle = active ? '#3b82f6' : '#f8fafc';
            ctx.fill();
            ctx.lineWidth = Math.max(1, 1.5 * inv);
            ctx.strokeStyle = active ? '#ffffff' : '#2563eb';
            ctx.stroke();
        }

        // 4 Corner resize handles
        const cornerIds = ['nw', 'ne', 'se', 'sw'];
        for (const id of cornerIds) {
            const pt = h[id];
            const active = pe.hoverHandle === id || (dragState && dragState.type === 'resize' && dragState.handle === id);
            const size = (active ? 10.5 : 9) * inv;
            ctx.beginPath();
            ctx.roundRect(pt.x - size * 0.5, pt.y - size * 0.5, size, size, 2 * inv);
            ctx.fillStyle = active ? '#3b82f6' : '#f8fafc';
            ctx.fill();
            ctx.lineWidth = Math.max(1.1, 1.7 * inv);
            ctx.strokeStyle = active ? '#ffffff' : '#2563eb';
            ctx.stroke();
        }

        ctx.restore();

        // Live transform readout pill while resizing or rotating
        if (dragState && (dragState.type === 'resize' || dragState.type === 'rotate') && dragState.badgeText) {
            ctx.save();
            const fontSize = Math.max(9, Math.round(11 * inv));
            ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;
            const text = dragState.badgeText;
            const tw = ctx.measureText(text).width;
            const padX = 7 * inv;
            const pillW = tw + padX * 2;
            const pillH = fontSize + 8 * inv;
            const px = bounds.cx - pillW * 0.5;
            const py = bounds.bottom + 8 * inv;

            ctx.beginPath();
            ctx.roundRect(px, py, pillW, pillH, 4 * inv);
            ctx.fillStyle = 'rgba(15, 17, 21, 0.92)';
            ctx.fill();
            ctx.lineWidth = Math.max(0.8, 1 * inv);
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.7)';
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, bounds.cx, py + pillH * 0.5);
            ctx.restore();
        }
    }

    function renderOverlay() {
        const overlay = App.dom.pathEditorOverlay;
        const mainCanvas = App.dom.canvas;
        if (!overlay || !mainCanvas) return;

        if (!isActive()) {
            overlay.style.display = 'none';
            return;
        }
        overlay.style.display = 'block';

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const maxRes = 2400;
        const scaleFactor = Math.min(dpr, maxRes / Math.max(mainCanvas.width, mainCanvas.height, 1));
        const targetW = Math.max(1, Math.round(mainCanvas.width * scaleFactor));
        const targetH = Math.max(1, Math.round(mainCanvas.height * scaleFactor));
        if (overlay.width !== targetW || overlay.height !== targetH) {
            overlay.width = targetW;
            overlay.height = targetH;
        }

        const ctx = overlay.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.scale(scaleFactor, scaleFactor);

        const pe = getPE();
        validateSelection();
        const strokes = getActiveStrokes();
        const displayScale = Math.max(0.2, getDisplayScale());
        const inv = 1 / displayScale;
        const dimLineW = Math.max(0.7, 1.0 * inv);
        const hoverLineW = Math.max(1.0, 1.8 * inv);
        const selLineW = Math.max(1.2, 2.2 * inv);
        const nodeR = Math.max(2.2, 4.0 * inv);
        const endR = Math.max(2.8, 5.0 * inv);

        // 1. Draw connectors — unselected idle paths stay dimmed; hovered & selected light up!
        strokes.forEach((stroke, sIdx) => {
            const pts = stroke.points;
            if (!pts || pts.length < 2) return;
            const isSel = sIdx === pe.selectedStrokeIdx;
            const isHov = sIdx === pe.hoverStrokeIdx;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(pts[i].x, pts[i].y);
            }
            if (stroke.closed && pts.length >= 3) ctx.closePath();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (isSel) {
                ctx.strokeStyle = 'rgba(15, 17, 21, 0.76)';
                ctx.lineWidth = selLineW + 1.8 * inv;
                ctx.stroke();
                ctx.strokeStyle = '#60a5fa';
                ctx.lineWidth = selLineW;
                ctx.stroke();
            } else if (isHov) {
                ctx.strokeStyle = 'rgba(15, 17, 21, 0.55)';
                ctx.lineWidth = hoverLineW + 1.5 * inv;
                ctx.stroke();
                ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
                ctx.lineWidth = hoverLineW;
                ctx.stroke();
            } else {
                // Dimmed subtle hairline so other paths don't distract
                ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
                ctx.lineWidth = dimLineW;
                ctx.stroke();
            }
            if (stroke.filled && !stroke.closed && pts.length >= 3 && (isSel || isHov)) {
                ctx.beginPath();
                ctx.moveTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
                ctx.lineTo(pts[0].x, pts[0].y);
                ctx.setLineDash([4 * inv, 4 * inv]);
                ctx.strokeStyle = 'rgba(147, 197, 253, 0.65)';
                ctx.lineWidth = Math.max(1, 1.3 * inv);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            ctx.restore();
        });

        // 2. Highlight hovered segment in Add / Move mode
        if (pe.hoverSegment && (pe.mode === 'add' || pe.mode === 'move')) {
            const hs = pe.hoverSegment;
            const hsStroke = strokes[hs.strokeIdx];
            const pts = hsStroke?.points;
            const nextPt = pts ? pts[(hs.segIdx + 1) % pts.length] : null;
            if (pts && pts[hs.segIdx] && nextPt) {
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(pts[hs.segIdx].x, pts[hs.segIdx].y);
                ctx.lineTo(nextPt.x, nextPt.y);
                ctx.strokeStyle = pe.mode === 'add' ? '#34d399' : '#93c5fd';
                ctx.lineWidth = selLineW + 0.8 * inv;
                ctx.stroke();

                if (pe.mode === 'add') {
                    ctx.beginPath();
                    ctx.arc(hs.x, hs.y, endR * 1.05, 0, Math.PI * 2);
                    ctx.fillStyle = '#10b981';
                    ctx.fill();
                    ctx.lineWidth = 1.6 * inv;
                    ctx.strokeStyle = '#ffffff';
                    ctx.stroke();
                }
                ctx.restore();
            }
        }

        // 3. Draw nodes ONLY on selected or hovered paths (and subtle endpoints in Connect mode)
        strokes.forEach((stroke, sIdx) => {
            const pts = stroke.points;
            if (!pts || pts.length === 0) return;
            const isSelStroke = sIdx === pe.selectedStrokeIdx;
            const isHovStroke = sIdx === pe.hoverStrokeIdx;

            if (!isSelStroke && !isHovStroke) {
                if (pe.mode === 'connect') {
                    // Subtle faint endpoint targets so cross-path connect stays discoverable
                    const ends = pts.length === 1 ? [0] : [0, pts.length - 1];
                    ctx.save();
                    for (const idx of ends) {
                        const pt = pts[idx];
                        ctx.beginPath();
                        ctx.arc(pt.x, pt.y, nodeR * 0.72, 0, Math.PI * 2);
                        ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
                        ctx.fill();
                        ctx.lineWidth = Math.max(0.8, 1.1 * inv);
                        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
                        ctx.stroke();
                    }
                    ctx.restore();
                }
                return;
            }

            for (let nIdx = 0; nIdx < pts.length; nIdx++) {
                const pt = pts[nIdx];
                const isEndpoint = nIdx === 0 || nIdx === pts.length - 1;
                const isSelNode = isSelStroke && nIdx === pe.selectedNodeIdx;
                const isHover = pe.hoverNode && pe.hoverNode.strokeIdx === sIdx && pe.hoverNode.nodeIdx === nIdx;

                let r = isEndpoint ? endR : nodeR;
                let fill = isSelStroke ? '#ffffff' : 'rgba(241, 245, 249, 0.9)';
                let ring = isSelStroke ? '#3b82f6' : 'rgba(96, 165, 250, 0.85)';

                if (isSelNode) {
                    r = endR * 1.25;
                    fill = '#fbbf24';
                    ring = '#1e293b';
                }
                if (isHover) {
                    r = endR * 1.3;
                    if (pe.mode === 'delete') {
                        fill = '#ef4444';
                        ring = '#ffffff';
                    } else if (pe.mode === 'connect') {
                        fill = '#10b981';
                        ring = '#ffffff';
                    } else {
                        fill = '#60a5fa';
                        ring = '#ffffff';
                    }
                }

                ctx.save();
                ctx.beginPath();
                if (isEndpoint && !isSelNode && !isHover) {
                    ctx.rect(pt.x - r * 0.85, pt.y - r * 0.85, r * 1.7, r * 1.7);
                } else {
                    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                }
                ctx.fillStyle = fill;
                ctx.fill();
                ctx.lineWidth = Math.max(1, 1.6 * inv);
                ctx.strokeStyle = ring;
                ctx.stroke();
                ctx.restore();
            }
        });

        // 4. Draw Transform Bounding Box around selected path in Move mode
        if (pe.mode === 'move' && pe.selectedStrokeIdx >= 0) {
            const bounds = getSelectedBounds(inv);
            if (bounds) {
                drawTransformBox(ctx, bounds, inv);
            }
        }

        // 5. Draw live Connect rubber-band preview path
        if (pe.mode === 'connect' && pe.connectPoints.length > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(pe.connectPoints[0].x, pe.connectPoints[0].y);
            for (let i = 1; i < pe.connectPoints.length; i++) {
                ctx.lineTo(pe.connectPoints[i].x, pe.connectPoints[i].y);
            }
            if (pe.connectCursor) {
                ctx.lineTo(pe.connectCursor.x, pe.connectCursor.y);
            }
            ctx.setLineDash([6 * inv, 4 * inv]);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = selLineW;
            ctx.stroke();
            ctx.setLineDash([]);

            pe.connectPoints.forEach((pt, idx) => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, idx === 0 ? endR * 1.25 : nodeR * 1.15, 0, Math.PI * 2);
                ctx.fillStyle = '#10b981';
                ctx.fill();
                ctx.lineWidth = 1.6 * inv;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
            });
            ctx.restore();
        }
    }

    // --- Path Mutations & Transform Actions ---

    function insertNodeOnSegment(strokeIdx, segIdx, x, y) {
        const layer = getActiveLayer();
        if (!layer) return false;
        const stroke = layer.layerHistory[strokeIdx];
        const maxSeg = stroke?.closed ? stroke.points.length : (stroke?.points?.length - 1);
        if (!stroke || !stroke.points || segIdx < 0 || segIdx >= maxSeg) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        const a = stroke.points[segIdx];
        const b = stroke.points[(segIdx + 1) % stroke.points.length];
        const newPt = { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
        if (typeof a.p === 'number' || typeof b.p === 'number') {
            newPt.p = Number((((a.p ?? 1) + (b.p ?? 1)) * 0.5).toFixed(3));
        }
        stroke.points.splice(segIdx + 1, 0, newPt);

        const pe = getPE();
        pe.selectedStrokeIdx = strokeIdx;
        pe.selectedNodeIdx = segIdx + 1;
        commitLayerChange(beforeHistory);
        return true;
    }

    function deleteNode(strokeIdx, nodeIdx) {
        const layer = getActiveLayer();
        if (!layer) return false;
        const stroke = layer.layerHistory[strokeIdx];
        if (!stroke || !stroke.points || nodeIdx < 0 || nodeIdx >= stroke.points.length) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        const pe = getPE();
        if (stroke.points.length <= 2) {
            layer.layerHistory.splice(strokeIdx, 1);
            pe.selectedStrokeIdx = -1;
            pe.selectedNodeIdx = -1;
        } else {
            stroke.points.splice(nodeIdx, 1);
            pe.selectedStrokeIdx = strokeIdx;
            pe.selectedNodeIdx = Math.min(nodeIdx, stroke.points.length - 1);
        }
        pe.hoverNode = null;
        pe.hoverHandle = null;
        commitLayerChange(beforeHistory);
        return true;
    }

    function deleteSelected() {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;

        if (pe.selectedNodeIdx >= 0) {
            return deleteNode(pe.selectedStrokeIdx, pe.selectedNodeIdx);
        }
        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        layer.layerHistory.splice(pe.selectedStrokeIdx, 1);
        pe.selectedStrokeIdx = -1;
        pe.selectedNodeIdx = -1;
        pe.hoverHandle = null;
        commitLayerChange(beforeHistory);
        return true;
    }

    function flipSelectedPath(axis) {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke || !stroke.points || stroke.points.length === 0) return false;

        const bounds = getPointsBounds(stroke.points, 1);
        if (!bounds) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        for (let i = 0; i < stroke.points.length; i++) {
            const pt = stroke.points[i];
            if (axis === 'h') {
                pt.x = Number((bounds.cx * 2 - pt.x).toFixed(2));
            } else {
                pt.y = Number((bounds.cy * 2 - pt.y).toFixed(2));
            }
        }
        commitLayerChange(beforeHistory);
        return true;
    }

    function rotateSelectedPath(degrees) {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke || !stroke.points || stroke.points.length === 0) return false;

        const bounds = getPointsBounds(stroke.points, 1);
        if (!bounds) return false;

        const rad = (degrees * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        for (let i = 0; i < stroke.points.length; i++) {
            const pt = stroke.points[i];
            const rx = pt.x - bounds.cx;
            const ry = pt.y - bounds.cy;
            pt.x = Number((bounds.cx + rx * cos - ry * sin).toFixed(2));
            pt.y = Number((bounds.cy + rx * sin + ry * cos).toFixed(2));
        }
        commitLayerChange(beforeHistory);
        return true;
    }

    function duplicateSelectedPath() {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke || !stroke.points || stroke.points.length === 0) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        const copy = App.utils.deepCopy(stroke);
        const offset = 20;
        for (let i = 0; i < copy.points.length; i++) {
            copy.points[i].x = Number((copy.points[i].x + offset).toFixed(2));
            copy.points[i].y = Number((copy.points[i].y + offset).toFixed(2));
        }
        layer.layerHistory.push(copy);
        pe.selectedStrokeIdx = layer.layerHistory.length - 1;
        pe.selectedNodeIdx = -1;
        commitLayerChange(beforeHistory);
        return true;
    }

    function commitConnectPath() {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.connectPoints.length < 2) {
            pe.connectPoints = [];
            pe.connectCursor = null;
            syncToolbarUI();
            renderOverlay();
            return false;
        }

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        const newStroke = {
            points: pe.connectPoints.map((pt) => ({ x: Number(pt.x.toFixed(2)), y: Number(pt.y.toFixed(2)) })),
            color: App.state.currentColor,
            size: App.state.currentBrushSize
        };
        layer.layerHistory.push(newStroke);
        pe.selectedStrokeIdx = layer.layerHistory.length - 1;
        pe.selectedNodeIdx = newStroke.points.length - 1;
        pe.connectPoints = [];
        pe.connectCursor = null;
        commitLayerChange(beforeHistory);
        return true;
    }

    function nudgeSelected(dx, dy) {
        const pe = getPE();
        const layer = getActiveLayer();
        if (!layer || pe.selectedStrokeIdx < 0) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke || !stroke.points || stroke.points.length === 0) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        if (pe.selectedNodeIdx >= 0 && stroke.points[pe.selectedNodeIdx]) {
            const pt = stroke.points[pe.selectedNodeIdx];
            pt.x = Number((pt.x + dx).toFixed(2));
            pt.y = Number((pt.y + dy).toFixed(2));
        } else {
            for (let i = 0; i < stroke.points.length; i++) {
                stroke.points[i].x = Number((stroke.points[i].x + dx).toFixed(2));
                stroke.points[i].y = Number((stroke.points[i].y + dy).toFixed(2));
            }
        }
        commitLayerChange(beforeHistory);
        return true;
    }

    // --- Path Color Editing ---

    function beginColorSession() {
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return null;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return null;
        colorSession = {
            layerId: layer.id,
            strokeIdx: pe.selectedStrokeIdx,
            beforeHistory: App.utils.deepCopy(layer.layerHistory),
            initialColor: normalizeHexColor(stroke.color),
            changed: false
        };
        return colorSession;
    }

    function cancelColorPreviewTimers() {
        if (colorFxDebounceId) {
            clearTimeout(colorFxDebounceId);
            colorFxDebounceId = null;
        }
        if (colorDraftRafId) {
            cancelAnimationFrame(colorDraftRafId);
            colorDraftRafId = null;
        }
    }

    function previewSelectedPathColor(hex) {
        if (!isActive()) return false;
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return false;

        if (!colorSession || colorSession.layerId !== layer.id || colorSession.strokeIdx !== pe.selectedStrokeIdx) {
            beginColorSession();
        }
        const norm = normalizeHexColor(hex);
        if (normalizeHexColor(stroke.color) === norm) return true;
        stroke.color = norm;
        if (App.dom.pathColorInput && App.dom.pathColorInput.value.toLowerCase() !== norm) {
            App.dom.pathColorInput.value = norm;
        }
        if (colorSession) colorSession.changed = true;

        // Lightweight live color feedback while dragging: skip expensive Style Preview FX
        // and layer-list DOM rebuilds until the user pauses dragging or confirms.
        if (!colorDraftRafId) {
            colorDraftRafId = requestAnimationFrame(() => {
                colorDraftRafId = null;
                App.renderer.renderSimpleVisibleCanvas();
                if (isActive()) renderOverlay();
            });
        }
        if (App.state.isStylePreviewMode) {
            if (colorFxDebounceId) clearTimeout(colorFxDebounceId);
            colorFxDebounceId = setTimeout(() => {
                colorFxDebounceId = null;
                if (colorDraftRafId) {
                    cancelAnimationFrame(colorDraftRafId);
                    colorDraftRafId = null;
                }
                App.renderer.updateCanvasView();
            }, COLOR_FX_DEBOUNCE_MS);
        }
        return true;
    }

    function finishColorSession(showFeedback = true) {
        cancelColorPreviewTimers();
        if (!colorSession) return false;
        const session = colorSession;
        colorSession = null;
        const layer = App.state.layers.find((l) => l.id === session.layerId);
        const stroke = layer?.layerHistory?.[session.strokeIdx];
        const finalHex = stroke ? normalizeHexColor(stroke.color) : session.initialColor;
        if (session.changed && finalHex !== session.initialColor && layer) {
            commitLayerChange(session.beforeHistory);
            App.drawing?.pushRecentColor?.(finalHex);
            if (showFeedback) {
                App.ui?.showToast?.(`Path color ${finalHex.toUpperCase()}`);
            }
            return true;
        }
        App.renderer.updateCanvasView();
        return false;
    }

    function setSelectedPathColor(hex, recordHistory = true) {
        if (!isActive()) return false;
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return false;

        const norm = normalizeHexColor(hex);
        const prev = normalizeHexColor(stroke.color);
        if (norm === prev) return false;

        const beforeHistory = recordHistory ? App.utils.deepCopy(layer.layerHistory) : null;
        stroke.color = norm;
        if (recordHistory) {
            commitLayerChange(beforeHistory);
            App.ui?.showToast?.(`Path color ${norm.toUpperCase()}`);
        } else {
            App.renderer.updateCanvasView();
            App.layers.populateLayerList();
            syncToolbarUI();
            renderOverlay();
        }
        return true;
    }

    // --- Path Thickness Editing (deferred Style Preview FX while dragging) ---

    function cancelSizePreviewTimers() {
        if (sizeFxDebounceId) {
            clearTimeout(sizeFxDebounceId);
            sizeFxDebounceId = null;
        }
        if (sizeDraftRafId) {
            cancelAnimationFrame(sizeDraftRafId);
            sizeDraftRafId = null;
        }
    }

    function beginSizeSession() {
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return null;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return null;
        sizeSession = {
            layerId: layer.id,
            strokeIdx: pe.selectedStrokeIdx,
            beforeHistory: App.utils.deepCopy(layer.layerHistory),
            initialSize: Math.max(1, Math.min(50, Math.round(stroke.size || 5))),
            changed: false
        };
        return sizeSession;
    }

    function previewSelectedPathSize(rawSize) {
        if (!isActive()) return false;
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return false;

        if (!sizeSession || sizeSession.layerId !== layer.id || sizeSession.strokeIdx !== pe.selectedStrokeIdx) {
            beginSizeSession();
        }
        const nextSize = Math.max(1, Math.min(50, Math.round(Number(rawSize) || stroke.size || 5)));
        if (App.dom.pathSizeValue) App.dom.pathSizeValue.textContent = `${nextSize}px`;
        if (Math.round(stroke.size || 5) === nextSize) return true;
        stroke.size = nextSize;
        if (sizeSession) sizeSession.changed = true;

        if (!sizeDraftRafId) {
            sizeDraftRafId = requestAnimationFrame(() => {
                sizeDraftRafId = null;
                App.renderer.renderSimpleVisibleCanvas();
                if (isActive()) renderOverlay();
            });
        }
        if (App.state.isStylePreviewMode) {
            if (sizeFxDebounceId) clearTimeout(sizeFxDebounceId);
            sizeFxDebounceId = setTimeout(() => {
                sizeFxDebounceId = null;
                if (sizeDraftRafId) {
                    cancelAnimationFrame(sizeDraftRafId);
                    sizeDraftRafId = null;
                }
                App.renderer.updateCanvasView();
            }, COLOR_FX_DEBOUNCE_MS);
        }
        return true;
    }

    function finishSizeSession(showFeedback = true) {
        cancelSizePreviewTimers();
        if (!sizeSession) return false;
        const session = sizeSession;
        sizeSession = null;
        const layer = App.state.layers.find((l) => l.id === session.layerId);
        const stroke = layer?.layerHistory?.[session.strokeIdx];
        const finalSize = stroke ? Math.max(1, Math.min(50, Math.round(stroke.size || 5))) : session.initialSize;
        if (session.changed && finalSize !== session.initialSize && layer) {
            commitLayerChange(session.beforeHistory);
            if (showFeedback) {
                App.ui?.showToast?.(`Path thickness ${finalSize}px`);
            }
            return true;
        }
        App.renderer.updateCanvasView();
        return false;
    }

    function getSelectedStrokeObj() {
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return null;
        return layer.layerHistory[pe.selectedStrokeIdx] || null;
    }

    function syncFillPopoverUI() {
        const d = App.dom;
        const stroke = getSelectedStrokeObj();
        const hasSel = Boolean(stroke);
        const mode = !stroke?.filled ? 'stroke' : (stroke.strokeHidden ? 'fill' : 'both');

        if (d.pathFillBadge) {
            d.pathFillBadge.classList.toggle('is-active', Boolean(hasSel && (stroke.filled || stroke.closed)));
        }
        if (d.pathClosedToggleBtn) {
            d.pathClosedToggleBtn.disabled = !hasSel;
            d.pathClosedToggleBtn.classList.toggle('active', Boolean(stroke?.closed));
            d.pathClosedToggleBtn.setAttribute('aria-pressed', String(Boolean(stroke?.closed)));
        }
        if (d.pathFillModeGroup) {
            d.pathFillModeGroup.querySelectorAll('button[data-fill-mode]').forEach((btn) => {
                btn.disabled = !hasSel;
                btn.classList.toggle('active', hasSel && btn.dataset.fillMode === mode);
            });
        }
        if (d.pathFillDetails) {
            d.pathFillDetails.style.display = (hasSel && mode !== 'stroke') ? 'flex' : 'none';
        }
        if (d.pathFillColorInput) {
            d.pathFillColorInput.disabled = !hasSel || mode === 'stroke';
            if (hasSel) {
                d.pathFillColorInput.value = normalizeHexColor(stroke.fillColor || stroke.color);
            }
        }
        const alphaPct = hasSel ? Math.round((typeof stroke.fillAlpha === 'number' ? stroke.fillAlpha : 1) * 100) : 100;
        if (d.pathFillAlphaSlider) {
            d.pathFillAlphaSlider.disabled = !hasSel || mode === 'stroke';
            d.pathFillAlphaSlider.value = String(alphaPct);
        }
        if (d.pathFillAlphaValue) {
            d.pathFillAlphaValue.textContent = `${alphaPct}%`;
        }
        if (d.pathInvertFillBtn) {
            d.pathInvertFillBtn.disabled = !hasSel || mode === 'stroke';
            d.pathInvertFillBtn.classList.toggle('active', Boolean(stroke?.filled && stroke?.fillInverted));
            d.pathInvertFillBtn.setAttribute('aria-pressed', String(Boolean(stroke?.filled && stroke?.fillInverted)));
        }
        if (d.pathRemoveFillBtn) {
            d.pathRemoveFillBtn.disabled = !hasSel || !stroke?.filled;
        }
    }

    function toggleFillPopover(forceOpen = null) {
        const d = App.dom;
        if (!d.pathFillPopover) return;
        const stroke = getSelectedStrokeObj();
        const next = (!isActive() || !stroke)
            ? false
            : (forceOpen === null ? !fillPopoverOpen : Boolean(forceOpen));
        fillPopoverOpen = next;
        if (App.ui?.setPopoverOpen) {
            App.ui.setPopoverOpen(d.pathFillPopover, next, 'flex');
        } else {
            d.pathFillPopover.style.display = next ? 'flex' : 'none';
        }
        if (d.pathFillBtn) {
            d.pathFillBtn.classList.toggle('active', next);
            d.pathFillBtn.setAttribute('aria-expanded', String(next));
        }
        if (next) syncFillPopoverUI();
    }

    function updateSelectedPathFill(mutator, toastMsg = null) {
        if (!isActive()) return false;
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return false;

        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        mutator(stroke);
        commitLayerChange(beforeHistory);
        syncFillPopoverUI();
        if (toastMsg) App.ui?.showToast?.(toastMsg);
        return true;
    }

    function setSelectedPathSize(rawSize, recordHistory = true) {
        if (!isActive()) return false;
        const layer = getActiveLayer();
        const pe = getPE();
        if (!layer || pe.selectedStrokeIdx < 0 || pe.selectedStrokeIdx >= layer.layerHistory.length) return false;
        const stroke = layer.layerHistory[pe.selectedStrokeIdx];
        if (!stroke) return false;

        const nextSize = Math.max(1, Math.min(50, Math.round(Number(rawSize) || stroke.size || 5)));
        if (Math.round(stroke.size || 5) === nextSize) return false;

        const beforeHistory = recordHistory ? App.utils.deepCopy(layer.layerHistory) : null;
        stroke.size = nextSize;
        if (recordHistory) {
            commitLayerChange(beforeHistory);
            App.ui?.showToast?.(`Path thickness ${nextSize}px`);
        } else {
            App.renderer.updateCanvasView();
            App.layers.populateLayerList();
            syncToolbarUI();
            renderOverlay();
        }
        return true;
    }

    // --- Density Resampling ---

    function beginDensitySession() {
        const layer = getActiveLayer();
        if (!layer || layer.layerHistory.length === 0) return;
        const pe = getPE();
        validateSelection();
        const targetIndices = pe.selectedStrokeIdx >= 0
            ? [pe.selectedStrokeIdx]
            : layer.layerHistory.map((_, idx) => idx);

        densitySession = {
            layerId: layer.id,
            beforeHistory: App.utils.deepCopy(layer.layerHistory),
            targetIndices,
            percent: 100,
            changed: false
        };
    }

    function applyDensityPercent(percent) {
        const layer = getActiveLayer();
        if (!layer || layer.layerHistory.length === 0) return;
        if (!densitySession || densitySession.layerId !== layer.id) {
            beginDensitySession();
        }
        if (!densitySession) return;

        const pct = Math.max(5, Math.min(200, Math.round(percent)));
        densitySession.percent = pct;
        densitySession.changed = true;

        const MAX_DENSITY_NODES = 300;
        densitySession.targetIndices.forEach((sIdx) => {
            const origStroke = densitySession.beforeHistory[sIdx];
            const liveStroke = layer.layerHistory[sIdx];
            if (!origStroke || !liveStroke) return;
            if (pct === 100) {
                liveStroke.points = App.utils.deepCopy(origStroke.points);
                return;
            }
            const origCount = origStroke.points.length;
            let nextCount;
            if (pct < 100) {
                nextCount = Math.max(2, Math.round(2 + (origCount - 2) * (pct / 100)));
            } else {
                const extra = Math.max(1, Math.round((origCount - 1) * ((pct - 100) / 100)));
                nextCount = Math.min(MAX_DENSITY_NODES, Math.max(origCount, origCount + extra));
            }
            liveStroke.points = resamplePolyline(origStroke.points, nextCount, Boolean(origStroke.closed));
        });

        validateSelection();
        App.renderer.updateCanvasView();
        syncToolbarUI();
        renderOverlay();
    }

    function finishDensitySession() {
        const slider = App.dom.pathDensitySlider;
        if (slider) {
            slider.value = '100';
            if (document.activeElement === slider) slider.blur();
        }
        if (!densitySession) return;
        const session = densitySession;
        densitySession = null;
        if (session.changed && session.percent !== 100) {
            commitLayerChange(session.beforeHistory);
        } else {
            const layer = getActiveLayer();
            if (layer && layer.id === session.layerId && session.changed) {
                layer.layerHistory = App.utils.deepCopy(session.beforeHistory);
                validateSelection();
                App.renderer.updateCanvasView();
            }
            syncToolbarUI();
            renderOverlay();
        }
    }

    function stepDensity(direction) {
        const layer = getActiveLayer();
        if (!layer || layer.layerHistory.length === 0) return;
        const pe = getPE();
        validateSelection();
        const beforeHistory = App.utils.deepCopy(layer.layerHistory);
        const targetIndices = pe.selectedStrokeIdx >= 0
            ? [pe.selectedStrokeIdx]
            : layer.layerHistory.map((_, idx) => idx);

        let modified = false;
        targetIndices.forEach((sIdx) => {
            const stroke = layer.layerHistory[sIdx];
            if (!stroke || stroke.points.length < 2) return;
            const cur = stroke.points.length;
            let nextCount;
            if (direction < 0) {
                nextCount = Math.max(2, Math.ceil((cur - 1) / 2) + 1);
            } else {
                nextCount = Math.min(300, (cur - 1) * 2 + 1);
            }
            if (nextCount !== cur) {
                stroke.points = resamplePolyline(stroke.points, nextCount, Boolean(stroke.closed));
                modified = true;
            }
        });

        if (modified) {
            validateSelection();
            commitLayerChange(beforeHistory);
        }
    }

    // --- Pointer Interaction ---

    function startStrokeTransformDrag(e, type, strokeIdx, pos, extra = {}) {
        const layer = getActiveLayer();
        const stroke = layer?.layerHistory[strokeIdx];
        if (!layer || !stroke) return false;
        dragState = {
            pointerId: e.pointerId,
            type,
            strokeIdx,
            nodeIdx: extra.nodeIdx ?? -1,
            handle: extra.handle || null,
            startPos: pos,
            beforeHistory: App.utils.deepCopy(layer.layerHistory),
            origPoints: App.utils.deepCopy(stroke.points),
            origBounds: extra.origBounds || null,
            startAngle: extra.startAngle || 0,
            currentAngle: 0,
            badgeText: '',
            moved: false
        };
        try { App.dom.pathEditorOverlay.setPointerCapture(e.pointerId); } catch {}
        return true;
    }

    function handlePointerDown(e) {
        if (!isActive()) return;
        if (App.viewport.isPanModeActive(e)) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        e.preventDefault();
        e.stopPropagation();

        const pe = getPE();
        const pos = getCanvasPoint(e);
        const inv = 1 / Math.max(0.25, getDisplayScale());
        const hitRadius = 13 * inv;
        const prevSelStroke = pe.selectedStrokeIdx;

        // 1. In Move mode, check transform gizmo handles on the currently selected path FIRST
        const selBounds = getSelectedBounds(inv);
        if (pe.mode === 'move' && selBounds) {
            const handleHit = hitTestTransformHandles(pos, selBounds, inv);
            if (handleHit === 'rotate') {
                const startAngle = Math.atan2(pos.y - selBounds.cy, pos.x - selBounds.cx);
                startStrokeTransformDrag(e, 'rotate', pe.selectedStrokeIdx, pos, {
                    handle: 'rotate',
                    origBounds: selBounds,
                    startAngle
                });
                syncToolbarUI();
                renderOverlay();
                return;
            }
            if (handleHit) {
                pe.selectedNodeIdx = -1;
                startStrokeTransformDrag(e, 'resize', pe.selectedStrokeIdx, pos, {
                    handle: handleHit,
                    origBounds: selBounds
                });
                syncToolbarUI();
                renderOverlay();
                return;
            }
        }

        const nodeHit = findNearestNode(pos.x, pos.y, hitRadius);
        const segHit = findNearestSegment(pos.x, pos.y, hitRadius * 0.9);

        if (pe.mode === 'delete') {
            if (nodeHit) {
                deleteNode(nodeHit.strokeIdx, nodeHit.nodeIdx);
            }
            return;
        }

        if (pe.mode === 'add') {
            if (segHit) {
                insertNodeOnSegment(segHit.strokeIdx, segHit.segIdx, segHit.x, segHit.y);
            } else {
                const layer = getActiveLayer();
                if (layer && pe.selectedStrokeIdx >= 0 && layer.layerHistory[pe.selectedStrokeIdx]) {
                    const stroke = layer.layerHistory[pe.selectedStrokeIdx];
                    const beforeHistory = App.utils.deepCopy(layer.layerHistory);
                    const newPt = { x: Number(pos.x.toFixed(2)), y: Number(pos.y.toFixed(2)) };
                    if (pe.selectedNodeIdx === 0) {
                        stroke.points.unshift(newPt);
                        pe.selectedNodeIdx = 0;
                    } else {
                        stroke.points.push(newPt);
                        pe.selectedNodeIdx = stroke.points.length - 1;
                    }
                    commitLayerChange(beforeHistory);
                }
            }
            return;
        }

        if (pe.mode === 'connect') {
            const snapTarget = nodeHit ? { x: nodeHit.x, y: nodeHit.y } : { x: pos.x, y: pos.y };
            if (pe.connectPoints.length === 0) {
                pe.connectPoints = [snapTarget];
                pe.connectCursor = { ...snapTarget };
                syncToolbarUI();
                renderOverlay();
            } else {
                const last = pe.connectPoints[pe.connectPoints.length - 1];
                if (Math.hypot(snapTarget.x - last.x, snapTarget.y - last.y) < 1) return;
                pe.connectPoints.push(snapTarget);
                pe.connectCursor = { ...snapTarget };
                syncToolbarUI();
                renderOverlay();
            }
            return;
        }

        // Default: 'move' mode
        if (nodeHit) {
            pe.selectedStrokeIdx = nodeHit.strokeIdx;
            pe.selectedNodeIdx = nodeHit.nodeIdx;
            startStrokeTransformDrag(e, e.shiftKey ? 'stroke' : 'node', nodeHit.strokeIdx, pos, {
                nodeIdx: nodeHit.nodeIdx
            });
            if (prevSelStroke !== pe.selectedStrokeIdx) {
                App.renderer.updateCanvasView();
            } else {
                syncToolbarUI();
                renderOverlay();
            }
            return;
        }

        if (segHit) {
            pe.selectedStrokeIdx = segHit.strokeIdx;
            pe.selectedNodeIdx = -1;
            startStrokeTransformDrag(e, 'stroke', segHit.strokeIdx, pos);
            if (prevSelStroke !== pe.selectedStrokeIdx) {
                App.renderer.updateCanvasView();
            } else {
                syncToolbarUI();
                renderOverlay();
            }
            return;
        }

        // Dragging anywhere inside the selected path's bounding box moves the whole path
        if (selBounds && isPointInBounds(pos, selBounds)) {
            pe.selectedNodeIdx = -1;
            startStrokeTransformDrag(e, 'stroke', pe.selectedStrokeIdx, pos, { handle: 'move-box' });
            syncToolbarUI();
            renderOverlay();
            return;
        }

        // Clicked empty canvas outside box -> deselect
        pe.selectedStrokeIdx = -1;
        pe.selectedNodeIdx = -1;
        pe.hoverHandle = null;
        if (prevSelStroke !== -1) {
            App.renderer.updateCanvasView();
        } else {
            syncToolbarUI();
            renderOverlay();
        }
    }

    function applyResizeDrag(stroke, pos, e) {
        const b = dragState.origBounds;
        const handle = dragState.handle;
        const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';
        const fromCenter = Boolean(e.altKey);

        const baseW = Math.max(1, b.rawW);
        const baseH = Math.max(1, b.rawH);

        // Anchor point in raw stroke coordinates
        let anchorX = b.cx;
        let anchorY = b.cy;
        if (!fromCenter) {
            if (handle.includes('w')) anchorX = b.rawMaxX;
            else if (handle.includes('e')) anchorX = b.rawMinX;
            if (handle.includes('n')) anchorY = b.rawMaxY;
            else if (handle.includes('s')) anchorY = b.rawMinY;
        }

        let scaleX = 1;
        let scaleY = 1;

        if (handle.includes('e') || handle.includes('w')) {
            const sign = handle.includes('e') ? 1 : -1;
            const startDist = fromCenter ? (b.width * 0.5) : b.width;
            const curDist = (pos.x - (fromCenter ? b.cx : (sign > 0 ? b.left : b.right))) * sign;
            scaleX = Math.max(0.05, curDist / Math.max(1, startDist));
        }
        if (handle.includes('s') || handle.includes('n')) {
            const sign = handle.includes('s') ? 1 : -1;
            const startDist = fromCenter ? (b.height * 0.5) : b.height;
            const curDist = (pos.y - (fromCenter ? b.cy : (sign > 0 ? b.top : b.bottom))) * sign;
            scaleY = Math.max(0.05, curDist / Math.max(1, startDist));
        }

        // Corners lock aspect ratio by default; hold Shift for free non-uniform scaling
        if (isCorner && !e.shiftKey) {
            const uniform = Math.max(0.05, (scaleX + scaleY) * 0.5);
            scaleX = uniform;
            scaleY = uniform;
        }

        for (let i = 0; i < stroke.points.length; i++) {
            const orig = dragState.origPoints[i];
            stroke.points[i].x = Number((anchorX + (orig.x - anchorX) * scaleX).toFixed(2));
            stroke.points[i].y = Number((anchorY + (orig.y - anchorY) * scaleY).toFixed(2));
        }

        const pctX = Math.round(scaleX * 100);
        const pctY = Math.round(scaleY * 100);
        dragState.badgeText = (pctX === pctY) ? `${pctX}%` : `${pctX}% × ${pctY}%`;
        // Prevent zero-area drag warning if scale barely changed
        if (Math.abs(scaleX - 1) > 0.002 || Math.abs(scaleY - 1) > 0.002 || baseW < 1 || baseH < 1) {
            dragState.moved = true;
        }
    }

    function applyRotateDrag(stroke, pos, e) {
        const b = dragState.origBounds;
        const curAngle = Math.atan2(pos.y - b.cy, pos.x - b.cx);
        let delta = curAngle - dragState.startAngle;
        if (e.shiftKey) {
            const snap = Math.PI / 12; // 15° increments
            delta = Math.round(delta / snap) * snap;
        }
        dragState.currentAngle = delta;
        if (Math.abs(delta) > 0.003) dragState.moved = true;

        const cos = Math.cos(delta);
        const sin = Math.sin(delta);
        for (let i = 0; i < stroke.points.length; i++) {
            const orig = dragState.origPoints[i];
            const rx = orig.x - b.cx;
            const ry = orig.y - b.cy;
            stroke.points[i].x = Number((b.cx + rx * cos - ry * sin).toFixed(2));
            stroke.points[i].y = Number((b.cy + rx * sin + ry * cos).toFixed(2));
        }

        let deg = Math.round((delta * 180) / Math.PI) % 360;
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        dragState.badgeText = e.shiftKey ? `${deg}° snap` : `${deg}°`;
    }

    function handlePointerMove(e) {
        if (!isActive()) return;
        const pe = getPE();
        const pos = getCanvasPoint(e);
        const inv = 1 / Math.max(0.25, getDisplayScale());
        const hitRadius = 11 * inv;

        if (dragState && e.pointerId === dragState.pointerId) {
            e.preventDefault();
            e.stopPropagation();
            const layer = getActiveLayer();
            const stroke = layer?.layerHistory[dragState.strokeIdx];
            if (!stroke) return;

            if (dragState.type === 'resize') {
                applyResizeDrag(stroke, pos, e);
            } else if (dragState.type === 'rotate') {
                applyRotateDrag(stroke, pos, e);
            } else {
                const dx = pos.x - dragState.startPos.x;
                const dy = pos.y - dragState.startPos.y;
                if (Math.hypot(dx, dy) > 0.5) dragState.moved = true;

                const moveWholeStroke = dragState.type === 'stroke' || e.shiftKey;
                if (!moveWholeStroke) {
                    const origPt = dragState.origPoints[dragState.nodeIdx];
                    const nx = Number((origPt.x + dx).toFixed(2));
                    const ny = Number((origPt.y + dy).toFixed(2));
                    stroke.points[dragState.nodeIdx].x = nx;
                    stroke.points[dragState.nodeIdx].y = ny;
                    // Weld coincident start/end nodes if a legacy closed stroke kept a duplicate tail vertex
                    if (stroke.closed && stroke.points.length >= 3) {
                        const lastIdx = stroke.points.length - 1;
                        const oFirst = dragState.origPoints[0];
                        const oLast = dragState.origPoints[lastIdx];
                        if (Math.hypot(oLast.x - oFirst.x, oLast.y - oFirst.y) < 0.5) {
                            if (dragState.nodeIdx === 0) {
                                stroke.points[lastIdx].x = nx;
                                stroke.points[lastIdx].y = ny;
                            } else if (dragState.nodeIdx === lastIdx) {
                                stroke.points[0].x = nx;
                                stroke.points[0].y = ny;
                            }
                        }
                    }
                } else {
                    for (let i = 0; i < stroke.points.length; i++) {
                        stroke.points[i].x = Number((dragState.origPoints[i].x + dx).toFixed(2));
                        stroke.points[i].y = Number((dragState.origPoints[i].y + dy).toFixed(2));
                    }
                }
            }

            App.renderer.updateCanvasView();
            return;
        }

        // Hover feedback & hoverStrokeIdx tracking
        const prevHoverStroke = pe.hoverStrokeIdx;
        const selBounds = getSelectedBounds(inv);
        const handleHit = (pe.mode === 'move' && selBounds) ? hitTestTransformHandles(pos, selBounds, inv) : null;

        if (handleHit) {
            pe.hoverHandle = handleHit;
            pe.hoverNode = null;
            pe.hoverSegment = null;
            pe.hoverStrokeIdx = pe.selectedStrokeIdx;
        } else {
            const nodeHit = findNearestNode(pos.x, pos.y, hitRadius);
            const segHit = nodeHit ? null : findNearestSegment(pos.x, pos.y, hitRadius * 0.9);
            pe.hoverNode = nodeHit;
            pe.hoverSegment = segHit;
            if (nodeHit) {
                pe.hoverHandle = null;
                pe.hoverStrokeIdx = nodeHit.strokeIdx;
            } else if (segHit) {
                pe.hoverHandle = null;
                pe.hoverStrokeIdx = segHit.strokeIdx;
            } else if (pe.mode === 'move' && selBounds && isPointInBounds(pos, selBounds)) {
                pe.hoverHandle = 'move-box';
                pe.hoverStrokeIdx = pe.selectedStrokeIdx;
            } else {
                pe.hoverHandle = null;
                pe.hoverStrokeIdx = -1;
            }

            if (pe.mode === 'connect' && pe.connectPoints.length > 0) {
                pe.connectCursor = nodeHit ? { x: nodeHit.x, y: nodeHit.y } : pos;
            }
        }

        updateOverlayCursor();
        // If a path is selected and the hovered path changed, refresh canvas dimming so the hovered path lights up!
        if (pe.selectedStrokeIdx >= 0 && prevHoverStroke !== pe.hoverStrokeIdx) {
            App.renderer.updateCanvasView();
        } else {
            renderOverlay();
        }
    }

    function handlePointerUp(e) {
        if (!dragState || (e && e.pointerId !== dragState.pointerId)) return;
        const finished = dragState;
        dragState = null;
        try { App.dom.pathEditorOverlay.releasePointerCapture(finished.pointerId); } catch {}
        if (finished.moved) {
            commitLayerChange(finished.beforeHistory);
        } else {
            syncToolbarUI();
            renderOverlay();
        }
    }

    function handleDoubleClick(e) {
        if (!isActive()) return;
        const pe = getPE();
        if (pe.mode === 'connect') {
            e.preventDefault();
            commitConnectPath();
            return;
        }
        if (pe.mode === 'move') {
            const pos = getCanvasPoint(e);
            const hitRadius = 11 / Math.max(0.25, getDisplayScale());
            if (!findNearestNode(pos.x, pos.y, hitRadius)) {
                const segHit = findNearestSegment(pos.x, pos.y, hitRadius);
                if (segHit) {
                    insertNodeOnSegment(segHit.strokeIdx, segHit.segIdx, segHit.x, segHit.y);
                }
            }
        }
    }

    function handleKeyDown(e) {
        if (!isActive()) return false;
        const pe = getPE();

        if (e.key === 'Escape') {
            e.preventDefault();
            const hadSel = pe.selectedStrokeIdx >= 0;
            if (pe.connectPoints.length > 0) {
                pe.connectPoints = [];
                pe.connectCursor = null;
            } else {
                pe.selectedStrokeIdx = -1;
                pe.selectedNodeIdx = -1;
                pe.hoverHandle = null;
            }
            if (hadSel) {
                App.renderer.updateCanvasView();
            } else {
                syncToolbarUI();
                renderOverlay();
            }
            return true;
        }

        if (e.key === 'Enter' && pe.mode === 'connect' && pe.connectPoints.length >= 1) {
            e.preventDefault();
            commitConnectPath();
            return true;
        }

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && pe.selectedStrokeIdx >= 0) {
            e.preventDefault();
            return duplicateSelectedPath();
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
            if (pe.selectedStrokeIdx >= 0) {
                e.preventDefault();
                deleteSelected();
                return true;
            }
        }

        if (pe.selectedStrokeIdx >= 0) {
            const step = e.shiftKey ? 10 : 1;
            if (e.key === 'ArrowLeft') { e.preventDefault(); return nudgeSelected(-step, 0); }
            if (e.key === 'ArrowRight') { e.preventDefault(); return nudgeSelected(step, 0); }
            if (e.key === 'ArrowUp') { e.preventDefault(); return nudgeSelected(0, -step); }
            if (e.key === 'ArrowDown') { e.preventDefault(); return nudgeSelected(0, step); }
        }
        return false;
    }

    function refresh(resetSel = false) {
        if (resetSel) clearSelection();
        syncToolbarUI();
        renderOverlay();
    }

    function bindEvents() {
        const d = App.dom;
        if (d.toolPathEditorBtn) {
            d.toolPathEditorBtn.addEventListener('click', () => App.drawing.switchTool('pathEditor'));
        }
        if (d.pathModeMoveBtn) d.pathModeMoveBtn.addEventListener('click', () => setSubMode('move'));
        if (d.pathModeAddBtn) d.pathModeAddBtn.addEventListener('click', () => setSubMode('add'));
        if (d.pathModeDeleteBtn) d.pathModeDeleteBtn.addEventListener('click', () => setSubMode('delete'));
        if (d.pathModeConnectBtn) d.pathModeConnectBtn.addEventListener('click', () => setSubMode('connect'));
        if (d.pathFlipHBtn) d.pathFlipHBtn.addEventListener('click', () => flipSelectedPath('h'));
        if (d.pathFlipVBtn) d.pathFlipVBtn.addEventListener('click', () => flipSelectedPath('v'));
        if (d.pathRotateCWBtn) d.pathRotateCWBtn.addEventListener('click', () => rotateSelectedPath(90));
        if (d.pathDuplicateBtn) d.pathDuplicateBtn.addEventListener('click', duplicateSelectedPath);
        if (d.pathDeleteBtn) d.pathDeleteBtn.addEventListener('click', deleteSelected);
        if (d.pathFillBtn) {
            d.pathFillBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFillPopover();
            });
        }
        if (d.pathClosedToggleBtn) {
            d.pathClosedToggleBtn.addEventListener('click', () => {
                updateSelectedPathFill((s) => {
                    s.closed = !s.closed;
                    if (s.closed && s.points.length >= 4) {
                        const f = s.points[0], l = s.points[s.points.length - 1];
                        if (Math.hypot(l.x - f.x, l.y - f.y) < 0.5) s.points.pop();
                    }
                });
            });
        }
        if (d.pathFillModeGroup) {
            d.pathFillModeGroup.querySelectorAll('button[data-fill-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const mode = btn.dataset.fillMode || 'stroke';
                    updateSelectedPathFill((s) => {
                        if (mode === 'stroke') {
                            delete s.filled;
                            delete s.strokeHidden;
                            delete s.fillInverted;
                        } else {
                            s.filled = true;
                            if (!s.fillColor) s.fillColor = normalizeHexColor(s.color);
                            if (typeof s.fillAlpha !== 'number') s.fillAlpha = 1;
                            if (mode === 'fill') s.strokeHidden = true;
                            else delete s.strokeHidden;
                        }
                    });
                });
            });
        }
        if (d.pathFillColorInput) {
            d.pathFillColorInput.addEventListener('change', (e) => {
                const hex = normalizeHexColor(e.target.value);
                updateSelectedPathFill((s) => {
                    s.filled = true;
                    s.fillColor = hex;
                });
            });
        }
        if (d.pathFillAlphaSlider) {
            d.pathFillAlphaSlider.addEventListener('input', () => {
                if (d.pathFillAlphaValue) d.pathFillAlphaValue.textContent = `${d.pathFillAlphaSlider.value}%`;
            });
            d.pathFillAlphaSlider.addEventListener('change', (e) => {
                const pct = Math.max(5, Math.min(100, parseInt(e.target.value, 10) || 100));
                updateSelectedPathFill((s) => {
                    s.filled = true;
                    s.fillAlpha = pct / 100;
                });
            });
        }
        if (d.pathInvertFillBtn) {
            d.pathInvertFillBtn.addEventListener('click', () => {
                updateSelectedPathFill((s) => {
                    if (!s.filled) return;
                    if (s.fillInverted) delete s.fillInverted;
                    else s.fillInverted = true;
                });
            });
        }
        if (d.pathRemoveFillBtn) {
            d.pathRemoveFillBtn.addEventListener('click', () => {
                updateSelectedPathFill((s) => {
                    delete s.filled;
                    delete s.strokeHidden;
                    delete s.fillInverted;
                }, 'Removed path fill');
            });
        }
        document.addEventListener('pointerdown', (e) => {
            if (!fillPopoverOpen) return;
            if (d.pathFillPopover?.contains(e.target) || d.pathFillBtn?.contains(e.target)) return;
            toggleFillPopover(false);
        });

        if (d.pathColorInput) {
            d.pathColorInput.addEventListener('pointerdown', () => {
                if (!colorSession) beginColorSession();
            });
            d.pathColorInput.addEventListener('focus', () => {
                if (!colorSession) beginColorSession();
            });
            d.pathColorInput.addEventListener('input', (e) => {
                previewSelectedPathColor(e.target.value);
            });
            d.pathColorInput.addEventListener('change', (e) => {
                previewSelectedPathColor(e.target.value);
                finishColorSession(true);
            });
            d.pathColorInput.addEventListener('blur', () => {
                finishColorSession(true);
            });
        }

        if (d.pathSizeSlider) {
            d.pathSizeSlider.addEventListener('pointerdown', () => {
                if (!sizeSession) beginSizeSession();
            });
            d.pathSizeSlider.addEventListener('focus', () => {
                if (!sizeSession) beginSizeSession();
            });
            d.pathSizeSlider.addEventListener('input', (e) => {
                previewSelectedPathSize(e.target.value);
            });
            d.pathSizeSlider.addEventListener('change', (e) => {
                previewSelectedPathSize(e.target.value);
                finishSizeSession(true);
            });
            d.pathSizeSlider.addEventListener('pointerup', () => {
                finishSizeSession(true);
            });
            d.pathSizeSlider.addEventListener('blur', () => {
                finishSizeSession(true);
            });
        }

        if (d.pathDensityLessBtn) d.pathDensityLessBtn.addEventListener('click', () => stepDensity(-1));
        if (d.pathDensityMoreBtn) d.pathDensityMoreBtn.addEventListener('click', () => stepDensity(1));
        if (d.pathDensitySlider) {
            d.pathDensitySlider.addEventListener('pointerdown', beginDensitySession);
            d.pathDensitySlider.addEventListener('focus', () => {
                if (!densitySession) beginDensitySession();
            });
            d.pathDensitySlider.addEventListener('input', (e) => {
                applyDensityPercent(parseInt(e.target.value, 10) || 100);
            });
            d.pathDensitySlider.addEventListener('change', finishDensitySession);
            d.pathDensitySlider.addEventListener('pointerup', finishDensitySession);
        }

        if (d.pathEditorOverlay) {
            d.pathEditorOverlay.addEventListener('pointerdown', handlePointerDown);
            d.pathEditorOverlay.addEventListener('pointermove', handlePointerMove);
            d.pathEditorOverlay.addEventListener('pointerup', handlePointerUp);
            d.pathEditorOverlay.addEventListener('pointercancel', handlePointerUp);
            d.pathEditorOverlay.addEventListener('pointerleave', () => {
                const pe = getPE();
                const prevHover = pe.hoverStrokeIdx;
                pe.hoverStrokeIdx = -1;
                pe.hoverHandle = null;
                pe.hoverNode = null;
                pe.hoverSegment = null;
                pe.connectCursor = null;
                updateOverlayCursor();
                if (pe.selectedStrokeIdx >= 0 && prevHover !== -1) {
                    App.renderer.updateCanvasView();
                } else {
                    renderOverlay();
                }
            });
            d.pathEditorOverlay.addEventListener('dblclick', handleDoubleClick);
            d.pathEditorOverlay.addEventListener('contextmenu', (e) => {
                if (getPE().mode === 'connect' && getPE().connectPoints.length > 0) {
                    e.preventDefault();
                    commitConnectPath();
                }
            });
        }
    }

    App.pathEditor = {
        bindEvents,
        isActive,
        setSubMode,
        renderOverlay,
        syncToolbarUI,
        refresh,
        clearSelection,
        getSelectedBounds,
        resamplePolyline,
        stepDensity,
        applyDensityPercent,
        finishDensitySession,
        insertNodeOnSegment,
        deleteNode,
        deleteSelected,
        flipSelectedPath,
        rotateSelectedPath,
        duplicateSelectedPath,
        setSelectedPathColor,
        previewSelectedPathColor,
        finishColorSession,
        setSelectedPathSize,
        toggleFillPopover,
        syncFillPopoverUI,
        updateSelectedPathFill,
        commitConnectPath,
        handleKeyDown
    };
})(window.DrawApp = window.DrawApp || {});
