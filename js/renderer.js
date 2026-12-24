/* ============================================================
   ANIME CLASH 2.0 — MATURE 2.5D HEROIC ANIME FIGHTER RIG
   7-head proportions, tapered anatomical limbs, directional
   cel-shading + rim lights, dynamic cloth ribbons & cut-ins
   ============================================================ */

window.AC = window.AC || {};

AC.Renderer = (function () {
    const INK = '#120f1c';

    // Darken/lighten hex helper for 2.5D cel-shading planes & depth separation
    const shadeCache = new Map();
    function shadeColor(hex, factor) {
        const key = hex + '_' + factor;
        if (shadeCache.has(key)) return shadeCache.get(key);
        if (!hex || hex[0] !== '#') return hex;
        let h = hex.slice(1);
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        const r = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(0, 2), 16) * factor)));
        const g = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(2, 4), 16) * factor)));
        const b = Math.min(255, Math.max(0, Math.round(parseInt(h.slice(4, 6), 16) * factor)));
        const out = `rgb(${r},${g},${b})`;
        shadeCache.set(key, out);
        return out;
    }

    // Tapered Anatomical 2.5D Limb Segment (wider at joint1, sleekly tapered at joint2!)
    function drawTaperedLimb(ctx, x1, y1, x2, y2, r1, r2, baseColor, rimColor, isBack = false) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        const fillCol = isBack ? shadeColor(baseColor, 0.72) : baseColor;
        const shadowCol = shadeColor(fillCol, 0.68);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
        ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
        ctx.lineTo(x2 - nx * r2, y2 - ny * r2);
        ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
        ctx.closePath();

        // Main cel base
        ctx.fillStyle = fillCol;
        ctx.fill();

        // 2.5D Directional Cel-Shadow Half (gives real sculpted volume!)
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2 - nx * r2, y2 - ny * r2);
        ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
        ctx.closePath();
        ctx.fillStyle = shadowCol;
        ctx.fill();

        // Subtle Rim Highlight along lit side
        if (!isBack && rimColor) {
            ctx.strokeStyle = rimColor;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x1 + nx * (r1 - 1), y1 + ny * (r1 - 1));
            ctx.lineTo(x2 + nx * (r2 - 1), y2 + ny * (r2 - 1));
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        // Crisp fine anime ink linework
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
        ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
        ctx.lineTo(x2 - nx * r2, y2 - ny * r2);
        ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }

    // Angular Fighting Fist (NO round ball hands!)
    function drawFist(ctx, x, y, angle, color, scale = 1, isBack = false) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);
        ctx.fillStyle = isBack ? shadeColor(color, 0.74) : color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.lineTo(6, -5.5);
        ctx.lineTo(8.5, -1.5);
        ctx.lineTo(7, 4.5);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Knuckle crease
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(3, 3.5); ctx.stroke();
        ctx.restore();
    }

    // Sculpted Angled Anime Combat Boot (NO round ball feet!)
    function drawBoot(ctx, x, y, angle, color, accentColor, isBack = false) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = isBack ? shadeColor(color, 0.72) : color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(-7, -10);
        ctx.lineTo(5, -10);
        ctx.lineTo(8, 0);
        ctx.lineTo(17, 3);
        ctx.lineTo(16, 8);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Boot sole & cuff accent
        ctx.fillStyle = '#0e1017';
        ctx.fillRect(-8, 5.5, 24, 3);
        if (accentColor) {
            ctx.fillStyle = accentColor;
            ctx.fillRect(-6, -10, 11, 3);
        }
        ctx.restore();
    }

    // Dynamic Velocity-Driven Flowing Cloth / Scarf / Sash Ribbon!
    function drawFlowingRibbon(ctx, sx, sy, len, width, color, vx, vy, t, phase = 0) {
        const dragX = Math.max(-42, Math.min(24, -vx * 2.1 - 14));
        const dragY = Math.max(-16, Math.min(28, -vy * 0.9 + 10));
        const w1 = Math.sin(t * 0.013 + phase) * 8;
        const w2 = Math.cos(t * 0.016 + phase + 1.2) * 12;

        const mx = sx + dragX * 0.55;
        const my = sy + dragY * 0.45 + w1;
        const ex = sx + dragX * (len / 28);
        const ey = sy + dragY * (len / 28) + w2;

        ctx.save();
        ctx.fillStyle = color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(sx, sy - width * 0.45);
        ctx.quadraticCurveTo(mx, my - width * 0.35, ex, ey - width * 0.14);
        ctx.lineTo(ex - 4, ey + width * 0.18);
        ctx.quadraticCurveTo(mx, my + width * 0.45, sx, sy + width * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // Sculpted Sharp Mature Anime Head & Face (7-head heroic proportions)
    function drawAnimeHead(ctx, charKey, skin, hairColor, isAwakened, mood, t, isCloseUp = false) {
        ctx.save();
        // Slender Neck + Cast Jaw Shadow
        ctx.fillStyle = shadeColor(skin, 0.85);
        ctx.strokeStyle = INK;
        ctx.lineWidth = isCloseUp ? 1.5 : 1.8;
        ctx.beginPath();
        ctx.moveTo(-4.5, 6); ctx.lineTo(4.5, 6); ctx.lineTo(5.5, 16); ctx.lineTo(-5.5, 16);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Sharp Anime Jawline & Cheek Contour
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(10, -10);
        ctx.lineTo(11.5, 1);
        ctx.lineTo(9, 7.5);
        ctx.lineTo(2.5, 12.2); // Crisp anime pointed chin!
        ctx.lineTo(-6.5, 9.5);
        ctx.lineTo(-10.5, 1);
        ctx.closePath();
        ctx.fill();

        // Directional Cel Shadow on Back Cheek & Under Chin
        ctx.fillStyle = 'rgba(20, 10, 30, 0.16)';
        ctx.beginPath();
        ctx.moveTo(-10, -9); ctx.lineTo(-2, -9); ctx.lineTo(-3.5, 10.5); ctx.lineTo(-10.5, 1);
        ctx.closePath(); ctx.fill();

        ctx.strokeStyle = INK;
        ctx.lineWidth = isCloseUp ? 1.4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(11.5, 1);
        ctx.lineTo(9, 7.5); ctx.lineTo(2.5, 12.2); ctx.lineTo(-6.5, 9.5); ctx.lineTo(-10.5, 1);
        ctx.closePath(); ctx.stroke();

        // Character Iris Colors
        let eyeCol = '#1b2236';
        if (charKey === 'gojo') eyeCol = '#00f2ff';
        else if (charKey === 'muzan' || charKey === 'sukuna') eyeCol = '#ff1744';
        else if (charKey === 'sasuke' && isAwakened) eyeCol = '#ff1a2e';
        else if ((charKey === 'goku' || charKey === 'vegeta') && isAwakened) eyeCol = '#00e6c8';
        else if (charKey === 'naruto') eyeCol = '#2094ff';
        else if (charKey === 'deku') eyeCol = '#00d980';
        else if (charKey === 'bakugo') eyeCol = '#ff3824';
        else if (charKey === 'tanjiro') eyeCol = '#9c1c2e';

        // Crisp Angled Anime Eye (sharp upper lash, colored iris, luminous glint)
        if (!(charKey === 'gojo' && !isAwakened)) {
            if (mood === 'hurt') {
                ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
                ctx.beginPath();
                ctx.moveTo(1.5, -1.5); ctx.lineTo(8, 0.8); ctx.lineTo(2, 3.2);
                ctx.stroke();
            } else {
                // Sclera
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.moveTo(1, -1.2); ctx.lineTo(10, -2.0); ctx.lineTo(9.2, 2.5); ctx.lineTo(2.2, 2.3);
                ctx.closePath(); ctx.fill();
                // Iris + pupil
                ctx.fillStyle = eyeCol;
                ctx.fillRect(4.8, -1.4, 4.0, 3.6);
                ctx.fillStyle = '#07080f';
                ctx.fillRect(6.2, -0.5, 1.6, 2.0);
                // Luminous Anime Catchlight
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(5.2, -1.0, 1.5, 1.3);
                // Bold Sharp Upper Eyelash & Furrowed Brow
                ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
                ctx.beginPath();
                ctx.moveTo(0.8, -1.6); ctx.lineTo(10.5, -2.4);
                ctx.stroke();
                ctx.lineWidth = 1.7;
                ctx.beginPath();
                ctx.moveTo(0, -4.4); ctx.lineTo(10.5, -2.9);
                ctx.stroke();
            }
        }

        // Subtle Anime Nose Shadow & Facial Markings
        ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(8.5, 2.5); ctx.lineTo(9.2, 4.2); ctx.stroke();

        if (charKey === 'naruto') {
            ctx.strokeStyle = 'rgba(85,48,24,0.65)'; ctx.lineWidth = 1.0;
            ctx.beginPath(); ctx.moveTo(-2, 3.5); ctx.lineTo(3, 3.5); ctx.moveTo(-2, 5.5); ctx.lineTo(3, 5.5); ctx.stroke();
        } else if (charKey === 'sukuna') {
            ctx.strokeStyle = '#181016'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-2, -6); ctx.lineTo(9, -6);
            ctx.moveTo(3, 4.5); ctx.lineTo(8.5, 4.5);
            ctx.moveTo(-6, 3); ctx.lineTo(-1, 3);
            ctx.stroke();
        } else if (charKey === 'bakugo') {
            ctx.fillStyle = '#15161f';
            ctx.fillRect(-1, -4.5, 12.5, 2.6);
        } else if (charKey === 'tanjiro') {
            ctx.fillStyle = '#9e192b';
            ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(8.5, -7); ctx.lineTo(6.5, -3); ctx.lineTo(1.5, -5.5); ctx.closePath(); ctx.fill();
            // Hanafuda Earring
            ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
            ctx.fillRect(-7, 6, 4.5, 8); ctx.strokeRect(-7, 6, 4.5, 8);
            ctx.fillStyle = '#dc1e2e'; ctx.beginPath(); ctx.arc(-4.7, 9, 1.5, 0, Math.PI * 2); ctx.fill();
        }

        // Expressive Mouth
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        if (mood === 'shout' || mood === 'hurt') {
            ctx.fillStyle = '#5c0e1c';
            ctx.beginPath(); ctx.moveTo(2, 6.2); ctx.lineTo(8.5, 5.8); ctx.lineTo(7.2, 9.5); ctx.lineTo(2.5, 9.2); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff'; ctx.fillRect(3.2, 6.3, 4.2, 1.2);
        } else {
            ctx.beginPath(); ctx.moveTo(2.5, 7.6); ctx.lineTo(8.0, 6.8); ctx.stroke();
        }

        // --- LAYERED CURVED BEZIER ANIME HAIR ---
        const bounce = Math.sin(t * 0.011) * 1.1;
        const hairGrad = ctx.createLinearGradient(0, -30, 0, 8);
        hairGrad.addColorStop(0, shadeColor(hairColor, 1.18));
        hairGrad.addColorStop(0.55, hairColor);
        hairGrad.addColorStop(1, shadeColor(hairColor, 0.72));

        ctx.fillStyle = hairGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = isCloseUp ? 1.35 : 1.75;
        ctx.lineJoin = 'round';

        ctx.beginPath();
        if (charKey === 'goku') {
            ctx.moveTo(-11, 2);
            ctx.quadraticCurveTo(-20, -2, -26, -5 + bounce);
            ctx.quadraticCurveTo(-17, -9, -13, -10);
            ctx.quadraticCurveTo(-21, -15, -24, -20 + bounce);
            ctx.quadraticCurveTo(-13, -17, -7, -16);
            ctx.quadraticCurveTo(-7, -25, -2, -30 + bounce);
            ctx.quadraticCurveTo(3, -21, 6, -18);
            ctx.quadraticCurveTo(14, -23, 19, -24 + bounce);
            ctx.quadraticCurveTo(15, -14, 13, -10);
            ctx.quadraticCurveTo(20, -10, 23, -8 + bounce);
            ctx.quadraticCurveTo(16, -4, 12, -2);
            ctx.quadraticCurveTo(7, -8, 2, -2);
            ctx.quadraticCurveTo(-4, -8, -11, 2);
            ctx.closePath();
        } else if (charKey === 'vegeta') {
            ctx.moveTo(-10, 1);
            ctx.quadraticCurveTo(-16, -8, -15, -16);
            ctx.quadraticCurveTo(-13, -25, -9, -31 + bounce);
            ctx.quadraticCurveTo(-3, -22, 0, -19);
            ctx.quadraticCurveTo(1, -29, 4, -34 + bounce);
            ctx.quadraticCurveTo(9, -23, 11, -18);
            ctx.quadraticCurveTo(16, -21, 16, -13);
            ctx.quadraticCurveTo(15, -6, 10, -2);
            ctx.quadraticCurveTo(5, -8, -5, -7);
            ctx.closePath();
        } else if (charKey === 'naruto') {
            ctx.moveTo(-11, -3);
            ctx.quadraticCurveTo(-18, -9, -21, -14 + bounce);
            ctx.quadraticCurveTo(-13, -14, -10, -14);
            ctx.quadraticCurveTo(-12, -22, -9, -26 + bounce);
            ctx.quadraticCurveTo(-3, -20, 0, -18);
            ctx.quadraticCurveTo(4, -25, 7, -27 + bounce);
            ctx.quadraticCurveTo(11, -20, 12, -17);
            ctx.quadraticCurveTo(18, -18, 21, -16 + bounce);
            ctx.quadraticCurveTo(16, -9, 12, -3);
            ctx.closePath();
        } else if (charKey === 'sasuke') {
            ctx.moveTo(-11, 6);
            ctx.quadraticCurveTo(-20, 2, -24, -3 + bounce);
            ctx.quadraticCurveTo(-17, -8, -14, -10);
            ctx.quadraticCurveTo(-19, -17, -19, -20 + bounce);
            ctx.quadraticCurveTo(-7, -23, 8, -21 + bounce);
            ctx.quadraticCurveTo(16, -15, 16, -4);
            ctx.quadraticCurveTo(15, 4, 13, 6);
            ctx.quadraticCurveTo(10, -2, 6, 4);
            ctx.quadraticCurveTo(2, -5, -7, 4);
            ctx.closePath();
        } else if (charKey === 'luffy') {
            ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-14, -7, -12, -11);
            ctx.lineTo(12, -11); ctx.quadraticCurveTo(15, -6, 13, 2);
            ctx.quadraticCurveTo(8, -5, 3, 2); ctx.quadraticCurveTo(-2, -5, -7, 2);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            const hatG = ctx.createLinearGradient(0, -24, 0, -8);
            hatG.addColorStop(0, '#f7d263'); hatG.addColorStop(1, '#c98e1e');
            ctx.fillStyle = hatG;
            ctx.beginPath(); ctx.ellipse(0, -11, 27, 6.2, -0.07, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, -12, 14.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#c91426'; ctx.fillRect(-14, -16, 28, 4.4); ctx.strokeRect(-14, -16, 28, 4.4);
            ctx.restore();
            return;
        } else if (charKey === 'zoro') {
            ctx.moveTo(-11, -2);
            ctx.quadraticCurveTo(-15, -11, -12, -17);
            ctx.quadraticCurveTo(-4, -22, 4, -21);
            ctx.quadraticCurveTo(14, -19, 14, -10);
            ctx.quadraticCurveTo(14, -5, 12, -3);
            ctx.quadraticCurveTo(5, -7, -7, -7);
            ctx.closePath();
        } else if (charKey === 'tanjiro') {
            ctx.moveTo(-11, 4);
            ctx.quadraticCurveTo(-18, -3, -18, -11);
            ctx.quadraticCurveTo(-16, -21, -6, -24 + bounce);
            ctx.quadraticCurveTo(6, -25, 16, -15);
            ctx.quadraticCurveTo(18, -7, 16, -3);
            ctx.quadraticCurveTo(9, -8, 3, -1);
            ctx.quadraticCurveTo(-3, -8, -11, 4);
            ctx.closePath();
        } else if (charKey === 'muzan') {
            ctx.moveTo(-12, 5);
            ctx.quadraticCurveTo(-16, -7, -11, -19);
            ctx.quadraticCurveTo(0, -24, 13, -16);
            ctx.quadraticCurveTo(16, -7, 14, 3);
            ctx.quadraticCurveTo(9, -6, 1, -9);
            ctx.quadraticCurveTo(-6, -5, -12, 5);
            ctx.closePath();
        } else if (charKey === 'gojo') {
            ctx.moveTo(-11, -4);
            ctx.quadraticCurveTo(-18, -12, -19, -18 + bounce);
            ctx.quadraticCurveTo(-13, -19, -11, -20);
            ctx.quadraticCurveTo(-13, -28, -9, -33 + bounce);
            ctx.quadraticCurveTo(-3, -25, 0, -23);
            ctx.quadraticCurveTo(4, -31, 8, -34 + bounce);
            ctx.quadraticCurveTo(12, -25, 13, -21);
            ctx.quadraticCurveTo(19, -24, 21, -22 + bounce);
            ctx.quadraticCurveTo(16, -11, 12, -4);
            ctx.closePath();
        } else if (charKey === 'sukuna') {
            ctx.moveTo(-11, 1);
            ctx.quadraticCurveTo(-18, -8, -16, -15);
            ctx.quadraticCurveTo(-10, -24, 2, -25 + bounce);
            ctx.quadraticCurveTo(14, -22, 17, -11);
            ctx.quadraticCurveTo(16, -4, 12, 0);
            ctx.quadraticCurveTo(6, -7, -5, -7);
            ctx.closePath();
        } else if (charKey === 'deku') {
            ctx.moveTo(-12, 3);
            ctx.quadraticCurveTo(-21, -3, -19, -14);
            ctx.quadraticCurveTo(-13, -25, 0, -26 + bounce);
            ctx.quadraticCurveTo(14, -24, 19, -13);
            ctx.quadraticCurveTo(20, -4, 15, 1);
            ctx.quadraticCurveTo(9, -6, 2, -1);
            ctx.quadraticCurveTo(-5, -7, -12, 3);
            ctx.closePath();
        } else { // bakugo
            ctx.moveTo(-10, 1);
            ctx.quadraticCurveTo(-20, -3, -25, -7 + bounce);
            ctx.quadraticCurveTo(-17, -12, -14, -13);
            ctx.quadraticCurveTo(-20, -21, -21, -26 + bounce);
            ctx.quadraticCurveTo(-11, -21, -6, -20);
            ctx.quadraticCurveTo(-2, -29, 2, -32 + bounce);
            ctx.quadraticCurveTo(8, -23, 10, -20);
            ctx.quadraticCurveTo(18, -24, 23, -24 + bounce);
            ctx.quadraticCurveTo(17, -14, 16, -11);
            ctx.quadraticCurveTo(22, -9, 25, -5 + bounce);
            ctx.quadraticCurveTo(16, -2, 12, 1);
            ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();

        // Glossy curved anime hair halo sheen!
        ctx.strokeStyle = isAwakened ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = isCloseUp ? 2.0 : 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -15);
        ctx.quadraticCurveTo(2, -19, 10, -14);
        ctx.stroke();

        // Headband / Blindfold Overlays
        if (charKey === 'naruto') {
            ctx.fillStyle = '#192033'; ctx.fillRect(-12, -8.5, 24, 5.5);
            ctx.fillStyle = '#cfd9e6'; ctx.fillRect(-2, -8, 13, 4.5);
            ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(-2, -8, 13, 4.5);
        } else if (charKey === 'gojo' && !isAwakened) {
            ctx.fillStyle = '#0e1017'; ctx.fillRect(-11.5, -5.5, 24.5, 8.5);
            ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-11.5, -5.5, 24.5, 8.5);
            ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-9, -4.5, 20, 2);
        }

        ctx.restore();
    }

    // Layered Volumetric Rising Sakuga Aura (Zero blocky polygons!)
    function drawAura(ctx, fighter, t) {
        const isMax = fighter.energy >= AC.CONFIG.ULTIMATE_COST;
        const isAwakened = fighter.isAwakened;
        if (!isMax && !isAwakened && !fighter.isShooting) return;

        const color = isAwakened ? fighter.data.auraColor : fighter.data.projColor;
        ctx.save();
        ctx.translate(fighter.width / 2, fighter.height * 0.50);

        // Soft ambient volumetric halo via pre-baked glow sprite (0ms shadowBlur cost!)
        AC.VFX.drawGlow(ctx, 0, 0, 105, color, isAwakened ? 0.55 : 0.36);

        // Rising fluid anime flame tongues
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
            const phase = (t * 0.005 + i * 1.15) % 1;
            const xOff = Math.sin(i * 2.1 + t * 0.004) * 28;
            const yBase = 58 - phase * 110;
            const alpha = Math.sin(phase * Math.PI) * (isAwakened ? 0.65 : 0.42);
            const w = (16 - phase * 10);
            const h = 38 + (i % 3) * 16;

            ctx.globalAlpha = Math.max(0, alpha);
            ctx.fillStyle = i % 2 === 0 ? color : '#ffffff';
            ctx.beginPath();
            ctx.moveTo(xOff, yBase - h);
            ctx.quadraticCurveTo(xOff + w, yBase - h * 0.3, xOff + w * 0.4, yBase);
            ctx.quadraticCurveTo(xOff - w, yBase - h * 0.3, xOff, yBase - h);
            ctx.closePath();
            ctx.fill();
        }

        // Crackling High-Voltage Lightning Arcs for Deku / Sasuke / Awakened!
        if (fighter.charKey === 'deku' || fighter.charKey === 'sasuke' || isAwakened) {
            ctx.strokeStyle = fighter.charKey === 'deku' ? '#66ffca' : (fighter.charKey === 'sasuke' ? '#8ce6ff' : '#ffffff');
            ctx.lineWidth = 1.9;
            ctx.globalAlpha = 0.85;
            for (let b = 0; b < 3; b++) {
                const seed = Math.floor(t / 45) + b * 11;
                const sx = Math.sin(seed * 1.9) * 28;
                const sy = Math.cos(seed * 2.3) * 48;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + Math.sin(seed * 4.1) * 16, sy - 18);
                ctx.lineTo(sx + Math.cos(seed * 3.7) * 20, sy - 36);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawKatana(ctx, x, y, angle, bladeCol, edgeCol, guardCol, len = 82) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        // Wrapped Tsuka Hilt + Tsuba Guard
        ctx.fillStyle = '#181a24'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
        ctx.fillRect(-16, -2.6, 18, 5.2); ctx.strokeRect(-16, -2.6, 18, 5.2);
        ctx.fillStyle = guardCol;
        ctx.fillRect(1, -6.5, 4, 13); ctx.strokeRect(1, -6.5, 4, 13);
        // Gently Curved Tapered Anime Katana Blade
        ctx.fillStyle = bladeCol;
        ctx.beginPath();
        ctx.moveTo(5, -2.8);
        ctx.quadraticCurveTo(len * 0.55, -4.5, len, -1);
        ctx.lineTo(len - 8, 2.5);
        ctx.quadraticCurveTo(len * 0.5, 1.2, 5, 2.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Luminous Blade Edge / Hamon Gleam
        ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(7, -1.8); ctx.quadraticCurveTo(len * 0.55, -3.5, len - 2, -0.8);
        ctx.stroke();
        ctx.restore();
    }

    function drawFighterSprite(ctx, fighter, x, y, facing, alpha = 1, isWhiteFlash = false, t = Date.now()) {
        const d = fighter.data;
        const isAwakened = fighter.isAwakened || fighter.energy >= 100;
        const skin = isWhiteFlash ? '#ffffff' : d.skin;
        const c1 = isWhiteFlash ? '#ffffff' : d.color;
        const c2 = isWhiteFlash ? '#ffffff' : d.sec;
        const hair = isWhiteFlash ? '#ffffff' : (isAwakened && d.awakenedHair ? d.awakenedHair : d.hair);
        const rimCol = isWhiteFlash ? '#ffffff' : d.projColor;

        const vx = fighter.velocity.x || 0;
        const vy = fighter.velocity.y || 0;
        const moving = Math.abs(vx) > 1.2;
        const inAir = !fighter.onGround;
        const runCycle = t * 0.019;
        const breath = Math.sin(t * 0.0065 + (fighter.isP1 ? 0 : 2)) * 2.2;

        // Crisp 3-Phase Attack Timing Curve
        let strike = 0;
        if (fighter.isAttacking && fighter.attackMaxFrames > 0) {
            const p = 1 - fighter.attackFrames / fighter.attackMaxFrames;
            if (p < 0.24) strike = -(p / 0.24) * 0.38;
            else if (p < 0.56) strike = (p - 0.24) / 0.32;
            else strike = Math.max(0, 1 - (p - 0.56) / 0.44);
        }
        const atkKind = fighter.attackKind || 'combo1';

        const vibeX = fighter.vibrateTimer > 0 && alpha === 1 ? (Math.random() - 0.5) * 6 : 0;
        const vibeY = fighter.vibrateTimer > 0 && alpha === 1 ? (Math.random() - 0.5) * 4 : 0;
        const squashX = 1 + (fighter.landSquash || 0) * 0.12;
        const squashY = 1 - (fighter.landSquash || 0) * 0.14;

        ctx.save();
        ctx.globalAlpha = alpha;

        // 1. Realistic 2.5D Contact Shadow + Soft Elongated Cast Shadow on Stage Plane!
        if (alpha === 1) {
            const sy = fighter.groundShadowY || AC.CONFIG.FLOOR_Y;
            const alt = Math.max(0, sy - (y + fighter.height));
            const sScale = Math.max(0.24, 1 - alt / 390);
            ctx.save();
            // Angled cast shadow
            ctx.fillStyle = `rgba(3, 5, 12, ${0.28 * sScale})`;
            ctx.beginPath();
            ctx.ellipse(x + fighter.width / 2 - facing * 12, sy + 6, 48 * sScale, 11 * sScale, 0, 0, Math.PI * 2);
            ctx.fill();
            // Crisp dark contact shadow right under boots
            ctx.fillStyle = `rgba(2, 3, 8, ${0.55 * sScale})`;
            ctx.beginPath();
            ctx.ellipse(x + fighter.width / 2, sy + 2, 28 * sScale, 6.5 * sScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Anchor feet cleanly on ground; render tall heroic 156px figure!
        ctx.translate(x + fighter.width / 2 + vibeX, y + fighter.height + vibeY);
        if (facing === -1) ctx.scale(-1, 1);

        // Volumetric Aura behind fighter
        if (alpha === 1) {
            ctx.save();
            ctx.translate(-fighter.width / 2, -fighter.height);
            drawAura(ctx, fighter, t);
            ctx.restore();
        }

        ctx.scale(squashX, squashY);

        // Dynamic Combat Body Lean
        let tilt = 0;
        if (fighter.isKnockedDown) tilt = fighter.tumbleRotation;
        else if (fighter.isBeamPushed) tilt = -0.36;
        else if (fighter.hitStunTimer > 0) tilt = -0.22;
        else if (fighter.isDashing) tilt = 0.36;
        else if (fighter.isAttacking && atkKind === 'up') tilt = -0.16 * Math.max(0, strike);
        else if (fighter.isAttacking && atkKind === 'down') tilt = 0.34 * Math.max(0, strike);
        else if (fighter.isAttacking) tilt = 0.22 * Math.max(0, strike);
        else if (moving && !inAir) tilt = (fighter.charKey === 'naruto' || fighter.charKey === 'sasuke') ? 0.30 : 0.16;

        // Coordinate system: y=0 is top of heroic 156px figure, y=156 is soles of boots
        ctx.translate(0, -156);
        ctx.translate(0, 88);
        ctx.rotate(tilt);
        ctx.translate(0, -88);

        const headY = 20 + (inAir ? -3 : breath * 0.7);
        const shoulderY = 44 + (inAir ? -3 : breath);
        const hipY = 92 + (inAir ? -3 : breath * 0.4);

        // --- HEROIC KINEMATICS (LEGS) ---
        let fKneeX = 16, fKneeY = 122, fFootX = 22, fFootY = 148, fBootAng = 0;
        let bKneeX = -11, bKneeY = 122, bFootX = -20, bFootY = 148, bBootAng = -0.1;

        if (inAir) {
            if (vy < 0) {
                fKneeX = 22; fKneeY = 110; fFootX = 10; fFootY = 132; fBootAng = 0.35;
                bKneeX = -8; bKneeY = 120; bFootX = -18; bFootY = 142; bBootAng = 0.2;
            } else {
                fKneeX = 16; fKneeY = 122; fFootX = 12; fFootY = 148; fBootAng = 0.22;
                bKneeX = -16; bKneeY = 112; bFootX = -26; bFootY = 132; bBootAng = 0.35;
            }
        } else if (moving || fighter.isDashing) {
            const st = Math.sin(runCycle);
            const liftF = Math.max(0, Math.cos(runCycle)) * 20;
            const liftB = Math.max(0, -Math.cos(runCycle)) * 20;
            fKneeX = st * 24 + 8; fKneeY = 122 - liftF * 0.55;
            fFootX = st * 34 + 4; fFootY = 148 - liftF; fBootAng = st * 0.28;
            bKneeX = -st * 24 - 4; bKneeY = 122 - liftB * 0.55;
            bFootX = -st * 34 - 4; bFootY = 148 - liftB; bBootAng = -st * 0.28;
        }
        if (fighter.isAttacking && atkKind === 'down') {
            fKneeX = 26 + strike * 26; fKneeY = 136;
            fFootX = 42 + strike * 46; fFootY = 145; fBootAng = -0.15;
            bKneeX = -16; bKneeY = 132; bFootX = -28; bFootY = 148;
        }

        // --- HEROIC KINEMATICS (ARMS) ---
        let fElbowX = 16, fElbowY = 67, fHandX = 32, fHandY = 60, fHandAng = 0;
        let bElbowX = -16, bElbowY = 66, bHandX = -6, bHandY = 62, bHandAng = 0;

        if (fighter.isBlocking) {
            fElbowX = 17; fElbowY = 58; fHandX = 23; fHandY = 38; fHandAng = -0.9;
            bElbowX = 10; bElbowY = 62; bHandX = 16; bHandY = 42; bHandAng = -0.9;
        } else if (fighter.isShooting || fighter.isCastingSpecial) {
            fElbowX = 24; fElbowY = 52; fHandX = 48; fHandY = 48; fHandAng = 0;
            bElbowX = 16; bElbowY = 58; bHandX = 40; bHandY = 54; bHandAng = 0;
        } else if (fighter.isAttacking) {
            if (atkKind === 'up') {
                fElbowX = 16 + strike * 18; fElbowY = 42 - strike * 26;
                fHandX = 26 + strike * 22; fHandY = 26 - strike * 50; fHandAng = -1.2;
            } else if (atkKind === 'combo2') {
                bElbowX = 18 + strike * 30; bElbowY = 52;
                bHandX = 34 + strike * 58; bHandY = 46; bHandAng = 0;
                fElbowX = -16; fElbowY = 62; fHandX = -26; fHandY = 56;
            } else if (atkKind === 'combo3') {
                const ext = fighter.charKey === 'luffy' ? 120 : 62;
                fElbowX = 22 + strike * (ext * 0.5); fElbowY = 48;
                fHandX = 38 + strike * ext; fHandY = 46;
            } else if (atkKind === 'air') {
                fElbowX = 22 + strike * 16; fElbowY = 58 + strike * 16;
                fHandX = 38 + strike * 36; fHandY = 72 + strike * 30; fHandAng = 0.55;
            } else {
                const ext = fighter.charKey === 'luffy' ? 98 : 48;
                fElbowX = 20 + strike * (ext * 0.45); fElbowY = 52;
                fHandX = 34 + strike * ext; fHandY = 50;
            }
        } else if ((moving || fighter.isDashing) && (fighter.charKey === 'naruto' || fighter.charKey === 'sasuke')) {
            fElbowX = -20; fElbowY = 60; fHandX = -44; fHandY = 66; fHandAng = 2.8;
            bElbowX = -24; bElbowY = 54; bHandX = -48; bHandY = 60; bHandAng = 2.8;
        } else {
            fHandY += breath * 0.9;
            bHandY -= breath * 0.6;
        }

        // Character Material Palettes
        const pantCol = (fighter.charKey === 'goku' || fighter.charKey === 'naruto') ? c1
            : (fighter.charKey === 'luffy' ? c2 : (fighter.charKey === 'vegeta' ? c1 : '#171923'));
        const bootCol = fighter.charKey === 'deku' ? '#c91b2a'
            : (fighter.charKey === 'vegeta' ? '#eef2f7' : (fighter.charKey === 'goku' ? c2 : '#13151e'));
        const sleeveCol = (fighter.charKey === 'luffy' || fighter.charKey === 'zoro' || fighter.charKey === 'sukuna') ? skin
            : (fighter.charKey === 'bakugo' ? '#1f5e34' : c1);

        // --- FLOWING BACK CLOTH / COATS / RIBBONS (Dynamic Velocity Physics!) ---
        const localVx = vx * facing;
        if (fighter.charKey === 'goku') {
            drawFlowingRibbon(ctx, -11, hipY - 4, 34, 8, c2, localVx, vy, t, 0);
            drawFlowingRibbon(ctx, -12, hipY, 26, 6, shadeColor(c2, 0.8), localVx, vy, t, 1.4);
        } else if (fighter.charKey === 'naruto') {
            drawFlowingRibbon(ctx, -10, headY - 6, 38, 6, '#1a2236', localVx, vy, t, 0);
            drawFlowingRibbon(ctx, -10, headY - 4, 30, 5, '#111726', localVx, vy, t, 1.2);
        } else if (fighter.charKey === 'tanjiro') {
            drawFlowingRibbon(ctx, -12, hipY - 8, 36, 16, c1, localVx, vy, t, 0.5);
        } else if (fighter.charKey === 'muzan' || fighter.charKey === 'gojo') {
            drawFlowingRibbon(ctx, -11, hipY - 4, 42, 16, shadeColor(c1, 0.82), localVx, vy, t, 0.2);
        } else if (fighter.charKey === 'deku') {
            drawFlowingRibbon(ctx, -10, shoulderY + 4, 34, 9, '#d6c89a', localVx, vy, t, 0.8);
        } else if (fighter.charKey === 'sasuke') {
            drawFlowingRibbon(ctx, -11, hipY - 2, 34, 12, '#47309e', localVx, vy, t, 0.6);
        } else if (fighter.charKey === 'sukuna') {
            drawFlowingRibbon(ctx, -12, hipY - 2, 36, 13, '#e6ded6', localVx, vy, t, 0.9);
        }

        // --- 1. BACK LEG & BACK ARM (2.5D depth darkened!) ---
        drawTaperedLimb(ctx, -4, hipY, bKneeX, bKneeY, 8.2, 6.4, pantCol, null, true);
        drawTaperedLimb(ctx, bKneeX, bKneeY, bFootX, bFootY, 6.4, 4.6, pantCol, null, true);
        drawBoot(ctx, bFootX, bFootY, bBootAng, bootCol, d.accent, true);

        drawTaperedLimb(ctx, -4, shoulderY + 2, bElbowX, bElbowY, 6.8, 5.4, sleeveCol, null, true);
        drawTaperedLimb(ctx, bElbowX, bElbowY, bHandX, bHandY, 5.4, 4.2, sleeveCol, null, true);
        drawFist(ctx, bHandX, bHandY, bHandAng, fighter.charKey === 'vegeta' ? '#f2f5fa' : skin, 0.92, true);

        if (fighter.charKey === 'zoro') {
            drawKatana(ctx, bHandX, bHandY, fighter.isAttacking ? -0.35 + strike * 1.6 : -0.75, '#dce8f2', '#00ff66', '#d4af37', 74);
        }

        // --- 2. FRONT LEG ---
        drawTaperedLimb(ctx, 5, hipY, fKneeX, fKneeY, 8.6, 6.8, pantCol, rimCol, false);
        drawTaperedLimb(ctx, fKneeX, fKneeY, fFootX, fFootY, 6.8, 4.8, pantCol, rimCol, false);
        drawBoot(ctx, fFootX, fFootY, fBootAng, bootCol, d.accent, false);

        // --- 3. SCULPTED ATHLETIC V-TAPER TORSO ---
        ctx.save();
        ctx.fillStyle = c1;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-16, shoulderY - 4);
        ctx.lineTo(18, shoulderY - 4);
        ctx.lineTo(12, hipY + 3);
        ctx.lineTo(-12, hipY + 3);
        ctx.closePath();
        ctx.fill();

        // 2.5D Cel-Shadow Torso Plane (left/back side darkened)
        ctx.fillStyle = 'rgba(8, 10, 22, 0.28)';
        ctx.beginPath();
        ctx.moveTo(-16, shoulderY - 4); ctx.lineTo(-1, shoulderY - 4);
        ctx.lineTo(-4, hipY + 3); ctx.lineTo(-12, hipY + 3);
        ctx.closePath(); ctx.fill();

        // Crisp Torso Rim Highlight on Front Chest Contour
        ctx.strokeStyle = rimCol; ctx.globalAlpha = 0.45; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(17, shoulderY - 3); ctx.lineTo(11, hipY + 2); ctx.stroke();
        ctx.globalAlpha = 1;

        // Character-Specific Mature Outfit Details
        if (fighter.charKey === 'goku') {
            ctx.fillStyle = c2;
            ctx.beginPath(); ctx.moveTo(-7, shoulderY - 4); ctx.lineTo(9, shoulderY - 4); ctx.lineTo(3, shoulderY + 13); ctx.closePath(); ctx.fill();
            ctx.fillRect(-13, hipY - 8, 26, 9);
            ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-13, hipY - 8, 26, 9);
        } else if (fighter.charKey === 'vegeta') {
            ctx.fillStyle = c2;
            ctx.beginPath(); ctx.moveTo(-14, shoulderY - 3); ctx.lineTo(16, shoulderY - 3); ctx.lineTo(12, shoulderY + 28); ctx.lineTo(-11, shoulderY + 28); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e6b822';
            ctx.fillRect(-18, shoulderY - 6, 10, 7); ctx.fillRect(9, shoulderY - 6, 10, 7);
            ctx.strokeStyle = '#9aa6bf'; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(-10, shoulderY + 11); ctx.lineTo(12, shoulderY + 11); ctx.moveTo(-10, shoulderY + 19); ctx.lineTo(11, shoulderY + 19); ctx.stroke();
        } else if (fighter.charKey === 'luffy') {
            ctx.fillStyle = skin;
            ctx.fillRect(-5, shoulderY - 3, 13, 40);
            ctx.strokeStyle = '#964234'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(-2, shoulderY + 8); ctx.lineTo(6, shoulderY + 17); ctx.moveTo(6, shoulderY + 8); ctx.lineTo(-2, shoulderY + 17); ctx.stroke();
            ctx.fillStyle = '#e8b62c'; ctx.fillRect(-12, hipY - 7, 25, 8);
        } else if (fighter.charKey === 'tanjiro') {
            ctx.save();
            ctx.beginPath(); ctx.moveTo(-16, shoulderY - 4); ctx.lineTo(18, shoulderY - 4); ctx.lineTo(12, hipY + 3); ctx.lineTo(-12, hipY + 3); ctx.closePath(); ctx.clip();
            ctx.fillStyle = '#12131b';
            for (let gx = -18; gx < 20; gx += 10) {
                for (let gy = shoulderY - 4; gy < hipY + 4; gy += 10) {
                    if (((Math.floor(gx / 10) + Math.floor(gy / 10)) & 1) === 0) ctx.fillRect(gx, gy, 10, 10);
                }
            }
            ctx.restore();
            ctx.fillStyle = '#151720'; ctx.fillRect(-4, shoulderY - 3, 8, hipY - shoulderY + 4);
            ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-12, hipY - 6, 24, 5);
        } else if (fighter.charKey === 'zoro') {
            ctx.fillStyle = c2; ctx.fillRect(-13, hipY - 13, 26, 16);
            ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-13, hipY - 13, 26, 16);
            ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 2.6;
            for (let s = 0; s < 3; s++) { ctx.beginPath(); ctx.moveTo(-26, hipY - 6 + s * 4.5); ctx.lineTo(6, hipY - 2 + s * 4.5); ctx.stroke(); }
        } else if (fighter.charKey === 'bakugo') {
            ctx.strokeStyle = '#ff6a00'; ctx.lineWidth = 5.5;
            ctx.beginPath(); ctx.moveTo(-11, shoulderY - 1); ctx.lineTo(11, hipY - 3); ctx.moveTo(11, shoulderY - 1); ctx.lineTo(-11, hipY - 3); ctx.stroke();
        } else if (fighter.charKey === 'sukuna') {
            ctx.strokeStyle = '#181216'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.moveTo(-9, shoulderY - 3); ctx.lineTo(10, hipY - 4); ctx.stroke();
            ctx.fillStyle = '#1a1216'; ctx.fillRect(-13, hipY - 8, 26, 9);
        } else if (fighter.charKey === 'sasuke') {
            ctx.fillStyle = '#5a38bf'; ctx.fillRect(-14, hipY - 8, 28, 10);
            ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-14, hipY - 8, 28, 10);
        } else if (fighter.charKey === 'muzan') {
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath(); ctx.moveTo(-4, shoulderY - 4); ctx.lineTo(6, shoulderY - 4); ctx.lineTo(2, shoulderY + 22); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#c8142a'; ctx.fillRect(0, shoulderY - 2, 2.8, 21);
        } else if (fighter.charKey === 'deku') {
            ctx.fillStyle = '#c91b2a'; ctx.fillRect(-13, hipY - 7, 26, 7);
            ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-10, shoulderY - 6, 22, 5);
        } else if (fighter.charKey === 'gojo') {
            ctx.fillStyle = '#10121c'; ctx.fillRect(-11, shoulderY - 7, 24, 8); // High Jujutsu collar
            ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(4, shoulderY - 2, 2.2, 0, Math.PI * 2); ctx.fill();
        }

        // Crisp Torso Ink Outline
        ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-16, shoulderY - 4); ctx.lineTo(18, shoulderY - 4);
        ctx.lineTo(12, hipY + 3); ctx.lineTo(-12, hipY + 3);
        ctx.closePath(); ctx.stroke();
        ctx.restore();

        // --- 4. HEROIC ANIME HEAD, EYES & SCULPTED HAIR ---
        const mood = fighter.hitStunTimer > 0 ? 'hurt'
            : (fighter.isAttacking || fighter.isShooting || fighter.isCastingSpecial ? 'shout' : 'normal');
        ctx.save();
        ctx.translate(2, headY);
        drawAnimeHead(ctx, fighter.charKey, skin, hair, isAwakened, mood, t, false);
        if (fighter.charKey === 'zoro' && (fighter.isAttacking || fighter.isDashing || isAwakened)) {
            drawKatana(ctx, 7, 7, 0.14, '#ffffff', '#00ff66', '#d4af37', 66);
        }
        ctx.restore();

        // --- 5. FRONT ARM, GAUNTLETS & SIGNATURE WEAPONS ---
        drawTaperedLimb(ctx, 6, shoulderY + 2, fElbowX, fElbowY, 7.2, 5.6, sleeveCol, rimCol, false);
        drawTaperedLimb(ctx, fElbowX, fElbowY, fHandX, fHandY, 5.6, 4.4,
            fighter.charKey === 'bakugo' ? '#1c6334' : sleeveCol, rimCol, false);

        if (fighter.charKey === 'bakugo') {
            // Iconic Sculpted Grenade Gauntlet!
            ctx.save();
            ctx.translate(fHandX, fHandY);
            ctx.rotate(fHandAng);
            ctx.fillStyle = '#1c6635'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.roundRect(-8, -9, 20, 18, 5); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ff7b00'; ctx.fillRect(6, -6, 5, 12);
            ctx.restore();
        } else {
            drawFist(ctx, fHandX, fHandY, fHandAng, fighter.charKey === 'vegeta' ? '#f2f5fa' : skin, 1.0, false);
        }

        if (d.weapon === 'sword') {
            let bladeAngle = -0.52;
            if (fighter.isAttacking) {
                bladeAngle = atkKind === 'up' ? (-1.55 + strike * 1.15) : (-1.28 + strike * 2.45);
            }
            const bladeCol = fighter.charKey === 'tanjiro' ? '#1c202c' : '#eaf4ff';
            drawKatana(ctx, fHandX, fHandY, bladeAngle, bladeCol, d.projColor, d.accent, 84);
        }

        if (fighter.charKey === 'muzan' && (fighter.isAttacking || fighter.isCastingSpecial)) {
            ctx.save();
            ctx.strokeStyle = '#ff143c'; ctx.lineWidth = 4.5;
            const reach = 82 + Math.max(0, strike) * 100;
            ctx.beginPath();
            ctx.moveTo(fHandX, fHandY);
            ctx.bezierCurveTo(fHandX + reach * 0.4, fHandY - 36, fHandX + reach * 0.72, fHandY + 34, fHandX + reach, fHandY - 6);
            ctx.stroke();
            ctx.restore();
        }

        // --- 6. GUARD HEX BARRIER & PARRY HALO ---
        if (fighter.isBlocking && alpha === 1) {
            const gRatio = fighter.guard / AC.CONFIG.MAX_GUARD;
            const col = fighter.parryTimer > 0 ? '#ffd84d'
                : (gRatio < 0.35 ? '#ff2a4d' : (fighter.isP1 ? '#00f0ff' : '#ff2277'));
            AC.VFX.drawGlow(ctx, 22, 72, 68, col, fighter.parryTimer > 0 ? 0.5 : 0.25);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = col;
            ctx.lineWidth = fighter.parryTimer > 0 ? 5.5 : 3.5;
            ctx.beginPath();
            ctx.arc(18, 72, 66, -Math.PI * 0.44, Math.PI * 0.44);
            ctx.stroke();
            ctx.restore();
        }

        // --- 7. ULTIMATE CHARGE ENERGY CORE ---
        if (fighter.isShooting && alpha === 1) {
            AC.VFX.drawGlow(ctx, fHandX + 12, fHandY, 58 + Math.sin(t * 0.04) * 10, d.projColor, 0.92);
        }

        ctx.restore();
    }

    // --- HIGH-CRAFT MODERN ILLUSTRATED ANIME BUST PORTRAIT ---
    function drawPortrait(canvasEl, charKey, mood = 'normal', isAwakened = false) {
        if (!canvasEl || !AC.CHARACTERS[charKey]) return;
        const c = canvasEl.getContext('2d');
        const d = AC.CHARACTERS[charKey];
        const w = canvasEl.width, h = canvasEl.height;

        c.clearRect(0, 0, w, h);

        // Editorial Sumi-e Ink & Rim-Lit Portrait Backdrop
        const bg = c.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#0e0d16');
        bg.addColorStop(0.58, '#1a1826');
        bg.addColorStop(1, shadeColor(d.projColor, 0.55));
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);

        // Subtle warm backlit glow halo behind head
        const halo = c.createRadialGradient(w * 0.52, h * 0.46, 4, w * 0.52, h * 0.46, w * 0.55);
        halo.addColorStop(0, d.projColor);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        c.save();
        c.globalAlpha = 0.28;
        c.fillStyle = halo;
        c.fillRect(0, 0, w, h);
        c.restore();

        // Subtle diagonal manga speed-slash accent
        c.fillStyle = 'rgba(245, 241, 232, 0.06)';
        c.beginPath();
        c.moveTo(0, h); c.lineTo(w * 0.58, 0); c.lineTo(w * 0.86, 0); c.lineTo(w * 0.28, h);
        c.closePath(); c.fill();

        const hair = isAwakened && d.awakenedHair ? d.awakenedHair : d.hair;
        c.save();
        c.translate(w * 0.48, h * 0.63);
        const sc = w / 46;
        c.scale(sc, sc);

        // Shaded Sculpted Shoulders & Collar Bust
        const shGrad = c.createLinearGradient(-20, 12, 20, 24);
        shGrad.addColorStop(0, shadeColor(d.color, 0.65));
        shGrad.addColorStop(0.6, d.color);
        shGrad.addColorStop(1, shadeColor(d.color, 1.15));
        c.fillStyle = shGrad; c.strokeStyle = INK; c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(-22, 24); c.quadraticCurveTo(-18, 12, -8, 11);
        c.lineTo(10, 11); c.quadraticCurveTo(20, 12, 24, 24);
        c.closePath();
        c.fill(); c.stroke();

        // Rim highlight edge on front shoulder
        c.strokeStyle = d.projColor; c.globalAlpha = 0.55; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(10, 11.5); c.quadraticCurveTo(19, 13, 22, 22); c.stroke();
        c.globalAlpha = 1;

        drawAnimeHead(c, charKey, d.skin, hair, isAwakened, mood, 0, true);
        c.restore();

        // Subtle bottom vignette grounding portrait into frame
        const vig = c.createLinearGradient(0, h * 0.72, 0, h);
        vig.addColorStop(0, 'rgba(9,9,13,0)');
        vig.addColorStop(1, 'rgba(9,9,13,0.58)');
        c.fillStyle = vig;
        c.fillRect(0, h * 0.72, w, h * 0.28);
    }

    // --- LIVE ANIMATED MAIN-MENU HERO SHOWCASE ---
    function drawHeroShowcase(canvasEl, charKey, t = Date.now()) {
        if (!canvasEl || !AC.CHARACTERS[charKey]) return;
        const c = canvasEl.getContext('2d');
        const w = canvasEl.width, h = canvasEl.height;
        const d = AC.CHARACTERS[charKey];
        c.clearRect(0, 0, w, h);

        // Sumi-e Crimson/Gold Editorial Sun Disc Behind Fighter
        const cx = w * 0.54, cy = h * 0.44;
        const disc = c.createRadialGradient(cx, cy, 18, cx, cy, 175);
        disc.addColorStop(0, d.projColor);
        disc.addColorStop(0.55, 'rgba(230, 36, 52, 0.25)');
        disc.addColorStop(1, 'rgba(0,0,0,0)');
        c.save();
        c.globalAlpha = 0.42;
        c.fillStyle = disc;
        c.beginPath(); c.arc(cx, cy, 175, 0, Math.PI * 2); c.fill();
        c.restore();

        // Crisp Editorial Ring Accent
        c.save();
        c.strokeStyle = 'rgba(245, 181, 68, 0.28)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(cx, cy, 132, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(245, 241, 232, 0.14)';
        c.beginPath(); c.ellipse(cx, h - 58, 128, 22, 0, 0, Math.PI * 2); c.stroke();
        c.restore();

        const mock = {
            charKey, data: d, width: 56, height: 136,
            isP1: true, velocity: { x: 0, y: 0 },
            onGround: true, groundShadowY: h - 58,
            isAttacking: false, isBlocking: false, isDashing: false,
            isShooting: false, isCastingSpecial: false, isKnockedDown: false,
            isBeamPushed: false, hitStunTimer: 0, vibrateTimer: 0, landSquash: 0,
            energy: 100, guard: 100, parryTimer: 0, isAwakened: false
        };

        c.save();
        c.translate(cx, h - 58);
        c.scale(1.85, 1.85);
        c.translate(-28, -136);
        drawFighterSprite(c, mock, 0, 0, -1, 1, false, t);
        c.restore();
    }

    // --- HIGH-RES AAA ANIME EYE-SLASH ULTIMATE CUT-IN ---
    function drawCutInFace(ctx, charKey, x, y, dir = 1) {
        const d = AC.CHARACTERS[charKey];
        if (!d) return;
        const hair = d.awakenedHair || d.hair;

        let eyeCol = d.projColor;
        if (charKey === 'gojo') eyeCol = '#00f6ff';
        else if (charKey === 'muzan' || charKey === 'sukuna' || charKey === 'sasuke') eyeCol = '#ff1744';
        else if (charKey === 'goku' || charKey === 'vegeta') eyeCol = '#00f0d4';
        else if (charKey === 'naruto') eyeCol = '#1e96ff';
        else if (charKey === 'deku') eyeCol = '#00f59b';
        else if (charKey === 'bakugo') eyeCol = '#ff3824';

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(dir, 1);

        // Luminous atmospheric aura behind close-up
        AC.VFX.drawGlow(ctx, 20, 0, 175, d.projColor, 0.72);

        // Sculpted Dramatic High-Contrast Anime Face Close-Up Plane
        const skinGrad = ctx.createLinearGradient(-150, -90, 140, 100);
        skinGrad.addColorStop(0, shadeColor(d.skin, 0.62));
        skinGrad.addColorStop(0.55, d.skin);
        skinGrad.addColorStop(1, '#fff5eb');
        ctx.fillStyle = skinGrad;
        ctx.beginPath();
        ctx.moveTo(-175, -110);
        ctx.lineTo(145, -110);
        ctx.quadraticCurveTo(165, -10, 125, 110);
        ctx.lineTo(-175, 110);
        ctx.closePath();
        ctx.fill();

        // Deep Cel-Shading Cheek & Nose Bridge Shadow
        ctx.fillStyle = 'rgba(12, 8, 28, 0.34)';
        ctx.beginPath();
        ctx.moveTo(-175, -110);
        ctx.lineTo(-30, -110);
        ctx.quadraticCurveTo(-55, 10, -10, 110);
        ctx.lineTo(-175, 110);
        ctx.closePath();
        ctx.fill();

        // Sharp Anime Nose Ridge & Cheek Highlight
        ctx.strokeStyle = 'rgba(10, 10, 20, 0.55)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(76, 12); ctx.lineTo(94, 58); ctx.lineTo(72, 66);
        ctx.stroke();

        // --- HIGH-DETAIL RAZOR-SHARP ANIME EYE ---
        ctx.save();
        ctx.translate(14, -4);
        // Dramatic eye socket shadow
        ctx.fillStyle = 'rgba(15, 10, 30, 0.28)';
        ctx.beginPath();
        ctx.moveTo(-78, -22); ctx.quadraticCurveTo(0, -40, 74, -14);
        ctx.lineTo(64, 24); ctx.quadraticCurveTo(-8, 36, -68, 16);
        ctx.closePath(); ctx.fill();

        // Sclera with crisp upper eyelid curve
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-66, -6);
        ctx.quadraticCurveTo(-6, -34, 62, -10);
        ctx.quadraticCurveTo(28, 26, -54, 18);
        ctx.closePath();
        ctx.fill();

        // Luminous Multi-Ring Anime Iris (clipped cleanly to sclera!)
        ctx.save();
        ctx.clip();
        const irisG = ctx.createRadialGradient(4, -2, 4, 4, -2, 34);
        irisG.addColorStop(0, '#070812');
        irisG.addColorStop(0.28, '#070812');
        irisG.addColorStop(0.45, eyeCol);
        irisG.addColorStop(0.82, shadeColor(eyeCol, 0.55));
        irisG.addColorStop(1, '#070812');
        ctx.fillStyle = irisG;
        ctx.beginPath(); ctx.ellipse(4, -2, 26, 29, 0, 0, Math.PI * 2); ctx.fill();

        // Glowing inner energy ring (Six Eyes / Sharingan / Super Saiyan intensity!)
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.78;
        ctx.beginPath(); ctx.arc(4, -2, 16, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;

        // Sharp Anime Eye Catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(-7, -11, 7, 4.5, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(14, 9, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Bold Tapered Upper Eyelash & Fierce Angled Brow!
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(-74, -4);
        ctx.quadraticCurveTo(-6, -42, 70, -14);
        ctx.lineTo(62, -4);
        ctx.quadraticCurveTo(-4, -28, -66, 2);
        ctx.closePath(); ctx.fill();

        // Lower lid accent
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-48, 19); ctx.quadraticCurveTo(10, 26, 52, 10); ctx.stroke();

        // Intense Furrowed Eyebrow
        ctx.fillStyle = hair;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-82, -40); ctx.lineTo(68, -24); ctx.lineTo(60, -13); ctx.lineTo(-78, -24);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Glowing Iris Aura Flare
        AC.VFX.drawGlow(ctx, 4, -2, 56, eyeCol, 0.52);
        ctx.restore();

        // Character Markings on Cut-In (Sukuna tattoos, Naruto whiskers, Tanjiro scar)
        if (charKey === 'sukuna') {
            ctx.fillStyle = '#181016';
            ctx.fillRect(-35, 34, 58, 7);
            ctx.fillRect(-20, 50, 38, 6);
        } else if (charKey === 'naruto') {
            ctx.strokeStyle = 'rgba(70,35,18,0.75)'; ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(-88, 38); ctx.lineTo(-28, 32);
            ctx.moveTo(-84, 56); ctx.lineTo(-26, 48);
            ctx.stroke();
        } else if (charKey === 'tanjiro') {
            ctx.fillStyle = '#9e192b';
            ctx.beginPath();
            ctx.moveTo(-125, -110); ctx.lineTo(-42, -110); ctx.lineTo(-68, -42); ctx.lineTo(-110, -56);
            ctx.closePath(); ctx.fill();
        }

        // Dynamic Sweeping High-Res Hair Locks Framing the Cut-In!
        ctx.fillStyle = hair;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-185, -115);
        ctx.lineTo(155, -115);
        ctx.lineTo(105, -42);
        ctx.lineTo(52, -74);
        ctx.lineTo(18, -22);
        ctx.lineTo(-14, -76);
        ctx.lineTo(-64, 18);
        ctx.lineTo(-96, -54);
        ctx.lineTo(-148, 86);
        ctx.lineTo(-185, 115);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy Hair Rim Highlight
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(-120, -96); ctx.lineTo(80, -96); ctx.lineTo(55, -78); ctx.lineTo(-105, -78);
        ctx.closePath(); ctx.fill();

        ctx.restore();
    }

    // --- LIVE ANIMATED 2.5D CHARACTER SELECT PEDESTAL ---
    function drawPreviewFighter(canvasEl, charKey, facing = 1, t = Date.now()) {
        if (!canvasEl) return;
        const c = canvasEl.getContext('2d');
        const w = canvasEl.width, h = canvasEl.height;
        c.clearRect(0, 0, w, h);

        if (!charKey || !AC.CHARACTERS[charKey]) {
            c.fillStyle = 'rgba(255,255,255,0.10)';
            c.font = 'italic 900 72px Impact, sans-serif';
            c.textAlign = 'center';
            c.fillText('?', w / 2, h / 2 + 24);
            return;
        }

        const d = AC.CHARACTERS[charKey];
        // Atmospheric volumetric pedestal spotlight
        const beam = c.createLinearGradient(w / 2, 0, w / 2, h);
        beam.addColorStop(0, 'rgba(0,0,0,0)');
        beam.addColorStop(1, shadeColor(d.projColor, 0.4));
        c.save();
        c.globalAlpha = 0.35;
        c.fillStyle = beam;
        c.fillRect(0, 0, w, h);
        c.restore();

        // 2.5D Glowing Pedestal Rings
        c.save();
        c.strokeStyle = d.projColor;
        c.lineWidth = 2.2;
        c.beginPath(); c.ellipse(w / 2, h - 18, 72, 13, 0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 0.4;
        c.beginPath(); c.ellipse(w / 2, h - 18, 92, 17, 0, 0, Math.PI * 2); c.stroke();
        c.restore();

        const mock = {
            charKey, data: d, width: 56, height: 136,
            isP1: facing === 1, velocity: { x: 0, y: 0 },
            onGround: true, groundShadowY: h - 18,
            isAttacking: false, isBlocking: false, isDashing: false,
            isShooting: false, isCastingSpecial: false, isKnockedDown: false,
            isBeamPushed: false, hitStunTimer: 0, vibrateTimer: 0, landSquash: 0,
            energy: 100, guard: 100, parryTimer: 0, isAwakened: false
        };

        c.save();
        c.translate(w / 2 - 28, h - 20 - 136);
        drawFighterSprite(c, mock, 0, 0, facing, 1, false, t);
        c.restore();
    }

    return {
        drawFighterSprite,
        drawPortrait,
        drawCutInFace,
        drawPreviewFighter,
        drawHeroShowcase
    };
})();
