(function (App) {
    'use strict';

    function regularPolygon(sides, startAngleDeg = -90) {
        const pts = [];
        const startRad = (startAngleDeg * Math.PI) / 180;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < sides; i++) {
            const a = startRad + (i * 2 * Math.PI) / sides;
            const x = Math.cos(a);
            const y = Math.sin(a);
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            pts.push({ x, y });
        }
        const spanX = maxX - minX || 1;
        const spanY = maxY - minY || 1;
        const norm = pts.map((p) => ({
            x: (p.x - minX) / spanX,
            y: (p.y - minY) / spanY
        }));
        norm.push({ ...norm[0] });
        return [norm];
    }

    function starPolygon(pointsCount, innerRatio = 0.42, startAngleDeg = -90) {
        const pts = [];
        const total = pointsCount * 2;
        const startRad = (startAngleDeg * Math.PI) / 180;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < total; i++) {
            const r = i % 2 === 0 ? 1 : innerRatio;
            const a = startRad + (i * Math.PI) / pointsCount;
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            pts.push({ x, y });
        }
        const spanX = maxX - minX || 1;
        const spanY = maxY - minY || 1;
        const norm = pts.map((p) => ({
            x: (p.x - minX) / spanX,
            y: (p.y - minY) / spanY
        }));
        norm.push({ ...norm[0] });
        return [norm];
    }

    function normalizePaths(rawPaths) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        rawPaths.forEach((path) => {
            path.forEach((p) => {
                if (p.x < minX) minX = p.x;
                if (p.x > maxX) maxX = p.x;
                if (p.y < minY) minY = p.y;
                if (p.y > maxY) maxY = p.y;
            });
        });
        const spanX = maxX - minX || 1;
        const spanY = maxY - minY || 1;
        return rawPaths.map((path) =>
            path.map((p) => ({
                x: (p.x - minX) / spanX,
                y: (p.y - minY) / spanY
            }))
        );
    }

    function sampleArc(cx, cy, rx, ry, startRad, endRad, steps) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const a = startRad + ((endRad - startRad) * i) / steps;
            pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
        }
        return pts;
    }

    function sampleRoundedRect(r = 0.22, cornerSteps = 8) {
        const pts = [];
        const addCorner = (cx, cy, a0, a1) => {
            for (let i = 0; i <= cornerSteps; i++) {
                const a = a0 + ((a1 - a0) * i) / cornerSteps;
                pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
            }
        };
        addCorner(1 - r, r, -Math.PI / 2, 0);
        addCorner(1 - r, 1 - r, 0, Math.PI / 2);
        addCorner(r, 1 - r, Math.PI / 2, Math.PI);
        addCorner(r, r, Math.PI, Math.PI * 1.5);
        pts.push({ ...pts[0] });
        return [pts];
    }

    function sampleEllipse(steps = 64) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
            pts.push({ x: 0.5 + Math.cos(a) * 0.5, y: 0.5 + Math.sin(a) * 0.5 });
        }
        return [pts];
    }

    function sampleCapsule(steps = 16) {
        const r = 0.28;
        const pts = [];
        // Left semicircle (bottom to top)
        for (let i = 0; i <= steps; i++) {
            const a = Math.PI / 2 + (Math.PI * i) / steps;
            pts.push({ x: r + Math.cos(a) * r, y: 0.5 + Math.sin(a) * 0.5 });
        }
        // Right semicircle (top to bottom)
        for (let i = 0; i <= steps; i++) {
            const a = -Math.PI / 2 + (Math.PI * i) / steps;
            pts.push({ x: (1 - r) + Math.cos(a) * r, y: 0.5 + Math.sin(a) * 0.5 });
        }
        pts.push({ ...pts[0] });
        return [pts];
    }

    function sampleSparkle4(stepsPerQuad = 10) {
        const pts = [];
        const quad = (p0, cp, p1) => {
            for (let i = 0; i < stepsPerQuad; i++) {
                const t = i / stepsPerQuad;
                const mt = 1 - t;
                pts.push({
                    x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x,
                    y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y
                });
            }
        };
        const c = { x: 0.5, y: 0.5 };
        quad({ x: 0.5, y: 0 }, c, { x: 1, y: 0.5 });
        quad({ x: 1, y: 0.5 }, c, { x: 0.5, y: 1 });
        quad({ x: 0.5, y: 1 }, c, { x: 0, y: 0.5 });
        quad({ x: 0, y: 0.5 }, c, { x: 0.5, y: 0 });
        pts.push({ x: 0.5, y: 0 });
        return [pts];
    }

    function sampleHeart(steps = 72) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * Math.PI * 2;
            const x = 16 * Math.pow(Math.sin(t), 3);
            const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            pts.push({ x, y });
        }
        return normalizePaths([pts]);
    }

    function sampleCrescentMoon(steps = 36) {
        // Outer arc sweeping counter-clockwise from top-right (~-65°) around the left to bottom-right (~+115°)
        // Wait: in canvas Y-down coords, 0°=right, 90°=down, 180°=left, 270°=up.
        // Outer C-arc goes from 315° (-45°, upper-right tip) counter-clockwise through 180° (left) to 65° (lower-right tip).
        const outer = sampleArc(0.5, 0.5, 0.48, 0.48, (300 * Math.PI) / 180, (60 * Math.PI) / 180, steps);
        const tipTop = outer[0];
        const tipBot = outer[outer.length - 1];
        // Concave inner arc curving leftward from tipBot back to tipTop
        const inner = [];
        const cpx = 0.28;
        const cpy = 0.50;
        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const mt = 1 - t;
            inner.push({
                x: mt * mt * tipBot.x + 2 * mt * t * cpx + t * t * tipTop.x,
                y: mt * mt * tipBot.y + 2 * mt * t * cpy + t * t * tipTop.y
            });
        }
        return normalizePaths([[...outer, ...inner]]);
    }

    function sampleCloud() {
        // Classic wide fluffy cloud with flat base & 3 distinct rounded puffs
        const pts = [];
        const addArc = (cx, cy, r, deg0, deg1, steps = 10) => {
            const r0 = (deg0 * Math.PI) / 180;
            const r1 = (deg1 * Math.PI) / 180;
            for (let i = 0; i <= steps; i++) {
                const a = r0 + ((r1 - r0) * i) / steps;
                pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
            }
        };
        // Bottom-left puff (90° bottom -> 255° top-left)
        addArc(0.24, 0.66, 0.22, 90, 260, 10);
        // Center-top tall puff (195° -> 345°)
        addArc(0.50, 0.46, 0.26, 195, 345, 12);
        // Right puff (275° -> 450° / 90° bottom)
        addArc(0.76, 0.65, 0.23, 270, 450, 10);
        pts.push({ ...pts[0] });
        return normalizePaths([pts]);
    }

    function sampleSpeechBubble() {
        const r = 0.18;
        const bottom = 0.76;
        const pts = [];
        const addCorner = (cx, cy, a0, a1, steps = 7) => {
            for (let i = 0; i <= steps; i++) {
                const a = a0 + ((a1 - a0) * i) / steps;
                pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
            }
        };
        addCorner(1 - r, r, -Math.PI / 2, 0);
        addCorner(1 - r, bottom - r, 0, Math.PI / 2);
        pts.push({ x: 0.42, y: bottom });
        pts.push({ x: 0.18, y: 1.0 });
        pts.push({ x: 0.24, y: bottom });
        addCorner(r, bottom - r, Math.PI / 2, Math.PI);
        addCorner(r, r, Math.PI, Math.PI * 1.5);
        pts.push({ ...pts[0] });
        return [pts];
    }

    function sampleDrop(steps = 40) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * Math.PI * 2;
            const x = Math.sin(t) * Math.pow(Math.sin(t / 2), 1.35);
            const y = -Math.cos(t);
            pts.push({ x, y });
        }
        return normalizePaths([pts]);
    }

    function sampleLeaf(steps = 20) {
        const pts = [];
        const quad = (p0, cp, p1) => {
            for (let i = 0; i < steps; i++) {
                const t = i / steps;
                const mt = 1 - t;
                pts.push({
                    x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x,
                    y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y
                });
            }
        };
        quad({ x: 0.08, y: 0.92 }, { x: 0.06, y: 0.12 }, { x: 0.92, y: 0.08 });
        quad({ x: 0.92, y: 0.08 }, { x: 0.88, y: 0.88 }, { x: 0.08, y: 0.92 });
        pts.push({ x: 0.08, y: 0.92 });
        return normalizePaths([pts]);
    }

    function sampleShield(steps = 12) {
        const pts = [
            { x: 0.5, y: 0.0 },
            { x: 0.96, y: 0.14 },
            { x: 0.96, y: 0.48 }
        ];
        const quad = (p0, cp, p1) => {
            for (let i = 1; i <= steps; i++) {
                const t = i / steps;
                const mt = 1 - t;
                pts.push({
                    x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x,
                    y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y
                });
            }
        };
        quad({ x: 0.96, y: 0.48 }, { x: 0.92, y: 0.82 }, { x: 0.5, y: 1.0 });
        quad({ x: 0.5, y: 1.0 }, { x: 0.08, y: 0.82 }, { x: 0.04, y: 0.48 });
        pts.push({ x: 0.04, y: 0.14 });
        pts.push({ x: 0.5, y: 0.0 });
        return normalizePaths([pts]);
    }

    function sampleInfinity(steps = 72) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * Math.PI * 2;
            const denom = 1 + Math.sin(t) * Math.sin(t);
            const x = Math.cos(t) / denom;
            const y = (Math.sin(t) * Math.cos(t)) / denom;
            pts.push({ x, y });
        }
        return normalizePaths([pts]);
    }

    function sampleWave(cycles = 2, steps = 64) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const v = 0.5 - 0.5 * Math.sin(u * Math.PI * 2 * cycles);
            pts.push({ x: u, y: v });
        }
        return [pts];
    }

    function sampleZigzag(peaks = 5) {
        const pts = [];
        const total = peaks * 2;
        for (let i = 0; i <= total; i++) {
            pts.push({
                x: i / total,
                y: i % 2 === 0 ? 1 : 0
            });
        }
        return [pts];
    }

    function sampleSpiral(turns = 2.6, steps = 90) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = t * Math.PI * 2 * turns;
            const r = 0.04 + 0.46 * t;
            pts.push({ x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r });
        }
        return normalizePaths([pts]);
    }

    function sampleArch(steps = 36) {
        return [sampleArc(0.5, 1.0, 0.5, 1.0, Math.PI, Math.PI * 2, steps)];
    }

    function sampleCurvedArrow() {
        const arc = sampleArc(0.56, 0.86, 0.44, 0.56, Math.PI, Math.PI * 1.72, 24);
        const tip = arc[arc.length - 1];
        const prev = arc[arc.length - 2];
        const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
        const headLen = 0.24;
        const spread = 0.55;
        const head = [
            { x: tip.x - Math.cos(ang - spread) * headLen, y: tip.y - Math.sin(ang - spread) * headLen },
            { x: tip.x, y: tip.y },
            { x: tip.x - Math.cos(ang + spread) * headLen, y: tip.y - Math.sin(ang + spread) * headLen }
        ];
        return normalizePaths([arc, head]);
    }

    const SHAPE_CATALOG = [
        // --- BASIC (12) ---
        {
            id: 'rectangle', name: 'Rectangle', category: 'basic',
            paths: () => [[{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }]]
        },
        {
            id: 'roundedRect', name: 'Rounded Rect', category: 'basic',
            paths: () => sampleRoundedRect(0.22, 8)
        },
        {
            id: 'circle', name: 'Circle / Ellipse', category: 'basic',
            paths: () => sampleEllipse(64)
        },
        {
            id: 'triangle', name: 'Triangle', category: 'basic',
            paths: () => [[{ x: 0.5, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0.5, y: 0 }]]
        },
        {
            id: 'rightTriangle', name: 'Right Triangle', category: 'basic',
            paths: () => [[{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }]]
        },
        {
            id: 'diamond', name: 'Diamond', category: 'basic',
            paths: () => [[{ x: 0.5, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }, { x: 0.5, y: 0 }]]
        },
        {
            id: 'pentagon', name: 'Pentagon', category: 'basic',
            paths: () => regularPolygon(5, -90)
        },
        {
            id: 'hexagon', name: 'Hexagon', category: 'basic',
            paths: () => regularPolygon(6, -90)
        },
        {
            id: 'octagon', name: 'Octagon', category: 'basic',
            paths: () => regularPolygon(8, -67.5)
        },
        {
            id: 'trapezoid', name: 'Trapezoid', category: 'basic',
            paths: () => [[{ x: 0.2, y: 0 }, { x: 0.8, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0.2, y: 0 }]]
        },
        {
            id: 'parallelogram', name: 'Parallelogram', category: 'basic',
            paths: () => [[{ x: 0.22, y: 0 }, { x: 1, y: 0 }, { x: 0.78, y: 1 }, { x: 0, y: 1 }, { x: 0.22, y: 0 }]]
        },
        {
            id: 'capsule', name: 'Pill / Capsule', category: 'basic', previewAspect: 1.65,
            paths: () => sampleCapsule(16)
        },

        // --- STARS & LINES (10) ---
        {
            id: 'star5', name: '5-Point Star', category: 'stars',
            paths: () => starPolygon(5, 0.40, -90)
        },
        {
            id: 'star4', name: '4-Point Sparkle', category: 'stars',
            paths: () => sampleSparkle4(10)
        },
        {
            id: 'star6', name: '6-Point Star', category: 'stars',
            paths: () => starPolygon(6, 0.48, -90)
        },
        {
            id: 'star8', name: '8-Point Star', category: 'stars',
            paths: () => starPolygon(8, 0.46, -90)
        },
        {
            id: 'burst12', name: 'Comic Burst', category: 'stars',
            paths: () => starPolygon(12, 0.62, -90)
        },
        {
            id: 'line', name: 'Straight Line', category: 'stars', directional: true, open: true,
            paths: () => [[{ x: 0.08, y: 0.92 }, { x: 0.92, y: 0.08 }]]
        },
        {
            id: 'wave', name: 'Sine Wave', category: 'stars', previewAspect: 1.6, open: true,
            paths: () => sampleWave(2, 64)
        },
        {
            id: 'zigzag', name: 'Zigzag', category: 'stars', previewAspect: 1.6, open: true,
            paths: () => sampleZigzag(4)
        },
        {
            id: 'spiral', name: 'Spiral', category: 'stars', open: true,
            paths: () => sampleSpiral(2.6, 90)
        },
        {
            id: 'arc', name: 'Arch / Rainbow', category: 'stars', previewAspect: 1.5, open: true,
            paths: () => sampleArch(36)
        },

        // --- ARROWS & CALLOUTS (8) ---
        {
            id: 'arrowRight', name: 'Line Arrow', category: 'arrows', directional: true, open: true,
            paths: () => [
                [{ x: 0.08, y: 0.5 }, { x: 0.92, y: 0.5 }],
                [{ x: 0.64, y: 0.22 }, { x: 0.92, y: 0.5 }, { x: 0.64, y: 0.78 }]
            ]
        },
        {
            id: 'arrowDouble', name: 'Double Arrow', category: 'arrows', directional: true, open: true,
            paths: () => [
                [{ x: 0.08, y: 0.5 }, { x: 0.92, y: 0.5 }],
                [{ x: 0.32, y: 0.24 }, { x: 0.08, y: 0.5 }, { x: 0.32, y: 0.76 }],
                [{ x: 0.68, y: 0.24 }, { x: 0.92, y: 0.5 }, { x: 0.68, y: 0.76 }]
            ]
        },
        {
            id: 'blockArrowRight', name: 'Block Arrow', category: 'arrows', previewAspect: 1.35,
            paths: () => [[
                { x: 0, y: 0.28 }, { x: 0.56, y: 0.28 }, { x: 0.56, y: 0.04 },
                { x: 1, y: 0.5 }, { x: 0.56, y: 0.96 }, { x: 0.56, y: 0.72 },
                { x: 0, y: 0.72 }, { x: 0, y: 0.28 }
            ]]
        },
        {
            id: 'blockArrowUp', name: 'Up Arrow', category: 'arrows', previewAspect: 0.8,
            paths: () => [[
                { x: 0.5, y: 0 }, { x: 0.96, y: 0.44 }, { x: 0.72, y: 0.44 },
                { x: 0.72, y: 1 }, { x: 0.28, y: 1 }, { x: 0.28, y: 0.44 },
                { x: 0.04, y: 0.44 }, { x: 0.5, y: 0 }
            ]]
        },
        {
            id: 'chevron', name: 'Chevron', category: 'arrows', previewAspect: 1.15,
            paths: () => [[
                { x: 0.08, y: 0.1 }, { x: 0.52, y: 0.1 }, { x: 0.94, y: 0.5 },
                { x: 0.52, y: 0.9 }, { x: 0.08, y: 0.9 }, { x: 0.5, y: 0.5 },
                { x: 0.08, y: 0.1 }
            ]]
        },
        {
            id: 'curvedArrow', name: 'Curved Arrow', category: 'arrows', open: true,
            paths: () => sampleCurvedArrow()
        },
        {
            id: 'speechBubble', name: 'Speech Bubble', category: 'arrows', previewAspect: 1.15,
            paths: () => sampleSpeechBubble()
        },
        {
            id: 'banner', name: 'Ribbon Tag', category: 'arrows', previewAspect: 1.5,
            paths: () => [[
                { x: 0, y: 0.14 }, { x: 0.76, y: 0.14 }, { x: 1, y: 0.5 },
                { x: 0.76, y: 0.86 }, { x: 0, y: 0.86 }, { x: 0.18, y: 0.5 },
                { x: 0, y: 0.14 }
            ]]
        },

        // --- SYMBOLS & FUN (10) ---
        {
            id: 'heart', name: 'Heart', category: 'symbols', previewAspect: 1.08,
            paths: () => sampleHeart(72)
        },
        {
            id: 'lightning', name: 'Lightning', category: 'symbols', previewAspect: 0.78,
            paths: () => [[
                { x: 0.58, y: 0 }, { x: 0.12, y: 0.54 }, { x: 0.46, y: 0.54 },
                { x: 0.34, y: 1 }, { x: 0.88, y: 0.42 }, { x: 0.52, y: 0.42 },
                { x: 0.58, y: 0 }
            ]]
        },
        {
            id: 'moon', name: 'Crescent Moon', category: 'symbols', previewAspect: 0.85,
            paths: () => sampleCrescentMoon(36)
        },
        {
            id: 'cloud', name: 'Cloud', category: 'symbols', previewAspect: 1.48,
            paths: () => sampleCloud()
        },
        {
            id: 'drop', name: 'Teardrop', category: 'symbols', previewAspect: 0.76,
            paths: () => sampleDrop(44)
        },
        {
            id: 'leaf', name: 'Leaf', category: 'symbols',
            paths: () => sampleLeaf(20)
        },
        {
            id: 'shield', name: 'Shield', category: 'symbols', previewAspect: 0.88,
            paths: () => sampleShield(12)
        },
        {
            id: 'crown', name: 'Crown', category: 'symbols', previewAspect: 1.28,
            paths: () => [[
                { x: 0.08, y: 0.88 }, { x: 0.04, y: 0.26 }, { x: 0.30, y: 0.54 },
                { x: 0.50, y: 0.14 }, { x: 0.70, y: 0.54 }, { x: 0.96, y: 0.26 },
                { x: 0.92, y: 0.88 }, { x: 0.08, y: 0.88 }
            ]]
        },
        {
            id: 'cross', name: 'Plus / Cross', category: 'symbols',
            paths: () => [[
                { x: 0.34, y: 0 }, { x: 0.66, y: 0 }, { x: 0.66, y: 0.34 },
                { x: 1, y: 0.34 }, { x: 1, y: 0.66 }, { x: 0.66, y: 0.66 },
                { x: 0.66, y: 1 }, { x: 0.34, y: 1 }, { x: 0.34, y: 0.66 },
                { x: 0, y: 0.66 }, { x: 0, y: 0.34 }, { x: 0.34, y: 0.34 },
                { x: 0.34, y: 0 }
            ]]
        },
        {
            id: 'infinity', name: 'Infinity', category: 'symbols', previewAspect: 1.85,
            paths: () => sampleInfinity(72)
        }
    ];

    const SHAPE_MAP = new Map(SHAPE_CATALOG.map((s) => [s.id, s]));
    const CACHED_NORM_PATHS = new Map();

    function getShapeById(id) {
        return SHAPE_MAP.get(id) || SHAPE_CATALOG[0];
    }

    function getNormalizedPaths(shapeId) {
        if (!CACHED_NORM_PATHS.has(shapeId)) {
            const shape = getShapeById(shapeId);
            CACHED_NORM_PATHS.set(shapeId, shape.paths());
        }
        return CACHED_NORM_PATHS.get(shapeId);
    }

    function buildPreviewSvg(shapeId, size = 24) {
        const shape = getShapeById(shapeId);
        const paths = getNormalizedPaths(shapeId);
        const pad = 3.0;
        const inner = size - pad * 2;
        const aspect = shape.previewAspect || 1;
        const drawW = aspect >= 1 ? inner : inner * aspect;
        const drawH = aspect >= 1 ? inner / aspect : inner;
        const offX = (size - drawW) / 2;
        const offY = (size - drawH) / 2;
        const dStrings = paths.map((pts) =>
            pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${(offX + p.x * drawW).toFixed(2)} ${(offY + p.y * drawH).toFixed(2)}`).join(' ')
        );
        return `<svg viewBox="0 0 ${size} ${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dStrings.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
    }

    function subdividePolyline(pts, maxStepPx = 12) {
        if (!pts || pts.length < 2) return pts || [];
        const result = [{ x: Number(pts[0].x.toFixed(2)), y: Number(pts[0].y.toFixed(2)) }];
        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];
            const b = pts[i];
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            const steps = Math.max(1, Math.ceil(dist / maxStepPx));
            for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                result.push({
                    x: Number((a.x + (b.x - a.x) * t).toFixed(2)),
                    y: Number((a.y + (b.y - a.y) * t).toFixed(2))
                });
            }
        }
        return result;
    }

    function computeShapeGeometry(shapeId, startX, startY, curX, curY, options = {}) {
        const shape = getShapeById(shapeId);
        const lockAspect = Boolean(options.lockAspect);
        const fromCenter = Boolean(options.fromCenter);
        const subdivide = Boolean(options.subdivide);

        if (shape.directional) {
            let x0 = startX;
            let y0 = startY;
            let x1 = curX;
            let y1 = curY;

            if (lockAspect) {
                const dx = x1 - x0;
                const dy = y1 - y0;
                const dist = Math.hypot(dx, dy);
                if (dist > 0.001) {
                    const snapStep = Math.PI / 12; // 15 deg
                    const snapped = Math.round(Math.atan2(dy, dx) / snapStep) * snapStep;
                    x1 = x0 + Math.cos(snapped) * dist;
                    y1 = y0 + Math.sin(snapped) * dist;
                }
            }
            if (fromCenter) {
                const dx = x1 - x0;
                const dy = y1 - y0;
                x0 = startX - dx;
                y0 = startY - dy;
                x1 = startX + dx;
                y1 = startY + dy;
            }

            const dist = Math.hypot(x1 - x0, y1 - y0);
            const rawPaths = [];
            const shaft = [{ x: x0, y: y0 }, { x: x1, y: y1 }];
            rawPaths.push(shaft);

            if ((shapeId === 'arrowRight' || shapeId === 'arrowDouble') && dist > 4) {
                const ang = Math.atan2(y1 - y0, x1 - x0);
                const headLen = Math.min(Math.max(14, dist * 0.24), 48);
                const spread = 0.52;
                rawPaths.push([
                    { x: x1 - Math.cos(ang - spread) * headLen, y: y1 - Math.sin(ang - spread) * headLen },
                    { x: x1, y: y1 },
                    { x: x1 - Math.cos(ang + spread) * headLen, y: y1 - Math.sin(ang + spread) * headLen }
                ]);
                if (shapeId === 'arrowDouble') {
                    const rev = ang + Math.PI;
                    rawPaths.push([
                        { x: x0 - Math.cos(rev - spread) * headLen, y: y0 - Math.sin(rev - spread) * headLen },
                        { x: x0, y: y0 },
                        { x: x0 - Math.cos(rev + spread) * headLen, y: y0 - Math.sin(rev + spread) * headLen }
                    ]);
                }
            }

            const minX = Math.min(x0, x1);
            const maxX = Math.max(x0, x1);
            const minY = Math.min(y0, y1);
            const maxY = Math.max(y0, y1);
            return {
                paths: subdivide ? rawPaths.map((p) => subdividePolyline(p, 12)) : rawPaths,
                bounds: { x: minX, y: minY, w: maxX - minX, h: maxY - minY, length: dist },
                isDirectional: true
            };
        }

        let dx = curX - startX;
        let dy = curY - startY;
        if (lockAspect) {
            const side = Math.max(Math.abs(dx), Math.abs(dy));
            dx = (dx < 0 ? -1 : 1) * side;
            dy = (dy < 0 ? -1 : 1) * side;
        }

        let x0, y0, x1, y1;
        if (fromCenter) {
            x0 = startX - Math.abs(dx);
            x1 = startX + Math.abs(dx);
            y0 = startY - Math.abs(dy);
            y1 = startY + Math.abs(dy);
        } else {
            x0 = Math.min(startX, startX + dx);
            x1 = Math.max(startX, startX + dx);
            y0 = Math.min(startY, startY + dy);
            y1 = Math.max(startY, startY + dy);
        }

        const w = x1 - x0;
        const h = y1 - y0;
        const normPaths = getNormalizedPaths(shapeId);
        const isClosed = !shape.open;
        const mapped = normPaths.map((pts) =>
            pts.map((p) => ({
                x: x0 + p.x * w,
                y: y0 + p.y * h
            }))
        );

        const outPaths = (subdivide ? mapped.map((p) => subdividePolyline(p, 12)) : mapped).map((pts) => {
            if (isClosed && pts.length >= 4) {
                const first = pts[0];
                const last = pts[pts.length - 1];
                if (Math.hypot(last.x - first.x, last.y - first.y) < 0.5) {
                    return pts.slice(0, pts.length - 1);
                }
            }
            return pts;
        });

        return {
            paths: outPaths,
            bounds: { x: x0, y: y0, w, h, length: Math.hypot(w, h) },
            isDirectional: false,
            isClosed
        };
    }

    // --- Interactive Drag State ---
    let dragSession = null;
    let previewRafId = null;

    function isDraggingShape() {
        return Boolean(dragSession);
    }

    function drawPreviewOverlay(geom) {
        const ctx = App.ctx;
        const state = App.state;
        if (!ctx || !geom) return;

        App.renderer.renderSimpleVisibleCanvas();

        ctx.save();
        // Dashed selection bounding guide for non-directional shapes
        if (!geom.isDirectional && geom.bounds.w > 2 && geom.bounds.h > 2) {
            ctx.strokeStyle = 'rgba(99, 140, 255, 0.72)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(
                Math.round(geom.bounds.x) + 0.5,
                Math.round(geom.bounds.y) + 0.5,
                Math.round(geom.bounds.w),
                Math.round(geom.bounds.h)
            );
            ctx.setLineDash([]);
        }

        // Live shape fill & stroke preview
        const shapeTool = state.shapeTool || {};
        const fillMode = geom.isClosed ? (shapeTool.fillMode || 'stroke') : 'stroke';
        if (fillMode === 'fill' || fillMode === 'both') {
            ctx.save();
            ctx.fillStyle = shapeTool.fillColor || state.currentColor || '#e63946';
            ctx.globalAlpha = Math.max(0.05, Math.min(1, shapeTool.fillAlpha ?? 1));
            geom.paths.forEach((pts) => {
                if (pts.length < 3) return;
                ctx.beginPath();
                if (shapeTool.fillInverted) {
                    const pad = Math.max(App.dom.canvas.width, App.dom.canvas.height, 400);
                    ctx.rect(-pad, -pad, App.dom.canvas.width + pad * 2, App.dom.canvas.height + pad * 2);
                }
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                ctx.closePath();
                ctx.fill(shapeTool.fillInverted ? 'evenodd' : 'nonzero');
            });
            ctx.restore();
        }
        if (fillMode !== 'fill') {
            ctx.strokeStyle = state.currentColor;
            ctx.lineWidth = Math.max(1, state.shapeTool?.strokeSize ?? state.currentBrushSize);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            geom.paths.forEach((pts) => {
                if (pts.length < 2) return;
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) {
                    ctx.lineTo(pts[i].x, pts[i].y);
                }
                if (geom.isClosed) ctx.closePath();
                ctx.stroke();
            });
        }

        // Compact dimension readout badge near bottom-right of shape
        const label = geom.isDirectional
            ? `${Math.round(geom.bounds.length)}px`
            : `${Math.round(geom.bounds.w)} × ${Math.round(geom.bounds.h)}`;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const textW = ctx.measureText(label).width;
        const badgeW = textW + 12;
        const badgeH = 20;
        const canvas = App.dom.canvas;
        let bx = geom.bounds.x + geom.bounds.w + 8;
        let by = geom.bounds.y + geom.bounds.h + 8;
        if (bx + badgeW > canvas.width - 4) bx = Math.max(4, geom.bounds.x + geom.bounds.w - badgeW - 6);
        if (by + badgeH > canvas.height - 4) by = Math.max(4, geom.bounds.y - badgeH - 6);

        ctx.fillStyle = 'rgba(15, 18, 24, 0.88)';
        ctx.strokeStyle = 'rgba(99, 140, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, badgeH, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f1f4fa';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 6, by + badgeH / 2 + 0.5);
        ctx.restore();
    }

    function startShapeDrag(pos, e) {
        const state = App.state;
        if (state.shapeTool?.pickerOpen) {
            toggleShapePicker(false);
        }
        dragSession = {
            pointerId: typeof e.pointerId === 'number' ? e.pointerId : null,
            shapeId: state.shapeTool?.activeShapeId || 'rectangle',
            startX: pos.x,
            startY: pos.y,
            curX: pos.x,
            curY: pos.y,
            shiftKey: Boolean(e.shiftKey),
            altKey: Boolean(e.altKey)
        };
        state.isDrawing = true;
    }

    function updateShapeDrag(pos, e) {
        if (!dragSession) return;
        dragSession.curX = pos.x;
        dragSession.curY = pos.y;
        dragSession.shiftKey = Boolean(e.shiftKey);
        dragSession.altKey = Boolean(e.altKey);

        if (!previewRafId) {
            previewRafId = requestAnimationFrame(() => {
                previewRafId = null;
                if (!dragSession) return;
                const geom = computeShapeGeometry(
                    dragSession.shapeId,
                    dragSession.startX,
                    dragSession.startY,
                    dragSession.curX,
                    dragSession.curY,
                    {
                        lockAspect: Boolean(App.state.shapeTool?.lockAspect) !== dragSession.shiftKey,
                        fromCenter: dragSession.altKey,
                        subdivide: false
                    }
                );
                drawPreviewOverlay(geom);
            });
        }
    }

    function cancelShapeDrag() {
        if (!dragSession) return false;
        dragSession = null;
        if (previewRafId) {
            cancelAnimationFrame(previewRafId);
            previewRafId = null;
        }
        App.state.isDrawing = false;
        App.renderer.updateCanvasView();
        return true;
    }

    function finishShapeDrag(e) {
        if (!dragSession) return false;
        const finished = dragSession;
        dragSession = null;
        if (previewRafId) {
            cancelAnimationFrame(previewRafId);
            previewRafId = null;
        }

        const state = App.state;
        state.isDrawing = false;
        const activeLayer = App.layers.getActiveLayer();
        if (!activeLayer) {
            App.renderer.updateCanvasView();
            return false;
        }

        const lockAspect = Boolean(state.shapeTool?.lockAspect) !== Boolean(e?.shiftKey ?? finished.shiftKey);
        const fromCenter = Boolean(e?.altKey ?? finished.altKey);
        const geom = computeShapeGeometry(
            finished.shapeId,
            finished.startX,
            finished.startY,
            finished.curX,
            finished.curY,
            { lockAspect, fromCenter, subdivide: true }
        );

        const minDrag = Math.hypot(finished.curX - finished.startX, finished.curY - finished.startY);
        if (minDrag < 4 || geom.paths.length === 0) {
            App.renderer.updateCanvasView();
            return false;
        }

        const beforeState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
        const shapeTool = state.shapeTool || {};
        const shapeStrokeSize = shapeTool.strokeSize ?? state.currentBrushSize;
        const fillMode = geom.isClosed ? (shapeTool.fillMode || 'stroke') : 'stroke';
        geom.paths.forEach((pts) => {
            if (pts.length >= 2) {
                const newStroke = {
                    points: pts,
                    color: state.currentColor,
                    size: shapeStrokeSize
                };
                if (geom.isClosed && pts.length >= 3) {
                    newStroke.closed = true;
                    if (fillMode === 'fill' || fillMode === 'both') {
                        newStroke.filled = true;
                        newStroke.fillColor = shapeTool.fillColor || state.currentColor;
                        newStroke.fillAlpha = Math.max(0.05, Math.min(1, shapeTool.fillAlpha ?? 1));
                        if (fillMode === 'fill') newStroke.strokeHidden = true;
                        if (shapeTool.fillInverted) newStroke.fillInverted = true;
                    }
                }
                activeLayer.layerHistory.push(newStroke);
            }
        });
        const afterState = { layerHistory: App.utils.deepCopy(activeLayer.layerHistory) };
        App.history.saveLayerState('draw/erase', activeLayer.id, beforeState, afterState);
        App.drawing.pushRecentColor(state.currentColor);
        App.renderer.updateCanvasView();
        App.layers.populateLayerList();
        App.ui.setControlsDisabled(false);
        return true;
    }

    // --- Shape Picker UI & Synchronization ---
    function syncShapeDrawerUI() {
        const d = App.dom;
        const st = App.state.shapeTool;
        if (!st) return;
        const shape = getShapeById(st.activeShapeId);

        if (d.shapeActiveIcon) {
            d.shapeActiveIcon.innerHTML = buildPreviewSvg(shape.id, 20);
        }
        if (d.shapeActiveLabel) {
            d.shapeActiveLabel.textContent = shape.name;
        }
        if (d.shapeActiveNameReadout) {
            d.shapeActiveNameReadout.textContent = shape.name;
        }
        const shapeSize = st.strokeSize ?? App.state.currentBrushSize;
        if (d.shapeSizeSlider) {
            d.shapeSizeSlider.value = String(shapeSize);
        }
        if (d.shapeSizeValueSpan) {
            d.shapeSizeValueSpan.textContent = String(shapeSize);
        }
        if (d.shapeSizeDot) {
            const clamped = Math.max(2, Math.min(16, shapeSize));
            d.shapeSizeDot.style.width = `${clamped}px`;
            d.shapeSizeDot.style.height = `${clamped}px`;
            d.shapeSizeDot.style.backgroundColor = App.state.currentColor;
        }
        if (d.shapeSquareLockBtn) {
            d.shapeSquareLockBtn.classList.toggle('active', Boolean(st.lockAspect));
            d.shapeSquareLockBtn.setAttribute('aria-pressed', String(Boolean(st.lockAspect)));
        }
        const mode = st.fillMode || 'stroke';
        const isOpenShape = Boolean(shape.open);
        if (d.shapeFillBadge) {
            d.shapeFillBadge.classList.toggle('is-active', !isOpenShape && mode !== 'stroke');
        }
        if (d.shapeFillSection) {
            d.shapeFillSection.classList.toggle('is-disabled', isOpenShape);
            d.shapeFillSection.setAttribute('aria-disabled', String(isOpenShape));
        }
        if (d.shapeFillModeGroup) {
            d.shapeFillModeGroup.querySelectorAll('button[data-fill-mode]').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.fillMode === mode);
                btn.disabled = isOpenShape || App.state.isAnimating;
            });
        }
        if (d.shapeFillDetails) {
            d.shapeFillDetails.style.display = (!isOpenShape && mode !== 'stroke') ? 'flex' : 'none';
        }
        if (d.shapeFillColorInput) {
            if (st.fillColor) d.shapeFillColorInput.value = st.fillColor;
            d.shapeFillColorInput.disabled = isOpenShape || App.state.isAnimating;
        }
        if (d.shapeFillAlphaSlider) {
            d.shapeFillAlphaSlider.value = String(Math.round((st.fillAlpha ?? 1) * 100));
            d.shapeFillAlphaSlider.disabled = isOpenShape || App.state.isAnimating;
        }
        if (d.shapeFillAlphaValue) {
            d.shapeFillAlphaValue.textContent = `${Math.round((st.fillAlpha ?? 1) * 100)}%`;
        }
        if (d.shapeFillInvertBtn) {
            d.shapeFillInvertBtn.classList.toggle('active', !isOpenShape && Boolean(st.fillInverted));
            d.shapeFillInvertBtn.setAttribute('aria-pressed', String(!isOpenShape && Boolean(st.fillInverted)));
            d.shapeFillInvertBtn.disabled = isOpenShape || mode === 'stroke' || App.state.isAnimating;
        }
    }

    function toggleFillPopover(forceOpen = null) {
        toggleShapePicker(forceOpen);
    }

    function renderShapeGrid() {
        const d = App.dom;
        const st = App.state.shapeTool;
        if (!d.shapeGrid || !st) return;

        if (d.shapePickerPopover) {
            d.shapePickerPopover.querySelectorAll('.shape-tab').forEach((tab) => {
                const isMatch = tab.dataset.shapeCategory === st.activeCategory;
                tab.classList.toggle('active', isMatch);
                tab.setAttribute('aria-selected', String(isMatch));
            });
            if (st.pickerOpen) {
                App.ui?.syncSlidingPill?.(d.shapeTabsContainer, '.shape-tab.active', false);
            }
        }

        d.shapeGrid.innerHTML = '';
        const list = SHAPE_CATALOG.filter((s) => s.category === st.activeCategory);
        list.forEach((shape) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'shape-item-btn' + (shape.id === st.activeShapeId ? ' active' : '');
            btn.dataset.shapeId = shape.id;
            btn.innerHTML = buildPreviewSvg(shape.id, 24);
            btn.title = `${shape.name} — Drag on canvas (Shift: 1:1, Alt: from center)`;
            btn.setAttribute('aria-label', shape.name);
            btn.setAttribute('aria-pressed', String(shape.id === st.activeShapeId));
            btn.addEventListener('click', () => {
                if (App.state.isAnimating) return;
                selectShape(shape.id);
            });
            d.shapeGrid.appendChild(btn);
        });
    }

    function selectShape(shapeId) {
        const st = App.state.shapeTool;
        if (!st) return;
        const shape = getShapeById(shapeId);
        st.activeShapeId = shape.id;
        st.activeCategory = shape.category;
        syncShapeDrawerUI();
        renderShapeGrid();
    }

    function toggleShapePicker(forceOpen = null) {
        const state = App.state;
        const d = App.dom;
        if (!d.shapePickerPopover || !state.shapeTool) return;
        const next = state.isAnimating
            ? false
            : (forceOpen === null ? !state.shapeTool.pickerOpen : Boolean(forceOpen));
        state.shapeTool.pickerOpen = next;

        if (App.ui?.setPopoverOpen) {
            App.ui.setPopoverOpen(d.shapePickerPopover, next, 'flex');
        } else {
            d.shapePickerPopover.style.display = next ? 'flex' : 'none';
        }
        if (d.toolShapeBtn) {
            d.toolShapeBtn.setAttribute('aria-expanded', String(next));
        }
        if (d.shapePickerToggleBtn) {
            d.shapePickerToggleBtn.classList.toggle('is-open', next);
            d.shapePickerToggleBtn.setAttribute('aria-expanded', String(next));
        }
        if (next) {
            if (state.paletteOpen && App.drawing?.toggleColorPalette) {
                App.drawing.toggleColorPalette(false);
            }
            renderShapeGrid();
            syncShapeDrawerUI();
            App.ui?.syncSlidingPill?.(d.shapeTabsContainer, '.shape-tab.active', true);
        }
    }

    function bindEvents() {
        const d = App.dom;
        const state = App.state;

        if (d.toolShapeBtn) {
            d.toolShapeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (state.isAnimating) return;
                if (state.currentTool !== 'shape') {
                    App.drawing.switchTool('shape');
                    toggleShapePicker(true);
                } else {
                    toggleShapePicker();
                }
            });
        }

        if (d.shapePickerToggleBtn) {
            d.shapePickerToggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (state.isAnimating) return;
                toggleShapePicker();
            });
        }

        if (d.shapeSizeSlider) {
            d.shapeSizeSlider.addEventListener('input', (e) => {
                if (state.isAnimating || !state.shapeTool) return;
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val)) {
                    state.shapeTool.strokeSize = Math.max(1, Math.min(50, val));
                    syncShapeDrawerUI();
                }
            });
        }

        if (d.shapeSquareLockBtn) {
            d.shapeSquareLockBtn.addEventListener('click', () => {
                if (state.isAnimating || !state.shapeTool) return;
                state.shapeTool.lockAspect = !state.shapeTool.lockAspect;
                syncShapeDrawerUI();
            });
        }

        if (d.shapePickerPopover) {
            d.shapePickerPopover.querySelectorAll('.shape-tab').forEach((tab) => {
                tab.addEventListener('click', () => {
                    if (!state.shapeTool) return;
                    state.shapeTool.activeCategory = tab.dataset.shapeCategory || 'basic';
                    renderShapeGrid();
                });
            });
        }

        if (d.shapeFillModeGroup) {
            d.shapeFillModeGroup.querySelectorAll('button[data-fill-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (state.isAnimating || !state.shapeTool || getShapeById(state.shapeTool.activeShapeId).open) return;
                    state.shapeTool.fillMode = btn.dataset.fillMode || 'stroke';
                    syncShapeDrawerUI();
                });
            });
        }
        if (d.shapeFillColorInput) {
            const onShapeFillColor = (e) => {
                if (!state.shapeTool) return;
                state.shapeTool.fillColor = e.target.value;
            };
            d.shapeFillColorInput.addEventListener('input', onShapeFillColor);
            d.shapeFillColorInput.addEventListener('change', onShapeFillColor);
        }
        if (d.shapeFillAlphaSlider) {
            d.shapeFillAlphaSlider.addEventListener('input', (e) => {
                if (!state.shapeTool) return;
                const pct = Math.max(5, Math.min(100, parseInt(e.target.value, 10) || 100));
                state.shapeTool.fillAlpha = pct / 100;
                syncShapeDrawerUI();
            });
        }
        if (d.shapeFillInvertBtn) {
            d.shapeFillInvertBtn.addEventListener('click', () => {
                if (state.isAnimating || !state.shapeTool || state.shapeTool.fillMode === 'stroke' || getShapeById(state.shapeTool.activeShapeId).open) return;
                state.shapeTool.fillInverted = !state.shapeTool.fillInverted;
                syncShapeDrawerUI();
            });
        }

        document.addEventListener('pointerdown', (e) => {
            if (state.shapeTool?.pickerOpen) {
                if (!(
                    d.shapePickerPopover?.contains(e.target)
                    || d.toolShapeBtn?.contains(e.target)
                    || d.shapePickerToggleBtn?.contains(e.target)
                )) {
                    toggleShapePicker(false);
                }
            }
        });

        syncShapeDrawerUI();
        renderShapeGrid();
    }

    App.shapes = {
        catalog: SHAPE_CATALOG,
        getShapeById,
        computeShapeGeometry,
        buildPreviewSvg,
        isDraggingShape,
        startShapeDrag,
        updateShapeDrag,
        finishShapeDrag,
        cancelShapeDrag,
        selectShape,
        toggleShapePicker,
        toggleFillPopover,
        syncShapeDrawerUI,
        renderShapeGrid,
        bindEvents
    };
})(window.DrawApp = window.DrawApp || {});
