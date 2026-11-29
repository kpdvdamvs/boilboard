(function (App) {
    'use strict';

    let gifWorkerBlobUrlPromise = null;

    function getExportScope() {
        return App.dom.exportScopeSelect?.value || App.state.exportScope || 'visible';
    }

    function getExportFormat() {
        return App.dom.exportFormatSelect?.value || App.state.exportFormat || 'frames';
    }

    function notifyExportError(message) {
        if (App.ui?.showToast) {
            App.ui.showToast(message, 'danger', 3800);
        } else {
            console.error(message);
        }
    }

    function escapeXmlAttr(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function validateExportDuration(fps) {
        const raw = (App.dom.exportDurationInput?.value ?? '').trim();
        const duration = Number(raw);
        if (!raw || !Number.isFinite(duration) || !Number.isInteger(duration) || duration < 1 || duration > 60) {
            notifyExportError('Export duration must be a whole number from 1 to 60 seconds.');
            App.dom.exportDurationInput?.focus?.();
            return null;
        }
        const safeFps = Number(fps);
        if (!Number.isFinite(safeFps) || safeFps < 1 || safeFps > 60) {
            notifyExportError('Invalid animation FPS.');
            return null;
        }
        const totalFrames = duration * safeFps;
        if (!Number.isFinite(totalFrames) || totalFrames <= 0) {
            notifyExportError('Invalid duration or FPS.');
            return null;
        }
        return { duration, fps: safeFps, totalFrames };
    }

    function layerHasStrokes(layer) {
        return Boolean(
            layer
            && Array.isArray(layer.layerHistory)
            && layer.layerHistory.some((stroke) => stroke && Array.isArray(stroke.points) && stroke.points.length > 1)
        );
    }

    // Resolves the export jobs based on selected scope:
    // Each job = { label, filenamePart, layers, ignoreVisibility }
    function resolveExportJobs(scope = getExportScope()) {
        const layers = App.state.layers || [];
        if (scope === 'selected') {
            const active = App.layers.getActiveLayer();
            if (!layerHasStrokes(active)) return [];
            return [{
                label: active.name || 'Selected Layer',
                filenamePart: App.utils.sanitizeFilename(active.name || 'selected_layer'),
                layers: [active],
                ignoreVisibility: true
            }];
        }
        if (scope === 'all') {
            const drawable = layers.filter(layerHasStrokes);
            if (drawable.length === 0) return [];
            return [{
                label: 'All Layers',
                filenamePart: App.utils.sanitizeFilename(App.state.currentDrawingName),
                layers: drawable,
                ignoreVisibility: true
            }];
        }
        if (scope === 'split') {
            const drawableVisible = layers.filter((l) => l.isVisible && layerHasStrokes(l));
            const usedNames = new Set();
            return drawableVisible.map((layer, idx) => {
                let base = App.utils.sanitizeFilename(layer.name || `layer_${idx + 1}`);
                let unique = base;
                let suffix = 2;
                while (usedNames.has(unique.toLowerCase())) {
                    unique = `${base}_${suffix++}`;
                }
                usedNames.add(unique.toLowerCase());
                return {
                    label: layer.name || `Layer ${idx + 1}`,
                    filenamePart: unique,
                    layers: [layer],
                    ignoreVisibility: true
                };
            });
        }
        // Default: 'visible'
        const visibleDrawable = layers.filter((l) => l.isVisible && layerHasStrokes(l));
        if (visibleDrawable.length === 0) return [];
        return [{
            label: 'Visible Layers',
            filenamePart: App.utils.sanitizeFilename(App.state.currentDrawingName),
            layers: visibleDrawable,
            ignoreVisibility: false
        }];
    }

    function hasExportableContent(scope = getExportScope()) {
        return resolveExportJobs(scope).length > 0;
    }

    function setExportButtonsBusy(busy) {
        if (App.dom.exportBtn) App.dom.exportBtn.disabled = busy;
        if (App.dom.copySvgBtn) App.dom.copySvgBtn.disabled = busy;
        if (App.dom.exportFormatSelect) App.dom.exportFormatSelect.disabled = busy;
        if (App.dom.exportScopeSelect) App.dom.exportScopeSelect.disabled = busy;
    }

    function refreshExportButtonsAvailability() {
        const isLocked = App.state.isAnimating || !hasExportableContent();
        if (App.dom.exportBtn) App.dom.exportBtn.disabled = isLocked;
        if (App.dom.copySvgBtn) App.dom.copySvgBtn.disabled = isLocked;
        const fmt = getExportFormat();
        const isLoopOnly = fmt === 'spritesheet' || fmt === 'spritesheet-json' || fmt === 'apng' || fmt === 'svg';
        const isNoAlpha = fmt === 'mp4';
        if (App.dom.exportDurationInput) {
            App.dom.exportDurationInput.disabled = App.state.isAnimating || isLoopOnly;
            App.dom.exportDurationInput.title = isLoopOnly
                ? 'This format exports 1 exact seamless loop (controlled by Loop frames)'
                : 'Duration of exported animation (seconds)';
        }
        if (App.dom.exportTransparentBtn) {
            App.dom.exportTransparentBtn.disabled = App.state.isAnimating || isNoAlpha;
            App.dom.exportTransparentBtn.title = isNoAlpha
                ? 'MP4 (H.264) does not support transparency and always exports with solid canvas BG'
                : 'Toggle transparent background for exports (off = solid canvas BG)';
        }
    }

    function triggerDownload(blob, filename) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    }

    function createExportCanvas(width = App.dom.canvas.width, height = App.dom.canvas.height) {
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = width;
        exportCanvas.height = height;
        return { exportCanvas, exportCtx: exportCanvas.getContext('2d', { willReadFrequently: true }) };
    }

    // Prepares a transparent RGBA frame for 1-bit GIF transparency without chroma-key edge halos.
    function prepareTransparentGifFrame(ctx, keyR, keyG, keyB, alphaCutoff = 112) {
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (a < alphaCutoff) {
                data[i] = keyR;
                data[i + 1] = keyG;
                data[i + 2] = keyB;
                data[i + 3] = 255;
            } else {
                if (
                    Math.abs(data[i] - keyR) < 12 &&
                    Math.abs(data[i + 1] - keyG) < 12 &&
                    Math.abs(data[i + 2] - keyB) < 12
                ) {
                    data[i + 1] = keyG > 128 ? Math.max(0, keyG - 20) : Math.min(255, keyG + 20);
                }
                data[i + 3] = 255;
            }
        }
        ctx.putImageData(imgData, 0, 0);
    }

    function getGifWorkerBlobUrl() {
        if (!gifWorkerBlobUrlPromise) {
            if (typeof window.__GIF_WORKER_SOURCE__ === 'string' && window.__GIF_WORKER_SOURCE__.length > 0) {
                const blobUrl = URL.createObjectURL(
                    new Blob([window.__GIF_WORKER_SOURCE__], { type: 'application/javascript' })
                );
                gifWorkerBlobUrlPromise = Promise.resolve(blobUrl);
            } else {
                gifWorkerBlobUrlPromise = fetch(App.constants.GIF_WORKER_SCRIPT_URL)
                    .then((res) => {
                        if (!res.ok) throw new Error(`Failed to fetch gif.worker.js (HTTP ${res.status})`);
                        return res.blob();
                    })
                    .then((blob) => URL.createObjectURL(new Blob([blob], { type: 'application/javascript' })))
                    .catch((err) => {
                        gifWorkerBlobUrlPromise = null;
                        throw err;
                    });
            }
        }
        return gifWorkerBlobUrlPromise;
    }

    async function encodeVideoBlobForJob(job, totalFrames, fps, fillBg, format = 'webm', statusPrefix = '') {
        if (!Number.isFinite(totalFrames) || totalFrames <= 0 || !Number.isFinite(fps) || fps <= 0) {
            throw new Error('Invalid duration or FPS.');
        }
        // H.264 MP4 requires even width/height; pad by 1px if user created an odd custom canvas size
        const rawW = App.dom.canvas.width;
        const rawH = App.dom.canvas.height;
        const vidW = format === 'mp4' ? rawW + (rawW % 2) : rawW;
        const vidH = format === 'mp4' ? rawH + (rawH % 2) : rawH;
        const { exportCanvas, exportCtx } = createExportCanvas(vidW, vidH);
        const renderOpts = {
            fillBackground: format === 'mp4' ? true : fillBg,
            layers: job.layers,
            ignoreVisibility: job.ignoreVisibility
        };
        App.renderer.renderAnimationFrame(exportCtx, 0, renderOpts);

        const stream = exportCanvas.captureStream(fps);
        const videoTrack = stream.getVideoTracks()[0];
        const mimeCandidates = format === 'mp4'
            ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4']
            : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
        const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
        if (!mimeType) {
            throw new Error(format === 'mp4'
                ? 'MP4 recording is not supported in this browser. Try Chrome/Edge 126+ or Safari, or choose WebM.'
                : 'WebM recording is not supported in this browser.');
        }

        const recordedChunks = [];
        const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
        recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) recordedChunks.push(e.data);
        };
        const recordingStopped = new Promise((resolve, reject) => {
            recorder.onstop = resolve;
            recorder.onerror = (e) => reject(e.error || new Error('MediaRecorder error'));
        });

        recorder.start(200);
        if (videoTrack && typeof videoTrack.requestFrame === 'function') {
            videoTrack.requestFrame();
        }
        await new Promise((resolve) => {
            let frameCount = 0;
            const intervalId = setInterval(() => {
                App.renderer.renderAnimationFrame(exportCtx, frameCount, renderOpts);
                if (videoTrack && typeof videoTrack.requestFrame === 'function') {
                    videoTrack.requestFrame();
                }
                frameCount++;
                if (frameCount % 5 === 0 || frameCount === totalFrames) {
                    App.dom.exportStatusOverlay.textContent = `${statusPrefix}Recording frame ${frameCount} of ${totalFrames}...`;
                }
                if (frameCount >= totalFrames) {
                    clearInterval(intervalId);
                    resolve();
                }
            }, 1000 / fps);
        });

        recorder.stop();
        await recordingStopped;
        return new Blob(recordedChunks, { type: format === 'mp4' ? 'video/mp4' : 'video/webm' });
    }

    // --- Pure-JS Lossless APNG Muxer (24-bit RGBA + Full 8-bit Smooth Alpha) ---

    const CRC32_TABLE = (() => {
        const t = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
            }
            t[n] = c >>> 0;
        }
        return t;
    })();

    function crc32(bytes) {
        let c = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) {
            c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
        }
        return (c ^ 0xffffffff) >>> 0;
    }

    function makePngChunk(typeStr, dataBytes) {
        const len = dataBytes.length;
        const out = new Uint8Array(12 + len);
        const view = new DataView(out.buffer);
        view.setUint32(0, len, false);
        for (let i = 0; i < 4; i++) out[4 + i] = typeStr.charCodeAt(i);
        out.set(dataBytes, 8);
        const crc = crc32(out.subarray(4, 8 + len));
        view.setUint32(8 + len, crc, false);
        return out;
    }

    function parsePngChunks(buffer) {
        const bytes = new Uint8Array(buffer);
        const view = new DataView(buffer);
        let offset = 8; // skip PNG signature
        let ihdr = null;
        const idatParts = [];
        while (offset + 12 <= bytes.length) {
            const len = view.getUint32(offset, false);
            const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
            const data = bytes.subarray(offset + 8, offset + 8 + len);
            if (type === 'IHDR') ihdr = new Uint8Array(data);
            else if (type === 'IDAT') idatParts.push(data);
            else if (type === 'IEND') break;
            offset += 12 + len;
        }
        const totalIdat = idatParts.reduce((s, p) => s + p.length, 0);
        const idat = new Uint8Array(totalIdat);
        let pos = 0;
        for (const p of idatParts) {
            idat.set(p, pos);
            pos += p.length;
        }
        return { ihdr, idat };
    }

    function buildApngFromPngBuffers(pngBuffers, width, height, fps) {
        if (!pngBuffers || pngBuffers.length === 0) throw new Error('No frames to mux into APNG.');
        const parsed = pngBuffers.map(parsePngChunks);
        const PNG_SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
        const parts = [PNG_SIG];

        parts.push(makePngChunk('IHDR', parsed[0].ihdr));

        // acTL: num_frames, num_plays (0 = infinite)
        const actl = new Uint8Array(8);
        const actlView = new DataView(actl.buffer);
        actlView.setUint32(0, parsed.length, false);
        actlView.setUint32(4, 0, false);
        parts.push(makePngChunk('acTL', actl));

        let seq = 0;
        const delayDen = Math.max(1, Math.min(65535, Math.round(fps || 6)));
        const makeFctl = () => {
            const fctl = new Uint8Array(26);
            const v = new DataView(fctl.buffer);
            v.setUint32(0, seq++, false);
            v.setUint32(4, width, false);
            v.setUint32(8, height, false);
            v.setUint32(12, 0, false); // x_offset
            v.setUint32(16, 0, false); // y_offset
            v.setUint16(20, 1, false); // delay_num
            v.setUint16(22, delayDen, false); // delay_den
            fctl[24] = 1; // APNG_DISPOSE_OP_BACKGROUND (clears frame so alpha never ghosts)
            fctl[25] = 0; // APNG_BLEND_OP_SOURCE
            return makePngChunk('fcTL', fctl);
        };

        for (let i = 0; i < parsed.length; i++) {
            parts.push(makeFctl());
            if (i === 0) {
                parts.push(makePngChunk('IDAT', parsed[i].idat));
            } else {
                const fdat = new Uint8Array(4 + parsed[i].idat.length);
                new DataView(fdat.buffer).setUint32(0, seq++, false);
                fdat.set(parsed[i].idat, 4);
                parts.push(makePngChunk('fdAT', fdat));
            }
        }

        parts.push(makePngChunk('IEND', new Uint8Array(0)));
        return new Blob(parts, { type: 'image/apng' });
    }

    function dataUrlToArrayBuffer(dataUrl) {
        const base64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes.buffer;
    }

    async function encodeApngBlobForJob(job, fillBg, fps, statusPrefix = '') {
        const loopCount = Math.max(1, App.state.loopFrames || 4);
        const { exportCanvas, exportCtx } = createExportCanvas();
        const renderOpts = {
            fillBackground: fillBg,
            layers: job.layers,
            ignoreVisibility: job.ignoreVisibility
        };
        const pngBuffers = [];
        for (let i = 0; i < loopCount; i++) {
            App.dom.exportStatusOverlay.textContent = `${statusPrefix}Rendering APNG frame ${i + 1} of ${loopCount}...`;
            await new Promise((resolve) => setTimeout(resolve, 0));
            App.renderer.renderAnimationFrame(exportCtx, i, renderOpts);
            pngBuffers.push(dataUrlToArrayBuffer(exportCanvas.toDataURL('image/png')));
        }
        return buildApngFromPngBuffers(pngBuffers, exportCanvas.width, exportCanvas.height, fps);
    }

    // --- True Vector Animated SVG Recorder (Optimized Path-Batching Canvas2D Proxy + CSS @keyframes) ---

    const SVG_SIZE_WARN_BYTES = 2 * 1024 * 1024;

    function formatByteSize(bytes) {
        if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
        if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
        return `${bytes} B`;
    }

    function createSvgRecordingContext(width, height) {
        let pixelGrid = 1;
        const fmt = (n) => {
            const snapped = pixelGrid > 1 ? Math.round(n / pixelGrid) * pixelGrid : n;
            const r = Math.round(snapped * 10) / 10;
            if (Object.is(r, -0) || r === 0) return '0';
            const s = String(r);
            return s.startsWith('0.') ? s.slice(1) : (s.startsWith('-0.') ? '-' + s.slice(2) : s);
        };
        const fmtAlpha = (n) => {
            const r = Math.round(n * 100) / 100;
            if (r <= 0) return '0';
            if (r >= 1) return '1';
            const s = String(r);
            return s.startsWith('0.') ? s.slice(1) : s;
        };
        const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
        const stateStack = [];
        const defs = new Map();
        let elements = [];
        let pathCmds = [];
        let pendingBatch = null;
        let speckBuckets = null;
        let clipCounter = 0;

        const flushSpecks = () => {
            if (!speckBuckets || speckBuckets.size === 0) return;
            for (const { attrs, dParts } of speckBuckets.values()) {
                elements.push(`<path d="${dParts.join('')}"${attrs}/>`);
            }
            speckBuckets.clear();
        };

        const flushBatch = () => {
            flushSpecks();
            if (!pendingBatch) return;
            elements.push(`<path d="${pendingBatch.dParts.join('')}"${pendingBatch.attrs}/>`);
            pendingBatch = null;
        };

        const appendSpeck = (color, alphaVal, filt, dStr) => {
            if (pendingBatch) {
                elements.push(`<path d="${pendingBatch.dParts.join('')}"${pendingBatch.attrs}/>`);
                pendingBatch = null;
            }
            if (!speckBuckets) speckBuckets = new Map();
            // Quantize micro-speck opacity into 0.12 steps so thousands of grain/stipple specks merge cleanly
            const qAlpha = Math.max(0.08, Math.min(1, Math.round(alphaVal * 8) / 8));
            const opStr = qAlpha < 0.999 ? fmtAlpha(qAlpha) : '';
            const opAttr = opStr ? ` fill-opacity="${opStr}"` : '';
            const key = `${color}|${opStr}|${filt}`;
            let bucket = speckBuckets.get(key);
            if (!bucket) {
                bucket = { attrs: ` fill="${color}"${opAttr}${filt}`, dParts: [] };
                speckBuckets.set(key, bucket);
            }
            bucket.dParts.push(dStr);
        };

        const appendToBatch = (key, attrs, dStr) => {
            if (!dStr) return;
            flushSpecks();
            if (pendingBatch && pendingBatch.key === key) {
                pendingBatch.dParts.push(dStr);
                return;
            }
            if (pendingBatch) {
                elements.push(`<path d="${pendingBatch.dParts.join('')}"${pendingBatch.attrs}/>`);
            }
            pendingBatch = { key, attrs, dParts: [dStr] };
        };

        const ctx = {
            canvas: { width, height },
            fillStyle: '#000000',
            strokeStyle: '#000000',
            lineWidth: 1,
            lineCap: 'round',
            lineJoin: 'round',
            globalAlpha: 1,
            globalCompositeOperation: 'source-over',
            shadowBlur: 0,
            shadowColor: 'transparent',

            save() {
                stateStack.push({
                    fillStyle: this.fillStyle,
                    strokeStyle: this.strokeStyle,
                    lineWidth: this.lineWidth,
                    lineCap: this.lineCap,
                    lineJoin: this.lineJoin,
                    globalAlpha: this.globalAlpha,
                    shadowBlur: this.shadowBlur,
                    shadowColor: this.shadowColor,
                    hasClip: false
                });
            },
            restore() {
                const prev = stateStack.pop();
                if (prev) {
                    if (prev.hasClip) {
                        flushBatch();
                        elements.push('</g>');
                    }
                    this.fillStyle = prev.fillStyle;
                    this.strokeStyle = prev.strokeStyle;
                    this.lineWidth = prev.lineWidth;
                    this.lineCap = prev.lineCap;
                    this.lineJoin = prev.lineJoin;
                    this.globalAlpha = prev.globalAlpha;
                    this.shadowBlur = prev.shadowBlur;
                    this.shadowColor = prev.shadowColor;
                }
            },
            clip(fillRule = 'nonzero') {
                if (pathCmds.length === 0) return;
                flushBatch();
                const clipId = `cp_${++clipCounter}`;
                const ruleAttr = fillRule === 'evenodd' ? ' clip-rule="evenodd"' : '';
                defs.set(clipId, `<clipPath id="${clipId}"><path d="${pathCmds.join('')}"${ruleAttr}/></clipPath>`);
                elements.push(`<g clip-path="url(#${clipId})">`);
                if (stateStack.length > 0) {
                    stateStack[stateStack.length - 1].hasClip = true;
                }
            },
            beginLayerGroup(opacity = 1, transformStr = '', blendMode = 'source-over', layerStyle = null) {
                flushBatch();
                const attrs = [];
                if (typeof opacity === 'number' && opacity < 0.99) {
                    attrs.push(`opacity="${fmtAlpha(opacity)}"`);
                }
                if (transformStr) {
                    attrs.push(`transform="${esc(transformStr)}"`);
                }
                if (blendMode && blendMode !== 'source-over') {
                    attrs.push(`style="mix-blend-mode:${esc(blendMode)}"`);
                }
                const nextPix = (layerStyle && (layerStyle.pixelSize ?? 1) > 1) ? Math.max(1, Math.round(layerStyle.pixelSize)) : 1;
                pixelGrid = nextPix;
                if (pixelGrid > 1) {
                    attrs.push('shape-rendering="crispEdges"');
                }
                if (layerStyle) {
                    const rimW = Math.max(0, Math.min(24, Math.round(layerStyle.cutoutWidth ?? 0)));
                    const sx = Math.round(layerStyle.shadowX ?? 0);
                    const sy = Math.round(layerStyle.shadowY ?? 0);
                    const sBlur = Math.max(0, Math.round(layerStyle.shadowBlur ?? 0));
                    const sAlpha = Math.max(0, Math.min(1, Number(layerStyle.shadowAlpha ?? 0.35)));
                    const hasShadow = sAlpha > 0.01 && (sBlur > 0 || sx !== 0 || sy !== 0);
                    if (rimW > 0 || hasShadow) {
                        const rimCol = String(layerStyle.cutoutColor || '#ffffff').toLowerCase();
                        const shadCol = String(layerStyle.shadowColor || '#000000').toLowerCase();
                        const fKey = `lf_${rimW}_${rimCol.slice(1)}_${sx}_${sy}_${sBlur}_${shadCol.slice(1)}_${Math.round(sAlpha * 100)}`.replace(/-/g, 'm');
                        if (!defs.has(fKey)) {
                            const steps = [];
                            if (rimW > 0) {
                                steps.push(`<feMorphology in="SourceAlpha" operator="dilate" radius="${rimW}" result="rimMask"/>`);
                                steps.push(`<feFlood flood-color="${esc(rimCol)}" flood-opacity="1" result="rimFlood"/>`);
                                steps.push(`<feComposite in="rimFlood" in2="rimMask" operator="in" result="rimOut"/>`);
                            }
                            if (hasShadow) {
                                const srcRef = rimW > 0 ? 'rimOut' : 'SourceGraphic';
                                steps.push(`<feDropShadow in="${srcRef}" dx="${sx}" dy="${sy}" stdDeviation="${fmt(sBlur * 0.5)}" flood-color="${esc(shadCol)}" flood-opacity="${fmtAlpha(sAlpha)}" result="shadOut"/>`);
                                if (rimW > 0) {
                                    steps.push('<feMerge><feMergeNode in="shadOut"/><feMergeNode in="rimOut"/><feMergeNode in="SourceGraphic"/></feMerge>');
                                } else {
                                    steps.push('<feMerge><feMergeNode in="shadOut"/><feMergeNode in="SourceGraphic"/></feMerge>');
                                }
                            } else {
                                steps.push('<feMerge><feMergeNode in="rimOut"/><feMergeNode in="SourceGraphic"/></feMerge>');
                            }
                            defs.set(fKey, `<filter id="${fKey}" x="-25%" y="-25%" width="150%" height="150%">${steps.join('')}</filter>`);
                        }
                        attrs.push(`filter="url(#${fKey})"`);
                    }
                }
                elements.push(attrs.length > 0 ? `<g ${attrs.join(' ')}>` : '<g>');
            },
            endLayerGroup() {
                flushBatch();
                pixelGrid = 1;
                elements.push('</g>');
            },
            clearRect() {},
            fillRect(x, y, w, h) {
                const a = Math.max(0, Math.min(1, this.globalAlpha));
                if (a <= 0.002 || w <= 0 || h <= 0) return;
                const filt = this._getFilterAttr();
                const color = esc(this.fillStyle);
                const fw = fmt(w);
                const fh = fmt(h);
                appendSpeck(color, a, filt, `M${fmt(x)} ${fmt(y)}h${fw}v${fh}h-${fw}Z`);
            },
            beginPath() {
                pathCmds = [];
            },
            moveTo(x, y) {
                pathCmds.push(`M${fmt(x)} ${fmt(y)}`);
            },
            lineTo(x, y) {
                pathCmds.push(`L${fmt(x)} ${fmt(y)}`);
            },
            quadraticCurveTo(cpx, cpy, x, y) {
                pathCmds.push(`Q${fmt(cpx)} ${fmt(cpy)} ${fmt(x)} ${fmt(y)}`);
            },
            closePath() {
                pathCmds.push('Z');
            },
            rect(x, y, w, h) {
                const fw = fmt(w);
                const fh = fmt(h);
                pathCmds.push(`M${fmt(x)} ${fmt(y)}h${fw}v${fh}h-${fw}Z`);
            },
            arc(x, y, r) {
                const rSafe = Math.max(0.1, r);
                const rs = fmt(rSafe);
                const ys = fmt(y);
                pathCmds.push(`M${fmt(x - rSafe)} ${ys}A${rs} ${rs} 0 1 0 ${fmt(x + rSafe)} ${ys}A${rs} ${rs} 0 1 0 ${fmt(x - rSafe)} ${ys}Z`);
            },
            ellipse(x, y, rx, ry, rot = 0) {
                const rxs = Math.max(0.1, rx);
                const rys = Math.max(0.1, ry);
                const cos = Math.cos(rot);
                const sin = Math.sin(rot);
                const x1 = x - rxs * cos;
                const y1 = y - rxs * sin;
                const x2 = x + rxs * cos;
                const y2 = y + rxs * sin;
                const deg = fmt((rot * 180) / Math.PI);
                const rxStr = fmt(rxs);
                const ryStr = fmt(rys);
                const x1s = fmt(x1);
                const y1s = fmt(y1);
                pathCmds.push(`M${x1s} ${y1s}A${rxStr} ${ryStr} ${deg} 1 0 ${fmt(x2)} ${fmt(y2)}A${rxStr} ${ryStr} ${deg} 1 0 ${x1s} ${y1s}Z`);
            },
            _getFilterAttr() {
                if (!this.shadowBlur || this.shadowBlur < 0.5 || !this.shadowColor || this.shadowColor === 'transparent') return '';
                const stdDev = fmt(this.shadowBlur * 0.45);
                const id = `sb_${String(stdDev).replace('.', '_')}`;
                if (!defs.has(id)) {
                    defs.set(id, `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${stdDev}"/></filter>`);
                }
                return ` filter="url(#${id})"`;
            },
            stroke() {
                if (pathCmds.length === 0) return;
                const a = Math.max(0, Math.min(1, this.globalAlpha));
                if (a <= 0.002) return;
                const opStr = a < 0.999 ? fmtAlpha(a) : '';
                const opAttr = opStr ? ` stroke-opacity="${opStr}"` : '';
                const capAttr = this.lineCap && this.lineCap !== 'butt' ? ` stroke-linecap="${esc(this.lineCap)}"` : '';
                const joinAttr = this.lineJoin && this.lineJoin !== 'miter' ? ` stroke-linejoin="${esc(this.lineJoin)}"` : '';
                const filt = this._getFilterAttr();
                const color = esc(this.strokeStyle);
                const lw = fmt(this.lineWidth);
                const key = `S|${color}|${lw}|${capAttr}|${joinAttr}|${opStr}|${filt}`;
                const attrs = ` fill="none" stroke="${color}" stroke-width="${lw}"${capAttr}${joinAttr}${opAttr}${filt}`;
                appendToBatch(key, attrs, pathCmds.join(''));
            },
            fill(fillRule = 'nonzero') {
                if (pathCmds.length === 0) return;
                const a = Math.max(0, Math.min(1, this.globalAlpha));
                if (a <= 0.002) return;
                const filt = this._getFilterAttr();
                const color = esc(this.fillStyle);
                // Small single-primitive dot/bloom fills (stipple, splatter, watercolor blooms) bucket by quantized opacity
                if (fillRule !== 'evenodd' && pathCmds.length === 1 && pathCmds[0].includes('A')) {
                    appendSpeck(color, a, filt, pathCmds[0]);
                    return;
                }
                const opStr = a < 0.999 ? fmtAlpha(a) : '';
                const opAttr = opStr ? ` fill-opacity="${opStr}"` : '';
                const ruleAttr = fillRule === 'evenodd' ? ' fill-rule="evenodd"' : '';
                const key = `F|${color}|${opStr}|${ruleAttr}|${filt}`;
                const attrs = ` fill="${color}"${opAttr}${ruleAttr}${filt}`;
                appendToBatch(key, attrs, pathCmds.join(''));
            },
            resetFrame() {
                pendingBatch = null;
                if (speckBuckets) speckBuckets.clear();
                elements = [];
                pathCmds = [];
                stateStack.length = 0;
                this.globalAlpha = 1;
                this.shadowBlur = 0;
                this.shadowColor = 'transparent';
            },
            getFrameMarkup() {
                flushBatch();
                return elements.join('');
            },
            getDefsMarkup() {
                return defs.size > 0 ? `<defs>${Array.from(defs.values()).join('')}</defs>` : '';
            }
        };
        return ctx;
    }

    function renderAnimatedSvgMarkupForJob(job, fillBg, fps, options = null) {
        const w = App.dom.canvas.width;
        const h = App.dom.canvas.height;
        const loopCount = Math.max(1, App.state.loopFrames || 4);
        const prefix = (options && options.classPrefix) || 'bf';
        const inlineEmbed = Boolean(options && options.inlineEmbed);
        const svgCtx = createSvgRecordingContext(w, h);
        const frameGroups = [];
        const renderOpts = {
            fillBackground: false,
            layers: job.layers,
            ignoreVisibility: job.ignoreVisibility,
            noOffscreenScratch: true
        };

        for (let i = 0; i < loopCount; i++) {
            svgCtx.resetFrame();
            App.renderer.renderAnimationFrame(svgCtx, i, renderOpts);
            frameGroups.push(`<g class="${prefix} ${prefix}-${i}">${svgCtx.getFrameMarkup()}</g>`);
        }

        const totalSec = Number((loopCount / Math.max(1, fps || 6)).toFixed(4));
        const pctPerFrame = 100 / loopCount;
        let css = '';
        if (loopCount > 1) {
            const rules = [`.${prefix}{visibility:hidden;}`];
            for (let i = 0; i < loopCount; i++) {
                const start = Number((i * pctPerFrame).toFixed(3));
                const end = Number(((i + 1) * pctPerFrame).toFixed(3));
                rules.push(`.${prefix}-${i}{animation:${prefix}k${i} ${totalSec}s steps(1,end) infinite;}`);
                if (i === 0) {
                    rules.push(`@keyframes ${prefix}k0{0%{visibility:visible}${end}%,100%{visibility:hidden}}`);
                } else if (i === loopCount - 1) {
                    rules.push(`@keyframes ${prefix}k${i}{0%{visibility:hidden}${start}%,100%{visibility:visible}}`);
                } else {
                    rules.push(`@keyframes ${prefix}k${i}{0%{visibility:hidden}${start}%{visibility:visible}${end}%,100%{visibility:hidden}}`);
                }
            }
            css = `<style>${rules.join('')}</style>`;
        }

        const rawBg = String(App.state.currentBackgroundColor || '#8f8f8f').trim();
        const safeBg = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(rawBg) ? rawBg : '#8f8f8f';
        const bgRect = fillBg
            ? `<rect width="${w}" height="${h}" fill="${escapeXmlAttr(safeBg)}"/>`
            : '';

        let texDefs = '';
        let texOverlay = '';
        const texCfg = App.state.canvasTexture;
        if (texCfg && texCfg.type && texCfg.type !== 'none' && (texCfg.intensity ?? 0) > 0) {
            const texAlpha = Number((((texCfg.intensity ?? 35) / 100) * 0.48).toFixed(2));
            const patId = `${prefix}_tex`;
            if (texCfg.type === 'scanlines') {
                texDefs = `<pattern id="${patId}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="#050810" fill-opacity="0.45"/></pattern>`;
            } else if (texCfg.type === 'newsprint') {
                texDefs = `<pattern id="${patId}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="0.9" fill="#2a241e" fill-opacity="0.22"/><circle cx="4.5" cy="4.5" r="0.8" fill="#2a241e" fill-opacity="0.18"/></pattern>`;
            } else {
                texDefs = `<pattern id="${patId}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M2 5L14 9M10 18L22 14M4 20L12 3" stroke="#5a4834" stroke-width="0.6" stroke-opacity="0.2" fill="none"/></pattern>`;
            }
            if (fillBg) {
                texOverlay = `<rect width="${w}" height="${h}" fill="url(#${patId})" fill-opacity="${texAlpha}" pointer-events="none"/>`;
            } else {
                const maskId = `${prefix}_tmask`;
                texDefs += `<mask id="${maskId}" style="mask-type:alpha">${frameGroups.join('')}</mask>`;
                texOverlay = `<rect width="${w}" height="${h}" fill="url(#${patId})" fill-opacity="${texAlpha}" mask="url(#${maskId})" pointer-events="none"/>`;
            }
        }

        const mergedDefs = (svgCtx.getDefsMarkup() || texDefs)
            ? svgCtx.getDefsMarkup().replace('</defs>', `${texDefs}</defs>`) || `<defs>${texDefs}</defs>`
            : '';
        const prolog = inlineEmbed ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n';
        return `${prolog}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="isolation:isolate">`
            + `${css}${mergedDefs}${bgRect}${frameGroups.join('')}${texOverlay}</svg>`;
    }

    function renderAnimatedSvgBlobForJob(job, fillBg, fps, options = null) {
        const svgText = renderAnimatedSvgMarkupForJob(job, fillBg, fps, options);
        return new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    }

    async function encodeGifBlobForJob(job, totalFrames, fps, wantsTransparent, workerScriptUrl, statusPrefix = '') {
        if (!Number.isFinite(totalFrames) || totalFrames <= 0 || !Number.isFinite(fps) || fps <= 0) {
            throw new Error('Invalid duration or FPS.');
        }
        const { exportCtx } = createExportCanvas();
        const GIF_KEY_R = 1;
        const GIF_KEY_G = 254;
        const GIF_KEY_B = 2;
        const gifOptions = {
            workers: 2,
            quality: wantsTransparent ? 4 : 10,
            width: App.dom.canvas.width,
            height: App.dom.canvas.height,
            workerScript: workerScriptUrl
        };
        if (wantsTransparent) {
            gifOptions.transparent = (GIF_KEY_R << 16) | (GIF_KEY_G << 8) | GIF_KEY_B;
        }
        const gif = new GIF(gifOptions);
        const renderOpts = {
            fillBackground: !wantsTransparent,
            layers: job.layers,
            ignoreVisibility: job.ignoreVisibility
        };

        for (let i = 0; i < totalFrames; i++) {
            if (i % 10 === 0 || i === totalFrames - 1) {
                App.dom.exportStatusOverlay.textContent = `${statusPrefix}Rendering frame ${i + 1} of ${totalFrames}...`;
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
            App.renderer.renderAnimationFrame(exportCtx, i, renderOpts);
            if (wantsTransparent) {
                prepareTransparentGifFrame(exportCtx, GIF_KEY_R, GIF_KEY_G, GIF_KEY_B);
            }
            gif.addFrame(exportCtx, { copy: true, delay: 1000 / fps });
        }

        App.dom.exportStatusOverlay.textContent = `${statusPrefix}Encoding GIF...`;
        return new Promise((resolve, reject) => {
            let settled = false;
            let watchdogId = null;
            const cleanupWorkers = () => {
                if (watchdogId) {
                    clearTimeout(watchdogId);
                    watchdogId = null;
                }
                const allWorkers = [
                    ...(Array.isArray(gif.activeWorkers) ? gif.activeWorkers : []),
                    ...(Array.isArray(gif.freeWorkers) ? gif.freeWorkers : [])
                ];
                allWorkers.forEach((w) => {
                    try { w.terminate(); } catch {}
                });
            };
            const fail = (err) => {
                if (settled) return;
                settled = true;
                cleanupWorkers();
                try { gif.abort(); } catch {}
                reject(err instanceof Error ? err : new Error(String(err || 'GIF worker error')));
            };
            const armWatchdog = () => {
                if (watchdogId) clearTimeout(watchdogId);
                watchdogId = setTimeout(() => {
                    fail(new Error('GIF encoding timed out — encoder worker stopped responding.'));
                }, 45000);
            };
            const attachWorkerGuards = () => {
                const allWorkers = [
                    ...(Array.isArray(gif.activeWorkers) ? gif.activeWorkers : []),
                    ...(Array.isArray(gif.freeWorkers) ? gif.freeWorkers : [])
                ];
                allWorkers.forEach((w) => {
                    if (!w || w.__boilGuarded) return;
                    w.__boilGuarded = true;
                    w.addEventListener('error', (ev) => {
                        ev?.preventDefault?.();
                        fail(new Error(ev?.message || 'GIF encoder worker crashed.'));
                    });
                    w.addEventListener('messageerror', () => {
                        fail(new Error('GIF encoder worker message error.'));
                    });
                });
            };
            if (typeof gif.spawnWorkers === 'function') {
                const origSpawn = gif.spawnWorkers.bind(gif);
                gif.spawnWorkers = function (...args) {
                    const count = origSpawn(...args);
                    attachWorkerGuards();
                    return count;
                };
            }

            gif.on('finished', (blob) => {
                if (settled) return;
                settled = true;
                cleanupWorkers();
                resolve(blob);
            });
            gif.on('abort', () => fail(new Error('GIF rendering aborted')));
            gif.on('progress', (p) => {
                armWatchdog();
                App.dom.exportStatusOverlay.textContent = `${statusPrefix}Encoding GIF... ${Math.round(p * 100)}%`;
            });
            armWatchdog();
            try {
                gif.render();
                attachWorkerGuards();
            } catch (err) {
                fail(err);
            }
        });
    }

    function renderSpriteSheetBlobForJob(job, fillBg) {
        const loopCount = Math.max(1, App.state.loopFrames || 4);
        const fw = App.dom.canvas.width;
        const fh = App.dom.canvas.height;
        const { exportCanvas: frameCanvas, exportCtx: frameCtx } = createExportCanvas(fw, fh);
        const { exportCanvas: sheetCanvas, exportCtx: sheetCtx } = createExportCanvas(fw * loopCount, fh);
        const renderOpts = {
            fillBackground: fillBg,
            layers: job.layers,
            ignoreVisibility: job.ignoreVisibility
        };

        for (let i = 0; i < loopCount; i++) {
            App.renderer.renderAnimationFrame(frameCtx, i, renderOpts);
            sheetCtx.drawImage(frameCanvas, i * fw, 0);
        }
        return new Promise((resolve) => {
            sheetCanvas.toBlob((blob) => resolve(blob), 'image/png');
        });
    }

    async function handleExportFrames(scope = getExportScope()) {
        if (typeof JSZip === 'undefined') {
            notifyExportError('JSZip library not loaded. Make sure lib/jszip.min.js is available.');
            return;
        }
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }

        const timing = validateExportDuration(App.state.currentAnimationFPS);
        if (!timing) return;
        const { totalFrames } = timing;

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const isSplit = scope === 'split';
        const suffix = scope === 'selected' ? `_${jobs[0].filenamePart}` : (isSplit ? '_layers' : '');
        const zipFilename = `${safeName}${suffix}_frames.zip`;
        const { exportStatusOverlay } = App.dom;

        exportStatusOverlay.textContent = 'Preparing export...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const zip = new JSZip();
        const { exportCanvas, exportCtx } = createExportCanvas();
        const fillBg = !App.state.exportTransparentBg;

        try {
            await new Promise((resolve) => setTimeout(resolve, 40));
            for (let j = 0; j < jobs.length; j++) {
                const job = jobs[j];
                const folderName = isSplit ? job.filenamePart : `${safeName}${suffix}_frames`;
                const frameFolder = zip.folder(folderName);
                const prefix = isSplit ? `[${j + 1}/${jobs.length} ${job.label}] ` : '';

                for (let i = 0; i < totalFrames; i++) {
                    if (i % 10 === 0 || i === totalFrames - 1) {
                        exportStatusOverlay.textContent = `${prefix}Exporting frame ${i + 1} of ${totalFrames}...`;
                        await new Promise((resolve) => setTimeout(resolve, 0));
                    }
                    App.renderer.renderAnimationFrame(exportCtx, i, {
                        fillBackground: fillBg,
                        layers: job.layers,
                        ignoreVisibility: job.ignoreVisibility
                    });
                    const dataURL = exportCanvas.toDataURL('image/png');
                    const base64Data = dataURL.substring(dataURL.indexOf(',') + 1);
                    frameFolder.file(`frame_${String(i + 1).padStart(5, '0')}.png`, base64Data, { base64: true });
                }
            }

            exportStatusOverlay.textContent = 'Generating Zip file...';
            await new Promise((resolve) => setTimeout(resolve, 40));
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            triggerDownload(zipBlob, zipFilename);
        } catch (error) {
            console.error('Export failed:', error);
            notifyExportError(`Export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportVideo(scope = getExportScope(), format = 'webm') {
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }
        if (typeof MediaRecorder === 'undefined' || !App.dom.canvas.captureStream) {
            notifyExportError('Video export is not supported in this browser. Try PNG Frames instead.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Split by Layer export.');
            return;
        }

        const timing = validateExportDuration(App.state.currentAnimationFPS);
        if (!timing) return;
        const { fps, totalFrames } = timing;

        const ext = format === 'mp4' ? 'mp4' : 'webm';
        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = `Preparing ${ext.toUpperCase()} export...`;
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const fillBg = format === 'mp4' ? true : !App.state.exportTransparentBg;

        try {
            await new Promise((resolve) => setTimeout(resolve, 40));
            if (isSplit) {
                const zip = new JSZip();
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    const prefix = `[${j + 1}/${jobs.length} ${job.label}] `;
                    const blob = await encodeVideoBlobForJob(job, totalFrames, fps, fillBg, format, prefix);
                    zip.file(`${job.filenamePart}.${ext}`, blob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_${ext}.zip`);
            } else {
                const job = jobs[0];
                const blob = await encodeVideoBlobForJob(job, totalFrames, fps, fillBg, format);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}.${ext}` : `${safeName}.${ext}`;
                triggerDownload(blob, fileName);
            }
        } catch (error) {
            console.error(`${ext.toUpperCase()} export failed:`, error);
            notifyExportError(`${ext.toUpperCase()} export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportMp4(scope = getExportScope()) {
        return handleExportVideo(scope, 'mp4');
    }

    async function handleExportApng(scope = getExportScope()) {
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Split by Layer export.');
            return;
        }

        const fps = App.state.currentAnimationFPS;
        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = 'Preparing APNG export...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const fillBg = !App.state.exportTransparentBg;

        try {
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (isSplit) {
                const zip = new JSZip();
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    const prefix = `[${j + 1}/${jobs.length} ${job.label}] `;
                    const blob = await encodeApngBlobForJob(job, fillBg, fps, prefix);
                    zip.file(`${job.filenamePart}_apng.png`, blob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_apng.zip`);
            } else {
                const job = jobs[0];
                const blob = await encodeApngBlobForJob(job, fillBg, fps);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}_apng.png` : `${safeName}_apng.png`;
                triggerDownload(blob, fileName);
            }
        } catch (error) {
            console.error('APNG export failed:', error);
            notifyExportError(`APNG export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportSvg(scope = getExportScope()) {
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Split by Layer export.');
            return;
        }

        const fps = App.state.currentAnimationFPS;
        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = 'Building animated SVG...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const fillBg = !App.state.exportTransparentBg;

        try {
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (isSplit) {
                const zip = new JSZip();
                let totalBytes = 0;
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    exportStatusOverlay.textContent = `Building SVG ${j + 1}/${jobs.length} (${job.label})...`;
                    await new Promise((resolve) => setTimeout(resolve, 0));
                    const blob = renderAnimatedSvgBlobForJob(job, fillBg, fps);
                    totalBytes += blob.size;
                    zip.file(`${job.filenamePart}.svg`, blob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_svg.zip`);
                if (totalBytes > SVG_SIZE_WARN_BYTES) {
                    App.ui?.showToast?.(`Exported SVGs (${formatByteSize(totalBytes)} total) — high grain/stipple creates large SVGs; try APNG or WebM for web.`, 'amber', 4800);
                } else {
                    App.ui?.showToast?.(`Exported ${jobs.length} SVGs (${formatByteSize(totalBytes)} total)`, 'success');
                }
            } else {
                const job = jobs[0];
                const blob = renderAnimatedSvgBlobForJob(job, fillBg, fps);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}.svg` : `${safeName}.svg`;
                triggerDownload(blob, fileName);
                if (blob.size > SVG_SIZE_WARN_BYTES) {
                    App.ui?.showToast?.(`Exported SVG (${formatByteSize(blob.size)}) — heavy grain/stipple makes large SVGs; try APNG or WebM for smaller files.`, 'amber', 4800);
                } else {
                    App.ui?.showToast?.(`Exported SVG (${formatByteSize(blob.size)})`, 'success');
                }
            }
        } catch (error) {
            console.error('SVG export failed:', error);
            notifyExportError(`SVG export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportGif(scope = getExportScope()) {
        if (typeof GIF === 'undefined') {
            notifyExportError('GIF export library (gif.js) failed to load.');
            return;
        }
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Split by Layer export.');
            return;
        }

        const timing = validateExportDuration(App.state.currentAnimationFPS);
        if (!timing) return;
        const { fps, totalFrames } = timing;

        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = 'Preparing GIF export...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const wantsTransparent = Boolean(App.state.exportTransparentBg);

        try {
            exportStatusOverlay.textContent = 'Loading GIF encoder...';
            const workerScriptUrl = await getGifWorkerBlobUrl();
            await new Promise((resolve) => setTimeout(resolve, 40));

            if (isSplit) {
                const zip = new JSZip();
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    const prefix = `[${j + 1}/${jobs.length} ${job.label}] `;
                    const gifBlob = await encodeGifBlobForJob(job, totalFrames, fps, wantsTransparent, workerScriptUrl, prefix);
                    zip.file(`${job.filenamePart}.gif`, gifBlob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_gif.zip`);
            } else {
                const job = jobs[0];
                const gifBlob = await encodeGifBlobForJob(job, totalFrames, fps, wantsTransparent, workerScriptUrl);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}.gif` : `${safeName}.gif`;
                triggerDownload(gifBlob, fileName);
            }
        } catch (error) {
            console.error('GIF export failed:', error);
            notifyExportError(`GIF export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportSpriteSheet(scope = getExportScope()) {
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Split by Layer export.');
            return;
        }

        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = 'Rendering sprite sheet...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const fillBg = !App.state.exportTransparentBg;

        try {
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (isSplit) {
                const zip = new JSZip();
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    exportStatusOverlay.textContent = `Rendering sheet ${j + 1}/${jobs.length} (${job.label})...`;
                    await new Promise((resolve) => setTimeout(resolve, 0));
                    const blob = await renderSpriteSheetBlobForJob(job, fillBg);
                    zip.file(`${job.filenamePart}_sheet.png`, blob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_sheets.zip`);
            } else {
                const job = jobs[0];
                const blob = await renderSpriteSheetBlobForJob(job, fillBg);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}_sheet.png` : `${safeName}_sheet.png`;
                triggerDownload(blob, fileName);
            }
        } catch (error) {
            console.error('Sprite sheet export failed:', error);
            notifyExportError(`Sprite sheet export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    function buildSpriteSheetMetadata(imageFileName, frameW, frameH, frameCount, fps) {
        const safeFps = Math.max(1, fps || 6);
        const durationMs = Math.round(1000 / safeFps);
        const frames = [];
        for (let i = 0; i < frameCount; i++) {
            frames.push({
                filename: `frame_${String(i + 1).padStart(4, '0')}.png`,
                frame: { x: i * frameW, y: 0, w: frameW, h: frameH },
                rotated: false,
                trimmed: false,
                spriteSourceSize: { x: 0, y: 0, w: frameW, h: frameH },
                sourceSize: { w: frameW, h: frameH },
                duration: durationMs
            });
        }
        return {
            frames,
            meta: {
                app: 'Boilboard',
                version: '1.0',
                image: imageFileName,
                format: 'RGBA8888',
                size: { w: frameW * frameCount, h: frameH },
                scale: '1',
                frameCount,
                fps: safeFps,
                loop: true
            }
        };
    }

    async function handleExportSpriteSheetBundle(scope = getExportScope()) {
        if (typeof JSZip === 'undefined') {
            notifyExportError('JSZip library is required for Sprite Sheet + JSON export.');
            return;
        }
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing to export for the selected layer scope.');
            return;
        }

        const { exportStatusOverlay } = App.dom;
        exportStatusOverlay.textContent = 'Building Sprite Sheet + JSON...';
        exportStatusOverlay.style.display = 'block';
        App.ui.setControlsDisabled(true);
        setExportButtonsBusy(true);

        const safeName = App.utils.sanitizeFilename(App.state.currentDrawingName);
        const fillBg = !App.state.exportTransparentBg;
        const loopCount = Math.max(1, App.state.loopFrames || 4);
        const fps = Math.max(1, App.state.currentAnimationFPS || 6);
        const fw = App.dom.canvas.width;
        const fh = App.dom.canvas.height;
        const isSplit = scope === 'split';

        try {
            await new Promise((resolve) => setTimeout(resolve, 30));
            const zip = new JSZip();
            for (let j = 0; j < jobs.length; j++) {
                const job = jobs[j];
                const base = isSplit
                    ? job.filenamePart
                    : (scope === 'selected' ? `${safeName}_${job.filenamePart}` : safeName);
                exportStatusOverlay.textContent = isSplit
                    ? `Packing sheet ${j + 1}/${jobs.length} (${job.label})...`
                    : 'Rendering sprite sheet & JSON atlas...';
                await new Promise((resolve) => setTimeout(resolve, 0));
                const pngBlob = await renderSpriteSheetBlobForJob(job, fillBg);
                const pngName = `${base}_sheet.png`;
                const jsonName = `${base}_sheet.json`;
                const meta = buildSpriteSheetMetadata(pngName, fw, fh, loopCount, fps);
                zip.file(pngName, pngBlob);
                zip.file(jsonName, JSON.stringify(meta, null, 2));
            }
            exportStatusOverlay.textContent = 'Generating Zip bundle...';
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const zipFileName = isSplit
                ? `${safeName}_layers_spritesheet.zip`
                : `${safeName}_spritesheet.zip`;
            triggerDownload(zipBlob, zipFileName);
            App.ui?.showToast?.(`Exported Sprite Sheet + JSON (${loopCount}f @ ${fps} FPS)`, 'success');
        } catch (error) {
            console.error('Sprite sheet bundle export failed:', error);
            notifyExportError(`Sprite Sheet + JSON export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function copyTextToClipboard(text) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-99999px;top:-99999px;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            return ok;
        } catch {
            return false;
        }
    }

    async function handleCopyEmbeddableSvg(scope = getExportScope()) {
        const effectiveScope = scope === 'split' ? 'visible' : scope;
        const jobs = resolveExportJobs(effectiveScope);
        if (App.state.isAnimating || jobs.length === 0) {
            notifyExportError('Nothing drawable to copy as SVG.');
            return null;
        }
        const fps = App.state.currentAnimationFPS || 6;
        const fillBg = !App.state.exportTransparentBg;
        const uniquePrefix = `bb${Math.random().toString(36).slice(2, 6)}`;
        const svgMarkup = renderAnimatedSvgMarkupForJob(jobs[0], fillBg, fps, {
            inlineEmbed: true,
            classPrefix: uniquePrefix
        });
        const byteLen = new Blob([svgMarkup]).size;
        const copied = await copyTextToClipboard(svgMarkup);
        if (copied) {
            if (byteLen > SVG_SIZE_WARN_BYTES) {
                App.ui?.showToast?.(`Copied SVG (${formatByteSize(byteLen)}) — large for inline HTML; try reducing Grain/Stipple.`, 'amber', 4400);
            } else {
                App.ui?.showToast?.(`Copied embeddable SVG (${formatByteSize(byteLen)})`, 'success', 2600);
            }
        } else {
            notifyExportError('Clipboard access was blocked by the browser. Use Export → Anim SVG instead.');
        }
        return svgMarkup;
    }

    async function handleExport() {
        const format = getExportFormat();
        const scope = getExportScope();
        if (format === 'webm') return handleExportVideo(scope, 'webm');
        if (format === 'mp4') return handleExportMp4(scope);
        if (format === 'gif') return handleExportGif(scope);
        if (format === 'apng') return handleExportApng(scope);
        if (format === 'svg') return handleExportSvg(scope);
        if (format === 'spritesheet') return handleExportSpriteSheet(scope);
        if (format === 'spritesheet-json') return handleExportSpriteSheetBundle(scope);
        return handleExportFrames(scope);
    }

    App.exporter = {
        getExportScope,
        getExportFormat,
        resolveExportJobs,
        hasExportableContent,
        setExportButtonsBusy,
        refreshExportButtonsAvailability,
        handleExport,
        handleExportFrames,
        handleExportVideo,
        handleExportMp4,
        handleExportGif,
        handleExportApng,
        handleExportSvg,
        handleExportSpriteSheet,
        handleExportSpriteSheetBundle,
        handleCopyEmbeddableSvg,
        buildSpriteSheetMetadata,
        buildApngFromPngBuffers,
        renderAnimatedSvgMarkupForJob,
        renderAnimatedSvgBlobForJob,
        encodeApngBlobForJob,
        encodeVideoBlobForJob
    };
})(window.DrawApp = window.DrawApp || {});
