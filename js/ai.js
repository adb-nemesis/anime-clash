/* ============================================================
   ANIME CLASH 2.0 — 4-TIER TACTICAL CPU AI & TRAINING DUMMY
   Combos, specials, anti-air, parry reads & beam clash mashing
   ============================================================ */

window.AC = window.AC || {};

AC.AI = (function () {
    let thinkTimer = 0;
    let desiredMove = 0;
    let clashMashTimer = 0;

    const PROFILES = {
        easy: {
            thinkMin: 24, thinkMax: 42,
            blockProb: 0.14, parryProb: 0.02,
            comboProb: 0.25, specialProb: 0.12, ultProb: 0.25,
            dashProb: 0.08, jumpProb: 0.12,
            clashMashInterval: 18
        },
        medium: {
            thinkMin: 10, thinkMax: 22,
            blockProb: 0.45, parryProb: 0.10,
            comboProb: 0.62, specialProb: 0.38, ultProb: 0.62,
            dashProb: 0.32, jumpProb: 0.26,
            clashMashInterval: 11
        },
        hard: {
            thinkMin: 4, thinkMax: 11,
            blockProb: 0.74, parryProb: 0.24,
            comboProb: 0.88, specialProb: 0.62, ultProb: 0.86,
            dashProb: 0.58, jumpProb: 0.36,
            clashMashInterval: 7
        },
        nightmare: {
            thinkMin: 1, thinkMax: 5,
            blockProb: 0.88, parryProb: 0.38,
            comboProb: 0.96, specialProb: 0.80, ultProb: 0.96,
            dashProb: 0.78, jumpProb: 0.46,
            clashMashInterval: 5
        }
    };

    function reset() {
        thinkTimer = 10;
        desiredMove = 0;
        clashMashTimer = 0;
    }

    function update(cpu, target, difficulty, trainingMode, trainingDummyState) {
        // Training Mode Dummy Overrides
        if (trainingMode) {
            if (trainingDummyState === 'dummy') {
                cpu.stopBlock();
                return 0;
            }
            if (trainingDummyState === 'guard') {
                cpu.facing = target.position.x >= cpu.position.x ? 1 : -1;
                cpu.startBlock();
                return 0;
            }
            // trainingDummyState === 'cpu' falls through to live Medium AI!
            difficulty = 'medium';
        }

        const p = PROFILES[difficulty] || PROFILES.medium;

        // 1. Interactive Beam Clash Mashing!
        if (AC.Projectiles.isClashActive()) {
            clashMashTimer--;
            if (clashMashTimer <= 0) {
                clashMashTimer = p.clashMashInterval + Math.floor(Math.random() * 4);
                AC.Projectiles.pushClash(false, 0.052);
            }
            return 0;
        }

        if (cpu.hitStunTimer > 0 || cpu.isKnockedDown || cpu.isShooting || target.health <= 0) {
            cpu.stopBlock();
            return 0;
        }

        const dx = (target.position.x + target.width / 2) - (cpu.position.x + cpu.width / 2);
        const dy = target.position.y - cpu.position.y;
        const absDist = Math.abs(dx);
        const dirToTarget = dx >= 0 ? 1 : -1;
        cpu.facing = dirToTarget;

        // Keep chaining 3-hit combo smoothly if currently landing hits!
        if (cpu.isAttacking && cpu.hasHit && (cpu.attackKind === 'combo1' || cpu.attackKind === 'combo2') && Math.random() < p.comboProb * 0.25) {
            cpu.attack(false, false);
            return 0;
        }

        // Lava hazard avoidance on Volcano Core
        if (cpu.position.x > 420 && cpu.position.x < 810 && cpu.position.y > 490 && cpu.onGround) {
            cpu.jump();
            return dirToTarget;
        }

        thinkTimer--;
        if (thinkTimer > 0) {
            return cpu.isBlocking ? 0 : desiredMove;
        }

        thinkTimer = p.thinkMin + Math.floor(Math.random() * (p.thinkMax - p.thinkMin + 1));
        cpu.stopBlock();
        desiredMove = 0;

        // 2. React to Opponent Firing Ultimate -> Clash or Block or Jump!
        if (target.isShooting || AC.Projectiles.hasActiveUltimates()) {
            if (cpu.energy >= AC.CONFIG.ULTIMATE_COST && Math.random() < p.ultProb) {
                cpu.fireUltimate();
                return 0;
            }
            if (Math.random() < p.blockProb) {
                cpu.startBlock();
                return 0;
            }
            if (Math.random() < p.jumpProb) {
                cpu.jump();
                return -dirToTarget;
            }
        }

        // 3. Fire Own Ultimate when lined up & ready
        if (cpu.energy >= AC.CONFIG.ULTIMATE_COST && absDist < 850 && Math.abs(dy) < 110 && Math.random() < p.ultProb * 0.55) {
            cpu.fireUltimate();
            return 0;
        }

        // 4. React to Incoming Close Melee (Block / Perfect Parry!)
        if (absDist < cpu.data.reach + 50 && (target.isAttacking || target.isCastingSpecial)) {
            const roll = Math.random();
            if (roll < p.parryProb) {
                cpu.parryCooldown = 0;
                cpu.startBlock();
                return 0;
            } else if (roll < p.blockProb) {
                cpu.startBlock();
                return 0;
            }
        }

        // 5. Close Range Combat (Combos, Launchers, Sweeps, Cross-ups)
        if (absDist < cpu.data.reach + 20) {
            if (target.isBlocking && Math.random() < p.dashProb) {
                // Cross-up dash or jump behind blocking player!
                if (Math.random() < 0.55) {
                    cpu.jump();
                    desiredMove = dirToTarget;
                } else {
                    cpu.dash(dirToTarget);
                }
                return desiredMove;
            }
            const r = Math.random();
            if (r < 0.16 && cpu.onGround && Math.random() < p.comboProb) {
                cpu.attack(true, false); // Uppercut Launcher!
            } else if (r < 0.30 && cpu.onGround) {
                cpu.attack(false, true); // Low Sweep!
            } else if (r < 0.45 && cpu.energy >= AC.CONFIG.SPECIAL_COST && Math.random() < p.specialProb) {
                cpu.useSpecial(target);
            } else {
                cpu.attack(false, false);
            }
            return 0;
        }

        // 6. Mid-Range Special Moves & Approach
        if (absDist < 520) {
            if (cpu.energy >= AC.CONFIG.SPECIAL_COST && Math.random() < p.specialProb * 0.55) {
                cpu.useSpecial(target);
                return 0;
            }
            if (dy < -80 && Math.random() < p.jumpProb) {
                cpu.jump();
            }
            if (Math.random() < p.dashProb * 0.5) {
                cpu.dash(dirToTarget);
            } else {
                desiredMove = dirToTarget;
            }
            return desiredMove;
        }

        // 7. Far Range Closing
        if (Math.random() < p.dashProb) {
            cpu.dash(dirToTarget);
        } else {
            desiredMove = dirToTarget;
        }
        return desiredMove;
    }

    return {
        reset,
        update
    };
})();
