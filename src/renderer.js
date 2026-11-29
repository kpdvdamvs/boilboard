(function (App) {
    'use strict';

    const FALLBACK_STYLE = {
        name: 'Fallback',
        redraws: 1,
        redrawsRandomSeed: 0,
        offsetMin: 0,
        offsetMax: 1,
        thicknessVarMin: 0,
        thicknessVarMax: 1,
        alpha: 1,
        lineCap: 'round',
        curveAmount: 0,
        curveFrequency: 1,
        curvePhaseRandomness: 0,
        smoothCurve: false,
        lineExtension: 0,
        taper: 0,
        chisel: 0,
        grain: 0,
        breakup: 0,
        splatter: 0,
        glow: 0,
        chromatic: 0,
        chromaticColorA: '#ff2457',
        chromaticColorB: '#00e5ff',
        chromaticPrintMode: false,
        wash: 0,
        stipple: 0,
        fillPattern: 'solid',
        fillOffsetX: 0,
        fillOffsetY: 0,
        patternSpacing: 10,
        patternAngle: 45,
        patternSize: 48,
        patternBaseTint: 0,
        patternShimmer: false,
        cutoutWidth: 0,
        cutoutColor: '#ffffff',
        shadowX: 0,
        shadowY: 0,
        shadowBlur: 0,
        shadowColor: '#000000',
        shadowAlpha: 0.35,
        pixelSize: 1,
        bayerDither: false,
        ditherMono: false,
        ditherThreshold: 128,
        rotationVarMin: 0,
        rotationVarMax: 0,
        rotationPosition: 0,
        rotationPositionRandomSeed: 0,
        rotationRandomSeed: 0
    };

    let layerScratchCanvas = null;
    let layerScratchCtx = null;
    let fxScratchCanvas = null;
    let fxScratchCtx = null;
    let rimScratchCanvas = null;
    let rimScratchCtx = null;
    let retroScratchCanvas = null;
    let retroScratchCtx = null;
    let texScratchCanvas = null;
    let texScratchCtx = null;
    const textureTileCache = new Map();

    function ensureScratchCanvas(existingCanvas, existingCtx, width, height, clear = true) {
        let canvas = existingCanvas;
        let ctx = existingCtx;
        if (!canvas) {
            canvas = document.createElement('canvas');
            ctx = canvas.getContext('2d');
        }
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        } else if (clear) {
            ctx.clearRect(0, 0, width, height);
        }
        return [canvas, ctx];
    }

    function getLayerScratchContext(width, height) {
        [layerScratchCanvas, layerScratchCtx] = ensureScratchCanvas(layerScratchCanvas, layerScratchCtx, width, height, true);
        return layerScratchCtx;
    }

    function hexToRgbTuple(hex) {
        const clean = String(hex || '#000000').trim().replace('#', '');
        const full = clean.length === 3
            ? clean.split('').map((c) => c + c).join('')
            : clean.padEnd(6, '0').slice(0, 6);
        const num = parseInt(full, 16);
        if (isNaN(num)) return [0, 0, 0];
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }

    function getCurrentStyle() {
        const activeLayer = App.layers?.getActiveLayer ? App.layers.getActiveLayer() : null;
        if (activeLayer && activeLayer.style && typeof activeLayer.style === 'object') {
            return activeLayer.style;
        }
        const selectedIndex = parseInt(App.dom.styleSelect.value, 10);
        if (selectedIndex >= 0 && selectedIndex < App.sketchStyles.length) {
            return App.sketchStyles[selectedIndex];
        }
        return App.sketchStyles[0] || FALLBACK_STYLE;
    }

    function getStyleForLayer(layer) {
        if (layer && layer.style && typeof layer.style === 'object') {
            return layer.style;
        }
        if (layer && layer.styleName) {
            const match = App.sketchStyles.find((s) => s.name === layer.styleName);
            if (match) return match;
        }
        return getCurrentStyle();
    }

    // Classic -40deg angled broad chisel/calligraphy nib axis
    const CHISEL_ANGLE_RAD = -40 * (Math.PI / 180);
    const CHISEL_COS = Math.cos(CHISEL_ANGLE_RAD);
    const CHISEL_SIN = Math.sin(CHISEL_ANGLE_RAD);

    function hasMediaFX(style) {
        return style.lineCap === 'point'
            || (style.taper ?? 0) > 0
            || (style.chisel ?? 0) > 0
            || (style.grain ?? 0) > 0
            || (style.breakup ?? 0) > 0
            || (style.splatter ?? 0) > 0
            || (style.glow ?? 0) > 0
            || (style.chromatic ?? 0) > 0
            || (style.wash ?? 0) > 0
            || (style.stipple ?? 0) > 0;
    }

    function isStrokeClosed(stroke) {
        return Boolean(stroke && stroke.closed && Array.isArray(stroke.points) && stroke.points.length >= 3);
    }

    function stripDuplicateClosingPoint(points) {
        if (!Array.isArray(points) || points.length < 3) return points || [];
        const first = points[0];
        const last = points[points.length - 1];
        if (Math.hypot(last.x - first.x, last.y - first.y) < 0.5) {
            return points.slice(0, points.length - 1);
        }
        return points;
    }

    function samplePointsByFidelity(points, fidelityNormalized, pathRandomness, rand, isClosed = false) {
        const srcPts = isClosed ? stripDuplicateClosingPoint(points) : points;
        if (!srcPts || srcPts.length < 2) return srcPts || [];
        const numSegments = isClosed ? srcPts.length : (srcPts.length - 1);
        if (fidelityNormalized >= 0.99 || numSegments <= 0) {
            return srcPts;
        }
        const baseStep = Math.max(1, Math.round(1 + (numSegments - 1) * (1 - fidelityNormalized)));
        const sampled = [srcPts[0]];
        let lastIdx = 0;
        for (let i = 0; i < srcPts.length - 1;) {
            let step = baseStep;
            if (pathRandomness > 0) {
                const deviation = baseStep * (pathRandomness / 100);
                step = Math.max(1, Math.round(baseStep + (rand() * 2 - 1) * deviation));
            }
            const nextIdx = Math.min(srcPts.length - 1, i + step);
            sampled.push(srcPts[nextIdx]);
            lastIdx = nextIdx;
            i = nextIdx;
            if (nextIdx === srcPts.length - 1) break;
        }
        if (lastIdx < srcPts.length - 1) {
            sampled.push(srcPts[srcPts.length - 1]);
        }
        return sampled;
    }

    // Helper: strokes a polyline with optional breakup mask and shift offset
    function strokeBrokenPolyline(targetCtx, pathPts, penDown, ox = 0, oy = 0, isClosed = false) {
        if (!pathPts || pathPts.length < 2) return;
        let inSubpath = false;
        let allDown = true;
        targetCtx.beginPath();
        for (let i = 0; i < pathPts.length; i++) {
            if (penDown[i]) {
                if (!inSubpath) {
                    targetCtx.moveTo(pathPts[i].x + ox, pathPts[i].y + oy);
                    inSubpath = true;
                } else {
                    targetCtx.lineTo(pathPts[i].x + ox, pathPts[i].y + oy);
                }
            } else {
                allDown = false;
                inSubpath = false;
            }
        }
        if (isClosed && allDown) {
            targetCtx.closePath();
        } else if (isClosed && inSubpath && penDown[0]) {
            targetCtx.lineTo(pathPts[0].x + ox, pathPts[0].y + oy);
        }
        targetCtx.stroke();
    }

    // Helper: fills each contiguous pen-down run as one seamless closed ribbon polygon
    // (eliminates semi-transparent joint seams, chisel quad overlaps, and ugly harpoon tips).
    function fillTaperedRibbon(targetCtx, pathPts, penDown, getHalfWidthAt, ox = 0, oy = 0, isClosed = false) {
        const n = pathPts.length;
        if (n < 2) return;

        let allDown = true;
        for (let i = 0; i < n; i++) {
            if (!penDown[i]) { allDown = false; break; }
        }

        // Closed seamless ring: compute wrapped tangents/normals around full loop so index 0/n-1 never show a seam
        if (isClosed && allDown && n >= 3) {
            const leftX = new Float32Array(n);
            const leftY = new Float32Array(n);
            const rightX = new Float32Array(n);
            const rightY = new Float32Array(n);
            let lastTx = 1;
            let lastTy = 0;
            for (let k = 0; k < n; k++) {
                const prev = pathPts[(k - 1 + n) % n];
                const next = pathPts[(k + 1) % n];
                let tx = next.x - prev.x;
                let ty = next.y - prev.y;
                const tLen = Math.hypot(tx, ty);
                if (tLen > 0.0001) {
                    tx /= tLen;
                    ty /= tLen;
                    lastTx = tx;
                    lastTy = ty;
                } else {
                    tx = lastTx;
                    ty = lastTy;
                }
                const nx = -ty;
                const ny = tx;
                const hw = Math.max(0.15, getHalfWidthAt(k, tx, ty));
                const px = pathPts[k].x + ox;
                const py = pathPts[k].y + oy;
                leftX[k] = px + nx * hw;
                leftY[k] = py + ny * hw;
                rightX[k] = px - nx * hw;
                rightY[k] = py - ny * hw;
            }
            targetCtx.beginPath();
            targetCtx.moveTo(leftX[0], leftY[0]);
            for (let k = 1; k < n; k++) targetCtx.lineTo(leftX[k], leftY[k]);
            targetCtx.closePath();
            targetCtx.moveTo(rightX[n - 1], rightY[n - 1]);
            for (let k = n - 2; k >= 0; k--) targetCtx.lineTo(rightX[k], rightY[k]);
            targetCtx.closePath();
            targetCtx.fill('evenodd');
            return;
        }

        let runStart = -1;
        const flushRun = (startIdx, endIdx) => {
            const len = endIdx - startIdx + 1;
            if (len < 2) return;

            const leftX = new Float32Array(len);
            const leftY = new Float32Array(len);
            const rightX = new Float32Array(len);
            const rightY = new Float32Array(len);
            let lastTx = 1;
            let lastTy = 0;

            for (let k = 0; k < len; k++) {
                const idx = startIdx + k;
                const prev = pathPts[Math.max(startIdx, idx - 1)];
                const next = pathPts[Math.min(endIdx, idx + 1)];
                let tx = next.x - prev.x;
                let ty = next.y - prev.y;
                const tLen = Math.hypot(tx, ty);
                if (tLen > 0.0001) {
                    tx /= tLen;
                    ty /= tLen;
                    lastTx = tx;
                    lastTy = ty;
                } else {
                    tx = lastTx;
                    ty = lastTy;
                }
                const nx = -ty;
                const ny = tx;
                const hw = Math.max(0, getHalfWidthAt(idx, tx, ty));
                const px = pathPts[idx].x + ox;
                const py = pathPts[idx].y + oy;
                leftX[k] = px + nx * hw;
                leftY[k] = py + ny * hw;
                rightX[k] = px - nx * hw;
                rightY[k] = py - ny * hw;
            }

            targetCtx.beginPath();
            targetCtx.moveTo(leftX[0], leftY[0]);
            for (let k = 1; k < len; k++) {
                targetCtx.lineTo(leftX[k], leftY[k]);
            }
            for (let k = len - 1; k >= 0; k--) {
                targetCtx.lineTo(rightX[k], rightY[k]);
            }
            targetCtx.closePath();
            targetCtx.fill();
        };

        for (let i = 0; i < n; i++) {
            if (penDown[i]) {
                if (runStart === -1) runStart = i;
            } else if (runStart !== -1) {
                flushRun(runStart, i - 1);
                runStart = -1;
            }
        }
        if (runStart !== -1) {
            flushRun(runStart, n - 1);
        }
    }

    // Renders a dense polyline of points [{x, y}] with procedural media & stylized FX:
    // Pointed Cap, End Taper, Broad Chisel Nib, Paper Grain, Line Breakup, Ink Splatter,
    // Watercolor Wash, Stipple Dots, Chromatic Split, and Neon Glow.
    function renderMediaStrokePath(targetCtx, rawPathPts, baseLineWidth, baseAlpha, strokeColor, style, rand, renderOpts = null) {
        if (!rawPathPts || rawPathPts.length < 2) return;

        const isClosed = Boolean(renderOpts && renderOpts.isClosed);
        const wantsPointCap = !isClosed && style.lineCap === 'point';
        const taperNorm = isClosed ? 0 : Math.min(1, Math.max(0, (style.taper ?? 0) / 100));
        const chiselNorm = Math.min(1, Math.max(0, (style.chisel ?? 0) / 100));
        const grainNorm = Math.min(1, Math.max(0, (style.grain ?? 0) / 100));
        const breakupNorm = Math.min(1, Math.max(0, (style.breakup ?? 0) / 100));
        const splatterNorm = Math.min(1, Math.max(0, (style.splatter ?? 0) / 100));
        const glowNorm = Math.min(1, Math.max(0, (style.glow ?? 0) / 100));
        const chromaticNorm = Math.min(1, Math.max(0, (style.chromatic ?? 0) / 100));
        const washNorm = Math.min(1, Math.max(0, (style.wash ?? 0) / 100));
        const stippleNorm = Math.min(1, Math.max(0, (style.stipple ?? 0) / 100));

        // Ensure short polylines have enough samples for silky-smooth pointed/tapered/pressure tips
        const hasPointPressure = strokeHasPressure(rawPathPts);
        let pathPts = rawPathPts;
        if ((wantsPointCap || taperNorm > 0 || hasPointPressure) && rawPathPts.length < 10) {
            const dense = [rawPathPts[0]];
            for (let i = 1; i < rawPathPts.length; i++) {
                const a = rawPathPts[i - 1];
                const b = rawPathPts[i];
                const pa = typeof a.p === 'number' ? a.p : 1;
                const pb = typeof b.p === 'number' ? b.p : 1;
                const segLen = Math.hypot(b.x - a.x, b.y - a.y);
                const sub = Math.max(4, Math.min(24, Math.ceil(segLen / 3)));
                for (let s = 1; s <= sub; s++) {
                    const t = s / sub;
                    const interpP = pa + (pb - pa) * t;
                    dense.push(
                        hasPointPressure
                            ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: interpP }
                            : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
                    );
                }
            }
            pathPts = dense;
        }
        const count = pathPts.length;
        if (count < 2) return;

        // Compute cumulative arc length
        const cumDist = new Float32Array(count);
        let totalLen = 0;
        for (let i = 1; i < count; i++) {
            totalLen += Math.hypot(pathPts[i].x - pathPts[i - 1].x, pathPts[i].y - pathPts[i - 1].y);
            cumDist[i] = totalLen;
        }
        if (totalLen < 0.01) return;

        // Precompute breakup pen-down mask along arc length (organic runs & lifts)
        const penDown = new Uint8Array(count);
        if (breakupNorm <= 0) {
            penDown.fill(1);
        } else {
            let isDown = rand() > breakupNorm * 0.25;
            let nextToggleDist = isDown
                ? (14 + rand() * 34) * (1.25 - breakupNorm * 0.75)
                : (4 + rand() * 16) * (0.4 + breakupNorm);
            for (let i = 0; i < count; i++) {
                const d = cumDist[i];
                if (d >= nextToggleDist) {
                    isDown = !isDown;
                    nextToggleDist = d + (isDown
                        ? (10 + rand() * 32) * (1.2 - breakupNorm * 0.75)
                        : (3 + rand() * 14) * (0.35 + breakupNorm));
                }
                penDown[i] = isDown ? 1 : 0;
            }
        }

        const taperZone = taperNorm * 0.46;
        // Seamless pointed cap pinches cleanly over the outer ~3.2x stroke width (capped at 32% of length)
        const pointTipDist = wantsPointCap ? Math.min(totalLen * 0.32, Math.max(10, baseLineWidth * 3.2)) : 0;

        const getTaperMult = (t) => {
            let m = 1;
            if (taperNorm > 0) {
                const minFloor = wantsPointCap ? 0.0 : 0.08;
                if (t < taperZone) m = Math.min(m, minFloor + (1 - minFloor) * Math.sin((t / taperZone) * Math.PI * 0.5));
                if (1 - t < taperZone) m = Math.min(m, minFloor + (1 - minFloor) * Math.sin(((1 - t) / taperZone) * Math.PI * 0.5));
            }
            if (wantsPointCap && pointTipDist > 0) {
                const dStart = t * totalLen;
                const dEnd = (1 - t) * totalLen;
                if (dStart < pointTipDist) {
                    const u = Math.max(0, dStart / pointTipDist);
                    m = Math.min(m, Math.pow(u, 0.85));
                }
                if (dEnd < pointTipDist) {
                    const u = Math.max(0, dEnd / pointTipDist);
                    m = Math.min(m, Math.pow(u, 0.85));
                }
            }
            return m;
        };

        const minChiselRatio = 1 - chiselNorm * 0.84;
        const getRibbonHalfWidth = (idx, tx, ty, widthScale = 1.0) => {
            const t = cumDist[idx] / totalLen;
            const taperM = getTaperMult(t);
            const ptP = typeof pathPts[idx]?.p === 'number' ? pathPts[idx].p : 1;
            let hw = baseLineWidth * 0.5 * widthScale * taperM * ptP;
            if (chiselNorm > 0) {
                const cross = Math.abs(tx * CHISEL_SIN - ty * CHISEL_COS);
                hw *= minChiselRatio + (1 - minChiselRatio) * cross;
            }
            return wantsPointCap && (idx === 0 || idx === count - 1) ? 0 : Math.max(0.15, hw);
        };
        const useRibbonPolygon = wantsPointCap || taperNorm > 0 || chiselNorm > 0 || hasPointPressure;

        targetCtx.save();

        // 0A. Watercolor Wash / Translucent Wet-Edge Pigment Pass (drawn underneath)
        if (washNorm > 0) {
            targetCtx.strokeStyle = strokeColor;
            targetCtx.fillStyle = strokeColor;
            targetCtx.lineCap = 'round';
            targetCtx.lineJoin = 'round';

            // 1) Soft translucent wet glaze base (low opacity, mild feather — not an opaque airbrush)
            targetCtx.shadowColor = strokeColor;
            targetCtx.shadowBlur = Math.max(2, baseLineWidth * (0.35 + washNorm * 0.55));
            targetCtx.globalAlpha = Math.min(0.28, baseAlpha * (0.14 + washNorm * 0.22));
            if (useRibbonPolygon) {
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 1.25 + washNorm * 0.85));
            } else {
                targetCtx.lineWidth = baseLineWidth * (1.25 + washNorm * 0.85);
                strokeBrokenPolyline(targetCtx, pathPts, penDown);
            }
            targetCtx.shadowBlur = 0;
            targetCtx.shadowColor = 'transparent';

            // 2) Uneven organic wet-on-wet pigment blooms along the puddle
            const puddleHalfW = baseLineWidth * (0.62 + washNorm * 0.45);
            let nextBloomDist = 4 + rand() * 8;
            for (let i = 0; i < count; i++) {
                if (!penDown[i] || cumDist[i] < nextBloomDist) continue;
                nextBloomDist = cumDist[i] + Math.max(4, baseLineWidth * (0.55 + rand() * 0.75) * (1.25 - washNorm * 0.45));
                const pt = pathPts[i];
                const taperM = getTaperMult(cumDist[i] / totalLen);
                const jitterX = (rand() - 0.5) * puddleHalfW * 0.7;
                const jitterY = (rand() - 0.5) * puddleHalfW * 0.7;
                const rx = Math.max(1.2, puddleHalfW * (0.55 + rand() * 0.65) * taperM);
                const ry = Math.max(1.0, rx * (0.65 + rand() * 0.55));
                const rot = rand() * Math.PI;
                targetCtx.globalAlpha = Math.min(0.24, baseAlpha * (0.08 + rand() * 0.14) * washNorm);
                targetCtx.beginPath();
                targetCtx.ellipse(pt.x + jitterX, pt.y + jitterY, rx, ry, rot, 0, Math.PI * 2);
                targetCtx.fill();
            }

            // 3) Signature Watercolor Wet-Edge / Pigment Backrun Rim (crisp darkened outer border)
            if (washNorm >= 0.3) {
                const rimWidth = Math.max(0.85, Math.min(2.2, baseLineWidth * 0.14));
                targetCtx.lineWidth = rimWidth;
                targetCtx.globalAlpha = Math.min(0.42, baseAlpha * (0.28 + washNorm * 0.32));
                for (const side of [-1, 1]) {
                    let drawingRim = false;
                    targetCtx.beginPath();
                    for (let i = 0; i < count; i++) {
                        if (!penDown[i]) {
                            if (drawingRim) { targetCtx.stroke(); targetCtx.beginPath(); drawingRim = false; }
                            continue;
                        }
                        const pt = pathPts[i];
                        const prev = pathPts[Math.max(0, i - 1)];
                        const next = pathPts[Math.min(count - 1, i + 1)];
                        const tx = next.x - prev.x, ty = next.y - prev.y;
                        const tLen = Math.hypot(tx, ty) || 1;
                        const px = -ty / tLen, py = tx / tLen;
                        const taperM = getTaperMult(cumDist[i] / totalLen);
                        const edgeDist = puddleHalfW * taperM * (0.78 + rand() * 0.34);
                        const ex = pt.x + px * side * edgeDist;
                        const ey = pt.y + py * side * edgeDist;
                        if (!drawingRim) { targetCtx.moveTo(ex, ey); drawingRim = true; }
                        else { targetCtx.lineTo(ex, ey); }
                    }
                    if (drawingRim) targetCtx.stroke();
                }
            }
        }

        // 0B. Chromatic Aberration / Print Misregistration Offset Pass
        if (chromaticNorm > 0) {
            const colorA = style.chromaticColorA || '#ff2457';
            const colorB = style.chromaticColorB || '#00e5ff';
            const isPrintMode = Boolean(style.chromaticPrintMode);
            const shiftMag = isPrintMode
                ? (1.5 + chromaticNorm * 7.5) * (0.85 + rand() * 0.3)
                : (1.8 + chromaticNorm * 9.5) * (0.65 + rand() * 0.7);
            const shiftAngle = isPrintMode ? (0.45 + (rand() - 0.5) * 0.12) : ((rand() - 0.5) * 0.55);
            const sx = Math.cos(shiftAngle) * shiftMag;
            const sy = Math.sin(shiftAngle) * shiftMag;
            targetCtx.globalAlpha = Math.min(0.9, baseAlpha * (0.48 + chromaticNorm * 0.38));

            if (useRibbonPolygon) {
                targetCtx.fillStyle = colorA;
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 0.92), sx, sy, isClosed);
                targetCtx.fillStyle = colorB;
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 0.92), -sx, -sy, isClosed);
            } else {
                targetCtx.lineCap = style.lineCap === 'square' ? 'square' : 'round';
                targetCtx.lineJoin = 'round';
                targetCtx.lineWidth = Math.max(1, baseLineWidth * 0.92);
                targetCtx.strokeStyle = colorA;
                strokeBrokenPolyline(targetCtx, pathPts, penDown, sx, sy, isClosed);
                targetCtx.strokeStyle = colorB;
                strokeBrokenPolyline(targetCtx, pathPts, penDown, -sx, -sy, isClosed);
            }

            // Occasional horizontal scan-tear slice on stronger VHS glitch settings (disabled in Print Mode)
            if (!isPrintMode && chromaticNorm >= 0.45) {
                let nextTearDist = 25 + rand() * 55;
                for (let i = 1; i < count - 1; i++) {
                    if (cumDist[i] < nextTearDist) continue;
                    nextTearDist = cumDist[i] + 35 + rand() * 75;
                    if (rand() > chromaticNorm * 0.55) continue;
                    const pt = pathPts[i];
                    const barW = (8 + rand() * 24) * chromaticNorm;
                    const barH = Math.max(1.2, baseLineWidth * (0.25 + rand() * 0.3));
                    targetCtx.fillStyle = rand() < 0.5 ? colorA : colorB;
                    targetCtx.globalAlpha = Math.min(0.8, baseAlpha * 0.65);
                    targetCtx.fillRect(pt.x - barW * 0.5 + (rand() - 0.5) * shiftMag * 2, pt.y - barH * 0.5, barW, barH);
                }
            }
        }

        // 0C. Neon Glow Outer Halo Pass
        const resolvedLineCap = style.lineCap === 'point' ? 'round' : (style.lineCap || 'round');
        const resolvedLineJoin = resolvedLineCap === 'square' ? 'miter' : 'round';
        if (glowNorm > 0) {
            targetCtx.strokeStyle = strokeColor;
            targetCtx.fillStyle = strokeColor;
            targetCtx.lineCap = resolvedLineCap;
            targetCtx.lineJoin = resolvedLineJoin;
            targetCtx.shadowColor = strokeColor;
            targetCtx.shadowBlur = Math.max(10, baseLineWidth * (2.4 + glowNorm * 3.8));
            targetCtx.globalAlpha = Math.min(1, baseAlpha * (0.6 + glowNorm * 0.4));
            if (useRibbonPolygon) {
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 1.15 + glowNorm * 0.5), 0, 0, isClosed);
                targetCtx.shadowBlur = Math.max(5, baseLineWidth * 1.2);
                targetCtx.globalAlpha = Math.min(1, baseAlpha);
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 1.0), 0, 0, isClosed);
            } else {
                targetCtx.lineWidth = baseLineWidth * (1.15 + glowNorm * 0.5);
                strokeBrokenPolyline(targetCtx, pathPts, penDown, 0, 0, isClosed);
                targetCtx.shadowBlur = Math.max(5, baseLineWidth * 1.2);
                targetCtx.lineWidth = baseLineWidth;
                targetCtx.globalAlpha = Math.min(1, baseAlpha);
                strokeBrokenPolyline(targetCtx, pathPts, penDown, 0, 0, isClosed);
            }

            targetCtx.shadowBlur = 0;
            targetCtx.shadowColor = 'transparent';
        }

        // 1. Core / Chisel Ribbon Pass (fades out for full Stipple and softens for heavy Watercolor wash)
        const washCoreFactor = washNorm > 0.25 ? Math.max(0.18, 1 - washNorm * 0.82) : 1;
        const coreWeightFactor = (stippleNorm >= 0.75 ? 0 : (1 - stippleNorm)) * washCoreFactor;
        const coreAlpha = Math.max(0.03, baseAlpha * (1 - grainNorm * 0.74) * coreWeightFactor);
        targetCtx.strokeStyle = strokeColor;
        targetCtx.fillStyle = strokeColor;

        if (coreWeightFactor > 0.01) {
            if (useRibbonPolygon) {
                targetCtx.globalAlpha = coreAlpha;
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 1.0), 0, 0, isClosed);
            } else {
                // Uniform-width polyline preserves exact lineCap ('square' / 'butt' / 'round') cleanly
                targetCtx.globalAlpha = coreAlpha;
                targetCtx.lineCap = resolvedLineCap;
                targetCtx.lineJoin = resolvedLineJoin;
                targetCtx.lineWidth = Math.max(0.6, baseLineWidth);
                strokeBrokenPolyline(targetCtx, pathPts, penDown, 0, 0, isClosed);
            }
        }

        // 1B. Neon Hot Filament Core Pass (drawn over core stroke)
        if (glowNorm >= 0.25) {
            targetCtx.strokeStyle = '#ffffff';
            targetCtx.fillStyle = '#ffffff';
            targetCtx.globalAlpha = Math.min(0.95, glowNorm * 0.92);
            if (useRibbonPolygon) {
                fillTaperedRibbon(targetCtx, pathPts, penDown, (idx, tx, ty) => getRibbonHalfWidth(idx, tx, ty, 0.24 + glowNorm * 0.22), 0, 0, isClosed);
            } else {
                targetCtx.lineCap = resolvedLineCap;
                targetCtx.lineJoin = resolvedLineJoin;
                targetCtx.lineWidth = Math.max(1, baseLineWidth * (0.24 + glowNorm * 0.22));
                strokeBrokenPolyline(targetCtx, pathPts, penDown, 0, 0, isClosed);
            }
            targetCtx.strokeStyle = strokeColor;
            targetCtx.fillStyle = strokeColor;
        }

        // 1C. Stipple / Pointillism Dotwork Pass
        if (stippleNorm > 0) {
            const dotSpacing = Math.max(2.6, baseLineWidth * (0.95 - stippleNorm * 0.22));
            let nextDotDist = 0;
            const dotsPerStep = Math.max(1, Math.round(1 + stippleNorm * 2.2));
            for (let i = 0; i < count; i++) {
                if (!penDown[i] || cumDist[i] < nextDotDist) continue;
                nextDotDist = cumDist[i] + dotSpacing * (0.65 + rand() * 0.7);
                const pt = pathPts[i];
                const prev = pathPts[Math.max(0, i - 1)];
                const next = pathPts[Math.min(count - 1, i + 1)];
                const tx = next.x - prev.x, ty = next.y - prev.y;
                const tLen = Math.hypot(tx, ty) || 1;
                const px = -ty / tLen, py = tx / tLen;
                const localW = Math.max(1.5, baseLineWidth * getTaperMult(cumDist[i] / totalLen));

                for (let d = 0; d < dotsPerStep; d++) {
                    const spread = (rand() - 0.5) * localW * (0.75 + grainNorm * 0.95);
                    const along = (rand() - 0.5) * dotSpacing * 0.85;
                    const dx = pt.x + px * spread + (tx / tLen) * along;
                    const dy = pt.y + py * spread + (ty / tLen) * along;
                    const r = Math.max(0.75, localW * (0.14 + rand() * 0.24));
                    targetCtx.globalAlpha = Math.min(1, baseAlpha * stippleNorm * (0.55 + rand() * 0.45));
                    targetCtx.beginPath();
                    targetCtx.arc(dx, dy, r, 0, Math.PI * 2);
                    targetCtx.fill();
                }
            }
        }

        // 2. Paper Grain / Dry Charcoal & Graphite Tooth Pass
        if (grainNorm > 0 && stippleNorm < 0.85) {
            const grainSpacing = Math.max(1.5, 4.2 - grainNorm * 2.6);
            let nextGrainDist = 0;
            const dabsPerSample = Math.ceil(1 + grainNorm * 4.5);
            for (let i = 0; i < count; i++) {
                if (!penDown[i] || cumDist[i] < nextGrainDist) continue;
                nextGrainDist = cumDist[i] + grainSpacing;
                const pt = pathPts[i];
                const prev = pathPts[Math.max(0, i - 1)];
                const next = pathPts[Math.min(count - 1, i + 1)];
                const tx = next.x - prev.x, ty = next.y - prev.y;
                const tLen = Math.hypot(tx, ty) || 1;
                const px = -ty / tLen, py = tx / tLen;
                const localW = Math.max(1.4, baseLineWidth * getTaperMult(cumDist[i] / totalLen));

                for (let g = 0; g < dabsPerSample; g++) {
                    // Concentrate denser tooth near core and crumble outward at edges
                    const spread = ((rand() + rand()) - 1) * localW * (0.72 + grainNorm * 0.35);
                    const along = (rand() - 0.5) * grainSpacing * 1.25;
                    const gx = pt.x + px * spread + (tx / tLen) * along;
                    const gy = pt.y + py * spread + (ty / tLen) * along;
                    const dabW = 0.65 + rand() * Math.min(2.4, localW * (0.18 + grainNorm * 0.14));
                    const dabH = 0.5 + rand() * Math.min(1.6, localW * 0.18);
                    targetCtx.globalAlpha = Math.min(1, baseAlpha * (0.32 + rand() * 0.68) * (0.5 + grainNorm * 0.55));
                    targetCtx.fillRect(gx - dabW * 0.5, gy - dabH * 0.5, dabW, dabH);
                }
            }
        }

        // 3. Organic Ink Splatter / Flung Droplets Pass
        if (splatterNorm > 0) {
            let nextSplatDist = 8 + rand() * 20;
            for (let i = 1; i < count - 1; i++) {
                if (cumDist[i] < nextSplatDist) continue;
                nextSplatDist = cumDist[i] + (14 + rand() * 26) * (1.35 - splatterNorm * 0.8);
                if (rand() > splatterNorm * 0.65) continue;

                const pt = pathPts[i];
                const prev = pathPts[i - 1];
                const next = pathPts[i + 1];
                const tx = next.x - prev.x, ty = next.y - prev.y;
                const tLen = Math.hypot(tx, ty) || 1;
                const px = -ty / tLen, py = tx / tLen;
                const dropCount = 1 + Math.floor(rand() * (1 + splatterNorm * 2.5));

                for (let d = 0; d < dropCount; d++) {
                    const side = rand() < 0.5 ? -1 : 1;
                    const distOut = baseLineWidth * (0.7 + rand() * (1.2 + splatterNorm * 2.4));
                    const alongJitter = (rand() - 0.5) * 14;
                    const sx = pt.x + px * side * distOut + (tx / tLen) * alongJitter;
                    const sy = pt.y + py * side * distOut + (ty / tLen) * alongJitter;
                    const r = 0.6 + rand() * Math.min(3.4, baseLineWidth * 0.32 * (0.6 + splatterNorm * 0.6));
                    targetCtx.globalAlpha = Math.min(1, baseAlpha * (0.55 + rand() * 0.45));
                    targetCtx.beginPath();
                    targetCtx.arc(sx, sy, r, 0, Math.PI * 2);
                    targetCtx.fill();
                }
            }
        }

        targetCtx.restore();
    }

    // Draws a single seamless filled tapered needle tip at (tipX, tipY) pointing away from (fromX, fromY).
    function drawPointyCap(targetCtx, tipX, tipY, fromX, fromY, lineWidth) {
        const dx = tipX - fromX;
        const dy = tipY - fromY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.01) return;
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;
        const halfW = lineWidth * 0.5;
        const pointLength = Math.max(3, lineWidth * 2.0);
        const endX = tipX + ux * pointLength;
        const endY = tipY + uy * pointLength;

        targetCtx.save();
        targetCtx.fillStyle = targetCtx.strokeStyle;
        targetCtx.beginPath();
        targetCtx.moveTo(tipX + nx * halfW, tipY + ny * halfW);
        targetCtx.quadraticCurveTo(
            tipX + ux * pointLength * 0.45 + nx * halfW * 0.42,
            tipY + uy * pointLength * 0.45 + ny * halfW * 0.42,
            endX,
            endY
        );
        targetCtx.quadraticCurveTo(
            tipX + ux * pointLength * 0.45 - nx * halfW * 0.42,
            tipY + uy * pointLength * 0.45 - ny * halfW * 0.42,
            tipX - nx * halfW,
            tipY - ny * halfW
        );
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
    }

    function applySketchyLineSegment(targetCtx, startX, startY, endX, endY, baseSize, strokeColor, style, rand = Math.random) {
        if (!targetCtx) return;
        if (!style) style = getCurrentStyle();

        const minVar = style.thicknessVarMin ?? 0;
        const maxVar = style.thicknessVarMax ?? 1;
        const minOffset = style.offsetMin ?? 0;
        const maxOffset = style.offsetMax ?? 1;
        const curveAmount = style.curveAmount ?? 0;
        const curveFrequency = style.curveFrequency ?? 0;
        const curvePhaseRandomness = style.curvePhaseRandomness ?? 0;
        const lineExtension = style.lineExtension ?? 0;
        const rotationMinDeg = style.rotationVarMin ?? 0;
        const rotationMaxDeg = style.rotationVarMax ?? 0;
        const minRotRad = rotationMinDeg * (Math.PI / 180);
        const maxRotRad = rotationMaxDeg * (Math.PI / 180);
        const rotationRangeRad = maxRotRad - minRotRad;
        const rotationPositionPct = style.rotationPosition ?? 0;
        const rotationPositionRandomSeedPct = style.rotationPositionRandomSeed ?? 0;
        const rotationRandomSeedPct = style.rotationRandomSeed ?? 0;
        const redrawsRandomSeedPct = style.redrawsRandomSeed ?? 0;

        targetCtx.globalCompositeOperation = 'source-over';
        targetCtx.strokeStyle = strokeColor;
        const wantsPointCap = style.lineCap === 'point';
        targetCtx.lineCap = wantsPointCap ? 'butt' : (style.lineCap || 'round');

        const baseRedraws = Math.max(1, style.redraws ?? 1);
        let redrawCount = baseRedraws;
        if (redrawsRandomSeedPct > 0) {
            const deviation = baseRedraws * (redrawsRandomSeedPct / 100);
            redrawCount = Math.max(1, Math.round(baseRedraws + (rand() * 2 - 1) * deviation));
        }

        let adjustedStartX = startX;
        let adjustedStartY = startY;
        let adjustedEndX = endX;
        let adjustedEndY = endY;
        const origDX = endX - startX;
        const origDY = endY - startY;
        const origDist = Math.sqrt(origDX * origDX + origDY * origDY);

        if (origDist > 0.01 && lineExtension !== 0) {
            const unitX = origDX / origDist;
            const unitY = origDY / origDist;
            adjustedStartX -= unitX * lineExtension;
            adjustedStartY -= unitY * lineExtension;
            adjustedEndX += unitX * lineExtension;
            adjustedEndY += unitY * lineExtension;
        }

        const basePivotT = Math.min(1, Math.max(0, rotationPositionPct / 100));
        function computePivotRel(t) {
            const px = adjustedStartX + (adjustedEndX - adjustedStartX) * t;
            const py = adjustedStartY + (adjustedEndY - adjustedStartY) * t;
            return {
                pivotX: px, pivotY: py,
                startRelX: adjustedStartX - px, startRelY: adjustedStartY - py,
                endRelX: adjustedEndX - px, endRelY: adjustedEndY - py
            };
        }
        const hasRotation = rotationRangeRad !== 0 || minRotRad !== 0;

        function rotateAroundPivot(angleRad, pivotRel) {
            if (!hasRotation || angleRad === 0) {
                return { sx: adjustedStartX, sy: adjustedStartY, ex: adjustedEndX, ey: adjustedEndY };
            }
            const cosA = Math.cos(angleRad);
            const sinA = Math.sin(angleRad);
            return {
                sx: pivotRel.pivotX + pivotRel.startRelX * cosA - pivotRel.startRelY * sinA,
                sy: pivotRel.pivotY + pivotRel.startRelX * sinA + pivotRel.startRelY * cosA,
                ex: pivotRel.pivotX + pivotRel.endRelX * cosA - pivotRel.endRelY * sinA,
                ey: pivotRel.pivotY + pivotRel.endRelX * sinA + pivotRel.endRelY * cosA
            };
        }

        const baseAngleRad = rand() * rotationRangeRad + minRotRad;
        const basePivotRel = computePivotRel(basePivotT);
        const basePts = rotateAroundPivot(baseAngleRad, basePivotRel);
        const baseDX = basePts.ex - basePts.sx;
        const baseDY = basePts.ey - basePts.sy;
        const baseDist = Math.sqrt(baseDX * baseDX + baseDY * baseDY);

        const drawAsCurve = baseDist >= 1 && curveAmount !== 0 && curveFrequency !== 0;
        const wavelength = curveFrequency > 0 ? (100 / curveFrequency) : Infinity;

        for (let i = 0; i < redrawCount; i++) {
            let angleRad = baseAngleRad;
            if (rotationRandomSeedPct > 0 && rotationRangeRad !== 0) {
                angleRad = baseAngleRad + (rand() * 2 - 1) * rotationRangeRad * (rotationRandomSeedPct / 100);
            }

            let pivotRel = basePivotRel;
            let pivotChanged = false;
            if (rotationPositionRandomSeedPct > 0) {
                let t = basePivotT + (rand() * 2 - 1) * (rotationPositionRandomSeedPct / 100);
                t = Math.min(1, Math.max(0, t));
                pivotRel = computePivotRel(t);
                pivotChanged = true;
            }

            const pts = (angleRad === baseAngleRad && !pivotChanged) ? basePts : rotateAroundPivot(angleRad, pivotRel);
            const lineStartX = pts.sx, lineStartY = pts.sy, lineEndX = pts.ex, lineEndY = pts.ey;
            const lineDX = lineEndX - lineStartX, lineDY = lineEndY - lineStartY;
            const lineDist = Math.sqrt(lineDX * lineDX + lineDY * lineDY);

            const offsetRange = Math.max(0, maxOffset - minOffset);
            const actualOffsetMagnitude = rand() * offsetRange + minOffset;
            const globalOffsetX = (rand() - 0.5) * 2 * actualOffsetMagnitude;
            const globalOffsetY = (rand() - 0.5) * 2 * actualOffsetMagnitude;
            const variationRange = Math.max(0, maxVar - minVar);
            const thicknessVariation = rand() * variationRange + minVar;
            const currentLineWidth = Math.max(1, baseSize + thicknessVariation);
            const alphaVariation = (rand() - 0.5) * 0.2;
            const currentAlpha = Math.max(0.05, Math.min(1.0, (style.alpha ?? 1) + alphaVariation));

            targetCtx.lineWidth = currentLineWidth;
            targetCtx.globalAlpha = currentAlpha;
            targetCtx.beginPath();

            const drawnStartX = lineStartX + globalOffsetX;
            const drawnStartY = lineStartY + globalOffsetY;
            const drawnEndX = lineEndX + globalOffsetX;
            const drawnEndY = lineEndY + globalOffsetY;

            const useMediaFX = hasMediaFX(style);

            if (!drawAsCurve || lineDist < 1) {
                if (useMediaFX && lineDist >= 1) {
                    const steps = Math.max(2, Math.ceil(lineDist / 3));
                    const segPts = [];
                    for (let s = 0; s <= steps; s++) {
                        const t = s / steps;
                        segPts.push({ x: drawnStartX + lineDX * t, y: drawnStartY + lineDY * t });
                    }
                    renderMediaStrokePath(targetCtx, segPts, currentLineWidth, currentAlpha, strokeColor, style, rand);
                } else {
                    targetCtx.moveTo(drawnStartX, drawnStartY);
                    targetCtx.lineTo(drawnEndX, drawnEndY);
                    targetCtx.stroke();
                }
            } else {
                const stepSize = 2;
                const steps = Math.max(1, Math.floor(lineDist / stepSize));
                const perpX = -lineDY / lineDist;
                const perpY = lineDX / lineDist;
                const randomPhaseOffset = (rand() * 2 * Math.PI) * curvePhaseRandomness;

                if (useMediaFX) {
                    const segPts = [{ x: drawnStartX, y: drawnStartY }];
                    for (let s = 1; s <= steps; s++) {
                        const t = s / steps;
                        const currentDistOnLine = t * lineDist;
                        const lineX = lineStartX + lineDX * t;
                        const lineY = lineStartY + lineDY * t;
                        const basePhase = wavelength === Infinity ? 0 : (currentDistOnLine / wavelength) * 2 * Math.PI;
                        const sineOffset = Math.sin(basePhase + randomPhaseOffset) * curveAmount;
                        segPts.push({
                            x: lineX + perpX * sineOffset + globalOffsetX,
                            y: lineY + perpY * sineOffset + globalOffsetY
                        });
                    }
                    if (steps > 0) segPts.push({ x: drawnEndX, y: drawnEndY });
                    renderMediaStrokePath(targetCtx, segPts, currentLineWidth, currentAlpha, strokeColor, style, rand);
                } else {
                    targetCtx.moveTo(drawnStartX, drawnStartY);
                    for (let s = 1; s <= steps; s++) {
                        const t = s / steps;
                        const currentDistOnLine = t * lineDist;
                        const lineX = lineStartX + lineDX * t;
                        const lineY = lineStartY + lineDY * t;
                        const basePhase = wavelength === Infinity ? 0 : (currentDistOnLine / wavelength) * 2 * Math.PI;
                        const sineOffset = Math.sin(basePhase + randomPhaseOffset) * curveAmount;
                        const curveX = lineX + perpX * sineOffset;
                        const curveY = lineY + perpY * sineOffset;
                        targetCtx.lineTo(curveX + globalOffsetX, curveY + globalOffsetY);
                    }
                    if (steps > 0) {
                        targetCtx.lineTo(drawnEndX, drawnEndY);
                    }
                    targetCtx.stroke();
                }
            }

            // Point caps are now seamlessly integrated inside renderMediaStrokePath via fillTaperedRibbon
        }
        targetCtx.globalAlpha = 1.0;
    }

    // Builds a C1-smooth dense spine along a polyline using quadratic midpoint smoothing,
    // returning uniformly spaced samples with cumulative arc lengths and continuous normals.
    function buildSmoothSpine(rawPoints, lineExtension = 0, isClosed = false) {
        if (!rawPoints || rawPoints.length < 2) return null;

        const hasP = strokeHasPressure(rawPoints);
        const ptP = (pt) => (typeof pt?.p === 'number' ? pt.p : 1);
        const pts = [{ x: rawPoints[0].x, y: rawPoints[0].y, p: ptP(rawPoints[0]) }];
        for (let i = 1; i < rawPoints.length; i++) {
            const prev = pts[pts.length - 1];
            const dx = rawPoints[i].x - prev.x;
            const dy = rawPoints[i].y - prev.y;
            if (dx * dx + dy * dy > 0.0001) {
                pts.push({ x: rawPoints[i].x, y: rawPoints[i].y, p: ptP(rawPoints[i]) });
            }
        }
        if (isClosed && pts.length >= 3) {
            const first = pts[0];
            const last = pts[pts.length - 1];
            if (Math.hypot(last.x - first.x, last.y - first.y) < 0.5) {
                pts.pop();
            }
        }
        if (pts.length < 2) return null;

        if (!isClosed && lineExtension !== 0) {
            const sdx = pts[1].x - pts[0].x;
            const sdy = pts[1].y - pts[0].y;
            const sLen = Math.hypot(sdx, sdy);
            if (sLen > 0.01) {
                pts[0] = { x: pts[0].x - (sdx / sLen) * lineExtension, y: pts[0].y - (sdy / sLen) * lineExtension, p: pts[0].p };
            }
            const n = pts.length;
            const edx = pts[n - 1].x - pts[n - 2].x;
            const edy = pts[n - 1].y - pts[n - 2].y;
            const eLen = Math.hypot(edx, edy);
            if (eLen > 0.01) {
                pts[n - 1] = { x: pts[n - 1].x + (edx / eLen) * lineExtension, y: pts[n - 1].y + (edy / eLen) * lineExtension, p: pts[n - 1].p };
            }
        }

        const stepSize = 2;
        const samples = [];
        const pushSample = (x, y, p = 1) => {
            if (samples.length === 0) {
                samples.push(hasP ? { x, y, p, dist: 0 } : { x, y, dist: 0 });
                return;
            }
            const prev = samples[samples.length - 1];
            const segDist = Math.hypot(x - prev.x, y - prev.y);
            if (segDist > 0.001) {
                samples.push(hasP ? { x, y, p, dist: prev.dist + segDist } : { x, y, dist: prev.dist + segDist });
            }
        };

        const sampleLine = (ax, ay, ap, bx, by, bp) => {
            const len = Math.hypot(bx - ax, by - ay);
            const steps = Math.max(1, Math.ceil(len / stepSize));
            for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                pushSample(ax + (bx - ax) * t, ay + (by - ay) * t, ap + (bp - ap) * t);
            }
        };

        const sampleQuad = (ax, ay, ap, cx, cy, cp, bx, by, bp) => {
            const estLen = Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy);
            const steps = Math.max(2, Math.ceil(estLen / stepSize));
            for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const mt = 1 - t;
                const x = mt * mt * ax + 2 * mt * t * cx + t * t * bx;
                const y = mt * mt * ay + 2 * mt * t * cy + t * t * by;
                const p = mt * mt * ap + 2 * mt * t * cp + t * t * bp;
                pushSample(x, y, p);
            }
        };

        if (isClosed && pts.length >= 3) {
            const n = pts.length;
            const last = pts[n - 1];
            let prevMidX = (last.x + pts[0].x) * 0.5;
            let prevMidY = (last.y + pts[0].y) * 0.5;
            let prevMidP = (last.p + pts[0].p) * 0.5;
            pushSample(prevMidX, prevMidY, prevMidP);
            for (let i = 0; i < n; i++) {
                const nxt = pts[(i + 1) % n];
                const nextMidX = (pts[i].x + nxt.x) * 0.5;
                const nextMidY = (pts[i].y + nxt.y) * 0.5;
                const nextMidP = (pts[i].p + nxt.p) * 0.5;
                sampleQuad(prevMidX, prevMidY, prevMidP, pts[i].x, pts[i].y, pts[i].p, nextMidX, nextMidY, nextMidP);
                prevMidX = nextMidX;
                prevMidY = nextMidY;
                prevMidP = nextMidP;
            }
            if (samples.length >= 3) {
                const s0 = samples[0];
                const sLast = samples[samples.length - 1];
                if (Math.hypot(sLast.x - s0.x, sLast.y - s0.y) < 0.8) {
                    samples.pop();
                }
            }
        } else {
            pushSample(pts[0].x, pts[0].y, pts[0].p);
            if (pts.length === 2) {
                sampleLine(pts[0].x, pts[0].y, pts[0].p, pts[1].x, pts[1].y, pts[1].p);
            } else {
                let prevMidX = (pts[0].x + pts[1].x) * 0.5;
                let prevMidY = (pts[0].y + pts[1].y) * 0.5;
                let prevMidP = (pts[0].p + pts[1].p) * 0.5;
                sampleLine(pts[0].x, pts[0].y, pts[0].p, prevMidX, prevMidY, prevMidP);
                for (let i = 1; i < pts.length - 1; i++) {
                    const nextMidX = (pts[i].x + pts[i + 1].x) * 0.5;
                    const nextMidY = (pts[i].y + pts[i + 1].y) * 0.5;
                    const nextMidP = (pts[i].p + pts[i + 1].p) * 0.5;
                    sampleQuad(prevMidX, prevMidY, prevMidP, pts[i].x, pts[i].y, pts[i].p, nextMidX, nextMidY, nextMidP);
                    prevMidX = nextMidX;
                    prevMidY = nextMidY;
                    prevMidP = nextMidP;
                }
                const last = pts[pts.length - 1];
                sampleLine(prevMidX, prevMidY, prevMidP, last.x, last.y, last.p);
            }
        }

        if (samples.length < 2) return null;

        const lenS = samples.length;
        let lastNx = 0;
        let lastNy = 1;
        for (let i = 0; i < lenS; i++) {
            const pPrev = isClosed ? samples[(i - 1 + lenS) % lenS] : samples[Math.max(0, i - 1)];
            const pNext = isClosed ? samples[(i + 1) % lenS] : samples[Math.min(lenS - 1, i + 1)];
            const tx = pNext.x - pPrev.x;
            const ty = pNext.y - pPrev.y;
            const len = Math.hypot(tx, ty);
            if (len > 0.0001) {
                lastNx = -ty / len;
                lastNy = tx / len;
            }
            samples[i].nx = lastNx;
            samples[i].ny = lastNy;
        }
        return samples;
    }

    // Renders a whole stroke with a continuous sine wave that glides seamlessly across
    // segment joins without phase resets, snap-back kinks, or overlapping joint caps.
    function applySketchySmoothCurveStroke(targetCtx, sampledPoints, baseSize, strokeColor, style, rand = Math.random, renderOpts = null) {
        if (!targetCtx || !sampledPoints || sampledPoints.length < 2) return;

        const isClosed = Boolean(renderOpts && renderOpts.isClosed);
        const minVar = style.thicknessVarMin ?? 0;
        const maxVar = style.thicknessVarMax ?? 1;
        const minOffset = style.offsetMin ?? 0;
        const maxOffset = style.offsetMax ?? 1;
        const curveAmount = style.curveAmount ?? 0;
        const curveFrequency = style.curveFrequency ?? 0;
        const curvePhaseRandomness = style.curvePhaseRandomness ?? 0;
        const lineExtension = isClosed ? 0 : (style.lineExtension ?? 0);
        const rotationMinDeg = style.rotationVarMin ?? 0;
        const rotationMaxDeg = style.rotationVarMax ?? 0;
        const minRotRad = rotationMinDeg * (Math.PI / 180);
        const maxRotRad = rotationMaxDeg * (Math.PI / 180);
        const rotationRangeRad = maxRotRad - minRotRad;
        const rotationPositionPct = style.rotationPosition ?? 0;
        const rotationPositionRandomSeedPct = style.rotationPositionRandomSeed ?? 0;
        const rotationRandomSeedPct = style.rotationRandomSeed ?? 0;
        const redrawsRandomSeedPct = style.redrawsRandomSeed ?? 0;

        const spine = buildSmoothSpine(sampledPoints, lineExtension, isClosed);
        if (!spine || spine.length < 2) return;

        const spineClosingDist = isClosed
            ? Math.hypot(spine[0].x - spine[spine.length - 1].x, spine[0].y - spine[spine.length - 1].y)
            : 0;
        const spineLoopLen = spine[spine.length - 1].dist + spineClosingDist;
        const rawWavelength = curveFrequency > 0 ? (100 / curveFrequency) : Infinity;
        let wavelength = rawWavelength;
        if (isClosed && rawWavelength !== Infinity && spineLoopLen > 1) {
            const wholeCycles = Math.max(1, Math.round(spineLoopLen / rawWavelength));
            wavelength = spineLoopLen / wholeCycles;
        }

        targetCtx.globalCompositeOperation = 'source-over';
        targetCtx.strokeStyle = strokeColor;
        const wantsPointCap = !isClosed && style.lineCap === 'point';
        targetCtx.lineCap = isClosed ? 'round' : (wantsPointCap ? 'butt' : (style.lineCap || 'round'));
        targetCtx.lineJoin = 'round';

        const baseRedraws = Math.max(1, style.redraws ?? 1);
        let redrawCount = baseRedraws;
        if (redrawsRandomSeedPct > 0) {
            const deviation = baseRedraws * (redrawsRandomSeedPct / 100);
            redrawCount = Math.max(1, Math.round(baseRedraws + (rand() * 2 - 1) * deviation));
        }

        const hasRotation = rotationRangeRad !== 0 || minRotRad !== 0;
        const baseAngleRad = rand() * rotationRangeRad + minRotRad;
        const basePivotT = Math.min(1, Math.max(0, rotationPositionPct / 100));
        const maxIdx = spine.length - 1;

        for (let r = 0; r < redrawCount; r++) {
            let angleRad = baseAngleRad;
            if (rotationRandomSeedPct > 0 && rotationRangeRad !== 0) {
                angleRad = baseAngleRad + (rand() * 2 - 1) * rotationRangeRad * (rotationRandomSeedPct / 100);
            }
            let pivotT = basePivotT;
            if (rotationPositionRandomSeedPct > 0) {
                pivotT = Math.min(1, Math.max(0, basePivotT + (rand() * 2 - 1) * (rotationPositionRandomSeedPct / 100)));
            }
            const pivotPt = spine[Math.round(pivotT * maxIdx)];
            const doRotate = hasRotation && angleRad !== 0;
            const cosA = doRotate ? Math.cos(angleRad) : 1;
            const sinA = doRotate ? Math.sin(angleRad) : 0;

            const offsetRange = Math.max(0, maxOffset - minOffset);
            const actualOffsetMagnitude = rand() * offsetRange + minOffset;
            const globalOffsetX = (rand() - 0.5) * 2 * actualOffsetMagnitude;
            const globalOffsetY = (rand() - 0.5) * 2 * actualOffsetMagnitude;

            const variationRange = Math.max(0, maxVar - minVar);
            const thicknessVariation = rand() * variationRange + minVar;
            const currentLineWidth = Math.max(1, baseSize + thicknessVariation);

            const alphaVariation = (rand() - 0.5) * 0.2;
            const currentAlpha = Math.max(0.05, Math.min(1.0, (style.alpha ?? 1) + alphaVariation));
            const randomPhaseOffset = (rand() * 2 * Math.PI) * curvePhaseRandomness;

            const hasPointPressure = strokeHasPressure(sampledPoints);
            const useMediaFX = hasMediaFX(style) || hasPointPressure;
            const pathPts = useMediaFX ? new Array(spine.length) : null;
            if (!useMediaFX) {
                targetCtx.lineWidth = currentLineWidth;
                targetCtx.globalAlpha = currentAlpha;
                targetCtx.beginPath();
            }

            let firstX = 0, firstY = 0, secondX = 0, secondY = 0;
            let prevX = 0, prevY = 0, lastX = 0, lastY = 0;

            for (let k = 0; k < spine.length; k++) {
                const pt = spine[k];
                const basePhase = wavelength === Infinity ? 0 : (pt.dist / wavelength) * 2 * Math.PI;
                const sineOffset = Math.sin(basePhase + randomPhaseOffset) * curveAmount;
                let wx = pt.x + pt.nx * sineOffset;
                let wy = pt.y + pt.ny * sineOffset;

                if (doRotate) {
                    const rx = wx - pivotPt.x;
                    const ry = wy - pivotPt.y;
                    wx = pivotPt.x + rx * cosA - ry * sinA;
                    wy = pivotPt.y + rx * sinA + ry * cosA;
                }
                wx += globalOffsetX;
                wy += globalOffsetY;

                if (useMediaFX) {
                    pathPts[k] = hasPointPressure ? { x: wx, y: wy, p: typeof pt.p === 'number' ? pt.p : 1 } : { x: wx, y: wy };
                } else if (k === 0) {
                    targetCtx.moveTo(wx, wy);
                } else {
                    targetCtx.lineTo(wx, wy);
                }

                if (k === 0) {
                    firstX = wx;
                    firstY = wy;
                } else if (k === 1) {
                    secondX = wx;
                    secondY = wy;
                }
                prevX = lastX;
                prevY = lastY;
                lastX = wx;
                lastY = wy;
            }

            if (useMediaFX) {
                renderMediaStrokePath(targetCtx, pathPts, currentLineWidth, currentAlpha, strokeColor, style, rand, { isClosed });
            } else {
                if (isClosed) targetCtx.closePath();
                targetCtx.stroke();
            }
        }
        targetCtx.globalAlpha = 1.0;
    }

    function strokeHasPressure(points) {
        return points.some((pt) => typeof pt.p === 'number' && pt.p < 0.995);
    }

    function getSegmentBaseSize(baseSize, p1, p2) {
        const pr1 = typeof p1?.p === 'number' ? p1.p : 1;
        const pr2 = typeof p2?.p === 'number' ? p2.p : 1;
        return Math.max(1, baseSize * ((pr1 + pr2) * 0.5));
    }

    // Builds a closed polygon ring for fills, boiling organically with the layer's curve/jitter settings.
    function buildBoiledPolygonPath(rawPoints, style, rand, isClosed = true) {
        if (!rawPoints || rawPoints.length < 3) return [];
        const srcPts = stripDuplicateClosingPoint(rawPoints);
        if (srcPts.length < 3) return [];

        const minOffset = style.offsetMin ?? 0;
        const maxOffset = style.offsetMax ?? 1;
        const offsetRange = Math.max(0, maxOffset - minOffset);
        const globalMag = rand() * offsetRange + minOffset;
        const gx = (rand() - 0.5) * 2 * globalMag + (style.fillOffsetX ?? 0);
        const gy = (rand() - 0.5) * 2 * globalMag + (style.fillOffsetY ?? 0);
        const curveAmount = style.curveAmount ?? 0;
        const curveFrequency = style.curveFrequency ?? 0;
        const curvePhaseRandomness = style.curvePhaseRandomness ?? 0;

        if (curveAmount > 0.05 && curveFrequency > 0.05) {
            const spine = buildSmoothSpine(srcPts, 0, true);
            if (spine && spine.length >= 3) {
                const closingDist = Math.hypot(spine[0].x - spine[spine.length - 1].x, spine[0].y - spine[spine.length - 1].y);
                const loopLen = Math.max(1, spine[spine.length - 1].dist + closingDist);
                const rawWavelength = 100 / curveFrequency;
                const wholeCycles = Math.max(1, Math.round(loopLen / rawWavelength));
                const wavelength = loopLen / wholeCycles;
                const phase = (rand() * 2 * Math.PI) * curvePhaseRandomness;
                const step = Math.max(1, Math.floor(spine.length / 180));
                const ring = [];
                for (let k = 0; k < spine.length; k += step) {
                    const pt = spine[k];
                    const sine = Math.sin((pt.dist / wavelength) * 2 * Math.PI + phase) * curveAmount * 0.75;
                    ring.push({ x: pt.x + pt.nx * sine + gx, y: pt.y + pt.ny * sine + gy });
                }
                return ring;
            }
        }

        const n = srcPts.length;
        const ring = new Array(n);
        const localJitter = Math.min(2.5, maxOffset * 0.35);
        for (let i = 0; i < n; i++) {
            const jx = localJitter > 0.05 ? (rand() - 0.5) * localJitter : 0;
            const jy = localJitter > 0.05 ? (rand() - 0.5) * localJitter : 0;
            ring[i] = { x: srcPts[i].x + gx + jx, y: srcPts[i].y + gy + jy };
        }
        return ring;
    }

    function tracePolygonSubpath(ctx, pts) {
        if (!pts || pts.length < 3) return false;
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.closePath();
        return true;
    }

    // Renders clipped Halftone dots or directional Hatch / Cross-Hatch inside a polygon path (supports 'nonzero' & 'evenodd').
    function renderClippedFillPattern(drawCtx, polys, fillRule, fillColor, fillAlpha, style, rand, canvasW, canvasH) {
        const patternType = style.fillPattern || 'solid';
        const baseTint = Math.max(0, Math.min(100, style.patternBaseTint ?? 0));
        const pad = Math.max(canvasW, canvasH, 400);

        const traceCompoundPath = () => {
            drawCtx.beginPath();
            if (fillRule === 'evenodd') {
                drawCtx.rect(-pad, -pad, canvasW + pad * 2, canvasH + pad * 2);
            }
            for (const poly of polys) {
                tracePolygonSubpath(drawCtx, poly);
            }
        };

        if (patternType === 'solid') {
            drawCtx.save();
            drawCtx.globalCompositeOperation = 'source-over';
            drawCtx.fillStyle = fillColor;
            drawCtx.globalAlpha = fillAlpha;
            traceCompoundPath();
            drawCtx.fill(fillRule);
            drawCtx.restore();
            return;
        }

        // Bounding box in canvas coordinates for tiling
        let minX = canvasW, minY = canvasH, maxX = 0, maxY = 0;
        if (fillRule !== 'evenodd') {
            minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
            for (const poly of polys) {
                for (const pt of poly) {
                    if (pt.x < minX) minX = pt.x;
                    if (pt.y < minY) minY = pt.y;
                    if (pt.x > maxX) maxX = pt.x;
                    if (pt.y > maxY) maxY = pt.y;
                }
            }
            minX = Math.max(-20, minX - 4);
            minY = Math.max(-20, minY - 4);
            maxX = Math.min(canvasW + 20, maxX + 4);
            maxY = Math.min(canvasH + 20, maxY + 4);
        } else {
            minX = -12;
            minY = -12;
            maxX = canvasW + 12;
            maxY = canvasH + 12;
        }
        if (!(maxX > minX && maxY > minY)) return;

        drawCtx.save();
        drawCtx.globalCompositeOperation = 'source-over';

        if (baseTint > 0) {
            drawCtx.fillStyle = fillColor;
            drawCtx.globalAlpha = Math.max(0.02, Math.min(1, fillAlpha * (baseTint / 100)));
            traceCompoundPath();
            drawCtx.fill(fillRule);
        }

        traceCompoundPath();
        drawCtx.clip(fillRule);

        const spacing = Math.max(4, Math.min(28, style.patternSpacing ?? 10));
        const sizeNorm = Math.max(0.15, Math.min(0.95, (style.patternSize ?? 48) / 100));
        const angleRad = ((style.patternAngle ?? 45) * Math.PI) / 180;
        const cos = Math.cos(angleRad);
        const sin = Math.sin(angleRad);
        const shimmerX = style.patternShimmer ? (rand() - 0.5) * spacing * 0.45 : 0;
        const shimmerY = style.patternShimmer ? (rand() - 0.5) * spacing * 0.45 : 0;

        const corners = [
            { x: minX, y: minY }, { x: maxX, y: minY },
            { x: maxX, y: maxY }, { x: minX, y: maxY }
        ];
        let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
        for (const c of corners) {
            const u = c.x * cos + c.y * sin - shimmerX;
            const v = -c.x * sin + c.y * cos - shimmerY;
            if (u < uMin) uMin = u;
            if (u > uMax) uMax = u;
            if (v < vMin) vMin = v;
            if (v > vMax) vMax = v;
        }

        drawCtx.globalAlpha = fillAlpha;
        if (patternType === 'halftone') {
            drawCtx.fillStyle = fillColor;
            const dotR = Math.max(0.75, spacing * 0.48 * sizeNorm);
            const uStart = Math.floor(uMin / spacing) * spacing;
            const vStart = Math.floor(vMin / spacing) * spacing;
            drawCtx.beginPath();
            for (let v = vStart; v <= vMax + spacing; v += spacing) {
                const rowShift = ((Math.round(v / spacing) & 1) !== 0) ? spacing * 0.5 : 0;
                for (let u = uStart - spacing; u <= uMax + spacing; u += spacing) {
                    const ux = u + rowShift + shimmerX;
                    const vy = v + shimmerY;
                    const cx = ux * cos - vy * sin;
                    const cy = ux * sin + vy * cos;
                    drawCtx.moveTo(cx + dotR, cy);
                    drawCtx.arc(cx, cy, dotR, 0, Math.PI * 2);
                }
            }
            drawCtx.fill();
        } else {
            // Directional Hatch / Cross-Hatch lines clipped cleanly inside polygon(s)
            drawCtx.strokeStyle = fillColor;
            drawCtx.lineCap = 'round';
            drawCtx.lineWidth = Math.max(0.65, spacing * sizeNorm * 0.38);
            const wobbleAmp = style.patternShimmer ? Math.min(2.2, (style.offsetMax ?? 0) * 0.65 + (style.curveAmount ?? 0) * 0.35) : 0;
            const vStart = Math.floor(vMin / spacing) * spacing;
            const uStart = Math.floor(uMin / spacing) * spacing;

            drawCtx.beginPath();
            for (let v = vStart; v <= vMax + spacing; v += spacing) {
                const vy = v + shimmerY;
                const steps = wobbleAmp > 0.15 ? Math.max(2, Math.ceil((uMax - uMin) / 28)) : 1;
                for (let s = 0; s <= steps; s++) {
                    const u = uMin + ((uMax - uMin) * s) / steps + shimmerX;
                    const wy = vy + (s > 0 && s < steps && wobbleAmp > 0.15 ? (rand() - 0.5) * wobbleAmp : 0);
                    const wx = u * cos - wy * sin;
                    const wyWorld = u * sin + wy * cos;
                    if (s === 0) drawCtx.moveTo(wx, wyWorld);
                    else drawCtx.lineTo(wx, wyWorld);
                }
            }
            if (patternType === 'crosshatch') {
                for (let u = uStart; u <= uMax + spacing; u += spacing) {
                    const ux = u + shimmerX;
                    const steps = wobbleAmp > 0.15 ? Math.max(2, Math.ceil((vMax - vMin) / 28)) : 1;
                    for (let s = 0; s <= steps; s++) {
                        const v = vMin + ((vMax - vMin) * s) / steps + shimmerY;
                        const wu = ux + (s > 0 && s < steps && wobbleAmp > 0.15 ? (rand() - 0.5) * wobbleAmp : 0);
                        const wx = wu * cos - v * sin;
                        const wyWorld = wu * sin + v * cos;
                        if (s === 0) drawCtx.moveTo(wx, wyWorld);
                        else drawCtx.lineTo(wx, wyWorld);
                    }
                }
            }
            drawCtx.stroke();
        }
        drawCtx.restore();
    }

    // Renders fills for a layer, handling solid/halftone/hatch/crosshatch and combined-hole Invert Fills.
    function renderLayerFills(drawCtx, sampledList, style, frameIndex, rand, canvasW, canvasH, strokeAlphas = null) {
        const invertedGroups = new Map();

        for (let i = 0; i < sampledList.length; i++) {
            const item = sampledList[i];
            const stroke = item.stroke;
            if (!stroke.filled || !item.sampledPoints || item.sampledPoints.length < 3) continue;
            const poly = buildBoiledPolygonPath(item.sampledPoints, style, rand, isStrokeClosed(stroke));
            if (poly.length < 3) continue;

            const fillColor = stroke.fillColor || stroke.color || '#000000';
            const fillAlphaBase = (typeof stroke.fillAlpha === 'number' ? stroke.fillAlpha : 1.0) * (style.alpha ?? 1.0);
            const alphaMult = strokeAlphas ? strokeAlphas[i] : 1.0;
            const fillAlpha = Math.max(0.02, Math.min(1, fillAlphaBase * alphaMult));

            if (stroke.fillInverted) {
                const key = `${fillColor.toLowerCase()}|${fillAlpha.toFixed(3)}`;
                if (!invertedGroups.has(key)) {
                    invertedGroups.set(key, { color: fillColor, alpha: fillAlpha, holes: [] });
                }
                invertedGroups.get(key).holes.push(poly);
            } else {
                renderClippedFillPattern(drawCtx, [poly], 'nonzero', fillColor, fillAlpha, style, rand, canvasW, canvasH);
            }
        }

        // Combined-hole Invert Fill groups on this layer
        for (const group of invertedGroups.values()) {
            if (group.holes.length === 0) continue;
            renderClippedFillPattern(drawCtx, group.holes, 'evenodd', group.color, group.alpha, style, rand, canvasW, canvasH);
        }
    }

    const BAYER_4X4 = [
        0, 8, 2, 10,
        12, 4, 14, 6,
        3, 11, 1, 9,
        15, 7, 13, 5
    ];

    function applyRetroDitherPass(scratchCtx, width, height, style) {
        const pSize = Math.max(1, Math.min(12, Math.round(style.pixelSize ?? 1)));
        const useBayer = Boolean(style.bayerDither);
        if (pSize <= 1 && !useBayer) return;

        const gridW = Math.max(1, Math.ceil(width / pSize));
        const gridH = Math.max(1, Math.ceil(height / pSize));
        [retroScratchCanvas, retroScratchCtx] = ensureScratchCanvas(retroScratchCanvas, retroScratchCtx, gridW, gridH, true);
        retroScratchCtx.imageSmoothingEnabled = false;
        retroScratchCtx.drawImage(scratchCtx.canvas, 0, 0, gridW, gridH);

        if (useBayer) {
            const imgData = retroScratchCtx.getImageData(0, 0, gridW, gridH);
            const data = imgData.data;
            const mono = Boolean(style.ditherMono);
            const threshold = Math.max(16, Math.min(240, Number(style.ditherThreshold ?? 128)));
            for (let y = 0; y < gridH; y++) {
                const rowOff = (y & 3) * 4;
                for (let x = 0; x < gridW; x++) {
                    const idx = (y * gridW + x) * 4;
                    const a = data[idx + 3];
                    if (a < 10) {
                        data[idx + 3] = 0;
                        continue;
                    }
                    const bayer = (BAYER_4X4[rowOff + (x & 3)] + 0.5) / 16;
                    if ((a / 255) <= bayer * 0.92) {
                        data[idx + 3] = 0;
                        continue;
                    }
                    data[idx + 3] = 255;
                    if (mono) {
                        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
                        const isLight = lum + (bayer - 0.5) * 168 >= threshold;
                        const val = isLight ? 245 : 18;
                        data[idx] = val;
                        data[idx + 1] = val;
                        data[idx + 2] = isLight ? 250 : 24;
                    } else {
                        for (let c = 0; c < 3; c++) {
                            const lvl = Math.min(3, Math.max(0, Math.round((data[idx + c] / 255) * 3 + (bayer - 0.5))));
                            data[idx + c] = Math.round(lvl * 85);
                        }
                    }
                }
            }
            retroScratchCtx.putImageData(imgData, 0, 0);
        }

        scratchCtx.save();
        scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
        scratchCtx.clearRect(0, 0, width, height);
        scratchCtx.imageSmoothingEnabled = false;
        scratchCtx.drawImage(retroScratchCanvas, 0, 0, width, height);
        scratchCtx.restore();
    }

    function applyLayerCutoutAndShadow(scratchCtx, width, height, style) {
        const rimW = Math.max(0, Math.min(24, Math.round(style.cutoutWidth ?? 0)));
        const sx = Math.round(style.shadowX ?? 0);
        const sy = Math.round(style.shadowY ?? 0);
        const sBlur = Math.max(0, Math.round(style.shadowBlur ?? 0));
        const sAlpha = Math.max(0, Math.min(1, Number(style.shadowAlpha ?? 0.35)));
        const hasShadow = sAlpha > 0.01 && (sBlur > 0 || sx !== 0 || sy !== 0);
        if (rimW <= 0 && !hasShadow) return;

        [fxScratchCanvas, fxScratchCtx] = ensureScratchCanvas(fxScratchCanvas, fxScratchCtx, width, height, true);
        fxScratchCtx.drawImage(scratchCtx.canvas, 0, 0);
        scratchCtx.clearRect(0, 0, width, height);

        if (rimW > 0) {
            [rimScratchCanvas, rimScratchCtx] = ensureScratchCanvas(rimScratchCanvas, rimScratchCtx, width, height, true);
            rimScratchCtx.drawImage(fxScratchCanvas, 0, 0);
            rimScratchCtx.globalCompositeOperation = 'source-in';
            rimScratchCtx.fillStyle = style.cutoutColor || '#ffffff';
            rimScratchCtx.fillRect(0, 0, width, height);
            rimScratchCtx.globalCompositeOperation = 'source-over';
        }

        scratchCtx.save();
        if (hasShadow) {
            const [sr, sg, sb] = hexToRgbTuple(style.shadowColor || '#000000');
            scratchCtx.shadowColor = `rgba(${sr}, ${sg}, ${sb}, ${sAlpha})`;
            scratchCtx.shadowOffsetX = sx;
            scratchCtx.shadowOffsetY = sy;
            scratchCtx.shadowBlur = sBlur;
            if (rimW > 0) {
                scratchCtx.drawImage(rimScratchCanvas, 0, 0);
            } else {
                scratchCtx.drawImage(fxScratchCanvas, 0, 0);
            }
            scratchCtx.shadowBlur = 0;
            scratchCtx.shadowOffsetX = 0;
            scratchCtx.shadowOffsetY = 0;
            scratchCtx.shadowColor = 'transparent';
        }

        if (rimW > 0) {
            const rings = rimW > 8 ? [rimW * 0.5, rimW] : [rimW];
            const steps = 16;
            for (const rad of rings) {
                for (let k = 0; k < steps; k++) {
                    const ang = (k * Math.PI * 2) / steps;
                    scratchCtx.drawImage(rimScratchCanvas, Math.cos(ang) * rad, Math.sin(ang) * rad);
                }
            }
        }
        scratchCtx.drawImage(fxScratchCanvas, 0, 0);
        scratchCtx.restore();
    }

    function getCanvasTextureTile(type) {
        if (!type || type === 'none') return null;
        if (textureTileCache.has(type)) return textureTileCache.get(type);

        const size = 256;
        const tile = document.createElement('canvas');
        tile.width = size;
        tile.height = size;
        const tCtx = tile.getContext('2d');
        const rand = App.utils.createSeededRandom(type.charCodeAt(0) * 977 + 1337);

        if (type === 'washi') {
            tCtx.fillStyle = 'rgba(248, 243, 232, 0.35)';
            tCtx.fillRect(0, 0, size, size);
            for (let i = 0; i < 480; i++) {
                const x = rand() * size;
                const y = rand() * size;
                const len = 8 + rand() * 24;
                const ang = rand() * Math.PI;
                tCtx.strokeStyle = rand() < 0.55 ? 'rgba(90, 72, 52, 0.16)' : 'rgba(255, 252, 244, 0.25)';
                tCtx.lineWidth = 0.5 + rand() * 0.9;
                tCtx.beginPath();
                tCtx.moveTo(x, y);
                tCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
                tCtx.stroke();
            }
        } else if (type === 'watercolor') {
            const img = tCtx.createImageData(size, size);
            const d = img.data;
            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const idx = (y * size + x) * 4;
                    const wave = Math.sin(x * 0.28 + Math.sin(y * 0.19) * 1.4) + Math.cos(y * 0.31);
                    const n = (rand() - 0.5) * 42 + wave * 12;
                    const v = Math.max(175, Math.min(255, Math.round(234 + n)));
                    d[idx] = v;
                    d[idx + 1] = Math.max(170, v - 3);
                    d[idx + 2] = Math.max(165, v - 7);
                    d[idx + 3] = 255;
                }
            }
            tCtx.putImageData(img, 0, 0);
        } else if (type === 'newsprint') {
            tCtx.fillStyle = '#eee6d4';
            tCtx.fillRect(0, 0, size, size);
            for (let y = 2; y < size; y += 6) {
                for (let x = 2; x < size; x += 6) {
                    const r = 0.65 + rand() * 0.65;
                    tCtx.fillStyle = `rgba(42, 36, 30, ${0.12 + rand() * 0.14})`;
                    tCtx.beginPath();
                    tCtx.arc(x + ((y / 6) % 2) * 3, y, r, 0, Math.PI * 2);
                    tCtx.fill();
                }
            }
            for (let i = 0; i < 650; i++) {
                tCtx.fillStyle = 'rgba(55, 48, 38, 0.09)';
                tCtx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
            }
        } else if (type === 'scanlines') {
            for (let y = 0; y < size; y += 4) {
                tCtx.fillStyle = 'rgba(5, 8, 16, 0.42)';
                tCtx.fillRect(0, y, size, 1.8);
                tCtx.fillStyle = 'rgba(200, 235, 255, 0.06)';
                tCtx.fillRect(0, y + 2, size, 1.2);
            }
        }

        textureTileCache.set(type, tile);
        return tile;
    }

    function applyCanvasTextureOverlay(targetCtx, width, height, texCfg, maskToPaintedAlpha = false) {
        if (!texCfg || !texCfg.type || texCfg.type === 'none') return;
        const intensity = Math.max(0, Math.min(100, Number(texCfg.intensity ?? 35)));
        if (intensity <= 0) return;

        const tile = getCanvasTextureTile(texCfg.type);
        if (!tile) return;

        const alpha = (intensity / 100) * (texCfg.type === 'scanlines' ? 0.85 : 0.72);
        const compositeOp = texCfg.type === 'scanlines' ? 'source-over' : 'multiply';

        if (!maskToPaintedAlpha) {
            targetCtx.save();
            const pattern = targetCtx.createPattern(tile, 'repeat');
            if (pattern) {
                targetCtx.globalCompositeOperation = compositeOp;
                targetCtx.globalAlpha = alpha;
                targetCtx.fillStyle = pattern;
                targetCtx.fillRect(0, 0, width, height);
            }
            targetCtx.restore();
            return;
        }

        // Alpha ON mode: preserve transparent margins strictly (corner empty pixels keep alpha === 0)
        [texScratchCanvas, texScratchCtx] = ensureScratchCanvas(texScratchCanvas, texScratchCtx, width, height, true);
        texScratchCtx.drawImage(targetCtx.canvas, 0, 0);
        texScratchCtx.save();
        const pattern = texScratchCtx.createPattern(tile, 'repeat');
        if (pattern) {
            texScratchCtx.globalCompositeOperation = 'source-atop';
            texScratchCtx.globalAlpha = alpha;
            texScratchCtx.fillStyle = pattern;
            texScratchCtx.fillRect(0, 0, width, height);
        }
        texScratchCtx.restore();

        targetCtx.save();
        targetCtx.setTransform(1, 0, 0, 1, 0, 0);
        targetCtx.clearRect(0, 0, width, height);
        targetCtx.drawImage(texScratchCanvas, 0, 0);
        targetCtx.restore();
    }

    function renderSimpleVisibleCanvas() {
        const ctx = App.ctx;
        const { canvas } = App.dom;
        if (!ctx) return;

        ctx.fillStyle = App.state.currentBackgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;

        const peActive = Boolean(App.pathEditor?.isActive());
        const pe = App.state.pathEditor;
        const activeLayerId = App.state.activeLayerId;
        const dimUnselected = peActive && pe && pe.selectedStrokeIdx >= 0;
        const pad = Math.max(canvas.width, canvas.height, 400);

        App.state.layers.forEach((layer) => {
            if (!layer.isVisible || !layer.layerHistory || layer.layerHistory.length === 0) return;
            const isActiveLayer = layer.id === activeLayerId;
            const baseLayerOpacity = typeof layer.opacity === 'number' ? layer.opacity : 1.0;
            const layerOpacity = (dimUnselected && !isActiveLayer) ? (baseLayerOpacity * 0.35) : baseLayerOpacity;
            const blendMode = layer.blendMode || 'source-over';
            const useOffscreen = layerOpacity < 0.99 || blendMode !== 'source-over';
            const drawCtx = useOffscreen ? getLayerScratchContext(canvas.width, canvas.height) : ctx;

            drawCtx.globalCompositeOperation = 'source-over';
            drawCtx.globalAlpha = 1.0;
            drawCtx.lineCap = 'round';
            drawCtx.lineJoin = 'round';

            const computeStrokeAlpha = (sIdx) => {
                if (!(dimUnselected && isActiveLayer)) return 1.0;
                if (sIdx === pe.selectedStrokeIdx) return 1.0;
                if (sIdx === pe.hoverStrokeIdx) return 0.82;
                return 0.3;
            };

            // Pass 1: Fills (normal + combined-hole Invert Fills)
            const invertedGroups = new Map();
            for (let sIdx = 0; sIdx < layer.layerHistory.length; sIdx++) {
                const stroke = layer.layerHistory[sIdx];
                if (!stroke.filled || !stroke.points || stroke.points.length < 3) continue;
                const cleanPts = stripDuplicateClosingPoint(stroke.points);
                if (cleanPts.length < 3) continue;
                const fillColor = stroke.fillColor || stroke.color || '#000000';
                const fillAlpha = Math.max(0.02, Math.min(1, (typeof stroke.fillAlpha === 'number' ? stroke.fillAlpha : 1.0) * computeStrokeAlpha(sIdx)));

                if (stroke.fillInverted) {
                    const key = `${fillColor.toLowerCase()}|${fillAlpha.toFixed(3)}`;
                    if (!invertedGroups.has(key)) {
                        invertedGroups.set(key, { color: fillColor, alpha: fillAlpha, holes: [] });
                    }
                    invertedGroups.get(key).holes.push(cleanPts);
                } else {
                    drawCtx.save();
                    drawCtx.globalAlpha = fillAlpha;
                    drawCtx.fillStyle = fillColor;
                    drawCtx.beginPath();
                    tracePolygonSubpath(drawCtx, cleanPts);
                    drawCtx.fill();
                    drawCtx.restore();
                }
            }
            for (const group of invertedGroups.values()) {
                drawCtx.save();
                drawCtx.globalAlpha = group.alpha;
                drawCtx.fillStyle = group.color;
                drawCtx.beginPath();
                drawCtx.rect(-pad, -pad, canvas.width + pad * 2, canvas.height + pad * 2);
                for (const hole of group.holes) {
                    tracePolygonSubpath(drawCtx, hole);
                }
                drawCtx.fill('evenodd');
                drawCtx.restore();
            }

            // Pass 2: Outlines (skip strokes marked Fill-only)
            for (let sIdx = 0; sIdx < layer.layerHistory.length; sIdx++) {
                const stroke = layer.layerHistory[sIdx];
                if (stroke.points.length < 2) continue;
                if (stroke.filled && stroke.strokeHidden) continue;
                const strokeAlpha = computeStrokeAlpha(sIdx);
                const closed = isStrokeClosed(stroke);
                const pts = closed ? stripDuplicateClosingPoint(stroke.points) : stroke.points;
                if (pts.length < 2) continue;

                drawCtx.globalAlpha = strokeAlpha;
                drawCtx.strokeStyle = stroke.color;
                if (strokeHasPressure(pts)) {
                    const segMax = closed ? pts.length : pts.length - 1;
                    for (let i = 0; i < segMax; i++) {
                        const a = pts[i];
                        const b = pts[(i + 1) % pts.length];
                        drawCtx.lineWidth = getSegmentBaseSize(stroke.size, a, b);
                        drawCtx.beginPath();
                        drawCtx.moveTo(a.x, a.y);
                        drawCtx.lineTo(b.x, b.y);
                        drawCtx.stroke();
                    }
                } else {
                    drawCtx.lineWidth = stroke.size;
                    drawCtx.beginPath();
                    drawCtx.moveTo(pts[0].x, pts[0].y);
                    for (let i = 1; i < pts.length; i++) {
                        drawCtx.lineTo(pts[i].x, pts[i].y);
                    }
                    if (closed) drawCtx.closePath();
                    drawCtx.stroke();
                }
            }
            drawCtx.globalAlpha = 1.0;

            if (useOffscreen) {
                ctx.save();
                ctx.globalCompositeOperation = blendMode;
                ctx.globalAlpha = layerOpacity;
                ctx.drawImage(layerScratchCanvas, 0, 0);
                ctx.restore();
            }
        });
    }

    function renderStyledVisibleCanvas() {
        renderAnimationFrame(App.ctx, Math.max(0, App.state.previewFrameIndex - 1));
    }

    function computeSegmentNormalizedPositions(points) {
        const segCount = points.length - 1;
        if (segCount <= 0) return [];
        const cum = new Float64Array(points.length);
        let total = 0;
        for (let i = 1; i < points.length; i++) {
            total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
            cum[i] = total;
        }
        const mids = new Array(segCount);
        if (total < 0.001) {
            for (let i = 0; i < segCount; i++) mids[i] = (i + 0.5) / segCount;
        } else {
            for (let i = 0; i < segCount; i++) mids[i] = ((cum[i] + cum[i + 1]) * 0.5) / total;
        }
        return mids;
    }

    function resolvePassFxParams(fxCfg, strokeIndex, passIndex) {
        const baseStartPos = (fxCfg.startPos ?? 20) / 100;
        const baseFxLen = Math.max(0.02, Math.min(0.98, (fxCfg.fxLength ?? 65) / 100));
        const baseSpeed = Math.max(0, (fxCfg.speed ?? 100) / 100);
        const randAmt = Math.max(0, Math.min(1, (fxCfg.randomize ?? 0) / 100));
        if (randAmt <= 0) {
            return { startPos: baseStartPos, fxLen: baseFxLen, speed: baseSpeed };
        }
        // Deterministic per-(boilSeed, stroke, redrawPass) roll so Randomize % only varies
        // Start pos %, FX length %, and Speed % coherently for each redraw pass.
        const baseSeed = Math.max(1, App.state.boilSeed || 1);
        const passSeed = (
            Math.imul(baseSeed, 2654435761) ^
            Math.imul(strokeIndex + 1, 2246822519) ^
            Math.imul(passIndex + 1, 3266489917)
        ) >>> 0;
        const passRand = App.utils.createSeededRandom(passSeed);

        const startOffset = (passRand() * 2 - 1) * randAmt * 0.5;
        const startPos = fxCfg.loop
            ? (baseStartPos + startOffset)
            : Math.max(-baseFxLen * 0.5, Math.min(1, baseStartPos + startOffset));
        const fxLen = Math.max(0.05, Math.min(0.98, baseFxLen * (1 + (passRand() * 2 - 1) * randAmt * 0.6)));
        const speed = baseSpeed > 0
            ? Math.max(0.05, baseSpeed * (1 + (passRand() * 2 - 1) * randAmt * 0.6))
            : 0;
        return { startPos, fxLen, speed };
    }

    function evaluateFxRunnerMask(uSeg, rawFrameIndex, strokeIndex, passIndex, fxCfg, loopFrames) {
        const dir = fxCfg.direction || 'start-end';
        const { startPos, fxLen, speed } = resolvePassFxParams(fxCfg, strokeIndex, passIndex);
        const space = Math.max(0, (fxCfg.loopSpace ?? 35) / 100);
        const period = Math.max(0.05, fxLen + space);
        const loopLen = Math.max(1, loopFrames || 4);
        const rawFrame = (typeof rawFrameIndex === 'number' && !isNaN(rawFrameIndex)) ? rawFrameIndex : 0;
        // Wrap by loopLen so live playback, Style Preview, and all loop/multi-second exports stay 100% consistent
        const frame = ((Math.floor(rawFrame) % loopLen) + loopLen) % loopLen;
        const step = speed / loopLen;
        const stagger = (fxCfg.stagger ?? 0) > 0 ? (strokeIndex * ((fxCfg.stagger) / 100) * 0.25) : 0;
        const travel = frame * step + stagger;
        const isLoop = Boolean(fxCfg.loop);

        const mask = new Array(uSeg.length);
        for (let i = 0; i < uSeg.length; i++) {
            const u = uSeg[i];
            let coord = u;
            if (dir === 'end-start') coord = 1 - u;
            else if (dir === 'center-out') coord = Math.abs(u - 0.5) * 2;

            if (dir === 'ping-pong') {
                const span = Math.max(0.05, 1 - fxLen);
                const rawPhase = startPos + travel;
                if (isLoop) {
                    const cycle = Math.max(0.05, 2 * span + space);
                    const m = ((rawPhase % cycle) + cycle) % cycle;
                    if (m > 2 * span) {
                        mask[i] = false;
                    } else {
                        const head = m <= span ? m : (2 * span - m);
                        mask[i] = coord >= head && coord <= (head + fxLen);
                    }
                } else {
                    if (rawPhase < 0 || rawPhase > 2 * span) {
                        mask[i] = false;
                    } else {
                        const head = rawPhase <= span ? rawPhase : (2 * span - rawPhase);
                        mask[i] = coord >= head && coord <= (head + fxLen);
                    }
                }
            } else {
                const headStart = startPos + travel;
                if (isLoop) {
                    const rel = (((coord - headStart) % period) + period) % period;
                    mask[i] = rel < fxLen;
                } else {
                    const rel = coord - headStart;
                    mask[i] = rel >= 0 && rel < fxLen;
                }
            }
        }
        return mask;
    }

    function extractContiguousRuns(points, mask, targetValue) {
        const runs = [];
        let runStart = -1;
        for (let i = 0; i < mask.length; i++) {
            if (mask[i] === targetValue) {
                if (runStart < 0) runStart = i;
            } else if (runStart >= 0) {
                runs.push(points.slice(runStart, i + 1));
                runStart = -1;
            }
        }
        if (runStart >= 0) {
            runs.push(points.slice(runStart, mask.length + 1));
        }
        return runs;
    }

    function drawPlainStrokeRun(drawCtx, runPoints, stroke, alpha) {
        if (!runPoints || runPoints.length < 2 || alpha <= 0) return;
        drawCtx.save();
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.globalAlpha = alpha;
        drawCtx.strokeStyle = stroke.color;
        drawCtx.lineCap = 'round';
        drawCtx.lineJoin = 'round';
        if (strokeHasPressure(runPoints)) {
            for (let i = 0; i < runPoints.length - 1; i++) {
                const a = runPoints[i];
                const b = runPoints[i + 1];
                drawCtx.lineWidth = getSegmentBaseSize(stroke.size, a, b);
                drawCtx.beginPath();
                drawCtx.moveTo(a.x, a.y);
                drawCtx.lineTo(b.x, b.y);
                drawCtx.stroke();
            }
        } else {
            drawCtx.lineWidth = Math.max(1, stroke.size || 4);
            drawCtx.beginPath();
            drawCtx.moveTo(runPoints[0].x, runPoints[0].y);
            for (let i = 1; i < runPoints.length; i++) {
                drawCtx.lineTo(runPoints[i].x, runPoints[i].y);
            }
            drawCtx.stroke();
        }
        drawCtx.restore();
    }

    function renderStrokeWithFxRunner(drawCtx, stroke, sampledPoints, strokeStyle, useSmoothCurve, rawFrameIndex, strokeIndex, loopFrames, rand, fxCfg) {
        if (!fxCfg) return;
        const uSeg = computeSegmentNormalizedPositions(sampledPoints);
        if (uSeg.length === 0) return;

        const offMode = fxCfg.offMode || 'hide';
        const offAlpha = offMode === 'hide' ? 0 : (offMode === 'fade' ? 0.3 : 1.0);
        const randAmt = Math.max(0, fxCfg.randomize ?? 0);

        const baseRedraws = Math.max(1, strokeStyle.redraws ?? 1);
        let redrawCount = baseRedraws;
        if ((strokeStyle.redrawsRandomSeed ?? 0) > 0) {
            const deviation = baseRedraws * (strokeStyle.redrawsRandomSeed / 100);
            redrawCount = Math.max(1, Math.round(baseRedraws + (rand() * 2 - 1) * deviation));
        }

        const renderFxRuns = (runs, styleToUse, isClosedRun = false) => {
            for (const run of runs) {
                if (run.length < 2) continue;
                if (useSmoothCurve) {
                    applySketchySmoothCurveStroke(drawCtx, run, stroke.size, stroke.color, styleToUse, rand, { isClosed: isClosedRun });
                } else {
                    const segStyle = isClosedRun ? { ...styleToUse, lineExtension: 0, lineCap: 'round' } : styleToUse;
                    const segCount = isClosedRun ? run.length : (run.length - 1);
                    for (let i = 0; i < segCount; i++) {
                        const p1 = run[i];
                        const p2 = run[(i + 1) % run.length];
                        const segSize = getSegmentBaseSize(stroke.size, p1, p2);
                        applySketchyLineSegment(drawCtx, p1.x, p1.y, p2.x, p2.y, segSize, stroke.color, segStyle, rand);
                    }
                }
            }
        };

        if (randAmt > 0 && redrawCount > 1) {
            // Evaluate an independent randomized (startPos, fxLength, speed) mask for EVERY redraw pass
            const passMasks = [];
            const anyFxOn = new Array(uSeg.length).fill(false);
            for (let pass = 0; pass < redrawCount; pass++) {
                const m = evaluateFxRunnerMask(uSeg, rawFrameIndex, strokeIndex, pass, fxCfg, loopFrames);
                passMasks.push(m);
                for (let i = 0; i < m.length; i++) {
                    if (m[i]) anyFxOn[i] = true;
                }
            }
            if (offAlpha > 0) {
                const offRuns = extractContiguousRuns(sampledPoints, anyFxOn, false);
                for (const run of offRuns) {
                    drawPlainStrokeRun(drawCtx, run, stroke, offAlpha);
                }
            }
            const passStyle = { ...strokeStyle, redraws: 1, redrawsRandomSeed: 0 };
            for (let pass = 0; pass < redrawCount; pass++) {
                const fxRuns = extractContiguousRuns(sampledPoints, passMasks[pass], true);
                renderFxRuns(fxRuns, passStyle);
            }
        } else {
            const activeMask = evaluateFxRunnerMask(uSeg, rawFrameIndex, strokeIndex, 0, fxCfg, loopFrames);
            if (offAlpha > 0) {
                const offRuns = extractContiguousRuns(sampledPoints, activeMask, false);
                for (const run of offRuns) {
                    drawPlainStrokeRun(drawCtx, run, stroke, offAlpha);
                }
            }
            const fxRuns = extractContiguousRuns(sampledPoints, activeMask, true);
            renderFxRuns(fxRuns, strokeStyle);
        }
    }

    function computeLayerBoundingBox(layer, canvasW, canvasH) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        if (layer && Array.isArray(layer.layerHistory)) {
            for (const stroke of layer.layerHistory) {
                if (!stroke || !Array.isArray(stroke.points)) continue;
                for (const pt of stroke.points) {
                    if (pt.x < minX) minX = pt.x;
                    if (pt.y < minY) minY = pt.y;
                    if (pt.x > maxX) maxX = pt.x;
                    if (pt.y > maxY) maxY = pt.y;
                }
            }
        }
        if (!Number.isFinite(minX)) {
            return { minX: 0, minY: 0, maxX: canvasW, maxY: canvasH, cx: canvasW * 0.5, cy: canvasH * 0.5 };
        }
        return { minX, minY, maxX, maxY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
    }

    function computeLayerMotionTransform(layer, motion, frameIndex, loopLen, canvasW, canvasH) {
        if (!motion || !motion.preset || motion.preset === 'none') return null;
        const safeLoop = Math.max(1, loopLen || 4);
        const rawFrame = (typeof frameIndex === 'number' && Number.isFinite(frameIndex))
            ? frameIndex
            : (App.state.animationFrameCounter || 0);
        const wrappedFrame = ((Math.floor(rawFrame) % safeLoop) + safeLoop) % safeLoop;
        const cycles = Math.max(1, Math.min(4, Math.round(motion.cycles || 1)));
        const phaseDeg = Number.isFinite(motion.phase) ? motion.phase : 0;
        const u = ((wrappedFrame / safeLoop) * cycles + (phaseDeg / 360)) % 1;
        const theta = u * Math.PI * 2;
        const amount = Number.isFinite(motion.amount) ? motion.amount : 14;
        const dir = motion.reverse ? -1 : 1;

        let px = canvasW * 0.5;
        let py = canvasH * 0.5;
        if (motion.pivot !== 'canvas') {
            const bbox = computeLayerBoundingBox(layer, canvasW, canvasH);
            px = bbox.cx;
            py = motion.pivot === 'bottom' ? bbox.maxY : bbox.cy;
        }

        let tx = 0, ty = 0, rot = 0, scale = 1;
        switch (motion.preset) {
            case 'float':
                ty = -Math.sin(theta) * amount;
                break;
            case 'sway':
                rot = Math.sin(theta) * (amount * Math.PI / 180) * dir;
                break;
            case 'pulse':
                scale = Math.max(0.2, 1 + Math.sin(theta) * (amount / 100));
                break;
            case 'spin':
                rot = theta * dir;
                break;
            case 'orbit':
                tx = Math.cos(theta * dir) * amount;
                ty = Math.sin(theta * dir) * amount * 0.65;
                break;
            default:
                return null;
        }

        const fmtN = (n) => Number(n.toFixed(2));
        const deg = (rot * 180) / Math.PI;
        const svgParts = [];
        if (Math.abs(tx) > 0.005 || Math.abs(ty) > 0.005) {
            svgParts.push(`translate(${fmtN(tx)} ${fmtN(ty)})`);
        }
        if (Math.abs(deg) > 0.005) {
            svgParts.push(`rotate(${fmtN(deg)} ${fmtN(px)} ${fmtN(py)})`);
        }
        if (Math.abs(scale - 1) > 0.0005) {
            svgParts.push(`translate(${fmtN(px)} ${fmtN(py)}) scale(${fmtN(scale)}) translate(${fmtN(-px)} ${fmtN(-py)})`);
        }

        return {
            px, py, tx, ty, rot, scale,
            svgTransform: svgParts.join(' ')
        };
    }

    function renderAnimationFrame(targetCtx = App.ctx, frameIndex = null, options = null) {
        if (!targetCtx) return;

        const targetCanvas = targetCtx.canvas;
        const fillBg = options && typeof options.fillBackground === 'boolean'
            ? options.fillBackground
            : (targetCtx === App.ctx);

        if (fillBg) {
            targetCtx.fillStyle = (options && options.backgroundColor) || App.state.currentBackgroundColor;
            targetCtx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
        } else {
            targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        }
        targetCtx.globalCompositeOperation = 'source-over';
        targetCtx.globalAlpha = 1.0;

        let rand = Math.random;
        if (typeof frameIndex === 'number' && !isNaN(frameIndex)) {
            const loopLen = Math.max(1, App.state.loopFrames || 4);
            const wrappedFrame = ((Math.floor(frameIndex) % loopLen) + loopLen) % loopLen;
            const baseSeed = Math.max(1, App.state.boilSeed || 1);
            const frameSeed = (Math.imul(baseSeed, 2654435761) ^ Math.imul(wrappedFrame + 1, 1013904223)) >>> 0;
            rand = App.utils.createSeededRandom(frameSeed);
        }

        const layersToRender = (options && Array.isArray(options.layers)) ? options.layers : App.state.layers;
        const ignoreVisibility = Boolean(options && options.ignoreVisibility);
        const isMainPreview = targetCtx === App.ctx && !options && !App.state.isAnimating;
        const peDimActive = isMainPreview && Boolean(App.pathEditor?.isActive()) && (App.state.pathEditor?.selectedStrokeIdx >= 0);
        const peState = App.state.pathEditor;
        const activeLayerId = App.state.activeLayerId;

        layersToRender.forEach((layer) => {
            if ((!ignoreVisibility && !layer.isVisible) || !layer.layerHistory || layer.layerHistory.length === 0) return;

            const animStyle = getStyleForLayer(layer);
            const fidelityNormalized = (animStyle.fidelity ?? App.state.currentFidelity ?? 100) / 100.0;
            const pathRandomness = animStyle.pathRandomness ?? App.state.currentPathRandomness ?? 0;
            const layerFxRunner = animStyle.fxRunner;
            const useSmoothCurve = Boolean(animStyle.smoothCurve) && (
                ((animStyle.curveAmount ?? 0) !== 0 && (animStyle.curveFrequency ?? 0) !== 0)
                || hasMediaFX(animStyle)
            );
            const loopLen = Math.max(1, App.state.loopFrames || 4);
            const layerMotion = computeLayerMotionTransform(
                layer,
                animStyle.motion,
                frameIndex,
                loopLen,
                targetCanvas.width,
                targetCanvas.height
            );
            const isActiveLayer = layer.id === activeLayerId;
            const baseLayerOpacity = typeof layer.opacity === 'number' ? layer.opacity : 1.0;
            const layerOpacity = (peDimActive && !isActiveLayer) ? (baseLayerOpacity * 0.35) : baseLayerOpacity;
            const blendMode = layer.blendMode || 'source-over';
            const hasCutoutOrShadow = (animStyle.cutoutWidth ?? 0) > 0
                || ((animStyle.shadowAlpha ?? 0.35) > 0.01 && ((animStyle.shadowBlur ?? 0) > 0 || (animStyle.shadowX ?? 0) !== 0 || (animStyle.shadowY ?? 0) !== 0));
            const hasRetroDither = (animStyle.pixelSize ?? 1) > 1 || Boolean(animStyle.bayerDither);
            const skipOffscreen = Boolean(options && options.noOffscreenScratch);
            const useOffscreen = (layerOpacity < 0.99 || blendMode !== 'source-over' || hasCutoutOrShadow || hasRetroDither) && !skipOffscreen;
            const drawCtx = useOffscreen ? getLayerScratchContext(targetCanvas.width, targetCanvas.height) : targetCtx;
            const needsSvgGroup = skipOffscreen
                && typeof targetCtx.beginLayerGroup === 'function'
                && (layerOpacity < 0.99 || blendMode !== 'source-over' || hasCutoutOrShadow || (animStyle.pixelSize ?? 1) > 1 || Boolean(layerMotion && layerMotion.svgTransform));
            if (needsSvgGroup) {
                targetCtx.beginLayerGroup(layerOpacity, layerMotion?.svgTransform || '', blendMode, animStyle);
            }
            const applyCanvasTransform = Boolean(layerMotion) && !skipOffscreen;
            if (applyCanvasTransform) {
                drawCtx.save();
                drawCtx.translate(layerMotion.px + layerMotion.tx, layerMotion.py + layerMotion.ty);
                if (layerMotion.rot) drawCtx.rotate(layerMotion.rot);
                if (layerMotion.scale !== 1) drawCtx.scale(layerMotion.scale, layerMotion.scale);
                drawCtx.translate(-layerMotion.px, -layerMotion.py);
            }

            const sampledList = [];
            const strokeAlphaMults = [];
            for (let sIdx = 0; sIdx < layer.layerHistory.length; sIdx++) {
                const stroke = layer.layerHistory[sIdx];
                const points = stroke.points;
                if (!points || points.length < 2) continue;
                const closed = isStrokeClosed(stroke);
                const sampledPoints = samplePointsByFidelity(points, fidelityNormalized, pathRandomness, rand, closed);
                let alphaMult = 1.0;
                if (peDimActive && isActiveLayer && sIdx !== peState.selectedStrokeIdx) {
                    alphaMult = sIdx === peState.hoverStrokeIdx ? 0.78 : 0.28;
                }
                sampledList.push({ stroke, sampledPoints, closed, sIdx });
                strokeAlphaMults.push(alphaMult);
            }

            // Fill Pass (renders underneath outlines; handles normal + combined-hole Invert Fills)
            renderLayerFills(drawCtx, sampledList, animStyle, frameIndex, rand, targetCanvas.width, targetCanvas.height, strokeAlphaMults);

            for (let itemIdx = 0; itemIdx < sampledList.length; itemIdx++) {
                const { stroke, sampledPoints, closed, sIdx } = sampledList[itemIdx];
                if (stroke.filled && stroke.strokeHidden) continue;
                if (sampledPoints.length < 2) continue;

                const alphaMult = strokeAlphaMults[itemIdx];
                const strokeStyle = alphaMult < 0.999
                    ? { ...animStyle, alpha: Math.max(0.05, (animStyle.alpha ?? 1) * alphaMult) }
                    : animStyle;

                if (layerFxRunner && layerFxRunner.enabled) {
                    renderStrokeWithFxRunner(
                        drawCtx,
                        stroke,
                        sampledPoints,
                        strokeStyle,
                        useSmoothCurve || strokeHasPressure(sampledPoints),
                        frameIndex,
                        sIdx,
                        loopLen,
                        rand,
                        layerFxRunner
                    );
                } else if (useSmoothCurve || strokeHasPressure(sampledPoints)) {
                    applySketchySmoothCurveStroke(drawCtx, sampledPoints, stroke.size, stroke.color, strokeStyle, rand, { isClosed: closed });
                } else {
                    const segStyle = closed ? { ...strokeStyle, lineExtension: 0, lineCap: 'round' } : strokeStyle;
                    const segCount = closed ? sampledPoints.length : (sampledPoints.length - 1);
                    for (let i = 0; i < segCount; i++) {
                        const p1 = sampledPoints[i];
                        const p2 = sampledPoints[(i + 1) % sampledPoints.length];
                        const segSize = getSegmentBaseSize(stroke.size, p1, p2);
                        applySketchyLineSegment(drawCtx, p1.x, p1.y, p2.x, p2.y, segSize, stroke.color, segStyle, rand);
                    }
                }
            }

            if (applyCanvasTransform) {
                drawCtx.restore();
            }
            if (useOffscreen) {
                if (hasRetroDither) {
                    applyRetroDitherPass(drawCtx, targetCanvas.width, targetCanvas.height, animStyle);
                }
                if (hasCutoutOrShadow) {
                    applyLayerCutoutAndShadow(drawCtx, targetCanvas.width, targetCanvas.height, animStyle);
                }
                targetCtx.save();
                targetCtx.globalCompositeOperation = blendMode;
                targetCtx.globalAlpha = layerOpacity;
                targetCtx.drawImage(layerScratchCanvas, 0, 0);
                targetCtx.restore();
            } else if (needsSvgGroup && typeof targetCtx.endLayerGroup === 'function') {
                targetCtx.endLayerGroup();
            }
        });
        if (!options?.noOffscreenScratch && App.state.canvasTexture && App.state.canvasTexture.type !== 'none') {
            applyCanvasTextureOverlay(targetCtx, targetCanvas.width, targetCanvas.height, App.state.canvasTexture, !fillBg);
        }
        targetCtx.globalAlpha = 1.0;
    }

    function updateCanvasView() {
        if (App.state.isStylePreviewMode) {
            renderAnimationFrame(App.ctx, Math.max(0, App.state.previewFrameIndex - 1));
        } else {
            renderSimpleVisibleCanvas();
        }
        if (App.pathEditor?.isActive()) {
            App.pathEditor.renderOverlay();
            App.pathEditor.syncToolbarUI();
        }
    }

    App.renderer = {
        FALLBACK_STYLE,
        getCurrentStyle,
        getStyleForLayer,
        drawPointyCap,
        applySketchyLineSegment,
        buildSmoothSpine,
        applySketchySmoothCurveStroke,
        renderSimpleVisibleCanvas,
        renderStyledVisibleCanvas,
        renderAnimationFrame,
        resolvePassFxParams,
        evaluateFxRunnerMask,
        computeLayerMotionTransform,
        updateCanvasView
    };
})(window.DrawApp = window.DrawApp || {});
