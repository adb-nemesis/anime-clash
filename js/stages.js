/* ============================================================
   ANIME CLASH 2.0 — CINEMATIC 2.5D PERSPECTIVE ARENAS
   Atmospheric depth fog, vanishing-point floors, wet reflections,
   3D beveled platforms, and foreground parallax silhouettes
   ============================================================ */

window.AC = window.AC || {};

AC.Stages = (function () {
    let activeKey = 'tournament';
    const cache = {};
    let ambientParticles = [];
    let rainSplashes = [];
    let lightningTimer = 0;
    let lightningSeed = 1;

    function createRng(seedStr) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seedStr.length; i++) {
            h ^= seedStr.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return function () {
            h += 0x6D2B79F5;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function buildStageCache(mapKey) {
        if (cache[mapKey]) return cache[mapKey];
        const rng = createRng('stage25d_' + mapKey);
        const data = {};

        if (mapKey === 'shibuya') {
            data.farTowers = Array.from({ length: 18 }, (_, i) => ({
                x: -320 + i * 108 + (rng() - 0.5) * 20,
                w: 74 + Math.floor(rng() * 68),
                h: 260 + Math.floor(rng() * 290),
                antenna: rng() > 0.55,
                spireH: 35 + rng() * 60
            }));
            data.midTowers = Array.from({ length: 12 }, (_, i) => {
                const bw = 128 + Math.floor(rng() * 88);
                const bh = 300 + Math.floor(rng() * 270);
                // Realistic architectural floor-band office windows (not neon candy squares!)
                const bands = [];
                for (let wy = 24; wy < bh - 65; wy += 20) {
                    const lit = rng() > 0.38;
                    if (!lit) continue;
                    const warm = rng() > 0.45;
                    const alpha = 0.14 + rng() * 0.34;
                    const segs = [];
                    for (let wx = 10; wx < bw - 18; wx += 22) {
                        if (rng() > 0.25) segs.push({ x: wx, w: 14 + rng() * 5 });
                    }
                    bands.push({ y: wy, warm, alpha, segs });
                }
                return { x: -280 + i * 168, w: bw, h: bh, bands, setback: rng() > 0.4 };
            });
            data.signs = [
                { x: 165, y: 245, w: 46, h: 170, text: ['渋', '谷', '駅'], col: '#00d8ff', bg: '#071b2b' },
                { x: 520, y: 270, w: 42, h: 148, text: ['格', '闘', '道'], col: '#ff2e7a', bg: '#26081a' },
                { x: 840, y: 220, w: 48, h: 175, text: ['東', '京', '夜'], col: '#ffae2b', bg: '#261806' },
                { x: 1125, y: 265, w: 44, h: 155, text: ['決', '戦', '場'], col: '#b55cff', bg: '#1b0b2b' }
            ];
        } else if (mapKey === 'castle') {
            data.corridors = Array.from({ length: 8 }, (_, i) => ({
                x: -240 + i * 240,
                y: 45 + (i % 3) * 145,
                w: 195 + rng() * 65,
                h: 135 + rng() * 65,
                depth: i % 2 === 0 ? 0.22 : 0.42
            }));
            data.stairs = Array.from({ length: 9 }, (_, i) => ({
                x: -220 + i * 215,
                y: 70 + (i % 3) * 145,
                dir: i % 2 === 0 ? 1 : -1,
                len: 290 + rng() * 140,
                depth: i % 2 === 0 ? 0.30 : 0.56,
                steps: 14
            }));
            data.lanterns = Array.from({ length: 8 }, (_, i) => ({
                x: -40 + i * 195,
                y: 120 + (i % 3) * 95,
                phase: rng() * Math.PI * 2,
                depth: i % 2 === 0 ? 0.32 : 0.52
            }));
        } else if (mapKey === 'leaf') {
            data.clouds = Array.from({ length: 10 }, (_, i) => ({
                x: -220 + i * 195,
                y: 75 + rng() * 155,
                rx: 95 + rng() * 90,
                ry: 22 + rng() * 20,
                spd: 0.1 + rng() * 0.14
            }));
            data.houses = Array.from({ length: 16 }, (_, i) => ({
                x: -260 + i * 115,
                w: 92 + rng() * 54,
                h: 82 + rng() * 98,
                layer: i % 2,
                litWin: rng() > 0.3
            }));
            data.cliffSpurs = Array.from({ length: 11 }, (_, i) => ({
                x: -240 + i * 175,
                peakY: 165 + rng() * 105,
                w: 190 + rng() * 90
            }));
        } else if (mapKey === 'volcano') {
            data.stalactites = Array.from({ length: 18 }, (_, i) => ({
                x: -260 + i * 108,
                w: 48 + rng() * 66,
                h: 95 + rng() * 195,
                depth: i % 2 === 0 ? 0.25 : 0.45
            }));
            data.magmaVeins = Array.from({ length: 12 }, () => {
                const sx = -140 + rng() * 1560;
                const sy = 120 + rng() * 320;
                return {
                    pts: [
                        { x: sx, y: sy },
                        { x: sx + (rng() - 0.5) * 75, y: sy + 60 + rng() * 55 },
                        { x: sx + (rng() - 0.5) * 115, y: sy + 140 + rng() * 75 },
                        { x: sx + (rng() - 0.5) * 130, y: sy + 230 + rng() * 80 }
                    ],
                    phase: rng() * Math.PI * 2,
                    w: 2.5 + rng() * 4
                };
            });
            data.bubbles = Array.from({ length: 11 }, () => ({
                x: 470 + rng() * 340,
                phase: rng() * Math.PI * 2,
                r: 5 + rng() * 8
            }));
        } else if (mapKey === 'tournament') {
            data.clouds = Array.from({ length: 9 }, (_, i) => ({
                x: -240 + i * 215,
                y: 65 + rng() * 145,
                rx: 105 + rng() * 75,
                ry: 28 + rng() * 20,
                spd: 0.14 + rng() * 0.16
            }));
            data.crowd = [];
            for (let row = 0; row < 5; row++) {
                const y = 415 + row * 38;
                for (let x = -280; x < 1640; x += 22) {
                    if (rng() > 0.12) {
                        data.crowd.push({
                            x: x + (rng() - 0.5) * 6,
                            y,
                            phase: rng() * Math.PI * 2,
                            tone: 18 + Math.floor(row * 7 + rng() * 14)
                        });
                    }
                }
            }
        } else if (mapKey === 'ruins') {
            data.clouds = Array.from({ length: 16 }, (_, i) => ({
                x: -320 + i * 148,
                y: 95 + (i % 4) * 115 + rng() * 30,
                rx: 130 + rng() * 110,
                ry: 32 + rng() * 24,
                layer: i % 2,
                spd: 0.16 + rng() * 0.22
            }));
            data.monoliths = Array.from({ length: 8 }, (_, i) => ({
                x: -220 + i * 245,
                y: 175 + Math.floor(rng() * 175),
                w: 62 + Math.floor(rng() * 42),
                h: 360 + Math.floor(rng() * 140),
                phase: rng() * Math.PI * 2,
                hasWaterfall: rng() > 0.55
            }));
        } else if (mapKey === 'namek') {
            data.clouds = Array.from({ length: 10 }, (_, i) => ({
                x: -260 + i * 200,
                y: 65 + rng() * 150,
                rx: 120 + rng() * 85,
                ry: 22 + rng() * 18,
                spd: 0.18 + rng() * 0.2
            }));
            data.mesas = Array.from({ length: 8 }, (_, i) => ({
                x: -200 + i * 235,
                w: 135 + rng() * 110,
                h: 75 + rng() * 115,
                hasTree: rng() > 0.28
            }));
            data.grass = Array.from({ length: 36 }, (_, i) => ({
                x: -180 + i * 46 + rng() * 12,
                h: 14 + rng() * 16,
                phase: rng() * Math.PI * 2
            }));
        }

        cache[mapKey] = data;
        return data;
    }

    function initStage(mapKey) {
        activeKey = mapKey;
        buildStageCache(mapKey);
        ambientParticles = [];
        rainSplashes = [];
        lightningTimer = 0;

        const map = AC.MAPS[mapKey];
        const count = map.ambient === 'rain' ? 110 : map.ambient === 'sakura' ? 44 : map.ambient === 'embers' ? 52 : 30;
        for (let i = 0; i < count; i++) {
            const fg = i % 5 === 0; // 20% foreground depth particles!
            ambientParticles.push({
                x: Math.random() * 1640 - 180,
                y: Math.random() * 700,
                vx: map.ambient === 'rain' ? -6.2 : map.ambient === 'sakura' ? -1.6 - Math.random() * 1.5 : (Math.random() - 0.5) * 1.1,
                vy: map.ambient === 'rain' ? (fg ? 26 : 19) + Math.random() * 5 : map.ambient === 'embers' ? -1.5 - Math.random() * 2.4 : 0.6 + Math.random() * 1.1,
                size: map.ambient === 'rain' ? (fg ? 22 : 14) : (fg ? 6.5 : 3.2) + Math.random() * 3.5,
                rot: Math.random() * Math.PI * 2,
                phase: Math.random() * Math.PI * 2,
                fg
            });
        }
    }

    function updateAmbient() {
        const map = AC.MAPS[activeKey];
        if (!map) return;

        if (map.ambient === 'lightning') {
            if (lightningTimer > 0) lightningTimer--;
            else if (Math.random() < 0.005) {
                lightningTimer = 10;
                lightningSeed = Math.random() * 100;
            }
        }

        for (let i = rainSplashes.length - 1; i >= 0; i--) {
            rainSplashes[i].r += 1.8;
            rainSplashes[i].life -= 0.12;
            if (rainSplashes[i].life <= 0) rainSplashes.splice(i, 1);
        }

        const t = Date.now();
        ambientParticles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.rot += 0.035;
            if (map.ambient === 'sakura') p.x += Math.sin(t * 0.002 + p.phase) * 0.9;
            if (map.ambient === 'embers') {
                p.x += Math.sin(t * 0.004 + p.phase) * 0.65;
                if (p.y < -30) { p.y = 675; p.x = Math.random() * 1520 - 120; }
            } else {
                if (p.y > 655) {
                    if (map.ambient === 'rain' && rainSplashes.length < 28 && Math.random() < 0.45) {
                        rainSplashes.push({ x: p.x, y: 650 + Math.random() * 48, r: 2, life: 0.85 });
                    }
                    p.y = -25;
                    p.x = Math.random() * 1640 - 160;
                }
                if (p.x < -220) p.x = 1520;
                if (p.x > 1540) p.x = -200;
            }
        });
    }

    // --- TRUE 2.5D VANISHING-POINT PERSPECTIVE FLOOR ---
    function draw25DFloor(ctx, mapKey, px, t) {
        const W = AC.CONFIG.WIDTH;
        const H = AC.CONFIG.HEIGHT;
        const FLOOR = AC.CONFIG.FLOOR_Y;
        const BACK_Y = FLOOR - 44; // Back depth edge of fighting plane!
        const vpX = W / 2 - px * 0.18; // Dynamic vanishing point shifted by camera!
        const vpY = 310;

        // 1. Base Perspective Ground Surface Gradient
        const fg = ctx.createLinearGradient(0, BACK_Y, 0, H + 120);
        if (mapKey === 'shibuya') {
            fg.addColorStop(0, '#141724'); fg.addColorStop(0.32, '#1e2233'); fg.addColorStop(1, '#090b12');
        } else if (mapKey === 'castle') {
            fg.addColorStop(0, '#3a1f12'); fg.addColorStop(0.35, '#59331d'); fg.addColorStop(1, '#1d0d06');
        } else if (mapKey === 'volcano') {
            fg.addColorStop(0, '#241a1d'); fg.addColorStop(0.35, '#332428'); fg.addColorStop(1, '#110a0c');
        } else if (mapKey === 'tournament') {
            fg.addColorStop(0, '#c8b891'); fg.addColorStop(0.38, '#dfd2af'); fg.addColorStop(1, '#7c6d4d');
        } else if (mapKey === 'ruins') {
            fg.addColorStop(0, '#444e69'); fg.addColorStop(0.35, '#606d8c'); fg.addColorStop(1, '#202638');
        } else if (mapKey === 'ua') {
            fg.addColorStop(0, '#9fb0c7'); fg.addColorStop(0.35, '#ccd7e6'); fg.addColorStop(1, '#58677d');
        } else if (mapKey === 'leaf') {
            fg.addColorStop(0, '#6e3b24'); fg.addColorStop(0.35, '#8f5032'); fg.addColorStop(1, '#2e150b');
        } else {
            fg.addColorStop(0, '#155c3c'); fg.addColorStop(0.35, '#1d754b'); fg.addColorStop(1, '#0a291a');
        }
        ctx.fillStyle = fg;
        ctx.fillRect(-500, BACK_Y, W + 1000, H - BACK_Y + 180);

        // 2. Crisp Back Edge Curb / Horizon Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-500, BACK_Y, W + 1000, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(-500, BACK_Y, W + 1000, 2);

        // 3. Vanishing-Point Perspective Floor Grid / Planks / Tiles!
        ctx.save();
        ctx.beginPath();
        ctx.rect(-500, BACK_Y, W + 1000, H - BACK_Y + 180);
        ctx.clip();

        const tileAlpha = (mapKey === 'tournament' || mapKey === 'ua' || mapKey === 'castle') ? 0.24 : 0.14;
        ctx.strokeStyle = mapKey === 'shibuya' ? 'rgba(130, 175, 255, 0.13)' : `rgba(0, 0, 0, ${tileAlpha})`;
        ctx.lineWidth = 2;

        // Perspective receding lines from vanishing point
        for (let i = -14; i <= 14; i++) {
            const topX = vpX + i * 95;
            const dx = topX - vpX;
            const dy = BACK_Y - vpY;
            const scaleToBottom = (H + 150 - vpY) / dy;
            ctx.beginPath();
            ctx.moveTo(topX, BACK_Y);
            ctx.lineTo(vpX + dx * scaleToBottom, H + 150);
            ctx.stroke();
        }

        // Foreshortened horizontal depth lines (tighter near back, wider near camera!)
        [0, 14, 34, 62, 100, 150].forEach(off => {
            ctx.beginPath();
            ctx.moveTo(-500, BACK_Y + off);
            ctx.lineTo(W + 500, BACK_Y + off);
            ctx.stroke();
        });

        // Stage-Specific 2.5D Floor Highlights & Wet Reflections
        if (mapKey === 'shibuya') {
            // Shimmering Wet-Asphalt Neon Reflections!
            const refls = [
                { x: 185 - px * 0.3, col: '#00d8ff', w: 68 },
                { x: 540 - px * 0.3, col: '#ff2e7a', w: 62 },
                { x: 860 - px * 0.3, col: '#ffae2b', w: 72 },
                { x: 1140 - px * 0.3, col: '#b55cff', w: 64 }
            ];
            refls.forEach(r => {
                const rg = ctx.createLinearGradient(0, BACK_Y, 0, H + 40);
                rg.addColorStop(0, r.col);
                rg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.22 + Math.sin(t * 0.005 + r.x) * 0.04;
                ctx.fillStyle = rg;
                ctx.beginPath();
                ctx.moveTo(r.x - r.w * 0.4, BACK_Y);
                ctx.lineTo(r.x + r.w * 0.4, BACK_Y);
                ctx.lineTo(r.x + r.w * 1.15, H + 40);
                ctx.lineTo(r.x - r.w * 1.15, H + 40);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            });
            // Perspective dashed yellow highway centerline
            ctx.fillStyle = 'rgba(255, 200, 40, 0.55)';
            for (let x = -200; x < 1500; x += 120) {
                ctx.fillRect(x, FLOOR + 12, 62, 6);
            }
            // Rain puddle ripples
            ctx.strokeStyle = 'rgba(180, 225, 255, 0.42)';
            ctx.lineWidth = 1.4;
            rainSplashes.forEach(sp => {
                ctx.globalAlpha = Math.max(0, sp.life);
                ctx.beginPath();
                ctx.ellipse(sp.x, sp.y, sp.r * 2.2, sp.r * 0.45, 0, 0, Math.PI * 2);
                ctx.stroke();
            });
            ctx.globalAlpha = 1;
        } else if (mapKey === 'ua') {
            // Crisp white sports arena ring markings
            ctx.strokeStyle = 'rgba(0, 95, 255, 0.55)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-400, BACK_Y + 12); ctx.lineTo(W + 400, BACK_Y + 12);
            ctx.moveTo(-400, FLOOR + 32); ctx.lineTo(W + 400, FLOOR + 32);
            ctx.stroke();
        } else if (mapKey === 'castle') {
            // Warm polished wood specular sheen
            const sheen = ctx.createLinearGradient(0, BACK_Y, 0, FLOOR + 60);
            sheen.addColorStop(0, 'rgba(255, 195, 110, 0.18)');
            sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(-500, BACK_Y, W + 1000, 140);
        }

        // Combat-Line subtle grounding indicator (where fighters stand)
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-400, FLOOR); ctx.lineTo(W + 400, FLOOR);
        ctx.stroke();
        ctx.restore();
    }

    // --- 2.5D BEVELED EXTRUDED PLATFORMS ---
    function draw25DPlatform(ctx, plat, mapKey) {
        const x = plat.x, y = plat.y, w = plat.w;
        const map = AC.MAPS[mapKey];
        ctx.save();

        // Ambient Occlusion Soft Drop Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.roundRect(x + 6, y + 18, w - 12, 12, 6);
        ctx.fill();

        // 2.5D Top Perspective Plane (Beveled Trapezoid!)
        const topH = 10;
        const inset = 12;
        const topGrad = ctx.createLinearGradient(0, y - topH, 0, y);
        topGrad.addColorStop(0, mapKey === 'castle' ? '#9e663d' : (mapKey === 'volcano' ? '#5e464c' : (mapKey === 'namek' ? '#eef8f4' : '#8fa2bf')));
        topGrad.addColorStop(1, map.floor);
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.moveTo(x + inset, y - topH);
        ctx.lineTo(x + w - inset, y - topH);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();

        // Front Extruded Thickness Face
        const frontGrad = ctx.createLinearGradient(0, y, 0, y + 20);
        frontGrad.addColorStop(0, map.floor);
        frontGrad.addColorStop(1, '#0e1018');
        ctx.fillStyle = frontGrad;
        ctx.fillRect(x, y, w, 20);

        // Specular Rim Edge Highlight
        ctx.fillStyle = map.accent;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x, y, w, 3);
        ctx.globalAlpha = 1;

        // Crisp dark architectural outline
        ctx.strokeStyle = 'rgba(6,8,14,0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, 20);

        // Volcano molten underglow on platform!
        if (mapKey === 'volcano') {
            ctx.fillStyle = 'rgba(255, 80, 10, 0.45)';
            ctx.fillRect(x + 4, y + 16, w - 8, 4);
        }
        ctx.restore();
    }

    function drawStage(ctx, mapKey, camX = 640, t = Date.now(), matchInfo = null) {
        const map = AC.MAPS[mapKey];
        const data = buildStageCache(mapKey);
        const W = AC.CONFIG.WIDTH;
        const H = AC.CONFIG.HEIGHT;
        const FLOOR = AC.CONFIG.FLOOR_Y;
        const BACK_Y = FLOOR - 44;
        const px = camX - W / 2;

        // 1. Cinematic Multi-Stop Sky
        const sky = ctx.createLinearGradient(0, -140, 0, BACK_Y);
        if (mapKey === 'shibuya') {
            sky.addColorStop(0, '#040611'); sky.addColorStop(0.55, '#0f142e'); sky.addColorStop(1, '#27153d');
        } else if (mapKey === 'leaf') {
            sky.addColorStop(0, '#181e42'); sky.addColorStop(0.42, '#8c3b50'); sky.addColorStop(0.78, '#eb7a44'); sky.addColorStop(1, '#ffd485');
        } else if (mapKey === 'volcano') {
            sky.addColorStop(0, '#090305'); sky.addColorStop(0.55, '#2b0809'); sky.addColorStop(1, '#751c08');
        } else if (mapKey === 'castle') {
            sky.addColorStop(0, '#0e0604'); sky.addColorStop(0.6, '#261009'); sky.addColorStop(1, '#4a1f0f');
        } else if (mapKey === 'ruins') {
            sky.addColorStop(0, '#0d1833'); sky.addColorStop(0.52, '#2a4678'); sky.addColorStop(1, '#9cc2eb');
        } else if (mapKey === 'tournament') {
            sky.addColorStop(0, '#1854b5'); sky.addColorStop(0.55, '#5ba4f0'); sky.addColorStop(1, '#d9ecff');
        } else if (mapKey === 'ua') {
            sky.addColorStop(0, '#0f2759'); sky.addColorStop(0.52, '#2a64b8'); sky.addColorStop(1, '#b8dcff');
        } else {
            sky.addColorStop(0, '#0f4742'); sky.addColorStop(0.5, '#2ba383'); sky.addColorStop(1, '#9ef0c8');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(-500, -280, W + 1000, BACK_Y + 320);

        // 2. Stage-Specific Multi-Layer 2.5D Environment Art
        ctx.save();
        if (mapKey === 'shibuya') {
            // Far hazy skyline (Depth 0.14)
            ctx.save();
            ctx.translate(-px * 0.14, 0);
            ctx.fillStyle = '#0c1026';
            data.farTowers.forEach(b => {
                ctx.fillRect(b.x, BACK_Y - b.h, b.w, b.h);
                if (b.antenna) {
                    ctx.fillStyle = '#18203d';
                    ctx.fillRect(b.x + b.w * 0.48, BACK_Y - b.h - b.spireH, 3, b.spireH);
                    if (Math.sin(t * 0.004 + b.x) > 0) {
                        AC.VFX.drawGlow(ctx, b.x + b.w * 0.48 + 1.5, BACK_Y - b.h - b.spireH, 12, '#ff1a3c', 0.85);
                    }
                    ctx.fillStyle = '#0c1026';
                }
            });
            ctx.restore();

            // Atmospheric city horizon fog separating far & mid skyline
            const fog = ctx.createLinearGradient(0, 260, 0, BACK_Y);
            fog.addColorStop(0, 'rgba(38, 22, 68, 0)');
            fog.addColorStop(1, 'rgba(54, 24, 88, 0.55)');
            ctx.fillStyle = fog;
            ctx.fillRect(-450, 260, W + 900, BACK_Y - 260);

            // Mid architectural high-rises with realistic muted window bands (Depth 0.30)
            ctx.save();
            ctx.translate(-px * 0.30, 0);
            data.midTowers.forEach(b => {
                const topY = BACK_Y - b.h;
                // Building body with subtle directional shadow plane
                const bg = ctx.createLinearGradient(b.x, topY, b.x + b.w, topY);
                bg.addColorStop(0, '#101424');
                bg.addColorStop(0.75, '#171c32');
                bg.addColorStop(1, '#090c17');
                ctx.fillStyle = bg;
                ctx.fillRect(b.x, topY, b.w, b.h);
                if (b.setback) {
                    ctx.fillRect(b.x + b.w * 0.16, topY - 28, b.w * 0.68, 28);
                }
                // Architectural edge rim highlight
                ctx.fillStyle = 'rgba(120, 170, 255, 0.14)';
                ctx.fillRect(b.x, topY, 2, b.h);

                b.bands.forEach(band => {
                    ctx.fillStyle = band.warm
                        ? `rgba(255, 212, 148, ${band.alpha})`
                        : `rgba(168, 218, 255, ${band.alpha})`;
                    band.segs.forEach(seg => {
                        ctx.fillRect(b.x + seg.x, topY + band.y, seg.w, 8);
                    });
                });
            });

            // Authentic Vertical Japanese Neon Signboards with soft pre-baked bloom!
            data.signs.forEach(sg => {
                AC.VFX.drawGlow(ctx, sg.x + sg.w / 2, sg.y + sg.h / 2, 115, sg.col, 0.34);
                ctx.fillStyle = sg.bg;
                ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
                ctx.strokeStyle = sg.col;
                ctx.lineWidth = 3;
                ctx.strokeRect(sg.x, sg.y, sg.w, sg.h);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 28px sans-serif';
                ctx.textAlign = 'center';
                sg.text.forEach((ch, idx) => {
                    ctx.fillText(ch, sg.x + sg.w / 2, sg.y + 44 + idx * 46);
                });
            });

            // Modern sleek streetlamp poles + soft volumetric mist halos (NOT hard grey triangles!)
            for (let x = 70; x <= 1220; x += 380) {
                ctx.fillStyle = '#1b2030';
                ctx.fillRect(x, BACK_Y - 250, 7, 250);
                ctx.fillRect(x, BACK_Y - 250, 34, 5);
                AC.VFX.drawGlow(ctx, x + 28, BACK_Y - 245, 78, '#99ddff', 0.45);
                const mist = ctx.createRadialGradient(x + 28, BACK_Y - 120, 10, x + 28, BACK_Y - 40, 165);
                mist.addColorStop(0, 'rgba(155, 215, 255, 0.16)');
                mist.addColorStop(1, 'rgba(155, 215, 255, 0)');
                ctx.fillStyle = mist;
                ctx.beginPath(); ctx.arc(x + 28, BACK_Y - 120, 165, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();

        } else if (mapKey === 'castle') {
            // Deep Receding 3D Shoji Architecture (Depth 0.16)
            ctx.save();
            ctx.translate(-px * 0.16, 0);
            for (let x = -320; x < 1680; x += 185) {
                for (let y = 10; y < 560; y += 210) {
                    const panelG = ctx.createLinearGradient(x, y, x, y + 185);
                    panelG.addColorStop(0, '#c97e38');
                    panelG.addColorStop(0.5, '#f2c47c');
                    panelG.addColorStop(1, '#7a3c19');
                    ctx.fillStyle = panelG;
                    ctx.fillRect(x + 14, y + 12, 156, 180);
                    // Crisp dark mahogany kumiko lattice
                    ctx.strokeStyle = '#261108';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + 14, y + 12, 156, 180);
                    ctx.lineWidth = 1.6;
                    for (let gx = x + 53; gx < x + 165; gx += 39) {
                        ctx.beginPath(); ctx.moveTo(gx, y + 12); ctx.lineTo(gx, y + 192); ctx.stroke();
                    }
                    for (let gy = y + 48; gy < y + 190; gy += 36) {
                        ctx.beginPath(); ctx.moveTo(x + 14, gy); ctx.lineTo(x + 170, gy); ctx.stroke();
                    }
                    // Heavy architectural shadow beam casting diagonally
                    ctx.fillStyle = 'rgba(16, 6, 4, 0.42)';
                    ctx.beginPath();
                    ctx.moveTo(x + 14, y + 12); ctx.lineTo(x + 170, y + 12); ctx.lineTo(x + 170, y + 44); ctx.lineTo(x + 14, y + 72);
                    ctx.closePath(); ctx.fill();
                }
            }
            ctx.restore();

            // Warm Atmospheric Haze
            const haze = ctx.createRadialGradient(W / 2, 340, 80, W / 2, 340, 760);
            haze.addColorStop(0, 'rgba(255, 165, 65, 0.14)');
            haze.addColorStop(1, 'rgba(12, 5, 3, 0.62)');
            ctx.fillStyle = haze;
            ctx.fillRect(-450, -100, W + 900, BACK_Y + 140);

            // Multi-Depth Perspective Wooden Staircases with carved steps & banisters
            data.stairs.forEach(st => {
                const drift = Math.sin(t * 0.0009 + st.x * 0.01) * 14;
                ctx.save();
                ctx.translate(-px * st.depth, drift);
                const ex = st.x + st.dir * st.len;
                const ey = st.y + st.len * 0.68;

                // Underside dark cedar beam
                ctx.fillStyle = st.depth > 0.4 ? '#361b0e' : '#241108';
                ctx.strokeStyle = '#120703';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(st.x, st.y); ctx.lineTo(ex, ey);
                ctx.lineTo(ex, ey + 34); ctx.lineTo(st.x, st.y + 34);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                // Individual staircase steps along top edge
                ctx.fillStyle = '#734224';
                for (let k = 0; k < st.steps; k++) {
                    const f = k / st.steps;
                    const sx = st.x + (ex - st.x) * f;
                    const sy = st.y + (ey - st.y) * f;
                    ctx.fillRect(sx - 8, sy - 6, 16, 7);
                }

                // Handrail & posts
                ctx.strokeStyle = '#b5743f';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(st.x, st.y - 26); ctx.lineTo(ex, ey - 26);
                ctx.stroke();
                ctx.lineWidth = 2;
                for (let k = 0; k <= 4; k++) {
                    const f = k / 4;
                    const sx = st.x + (ex - st.x) * f;
                    const sy = st.y + (ey - st.y) * f;
                    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 26); ctx.stroke();
                }
                ctx.restore();
            });

            // Swaying Japanese Lanterns with warm soft bloom
            data.lanterns.forEach(l => {
                const lx = l.x - px * l.depth;
                const ly = l.y + Math.sin(t * 0.0025 + l.phase) * 6;
                AC.VFX.drawGlow(ctx, lx, ly, 75, '#ff9d3b', 0.48);
                ctx.strokeStyle = '#1f0e06'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(lx, -120); ctx.lineTo(lx, ly - 16); ctx.stroke();
                ctx.fillStyle = '#ffdb8a';
                ctx.beginPath(); ctx.roundRect(lx - 11, ly - 16, 22, 32, 6); ctx.fill();
                ctx.strokeStyle = '#2e1308'; ctx.lineWidth = 2.2; ctx.stroke();
            });

        } else if (mapKey === 'leaf') {
            // Makoto Shinkai Sun Disc + Atmospheric Sunset Bloom
            const sx = 640 - px * 0.08, sy = 250;
            AC.VFX.drawGlow(ctx, sx, sy, 260, '#ffaa55', 0.65);
            ctx.fillStyle = '#fff5d6';
            ctx.beginPath(); ctx.arc(sx, sy, 52, 0, Math.PI * 2); ctx.fill();

            // Lit Twilight Clouds
            data.clouds.forEach(c => {
                const cx = ((c.x + t * 0.014 * c.spd) % 2000) - 240 - px * 0.11;
                const cg = ctx.createLinearGradient(0, c.y - c.ry, 0, c.y + c.ry);
                cg.addColorStop(0, 'rgba(68, 42, 74, 0.55)');
                cg.addColorStop(1, 'rgba(255, 175, 110, 0.72)');
                ctx.fillStyle = cg;
                ctx.beginPath(); ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2); ctx.fill();
            });

            // Dramatic Layered Twilight Mountain Range + Carved Hokage Cliff Silhouette
            ctx.save();
            ctx.translate(-px * 0.16, 0);
            // Far misty purple mountain range
            ctx.fillStyle = '#472538';
            ctx.beginPath();
            ctx.moveTo(-360, BACK_Y); ctx.lineTo(-120, 200); ctx.lineTo(180, 265);
            ctx.lineTo(520, 175); ctx.lineTo(860, 240); ctx.lineTo(1240, 185);
            ctx.lineTo(1660, 270); ctx.lineTo(1660, BACK_Y);
            ctx.closePath(); ctx.fill();

            // Mid Sculpted Terraced Cliff Face with Sunset Facet Lighting
            const cliffGrad = ctx.createLinearGradient(0, 190, 0, BACK_Y);
            cliffGrad.addColorStop(0, '#783836');
            cliffGrad.addColorStop(0.6, '#4d2125');
            cliffGrad.addColorStop(1, '#261016');
            ctx.fillStyle = cliffGrad;
            ctx.beginPath();
            ctx.moveTo(-340, BACK_Y);
            data.cliffSpurs.forEach(sp => {
                ctx.lineTo(sp.x, sp.peakY + 55);
                ctx.lineTo(sp.x + sp.w * 0.42, sp.peakY + 12);
                ctx.lineTo(sp.x + sp.w * 0.85, sp.peakY + 46);
            });
            ctx.lineTo(1750, BACK_Y);
            ctx.closePath(); ctx.fill();

            // Dramatic Sunset Cliff Rim Ridges & Pine Forest Treeline
            ctx.strokeStyle = 'rgba(255, 190, 115, 0.35)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            data.cliffSpurs.forEach((sp, idx) => {
                if (idx === 0) ctx.moveTo(sp.x, sp.peakY + 55);
                else ctx.lineTo(sp.x, sp.peakY + 55);
                ctx.lineTo(sp.x + sp.w * 0.42, sp.peakY + 12);
            });
            ctx.stroke();

            // Layered Pine Silhouettes along ridge
            ctx.fillStyle = '#241219';
            for (let tx = -260; tx < 1560; tx += 44) {
                const ty = 375 + Math.sin(tx * 0.015) * 26;
                ctx.beginPath();
                ctx.moveTo(tx, ty - 38); ctx.lineTo(tx - 16, ty + 24); ctx.lineTo(tx + 16, ty + 24);
                ctx.closePath(); ctx.fill();
            }
            ctx.restore();

            // Golden Sunset Valley Mist separating mountain & village
            const vMist = ctx.createLinearGradient(0, 340, 0, BACK_Y);
            vMist.addColorStop(0, 'rgba(255, 165, 95, 0)');
            vMist.addColorStop(1, 'rgba(255, 175, 105, 0.42)');
            ctx.fillStyle = vMist;
            ctx.fillRect(-450, 340, W + 900, BACK_Y - 340);

            // Layered Japanese Village Rooftops with Warm Glowing Windows (Depth 0.34)
            ctx.save();
            ctx.translate(-px * 0.34, 0);
            data.houses.forEach(h => {
                ctx.fillStyle = h.layer ? '#2d161b' : '#3e1f22';
                ctx.fillRect(h.x, BACK_Y - h.h, h.w, h.h);
                // Swept eaves pagoda roof
                ctx.fillStyle = '#221015';
                ctx.beginPath();
                ctx.moveTo(h.x - 16, BACK_Y - h.h + 4);
                ctx.quadraticCurveTo(h.x + h.w / 2, BACK_Y - h.h - 32, h.x + h.w + 16, BACK_Y - h.h + 4);
                ctx.closePath(); ctx.fill();
                // Sunset roof ridge highlight
                ctx.strokeStyle = 'rgba(255, 185, 110, 0.45)'; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(h.x - 14, BACK_Y - h.h + 2);
                ctx.quadraticCurveTo(h.x + h.w / 2, BACK_Y - h.h - 30, h.x + h.w + 14, BACK_Y - h.h + 2);
                ctx.stroke();
                if (h.litWin) {
                    ctx.fillStyle = 'rgba(255, 205, 115, 0.72)';
                    ctx.fillRect(h.x + h.w * 0.25, BACK_Y - h.h + 22, 16, 18);
                    ctx.fillRect(h.x + h.w * 0.6, BACK_Y - h.h + 22, 16, 18);
                }
            });
            ctx.restore();

        } else if (mapKey === 'volcano') {
            // Molten Bottom Cavern Illumination
            const glow = ctx.createLinearGradient(0, 220, 0, BACK_Y);
            glow.addColorStop(0, 'rgba(255, 50, 0, 0)');
            glow.addColorStop(1, 'rgba(255, 85, 15, 0.48)');
            ctx.fillStyle = glow;
            ctx.fillRect(-450, 220, W + 900, BACK_Y - 220);

            // Distant Obsidian Arch Pillars (Depth 0.2)
            ctx.save();
            ctx.translate(-px * 0.2, 0);
            ctx.fillStyle = '#140608';
            for (let x = -180; x < 1560; x += 340) {
                ctx.beginPath();
                ctx.moveTo(x, BACK_Y); ctx.lineTo(x + 35, 120);
                ctx.lineTo(x + 125, 120); ctx.lineTo(x + 160, BACK_Y);
                ctx.closePath(); ctx.fill();
            }
            // Pulsing Molten Magma Veins
            data.magmaVeins.forEach(v => {
                const p = 0.55 + Math.sin(t * 0.004 + v.phase) * 0.35;
                ctx.strokeStyle = `rgba(255, 105, 20, ${p})`;
                ctx.lineWidth = v.w;
                ctx.beginPath();
                ctx.moveTo(v.pts[0].x, v.pts[0].y);
                for (let k = 1; k < v.pts.length; k++) ctx.lineTo(v.pts[k].x, v.pts[k].y);
                ctx.stroke();
                ctx.strokeStyle = `rgba(255, 235, 140, ${p * 0.7})`;
                ctx.lineWidth = Math.max(1, v.w * 0.35);
                ctx.stroke();
            });
            ctx.restore();

            // Jagged Hanging Basalt Stalactites with Crimson Rim-Light!
            data.stalactites.forEach(s => {
                ctx.save();
                ctx.translate(-px * s.depth, 0);
                ctx.fillStyle = s.depth > 0.3 ? '#120507' : '#1e090c';
                ctx.beginPath();
                ctx.moveTo(s.x, -160);
                ctx.lineTo(s.x + s.w * 0.46, s.h);
                ctx.lineTo(s.x + s.w, -160);
                ctx.closePath(); ctx.fill();
                // Warm magma bounce-light rim
                ctx.strokeStyle = 'rgba(255, 95, 25, 0.38)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(s.x + s.w * 0.25, s.h * 0.5); ctx.lineTo(s.x + s.w * 0.46, s.h); ctx.lineTo(s.x + s.w * 0.72, s.h * 0.5);
                ctx.stroke();
                ctx.restore();
            });

        } else if (mapKey === 'tournament') {
            // Volumetric Golden Sun
            AC.VFX.drawGlow(ctx, 1020 - px * 0.08, 125, 230, '#fff2b8', 0.65);

            // Sculpted Sunlit Cumulus Clouds
            data.clouds.forEach(c => {
                const cx = ((c.x + t * 0.016 * c.spd) % 2050) - 260 - px * 0.12;
                const cg = ctx.createLinearGradient(0, c.y - c.ry, 0, c.y + c.ry);
                cg.addColorStop(0, 'rgba(255,255,255,0.92)');
                cg.addColorStop(1, 'rgba(175,205,245,0.55)');
                ctx.fillStyle = cg;
                ctx.beginPath();
                ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
                ctx.ellipse(cx - c.rx * 0.4, c.y + 8, c.rx * 0.55, c.ry * 0.72, 0, 0, Math.PI * 2);
                ctx.ellipse(cx + c.rx * 0.42, c.y + 6, c.rx * 0.52, c.ry * 0.68, 0, 0, Math.PI * 2);
                ctx.fill();
            });

            // Distant Misty Coastal Mountains + Classical Pagoda Roof (Depth 0.2)
            ctx.save();
            ctx.translate(-px * 0.2, 0);
            ctx.fillStyle = 'rgba(72, 118, 178, 0.55)';
            ctx.beginPath();
            ctx.moveTo(-300, BACK_Y); ctx.lineTo(160, 260); ctx.lineTo(440, 340);
            ctx.lineTo(860, 230); ctx.lineTo(1320, 310); ctx.lineTo(1650, BACK_Y);
            ctx.closePath(); ctx.fill();

            ctx.fillStyle = '#254a42';
            ctx.beginPath(); ctx.moveTo(410, 310); ctx.quadraticCurveTo(640, 215, 870, 310); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#9e2a2b';
            ctx.fillRect(485, 310, 310, 110);
            ctx.restore();

            // Stone Stadium Bleachers + Atmospheric Silhouetted Crowd (Depth 0.34)
            ctx.save();
            ctx.translate(-px * 0.34, 0);
            ctx.fillStyle = '#362d2a';
            ctx.fillRect(-350, 395, 2100, BACK_Y - 395);
            for (let row = 0; row < 5; row++) {
                ctx.fillStyle = row % 2 === 0 ? '#473c36' : '#3d322d';
                ctx.fillRect(-350, 412 + row * 38, 2100, 14);
            }
            data.crowd.forEach(sp => {
                const bob = Math.sin(t * 0.008 + sp.phase) * 2.5;
                ctx.fillStyle = `rgb(${sp.tone}, ${sp.tone - 2}, ${sp.tone + 6})`;
                ctx.beginPath(); ctx.arc(sp.x, sp.y - 10 + bob, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillRect(sp.x - 8, sp.y - 4 + bob, 16, 16);
            });

            // Sculpted Classical Stone Columns with Shadow Side + Brocade Kanji Banners
            for (let x = -110; x <= 1410; x += 380) {
                const colG = ctx.createLinearGradient(x, 0, x + 58, 0);
                colG.addColorStop(0, '#f0e4c8'); colG.addColorStop(0.65, '#cbb98e'); colG.addColorStop(1, '#7a6c4d');
                ctx.fillStyle = colG;
                ctx.fillRect(x, 70, 58, BACK_Y - 70);
                ctx.fillStyle = '#f2e8cf';
                ctx.fillRect(x - 10, 62, 78, 20);
            }
            [380, 820].forEach(bx => {
                const sway = Math.sin(t * 0.003 + bx) * 6;
                const bGrad = ctx.createLinearGradient(bx, 115, bx + 90, 325);
                bGrad.addColorStop(0, '#b51729'); bGrad.addColorStop(1, '#6b0a17');
                ctx.fillStyle = bGrad;
                ctx.beginPath();
                ctx.moveTo(bx, 115); ctx.lineTo(bx + 88, 115);
                ctx.lineTo(bx + 88 + sway, 325); ctx.lineTo(bx + 44 + sway, 300); ctx.lineTo(bx + sway, 325);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#e8b948'; ctx.lineWidth = 3; ctx.stroke();
                ctx.fillStyle = '#ffe082'; ctx.font = 'bold 38px serif'; ctx.textAlign = 'center';
                ctx.fillText('武', bx + 44 + sway * 0.3, 175);
                ctx.fillText('道', bx + 44 + sway * 0.5, 226);
                ctx.fillText('会', bx + 44 + sway * 0.7, 276);
            });
            ctx.restore();

        } else if (mapKey === 'ruins') {
            // Sweeping Volumetric God-Rays
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 4; i++) {
                const gx = 120 + i * 320 - px * 0.12;
                const ray = ctx.createLinearGradient(gx, -80, gx + 200, BACK_Y);
                ray.addColorStop(0, 'rgba(180, 220, 255, 0.16)');
                ray.addColorStop(1, 'rgba(180, 220, 255, 0)');
                ctx.fillStyle = ray;
                ctx.beginPath();
                ctx.moveTo(gx, -80); ctx.lineTo(gx + 120, -80);
                ctx.lineTo(gx + 340, BACK_Y); ctx.lineTo(gx + 140, BACK_Y);
                ctx.closePath(); ctx.fill();
            }
            ctx.restore();

            // Multi-layer Sea of Clouds
            data.clouds.forEach(c => {
                const cx = ((c.x + t * 0.018 * c.spd) % 2100) - 320 - px * (c.layer ? 0.22 : 0.10);
                ctx.fillStyle = c.layer ? 'rgba(210, 228, 255, 0.25)' : 'rgba(145, 175, 230, 0.18)';
                ctx.beginPath(); ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2); ctx.fill();
            });

            // Floating Ancient Monolith Ruins + Glowing Runes + Cascading Waterfalls
            ctx.save();
            ctx.translate(-px * 0.34, 0);
            data.monoliths.forEach(m => {
                const fy = Math.sin(t * 0.0014 + m.phase) * 9;
                const mg = ctx.createLinearGradient(m.x, 0, m.x + m.w, 0);
                mg.addColorStop(0, '#6a7ca3'); mg.addColorStop(0.65, '#485575'); mg.addColorStop(1, '#222a3e');
                ctx.fillStyle = mg;
                ctx.beginPath();
                ctx.moveTo(m.x, m.y + fy + 20); ctx.lineTo(m.x + m.w * 0.35, m.y + fy);
                ctx.lineTo(m.x + m.w, m.y + fy + 16); ctx.lineTo(m.x + m.w, BACK_Y); ctx.lineTo(m.x, BACK_Y);
                ctx.closePath(); ctx.fill();

                // Glowing Cyan Ancient Rune Line
                ctx.strokeStyle = 'rgba(110, 235, 255, 0.55)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(m.x + m.w * 0.45, m.y + fy + 38);
                ctx.lineTo(m.x + m.w * 0.45, m.y + fy + 150);
                ctx.stroke();

                if (m.hasWaterfall) {
                    const wf = ctx.createLinearGradient(0, m.y + fy + 40, 0, BACK_Y);
                    wf.addColorStop(0, 'rgba(180, 235, 255, 0.48)');
                    wf.addColorStop(1, 'rgba(180, 235, 255, 0.05)');
                    ctx.fillStyle = wf;
                    ctx.fillRect(m.x + m.w - 16, m.y + fy + 40, 12, BACK_Y - (m.y + fy + 40));
                }
            });
            ctx.restore();

        } else if (mapKey === 'ua') {
            // Sweeping Stadium Volumetric Floodlights
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 4; i++) {
                const ang = Math.sin(t * 0.0011 + i * 1.45) * 0.32;
                ctx.save();
                ctx.translate(150 + i * 330 - px * 0.16, BACK_Y - 120);
                ctx.rotate(ang);
                const beam = ctx.createLinearGradient(0, 0, 0, -540);
                beam.addColorStop(0, 'rgba(195, 235, 255, 0.24)');
                beam.addColorStop(1, 'rgba(195, 235, 255, 0)');
                ctx.fillStyle = beam;
                ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-92, -540); ctx.lineTo(92, -540); ctx.lineTo(22, 0); ctx.fill();
                ctx.restore();
            }
            ctx.restore();

            // Curved Architectural Stadium Canopy & Tiered Seating (Depth 0.28)
            ctx.save();
            ctx.translate(-px * 0.28, 0);
            ctx.fillStyle = '#263a5e';
            ctx.fillRect(-350, 340, 2000, BACK_Y - 340);
            for (let y = 355; y < BACK_Y; y += 22) {
                ctx.fillStyle = 'rgba(255,255,255,0.06)';
                ctx.fillRect(-350, y, 2000, 6);
            }
            ctx.strokeStyle = '#3876d4';
            ctx.lineWidth = 10;
            for (let x = -220; x < 1680; x += 270) {
                ctx.beginPath(); ctx.arc(x, 340, 135, Math.PI, 0); ctx.stroke();
            }

            // Sleek Dark-Glass Live Jumbotron with Scanlines!
            const jx = 325, jy = 82, jw = 630, jh = 220;
            ctx.fillStyle = '#090b14';
            ctx.fillRect(jx, jy, jw, jh);
            ctx.strokeStyle = '#f5b544'; ctx.lineWidth = 3;
            ctx.strokeRect(jx, jy, jw, jh);
            ctx.fillStyle = '#f5b544';
            ctx.font = "700 18px 'Chakra Petch', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('U.A. SPORTS FESTIVAL  //  LIVE ARENA FEED', 640, jy + 38);
            if (matchInfo && matchInfo.p1 && matchInfo.p2) {
                ctx.fillStyle = '#f5f1e8';
                ctx.font = "400 48px 'Bebas Neue', sans-serif";
                ctx.fillText(`${matchInfo.p1.data.name.toUpperCase()}  VS  ${matchInfo.p2.data.name.toUpperCase()}`, 640, jy + 114);
                const p1r = Math.max(0, matchInfo.p1.health / AC.CONFIG.MAX_HEALTH);
                const p2r = Math.max(0, matchInfo.p2.health / AC.CONFIG.MAX_HEALTH);
                ctx.fillStyle = '#181a28';
                ctx.fillRect(jx + 42, jy + 148, 250, 20);
                ctx.fillRect(jx + jw - 292, jy + 148, 250, 20);
                ctx.fillStyle = '#2e8bff'; ctx.fillRect(jx + 42, jy + 148, 250 * p1r, 20);
                ctx.fillStyle = '#e62434'; ctx.fillRect(jx + jw - 292 + 250 * (1 - p2r), jy + 148, 250 * p2r, 20);
            } else {
                ctx.fillStyle = '#f5b544';
                ctx.font = "400 58px 'Bebas Neue', sans-serif";
                ctx.fillText('PLUS ULTRA', 640, jy + 134);
            }
            // Subtle CRT scanlines on jumbotron
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            for (let sy = jy; sy < jy + jh; sy += 6) ctx.fillRect(jx, sy, jw, 2);
            ctx.restore();

        } else if (mapKey === 'namek') {
            // Three Alien Suns with Soft Optical Bloom!
            [
                { x: 255, y: 140, r: 44, c: '#fff8b3' },
                { x: 845, y: 175, r: 30, c: '#ffd980' },
                { x: 1120, y: 105, r: 20, c: '#ffffff' }
            ].forEach(s => {
                const sx = s.x - px * 0.08;
                AC.VFX.drawGlow(ctx, sx, s.y, s.r * 3.4, s.c, 0.65);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.arc(sx, s.y, s.r * 0.65, 0, Math.PI * 2); ctx.fill();
            });

            // Alien Clouds
            data.clouds.forEach(c => {
                const cx = ((c.x + t * 0.02 * c.spd) % 2100) - 260 - px * 0.14;
                ctx.fillStyle = 'rgba(210, 255, 232, 0.22)';
                ctx.beginPath(); ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2); ctx.fill();
            });

            // Dramatic Forked Electric Storm Bolt in Upper Sky!
            if (lightningTimer > 0) {
                ctx.save();
                ctx.strokeStyle = '#e8fff7';
                ctx.lineWidth = 3.5;
                const bx = 420 + (lightningSeed % 440);
                ctx.beginPath();
                ctx.moveTo(bx, -40); ctx.lineTo(bx - 35, 95); ctx.lineTo(bx + 25, 190); ctx.lineTo(bx - 20, 340);
                ctx.stroke();
                AC.VFX.drawGlow(ctx, bx, 160, 180, '#44ffbb', 0.42);
                ctx.restore();
            }

            // Specular Turquoise Alien Ocean
            const sea = ctx.createLinearGradient(0, 425, 0, BACK_Y);
            sea.addColorStop(0, '#00c4c7'); sea.addColorStop(1, '#065b6e');
            ctx.fillStyle = sea;
            ctx.fillRect(-450, 425, W + 900, BACK_Y - 425);

            // Rugged Namekian Mesas & Cel-Shaded Ajisa Trees (Depth 0.30)
            ctx.save();
            ctx.translate(-px * 0.30, 0);
            data.mesas.forEach(m => {
                const mg = ctx.createLinearGradient(m.x, 435 - m.h, m.x + m.w, 435);
                mg.addColorStop(0, '#2aa86b'); mg.addColorStop(1, '#0f472d');
                ctx.fillStyle = mg;
                ctx.beginPath();
                ctx.moveTo(m.x, 455); ctx.lineTo(m.x + 20, 455 - m.h);
                ctx.lineTo(m.x + m.w - 22, 455 - m.h); ctx.lineTo(m.x + m.w, 455);
                ctx.closePath(); ctx.fill();
                if (m.hasTree) {
                    const tx = m.x + m.w * 0.5, ty = 455 - m.h;
                    ctx.fillStyle = '#5c7a67';
                    ctx.fillRect(tx - 5, ty - 62, 10, 64);
                    ctx.fillStyle = '#0e8c68';
                    ctx.beginPath(); ctx.arc(tx, ty - 66, 24, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#40e6a8';
                    ctx.beginPath(); ctx.arc(tx - 7, ty - 74, 10, 0, Math.PI * 2); ctx.fill();
                }
            });
            ctx.restore();
        }
        ctx.restore();

        // 3. True 2.5D Perspective Floor Plane
        draw25DFloor(ctx, mapKey, px, t);

        // 4. Hazards (Molten Recessed Magma Chasm on Volcano Core)
        if (map.hazards && map.hazards.length > 0) {
            map.hazards.forEach(haz => {
                if (haz.type === 'lava') {
                    const lg = ctx.createLinearGradient(0, haz.y - 26, 0, haz.y + haz.h);
                    lg.addColorStop(0, '#fff299'); lg.addColorStop(0.28, '#ff5500'); lg.addColorStop(1, '#6b0500');
                    ctx.fillStyle = lg;
                    ctx.fillRect(haz.x, haz.y - 26, haz.w, haz.h + 26);
                    AC.VFX.drawGlow(ctx, haz.x + haz.w / 2, haz.y - 10, 220, '#ff4800', 0.45);
                    if (data.bubbles) {
                        ctx.fillStyle = '#fff5b8';
                        data.bubbles.forEach(b => {
                            const r = Math.max(1, (Math.sin(t * 0.006 + b.phase) * 0.5 + 0.5) * b.r);
                            ctx.beginPath(); ctx.ellipse(b.x, haz.y - 8, r * 1.4, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
                        });
                    }
                }
            });
        }

        // 5. 2.5D Beveled Platforms
        if (map.platforms) {
            map.platforms.forEach(plat => draw25DPlatform(ctx, plat, mapKey));
        }

        // 6. Swaying Namekian Grass along back ridge
        if (mapKey === 'namek' && data.grass) {
            ctx.strokeStyle = '#33e699'; ctx.lineWidth = 2.4;
            data.grass.forEach(g => {
                const sw = Math.sin(t * 0.004 + g.phase) * 5;
                ctx.beginPath();
                ctx.moveTo(g.x, BACK_Y + 4);
                ctx.quadraticCurveTo(g.x + sw, BACK_Y - g.h * 0.6, g.x + sw * 1.5, BACK_Y - g.h);
                ctx.stroke();
            });
        }
    }

    // --- AMBIENT WEATHER + 2.5D FOREGROUND PARALLAX FRAMING ---
    function drawAmbientOverlay(ctx, camX = 640) {
        const map = AC.MAPS[activeKey];
        if (!map) return;
        const px = camX - AC.CONFIG.WIDTH / 2;

        ctx.save();
        ambientParticles.forEach(p => {
            const fx = p.fg ? p.x - px * 0.28 : p.x;
            if (map.ambient === 'rain') {
                ctx.strokeStyle = p.fg ? 'rgba(200, 235, 255, 0.55)' : 'rgba(155, 210, 255, 0.32)';
                ctx.lineWidth = p.fg ? 2.0 : 1.2;
                ctx.beginPath();
                ctx.moveTo(fx, p.y);
                ctx.lineTo(fx + p.vx * 1.15, p.y + p.vy * 1.15);
                ctx.stroke();
            } else if (map.ambient === 'sakura') {
                ctx.save();
                ctx.translate(fx, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.fg ? 'rgba(255, 195, 222, 0.92)' : 'rgba(255, 175, 210, 0.68)';
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size * 1.45, p.size * 0.65, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            } else if (map.ambient === 'embers') {
                AC.VFX.drawGlow(ctx, fx, p.y, p.size * (p.fg ? 2.8 : 1.9), '#ff6a00', p.fg ? 0.85 : 0.6);
            } else if (map.ambient === 'lanterns') {
                AC.VFX.drawGlow(ctx, fx, p.y, p.size * 2.2, '#ffbe55', 0.55);
            } else {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
                ctx.beginPath(); ctx.arc(fx, p.y, p.size * 0.45, 0, Math.PI * 2); ctx.fill();
            }
        });

        // Subtle 2.5D Foreground Framing Edge Pillars (Depth 1.25x parallax!)
        ctx.save();
        ctx.translate(-px * 0.26, 0);
        ctx.fillStyle = 'rgba(4, 6, 12, 0.58)';
        if (activeKey === 'shibuya' || activeKey === 'castle' || activeKey === 'volcano') {
            ctx.fillRect(-130, -80, 75, 860);
            ctx.fillRect(1335, -80, 75, 860);
        }
        ctx.restore();
        ctx.restore();
    }

    function renderPreview(canvasEl, mapKey) {
        const c = canvasEl.getContext('2d');
        const prev = activeKey;
        activeKey = mapKey;
        buildStageCache(mapKey);
        c.save();
        c.scale(canvasEl.width / AC.CONFIG.WIDTH, canvasEl.height / AC.CONFIG.HEIGHT);
        drawStage(c, mapKey, AC.CONFIG.WIDTH / 2, 1000, null);
        c.restore();
        activeKey = prev;
    }

    return {
        initStage,
        updateAmbient,
        drawStage,
        drawAmbientOverlay,
        renderPreview
    };
})();
