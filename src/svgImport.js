(function (App) {
    'use strict';

    const MAX_POINTS_PER_STROKE = 220;
    const MAX_TOTAL_STROKES = 600;
    const MAX_IMPORT_LAYERS = 12;
    const FORBIDDEN_TAGS = new Set([
        'script', 'foreignobject', 'iframe', 'object', 'embed',
        'image', 'audio', 'video', 'link', 'meta', 'style'
    ]);
    const SKIP_CONTAINERS = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'metadata', 'title', 'desc']);
    const GEOM_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

    let pendingImport = null;
    let colorHelperCtx = null;

    function colorToHex(raw, fallback = '#000000') {
        if (!raw || typeof raw !== 'string') return fallback;
        const trimmed = raw.trim();
        if (!trimmed || trimmed === 'none' || trimmed === 'transparent' || trimmed.startsWith('url(')) {
            return null;
        }
        if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
        if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
            return '#' + trimmed.slice(1).split('').map((c) => c + c).join('').toLowerCase();
        }
        try {
            if (!colorHelperCtx) {
                const c = document.createElement('canvas');
                c.width = 1;
                c.height = 1;
                colorHelperCtx = c.getContext('2d');
            }
            colorHelperCtx.fillStyle = '#010203';
            colorHelperCtx.fillStyle = trimmed;
            const resolved = colorHelperCtx.fillStyle;
            if (/^#[0-9a-f]{6}$/i.test(resolved)) return resolved.toLowerCase();
            const m = resolved.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\s*\)$/i);
            if (m) {
                if (m[4] !== undefined && parseFloat(m[4]) <= 0.01) return null;
                return '#' + [m[1], m[2], m[3]]
                    .map((v) => Math.max(0, Math.min(255, parseInt(v, 10))).toString(16).padStart(2, '0'))
                    .join('');
            }
        } catch {}
        return fallback;
    }

    function sanitizeSvgTree(node) {
        const children = Array.from(node.childNodes);
        for (const child of children) {
            if (child.nodeType !== 1) continue;
            const tag = child.localName ? child.localName.toLowerCase() : child.tagName.toLowerCase();
            if (FORBIDDEN_TAGS.has(tag)) {
                child.remove();
                continue;
            }
            const attrs = Array.from(child.attributes || []);
            for (const attr of attrs) {
                const name = attr.name.toLowerCase();
                const val = (attr.value || '').trim();
                if (name.startsWith('on')) {
                    child.removeAttribute(attr.name);
                    continue;
                }
                if ((name === 'href' || name === 'xlink:href') && val && !val.startsWith('#')) {
                    child.removeAttribute(attr.name);
                    continue;
                }
                if (/javascript\s*:/i.test(val)) {
                    child.removeAttribute(attr.name);
                }
            }
            sanitizeSvgTree(child);
        }
    }

    // Split a compound SVG path "d" attribute into independent subpaths at each M/m command,
    // converting relative 'm' subpath starts to absolute 'M x y' so each subpath stands alone.
    function splitPathDataIntoSubpaths(dStr) {
        if (!dStr || typeof dStr !== 'string') return [];
        const tokens = dStr.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
        if (!tokens || tokens.length === 0) return [];

        const paramCounts = {
            M: 2, m: 2, L: 2, l: 2, H: 1, h: 1, V: 1, v: 1,
            C: 6, c: 6, S: 4, s: 4, Q: 4, q: 4, T: 2, t: 2,
            A: 7, a: 7, Z: 0, z: 0
        };

        const subpaths = [];
        let currentParts = [];
        let cmd = null;
        let idx = 0;
        let cx = 0;
        let cy = 0;
        let sx = 0;
        let sy = 0;

        const flush = () => {
            if (currentParts.length > 0) {
                subpaths.push(currentParts.join(' '));
                currentParts = [];
            }
        };

        while (idx < tokens.length) {
            const tok = tokens[idx];
            if (/^[a-zA-Z]$/.test(tok)) {
                cmd = tok;
                idx++;
                if (cmd === 'Z' || cmd === 'z') {
                    currentParts.push('Z');
                    cx = sx;
                    cy = sy;
                    cmd = null;
                    continue;
                }
            }
            if (!cmd || !(cmd in paramCounts)) break;
            const need = paramCounts[cmd];
            if (idx + need > tokens.length) break;
            const nums = [];
            for (let k = 0; k < need; k++) {
                const v = parseFloat(tokens[idx + k]);
                if (!Number.isFinite(v)) {
                    idx = tokens.length;
                    break;
                }
                nums.push(v);
            }
            if (nums.length < need) break;
            idx += need;

            if (cmd === 'M' || cmd === 'm') {
                flush();
                const nx = cmd === 'm' ? cx + nums[0] : nums[0];
                const ny = cmd === 'm' ? cy + nums[1] : nums[1];
                cx = nx;
                cy = ny;
                sx = nx;
                sy = ny;
                currentParts.push(`M ${nx} ${ny}`);
                // Subsequent coordinate pairs after M/m are implicit L/l
                cmd = cmd === 'm' ? 'l' : 'L';
            } else {
                currentParts.push(`${cmd} ${nums.join(' ')}`);
                switch (cmd) {
                    case 'L': cx = nums[0]; cy = nums[1]; break;
                    case 'l': cx += nums[0]; cy += nums[1]; break;
                    case 'H': cx = nums[0]; break;
                    case 'h': cx += nums[0]; break;
                    case 'V': cy = nums[0]; break;
                    case 'v': cy += nums[0]; break;
                    case 'C': cx = nums[4]; cy = nums[5]; break;
                    case 'c': cx += nums[4]; cy += nums[5]; break;
                    case 'S': cx = nums[2]; cy = nums[3]; break;
                    case 's': cx += nums[2]; cy += nums[3]; break;
                    case 'Q': cx = nums[2]; cy = nums[3]; break;
                    case 'q': cx += nums[2]; cy += nums[3]; break;
                    case 'T': cx = nums[0]; cy = nums[1]; break;
                    case 't': cx += nums[0]; cy += nums[1]; break;
                    case 'A': cx = nums[5]; cy = nums[6]; break;
                    case 'a': cx += nums[5]; cy += nums[6]; break;
                }
            }
        }
        flush();
        return subpaths;
    }

    function applyMatrix(m, x, y) {
        if (!m) return { x, y };
        return {
            x: m.a * x + m.c * y + m.e,
            y: m.b * x + m.d * y + m.f
        };
    }

    function getMatrixScale(m) {
        if (!m) return 1;
        const sx = Math.hypot(m.a, m.b);
        const sy = Math.hypot(m.c, m.d);
        const avg = (sx + sy) * 0.5;
        return Number.isFinite(avg) && avg > 0.0001 ? avg : 1;
    }

    function subdividePolyline(pts, maxStep) {
        if (pts.length < 2) return pts;
        const out = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];
            const b = pts[i];
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            if (dist > maxStep) {
                const steps = Math.min(24, Math.ceil(dist / maxStep));
                for (let s = 1; s < steps; s++) {
                    const t = s / steps;
                    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
                }
            }
            out.push(b);
        }
        return out;
    }

    function downsamplePoints(pts, maxPts) {
        if (pts.length <= maxPts) return pts;
        const out = [pts[0]];
        const step = (pts.length - 1) / (maxPts - 1);
        for (let i = 1; i < maxPts - 1; i++) {
            out.push(pts[Math.round(i * step)]);
        }
        out.push(pts[pts.length - 1]);
        return out;
    }

    function sampleGeometryElement(geomEl, ctm, isClosedHint = false) {
        const tag = geomEl.localName ? geomEl.localName.toLowerCase() : geomEl.tagName.toLowerCase();

        if (tag === 'line') {
            const x1 = parseFloat(geomEl.getAttribute('x1')) || 0;
            const y1 = parseFloat(geomEl.getAttribute('y1')) || 0;
            const x2 = parseFloat(geomEl.getAttribute('x2')) || 0;
            const y2 = parseFloat(geomEl.getAttribute('y2')) || 0;
            return [applyMatrix(ctm, x1, y1), applyMatrix(ctm, x2, y2)];
        }

        if (tag === 'polyline' || tag === 'polygon') {
            const raw = (geomEl.getAttribute('points') || '').trim();
            const nums = raw.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
            if (!nums || nums.length < 4) return [];
            const pts = [];
            for (let i = 0; i + 1 < nums.length; i += 2) {
                pts.push(applyMatrix(ctm, parseFloat(nums[i]), parseFloat(nums[i + 1])));
            }
            if (tag === 'polygon' && pts.length >= 2) {
                const first = pts[0];
                const last = pts[pts.length - 1];
                if (Math.hypot(first.x - last.x, first.y - last.y) > 0.01) {
                    pts.push({ x: first.x, y: first.y });
                }
            }
            return pts;
        }

        if (typeof geomEl.getTotalLength !== 'function') return [];
        let totalLen = 0;
        try {
            totalLen = geomEl.getTotalLength();
        } catch {
            return [];
        }
        if (!Number.isFinite(totalLen) || totalLen < 0.05) return [];

        const ctmScale = getMatrixScale(ctm);
        const approxWorldLen = totalLen * ctmScale;
        const targetStep = Math.max(0.5, approxWorldLen / MAX_POINTS_PER_STROKE);
        const sampleCount = Math.max(
            tag === 'rect' ? 8 : 12,
            Math.min(MAX_POINTS_PER_STROKE - 1, Math.ceil(approxWorldLen / Math.max(2.5, targetStep)))
        );

        const pts = [];
        for (let i = 0; i <= sampleCount; i++) {
            const d = (i / sampleCount) * totalLen;
            const p = geomEl.getPointAtLength(d);
            pts.push(applyMatrix(ctm, p.x, p.y));
        }
        if ((isClosedHint || tag === 'rect' || tag === 'circle' || tag === 'ellipse') && pts.length >= 3) {
            const first = pts[0];
            const last = pts[pts.length - 1];
            if (Math.hypot(first.x - last.x, first.y - last.y) > 0.01) {
                pts.push({ x: first.x, y: first.y });
            }
        }
        return pts;
    }

    function resolveTopGroupLabel(el, svgRoot) {
        let cur = el.parentElement;
        let topGroup = null;
        while (cur && cur !== svgRoot) {
            const tag = cur.localName ? cur.localName.toLowerCase() : cur.tagName.toLowerCase();
            if (tag === 'g') topGroup = cur;
            cur = cur.parentElement;
        }
        if (!topGroup) return 'SVG Layer';
        const label = topGroup.getAttribute('inkscape:label')
            || topGroup.getAttribute('data-name')
            || topGroup.getAttribute('id');
        if (label && label.trim()) {
            return label.trim().slice(0, 40);
        }
        const siblingGroups = Array.from(svgRoot.children).filter((c) => {
            const t = c.localName ? c.localName.toLowerCase() : c.tagName.toLowerCase();
            return t === 'g';
        });
        const idx = siblingGroups.indexOf(topGroup);
        return idx >= 0 ? `Group ${idx + 1}` : 'SVG Layer';
    }

    function resolveElementAppearance(el, ctm, fallbackColor) {
        const cs = window.getComputedStyle(el);
        const opacity = parseFloat(cs.opacity);
        if (cs.display === 'none' || cs.visibility === 'hidden' || (Number.isFinite(opacity) && opacity <= 0.01)) {
            return null;
        }

        const strokeAttr = el.getAttribute('stroke');
        const fillAttr = el.getAttribute('fill');
        const strokeHex = colorToHex(strokeAttr !== null ? strokeAttr : cs.stroke, null);
        const fillHex = colorToHex(fillAttr !== null ? fillAttr : cs.fill, null);
        const hasVisibleStroke = Boolean(strokeHex);
        const hasVisibleFill = Boolean(fillHex);
        const color = strokeHex || fillHex || fallbackColor;

        let rawWidth = parseFloat(el.getAttribute('stroke-width') || cs.strokeWidth);
        if (!Number.isFinite(rawWidth) || rawWidth <= 0) {
            rawWidth = hasVisibleStroke ? 2 : 0;
        }
        const scaledWidth = rawWidth > 0 ? rawWidth * getMatrixScale(ctm) : 0;
        const fillOp = parseFloat(el.getAttribute('fill-opacity') || cs.fillOpacity);
        const fillAlpha = Number.isFinite(fillOp) ? Math.max(0.05, Math.min(1, fillOp)) : 1.0;
        return {
            color,
            rawStrokeWidth: scaledWidth,
            hasStroke: hasVisibleStroke,
            hasFill: hasVisibleFill,
            fillColor: fillHex,
            fillAlpha
        };
    }

    function expandLocalUseElements(svgRoot, depth = 0) {
        if (depth >= 3) return;
        const uses = Array.from(svgRoot.querySelectorAll('use'));
        for (const useEl of uses) {
            const href = (useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '').trim();
            if (!href.startsWith('#') || href.length < 2) {
                useEl.remove();
                continue;
            }
            const refId = href.slice(1);
            let target = null;
            try {
                target = svgRoot.querySelector(`[id="${CSS.escape(refId)}"]`);
            } catch {
                target = null;
            }
            if (!target) {
                useEl.remove();
                continue;
            }
            const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            const x = parseFloat(useEl.getAttribute('x')) || 0;
            const y = parseFloat(useEl.getAttribute('y')) || 0;
            const existingT = useEl.getAttribute('transform') || '';
            const translateT = (x !== 0 || y !== 0) ? `translate(${x} ${y})` : '';
            const combinedT = `${existingT} ${translateT}`.trim();
            if (combinedT) wrapper.setAttribute('transform', combinedT);
            ['stroke', 'fill', 'stroke-width', 'opacity'].forEach((attr) => {
                const v = useEl.getAttribute(attr);
                if (v !== null) wrapper.setAttribute(attr, v);
            });
            const clone = target.cloneNode(true);
            clone.removeAttribute('id');
            if ((clone.localName || clone.tagName).toLowerCase() === 'symbol') {
                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                while (clone.firstChild) g.appendChild(clone.firstChild);
                wrapper.appendChild(g);
            } else {
                wrapper.appendChild(clone);
            }
            useEl.replaceWith(wrapper);
        }
        if (svgRoot.querySelector('use')) {
            expandLocalUseElements(svgRoot, depth + 1);
        }
    }

    function parseSvgToRawStrokes(svgText, sourceName = 'Imported SVG') {
        if (!svgText || typeof svgText !== 'string' || !/<svg[\s>]/i.test(svgText)) {
            throw new Error('No valid <svg> markup found.');
        }

        // Auto-inject SVG XML namespace if omitted (common in pasted HTML/JSX/icon snippets)
        const normalizedSvgText = svgText.replace(/<svg\b([^>]*)>/i, (full, attrs) => {
            if (/\bxmlns\s*=/i.test(attrs)) return full;
            return `<svg xmlns="http://www.w3.org/2000/svg"${attrs}>`;
        });

        const parser = new DOMParser();
        const doc = parser.parseFromString(normalizedSvgText, 'image/svg+xml');
        if (doc.querySelector('parsererror')) {
            throw new Error('SVG markup could not be parsed (malformed XML).');
        }
        const parsedRoot = doc.documentElement;
        if (!parsedRoot || (parsedRoot.localName || parsedRoot.tagName).toLowerCase() !== 'svg') {
            throw new Error('Root element must be <svg>.');
        }

        const svgClone = document.importNode(parsedRoot, true);
        sanitizeSvgTree(svgClone);
        expandLocalUseElements(svgClone);

        // Give root SVG explicit dimensions if missing so CTM calculations stay finite
        if (!svgClone.getAttribute('width')) svgClone.setAttribute('width', '512');
        if (!svgClone.getAttribute('height')) svgClone.setAttribute('height', '512');

        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:1000px;height:1000px;overflow:hidden;pointer-events:none;';
        host.appendChild(svgClone);
        document.body.appendChild(host);

        const rawStrokes = [];
        let truncated = false;
        const fallbackColor = colorToHex(App.state.currentColor, '#000000') || '#000000';

        try {
            const rootCtm = typeof svgClone.getCTM === 'function' ? svgClone.getCTM() : null;
            const invRoot = rootCtm ? rootCtm.inverse() : null;

            const walk = (node) => {
                if (rawStrokes.length >= MAX_TOTAL_STROKES) {
                    truncated = true;
                    return;
                }
                const children = Array.from(node.children || []);
                for (const el of children) {
                    if (rawStrokes.length >= MAX_TOTAL_STROKES) {
                        truncated = true;
                        return;
                    }
                    const tag = el.localName ? el.localName.toLowerCase() : el.tagName.toLowerCase();
                    if (SKIP_CONTAINERS.has(tag) || FORBIDDEN_TAGS.has(tag)) continue;

                    if (GEOM_TAGS.has(tag)) {
                        let ctm = null;
                        try {
                            const elCtm = typeof el.getCTM === 'function' ? el.getCTM() : null;
                            ctm = elCtm && invRoot ? invRoot.multiply(elCtm) : elCtm;
                        } catch {
                            ctm = null;
                        }
                        const appearance = resolveElementAppearance(el, ctm, fallbackColor);
                        if (!appearance) continue;
                        const groupLabel = resolveTopGroupLabel(el, svgClone);

                        if (tag === 'path') {
                            const dAttr = el.getAttribute('d') || '';
                            const subpaths = splitPathDataIntoSubpaths(dAttr);
                            if (subpaths.length <= 1) {
                                const closedFlag = /[zZ]\s*$/.test(dAttr);
                                const pts = sampleGeometryElement(el, ctm, closedFlag);
                                if (pts.length >= 2) {
                                    rawStrokes.push({
                                        points: pts,
                                        color: appearance.color,
                                        rawStrokeWidth: appearance.rawStrokeWidth,
                                        hasStroke: appearance.hasStroke,
                                        hasFill: appearance.hasFill,
                                        fillColor: appearance.fillColor,
                                        fillAlpha: appearance.fillAlpha,
                                        closed: closedFlag,
                                        groupLabel
                                    });
                                }
                            } else {
                                const scratchPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                                svgClone.appendChild(scratchPath);
                                try {
                                    for (const subD of subpaths) {
                                        if (rawStrokes.length >= MAX_TOTAL_STROKES) {
                                            truncated = true;
                                            break;
                                        }
                                        scratchPath.setAttribute('d', subD);
                                        const closedFlag = /[zZ]\s*$/.test(subD);
                                        const pts = sampleGeometryElement(scratchPath, ctm, closedFlag);
                                        if (pts.length >= 2) {
                                            rawStrokes.push({
                                                points: pts,
                                                color: appearance.color,
                                                rawStrokeWidth: appearance.rawStrokeWidth,
                                                hasStroke: appearance.hasStroke,
                                                hasFill: appearance.hasFill,
                                                fillColor: appearance.fillColor,
                                                fillAlpha: appearance.fillAlpha,
                                                closed: closedFlag,
                                                groupLabel
                                            });
                                        }
                                    }
                                } finally {
                                    scratchPath.remove();
                                }
                            }
                        } else {
                            const closedTag = tag === 'rect' || tag === 'circle' || tag === 'ellipse' || tag === 'polygon';
                            const pts = sampleGeometryElement(el, ctm, closedTag);
                            if (pts.length >= 2) {
                                rawStrokes.push({
                                    points: pts,
                                    color: appearance.color,
                                    rawStrokeWidth: appearance.rawStrokeWidth,
                                    hasStroke: appearance.hasStroke,
                                    hasFill: appearance.hasFill,
                                    fillColor: appearance.fillColor,
                                    fillAlpha: appearance.fillAlpha,
                                    closed: closedTag,
                                    groupLabel
                                });
                            }
                        }
                    } else {
                        walk(el);
                    }
                }
            };

            walk(svgClone);
        } finally {
            host.remove();
        }

        if (rawStrokes.length === 0) {
            throw new Error('No drawable vector paths or shapes were found in this SVG.');
        }

        // Compute tight bounding box across all extracted points
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const s of rawStrokes) {
            for (const p of s.points) {
                if (p.x < minX) minX = p.x;
                if (p.y < minY) minY = p.y;
                if (p.x > maxX) maxX = p.x;
                if (p.y > maxY) maxY = p.y;
            }
        }
        if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
            throw new Error('SVG geometry produced invalid coordinates.');
        }

        const uniqueColors = new Set(rawStrokes.map((s) => s.color.toLowerCase()));
        const uniqueGroups = new Set(rawStrokes.map((s) => s.groupLabel));

        return {
            sourceName: sourceName.replace(/\.svg$/i, '').trim() || 'Imported SVG',
            rawStrokes,
            bbox: {
                minX,
                minY,
                width: Math.max(1, maxX - minX),
                height: Math.max(1, maxY - minY)
            },
            colorCount: uniqueColors.size,
            groupCount: uniqueGroups.size,
            truncated
        };
    }

    function fitStrokesToCanvas(parsed, { widthMode = 'auto', customWidth = 4, preserveFills = true } = {}) {
        const cw = App.dom.canvas.width;
        const ch = App.dom.canvas.height;
        const pad = 0.8;
        const scale = Math.min((cw * pad) / parsed.bbox.width, (ch * pad) / parsed.bbox.height);
        const offsetX = (cw - parsed.bbox.width * scale) * 0.5 - parsed.bbox.minX * scale;
        const offsetY = (ch - parsed.bbox.height * scale) * 0.5 - parsed.bbox.minY * scale;

        return parsed.rawStrokes.map((raw) => {
            const fitted = raw.points.map((p) => ({
                x: Number((p.x * scale + offsetX).toFixed(2)),
                y: Number((p.y * scale + offsetY).toFixed(2))
            }));
            // Subdivide overly long straight edges so Boilboard wave/boil animates evenly
            const subdivided = subdividePolyline(fitted, 28);
            const finalPts = downsamplePoints(subdivided, MAX_POINTS_PER_STROKE);
            if (raw.closed && finalPts.length >= 4) {
                const f = finalPts[0], l = finalPts[finalPts.length - 1];
                if (Math.hypot(l.x - f.x, l.y - f.y) < 0.5) finalPts.pop();
            }
            const autoSize = raw.rawStrokeWidth > 0
                ? Math.max(2, Math.min(24, Math.round(raw.rawStrokeWidth * scale)))
                : Math.max(2, Math.min(24, customWidth));
            const stroke = {
                points: finalPts,
                color: raw.color,
                size: widthMode === 'custom' ? Math.max(1, Math.min(50, customWidth)) : autoSize,
                groupLabel: raw.groupLabel
            };
            if (raw.closed && finalPts.length >= 3) {
                stroke.closed = true;
            }
            if (preserveFills && raw.hasFill && raw.fillColor && finalPts.length >= 3) {
                stroke.filled = true;
                stroke.fillColor = raw.fillColor;
                stroke.fillAlpha = raw.fillAlpha ?? 1;
                if (!raw.hasStroke) stroke.strokeHidden = true;
            }
            return stroke;
        });
    }

    function openImportModal(parsed) {
        const d = App.dom;
        pendingImport = parsed;

        if (d.svgImportSummary) {
            const truncNote = parsed.truncated ? ` (capped at ${MAX_TOTAL_STROKES})` : '';
            d.svgImportSummary.textContent = `${parsed.sourceName} — ${parsed.rawStrokes.length} path${parsed.rawStrokes.length === 1 ? '' : 's'}${truncNote} · ${parsed.colorCount} color${parsed.colorCount === 1 ? '' : 's'} · ${parsed.groupCount} group${parsed.groupCount === 1 ? '' : 's'}`;
        }
        if (d.svgImportLayerMode) {
            d.svgImportLayerMode.value = parsed.groupCount > 1 && parsed.groupCount <= MAX_IMPORT_LAYERS ? 'group' : 'single';
        }
        if (d.svgImportAutoWidth) {
            d.svgImportAutoWidth.checked = true;
        }
        if (d.svgImportWidthSlider && d.svgImportWidthValue) {
            const defW = Math.max(2, Math.min(24, App.state.currentBrushSize || 4));
            d.svgImportWidthSlider.value = String(defW);
            d.svgImportWidthValue.textContent = `${defW}px`;
            d.svgImportWidthSlider.disabled = true;
        }
        if (d.svgImportStyleSelect) {
            d.svgImportStyleSelect.innerHTML = '';
            const activeStyleName = App.layers.getActiveLayer()?.styleName || App.sketchStyles[0]?.name || 'Ink Pen';
            App.sketchStyles.forEach((s) => {
                const opt = document.createElement('option');
                opt.value = s.name;
                opt.textContent = s.name;
                if (s.name === activeStyleName) opt.selected = true;
                d.svgImportStyleSelect.appendChild(opt);
            });
        }
        if (d.svgImportPreserveFills) {
            d.svgImportPreserveFills.checked = true;
        }
        if (d.svgImportPreviewCheck) {
            d.svgImportPreviewCheck.checked = true;
        }

        if (App.ui?.openModal) {
            App.ui.openModal(d.svgImportModal, d.svgImportOverlay);
        } else if (d.svgImportModal) {
            d.svgImportModal.style.display = 'block';
            if (d.svgImportOverlay) d.svgImportOverlay.style.display = 'block';
        }
        if (d.svgImportConfirmBtn) d.svgImportConfirmBtn.focus();
    }

    function hideImportModal() {
        pendingImport = null;
        if (App.ui?.closeModal) {
            App.ui.closeModal(App.dom.svgImportModal, App.dom.svgImportOverlay);
        } else if (App.dom.svgImportModal) {
            App.dom.svgImportModal.style.display = 'none';
            if (App.dom.svgImportOverlay) App.dom.svgImportOverlay.style.display = 'none';
        }
    }

    function commitPendingImport() {
        if (!pendingImport) return false;
        const parsed = pendingImport;
        const d = App.dom;
        const state = App.state;

        const layerMode = d.svgImportLayerMode?.value || 'single';
        const autoWidth = d.svgImportAutoWidth ? d.svgImportAutoWidth.checked : true;
        const customWidth = parseInt(d.svgImportWidthSlider?.value || '4', 10) || 4;
        const styleName = d.svgImportStyleSelect?.value || App.layers.getActiveLayer()?.styleName || 'Ink Pen';
        const preserveFills = d.svgImportPreserveFills ? d.svgImportPreserveFills.checked : true;
        const switchToPreview = d.svgImportPreviewCheck ? d.svgImportPreviewCheck.checked : true;

        hideImportModal();
        if (App.ui?.isModalOpen?.(d.newCanvasModal)) {
            App.persistence.hideNewCanvasModal();
        }

        const fitted = fitStrokesToCanvas(parsed, {
            widthMode: autoWidth ? 'auto' : 'custom',
            customWidth,
            preserveFills
        });

        const toStrokeObj = (s) => {
            const obj = { points: s.points, color: s.color, size: s.size };
            if (s.closed) obj.closed = true;
            if (s.filled) {
                obj.filled = true;
                obj.fillColor = s.fillColor;
                obj.fillAlpha = s.fillAlpha;
                if (s.strokeHidden) obj.strokeHidden = true;
            }
            return obj;
        };

        // Group strokes into bucketed layers
        const buckets = new Map();
        if (layerMode === 'color') {
            for (const s of fitted) {
                const key = (s.filled && s.strokeHidden ? s.fillColor : s.color).toLowerCase();
                if (!buckets.has(key)) buckets.set(key, { name: `${parsed.sourceName} ${key.toUpperCase()}`, strokes: [] });
                buckets.get(key).strokes.push(toStrokeObj(s));
            }
        } else if (layerMode === 'group') {
            for (const s of fitted) {
                const key = s.groupLabel || 'SVG Layer';
                if (!buckets.has(key)) buckets.set(key, { name: key, strokes: [] });
                buckets.get(key).strokes.push(toStrokeObj(s));
            }
        } else {
            buckets.set('single', {
                name: parsed.sourceName,
                strokes: fitted.map(toStrokeObj)
            });
        }

        // Cap buckets at MAX_IMPORT_LAYERS by folding tail buckets into an "Other" layer
        let bucketList = Array.from(buckets.values());
        if (bucketList.length > MAX_IMPORT_LAYERS) {
            const head = bucketList.slice(0, MAX_IMPORT_LAYERS - 1);
            const overflowStrokes = [];
            bucketList.slice(MAX_IMPORT_LAYERS - 1).forEach((b) => overflowStrokes.push(...b.strokes));
            head.push({ name: `${parsed.sourceName} (More)`, strokes: overflowStrokes });
            bucketList = head;
        }

        const beforeState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId
        };

        // If the workspace only has a single untouched empty Layer 1, replace it cleanly; otherwise append above
        const replaceSingleEmpty = state.layers.length === 1
            && (!state.layers[0].layerHistory || state.layers[0].layerHistory.length === 0);
        if (replaceSingleEmpty) {
            state.layers = [];
        }

        const baseStyle = App.styleEditor?.buildLayerStyle
            ? App.styleEditor.buildLayerStyle(styleName)
            : null;

        let lastCreatedId = state.activeLayerId;
        bucketList.forEach((bucket, idx) => {
            const layer = App.layers.createLayer(bucket.name, styleName);
            if (baseStyle) layer.style = App.utils.deepCopy(baseStyle);
            layer.layerHistory = bucket.strokes;
            // Ensure unique id if multiple created in same millisecond
            layer.id = `layer_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
            state.layers.push(layer);
            lastCreatedId = layer.id;
        });

        state.activeLayerId = lastCreatedId;
        state.selectedLayerIds = [lastCreatedId];

        const afterState = {
            layers: App.utils.deepCopy(state.layers),
            activeLayerId: state.activeLayerId
        };
        App.history.saveLayerState('add_layer', lastCreatedId, beforeState, afterState);

        if (switchToPreview && !state.isStylePreviewMode && App.animation?.setStylePreviewMode) {
            App.animation.setStylePreviewMode(true);
        }
        App.layers.syncActiveLayerControls();
        App.layers.populateLayerList();
        App.renderer.updateCanvasView();
        App.ui.setControlsDisabled(false);
        App.exporter?.refreshExportButtonsAvailability?.();
        App.persistence?.scheduleAutosave?.();

        const totalImported = fitted.length;
        App.ui?.showToast?.(
            `Imported ${totalImported} path${totalImported === 1 ? '' : 's'} onto ${bucketList.length} layer${bucketList.length === 1 ? '' : 's'} — press Enter to boil!`,
            'success',
            3200
        );
        return true;
    }

    function importSvgText(svgText, sourceName = 'Clipboard SVG') {
        if (App.state.isAnimating) {
            App.ui?.showToast?.('Stop animation before importing an SVG.', 'amber', 2600);
            return false;
        }
        try {
            const parsed = parseSvgToRawStrokes(svgText, sourceName);
            openImportModal(parsed);
            return true;
        } catch (err) {
            console.error('SVG import error:', err);
            App.ui?.showToast?.(`SVG import failed: ${err.message || err}`, 'danger', 4000);
            return false;
        }
    }

    function importSvgFile(file) {
        if (!file) return;
        if (App.state.isAnimating) {
            App.ui?.showToast?.('Stop animation before importing an SVG.', 'amber', 2600);
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            importSvgText(String(e.target.result || ''), file.name || 'Imported SVG');
        };
        reader.onerror = () => {
            App.ui?.showToast?.(`Failed to read "${file.name}".`, 'danger', 3600);
        };
        reader.readAsText(file);
    }

    function triggerImportFile() {
        if (App.state.isAnimating) {
            App.ui?.showToast?.('Stop animation before importing an SVG.', 'amber', 2600);
            return;
        }
        if (App.dom.svgImportFileInput) {
            App.dom.svgImportFileInput.value = '';
            App.dom.svgImportFileInput.click();
        }
    }

    function bindEvents() {
        const d = App.dom;
        if (d.importSvgBtn) {
            d.importSvgBtn.addEventListener('click', triggerImportFile);
        }
        if (d.importSvgFromNewModalBtn) {
            d.importSvgFromNewModalBtn.addEventListener('click', triggerImportFile);
        }
        if (d.svgImportFileInput) {
            d.svgImportFileInput.addEventListener('change', (e) => {
                const file = e.target.files?.[0];
                if (file) importSvgFile(file);
                e.target.value = '';
            });
        }
        if (d.svgImportAutoWidth && d.svgImportWidthSlider) {
            d.svgImportAutoWidth.addEventListener('change', () => {
                d.svgImportWidthSlider.disabled = d.svgImportAutoWidth.checked;
            });
        }
        if (d.svgImportWidthSlider && d.svgImportWidthValue) {
            d.svgImportWidthSlider.addEventListener('input', () => {
                d.svgImportWidthValue.textContent = `${d.svgImportWidthSlider.value}px`;
            });
        }
        if (d.svgImportCancelBtn) {
            d.svgImportCancelBtn.addEventListener('click', hideImportModal);
        }
        if (d.svgImportOverlay) {
            d.svgImportOverlay.addEventListener('click', hideImportModal);
        }
        if (d.svgImportConfirmBtn) {
            d.svgImportConfirmBtn.addEventListener('click', commitPendingImport);
        }

        // Drag-and-drop .svg files onto the canvas stage
        const stage = d.canvasStage;
        if (stage) {
            let dragDepth = 0;
            const hasFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
            stage.addEventListener('dragenter', (e) => {
                if (!hasFileDrag(e) || App.state.isAnimating) return;
                e.preventDefault();
                dragDepth++;
                stage.classList.add('is-svg-dragover');
            });
            stage.addEventListener('dragover', (e) => {
                if (!hasFileDrag(e) || App.state.isAnimating) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
            });
            stage.addEventListener('dragleave', (e) => {
                if (!hasFileDrag(e)) return;
                dragDepth = Math.max(0, dragDepth - 1);
                if (dragDepth === 0) stage.classList.remove('is-svg-dragover');
            });
            stage.addEventListener('drop', (e) => {
                dragDepth = 0;
                stage.classList.remove('is-svg-dragover');
                if (!hasFileDrag(e) || App.state.isAnimating) return;
                const files = Array.from(e.dataTransfer.files || []);
                const svgFile = files.find((f) => /\.svg$/i.test(f.name) || f.type === 'image/svg+xml');
                if (!svgFile) return;
                e.preventDefault();
                importSvgFile(svgFile);
            });
        }

        // Paste raw <svg> markup or copied .svg files via Ctrl+V
        document.addEventListener('paste', (e) => {
            if (App.state.isAnimating) return;
            const activeEl = document.activeElement;
            if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
                return;
            }
            const cd = e.clipboardData;
            if (!cd) return;
            const pastedFile = Array.from(cd.files || []).find((f) => /\.svg$/i.test(f.name) || f.type === 'image/svg+xml');
            if (pastedFile) {
                e.preventDefault();
                importSvgFile(pastedFile);
                return;
            }
            const text = cd.getData('text/plain') || cd.getData('text/html') || '';
            const svgMatch = text.match(/<svg[\s\S]*<\/svg>/i);
            if (svgMatch) {
                e.preventDefault();
                importSvgText(svgMatch[0], 'Pasted SVG');
            }
        });
    }

    App.svgImport = {
        parseSvgToRawStrokes,
        fitStrokesToCanvas,
        importSvgText,
        importSvgFile,
        triggerImportFile,
        openImportModal,
        hideImportModal,
        commitPendingImport,
        bindEvents
    };
})(window.DrawApp = window.DrawApp || {});
