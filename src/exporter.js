(function (App) {
    'use strict';

    let gifWorkerBlobUrlPromise = null;

    function getExportScope() {
        return App.dom.exportScopeSelect?.value || App.state.exportScope || 'visible';
    }

    function getExportFormat() {
        return App.dom.exportFormatSelect?.value || App.state.exportFormat || 'frames';
    }

    function layerHasStrokes(layer) {
        return Boolean(layer && Array.isArray(layer.layerHistory) && layer.layerHistory.length > 0);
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
        if (App.dom.exportFormatSelect) App.dom.exportFormatSelect.disabled = busy;
        if (App.dom.exportScopeSelect) App.dom.exportScopeSelect.disabled = busy;
    }

    function refreshExportButtonsAvailability() {
        const isLocked = App.state.isAnimating || !hasExportableContent();
        if (App.dom.exportBtn) App.dom.exportBtn.disabled = isLocked;
        const fmt = getExportFormat();
        const isLoopOnly = fmt === 'spritesheet' || fmt === 'apng' || fmt === 'svg';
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

    // --- True Vector Animated SVG Recorder (Canvas2D Proxy + CSS @keyframes loop) ---

    function createSvgRecordingContext(width, height) {
        const fmt = (n) => Number(n.toFixed(1));
        const fmtAlpha = (n) => Number(n.toFixed(2));
        const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
        const stateStack = [];
        const defs = new Map();
        let elements = [];
        let pathCmds = [];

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
                    shadowColor: this.shadowColor
                });
            },
            restore() {
                const prev = stateStack.pop();
                if (prev) Object.assign(this, prev);
            },
            beginLayerGroup(opacity) {
                elements.push(`<g opacity="${fmtAlpha(opacity)}">`);
            },
            endLayerGroup() {
                elements.push('</g>');
            },
            clearRect() {},
            fillRect(x, y, w, h) {
                const a = Math.max(0, Math.min(1, this.globalAlpha));
                if (a <= 0.002) return;
                const opAttr = a < 0.999 ? ` fill-opacity="${fmtAlpha(a)}"` : '';
                elements.push(`<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${esc(this.fillStyle)}"${opAttr}/>`);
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
            arc(x, y, r) {
                const rSafe = Math.max(0.1, r);
                pathCmds.push(`M${fmt(x - rSafe)} ${fmt(y)}A${fmt(rSafe)} ${fmt(rSafe)} 0 1 0 ${fmt(x + rSafe)} ${fmt(y)}A${fmt(rSafe)} ${fmt(rSafe)} 0 1 0 ${fmt(x - rSafe)} ${fmt(y)}Z`);
            },
            ellipse(x, y, rx, ry, rot = 0) {
                const rxs = Math.max(0.1, rx);
                const rys = Math.max(0.1, ry);
                const deg = fmt((rot * 180) / Math.PI);
                pathCmds.push(`M${fmt(x - rxs)} ${fmt(y)}A${fmt(rxs)} ${fmt(rys)} ${deg} 1 0 ${fmt(x + rxs)} ${fmt(y)}A${fmt(rxs)} ${fmt(rys)} ${deg} 1 0 ${fmt(x - rxs)} ${fmt(y)}Z`);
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
                const opAttr = a < 0.999 ? ` stroke-opacity="${fmtAlpha(a)}"` : '';
                const capAttr = this.lineCap && this.lineCap !== 'butt' ? ` stroke-linecap="${esc(this.lineCap)}"` : '';
                const joinAttr = this.lineJoin && this.lineJoin !== 'miter' ? ` stroke-linejoin="${esc(this.lineJoin)}"` : '';
                const filt = this._getFilterAttr();
                elements.push(`<path d="${pathCmds.join('')}" fill="none" stroke="${esc(this.strokeStyle)}" stroke-width="${fmt(this.lineWidth)}"${capAttr}${joinAttr}${opAttr}${filt}/>`);
            },
            fill() {
                if (pathCmds.length === 0) return;
                const a = Math.max(0, Math.min(1, this.globalAlpha));
                if (a <= 0.002) return;
                const opAttr = a < 0.999 ? ` fill-opacity="${fmtAlpha(a)}"` : '';
                const filt = this._getFilterAttr();
                elements.push(`<path d="${pathCmds.join('')}" fill="${esc(this.fillStyle)}"${opAttr}${filt}/>`);
            },
            resetFrame() {
                elements = [];
                pathCmds = [];
                stateStack.length = 0;
                this.globalAlpha = 1;
                this.shadowBlur = 0;
                this.shadowColor = 'transparent';
            },
            getFrameMarkup() {
                return elements.join('');
            },
            getDefsMarkup() {
                return defs.size > 0 ? `<defs>${Array.from(defs.values()).join('')}</defs>` : '';
            }
        };
        return ctx;
    }

    function renderAnimatedSvgBlobForJob(job, fillBg, fps) {
        const w = App.dom.canvas.width;
        const h = App.dom.canvas.height;
        const loopCount = Math.max(1, App.state.loopFrames || 4);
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
            frameGroups.push(`<g class="bf bf-${i}">${svgCtx.getFrameMarkup()}</g>`);
        }

        const totalSec = Number((loopCount / Math.max(1, fps || 6)).toFixed(4));
        const pctPerFrame = 100 / loopCount;
        let css = '';
        if (loopCount > 1) {
            const rules = ['.bf{visibility:hidden;}'];
            for (let i = 0; i < loopCount; i++) {
                const start = Number((i * pctPerFrame).toFixed(3));
                const end = Number(((i + 1) * pctPerFrame).toFixed(3));
                rules.push(`.bf-${i}{animation:bfk${i} ${totalSec}s steps(1,end) infinite;}`);
                if (i === 0) {
                    rules.push(`@keyframes bfk0{0%{visibility:visible}${end}%,100%{visibility:hidden}}`);
                } else if (i === loopCount - 1) {
                    rules.push(`@keyframes bfk${i}{0%{visibility:hidden}${start}%,100%{visibility:visible}}`);
                } else {
                    rules.push(`@keyframes bfk${i}{0%{visibility:hidden}${start}%{visibility:visible}${end}%,100%{visibility:hidden}}`);
                }
            }
            css = `<style>${rules.join('')}</style>`;
        }

        const bgRect = fillBg
            ? `<rect width="${w}" height="${h}" fill="${App.state.currentBackgroundColor}"/>`
            : '';
        const svgText = `<?xml version="1.0" encoding="UTF-8"?>\n`
            + `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`
            + `${css}${svgCtx.getDefsMarkup()}${bgRect}${frameGroups.join('')}</svg>`;
        return new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    }

    async function encodeGifBlobForJob(job, totalFrames, fps, wantsTransparent, workerScriptUrl, statusPrefix = '') {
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
            gif.on('finished', (blob) => resolve(blob));
            gif.on('abort', () => reject(new Error('GIF rendering aborted')));
            gif.on('progress', (p) => {
                App.dom.exportStatusOverlay.textContent = `${statusPrefix}Encoding GIF... ${Math.round(p * 100)}%`;
            });
            gif.render();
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
            alert('Error: JSZip library not loaded. Make sure lib/jszip.min.js is available.');
            return;
        }
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            alert('Nothing to export for the selected layer scope.');
            return;
        }

        const duration = parseInt(App.dom.exportDurationInput.value, 10);
        const fps = App.state.currentAnimationFPS;
        const totalFrames = duration * fps;
        if (totalFrames <= 0) {
            alert('Invalid duration or FPS.');
            return;
        }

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
            alert(`Export failed: ${error.message || error}`);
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
            alert('Nothing to export for the selected layer scope.');
            return;
        }
        if (typeof MediaRecorder === 'undefined' || !App.dom.canvas.captureStream) {
            alert('Video export is not supported in this browser. Try Chrome, Edge, or Safari, or use "PNG Frames" instead.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            alert('Error: JSZip library is required for Split by Layer export.');
            return;
        }

        const duration = parseInt(App.dom.exportDurationInput.value, 10);
        const fps = App.state.currentAnimationFPS;
        const totalFrames = duration * fps;
        if (totalFrames <= 0) {
            alert('Invalid duration or FPS.');
            return;
        }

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
            alert(`${ext.toUpperCase()} export failed: ${error.message || error}`);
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
            alert('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            alert('Error: JSZip library is required for Split by Layer export.');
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
            alert(`APNG export failed: ${error.message || error}`);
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
            alert('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            alert('Error: JSZip library is required for Split by Layer export.');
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
                for (let j = 0; j < jobs.length; j++) {
                    const job = jobs[j];
                    exportStatusOverlay.textContent = `Building SVG ${j + 1}/${jobs.length} (${job.label})...`;
                    await new Promise((resolve) => setTimeout(resolve, 0));
                    const blob = renderAnimatedSvgBlobForJob(job, fillBg, fps);
                    zip.file(`${job.filenamePart}.svg`, blob);
                }
                exportStatusOverlay.textContent = 'Generating Zip file...';
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${safeName}_layers_svg.zip`);
            } else {
                const job = jobs[0];
                const blob = renderAnimatedSvgBlobForJob(job, fillBg, fps);
                const fileName = scope === 'selected' ? `${safeName}_${job.filenamePart}.svg` : `${safeName}.svg`;
                triggerDownload(blob, fileName);
            }
        } catch (error) {
            console.error('SVG export failed:', error);
            alert(`SVG export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
    }

    async function handleExportGif(scope = getExportScope()) {
        if (typeof GIF === 'undefined') {
            alert('GIF export library (gif.js) failed to load.');
            return;
        }
        const jobs = resolveExportJobs(scope);
        if (App.state.isAnimating || jobs.length === 0) {
            alert('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            alert('Error: JSZip library is required for Split by Layer export.');
            return;
        }

        const duration = parseInt(App.dom.exportDurationInput.value, 10);
        const fps = App.state.currentAnimationFPS;
        const totalFrames = duration * fps;
        if (totalFrames <= 0) {
            alert('Invalid duration or FPS.');
            return;
        }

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
            alert(`GIF export failed: ${error.message || error}`);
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
            alert('Nothing to export for the selected layer scope.');
            return;
        }
        const isSplit = scope === 'split';
        if (isSplit && typeof JSZip === 'undefined') {
            alert('Error: JSZip library is required for Split by Layer export.');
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
            alert(`Sprite sheet export failed: ${error.message || error}`);
        } finally {
            exportStatusOverlay.style.display = 'none';
            App.renderer.updateCanvasView();
            App.ui.setControlsDisabled(false);
            refreshExportButtonsAvailability();
        }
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
        buildApngFromPngBuffers,
        renderAnimatedSvgBlobForJob,
        encodeApngBlobForJob,
        encodeVideoBlobForJob
    };
})(window.DrawApp = window.DrawApp || {});
