(function (App) {
    'use strict';

    const DEFAULT_OPTS = {
        mode: 'contours-filled', // 'contours' | 'contours-filled' | 'silhouette' | 'dither-hatch'
        paletteCount: 5,         // 2..12
        edgeSensitivity: 48,     // 10..95
        simplify: 2.0,           // 0.5..6.0 px in canvas coords
        minLength: 16,           // 4..80 px in canvas coords
        borderPct: 4,            // 0..15 %
        styleName: 'Ink Pen'
    };

    let previewTimerId = null;
    let cachedWork = null;

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('');
    }

    function colorDistSq(r1, g1, b1, r2, g2, b2) {
        const dr = r1 - r2;
        const dg = g1 - g2;
        const db = b1 - b2;
        return dr * dr + dg * dg + db * db;
    }

    function douglasPeucker(pts, epsilon, isClosed = false) {
        if (!pts || pts.length <= (isClosed ? 4 : 2) || epsilon <= 0.05) return pts ? pts.slice() : [];
        const epsSq = epsilon * epsilon;

        const simplifyOpen = (arr) => {
            if (arr.length <= 2) return arr;
            let maxD = 0;
            let maxIdx = 0;
            const a = arr[0];
            const b = arr[arr.length - 1];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const lenSq = dx * dx + dy * dy;

            for (let i = 1; i < arr.length - 1; i++) {
                let dSq;
                if (lenSq < 0.0001) {
                    dSq = (arr[i].x - a.x) ** 2 + (arr[i].y - a.y) ** 2;
                } else {
                    const t = ((arr[i].x - a.x) * dx + (arr[i].y - a.y) * dy) / lenSq;
                    const px = a.x + t * dx;
                    const py = a.y + t * dy;
                    dSq = (arr[i].x - px) ** 2 + (arr[i].y - py) ** 2;
                }
                if (dSq > maxD) {
                    maxD = dSq;
                    maxIdx = i;
                }
            }
            if (maxD > epsSq) {
                const left = simplifyOpen(arr.slice(0, maxIdx + 1));
                const right = simplifyOpen(arr.slice(maxIdx));
                return left.slice(0, left.length - 1).concat(right);
            }
            return [a, b];
        };

        if (!isClosed) return simplifyOpen(pts);
        const splitIdx = Math.floor(pts.length / 2);
        const h1 = simplifyOpen(pts.slice(0, splitIdx + 1));
        const h2 = simplifyOpen(pts.slice(splitIdx).concat([pts[0]]));
        const merged = h1.slice(0, h1.length - 1).concat(h2.slice(0, h2.length - 1));
        return merged.length >= 3 ? merged : pts.slice(0, 3);
    }

    function smoothClosedRing(pts, passes = 1) {
        let cur = pts;
        for (let p = 0; p < passes; p++) {
            const n = cur.length;
            if (n < 4) break;
            const next = new Array(n);
            for (let i = 0; i < n; i++) {
                const prevPt = cur[(i - 1 + n) % n];
                const curPt = cur[i];
                const nextPt = cur[(i + 1) % n];
                next[i] = {
                    x: prevPt.x * 0.25 + curPt.x * 0.5 + nextPt.x * 0.25,
                    y: prevPt.y * 0.25 + curPt.y * 0.5 + nextPt.y * 0.25
                };
            }
            cur = next;
        }
        return cur;
    }

    function polylineLength(pts, isClosed = false) {
        let total = 0;
        for (let i = 1; i < pts.length; i++) {
            total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        }
        if (isClosed && pts.length >= 3) {
            total += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
        }
        return total;
    }

    function polygonAbsArea(pts) {
        let area = 0;
        const n = pts.length;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
        }
        return Math.abs(area) * 0.5;
    }

    // Standard Marching-Squares contour extractor on binary mask[y * w + x] === targetVal.
    // Produces clean watertight clockwise/CCW closed rings in work pixel coordinates.
    function extractMaskPolygons(mask, w, h, targetVal, minAreaPx) {
        const edgeMap = new Map();
        const pushEdge = (ax, ay, bx, by) => {
            const k1 = `${ax},${ay}`;
            const k2 = `${bx},${by}`;
            if (!edgeMap.has(k1)) edgeMap.set(k1, []);
            edgeMap.get(k1).push(k2);
        };

        const inside = (x, y) => (x >= 0 && x < w && y >= 0 && y < h && mask[y * w + x] === targetVal) ? 1 : 0;

        for (let y = -1; y < h; y++) {
            for (let x = -1; x < w; x++) {
                const tl = inside(x, y);
                const tr = inside(x + 1, y);
                const br = inside(x + 1, y + 1);
                const bl = inside(x, y + 1);
                const code = (tl << 3) | (tr << 2) | (br << 1) | bl;
                if (code === 0 || code === 15) continue;

                // Edge midpoints doubled to integer lattice (x*2+1) for exact key equality without float rounding bugs
                const topX = x * 2 + 2, topY = y * 2 + 1;
                const rightX = x * 2 + 3, rightY = y * 2 + 2;
                const botX = x * 2 + 2, botY = y * 2 + 3;
                const leftX = x * 2 + 1, leftY = y * 2 + 2;

                switch (code) {
                    case 1: pushEdge(leftX, leftY, botX, botY); break;
                    case 2: pushEdge(botX, botY, rightX, rightY); break;
                    case 3: pushEdge(leftX, leftY, rightX, rightY); break;
                    case 4: pushEdge(rightX, rightY, topX, topY); break;
                    case 5:
                        pushEdge(leftX, leftY, topX, topY);
                        pushEdge(rightX, rightY, botX, botY);
                        break;
                    case 6: pushEdge(botX, botY, topX, topY); break;
                    case 7: pushEdge(leftX, leftY, topX, topY); break;
                    case 8: pushEdge(topX, topY, leftX, leftY); break;
                    case 9: pushEdge(topX, topY, botX, botY); break;
                    case 10:
                        pushEdge(topX, topY, rightX, rightY);
                        pushEdge(botX, botY, leftX, leftY);
                        break;
                    case 11: pushEdge(topX, topY, rightX, rightY); break;
                    case 12: pushEdge(rightX, rightY, leftX, leftY); break;
                    case 13: pushEdge(rightX, rightY, botX, botY); break;
                    case 14: pushEdge(botX, botY, leftX, leftY); break;
                    default: break;
                }
            }
        }

        const rings = [];
        for (const [startKey, list] of edgeMap.entries()) {
            while (list.length > 0) {
                const firstNext = list.pop();
                const ringKeys = [startKey, firstNext];
                let cur = firstNext;
                let guard = 0;
                const maxSteps = w * h * 2;
                while (cur !== startKey && guard < maxSteps) {
                    guard++;
                    const nextList = edgeMap.get(cur);
                    if (!nextList || nextList.length === 0) break;
                    cur = nextList.pop();
                    ringKeys.push(cur);
                }
                if (ringKeys.length >= 5 && cur === startKey) {
                    ringKeys.pop(); // remove duplicate closing key
                    const ring = ringKeys.map((k) => {
                        const comma = k.indexOf(',');
                        return {
                            x: Number(k.slice(0, comma)) * 0.5,
                            y: Number(k.slice(comma + 1)) * 0.5
                        };
                    });
                    if (polygonAbsArea(ring) >= minAreaPx) {
                        rings.push(ring);
                    }
                }
            }
        }
        return rings;
    }

    // Detects dominant neutral/edge background color to avoid tracing solid page margins as filled blobs
    function estimateBackgroundColor(data, w, h, borderPx) {
        const samples = [];
        const step = Math.max(1, Math.floor(Math.min(w, h) / 24));
        const b = Math.min(borderPx + 2, Math.floor(Math.min(w, h) * 0.25));
        for (let y = b; y < h - b; y += step) {
            for (const x of [b, w - 1 - b]) {
                const i = (y * w + x) * 4;
                if (data[i + 3] > 200) samples.push([data[i], data[i + 1], data[i + 2]]);
            }
        }
        for (let x = b; x < w - b; x += step) {
            for (const y of [b, h - 1 - b]) {
                const i = (y * w + x) * 4;
                if (data[i + 3] > 200) samples.push([data[i], data[i + 1], data[i + 2]]);
            }
        }
        if (samples.length < 4) return null;
        let sr = 0, sg = 0, sb = 0;
        for (const s of samples) { sr += s[0]; sg += s[1]; sb += s[2]; }
        const mr = sr / samples.length;
        const mg = sg / samples.length;
        const mb = sb / samples.length;
        // Require majority of border ring samples to agree on background color
        let agree = 0;
        for (const s of samples) {
            if (colorDistSq(s[0], s[1], s[2], mr, mg, mb) < 1600) agree++;
        }
        if (agree / samples.length >= 0.55) {
            return [Math.round(mr), Math.round(mg), Math.round(mb)];
        }
        return null;
    }

    function quantizePalette(data, interiorMask, w, h, kCount, bgRgb) {
        const k = Math.max(2, Math.min(12, Math.round(kCount)));
        const sampleStride = Math.max(1, Math.floor((w * h) / 4500));
        const samples = [];
        for (let i = 0; i < w * h; i += sampleStride) {
            if (!interiorMask[i]) continue;
            const p = i * 4;
            if (data[p + 3] < 64) continue;
            const r = data[p], g = data[p + 1], b = data[p + 2];
            if (bgRgb && colorDistSq(r, g, b, bgRgb[0], bgRgb[1], bgRgb[2]) < 780) continue;
            samples.push([r, g, b]);
        }
        if (samples.length < k) {
            for (let i = 0; i < w * h; i += sampleStride) {
                if (!interiorMask[i]) continue;
                const p = i * 4;
                if (data[p + 3] < 64) continue;
                samples.push([data[p], data[p + 1], data[p + 2]]);
            }
        }
        if (samples.length === 0) return { centers: [[30, 34, 42]], labelMap: new Int16Array(w * h).fill(-1) };

        // Deterministic farthest-point k-means++ seeding
        const centers = [samples[0].slice()];
        const rand = App.utils.createSeededRandom(424242);
        while (centers.length < k) {
            let bestDist = -1;
            let bestPt = samples[Math.floor(rand() * samples.length)];
            for (let s = 0; s < samples.length; s++) {
                const pt = samples[s];
                let minD = Infinity;
                for (let c = 0; c < centers.length; c++) {
                    const d = colorDistSq(pt[0], pt[1], pt[2], centers[c][0], centers[c][1], centers[c][2]);
                    if (d < minD) minD = d;
                }
                if (minD > bestDist) {
                    bestDist = minD;
                    bestPt = pt;
                }
            }
            if (bestDist <= 10) break;
            centers.push(bestPt.slice());
        }

        // 5 Lloyd refinement steps
        const cCount = centers.length;
        const sums = Array.from({ length: cCount }, () => [0, 0, 0, 0]);
        for (let iter = 0; iter < 5; iter++) {
            for (let c = 0; c < cCount; c++) sums[c].fill(0);
            for (let s = 0; s < samples.length; s++) {
                const pt = samples[s];
                let bestC = 0, bestD = Infinity;
                for (let c = 0; c < cCount; c++) {
                    const d = colorDistSq(pt[0], pt[1], pt[2], centers[c][0], centers[c][1], centers[c][2]);
                    if (d < bestD) { bestD = d; bestC = c; }
                }
                sums[bestC][0] += pt[0];
                sums[bestC][1] += pt[1];
                sums[bestC][2] += pt[2];
                sums[bestC][3]++;
            }
            for (let c = 0; c < cCount; c++) {
                if (sums[c][3] > 0) {
                    centers[c][0] = Math.round(sums[c][0] / sums[c][3]);
                    centers[c][1] = Math.round(sums[c][1] / sums[c][3]);
                    centers[c][2] = Math.round(sums[c][2] / sums[c][3]);
                }
            }
        }

        // Assign every interior opaque pixel to nearest center (or -1 if matches dominant background)
        const labelMap = new Int16Array(w * h).fill(-1);
        for (let i = 0; i < w * h; i++) {
            if (!interiorMask[i]) continue;
            const p = i * 4;
            if (data[p + 3] < 64) continue;
            const r = data[p], g = data[p + 1], b = data[p + 2];
            let bestC = 0, bestD = Infinity;
            for (let c = 0; c < cCount; c++) {
                const d = colorDistSq(r, g, b, centers[c][0], centers[c][1], centers[c][2]);
                if (d < bestD) { bestD = d; bestC = c; }
            }
            if (bgRgb) {
                const bgD = colorDistSq(r, g, b, bgRgb[0], bgRgb[1], bgRgb[2]);
                if (bgD < 720 && bgD <= bestD) continue;
            }
            labelMap[i] = bestC;
        }
        return { centers, labelMap };
    }

    function extractContours(data, interiorMask, w, h, scaleX, scaleY, opts) {
        const lum = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
            const p = i * 4;
            const a = data[p + 3] / 255;
            lum[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) * a + 255 * (1 - a);
        }

        const mag = new Float32Array(w * h);
        const dir = new Uint8Array(w * h); // 0=horiz,1=diag1,2=vert,3=diag2
        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const idx = y * w + x;
                if (!interiorMask[idx]) continue;
                // Also zero gradient right along interior mask edges so ignored borders never create artificial frame seams
                if (!interiorMask[idx - 1] || !interiorMask[idx + 1] || !interiorMask[idx - w] || !interiorMask[idx + w]) {
                    continue;
                }
                const gx = -lum[(y - 1) * w + (x - 1)] + lum[(y - 1) * w + (x + 1)]
                    - 2 * lum[y * w + (x - 1)] + 2 * lum[y * w + (x + 1)]
                    - lum[(y + 1) * w + (x - 1)] + lum[(y + 1) * w + (x + 1)];
                const gy = -lum[(y - 1) * w + (x - 1)] - 2 * lum[(y - 1) * w + x] - lum[(y - 1) * w + (x + 1)]
                    + lum[(y + 1) * w + (x - 1)] + 2 * lum[(y + 1) * w + x] + lum[(y + 1) * w + (x + 1)];
                const g = Math.hypot(gx, gy);
                mag[idx] = g;
                const angle = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
                if (angle < 22.5 || angle >= 157.5) dir[idx] = 0;
                else if (angle < 67.5) dir[idx] = 1;
                else if (angle < 112.5) dir[idx] = 2;
                else dir[idx] = 3;
            }
        }

        // Non-maximum suppression -> crisp 1px edge binary bitmap
        const sens = Math.max(10, Math.min(95, Number(opts.edgeSensitivity ?? DEFAULT_OPTS.edgeSensitivity)));
        const highThresh = 22 + (100 - sens) * 2.1;
        const lowThresh = highThresh * 0.48;
        const nms = new Uint8Array(w * h);
        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const idx = y * w + x;
                const m = mag[idx];
                if (m < lowThresh) continue;
                let n1 = 0, n2 = 0;
                if (dir[idx] === 0) { n1 = mag[idx - 1]; n2 = mag[idx + 1]; }
                else if (dir[idx] === 2) { n1 = mag[idx - w]; n2 = mag[idx + w]; }
                else if (dir[idx] === 1) { n1 = mag[idx - w + 1]; n2 = mag[idx + w - 1]; }
                else { n1 = mag[idx - w - 1]; n2 = mag[idx + w + 1]; }
                if (m >= n1 && m >= n2) {
                    nms[idx] = m >= highThresh ? 2 : 1;
                }
            }
        }

        // Hysteresis connection from strong (2) edges to adjacent weak (1) edges
        const visited = new Uint8Array(w * h);
        const stack = [];
        for (let i = 0; i < w * h; i++) {
            if (nms[i] === 2) {
                visited[i] = 1;
                stack.push(i);
            }
        }
        const nOffsets = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
        while (stack.length > 0) {
            const cur = stack.pop();
            for (let k = 0; k < 8; k++) {
                const nb = cur + nOffsets[k];
                if (nb >= 0 && nb < w * h && !visited[nb] && nms[nb] === 1) {
                    visited[nb] = 1;
                    stack.push(nb);
                }
            }
        }

        // Trace 8-neighbor chains greedily along visited edge pixels
        const used = new Uint8Array(w * h);
        const chains = [];
        const simpWorkEps = Math.max(0.4, (opts.simplify ?? DEFAULT_OPTS.simplify) / Math.max(scaleX, scaleY));
        const minWorkLen = Math.max(3, (opts.minLength ?? DEFAULT_OPTS.minLength) / Math.max(scaleX, scaleY));

        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const startIdx = y * w + x;
                if (!visited[startIdx] || used[startIdx]) continue;
                const pts = [];
                let cx = x, cy = y;
                while (true) {
                    const ci = cy * w + cx;
                    used[ci] = 1;
                    pts.push({ x: cx, y: cy });
                    let bestNx = -1, bestNy = -1, bestScore = -1;
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            if (dx === 0 && dy === 0) continue;
                            const nx = cx + dx, ny = cy + dy;
                            if (nx <= 0 || nx >= w - 1 || ny <= 0 || ny >= h - 1) continue;
                            const ni = ny * w + nx;
                            if (!visited[ni] || used[ni]) continue;
                            const score = mag[ni] + (dx === 0 || dy === 0 ? 5 : 0);
                            if (score > bestScore) {
                                bestScore = score;
                                bestNx = nx;
                                bestNy = ny;
                            }
                        }
                    }
                    if (bestNx < 0) break;
                    cx = bestNx;
                    cy = bestNy;
                }
                if (pts.length < 4) continue;
                const rawLen = polylineLength(pts, false);
                if (rawLen < minWorkLen) continue;
                const isClosed = pts.length >= 6 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) <= 5;
                const simplified = douglasPeucker(pts, simpWorkEps, isClosed);
                if (simplified.length < (isClosed ? 3 : 2)) continue;

                // Average sampled dark-weighted color along the contour
                let sr = 0, sg = 0, sb = 0, wSum = 0;
                for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 8))) {
                    const pIdx = (pts[k].y * w + pts[k].x) * 4;
                    const lumP = 0.299 * data[pIdx] + 0.587 * data[pIdx + 1] + 0.114 * data[pIdx + 2];
                    const wt = Math.max(0.2, 1.2 - lumP / 255);
                    sr += data[pIdx] * wt;
                    sg += data[pIdx + 1] * wt;
                    sb += data[pIdx + 2] * wt;
                    wSum += wt;
                }
                const hex = wSum > 0 ? rgbToHex(sr / wSum, sg / wSum, sb / wSum) : '#181a20';
                const canvasPts = simplified.map((p) => ({
                    x: Number(((p.x + 0.5) * scaleX).toFixed(2)),
                    y: Number(((p.y + 0.5) * scaleY).toFixed(2))
                }));
                chains.push({
                    points: canvasPts,
                    color: hex,
                    size: 3,
                    closed: isClosed
                });
            }
        }
        return chains.slice(0, 260);
    }

    // Core Trace Entry Point (used both in interactive modal and headless pipelines/tests)
    function traceImageData(imgData, w, h, canvasW, canvasH, rawOpts = {}, exteriorMask = null) {
        const opts = { ...DEFAULT_OPTS, ...rawOpts };
        const data = imgData.data;
        const borderPct = Math.max(0, Math.min(15, Number(opts.borderPct ?? DEFAULT_OPTS.borderPct)));
        const borderPx = Math.round(Math.min(w, h) * (borderPct / 100));

        const interiorMask = new Uint8Array(w * h);
        for (let y = borderPx; y < h - borderPx; y++) {
            for (let x = borderPx; x < w - borderPx; x++) {
                const i = y * w + x;
                if (exteriorMask && exteriorMask[i]) continue;
                if (data[i * 4 + 3] >= 32) interiorMask[i] = 1;
            }
        }

        const scaleX = canvasW / w;
        const scaleY = canvasH / h;
        const simpWorkEps = Math.max(0.45, (opts.simplify ?? DEFAULT_OPTS.simplify) / Math.max(scaleX, scaleY));
        const minLenCanvas = Math.max(4, Number(opts.minLength ?? DEFAULT_OPTS.minLength));
        const minAreaPx = Math.max(18, (minLenCanvas / Math.max(scaleX, scaleY)) ** 1.35);

        const layersOut = [];

        if (opts.mode === 'silhouette') {
            const silMask = new Int16Array(w * h).fill(-1);
            const thresh = 140 + ((opts.edgeSensitivity ?? 48) - 50) * 1.1;
            const bgRgb = estimateBackgroundColor(data, w, h, borderPx);
            let avgLumBg = 240;
            if (bgRgb) avgLumBg = 0.299 * bgRgb[0] + 0.587 * bgRgb[1] + 0.114 * bgRgb[2];
            const invertThresh = avgLumBg < 120;

            for (let i = 0; i < w * h; i++) {
                if (!interiorMask[i]) continue;
                const p = i * 4;
                const lumP = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                const isFg = invertThresh ? (lumP > thresh * 0.65) : (lumP < thresh);
                if (isFg) silMask[i] = 1;
            }
            const rings = extractMaskPolygons(silMask, w, h, 1, minAreaPx);
            const fillColor = invertThresh ? '#f4f4f6' : '#14171f';
            const strokes = [];
            rings.slice(0, 120).forEach((ring) => {
                const sm = smoothClosedRing(ring, 1);
                const simp = douglasPeucker(sm, simpWorkEps, true);
                if (simp.length >= 3) {
                    strokes.push({
                        points: simp.map((p) => ({ x: Number((p.x * scaleX).toFixed(2)), y: Number((p.y * scaleY).toFixed(2)) })),
                        color: fillColor,
                        size: 3,
                        closed: true,
                        filled: true,
                        fillColor,
                        fillAlpha: 1,
                        strokeHidden: true
                    });
                }
            });
            if (strokes.length > 0) {
                layersOut.push({
                    name: 'Traced Silhouette',
                    styleName: opts.styleName || 'Ink Pen',
                    styleOverrides: null,
                    strokes
                });
            }
            return { layers: layersOut, totalPaths: strokes.length };
        }

        if (opts.mode === 'dither-hatch') {
            const bandMask = new Int16Array(w * h).fill(-1);
            const bgRgb = estimateBackgroundColor(data, w, h, borderPx);
            for (let i = 0; i < w * h; i++) {
                if (!interiorMask[i]) continue;
                const p = i * 4;
                if (bgRgb && colorDistSq(data[p], data[p + 1], data[p + 2], bgRgb[0], bgRgb[1], bgRgb[2]) < 720) continue;
                const lumP = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                if (lumP < 88) bandMask[i] = 0;         // deep shadow -> crosshatch
                else if (lumP < 155) bandMask[i] = 1;   // midtone -> hatch
                else if (lumP < 215) bandMask[i] = 2;   // light tone -> halftone
            }
            const bands = [
                { id: 2, name: 'Light Halftone', pattern: 'halftone', angle: 45, spacing: 9, size: 42, color: '#2b303a' },
                { id: 1, name: 'Mid Hatch', pattern: 'hatch', angle: 35, spacing: 7, size: 50, color: '#1b1e24' },
                { id: 0, name: 'Shadow Cross-Hatch', pattern: 'crosshatch', angle: 35, spacing: 6, size: 58, color: '#111318' }
            ];
            let totalPaths = 0;
            bands.forEach((b) => {
                const rings = extractMaskPolygons(bandMask, w, h, b.id, minAreaPx);
                const strokes = [];
                rings.slice(0, 70).forEach((ring) => {
                    const sm = smoothClosedRing(ring, 1);
                    const simp = douglasPeucker(sm, simpWorkEps, true);
                    if (simp.length >= 3) {
                        strokes.push({
                            points: simp.map((p) => ({ x: Number((p.x * scaleX).toFixed(2)), y: Number((p.y * scaleY).toFixed(2)) })),
                            color: b.color,
                            size: 2,
                            closed: true,
                            filled: true,
                            fillColor: b.color,
                            fillAlpha: 0.9,
                            strokeHidden: true
                        });
                    }
                });
                if (strokes.length > 0) {
                    totalPaths += strokes.length;
                    layersOut.push({
                        name: b.name,
                        styleName: opts.styleName || 'Ink Pen',
                        styleOverrides: {
                            fillPattern: b.pattern,
                            patternAngle: b.angle,
                            patternSpacing: b.spacing,
                            patternSize: b.size,
                            patternBaseTint: 0
                        },
                        strokes
                    });
                }
            });
            const contourChains = extractContours(data, interiorMask, w, h, scaleX, scaleY, opts);
            if (contourChains.length > 0) {
                totalPaths += contourChains.length;
                layersOut.push({
                    name: 'Traced Ink',
                    styleName: opts.styleName || 'Ink Pen',
                    styleOverrides: null,
                    strokes: contourChains.map((c) => ({ ...c, color: '#111318', size: 2.5 }))
                });
            }
            return { layers: layersOut, totalPaths };
        }

        if (opts.mode === 'contours-filled') {
            const bgRgb = estimateBackgroundColor(data, w, h, borderPx);
            const { centers, labelMap } = quantizePalette(data, interiorMask, w, h, opts.paletteCount, bgRgb);
            const counts = new Int32Array(centers.length);
            for (let i = 0; i < labelMap.length; i++) {
                if (labelMap[i] >= 0) counts[labelMap[i]]++;
            }
            // Largest base regions first (underneath), smaller bright/accent highlights on top
            const sortedIds = centers.map((_, idx) => idx).sort((a, b) => counts[b] - counts[a]);
            let totalPaths = 0;

            sortedIds.forEach((cid) => {
                if (counts[cid] < minAreaPx) return;
                const rings = extractMaskPolygons(labelMap, w, h, cid, minAreaPx);
                const hex = rgbToHex(centers[cid][0], centers[cid][1], centers[cid][2]);
                const strokes = [];
                rings.slice(0, 60).forEach((ring) => {
                    const sm = smoothClosedRing(ring, 1);
                    const simp = douglasPeucker(sm, simpWorkEps, true);
                    if (simp.length >= 3) {
                        strokes.push({
                            points: simp.map((p) => ({ x: Number((p.x * scaleX).toFixed(2)), y: Number((p.y * scaleY).toFixed(2)) })),
                            color: hex,
                            size: 2,
                            closed: true,
                            filled: true,
                            fillColor: hex,
                            fillAlpha: 1,
                            strokeHidden: true
                        });
                    }
                });
                if (strokes.length > 0) {
                    totalPaths += strokes.length;
                    layersOut.push({
                        name: `Fill ${hex.toUpperCase()}`,
                        styleName: opts.styleName || 'Ink Pen',
                        styleOverrides: null,
                        strokes
                    });
                }
            });

            const contourChains = extractContours(data, interiorMask, w, h, scaleX, scaleY, opts);
            if (contourChains.length > 0) {
                totalPaths += contourChains.length;
                layersOut.push({
                    name: 'Traced Contours',
                    styleName: opts.styleName || 'Ink Pen',
                    styleOverrides: null,
                    strokes: contourChains
                });
            }
            return { layers: layersOut, totalPaths };
        }

        // Default fallback: 'contours' grouped by quantized color tones
        const chains = extractContours(data, interiorMask, w, h, scaleX, scaleY, opts);
        if (chains.length === 0) return { layers: [], totalPaths: 0 };

        const kCount = Math.max(1, Math.min(8, Math.round(opts.paletteCount ?? 3)));
        if (kCount === 1) {
            layersOut.push({
                name: 'Traced Contours',
                styleName: opts.styleName || 'Ink Pen',
                styleOverrides: null,
                strokes: chains
            });
        } else {
            // Cluster chains by rough RGB distance so strokes group into <= kCount layers cleanly
            const buckets = [];
            for (const ch of chains) {
                const c = ch.color.replace('#', '');
                const r = parseInt(c.slice(0, 2), 16) || 0;
                const g = parseInt(c.slice(2, 4), 16) || 0;
                const b = parseInt(c.slice(4, 6), 16) || 0;
                let matched = null;
                let bestD = Infinity;
                for (const bk of buckets) {
                    const d = colorDistSq(r, g, b, bk.r, bk.g, bk.b);
                    if (d < bestD) { bestD = d; matched = bk; }
                }
                if (matched && (bestD < 3200 || buckets.length >= kCount)) {
                    matched.strokes.push(ch);
                } else {
                    buckets.push({ r, g, b, hex: ch.color, strokes: [ch] });
                }
            }
            buckets.forEach((bk, idx) => {
                layersOut.push({
                    name: `Contours ${idx + 1} (${bk.hex.toUpperCase()})`,
                    styleName: opts.styleName || 'Ink Pen',
                    styleOverrides: null,
                    strokes: bk.strokes
                });
            });
        }
        return { layers: layersOut, totalPaths: chains.length };
    }

    function captureReferenceBuffer(borderPct = 4, maxDim = 360) {
        return new Promise((resolve, reject) => {
            const srcUrl = App.reference?.getSourceUrl?.();
            const ref = App.state.reference;
            if (!srcUrl || !ref || !App.reference?.hasImage?.()) {
                reject(new Error('No reference image loaded.'));
                return;
            }
            const img = new Image();
            img.onload = () => {
                const canvasW = App.dom.canvas.width || 800;
                const canvasH = App.dom.canvas.height || 800;
                const scale = Math.min(1, maxDim / Math.max(canvasW, canvasH));
                const w = Math.max(32, Math.round(canvasW * scale));
                const h = Math.max(32, Math.round(canvasH * scale));

                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const ctx = c.getContext('2d', { willReadFrequently: true });
                ctx.clearRect(0, 0, w, h);

                const drawRefWithInset = (targetCtx, insetFrac = 0) => {
                    targetCtx.save();
                    targetCtx.translate(ref.x * scale, ref.y * scale);
                    targetCtx.rotate((ref.rotation * Math.PI) / 180);
                    targetCtx.scale(ref.flipX ? -1 : 1, ref.flipY ? -1 : 1);
                    const rw = ref.w * scale;
                    const rh = ref.h * scale;
                    if (insetFrac > 0) {
                        const padX = rw * insetFrac;
                        const padY = rh * insetFrac;
                        targetCtx.fillStyle = '#ffffff';
                        targetCtx.fillRect(-rw * 0.5 + padX, -rh * 0.5 + padY, Math.max(1, rw - padX * 2), Math.max(1, rh - padY * 2));
                    } else {
                        targetCtx.drawImage(img, -rw * 0.5, -rh * 0.5, rw, rh);
                    }
                    targetCtx.restore();
                };

                drawRefWithInset(ctx, 0);
                const imgData = ctx.getImageData(0, 0, w, h);

                // Compute interior transformed-image mask so borders of rotated/scaled refs are also ignored
                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = w;
                maskCanvas.height = h;
                const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
                drawRefWithInset(mCtx, Math.max(0, Math.min(0.15, borderPct / 100)));
                const mData = mCtx.getImageData(0, 0, w, h).data;
                const exteriorMask = new Uint8Array(w * h);
                for (let i = 0; i < w * h; i++) {
                    if (mData[i * 4 + 3] < 128) exteriorMask[i] = 1;
                }

                resolve({ imgData, w, h, canvasW, canvasH, exteriorMask });
            };
            img.onerror = () => reject(new Error('Could not decode reference image.'));
            img.src = srcUrl;
        });
    }

    function readModalOptions() {
        const d = App.dom;
        return {
            mode: d.autoTraceModeSelect?.value || DEFAULT_OPTS.mode,
            paletteCount: parseInt(d.autoTraceColorsSlider?.value || DEFAULT_OPTS.paletteCount, 10) || DEFAULT_OPTS.paletteCount,
            edgeSensitivity: parseInt(d.autoTraceSensitivitySlider?.value || DEFAULT_OPTS.edgeSensitivity, 10) || DEFAULT_OPTS.edgeSensitivity,
            simplify: parseFloat(d.autoTraceSimplifySlider?.value || DEFAULT_OPTS.simplify) || DEFAULT_OPTS.simplify,
            minLength: parseInt(d.autoTraceMinLenSlider?.value || DEFAULT_OPTS.minLength, 10) || DEFAULT_OPTS.minLength,
            borderPct: parseInt(d.autoTraceBorderSlider?.value ?? DEFAULT_OPTS.borderPct, 10),
            styleName: d.autoTraceStyleSelect?.value || App.layers.getActiveLayer()?.styleName || 'Ink Pen'
        };
    }

    async function runTracePreview() {
        const d = App.dom;
        const opts = readModalOptions();
        try {
            const buf = await captureReferenceBuffer(opts.borderPct, 360);
            cachedWork = { buf, opts };
            const res = traceImageData(buf.imgData, buf.w, buf.h, buf.canvasW, buf.canvasH, opts, buf.exteriorMask);

            if (d.autoTraceSummary) {
                d.autoTraceSummary.textContent = res.layers.length > 0
                    ? `${res.layers.length} layer${res.layers.length === 1 ? '' : 's'} · ${res.totalPaths} path${res.totalPaths === 1 ? '' : 's'} detected`
                    : 'No paths found — try increasing Sensitivity';
            }

            if (d.autoTracePreviewCanvas) {
                const pc = d.autoTracePreviewCanvas;
                const pCtx = pc.getContext('2d');
                pCtx.fillStyle = App.state.currentBackgroundColor || '#8f8f8f';
                pCtx.fillRect(0, 0, pc.width, pc.height);
                const sc = Math.min(pc.width / buf.canvasW, pc.height / buf.canvasH);
                const ox = (pc.width - buf.canvasW * sc) * 0.5;
                const oy = (pc.height - buf.canvasH * sc) * 0.5;
                pCtx.save();
                pCtx.translate(ox, oy);
                pCtx.scale(sc, sc);
                for (const layerSpec of res.layers) {
                    for (const stroke of layerSpec.strokes) {
                        const pts = stroke.points;
                        if (!pts || pts.length < 2) continue;
                        if (stroke.filled) {
                            pCtx.fillStyle = stroke.fillColor || stroke.color;
                            pCtx.globalAlpha = stroke.fillAlpha ?? 1;
                            pCtx.beginPath();
                            pCtx.moveTo(pts[0].x, pts[0].y);
                            for (let i = 1; i < pts.length; i++) pCtx.lineTo(pts[i].x, pts[i].y);
                            pCtx.closePath();
                            pCtx.fill();
                        }
                        if (!stroke.strokeHidden) {
                            pCtx.strokeStyle = stroke.color;
                            pCtx.lineWidth = Math.max(1.5, stroke.size || 2);
                            pCtx.lineCap = 'round';
                            pCtx.lineJoin = 'round';
                            pCtx.globalAlpha = 1;
                            pCtx.beginPath();
                            pCtx.moveTo(pts[0].x, pts[0].y);
                            for (let i = 1; i < pts.length; i++) pCtx.lineTo(pts[i].x, pts[i].y);
                            if (stroke.closed) pCtx.closePath();
                            pCtx.stroke();
                        }
                    }
                }
                pCtx.restore();
            }
            if (d.autoTraceConfirmBtn) {
                d.autoTraceConfirmBtn.disabled = res.totalPaths === 0;
            }
            return res;
        } catch (err) {
            if (d.autoTraceSummary) d.autoTraceSummary.textContent = err.message || 'Preview error';
            return { layers: [], totalPaths: 0 };
        }
    }

    function schedulePreview() {
        if (previewTimerId) clearTimeout(previewTimerId);
        previewTimerId = setTimeout(() => {
            previewTimerId = null;
            runTracePreview();
        }, 65);
    }

    async function commitTrace(customOpts = null) {
        if (App.state.isAnimating) return false;
        const opts = customOpts ? { ...DEFAULT_OPTS, ...customOpts } : readModalOptions();
        let res;
        try {
            const buf = await captureReferenceBuffer(opts.borderPct, 420);
            res = traceImageData(buf.imgData, buf.w, buf.h, buf.canvasW, buf.canvasH, opts, buf.exteriorMask);
        } catch (err) {
            App.ui?.showToast?.(`Auto-Trace failed: ${err.message || err}`, 'danger', 3400);
            return false;
        }
        if (!res || res.layers.length === 0 || res.totalPaths === 0) {
            App.ui?.showToast?.('No paths detected — try adjusting Sensitivity or Simplify.', 'amber', 3000);
            return false;
        }

        const state = App.state;
        const beforeState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...(state.selectedLayerIds || [])]
        };

        const replaceSingleEmpty = state.layers.length === 1
            && (!state.layers[0].layerHistory || state.layers[0].layerHistory.length === 0);
        if (replaceSingleEmpty) {
            state.layers = [];
        }

        let lastId = state.activeLayerId;
        res.layers.forEach((layerSpec, idx) => {
            const baseStyle = App.styleEditor?.buildLayerStyle
                ? App.styleEditor.buildLayerStyle(layerSpec.styleName || opts.styleName)
                : null;
            const styleObj = baseStyle && layerSpec.styleOverrides
                ? { ...baseStyle, ...layerSpec.styleOverrides }
                : baseStyle;
            const id = `layer_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
            const layer = App.layers.createLayer(layerSpec.name, id, layerSpec.styleName || opts.styleName, 1.0, styleObj, 'source-over');
            layer.layerHistory = layerSpec.strokes;
            state.layers.push(layer);
            lastId = layer.id;
        });

        state.activeLayerId = lastId;
        state.selectedLayerIds = lastId ? [lastId] : [];
        const afterState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId,
            selectedLayerIds: [...state.selectedLayerIds]
        };
        App.history.saveLayerState('add_layer', lastId, beforeState, afterState);

        closeModal();
        // Auto-hide Ref overlay (keep loaded so 1 click on Ref restores it) and switch to Style Preview
        App.reference?.setVisible?.(false);
        if (!state.isStylePreviewMode && App.animation?.setStylePreviewMode) {
            App.animation.setStylePreviewMode(true);
        }
        App.layers.syncActiveLayerControls();
        App.layers.populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        App.exporter?.refreshExportButtonsAvailability?.();
        App.persistence?.scheduleAutosave?.();

        App.ui?.showToast?.(
            `Traced ${res.totalPaths} path${res.totalPaths === 1 ? '' : 's'} onto ${res.layers.length} layer${res.layers.length === 1 ? '' : 's'}!`,
            'success',
            3200
        );
        return true;
    }

    function openModal() {
        const d = App.dom;
        if (!App.reference?.hasImage?.() || App.state.isAnimating) return;
        if (d.autoTraceStyleSelect) {
            d.autoTraceStyleSelect.innerHTML = '';
            const activeStyleName = App.layers.getActiveLayer()?.styleName || App.sketchStyles[0]?.name || 'Ink Pen';
            App.sketchStyles.forEach((s) => {
                const opt = document.createElement('option');
                opt.value = s.name;
                opt.textContent = s.name;
                if (s.name === activeStyleName) opt.selected = true;
                d.autoTraceStyleSelect.appendChild(opt);
            });
        }
        syncSliderReadouts();
        if (App.ui?.openModal) {
            App.ui.openModal(d.autoTraceModal, d.autoTraceOverlay, 'block');
        } else if (d.autoTraceModal) {
            d.autoTraceModal.style.display = 'block';
            if (d.autoTraceOverlay) d.autoTraceOverlay.style.display = 'block';
        }
        runTracePreview();
    }

    function closeModal() {
        if (previewTimerId) {
            clearTimeout(previewTimerId);
            previewTimerId = null;
        }
        cachedWork = null;
        if (App.ui?.closeModal) {
            App.ui.closeModal(App.dom.autoTraceModal, App.dom.autoTraceOverlay);
        } else if (App.dom.autoTraceModal) {
            App.dom.autoTraceModal.style.display = 'none';
            if (App.dom.autoTraceOverlay) App.dom.autoTraceOverlay.style.display = 'none';
        }
    }

    function syncSliderReadouts() {
        const d = App.dom;
        if (d.autoTraceColorsValue && d.autoTraceColorsSlider) d.autoTraceColorsValue.textContent = d.autoTraceColorsSlider.value;
        if (d.autoTraceSensitivityValue && d.autoTraceSensitivitySlider) d.autoTraceSensitivityValue.textContent = `${d.autoTraceSensitivitySlider.value}%`;
        if (d.autoTraceSimplifyValue && d.autoTraceSimplifySlider) d.autoTraceSimplifyValue.textContent = `${d.autoTraceSimplifySlider.value}px`;
        if (d.autoTraceMinLenValue && d.autoTraceMinLenSlider) d.autoTraceMinLenValue.textContent = `${d.autoTraceMinLenSlider.value}px`;
        if (d.autoTraceBorderValue && d.autoTraceBorderSlider) d.autoTraceBorderValue.textContent = `${d.autoTraceBorderSlider.value}%`;
    }

    function bindEvents() {
        const d = App.dom;
        if (d.autoTraceCancelBtn) d.autoTraceCancelBtn.addEventListener('click', closeModal);
        if (d.autoTraceOverlay) d.autoTraceOverlay.addEventListener('click', closeModal);
        if (d.autoTraceConfirmBtn) d.autoTraceConfirmBtn.addEventListener('click', () => commitTrace());

        const onControlChange = () => {
            syncSliderReadouts();
            schedulePreview();
        };
        [
            d.autoTraceModeSelect,
            d.autoTraceColorsSlider,
            d.autoTraceSensitivitySlider,
            d.autoTraceSimplifySlider,
            d.autoTraceMinLenSlider,
            d.autoTraceBorderSlider
        ].forEach((el) => {
            if (!el) return;
            el.addEventListener('input', onControlChange);
            el.addEventListener('change', onControlChange);
        });
    }

    App.autoTrace = {
        init: bindEvents,
        openModal,
        closeModal,
        runTracePreview,
        commitTrace,
        traceImageData
    };
})(window.DrawApp = window.DrawApp || {});
