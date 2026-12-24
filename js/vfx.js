/* ============================================================
   ANIME CLASH 2.0 — 2.5D CINEMATIC SAKUGA VFX, LIGHTING & CAMERA
   Zero-lag pre-baked bloom sprites, tapered slash ribbons,
   dynamic floor lighting, and fluid time-dilation (no hit hang!)
   ============================================================ */

window.AC = window.AC || {};

AC.VFX = (function () {
    const particles = [];
    const sparks = [];
    const ripples = [];
    const floorRings = [];
    const slashes = [];
    const craters = [];
    const damageNumbers = [];
    const dynamicLights = [];

    // Pre-baked offscreen radial glow sprite cache (10x faster than ctx.shadowBlur!)
    const glowCache = new Map();

    // Screen-level juice (NO hard freezes on normal hits!)
    let screenShake = 0;
    let shakeX = 0;
    let shakeY = 0;
    let impactFlash = 0;
    let impactColor = '#ffffff';
    let speedlineAlpha = 0;
    let speedlineColor = '#ffffff';
    let slowMoTimer = 0;
    let slowMoFactor = 1.0;
    let koDramaticTimer = 0;
    let letterbox = 0; // 0..1 cinematic bars on Ultimates / KO

    // Snappy Anime Ultimate Cut-In Banner (24 frames = 0.4s, lively animated!)
    let cutIn = null;

    // Spring-damped dynamic 2.5D fighting camera
    const camera = {
        zoom: 0.96,
        x: 640,
        y: 410,
        vx: 0,
        vy: 0,
        targetZoom: 0.96,
        targetX: 640,
        targetY: 410
    };

    function getGlowSprite(color) {
        if (glowCache.has(color)) return glowCache.get(color);
        const size = 128;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const gctx = c.getContext('2d');
        const grad = gctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.22, color);
        grad.addColorStop(0.55, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, size, size);
        // Second soft outer halo pass
        gctx.globalCompositeOperation = 'destination-in';
        const mask = gctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        mask.addColorStop(0, 'rgba(255,255,255,1)');
        mask.addColorStop(0.45, 'rgba(255,255,255,0.65)');
        mask.addColorStop(1, 'rgba(255,255,255,0)');
        gctx.fillStyle = mask;
        gctx.fillRect(0, 0, size, size);

        if (glowCache.size > 48) glowCache.clear();
        glowCache.set(color, c);
        return c;
    }

    function drawGlow(ctx, x, y, radius, color, alpha = 0.7) {
        if (radius <= 1 || alpha <= 0.01) return;
        const sprite = getGlowSprite(color);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
        ctx.restore();
    }

    function addDynamicLight(x, y, radius, color, intensity = 0.55) {
        if (dynamicLights.length < 18) {
            dynamicLights.push({ x, y, radius, color, intensity });
        }
    }

    function clearDynamicLights() {
        dynamicLights.length = 0;
    }

    function clear() {
        particles.length = 0;
        sparks.length = 0;
        ripples.length = 0;
        floorRings.length = 0;
        slashes.length = 0;
        craters.length = 0;
        damageNumbers.length = 0;
        dynamicLights.length = 0;
        screenShake = 0;
        impactFlash = 0;
        speedlineAlpha = 0;
        slowMoTimer = 0;
        slowMoFactor = 1;
        koDramaticTimer = 0;
        letterbox = 0;
        cutIn = null;
        camera.zoom = 0.96;
        camera.x = 640;
        camera.y = 410;
    }

    // --- SPAWNERS ---
    function spawnParticle(opts) {
        if (particles.length > 220) particles.shift();
        particles.push({
            x: opts.x,
            y: opts.y,
            vx: opts.vx || 0,
            vy: opts.vy || 0,
            color: opts.color || '#ffffff',
            size: opts.size || 6,
            life: opts.life || 18,
            maxLife: opts.life || 18,
            gravity: opts.gravity ?? 0.28,
            drag: opts.drag ?? 0.95,
            shape: opts.shape || 'orb', // 'orb' | 'spark' | 'dust' | 'shard' | 'ember'
            rot: opts.rot ?? Math.random() * Math.PI * 2,
            vRot: opts.vRot ?? (Math.random() - 0.5) * 0.3,
            bounceFloor: !!opts.bounceFloor,
            glow: opts.glow !== false
        });
    }

    function spawnFloorRing(x, y, color, maxRx = 110, life = 1.0) {
        floorRings.push({ x, y, rx: 14, maxRx, color, life });
    }

    function spawnHitBurst(x, y, color, dir, isHeavy = false, isSlash = false) {
        // Sharp modern Sakuga hit flash (NOT blocky cartoon star)
        sparks.push({
            x, y,
            color,
            life: 1.0,
            decay: isHeavy ? 0.085 : 0.13,
            size: isHeavy ? 105 : 62,
            rot: (dir >= 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7,
            isSlash,
            isParry: false,
            isBlock: false
        });

        // Clean expanding shockwave ring + 2.5D ground ring
        ripples.push({
            x, y,
            r: isHeavy ? 16 : 8,
            maxR: isHeavy ? 155 : 78,
            color,
            life: 1.0,
            width: isHeavy ? 10 : 5
        });
        if (isHeavy) {
            spawnFloorRing(x, AC.CONFIG.FLOOR_Y, color, 145);
        }

        // Crisp velocity-stretched ember/spark streaks that bounce off the 2.5D floor!
        const count = isHeavy ? 22 : 11;
        for (let i = 0; i < count; i++) {
            const spread = (Math.random() - 0.5) * (isHeavy ? 2.2 : 1.35);
            const speed = (isHeavy ? 13 : 9) + Math.random() * (isHeavy ? 20 : 11);
            const angle = (dir >= 0 ? 0 : Math.PI) + spread;
            spawnParticle({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - Math.random() * 3.5,
                color: i % 3 === 0 ? '#ffffff' : color,
                size: isHeavy ? (4.5 + Math.random() * 5) : (3 + Math.random() * 3.5),
                life: (isHeavy ? 18 : 12) + Math.floor(Math.random() * 10),
                gravity: 0.36,
                shape: 'spark',
                bounceFloor: true
            });
        }

        if (isHeavy) {
            triggerImpactFrame(color, 2);
            triggerSlowMo(0.45, 5); // Silky micro-slowmo instead of jarring hang!
            addShake(18);
        } else {
            addShake(5.5);
        }
    }

    function spawnBlockEffect(x, y, isParry = false) {
        const color = isParry ? '#ffd84d' : '#2ee8a5';
        sparks.push({
            x, y, color,
            life: 1.0,
            decay: isParry ? 0.065 : 0.13,
            size: isParry ? 120 : 54,
            rot: 0,
            isSlash: false,
            isParry,
            isBlock: !isParry
        });
        ripples.push({
            x, y, r: 10, maxR: isParry ? 195 : 80, color, life: 1.0, width: isParry ? 12 : 6
        });
        if (isParry) {
            spawnFloorRing(x, AC.CONFIG.FLOOR_Y, '#ffd84d', 180);
            for (let i = 0; i < 20; i++) {
                const a = (Math.PI * 2 * i) / 20 + Math.random() * 0.15;
                const sp = 10 + Math.random() * 14;
                spawnParticle({
                    x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                    color: i % 2 === 0 ? '#ffffff' : '#ffd84d',
                    size: 5, life: 18, gravity: 0.08, shape: 'spark'
                });
            }
            triggerImpactFrame('#ffd84d', 2);
            triggerSlowMo(0.28, 10); // Fluid parry flash without hard hang!
            addShake(14);
        } else {
            addShake(4);
        }
    }

    function spawnSlashArc(opts) {
        slashes.push({
            x: opts.x,
            y: opts.y,
            facing: opts.facing,
            radius: opts.radius || 96,
            startAngle: opts.startAngle ?? -1.25,
            endAngle: opts.endAngle ?? 1.05,
            color: opts.color || '#00f0ff',
            coreColor: opts.coreColor || '#ffffff',
            thickness: opts.thickness || 26,
            life: 1.0,
            decay: opts.decay || 0.115,
            style: opts.style || 'blade'
        });
    }

    function spawnDust(x, y, count = 6, dir = 0) {
        spawnFloorRing(x, y, 'rgba(220,230,245,0.55)', 52 + count * 4, 0.65);
        for (let i = 0; i < count; i++) {
            spawnParticle({
                x: x + (Math.random() - 0.5) * 26,
                y: y - Math.random() * 6,
                vx: dir * (2.5 + Math.random() * 5) + (Math.random() - 0.5) * 6,
                vy: -1.2 - Math.random() * 3.8,
                color: 'rgba(210, 218, 232, 0.72)',
                size: 8 + Math.random() * 12,
                life: 16 + Math.floor(Math.random() * 10),
                gravity: -0.03,
                drag: 0.90,
                shape: 'dust',
                glow: false
            });
        }
    }

    function spawnWallCrater(x, y, side, color) {
        craters.push({ x, y, side, color, life: 240, maxLife: 240 });
        if (side === 'floor') spawnFloorRing(x, y, color, 140);
        for (let i = 0; i < 18; i++) {
            const vx = (side === 'left' ? 1 : side === 'right' ? -1 : (Math.random() - 0.5) * 2) * (6 + Math.random() * 14);
            const vy = (side === 'floor' ? -1 : (Math.random() - 0.6)) * (6 + Math.random() * 12);
            spawnParticle({
                x, y, vx, vy,
                color: i % 3 === 0 ? color : '#5c6070',
                size: 4 + Math.random() * 7,
                life: 24 + Math.floor(Math.random() * 14),
                gravity: 0.56,
                shape: 'shard',
                bounceFloor: true,
                glow: i % 3 === 0
            });
        }
    }

    function spawnDamageNumber(x, y, text, color = '#ffffff', big = false) {
        damageNumbers.push({
            x: x + (Math.random() - 0.5) * 24,
            y: y - 14,
            vx: (Math.random() - 0.5) * 2.8,
            vy: big ? -6.8 : -4.8,
            text: String(text),
            color,
            big,
            life: big ? 44 : 32,
            maxLife: big ? 44 : 32,
            scale: big ? 1.55 : 1.08
        });
    }

    function triggerImpactFrame(color = '#ffffff', frames = 2) {
        impactFlash = Math.max(impactFlash, frames);
        impactColor = color;
    }

    function triggerSpeedlines(color = '#ffffff', alpha = 0.6) {
        speedlineColor = color;
        speedlineAlpha = Math.max(speedlineAlpha, alpha);
    }

    function triggerSlowMo(factor, frames) {
        if (frames > slowMoTimer || factor < slowMoFactor) {
            slowMoFactor = Math.min(slowMoFactor, factor);
            slowMoTimer = Math.max(slowMoTimer, frames);
        }
    }

    function triggerCutIn(fighter) {
        cutIn = { fighter, timer: 24, maxTimer: 24 };
        triggerSpeedlines(fighter.data.projColor, 0.85);
        addShake(12);
    }

    function triggerDramaticKO(x, y, color) {
        koDramaticTimer = 56;
        triggerSlowMo(0.22, 56);
        triggerImpactFrame(color, 4);
        addShake(30);
        ripples.push({ x, y, r: 20, maxR: 360, color: '#ffffff', life: 1.0, width: 16 });
        ripples.push({ x, y, r: 10, maxR: 250, color, life: 1.0, width: 12 });
        spawnFloorRing(x, AC.CONFIG.FLOOR_Y, color, 280);
    }

    function addShake(amount) {
        screenShake = Math.min(38, Math.max(screenShake, amount));
    }

    // Legacy compatibility no-op -> smoothly routes to gentle fluid slow-mo instead of jarring freeze!
    function addHitStop(frames) {
        if (frames >= 8) triggerSlowMo(0.32, Math.min(10, frames));
        else if (frames >= 5) triggerSlowMo(0.55, 4);
    }

    // --- UPDATE ---
    function updateCamera(p1, p2) {
        const W = AC.CONFIG.WIDTH;

        if (cutIn) {
            const f = cutIn.fighter;
            camera.targetZoom = 1.32;
            camera.targetX = f.position.x + f.width / 2;
            camera.targetY = f.position.y + f.height * 0.42;
            letterbox += (1 - letterbox) * 0.28;
        } else if (koDramaticTimer > 0 && p1 && p2) {
            const loser = p1.health <= 0 ? p1 : p2;
            camera.targetZoom = 1.28;
            camera.targetX = loser.position.x + loser.width / 2;
            camera.targetY = loser.position.y + loser.height * 0.45;
            letterbox += (1 - letterbox) * 0.22;
        } else if (p1 && p2) {
            letterbox += (0 - letterbox) * 0.14;
            const p1cx = p1.position.x + p1.width / 2;
            const p1cy = p1.position.y + p1.height / 2;
            const p2cx = p2.position.x + p2.width / 2;
            const p2cy = p2.position.y + p2.height / 2;

            const dx = Math.abs(p1cx - p2cx);
            const dy = Math.abs(p1cy - p2cy);
            const span = Math.max(dx * 1.15, dy * 1.7);

            let desiredZoom = 1.10 - Math.max(0, (span - 240)) / 1850;
            desiredZoom = Math.max(0.86, Math.min(1.08, desiredZoom));

            camera.targetZoom = desiredZoom;
            const midX = (p1cx + p2cx) / 2;
            const midY = Math.min(445, Math.max(280, (p1cy + p2cy) / 2 - 42));

            const halfVisW = (W / 2) / desiredZoom;
            const minCamX = Math.min(W / 2, halfVisW - 55);
            const maxCamX = Math.max(W / 2, W - halfVisW + 55);
            camera.targetX = Math.max(minCamX, Math.min(maxCamX, midX));
            camera.targetY = midY;
        }

        const lerp = cutIn ? 0.24 : 0.12;
        camera.zoom += (camera.targetZoom - camera.zoom) * lerp;
        camera.x += (camera.targetX - camera.x) * lerp;
        camera.y += (camera.targetY - camera.y) * lerp;

        if (screenShake > 0) {
            shakeX = (Math.random() - 0.5) * screenShake;
            shakeY = (Math.random() - 0.5) * screenShake;
            screenShake *= 0.82;
            if (screenShake < 0.35) { screenShake = 0; shakeX = 0; shakeY = 0; }
        } else {
            shakeX = 0; shakeY = 0;
        }
        if (speedlineAlpha > 0) speedlineAlpha = Math.max(0, speedlineAlpha - 0.05);
        if (slowMoTimer > 0) {
            slowMoTimer--;
            if (slowMoTimer === 0) slowMoFactor = 1.0;
        }
        if (koDramaticTimer > 0) koDramaticTimer--;
    }

    function tickCutIn() {
        if (cutIn) {
            cutIn.timer--;
            if (cutIn.timer <= 0) {
                const finishedFighter = cutIn.fighter;
                cutIn = null;
                return finishedFighter;
            }
        }
        return null;
    }

    function updateWorldVFX() {
        const floorY = AC.CONFIG.FLOOR_Y;
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= p.drag;
            p.vy = p.vy * p.drag + p.gravity;
            p.rot += p.vRot;
            if (p.bounceFloor && p.y > floorY && p.vy > 0) {
                p.y = floorY;
                p.vy *= -0.45;
                p.vx *= 0.72;
            }
            if (p.shape === 'dust') p.size *= 1.03;
            else p.size *= 0.955;
            p.life--;
            if (p.life <= 0) particles.splice(i, 1);
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
            sparks[i].life -= sparks[i].decay;
            if (sparks[i].life <= 0) sparks.splice(i, 1);
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
            const r = ripples[i];
            r.r += (r.maxR - r.r) * 0.25;
            r.life -= 0.08;
            if (r.life <= 0) ripples.splice(i, 1);
        }

        for (let i = floorRings.length - 1; i >= 0; i--) {
            const f = floorRings[i];
            f.rx += (f.maxRx - f.rx) * 0.22;
            f.life -= 0.065;
            if (f.life <= 0) floorRings.splice(i, 1);
        }

        for (let i = slashes.length - 1; i >= 0; i--) {
            slashes[i].life -= slashes[i].decay;
            if (slashes[i].life <= 0) slashes.splice(i, 1);
        }

        for (let i = craters.length - 1; i >= 0; i--) {
            craters[i].life--;
            if (craters[i].life <= 0) craters.splice(i, 1);
        }

        for (let i = damageNumbers.length - 1; i >= 0; i--) {
            const d = damageNumbers[i];
            d.x += d.vx;
            d.y += d.vy;
            d.vy += 0.26;
            d.scale += (1.0 - d.scale) * 0.2;
            d.life--;
            if (d.life <= 0) damageNumbers.splice(i, 1);
        }
    }

    // --- DRAWING ---
    function applyCameraTransform(ctx) {
        const W = AC.CONFIG.WIDTH;
        const H = AC.CONFIG.HEIGHT;
        ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
        ctx.scale(camera.zoom, camera.zoom);
        ctx.translate(-camera.x, -camera.y);
    }

    // Draw 2.5D Dynamic Lighting Reflections + Perspective Ground Shock Rings on the Stage Floor!
    function drawFloorLighting(ctx) {
        const floorY = AC.CONFIG.FLOOR_Y;

        // 1. Dynamic lights cast by attacks, projectiles, auras onto the 2.5D stage plane
        dynamicLights.forEach(l => {
            const distY = Math.max(0, floorY - l.y);
            const falloff = Math.max(0, 1 - distY / (l.radius * 2.1));
            if (falloff <= 0.02) return;
            ctx.save();
            ctx.translate(l.x, floorY + 12);
            ctx.scale(1, 0.24);
            drawGlow(ctx, 0, 0, l.radius * (0.85 + falloff * 0.45), l.color, l.intensity * falloff * 0.65);
            ctx.restore();
        });

        // 2. 2.5D Perspective Ground Shockwave Ellipses
        floorRings.forEach(f => {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, f.life * 0.85);
            ctx.strokeStyle = f.color;
            ctx.lineWidth = Math.max(1.5, 5 * f.life);
            ctx.beginPath();
            ctx.ellipse(f.x, f.y + 4, f.rx, f.rx * 0.22, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });
    }

    function drawCraters(ctx) {
        craters.forEach(c => {
            const a = Math.min(1, c.life / 50);
            ctx.save();
            ctx.globalAlpha = a * 0.85;
            ctx.translate(c.x, c.y);
            if (c.side === 'floor') ctx.scale(1.4, 0.34);
            ctx.strokeStyle = '#090a10';
            ctx.lineWidth = 3.5;
            for (let i = 0; i < 8; i++) {
                const ang = (Math.PI * 2 * i) / 8 + 0.25;
                const len = 30 + (i % 3) * 20;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(ang) * len * 0.55, Math.sin(ang) * len * 0.55 + 3);
                ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
                ctx.stroke();
            }
            ctx.restore();
            drawGlow(ctx, c.x, c.y, 28, c.color, a * 0.35);
        });
    }

    // Tapered Razor-Sharp Sakuga Crescent Ribbon!
    function drawTaperedCrescent(ctx, s) {
        const segs = 14;
        const outerPts = [];
        const innerPts = [];
        for (let i = 0; i <= segs; i++) {
            const f = i / segs;
            const ang = s.startAngle + (s.endAngle - s.startAngle) * f;
            const taper = Math.sin(f * Math.PI); // 0 at sharp tips, 1 at thick center!
            const halfW = (s.thickness * 0.55) * taper * s.life;
            const rOut = s.radius + halfW;
            const rIn = Math.max(8, s.radius - halfW * 1.45);
            outerPts.push({ x: Math.cos(ang) * rOut, y: Math.sin(ang) * rOut });
            innerPts.push({ x: Math.cos(ang) * rIn, y: Math.sin(ang) * rIn });
        }

        ctx.beginPath();
        ctx.moveTo(outerPts[0].x, outerPts[0].y);
        for (let i = 1; i <= segs; i++) ctx.lineTo(outerPts[i].x, outerPts[i].y);
        for (let i = segs; i >= 0; i--) ctx.lineTo(innerPts[i].x, innerPts[i].y);
        ctx.closePath();
    }

    function drawWorldVFX(ctx) {
        // 1. Tapered Sakuga Melee Smear Ribbons
        slashes.forEach(s => {
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.scale(s.facing, 1);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, s.life * 0.92);

            drawTaperedCrescent(ctx, s);
            ctx.fillStyle = s.color;
            ctx.fill();

            // Inner white-hot filament
            ctx.save();
            ctx.scale(0.97, 0.97);
            const inner = Object.assign({}, s, { thickness: s.thickness * 0.42 });
            drawTaperedCrescent(ctx, inner);
            ctx.fillStyle = s.coreColor;
            ctx.fill();
            ctx.restore();

            if (s.style === 'claw') {
                ctx.strokeStyle = '#ff2244';
                ctx.lineWidth = 3.5 * s.life;
                ctx.beginPath();
                ctx.arc(0, -14, s.radius * 0.92, s.startAngle, s.endAngle);
                ctx.moveTo(Math.cos(s.startAngle) * s.radius * 0.92, Math.sin(s.startAngle) * s.radius * 0.92 + 14);
                ctx.arc(0, 14, s.radius * 0.92, s.startAngle, s.endAngle);
                ctx.stroke();
            } else if (s.style === 'water') {
                ctx.strokeStyle = '#d8f6ff';
                ctx.lineWidth = 3 * s.life;
                ctx.beginPath();
                ctx.arc(0, 0, s.radius - 16, s.startAngle + 0.15, s.endAngle - 0.1);
                ctx.stroke();
            }
            ctx.restore();
        });

        // 2. Crisp Expanding Shockwave Ripples
        ripples.forEach(r => {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, r.life * 0.85);
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.width * r.life;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.2, r.width * 0.32 * r.life);
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r * 0.94, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });

        // 3. Particles (zero shadowBlur overhead!)
        particles.forEach(p => {
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            if (p.glow) ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = p.color;

            if (p.shape === 'spark') {
                const angle = Math.atan2(p.vy, p.vx);
                const len = Math.max(8, Math.hypot(p.vx, p.vy) * 1.85);
                ctx.translate(p.x, p.y);
                ctx.rotate(angle);
                ctx.beginPath();
                ctx.moveTo(-len, 0);
                ctx.lineTo(0, -Math.max(1.2, p.size * 0.35));
                ctx.lineTo(len * 0.7, 0);
                ctx.lineTo(0, Math.max(1.2, p.size * 0.35));
                ctx.closePath();
                ctx.fill();
            } else if (p.shape === 'shard') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.beginPath();
                ctx.moveTo(-p.size, -p.size * 0.45);
                ctx.lineTo(p.size * 0.95, -p.size * 0.6);
                ctx.lineTo(p.size * 0.45, p.size * 0.85);
                ctx.lineTo(-p.size * 0.65, p.size * 0.55);
                ctx.closePath();
                ctx.fill();
            } else if (p.shape === 'dust') {
                ctx.globalAlpha = alpha * 0.38;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else {
                drawGlow(ctx, p.x, p.y, Math.max(3, p.size * 2.2), p.color, alpha * 0.85);
            }
            ctx.restore();
        });

        // 4. Razor-Sharp Anime Hit Sparks (Kinetic X-flares + lens bloom!)
        sparks.forEach(s => {
            const alpha = Math.max(0, s.life);
            const sz = s.size * (1.28 - s.life * 0.32);
            drawGlow(ctx, s.x, s.y, sz * 1.15, s.color, alpha * 0.75);

            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha;

            if (s.isParry) {
                // Iconic 4-point sharp golden parry flare!
                ctx.fillStyle = '#fff8cc';
                for (let k = 0; k < 2; k++) {
                    ctx.save();
                    ctx.rotate(k * Math.PI / 2);
                    ctx.beginPath();
                    ctx.moveTo(-sz * 1.45, 0); ctx.lineTo(0, -sz * 0.14);
                    ctx.lineTo(sz * 1.45, 0); ctx.lineTo(0, sz * 0.14);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else if (s.isBlock) {
                ctx.strokeStyle = s.color;
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (i * Math.PI) / 3;
                    if (i === 0) ctx.moveTo(Math.cos(a) * sz * 0.65, Math.sin(a) * sz * 0.65);
                    else ctx.lineTo(Math.cos(a) * sz * 0.65, Math.sin(a) * sz * 0.65);
                }
                ctx.closePath();
                ctx.stroke();
            } else {
                // Sleek anime cross-slash & kinetic directional flare
                ctx.fillStyle = s.color;
                ctx.beginPath();
                ctx.moveTo(-sz * 1.35, 0); ctx.lineTo(0, -sz * 0.12);
                ctx.lineTo(sz * 1.35, 0); ctx.lineTo(0, sz * 0.12);
                ctx.closePath(); ctx.fill();
                ctx.rotate(s.isSlash ? 0.35 : Math.PI * 0.42);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-sz * 0.95, 0); ctx.lineTo(0, -sz * 0.08);
                ctx.lineTo(sz * 0.95, 0); ctx.lineTo(0, sz * 0.08);
                ctx.closePath(); ctx.fill();
            }
            ctx.restore();
        });

        // 5. Crisp Modern Floating Damage Numbers
        damageNumbers.forEach(d => {
            const alpha = Math.min(1, d.life / 12);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(d.x, d.y);
            ctx.scale(d.scale, d.scale);
            ctx.font = `700 ${d.big ? 38 : 26}px 'Bebas Neue', 'Chakra Petch', sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(9,9,13,0.94)';
            ctx.strokeText(d.text, 0, 0);
            ctx.fillStyle = d.color;
            ctx.fillText(d.text, 0, 0);
            ctx.restore();
        });
    }

    // --- CINEMATIC SCREEN POST-PROCESSING, SPEEDLINES & CUT-IN ---
    function drawScreenOverlays(ctx) {
        const W = AC.CONFIG.WIDTH;
        const H = AC.CONFIG.HEIGHT;

        // 1. Subtle Cinematic Edge Vignette (gives instant mature AAA contrast!)
        ctx.save();
        const vig = ctx.createRadialGradient(W / 2, H * 0.48, W * 0.30, W / 2, H * 0.5, W * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(2,4,10,0.48)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // 2. Directional Action Speedlines
        if (speedlineAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = speedlineAlpha * 0.45;
            ctx.translate(W / 2, H / 2);
            const t = Date.now() * 0.018;
            for (let i = 0; i < 28; i++) {
                const a = (i / 28) * Math.PI * 2 + Math.sin(t + i) * 0.02;
                ctx.save();
                ctx.rotate(a);
                ctx.fillStyle = i % 3 === 0 ? speedlineColor : '#ffffff';
                ctx.beginPath();
                ctx.moveTo(430 + (i % 4) * 35, -1);
                ctx.lineTo(860, -6);
                ctx.lineTo(860, 6);
                ctx.lineTo(430 + (i % 4) * 35, 1);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.restore();
        }

        // 3. Crisp High-Contrast Sakuga Impact Flash
        if (impactFlash > 0) {
            ctx.save();
            ctx.fillStyle = impactFlash % 2 === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(5,7,14,0.22)';
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
            impactFlash--;
        }

        // 4. Widescreen Cinema Letterbox Bars (on Ultimate Cut-In & Dramatic K.O.)
        if (letterbox > 0.02) {
            const barH = Math.round(54 * letterbox);
            ctx.fillStyle = '#04050a';
            ctx.fillRect(0, 0, W, barH);
            ctx.fillRect(0, H - barH, W, barH);
        }

        // 5. Sleek Mature Anime Ultimate Cut-In Banner!
        if (cutIn) {
            const f = cutIn.fighter;
            const prog = 1 - cutIn.timer / cutIn.maxTimer;
            const slideIn = Math.min(1, prog * 5.8);
            const fadeOut = cutIn.timer < 5 ? cutIn.timer / 5 : 1;
            const dir = f.isP1 ? 1 : -1;

            ctx.save();
            ctx.globalAlpha = fadeOut;

            ctx.fillStyle = 'rgba(3, 5, 14, 0.72)';
            ctx.fillRect(0, 0, W, H);

            ctx.save();
            ctx.translate(W / 2, H / 2);
            ctx.rotate(dir * -0.048);

            const bandH = 215 * Math.min(1, slideIn * 1.25);
            const grad = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
            grad.addColorStop(0, '#050712');
            grad.addColorStop(0.28, '#101528');
            grad.addColorStop(0.52, f.data.projColor);
            grad.addColorStop(0.82, '#121526');
            grad.addColorStop(1, '#050712');

            ctx.fillStyle = grad;
            ctx.fillRect(-W * 0.7, -bandH / 2, W * 1.4, bandH);

            // Razor-thin speed streaks
            ctx.fillStyle = 'rgba(255,255,255,0.24)';
            for (let i = 0; i < 20; i++) {
                const sy = -bandH / 2 + ((i * 31) % bandH);
                const sx = ((Date.now() * 2.6 * dir + i * 175) % (W * 1.2)) - W * 0.6;
                ctx.fillRect(sx, sy, 220 + (i % 3) * 90, 2 + (i % 2) * 2);
            }

            // Metallic white/accent borders
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-W * 0.7, -bandH / 2 - 4, W * 1.4, 4);
            ctx.fillRect(-W * 0.7, bandH / 2, W * 1.4, 4);

            // Sculpted dramatic anime close-up inside clipped cinema band
            const faceX = dir === 1 ? -325 + (1 - slideIn) * -260 : 325 + (1 - slideIn) * 260;
            if (AC.Renderer && AC.Renderer.drawCutInFace) {
                ctx.save();
                ctx.beginPath();
                ctx.rect(-W * 0.7, -bandH / 2, W * 1.4, bandH);
                ctx.clip();
                AC.Renderer.drawCutInFace(ctx, f.charKey, faceX, 8, dir);
                ctx.restore();
            }

            // Crisp Modern Technique Callout (Japanese Kanji + Editorial Display Title)
            const txtX = dir === 1 ? 112 + (1 - slideIn) * 320 : -112 + (1 - slideIn) * -320;
            ctx.textAlign = 'center';
            ctx.font = "900 24px 'Noto Sans JP', sans-serif";
            ctx.fillStyle = '#ffe082';
            ctx.strokeStyle = '#09090d';
            ctx.lineWidth = 4;
            ctx.strokeText(f.data.ultJp || f.data.jpName, txtX, -38);
            ctx.fillText(f.data.ultJp || f.data.jpName, txtX, -38);

            ctx.font = "400 78px 'Bebas Neue', 'Arial Narrow', sans-serif";
            ctx.lineWidth = 8;
            ctx.strokeText(f.data.ultName.toUpperCase() + '!', txtX, 38);
            ctx.fillStyle = '#f5f1e8';
            ctx.fillText(f.data.ultName.toUpperCase() + '!', txtX, 38);

            ctx.restore();
            ctx.restore();
        }
    }

    return {
        clear,
        camera,
        drawGlow,
        addDynamicLight,
        clearDynamicLights,
        spawnParticle,
        spawnFloorRing,
        spawnHitBurst,
        spawnBlockEffect,
        spawnSlashArc,
        spawnDust,
        spawnWallCrater,
        spawnDamageNumber,
        triggerImpactFrame,
        triggerSpeedlines,
        triggerSlowMo,
        triggerCutIn,
        triggerDramaticKO,
        addShake,
        addHitStop,
        updateCamera,
        tickCutIn,
        updateWorldVFX,
        applyCameraTransform,
        drawFloorLighting,
        drawCraters,
        drawWorldVFX,
        drawScreenOverlays,
        hasCutIn: () => !!cutIn,
        getSlowMoFactor: () => slowMoFactor,
        isDramaticKO: () => koDramaticTimer > 0
    };
})();
