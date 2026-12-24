/* ============================================================
   ANIME CLASH 2.0 — FLUID 60HZ GAME LOOP (ZERO HIT HANG!)
   Smooth time-dilation, 2.5D lighting pass & foreground parallax
   ============================================================ */

window.AC = window.AC || {};

AC.Game = (function () {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    let controls = AC.loadControls();
    const heldKeys = new Set();
    let p1LastHoriz = 0;
    let p2LastHoriz = 0;

    // Match & Round State
    let config = null;
    let player1 = null;
    let player2 = null;
    let currentMap = null;

    let roundNum = 1;
    let roundsToWin = 2;
    let p1Wins = 0;
    let p2Wins = 0;
    let timeLeft = 99;
    let secondFrameCounter = 0;

    let matchActive = false;
    let roundFightable = false;
    let roundEnding = false;
    let roundEndDelay = 0;
    let isPaused = false;

    let trainingDummyState = 'dummy';
    let introTimers = [];

    // Fixed-60Hz Accumulator Loop State
    let rafId = null;
    let lastFrameTime = 0;
    let accumulator = 0;
    let slowMoAccum = 0;

    function clearIntroTimers() {
        introTimers.forEach(id => clearTimeout(id));
        introTimers = [];
    }

    function stopMatch() {
        clearIntroTimers();
        matchActive = false;
        roundFightable = false;
        roundEnding = false;
        isPaused = false;
        heldKeys.clear();
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        AC.Audio.stopBGM();
        AC.VFX.clear();
        AC.Projectiles.clear();
        AC.UI.hideAnnouncer();
        AC.UI.hideClashHUD();
    }

    function startMatch(cfg) {
        stopMatch();
        config = cfg;
        currentMap = AC.MAPS[cfg.mapKey];
        AC.Stages.initStage(cfg.mapKey);

        roundNum = 1;
        roundsToWin = Math.ceil(cfg.bestOf / 2);
        p1Wins = 0;
        p2Wins = 0;
        trainingDummyState = 'dummy';

        player1 = new AC.Fighter({ x: 250, y: 200, charKey: cfg.p1Key, facing: 1, isP1: true });
        player2 = new AC.Fighter({ x: 960, y: 200, charKey: cfg.p2Key, facing: -1, isP1: false });

        matchActive = true;
        startRound(true);

        lastFrameTime = performance.now();
        accumulator = 0;
        rafId = requestAnimationFrame(loop);
    }

    function startRound(isFirstRound) {
        clearIntroTimers();
        AC.VFX.clear();
        AC.Projectiles.clear();
        AC.AI.reset();

        player1.resetRound(250, 300, 1, isFirstRound);
        player2.resetRound(960, 300, -1, isFirstRound);

        if (config.mode === 'training') {
            player1.energy = 100;
            player2.energy = 100;
        }

        timeLeft = config.time;
        secondFrameCounter = 0;
        roundEnding = false;
        roundEndDelay = 0;
        roundFightable = false;

        const isFinalRound = roundsToWin > 1 && p1Wins === roundsToWin - 1 && p2Wins === roundsToWin - 1;
        AC.Audio.setIntensity(isFinalRound);
        AC.UI.setupRoundHUD(player1, player2, roundNum, roundsToWin, p1Wins, p2Wins, timeLeft);

        if (config.mode === 'training') {
            roundFightable = true;
            AC.UI.showAnnouncer('TRAINING!', '#ffbe0b', 96);
            AC.Audio.playSFX('fight');
            AC.Audio.startBattleBGM();
            introTimers.push(setTimeout(() => AC.UI.hideAnnouncer(), 900));
            return;
        }

        const label = isFinalRound ? 'FINAL ROUND' : `ROUND ${roundNum}`;
        AC.UI.showAnnouncer(label, '#ffbe0b', 102);
        AC.Audio.playSFX('announce');

        introTimers.push(setTimeout(() => {
            AC.UI.showAnnouncer('3', '#ffffff', 148);
            AC.Audio.playSFX('announce');
        }, 800));

        introTimers.push(setTimeout(() => {
            AC.UI.showAnnouncer('2', '#ffffff', 148);
            AC.Audio.playSFX('announce');
        }, 1450));

        introTimers.push(setTimeout(() => {
            AC.UI.showAnnouncer('1', '#00f0ff', 148);
            AC.Audio.playSFX('announce');
        }, 2100));

        introTimers.push(setTimeout(() => {
            AC.UI.showAnnouncer('ENGAGE!', '#ff1a66', 132);
            AC.Audio.playSFX('fight');
            roundFightable = true;
            AC.Audio.startBattleBGM();
        }, 2750));

        introTimers.push(setTimeout(() => {
            AC.UI.hideAnnouncer();
        }, 3400));
    }

    function resetTrainingStage() {
        if (!config || config.mode !== 'training') return;
        AC.VFX.clear();
        AC.Projectiles.clear();
        player1.resetRound(300, 300, 1, false);
        player2.resetRound(910, 300, -1, false);
        player1.energy = 100;
        player2.energy = 100;
    }

    function setTrainingDummyState(st) {
        trainingDummyState = st;
    }

    function togglePause(forceState) {
        if (!matchActive || roundEnding) return;
        const next = typeof forceState === 'boolean' ? forceState : !isPaused;
        if (next === isPaused) return;
        isPaused = next;
        document.getElementById('pause-overlay').style.display = isPaused ? 'flex' : 'none';
        AC.Audio.playSFX('ui_click');
        if (isPaused) {
            heldKeys.clear();
            AC.Audio.stopBGM();
        } else if (roundFightable) {
            AC.Audio.startBattleBGM();
        }
    }

    function triggerRoundEnd(reason) {
        if (roundEnding) return;
        roundEnding = true;
        roundFightable = false;
        roundEndDelay = 110;

        if (reason === 'ko') {
            const loser = player1.health <= 0 ? player1 : player2;
            AC.Audio.playSFX('ko', loser.position.x);
            AC.VFX.triggerDramaticKO(loser.position.x + loser.width / 2, loser.position.y + 60, loser === player1 ? player2.data.projColor : player1.data.projColor);
            AC.UI.showAnnouncer('K.O.!', '#ff1a66', 160);
        } else {
            AC.Audio.playSFX('ko');
            AC.UI.showAnnouncer('TIME UP!', '#ffbe0b', 124);
        }

        if (player1.health > player2.health) p1Wins++;
        else if (player2.health > player1.health) p2Wins++;
    }

    function finishRoundTransition() {
        AC.UI.hideAnnouncer();
        if (p1Wins >= roundsToWin || p2Wins >= roundsToWin) {
            matchActive = false;
            AC.Audio.stopBGM();
            AC.Audio.playSFX('victory');
            const p1Won = p1Wins > p2Wins;
            const winnerName = p1Won ? player1.data.name.toUpperCase() : player2.data.name.toUpperCase();
            const label = p1Wins === p2Wins ? 'DRAW MATCH' : `${winnerName} WINS!`;
            const sub = (p1Won && player1.health === AC.CONFIG.MAX_HEALTH) || (!p1Won && player2.health === AC.CONFIG.MAX_HEALTH)
                ? 'PERFECT VICTORY'
                : (p1Wins === roundsToWin && p2Wins === roundsToWin - 1 && roundsToWin > 1 ? 'DRAMATIC COMEBACK' : 'DRAMATIC VICTORY');
            AC.UI.showResultScreen(label, sub, player1, player2);
        } else {
            roundNum++;
            startRound(false);
        }
    }

    function getMoveAxis(leftKey, rightKey, lastDir) {
        const l = heldKeys.has(leftKey);
        const r = heldKeys.has(rightKey);
        if (l && r) return lastDir || 1;
        if (l) return -1;
        if (r) return 1;
        return 0;
    }

    // --- FLUID 60HZ SIMULATION STEP (NEVER HANGS ON HITS!) ---
    function fixedStep() {
        if (!matchActive || isPaused) return;

        AC.Stages.updateAmbient();
        AC.VFX.updateCamera(player1, player2);

        // Ultimate Cut-In keeps VFX & particles alive while announcing technique
        if (AC.VFX.hasCutIn()) {
            AC.VFX.updateWorldVFX();
            const releasedFighter = AC.VFX.tickCutIn();
            if (releasedFighter) {
                releasedFighter.releaseUltimateProjectile();
            }
            return;
        }

        // Always update World VFX at full 60Hz so sparks/particles stay silky smooth!
        AC.VFX.updateWorldVFX();

        // Smooth Time-Dilation (for Parries, Heavy Finishers, Dramatic KO)
        const slowMo = AC.VFX.getSlowMoFactor();
        if (slowMo < 1) {
            slowMoAccum += slowMo;
            if (slowMoAccum < 1) {
                if (roundEnding) {
                    roundEndDelay--;
                    if (roundEndDelay <= 0) finishRoundTransition();
                }
                return;
            }
            slowMoAccum -= 1;
        }

        let p1Move = 0, p1Up = false, p1Down = false;
        let p2Move = 0, p2Up = false, p2Down = false;

        if (roundFightable) {
            p1Move = getMoveAxis(controls.p1.left, controls.p1.right, p1LastHoriz);
            p1Up = heldKeys.has(controls.p1.jump);
            p1Down = heldKeys.has(controls.p1.block);

            if (config.mode === 'pvp') {
                p2Move = getMoveAxis(controls.p2.left, controls.p2.right, p2LastHoriz);
                p2Up = heldKeys.has(controls.p2.jump);
                p2Down = heldKeys.has(controls.p2.block);
            } else {
                p2Move = AC.AI.update(player2, player1, config.difficulty, config.mode === 'training', trainingDummyState);
            }
        }

        player1.update(player2, currentMap, p1Move, p1Up, p1Down);
        player2.update(player1, currentMap, p2Move, p2Up, p2Down);
        AC.Projectiles.update(player1, player2, currentMap);

        // Training Mode Auto-Recovery
        if (config.mode === 'training') {
            if (player1.comboTimer === 0 && player2.hitStunTimer === 0 && !player2.isKnockedDown) {
                if (player2.health < AC.CONFIG.MAX_HEALTH) player2.health = Math.min(AC.CONFIG.MAX_HEALTH, player2.health + 24);
            }
            if (player2.comboTimer === 0 && player1.hitStunTimer === 0) {
                if (player1.health < AC.CONFIG.MAX_HEALTH) player1.health = Math.min(AC.CONFIG.MAX_HEALTH, player1.health + 24);
            }
            if (!player1.isShooting && !player1.isCastingSpecial) player1.addEnergy(0.75);
            if (!player2.isShooting && !player2.isCastingSpecial) player2.addEnergy(0.75);
        } else if (roundFightable) {
            if (player1.health <= 0 || player2.health <= 0) {
                triggerRoundEnd('ko');
            } else {
                secondFrameCounter++;
                if (secondFrameCounter >= 60) {
                    secondFrameCounter = 0;
                    if (timeLeft > 0) timeLeft--;
                    if (timeLeft <= 0) triggerRoundEnd('timeout');
                }
            }
        }

        if (roundEnding) {
            roundEndDelay--;
            if (roundEndDelay <= 0) finishRoundTransition();
        }

        AC.UI.updateBattleHUD(player1, player2, timeLeft);
    }

    function render() {
        const t = Date.now();
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Collect dynamic lights from awakened fighters, projectiles & clashes
        AC.VFX.clearDynamicLights();
        [player1, player2].forEach(f => {
            if (f.isAwakened || f.energy >= 100 || f.isShooting) {
                AC.VFX.addDynamicLight(f.position.x + f.width / 2, f.position.y + f.height * 0.6, 150, f.data.auraColor || f.data.projColor, 0.55);
            }
        });
        AC.Projectiles.registerLights();

        ctx.save();
        AC.VFX.applyCameraTransform(ctx);

        // 1. 2.5D Multi-Layer Parallax Stage & Perspective Floor Plane
        AC.Stages.drawStage(ctx, config.mapKey, AC.VFX.camera.x, t, { p1: player1, p2: player2 });

        // 2. Real-Time Dynamic Floor Lighting & 2.5D Ground Shock Rings
        AC.VFX.drawFloorLighting(ctx);

        // 3. Persistent Wall/Floor Impact Craters
        AC.VFX.drawCraters(ctx);

        // 4. Sculpted 2.5D Cel-Shaded Fighters
        player1.draw(ctx, t);
        player2.draw(ctx, t);

        // 5. Volumetric Multi-Layered Ultimates, Special Projectiles & Clash Core
        AC.Projectiles.draw(ctx);

        // 6. Sakuga World VFX (Tapered Slashes, Ripples, Particles, Hit Sparks, Damage Numbers)
        AC.VFX.drawWorldVFX(ctx);

        // 7. Ambient Weather & 2.5D Foreground Depth Framing Silhouettes
        AC.Stages.drawAmbientOverlay(ctx, AC.VFX.camera.x);

        ctx.restore();

        // 8. Cinematic Post-Processing (Vignette, Speedlines, Impact Flash, Letterbox, Ultimate Cut-In)
        AC.VFX.drawScreenOverlays(ctx);
    }

    function loop(now) {
        if (!matchActive) return;
        rafId = requestAnimationFrame(loop);

        const dt = Math.min(50, now - lastFrameTime);
        lastFrameTime = now;
        accumulator += dt;

        while (accumulator >= AC.CONFIG.FIXED_DT) {
            fixedStep();
            accumulator -= AC.CONFIG.FIXED_DT;
        }
        render();
    }

    // --- GLOBAL KEYBOARD INPUT ---
    function normalizeKey(e) {
        return e.key === ' ' ? ' ' : (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    }

    window.addEventListener('keydown', (e) => {
        if (AC.UI.handleControlRemapKey(e)) return;

        const key = normalizeKey(e);
        if (key === 'Escape') {
            if (document.getElementById('controls-modal').style.display === 'flex') return;
            togglePause();
            return;
        }
        if (key === 'm' && !matchActive) {
            const muted = AC.Audio.toggleMute();
            document.getElementById('mute-btn').textContent = muted ? '🔇' : '🔊';
            return;
        }

        if (!matchActive || isPaused) return;
        if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();

        heldKeys.add(key);
        if (e.repeat) return;

        if (key === 'm') {
            const muted = AC.Audio.toggleMute();
            document.getElementById('mute-btn').textContent = muted ? '🔇' : '🔊';
            return;
        }

        if (key === controls.p1.left) p1LastHoriz = -1;
        if (key === controls.p1.right) p1LastHoriz = 1;

        if (roundFightable) {
            if (key === controls.p1.jump) player1.jump();
            if (key === controls.p1.block) player1.startBlock();
            if (key === controls.p1.attack) player1.attack(heldKeys.has(controls.p1.jump), heldKeys.has(controls.p1.block));
            if (key === controls.p1.special) player1.useSpecial(player2);
            if (key === controls.p1.dash) player1.dash(getMoveAxis(controls.p1.left, controls.p1.right, p1LastHoriz));
            if (key === controls.p1.ultimate) player1.fireUltimate();

            if (config.mode === 'pvp') {
                if (key === controls.p2.left) p2LastHoriz = -1;
                if (key === controls.p2.right) p2LastHoriz = 1;
                if (key === controls.p2.jump) player2.jump();
                if (key === controls.p2.block) player2.startBlock();
                if (key === controls.p2.attack) player2.attack(heldKeys.has(controls.p2.jump), heldKeys.has(controls.p2.block));
                if (key === controls.p2.special) player2.useSpecial(player1);
                if (key === controls.p2.dash) player2.dash(getMoveAxis(controls.p2.left, controls.p2.right, p2LastHoriz));
                if (key === controls.p2.ultimate) player2.fireUltimate();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        if (AC.UI.isListeningKey()) return;
        const key = normalizeKey(e);
        heldKeys.delete(key);

        if (!player1 || !player2) return;
        if (key === controls.p1.block) player1.stopBlock();
        if (key === controls.p1.jump) player1.isJumpHeld = false;
        if (config && config.mode === 'pvp') {
            if (key === controls.p2.block) player2.stopBlock();
            if (key === controls.p2.jump) player2.isJumpHeld = false;
        }
    });

    window.addEventListener('blur', () => {
        heldKeys.clear();
        if (player1) player1.stopBlock();
        if (player2) player2.stopBlock();
    });

    window.addEventListener('DOMContentLoaded', () => {
        AC.UI.init();
    });

    return {
        controls,
        startMatch,
        stopMatch,
        togglePause,
        resetTrainingStage,
        setTrainingDummyState,
        getState: () => ({ matchActive, roundFightable, roundNum, p1Wins, p2Wins, timeLeft, p1: player1, p2: player2, config })
    };
})();
