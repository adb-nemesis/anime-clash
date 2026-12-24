/* ============================================================
   ANIME CLASH 2.0 — DEEP FIGHTING ENGINE & 12 CHARACTER SPECIALS
   3-hit combos, directional moves, parries, guard crush, awakening
   ============================================================ */

window.AC = window.AC || {};

AC.Fighter = class Fighter {
    constructor({ x, y, charKey, facing, isP1 }) {
        this.position = { x, y };
        this.velocity = { x: 0, y: 0 };
        this.width = 56;
        this.height = 136;
        this.charKey = charKey;
        this.data = AC.CHARACTERS[charKey];
        this.facing = facing;
        this.isP1 = isP1;

        this.resetRound(x, y, facing, true);
        this.stats = { maxCombo: 0, parries: 0, specialsUsed: 0, ultsLanded: 0, damageDealt: 0 };
    }

    resetRound(x, y, facing, resetEnergy = false) {
        this.position = { x, y };
        this.velocity = { x: 0, y: 0 };
        this.facing = facing;

        this.health = AC.CONFIG.MAX_HEALTH;
        if (resetEnergy) this.energy = 0;
        this.guard = AC.CONFIG.MAX_GUARD;
        this.guardBrokenTimer = 0;

        this.onGround = false;
        this.wasInAir = false;
        this.groundShadowY = AC.CONFIG.FLOOR_Y;
        this.jumps = 0;
        this.isJumpHeld = false;
        this.canAirDash = true;

        this.isDashing = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.trailHistory = [];

        // Combat & Combo State
        this.isAttacking = false;
        this.attackKind = 'combo1'; // 'combo1' | 'combo2' | 'combo3' | 'up' | 'down' | 'air'
        this.attackFrames = 0;
        this.attackMaxFrames = 14;
        this.hasHit = false;
        this.comboStep = 0;
        this.comboWindow = 0;
        this.canDashCancel = false;

        // Special & Ultimate State
        this.isCastingSpecial = false;
        this.specialTimer = 0;
        this.specialCooldown = 0;
        this.specialSubHits = 0;
        this.isShooting = false;
        this.shootAnimTimer = 0;

        // Defense & Parry State
        this.isBlocking = false;
        this.parryTimer = 0;
        this.parryCooldown = 0;

        // Hitstun, Knockdown & Juice
        this.hitStunTimer = 0;
        this.hitFlashTimer = 0;
        this.vibrateTimer = 0;
        this.landSquash = 0;
        this.isKnockedDown = false;
        this.knockdownTimer = 0;
        this.tumbleRotation = 0;
        this.isBeamPushed = false;
        this.beamPushDir = 1;

        this.comboCount = 0;
        this.comboDamage = 0;
        this.comboTimer = 0;
        this.isAwakened = false;

        // 6-frame Input Buffer for responsive combos!
        this.bufferedAction = null;
        this.bufferTimer = 0;
        this.lastMoveDir = 0;
    }

    bufferInput(action) {
        this.bufferedAction = action;
        this.bufferTimer = 8;
    }

    addEnergy(amount) {
        this.energy = Math.max(0, Math.min(AC.CONFIG.ULTIMATE_COST, this.energy + amount));
    }

    getMoveSpeed() {
        return AC.CONFIG.BASE_MOVE_SPEED * this.data.speedMult * (this.isAwakened ? 1.08 : 1.0);
    }

    getDamageScale() {
        return this.data.powerMult * (this.isAwakened ? 1.12 : 1.0);
    }

    startBlock() {
        if (this.guardBrokenTimer > 0 || this.isKnockedDown || this.hitStunTimer > 0 || this.isAttacking || this.isShooting) return;
        if (!this.isBlocking) {
            this.isBlocking = true;
            if (this.parryCooldown <= 0) {
                this.parryTimer = AC.CONFIG.PARRY_WINDOW;
                this.parryCooldown = 22;
            }
        }
    }

    stopBlock() {
        this.isBlocking = false;
        this.parryTimer = 0;
    }

    jump() {
        if (this.hitStunTimer > 0 || this.isShooting || this.isCastingSpecial || this.isBlocking || this.isKnockedDown) {
            this.bufferInput('jump');
            return;
        }
        if (this.jumps < 2) {
            const isDouble = this.jumps === 1;
            this.velocity.y = isDouble ? AC.CONFIG.DOUBLE_JUMP_POWER : AC.CONFIG.JUMP_POWER;
            this.jumps++;
            this.isJumpHeld = true;
            this.isAttacking = false;
            this.onGround = false;
            AC.Audio.playSFX('jump', this.position.x);
            AC.VFX.spawnDust(this.position.x + this.width / 2, this.position.y + this.height, isDouble ? 8 : 5, 0);
            if (isDouble) {
                AC.VFX.spawnHitBurst(this.position.x + this.width / 2, this.position.y + this.height, '#ffffff', 0, false, false);
            }
        }
    }

    dash(dirOverride = 0) {
        if (this.dashCooldown > 0 || this.hitStunTimer > 0 || this.isShooting || this.isBlocking || this.isKnockedDown) return;
        if (this.isAttacking && !this.canDashCancel) return;
        if (!this.onGround && !this.canAirDash) return;

        if (dirOverride !== 0) this.facing = dirOverride;
        this.isAttacking = false;
        this.canDashCancel = false;
        this.isDashing = true;
        this.dashTimer = AC.CONFIG.DASH_DURATION;
        this.dashCooldown = AC.CONFIG.DASH_COOLDOWN;
        if (!this.onGround) this.canAirDash = false;

        AC.Audio.playSFX('dash', this.position.x);
        AC.VFX.triggerSpeedlines(this.data.projColor, 0.38);
        AC.VFX.spawnDust(this.position.x + this.width / 2, this.position.y + this.height, 7, -this.facing);
    }

    attack(upHeld = false, downHeld = false) {
        // If inside a Beam Clash, Attack mashes the clash meter!
        if (AC.Projectiles.isClashActive()) {
            AC.Projectiles.pushClash(this.isP1);
            return;
        }

        if (this.hitStunTimer > 0 || this.isShooting || this.isCastingSpecial || this.isKnockedDown || this.guardBrokenTimer > 0) {
            this.bufferInput({ type: 'attack', upHeld, downHeld });
            return;
        }

        // Allow smooth 3-hit combo cancel once previous hit connects or nears end!
        if (this.isAttacking) {
            const canChain = (this.hasHit || this.attackFrames <= 5) && (this.attackKind === 'combo1' || this.attackKind === 'combo2');
            if (!canChain) {
                this.bufferInput({ type: 'attack', upHeld, downHeld });
                return;
            }
        }

        this.isBlocking = false;
        this.isDashing = false;
        this.canDashCancel = false;

        // Choose Attack Type
        let kind = 'combo1';
        let dur = 14;
        if (!this.onGround) {
            kind = 'air';
            dur = 16;
            if (downHeld) this.velocity.y = Math.max(this.velocity.y, 12); // Meteor dive!
        } else if (upHeld) {
            kind = 'up';
            dur = 19;
            this.velocity.y = -7.5;
            this.onGround = false;
        } else if (downHeld) {
            kind = 'down';
            dur = 17;
            this.velocity.x = this.facing * 12;
        } else if (this.comboWindow > 0 && this.comboStep === 1) {
            kind = 'combo2';
            dur = 15;
            this.comboStep = 2;
            this.velocity.x = this.facing * 7;
        } else if (this.comboWindow > 0 && this.comboStep === 2) {
            kind = 'combo3';
            dur = 21;
            this.comboStep = 0;
            this.velocity.x = this.facing * 13;
        } else {
            kind = 'combo1';
            dur = 13;
            this.comboStep = 1;
            this.velocity.x = this.facing * 4.5;
        }

        this.isAttacking = true;
        this.attackKind = kind;
        this.attackFrames = dur;
        this.attackMaxFrames = dur;
        this.hasHit = false;
        this.comboWindow = 28;

        // Swing SFX + Melee Elemental Smear Arc!
        const isBlade = this.data.weapon === 'sword' || this.data.weapon === 'claw';
        AC.Audio.playSFX(isBlade ? 'sword_swing' : 'swing', this.position.x);

        const style = this.charKey === 'tanjiro' ? 'water'
            : (this.data.weapon === 'claw' ? 'claw'
                : (this.data.weapon === 'sword' ? 'blade' : 'ki'));

        AC.VFX.spawnSlashArc({
            x: this.position.x + this.width / 2 + this.facing * 24,
            y: this.position.y + (kind === 'up' ? 32 : kind === 'down' ? 110 : 56),
            facing: this.facing,
            radius: Math.min(110, this.data.reach * 0.72),
            startAngle: kind === 'up' ? 0.8 : (kind === 'combo2' ? 1.1 : -1.2),
            endAngle: kind === 'up' ? -1.4 : (kind === 'combo2' ? -1.0 : 1.05),
            color: this.data.projColor,
            thickness: kind === 'combo3' || kind === 'up' ? 30 : 20,
            style
        });
    }

    useSpecial(opponent) {
        if (AC.Projectiles.isClashActive()) {
            AC.Projectiles.pushClash(this.isP1);
            return;
        }
        if (this.specialCooldown > 0 || this.energy < AC.CONFIG.SPECIAL_COST) return;
        if (this.hitStunTimer > 0 || this.isShooting || this.isCastingSpecial || this.isKnockedDown || this.guardBrokenTimer > 0) return;

        this.energy -= AC.CONFIG.SPECIAL_COST;
        this.isBlocking = false;
        this.isAttacking = false;
        this.isDashing = false;
        this.isCastingSpecial = true;
        this.specialTimer = 20;
        this.specialCooldown = 38;
        this.specialSubHits = 0;
        this.stats.specialsUsed++;

        const st = this.data.specialType;
        const cx = this.position.x + this.width / 2;
        const cy = this.position.y + 52;
        const dmgBase = Math.round(62 * this.getDamageScale());

        if (AC.UI) AC.UI.showCallout(this.isP1, this.data.specialName.toUpperCase() + '!');

        if (st === 'blink_strike') {
            // Goku: Instant Transmission behind opponent!
            AC.Audio.playSFX('vanish', cx);
            AC.VFX.spawnHitBurst(cx, cy, '#00f0ff', this.facing, false);
            if (opponent) {
                const behindX = opponent.position.x - opponent.facing * 72;
                this.position.x = Math.max(20, Math.min(AC.CONFIG.WIDTH - this.width - 20, behindX));
                this.position.y = Math.min(AC.CONFIG.FLOOR_Y - this.height, opponent.position.y);
                this.facing = opponent.position.x >= this.position.x ? 1 : -1;
                AC.VFX.spawnHitBurst(this.position.x + this.width / 2, this.position.y + 50, '#ffffff', this.facing, false);
                opponent.takeHit({ damage: dmgBase, dir: this.facing, isHeavy: true, sfx: 'heavy_punch', color: this.data.projColor, attacker: this });
            }
        } else if (st === 'ki_volley') {
            // Vegeta: Galick Barrage (3 staggered golden ki blasts)
            AC.Audio.playSFX('beam', cx);
            [-26, 0, 26].forEach((oy, idx) => {
                AC.Projectiles.spawnSpecial({
                    kind: 'ki_orb', x: cx + this.facing * (34 + idx * 24), y: cy + oy,
                    vx: this.facing * (18 + idx * 2), vy: oy * 0.04,
                    dir: this.facing, w: 34, h: 34, owner: this, color: '#ffcc00',
                    damage: Math.round(28 * this.getDamageScale()), life: 55
                });
            });
        } else if (st === 'clone_rush') {
            // Naruto: Shadow Clone Rush
            AC.Audio.playSFX('vanish', cx);
            AC.VFX.spawnDust(cx + this.facing * 26, cy + 20, 12, this.facing);
            AC.Projectiles.spawnSpecial({
                kind: 'clone', x: cx + this.facing * 32, y: cy + 12,
                vx: this.facing * 17, vy: 0, dir: this.facing, w: 56, h: 110,
                owner: this, color: '#ff8800', damage: dmgBase, life: 45
            });
        } else if (st === 'chidori') {
            // Sasuke: Chidori Lightning Lunge!
            AC.Audio.playSFX('electric', cx);
            this.velocity.x = this.facing * 32;
            this.velocity.y = 0;
            this.specialTimer = 18;
            this.specialSubHits = 1; // Active hitbox during lunge
            AC.VFX.triggerSpeedlines('#66d9ff', 0.65);
        } else if (st === 'gatling') {
            // Luffy: Gum-Gum Gatling rapid multi-hit barrage!
            AC.Audio.playSFX('punch', cx);
            this.specialTimer = 26;
            this.specialSubHits = 5;
        } else if (st === 'onigiri') {
            // Zoro: Onigiri Flash Cross-Slash pass-through!
            AC.Audio.playSFX('sword', cx);
            this.velocity.x = this.facing * 34;
            this.velocity.y = 0;
            this.specialTimer = 16;
            this.specialSubHits = 1;
            AC.VFX.triggerSpeedlines('#00ff66', 0.65);
            AC.VFX.spawnSlashArc({ x: cx + this.facing * 40, y: cy, facing: this.facing, radius: 115, color: '#00ff66', thickness: 32, style: 'blade' });
        } else if (st === 'water_wheel') {
            // Tanjiro: Rising Spinning Water Wheel!
            AC.Audio.playSFX('water', cx);
            this.velocity.x = this.facing * 15;
            this.velocity.y = -15.5;
            this.onGround = false;
            this.specialTimer = 22;
            this.specialSubHits = 2;
            AC.VFX.spawnSlashArc({ x: cx, y: cy, facing: this.facing, radius: 95, startAngle: 0, endAngle: Math.PI * 1.85, color: '#00aaff', thickness: 28, style: 'water' });
        } else if (st === 'whip_pull') {
            // Muzan: Long-Range Blood Whip Yank
            AC.Audio.playSFX('whip', cx);
            AC.Projectiles.spawnSpecial({
                kind: 'whip_lash', x: cx, y: cy, vx: 0, vy: 0, dir: this.facing,
                owner: this, color: '#ff1a3c', damage: Math.round(52 * this.getDamageScale()), life: 22
            });
        } else if (st === 'blue_pull') {
            // Gojo: Lapse Blue Gravitational Singularity
            AC.Audio.playSFX('magic', cx);
            AC.Projectiles.spawnSpecial({
                kind: 'blue_orb', x: cx + this.facing * 60, y: cy - 12,
                vx: this.facing * 13, vy: 0, dir: this.facing,
                owner: this, color: '#00ccff', damage: 24, life: 70
            });
        } else if (st === 'dismantle') {
            // Sukuna: Fast Flying Dismantle Slash Wave
            AC.Audio.playSFX('sword', cx);
            AC.Projectiles.spawnSpecial({
                kind: 'dismantle', x: cx + this.facing * 35, y: cy,
                vx: this.facing * 24, vy: 0, dir: this.facing, w: 50, h: 120,
                owner: this, color: '#ff1a3c', damage: Math.round(68 * this.getDamageScale()), life: 45
            });
        } else if (st === 'air_force') {
            // Deku: Compressed Air Force Shockwave
            AC.Audio.playSFX('wind', cx);
            AC.Projectiles.spawnSpecial({
                kind: 'air_force', x: cx + this.facing * 42, y: cy,
                vx: this.facing * 22, vy: 0, dir: this.facing, w: 66, h: 90,
                owner: this, color: '#44ffbb', damage: Math.round(64 * this.getDamageScale()), life: 42
            });
        } else if (st === 'blast_rush') {
            // Bakugo: Nitro-Propelled Explosive Dive Strike!
            AC.Audio.playSFX('explosion', cx);
            this.velocity.x = this.facing * 28;
            this.velocity.y = -7;
            this.onGround = false;
            this.specialTimer = 20;
            this.specialSubHits = 1;
            AC.VFX.spawnHitBurst(cx - this.facing * 24, cy + 16, '#ff8800', -this.facing, false);
        }
    }

    fireUltimate() {
        if (AC.Projectiles.isClashActive()) {
            AC.Projectiles.pushClash(this.isP1);
            return;
        }
        if (this.energy < AC.CONFIG.ULTIMATE_COST) return;
        if (this.isShooting || this.isKnockedDown || this.hitStunTimer > 0 || this.guardBrokenTimer > 0) return;

        this.energy = 0;
        this.isAttacking = false;
        this.isBlocking = false;
        this.isDashing = false;
        this.isCastingSpecial = false;
        this.isShooting = true;
        this.shootAnimTimer = 26;
        this.velocity.x = 0;
        this.velocity.y = 0;

        AC.Audio.playSFX('cutin', this.position.x);
        AC.VFX.triggerCutIn(this);
    }

    releaseUltimateProjectile() {
        AC.Audio.playSFX(this.data.projType, this.position.x);
        AC.VFX.addShake(28);
        AC.VFX.triggerImpactFrame(this.position.x + this.width / 2, this.position.y + 60, this.data.projColor, 3);
        AC.Projectiles.spawnUltimate(this);
    }

    getAttackHitbox() {
        const reach = this.data.reach + (this.attackKind === 'combo3' ? 24 : (this.attackKind === 'down' ? 20 : 0));
        const yOff = this.attackKind === 'up' ? -24 : (this.attackKind === 'down' ? 76 : 26);
        const h = this.attackKind === 'up' ? 115 : (this.attackKind === 'down' ? 62 : 78);
        return {
            x: this.facing === 1 ? this.position.x + 28 : this.position.x + this.width - 28 - reach,
            y: this.position.y + yOff,
            w: reach,
            h
        };
    }

    takeHit({ damage, dir, isHeavy = false, isUltimate = false, isHazard = false, isLauncher = false, isSpike = false, sfx = 'hit', color = '#ffdd40', attacker = null }) {
        const hitX = this.position.x + this.width / 2;
        const hitY = this.position.y + this.height * 0.4;

        // 1. PERFECT PARRY (Just-Guard)!
        if (!isHazard && this.isBlocking && this.parryTimer > 0 && dir !== this.facing) {
            this.parryTimer = 0;
            this.guard = Math.min(AC.CONFIG.MAX_GUARD, this.guard + 28);
            this.addEnergy(25);
            this.stats.parries++;
            AC.Audio.playSFX('parry', hitX);
            AC.VFX.spawnBlockEffect(hitX, hitY, true);
            AC.VFX.spawnDamageNumber(hitX, hitY - 24, 'PARRY!', '#ffdf40', true);
            if (attacker && !isUltimate) {
                attacker.hitStunTimer = 26;
                attacker.isAttacking = false;
                attacker.isCastingSpecial = false;
                attacker.velocity.x = -dir * 12;
            }
            if (AC.UI) AC.UI.showCallout(this.isP1, 'PERFECT PARRY!');
            return 'parried';
        }

        // 2. REGULAR GUARD (facing attacker)
        if (!isHazard && this.isBlocking && this.guardBrokenTimer === 0 && dir !== this.facing) {
            const chip = Math.max(2, Math.round(damage * 0.12));
            const guardDrain = isUltimate ? 48 : (isHeavy ? 28 : 12);
            this.guard -= guardDrain;
            this.health = Math.max(1, this.health - chip); // Chip never KOs on normal hits except ult
            if (isUltimate && this.health <= chip) this.health = 0;
            this.velocity.x = dir * (isHeavy ? 14 : 7);
            this.addEnergy(6);

            if (this.guard <= 0) {
                // GUARD CRUSH!
                this.guard = 0;
                this.isBlocking = false;
                this.guardBrokenTimer = 46;
                this.hitStunTimer = 38;
                AC.Audio.playSFX('guard_break', hitX);
                AC.VFX.spawnHitBurst(hitX, hitY, '#ff2244', dir, true);
                AC.VFX.spawnDamageNumber(hitX, hitY - 24, 'GUARD CRUSH!', '#ff2255', true);
                AC.VFX.triggerSlowMo(0.32, 9);
                if (AC.UI) AC.UI.showCallout(!this.isP1, 'GUARD CRUSH!');
                return 'guard_broken';
            }

            AC.Audio.playSFX('block', hitX);
            AC.VFX.spawnBlockEffect(hitX, hitY, false);
            return 'blocked';
        }

        // 3. CLEAN HIT! (Cross-up behind guard also deals COUNTER!)
        const isCounter = !isHazard && (this.isAttacking || this.isCastingSpecial || (this.isBlocking && dir === this.facing));
        if (this.isBlocking && dir === this.facing) {
            this.isBlocking = false;
            if (AC.UI && attacker) AC.UI.showCallout(attacker.isP1, 'CROSS-UP!');
        } else if (isCounter && attacker && AC.UI) {
            AC.UI.showCallout(attacker.isP1, 'COUNTER!');
        }

        // Combo scaling so long combos feel rewarding without instant-touch-of-death
        let scaled = damage * (isCounter ? 1.15 : 1.0);
        if (attacker && attacker.comboCount > 1 && !isUltimate) {
            scaled *= Math.max(0.32, Math.pow(0.87, attacker.comboCount - 1));
        }
        const finalDmg = Math.max(5, Math.round(scaled));

        this.health = Math.max(0, this.health - finalDmg);
        this.hitStunTimer = isHeavy ? 22 : (isLauncher ? 26 : 13);
        this.hitFlashTimer = 6;
        this.vibrateTimer = isHeavy ? 12 : 6;
        this.isAttacking = false;
        this.isCastingSpecial = false;
        this.isShooting = false;
        this.isDashing = false;
        this.addEnergy(isUltimate ? 16 : 9);

        // Knockback Physics
        if (isLauncher) {
            this.velocity.x = dir * 6;
            this.velocity.y = -17.2;
            this.onGround = false;
        } else if (isSpike) {
            this.velocity.x = dir * 10;
            this.velocity.y = 18;
            this.isKnockedDown = true;
            this.knockdownTimer = 26;
        } else if (isHeavy) {
            this.velocity.x = dir * 22;
            this.velocity.y = -10.5;
            this.onGround = false;
            this.isKnockedDown = true;
            this.knockdownTimer = 28;
            this.tumbleRotation = 0;
        } else {
            this.velocity.x = dir * 8.5;
            this.velocity.y = this.onGround ? -3.5 : -6.5;
        }

        // Awakening trigger check (< 30% HP!)
        if (!this.isAwakened && this.health > 0 && this.health <= AC.CONFIG.MAX_HEALTH * AC.CONFIG.AWAKENED_HP_RATIO) {
            this.isAwakened = true;
            AC.Audio.playSFX('charge', hitX);
            AC.Audio.setIntensity(true);
            AC.VFX.spawnHitBurst(hitX, hitY, this.data.auraColor, 0, true);
            if (AC.UI) AC.UI.showCallout(this.isP1, 'AWAKENED!');
        }

        // Update Attacker Combo & Stats
        if (attacker && !isHazard) {
            attacker.comboCount++;
            attacker.comboDamage += finalDmg;
            attacker.comboTimer = AC.CONFIG.COMBO_TIMEOUT;
            attacker.stats.damageDealt += finalDmg;
            if (attacker.comboCount > attacker.stats.maxCombo) attacker.stats.maxCombo = attacker.comboCount;
            if (!isUltimate) attacker.addEnergy(isHeavy ? 14 : 11);
            attacker.canDashCancel = true;
        }

        // Audio + Sakuga VFX! (Zero hit-freeze hang — fluid 60fps impacts!)
        const isSlash = attacker && (attacker.data.weapon === 'sword' || attacker.data.weapon === 'claw') && !isUltimate;
        AC.Audio.playSFX(sfx || (isHeavy ? 'heavy_hit' : 'hit'), hitX);
        AC.VFX.spawnHitBurst(hitX, hitY, isHazard ? '#ff4400' : color, dir, isHeavy || isUltimate, isSlash);
        AC.VFX.spawnDamageNumber(hitX, hitY - 18, `-${finalDmg}`, isCounter ? '#ffdf40' : (isHeavy || isUltimate ? color : '#ffffff'), isHeavy || isUltimate || isCounter);

        return 'hit';
    }

    update(opponent, currentMap, moveInput, upHeld, downHeld) {
        // Cooldowns & Timers
        if (this.dashCooldown > 0) this.dashCooldown--;
        if (this.specialCooldown > 0) this.specialCooldown--;
        if (this.parryTimer > 0) this.parryTimer--;
        if (this.parryCooldown > 0) this.parryCooldown--;
        if (this.hitStunTimer > 0) this.hitStunTimer--;
        if (this.hitFlashTimer > 0) this.hitFlashTimer--;
        if (this.vibrateTimer > 0) this.vibrateTimer--;
        if (this.comboWindow > 0) this.comboWindow--;
        if (this.shootAnimTimer > 0) {
            this.shootAnimTimer--;
            if (this.shootAnimTimer === 0) this.isShooting = false;
        }

        if (this.guardBrokenTimer > 0) {
            this.guardBrokenTimer--;
            if (this.guardBrokenTimer === 0) this.guard = AC.CONFIG.MAX_GUARD * 0.6;
        } else if (!this.isBlocking && this.guard < AC.CONFIG.MAX_GUARD) {
            this.guard = Math.min(AC.CONFIG.MAX_GUARD, this.guard + AC.CONFIG.GUARD_REGEN);
        }

        if (this.comboTimer > 0) {
            this.comboTimer--;
            if (this.comboTimer === 0) {
                this.comboCount = 0;
                this.comboDamage = 0;
            }
        }

        // Consume Buffered Input as soon as actionable!
        if (this.bufferTimer > 0) {
            this.bufferTimer--;
            if (this.hitStunTimer === 0 && !this.isKnockedDown && !this.isShooting && !this.isCastingSpecial && !this.isAttacking && this.bufferedAction) {
                const act = this.bufferedAction;
                this.bufferedAction = null;
                this.bufferTimer = 0;
                if (act === 'jump') this.jump();
                else if (act && act.type === 'attack') this.attack(act.upHeld, act.downHeld);
            }
        }

        // Movement Input
        const canMove = this.hitStunTimer === 0 && !this.isShooting && !this.isBlocking && !this.isDashing && !this.isKnockedDown && !this.isCastingSpecial && !this.isBeamPushed;
        if (canMove && !this.isAttacking && moveInput !== 0) {
            const spd = this.getMoveSpeed();
            this.velocity.x += (moveInput * spd - this.velocity.x) * 0.44;
            this.facing = moveInput > 0 ? 1 : -1;
        } else if (this.isBlocking) {
            this.velocity.x *= 0.65;
        }

        // Dash Motion & Afterimages
        if (this.isDashing) {
            this.velocity.x = this.facing * AC.CONFIG.DASH_SPEED;
            this.velocity.y = 0;
            this.trailHistory.push({ x: this.position.x, y: this.position.y, facing: this.facing });
            if (this.trailHistory.length > 6) this.trailHistory.shift();
            this.dashTimer--;
            if (this.dashTimer <= 0) {
                this.isDashing = false;
                this.velocity.x *= 0.45;
            }
        } else if (this.isCastingSpecial && (this.data.specialType === 'chidori' || this.data.specialType === 'onigiri' || this.data.specialType === 'blast_rush')) {
            this.trailHistory.push({ x: this.position.x, y: this.position.y, facing: this.facing });
            if (this.trailHistory.length > 6) this.trailHistory.shift();
        } else if (this.trailHistory.length > 0) {
            this.trailHistory.shift();
        }

        // Active Melee Special Hit Checks (Chidori, Onigiri, Gatling, Water Wheel, Blast Rush)
        if (this.isCastingSpecial) {
            this.specialTimer--;
            const st = this.data.specialType;
            if (opponent && this.specialSubHits > 0) {
                const dist = Math.hypot((this.position.x - opponent.position.x), (this.position.y - opponent.position.y));
                if (st === 'gatling' && this.specialTimer % 4 === 0) {
                    const reach = 155;
                    const inFront = (this.facing === 1 && opponent.position.x >= this.position.x - 10 && opponent.position.x - this.position.x <= reach) ||
                        (this.facing === -1 && opponent.position.x <= this.position.x + 10 && this.position.x - opponent.position.x <= reach);
                    AC.VFX.spawnSlashArc({
                        x: this.position.x + this.width / 2 + this.facing * 50,
                        y: this.position.y + 30 + Math.random() * 60,
                        facing: this.facing, radius: 55, color: '#ffbb77', thickness: 18, style: 'ki'
                    });
                    AC.Audio.playSFX('punch', this.position.x);
                    if (inFront && Math.abs(opponent.position.y - this.position.y) < 95) {
                        this.specialSubHits--;
                        opponent.takeHit({
                            damage: Math.round(18 * this.getDamageScale()),
                            dir: this.facing,
                            isHeavy: this.specialSubHits === 0,
                            sfx: this.specialSubHits === 0 ? 'heavy_punch' : 'punch',
                            color: '#ffaa55',
                            attacker: this
                        });
                    }
                } else if ((st === 'chidori' || st === 'onigiri' || st === 'blast_rush' || st === 'water_wheel') && dist < 115) {
                    this.specialSubHits--;
                    opponent.takeHit({
                        damage: Math.round((st === 'water_wheel' ? 38 : 74) * this.getDamageScale()),
                        dir: this.facing,
                        isHeavy: st !== 'water_wheel',
                        isLauncher: st === 'water_wheel',
                        sfx: st === 'chidori' ? 'electric' : (st === 'onigiri' ? 'sword' : (st === 'blast_rush' ? 'explosion' : 'water')),
                        color: this.data.projColor,
                        attacker: this
                    });
                }
            }
            if (this.specialTimer <= 0) this.isCastingSpecial = false;
        }

        // Active Melee Attack Hit Detection
        if (this.isAttacking) {
            this.attackFrames--;
            const prog = 1 - this.attackFrames / this.attackMaxFrames;
            if (!this.hasHit && opponent && prog >= 0.28 && prog <= 0.62) {
                const hb = this.getAttackHitbox();
                if (hb.x + hb.w >= opponent.position.x && hb.x <= opponent.position.x + opponent.width &&
                    hb.y + hb.h >= opponent.position.y && hb.y <= opponent.position.y + opponent.height) {
                    this.hasHit = true;
                    const isCombo3 = this.attackKind === 'combo3';
                    const isUp = this.attackKind === 'up';
                    const isDown = this.attackKind === 'down';
                    const isAirSpike = this.attackKind === 'air' && downHeld && !opponent.onGround;
                    const baseDmg = isCombo3 ? 42 : (isUp ? 30 : (isDown ? 26 : (this.attackKind === 'combo2' ? 25 : 20)));
                    opponent.takeHit({
                        damage: Math.round(baseDmg * this.getDamageScale()),
                        dir: this.facing,
                        isHeavy: isCombo3 || isDown,
                        isLauncher: isUp,
                        isSpike: isAirSpike,
                        sfx: isCombo3 ? 'heavy_punch' : this.data.meleeSfx,
                        color: this.data.projColor,
                        attacker: this
                    });
                }
            }
            if (this.attackFrames <= 0) this.isAttacking = false;
        }

        // Apply Physics (unless frozen by Beam Push)
        if (!this.isBeamPushed) {
            this.position.x += this.velocity.x;
            this.position.y += this.velocity.y;
        }

        // Floor & Platform Collisions
        let grounded = false;
        let shadowY = AC.CONFIG.FLOOR_Y;

        if (currentMap && currentMap.platforms) {
            for (const plat of currentMap.platforms) {
                const withinX = this.position.x + this.width > plat.x + 6 && this.position.x < plat.x + plat.w - 6;
                if (withinX && this.position.y + this.height <= plat.y + 8 && plat.y < shadowY) {
                    shadowY = plat.y;
                }
                if (withinX && !downHeld && this.velocity.y >= 0 &&
                    this.position.y + this.height - this.velocity.y <= plat.y + 8 &&
                    this.position.y + this.height >= plat.y) {
                    this.position.y = plat.y - this.height;
                    this.velocity.y = 0;
                    grounded = true;
                }
            }
        }

        if (this.position.y + this.height >= AC.CONFIG.FLOOR_Y) {
            this.position.y = AC.CONFIG.FLOOR_Y - this.height;
            this.velocity.y = 0;
            grounded = true;
            shadowY = AC.CONFIG.FLOOR_Y;
        }

        this.groundShadowY = shadowY;
        this.onGround = grounded;

        // Hazard Checks (Volcano Core Lava)
        if (currentMap && currentMap.hazards) {
            for (const haz of currentMap.hazards) {
                if (this.position.y + this.height >= haz.y && this.position.x + this.width > haz.x && this.position.x < haz.x + haz.w) {
                    if (this.hitStunTimer === 0 && this.health > 0) {
                        this.takeHit({
                            damage: 24,
                            dir: this.position.x > AC.CONFIG.WIDTH / 2 ? 1 : -1,
                            isHeavy: false,
                            isHazard: true,
                            sfx: 'fire',
                            color: '#ff4800'
                        });
                        this.velocity.y = -15.5;
                    }
                }
            }
        }

        if (grounded) {
            this.jumps = 0;
            this.canAirDash = true;
            if (!this.isDashing && !this.isCastingSpecial) this.velocity.x *= 0.74;
            if (this.wasInAir) {
                this.landSquash = 1.0;
                AC.VFX.spawnDust(this.position.x + this.width / 2, this.position.y + this.height, 6, 0);
                // Ground-Bounce on heavy knockdown slam!
                if (this.isKnockedDown && (Math.abs(this.velocity.x) > 5 || this.knockdownTimer > 12)) {
                    this.velocity.y = -8.5;
                    this.velocity.x *= 0.55;
                    this.onGround = false;
                    AC.Audio.playSFX('heavy_punch', this.position.x);
                    AC.VFX.spawnWallCrater(this.position.x + this.width / 2, AC.CONFIG.FLOOR_Y, 'floor', '#ffaa44');
                    AC.VFX.addShake(11);
                } else {
                    AC.Audio.playSFX('land', this.position.x);
                }
            }
            this.wasInAir = false;
        } else {
            this.wasInAir = true;
            if (!this.isDashing && !this.isShooting) {
                this.velocity.y = Math.min(AC.CONFIG.TERMINAL_VELOCITY, this.velocity.y + AC.CONFIG.GRAVITY);
                this.velocity.x *= 0.96;
                if (!this.isJumpHeld && this.velocity.y < -4) this.velocity.y *= 0.84;
            }
        }

        // Knockdown Recovery
        if (this.isKnockedDown) {
            this.tumbleRotation += this.facing * 0.26;
            this.knockdownTimer--;
            if (this.knockdownTimer <= 0 && grounded) {
                this.isKnockedDown = false;
                this.tumbleRotation = 0;
            }
        }

        if (this.landSquash > 0) {
            this.landSquash *= 0.74;
            if (this.landSquash < 0.04) this.landSquash = 0;
        }

        // Arena Boundary Wall-Bounce!
        if (this.position.x < 10) {
            this.position.x = 10;
            if (Math.abs(this.velocity.x) > 12 && this.hitStunTimer > 0) {
                this.velocity.x = Math.abs(this.velocity.x) * 0.58;
                this.velocity.y = -8;
                AC.Audio.playSFX('wall_splat', 10);
                AC.VFX.spawnWallCrater(10, this.position.y + 60, 'left', '#ffffff');
                AC.VFX.addShake(15);
            }
        } else if (this.position.x + this.width > AC.CONFIG.WIDTH - 10) {
            this.position.x = AC.CONFIG.WIDTH - 10 - this.width;
            if (Math.abs(this.velocity.x) > 12 && this.hitStunTimer > 0) {
                this.velocity.x = -Math.abs(this.velocity.x) * 0.58;
                this.velocity.y = -8;
                AC.Audio.playSFX('wall_splat', AC.CONFIG.WIDTH - 10);
                AC.VFX.spawnWallCrater(AC.CONFIG.WIDTH - 10, this.position.y + 60, 'right', '#ffffff');
                AC.VFX.addShake(15);
            }
        }

        // Gentle fighter body push-apart so fighters don't completely overlap
        if (opponent && !this.isDashing && !opponent.isDashing && !this.isCastingSpecial) {
            const dx = (this.position.x + this.width / 2) - (opponent.position.x + opponent.width / 2);
            const dy = Math.abs(this.position.y - opponent.position.y);
            if (Math.abs(dx) < 38 && dy < 95) {
                const push = dx >= 0 ? 2.2 : -2.2;
                this.position.x = Math.max(10, Math.min(AC.CONFIG.WIDTH - this.width - 10, this.position.x + push));
            }
        }
    }

    draw(ctx, t) {
        // Afterimage dash/special trails
        this.trailHistory.forEach((tr, idx) => {
            const a = ((idx + 1) / (this.trailHistory.length + 1)) * 0.36;
            AC.Renderer.drawFighterSprite(ctx, this, tr.x, tr.y, tr.facing, a, false, t);
        });

        // Main Cel-Shaded Fighter
        const blinkAlpha = (this.isKnockedDown && this.knockdownTimer < 12) ? 0.6 + Math.sin(t * 0.04) * 0.3 : 1;
        AC.Renderer.drawFighterSprite(ctx, this, this.position.x, this.position.y, this.facing, blinkAlpha, this.hitFlashTimer > 0, t);
    }
};
