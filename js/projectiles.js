/* ============================================================
   ANIME CLASH 2.0 — VOLUMETRIC 2.5D ULTIMATES, SPECIALS & CLASH
   Zero shadowBlur lag, real-time stage floor lighting & Mach rings
   ============================================================ */

window.AC = window.AC || {};

AC.Projectiles = (function () {
    const ultimates = [];
    const specials = [];
    let clash = null;

    function clear() {
        ultimates.length = 0;
        specials.length = 0;
        clash = null;
        if (AC.UI && AC.UI.hideClashHUD) AC.UI.hideClashHUD();
    }

    function registerLights() {
        ultimates.forEach(u => {
            const tipX = u.originX + u.dir * u.length;
            AC.VFX.addDynamicLight(u.originX, u.y, 175, u.data.projColor, 0.72);
            AC.VFX.addDynamicLight(tipX, u.y, 240, u.data.projColor, 0.92);
            if (u.length > 260) {
                AC.VFX.addDynamicLight((u.originX + tipX) / 2, u.y, 180, u.data.projColor, 0.55);
            }
        });
        specials.forEach(sp => {
            AC.VFX.addDynamicLight(sp.x, sp.y, 130, sp.color, 0.58);
        });
        if (clash) {
            AC.VFX.addDynamicLight(clash.x, clash.y, 320, '#ffef99', 1.0);
        }
    }

    function spawnUltimate(user) {
        const dir = user.facing;
        const originX = dir === 1 ? user.position.x + user.width + 14 : user.position.x - 14;
        const y = user.position.y + user.height * 0.36;
        ultimates.push({
            originX, y, dir,
            length: 48,
            owner: user,
            data: user.data,
            type: user.data.projType,
            rotation: 0,
            age: 0,
            hitDone: false,
            pushingTarget: null,
            isClashing: false,
            markedForDeletion: false,
            height: (user.data.projType === 'hollow' || user.data.projType === 'explosion') ? 160 : 114
        });
    }

    function spawnSpecial(opts) {
        specials.push({
            kind: opts.kind,
            x: opts.x, y: opts.y,
            vx: opts.vx || 0, vy: opts.vy || 0,
            dir: opts.dir,
            w: opts.w || 44, h: opts.h || 44,
            owner: opts.owner,
            color: opts.color || opts.owner.data.projColor,
            damage: opts.damage || 55,
            life: opts.life || 65,
            maxLife: opts.life || 65,
            hitTargets: new Set(),
            tickCooldown: 0,
            originX: opts.x,
            markedForDeletion: false
        });
    }

    function pushClash(isP1, amount = 0.058) {
        if (!clash) return;
        clash.balance += isP1 ? amount : -amount;
        clash.balance = Math.max(0.05, Math.min(0.95, clash.balance));
        AC.VFX.addShake(10);
        AC.Audio.playSFX('clash', clash.x);
        const col = isP1 ? clash.beamP1.data.projColor : clash.beamP2.data.projColor;
        for (let i = 0; i < 6; i++) {
            AC.VFX.spawnParticle({
                x: clash.x, y: clash.y,
                vx: (Math.random() - 0.5) * 28, vy: (Math.random() - 0.5) * 28,
                color: i % 2 === 0 ? '#ffffff' : col,
                size: 5, life: 14, shape: 'spark', bounceFloor: true
            });
        }
    }

    function checkRectHit(ax, ay, aw, ah, b) {
        return ax + aw >= b.position.x && ax <= b.position.x + b.width &&
            ay + ah >= b.position.y && ay <= b.position.y + b.height;
    }

    function update(p1, p2, currentMap) {
        // 1. LIVE INTERACTIVE BEAM CLASH
        if (clash) {
            clash.timer--;
            const minX = Math.min(clash.beamP1.originX, clash.beamP2.originX) + 70;
            const maxX = Math.max(clash.beamP1.originX, clash.beamP2.originX) - 70;
            const p1IsLeft = clash.beamP1.originX < clash.beamP2.originX;
            const frac = p1IsLeft ? clash.balance : (1 - clash.balance);
            clash.x = minX + (maxX - minX) * frac;
            clash.y = (clash.beamP1.y + clash.beamP2.y) / 2;

            clash.beamP1.length = Math.max(40, Math.abs(clash.x - clash.beamP1.originX));
            clash.beamP2.length = Math.max(40, Math.abs(clash.x - clash.beamP2.originX));
            clash.beamP1.age++;
            clash.beamP2.age++;

            AC.VFX.triggerSpeedlines('#ffffff', 0.5);
            if (clash.timer % 5 === 0) {
                AC.VFX.addShake(8);
                AC.VFX.spawnFloorRing(clash.x, AC.CONFIG.FLOOR_Y, '#ffffff', 165, 0.7);
                AC.VFX.spawnParticle({
                    x: clash.x, y: clash.y,
                    vx: (Math.random() - 0.5) * 32, vy: (Math.random() - 0.5) * 32,
                    color: Math.random() > 0.5 ? clash.beamP1.data.projColor : clash.beamP2.data.projColor,
                    size: 6, life: 16, shape: 'spark', bounceFloor: true
                });
            }

            if (AC.UI && AC.UI.updateClashHUD) AC.UI.updateClashHUD(clash.balance);

            if (clash.balance >= 0.88 || clash.balance <= 0.12 || clash.timer <= 0) {
                const diff = clash.balance - 0.5;
                if (Math.abs(diff) < 0.05) {
                    clash.beamP1.markedForDeletion = true;
                    clash.beamP2.markedForDeletion = true;
                    AC.VFX.spawnHitBurst(clash.x, clash.y, '#ffffff', 0, true);
                    AC.Audio.playSFX('explosion', clash.x);
                    p1.velocity.x = -p1.facing * 20; p1.velocity.y = -8;
                    p2.velocity.x = -p2.facing * 20; p2.velocity.y = -8;
                    if (AC.UI) AC.UI.showCallout(true, 'DOUBLE BREAK!');
                } else {
                    const p1Won = diff > 0;
                    const winBeam = p1Won ? clash.beamP1 : clash.beamP2;
                    const loseBeam = p1Won ? clash.beamP2 : clash.beamP1;
                    loseBeam.markedForDeletion = true;
                    winBeam.isClashing = false;
                    winBeam.clashOverpower = true;
                    AC.VFX.spawnHitBurst(clash.x, clash.y, winBeam.data.projColor, winBeam.dir, true);
                    AC.Audio.playSFX('explosion', clash.x);
                    if (AC.UI) AC.UI.showCallout(p1Won, 'CLASH OVERPOWER!');
                }
                clash = null;
                if (AC.UI && AC.UI.hideClashHUD) AC.UI.hideClashHUD();
            }
        }

        // 2. DETECT NEW BEAM CLASHES
        if (!clash && ultimates.length >= 2) {
            for (let i = 0; i < ultimates.length; i++) {
                for (let j = i + 1; j < ultimates.length; j++) {
                    const a = ultimates[i], b = ultimates[j];
                    if (a.owner === b.owner || a.isClashing || b.isClashing || a.markedForDeletion || b.markedForDeletion) continue;
                    if (a.dir !== b.dir && Math.abs(a.y - b.y) < 165) {
                        const tipA = a.originX + a.dir * a.length;
                        const tipB = b.originX + b.dir * b.length;
                        if ((a.dir === 1 && tipA >= tipB) || (a.dir === -1 && tipA <= tipB)) {
                            a.isClashing = true; b.isClashing = true;
                            const beamP1 = a.owner.isP1 ? a : b;
                            const beamP2 = a.owner.isP1 ? b : a;
                            const cx = (tipA + tipB) / 2;
                            const cy = (a.y + b.y) / 2;
                            clash = { beamP1, beamP2, balance: 0.5, timer: AC.CONFIG.CLASH_DURATION, maxTimer: AC.CONFIG.CLASH_DURATION, x: cx, y: cy };
                            AC.VFX.spawnHitBurst(cx, cy, '#ffffff', 0, true);
                            AC.Audio.playSFX('explosion', cx);
                            if (AC.UI && AC.UI.showClashHUD) AC.UI.showClashHUD();
                            break;
                        }
                    }
                }
            }
        }

        // 3. UPDATE ULTIMATES
        for (let i = ultimates.length - 1; i >= 0; i--) {
            const u = ultimates[i];
            if (u.markedForDeletion) {
                if (u.pushingTarget) u.pushingTarget.isBeamPushed = false;
                ultimates.splice(i, 1);
                continue;
            }
            if (u.isClashing) continue;

            u.age++;
            u.rotation += 0.34;
            const target = u.owner === p1 ? p2 : p1;

            if (!u.pushingTarget) {
                u.length += AC.CONFIG.BEAM_GROW_SPEED;
                const tipX = u.originX + u.dir * u.length;
                if (u.age % 2 === 0) {
                    AC.VFX.spawnParticle({
                        x: tipX, y: u.y + (Math.random() - 0.5) * 44,
                        vx: -u.dir * (5 + Math.random() * 9),
                        vy: (Math.random() - 0.5) * 10,
                        color: u.data.projColor,
                        size: 4.5 + Math.random() * 5,
                        life: 14, shape: 'spark', bounceFloor: true
                    });
                }

                const bx = u.dir === 1 ? u.originX : tipX;
                const bw = Math.max(20, u.length);
                const by = u.y - u.height / 2;

                if (target && !u.hitDone && checkRectHit(bx, by, bw, u.height, target)) {
                    const dmg = Math.round((u.clashOverpower ? 280 : 215) * u.owner.data.powerMult);
                    const result = target.takeHit({
                        damage: dmg, dir: u.dir, isHeavy: true, isUltimate: true,
                        sfx: u.type, color: u.data.projColor, attacker: u.owner
                    });
                    u.hitDone = true;
                    if (result === 'parried' || result === 'blocked') {
                        u.markedForDeletion = true;
                    } else {
                        u.owner.stats.ultsLanded++;
                        u.pushingTarget = target;
                        target.isBeamPushed = true;
                        target.beamPushDir = u.dir;
                        AC.VFX.triggerSpeedlines(u.data.projColor, 0.72);
                    }
                }

                if (u.length >= AC.CONFIG.BEAM_MAX_LENGTH || tipX < -160 || tipX > AC.CONFIG.WIDTH + 160) {
                    u.markedForDeletion = true;
                }
            } else {
                const t = u.pushingTarget;
                t.isBeamPushed = true;
                t.velocity.x = u.dir * 28;
                t.velocity.y = 0;
                t.position.x += t.velocity.x;
                u.length = Math.max(40, Math.abs((t.position.x + (u.dir === 1 ? 0 : t.width)) - u.originX));

                let hitWall = false;
                let side = u.dir === 1 ? 'right' : 'left';
                if (t.position.x <= 8) { t.position.x = 8; hitWall = true; side = 'left'; }
                else if (t.position.x + t.width >= AC.CONFIG.WIDTH - 8) { t.position.x = AC.CONFIG.WIDTH - 8 - t.width; hitWall = true; side = 'right'; }

                if (!hitWall && currentMap && currentMap.platforms) {
                    for (const plat of currentMap.platforms) {
                        if (t.position.y + t.height > plat.y && t.position.y < plat.y + 22) {
                            if (u.dir === 1 && t.position.x + t.width >= plat.x && t.position.x < plat.x + plat.w) {
                                t.position.x = plat.x - t.width; hitWall = true; break;
                            } else if (u.dir === -1 && t.position.x <= plat.x + plat.w && t.position.x + t.width > plat.x) {
                                t.position.x = plat.x + plat.w; hitWall = true; break;
                            }
                        }
                    }
                }

                if (hitWall) {
                    t.isBeamPushed = false;
                    t.takeHit({
                        damage: 75, dir: -u.dir, isHeavy: true, isHazard: true,
                        sfx: 'wall_splat', color: u.data.projColor, attacker: u.owner
                    });
                    t.velocity.x = -u.dir * 13;
                    t.velocity.y = -11;
                    AC.VFX.spawnWallCrater(t.position.x + t.width / 2, t.position.y + t.height / 2, side, u.data.projColor);
                    AC.VFX.spawnHitBurst(t.position.x + t.width / 2, t.position.y + t.height / 2, u.data.projColor, -u.dir, true);
                    u.pushingTarget = null;
                    u.markedForDeletion = true;
                }
            }
        }

        // 4. UPDATE SIGNATURE SPECIAL PROJECTILES
        for (let i = specials.length - 1; i >= 0; i--) {
            const sp = specials[i];
            sp.life--;
            const target = sp.owner === p1 ? p2 : p1;

            if (sp.kind === 'blue_orb') {
                sp.x += sp.vx;
                sp.vx *= 0.92;
                if (target) {
                    const tx = target.position.x + target.width / 2;
                    const ty = target.position.y + target.height / 2;
                    const dx = sp.x - tx, dy = sp.y - ty;
                    const dist = Math.hypot(dx, dy);
                    if (dist < 320 && dist > 18) {
                        target.velocity.x += (dx / dist) * 2.1;
                        target.velocity.y += (dy / dist) * 1.1;
                    }
                    if (sp.tickCooldown > 0) sp.tickCooldown--;
                    if (dist < 95 && sp.tickCooldown === 0) {
                        sp.tickCooldown = 14;
                        target.takeHit({ damage: 24, dir: sp.dir, isHeavy: sp.life < 16, sfx: 'magic', color: '#00ccff', attacker: sp.owner });
                    }
                }
                if (sp.life % 3 === 0) {
                    const ang = Math.random() * Math.PI * 2;
                    AC.VFX.spawnParticle({
                        x: sp.x + Math.cos(ang) * 70, y: sp.y + Math.sin(ang) * 70,
                        vx: -Math.cos(ang) * 5.5, vy: -Math.sin(ang) * 5.5,
                        color: '#33ccff', size: 4, life: 12, gravity: 0, shape: 'spark'
                    });
                }
            } else if (sp.kind === 'whip_lash') {
                const prog = 1 - sp.life / sp.maxLife;
                const reach = Math.sin(prog * Math.PI) * 350;
                const tipX = sp.owner.position.x + sp.owner.width / 2 + sp.dir * reach;
                sp.originX = sp.owner.position.x + sp.owner.width / 2;
                sp.x = tipX;
                sp.y = sp.owner.position.y + 46;
                if (target && !sp.hitTargets.has(target) && Math.abs(tipX - (target.position.x + target.width / 2)) < 60 && Math.abs(sp.y - (target.position.y + target.height / 2)) < 82) {
                    sp.hitTargets.add(target);
                    const res = target.takeHit({ damage: sp.damage, dir: -sp.dir, isHeavy: false, sfx: 'whip', color: '#ff1a3c', attacker: sp.owner });
                    if (res === 'hit') { target.velocity.x = -sp.dir * 20; target.velocity.y = -8; }
                }
            } else {
                sp.x += sp.vx;
                sp.y += sp.vy;
                if (sp.life % 2 === 0) {
                    AC.VFX.spawnParticle({
                        x: sp.x, y: sp.y,
                        vx: -sp.vx * 0.25 + (Math.random() - 0.5) * 3,
                        vy: (Math.random() - 0.5) * 3,
                        color: sp.color, size: 4.5, life: 10, gravity: 0, shape: 'spark'
                    });
                }
                if (target && !sp.hitTargets.has(target) && checkRectHit(sp.x - sp.w / 2, sp.y - sp.h / 2, sp.w, sp.h, target)) {
                    sp.hitTargets.add(target);
                    target.takeHit({
                        damage: sp.damage, dir: sp.dir,
                        isHeavy: sp.kind === 'air_force' || sp.kind === 'dismantle',
                        sfx: sp.kind === 'dismantle' ? 'sword' : (sp.kind === 'air_force' ? 'wind' : 'hit'),
                        color: sp.color, attacker: sp.owner
                    });
                    if (sp.kind === 'clone') AC.VFX.spawnDust(sp.x, sp.y, 12, 0);
                    sp.markedForDeletion = true;
                }
            }

            if (sp.life <= 0 || sp.x < -120 || sp.x > AC.CONFIG.WIDTH + 120 || sp.markedForDeletion) {
                if (sp.kind === 'clone' && sp.life <= 0) AC.VFX.spawnDust(sp.x, sp.y, 10, 0);
                specials.splice(i, 1);
            }
        }
    }

    function draw(ctx) {
        const t = Date.now();

        // --- 1. SPECIAL PROJECTILES (Zero shadowBlur!) ---
        specials.forEach(sp => {
            ctx.save();
            if (sp.kind === 'ki_orb') {
                AC.VFX.drawGlow(ctx, sp.x, sp.y, 38, sp.color, 0.95);
            } else if (sp.kind === 'clone') {
                // Dashing Athletic Shadow Clone Silhouette
                const mock = {
                    charKey: 'naruto', data: AC.CHARACTERS.naruto, width: 56, height: 136,
                    isP1: sp.owner.isP1, velocity: { x: sp.vx, y: 0 }, onGround: true,
                    groundShadowY: AC.CONFIG.FLOOR_Y, isAttacking: true, attackKind: 'combo3',
                    attackFrames: 8, attackMaxFrames: 16, isBlocking: false, isDashing: true,
                    isShooting: false, isCastingSpecial: false, isKnockedDown: false, isBeamPushed: false,
                    hitStunTimer: 0, vibrateTimer: 0, landSquash: 0, energy: 0, guard: 100, parryTimer: 0, isAwakened: false
                };
                AC.Renderer.drawFighterSprite(ctx, mock, sp.x - 28, sp.y - 68, sp.dir, 0.78, false, t);
                AC.VFX.drawGlow(ctx, sp.x + sp.dir * 26, sp.y - 10, 34, '#00d4ff', 0.8);
            } else if (sp.kind === 'dismantle') {
                AC.VFX.drawGlow(ctx, sp.x, sp.y, 64, '#ff1a3c', 0.72);
                ctx.globalCompositeOperation = 'lighter';
                ctx.translate(sp.x, sp.y); ctx.scale(sp.dir, 1);
                ctx.fillStyle = '#ff1a3c';
                ctx.beginPath(); ctx.ellipse(0, 0, 20, 68, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-14, 0); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.ellipse(4, 0, 8, 48, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
            } else if (sp.kind === 'blue_orb') {
                const pulse = 36 + Math.sin(t * 0.03) * 8;
                AC.VFX.drawGlow(ctx, sp.x, sp.y, pulse * 2.3, '#00b4ff', 0.9);
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = '#ccf4ff'; ctx.lineWidth = 2.8;
                ctx.beginPath(); ctx.arc(sp.x, sp.y, pulse * 1.15, t * 0.012, t * 0.012 + Math.PI * 1.35); ctx.stroke();
            } else if (sp.kind === 'air_force') {
                AC.VFX.drawGlow(ctx, sp.x, sp.y, 58, '#44ffbb', 0.7);
                ctx.globalCompositeOperation = 'lighter';
                ctx.translate(sp.x, sp.y); ctx.scale(sp.dir, 1);
                ctx.strokeStyle = '#55ffbb'; ctx.lineWidth = 9;
                ctx.beginPath(); ctx.arc(-10, 0, 44, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
                ctx.beginPath(); ctx.arc(-2, 0, 34, -Math.PI * 0.38, Math.PI * 0.38); ctx.stroke();
            } else if (sp.kind === 'whip_lash') {
                ctx.strokeStyle = '#ff143c'; ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.moveTo(sp.originX, sp.y);
                ctx.quadraticCurveTo((sp.originX + sp.x) / 2, sp.y + Math.sin(t * 0.04) * 34, sp.x, sp.y);
                ctx.stroke();
                AC.VFX.drawGlow(ctx, sp.x, sp.y, 26, '#ff143c', 0.9);
            }
            ctx.restore();
        });

        // --- 2. VOLUMETRIC MULTI-LAYERED ULTIMATES (Zero shadowBlur!) ---
        ultimates.forEach(u => {
            ctx.save();
            const startX = u.originX;
            const tipX = u.originX + u.dir * u.length;
            const drawX = u.dir === 1 ? startX : tipX;
            const len = Math.max(12, u.length);
            const cy = u.y;
            const col = u.data.projColor;

            // Pre-baked bloom halos at origin & tip
            AC.VFX.drawGlow(ctx, startX, cy, 88, col, 0.85);
            AC.VFX.drawGlow(ctx, tipX, cy, 130, col, 0.95);

            ctx.globalCompositeOperation = 'lighter';

            if (u.type === 'beam') {
                const bh = 64 + Math.sin(t * 0.045) * 7;
                // Soft wide atmospheric sheath
                ctx.fillStyle = col; ctx.globalAlpha = 0.28;
                ctx.fillRect(drawX, cy - bh * 0.85, len, bh * 1.7);
                // Core plasma cylinder
                ctx.globalAlpha = 0.85;
                ctx.fillRect(drawX, cy - bh / 2, len, bh);
                // Incandescent white center
                ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 1;
                ctx.fillRect(drawX, cy - bh * 0.22, len, bh * 0.44);
                // Dual counter-rotating helix ribbons!
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
                const steps = Math.max(8, Math.floor(len / 26));
                for (let h = 0; h < 2; h++) {
                    ctx.beginPath();
                    for (let s = 0; s <= steps; s++) {
                        const sx = startX + u.dir * (len * s / steps);
                        const sy = cy + Math.sin(s * 0.85 - t * 0.025 + h * Math.PI) * (bh * 0.52);
                        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
                    }
                    ctx.stroke();
                }
                // Perspective 3D Mach shockwave rings along the beam shaft!
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.72;
                for (let d = 70; d < len - 30; d += 120) {
                    const rx = startX + u.dir * d;
                    ctx.beginPath(); ctx.ellipse(rx, cy, 12, bh * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
                }
            } else if (u.type === 'shuriken') {
                ctx.fillStyle = 'rgba(0, 212, 255, 0.24)'; ctx.fillRect(drawX, cy - 26, len, 52);
                ctx.save(); ctx.translate(tipX, cy); ctx.rotate(u.rotation * 1.5);
                ctx.fillStyle = '#d4f9ff';
                for (let b = 0; b < 4; b++) {
                    ctx.rotate(Math.PI / 2);
                    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(38, -56, 12, -112); ctx.lineTo(-22, -78); ctx.closePath(); ctx.fill();
                }
                ctx.fillStyle = '#00d4ff'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            } else if (u.type === 'fire') {
                const gTrail = ctx.createLinearGradient(startX, cy, tipX, cy);
                gTrail.addColorStop(0, 'rgba(255, 50, 0, 0.04)'); gTrail.addColorStop(1, 'rgba(255, 110, 0, 0.65)');
                ctx.fillStyle = gTrail; ctx.fillRect(drawX, cy - 38, len, 76);
                AC.VFX.drawGlow(ctx, tipX, cy, 115 + Math.sin(t * 0.04) * 12, '#ff6600', 1);
            } else if (u.type === 'water') {
                for (let w = -1; w <= 1; w++) {
                    ctx.strokeStyle = w === 0 ? '#dff7ff' : '#0088ff';
                    ctx.lineWidth = w === 0 ? 11 : 22;
                    ctx.beginPath();
                    const segs = 18;
                    for (let s = 0; s <= segs; s++) {
                        const sx = startX + (tipX - startX) * (s / segs);
                        const sy = cy + Math.sin(s * 0.85 - t * 0.018 + w) * 26 + w * 10;
                        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
                    }
                    ctx.stroke();
                }
                ctx.save(); ctx.translate(tipX, cy); ctx.scale(u.dir, 1);
                ctx.fillStyle = '#00aaff';
                ctx.beginPath(); ctx.moveTo(-36, -34); ctx.lineTo(44, -18); ctx.lineTo(54, 4); ctx.lineTo(36, 26); ctx.lineTo(-32, 34); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(16, -8, 7, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            } else if (u.type === 'slash') {
                ctx.fillStyle = 'rgba(0, 255, 102, 0.22)'; ctx.fillRect(drawX, cy - 32, len, 64);
                ctx.save(); ctx.translate(tipX, cy); ctx.scale(u.dir, 1);
                [-24, 0, 24].forEach((ox, idx) => {
                    ctx.fillStyle = idx === 1 ? '#ffffff' : '#00ff66';
                    ctx.beginPath(); ctx.ellipse(ox, 0, 30, 122 - Math.abs(ox), 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(ox - 26, 0); ctx.closePath(); ctx.fill();
                });
                ctx.restore();
            } else if (u.type === 'hollow') {
                ctx.fillStyle = 'rgba(130, 0, 255, 0.28)'; ctx.fillRect(drawX, cy - 46, len, 92);
                AC.VFX.drawGlow(ctx, tipX, cy, 140, '#a822ff', 0.95);
                ctx.save(); ctx.translate(tipX, cy);
                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#070010'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = '#f0ccff'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
                for (let k = 0; k < 6; k++) {
                    const a = u.rotation + (k * Math.PI) / 3;
                    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 115, Math.sin(a) * 115); ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44); ctx.stroke();
                }
                ctx.restore();
            } else if (u.type === 'cleave') {
                ctx.fillStyle = 'rgba(255, 25, 60, 0.25)'; ctx.fillRect(drawX, cy - 34, len, 68);
                ctx.save(); ctx.translate(tipX, cy);
                for (let k = 0; k < 5; k++) {
                    ctx.save(); ctx.rotate(u.rotation * (k % 2 ? 1 : -1) + k * 0.62);
                    ctx.fillStyle = k % 2 === 0 ? '#ff1a3c' : '#ffffff';
                    ctx.fillRect(-7, -112, 11, 224);
                    ctx.restore();
                }
                ctx.restore();
            } else if (u.type === 'whip') {
                ctx.globalCompositeOperation = 'source-over';
                [-20, 0, 20].forEach((oy, idx) => {
                    ctx.strokeStyle = idx === 1 ? '#ff2a4d' : '#8c0018';
                    ctx.lineWidth = idx === 1 ? 12 : 8;
                    ctx.beginPath();
                    const segs = 14;
                    for (let s = 0; s <= segs; s++) {
                        const sx = startX + (tipX - startX) * (s / segs);
                        const sy = cy + oy + Math.sin(s * 1.1 - t * 0.02 + idx * 2) * 18;
                        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
                    }
                    ctx.stroke();
                });
            } else if (u.type === 'fist') {
                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#ebb882'; ctx.strokeStyle = '#07080f'; ctx.lineWidth = 2.5;
                ctx.fillRect(drawX, cy - 26, len, 14); ctx.strokeRect(drawX, cy - 26, len, 14);
                ctx.fillRect(drawX, cy + 12, len, 14); ctx.strokeRect(drawX, cy + 12, len, 14);
                ctx.fillStyle = '#1e1424';
                ctx.beginPath(); ctx.arc(tipX, cy - 18, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.arc(tipX, cy + 18, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.strokeStyle = '#ff2244'; ctx.lineWidth = 3.5;
                ctx.beginPath(); ctx.arc(tipX, cy - 18, 36, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.arc(tipX, cy + 18, 36, 0, Math.PI * 2); ctx.stroke();
            } else if (u.type === 'smash') {
                ctx.fillStyle = 'rgba(170, 255, 225, 0.72)';
                ctx.beginPath();
                ctx.moveTo(startX, cy - 14); ctx.lineTo(tipX, cy - 80);
                ctx.lineTo(tipX + u.dir * 28, cy); ctx.lineTo(tipX, cy + 80); ctx.lineTo(startX, cy + 14);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#33ffaa'; ctx.lineWidth = 6; ctx.stroke();
            } else {
                ctx.fillStyle = 'rgba(255, 130, 0, 0.34)'; ctx.fillRect(drawX, cy - 38, len, 76);
                AC.VFX.drawGlow(ctx, tipX, cy, 130 + Math.sin(t * 0.06) * 18, '#ff6600', 1);
            }
            ctx.restore();
        });

        // --- 3. LIVE BEAM CLASH VOLUMETRIC CORE ---
        if (clash) {
            const r = 68 + Math.sin(t * 0.04) * 14;
            AC.VFX.drawGlow(ctx, clash.x, clash.y, r * 2.5, clash.balance > 0.5 ? clash.beamP1.data.projColor : clash.beamP2.data.projColor, 1);
            AC.VFX.drawGlow(ctx, clash.x, clash.y, r * 1.4, '#ffffff', 0.95);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
            for (let k = 0; k < 6; k++) {
                const a = (t * 0.016) + k * 1.05;
                ctx.beginPath();
                ctx.moveTo(clash.x, clash.y);
                ctx.lineTo(clash.x + Math.cos(a) * 98, clash.y + Math.sin(a) * 98);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    return {
        clear,
        registerLights,
        spawnUltimate,
        spawnSpecial,
        pushClash,
        update,
        draw,
        isClashActive: () => !!clash,
        hasActiveUltimates: () => ultimates.length > 0,
        getUltimates: () => ultimates,
        getSpecials: () => specials
    };
})();
