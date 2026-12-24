/* ============================================================
   ANIME CLASH — MODERN CONSOLE UI CONTROLLER
   Asymmetric Lobby, Live Hero Showcase, VS Split Select,
   Live Animated Stage Showcase & Bottom-Corner Spirit Gauges
   ============================================================ */

window.AC = window.AC || {};

AC.UI = (function () {
    let menuState = 'mode'; // 'mode' | 'diff' | 'char' | 'map'
    let gameMode = 'cpu';   // 'cpu' | 'pvp' | 'training'
    let cpuDifficulty = 'medium';
    let bestOfRounds = 3;
    let matchDuration = 99;
    let p1Choice = null;
    let p2Choice = null;
    let mapChoice = null;
    let hoverChar = null;
    let hoverMap = null;

    // Lobby Hero Showcase Cycle
    const HERO_ORDER = ['goku', 'gojo', 'zoro', 'tanjiro', 'sukuna', 'naruto', 'luffy', 'bakugo'];
    let heroIdx = 0;
    let lastHeroSwap = Date.now();

    let listeningKey = null;
    let p1PortraitState = '';
    let p2PortraitState = '';
    let calloutTimers = { p1: null, p2: null };

    // Atmospheric Sumi-e Floating Embers & Subtle Ink Wisps (NO 80s neon lasers!)
    const bgEmbers = Array.from({ length: 48 }, () => ({
        x: Math.random() * 1600,
        y: Math.random() * 900,
        vx: -0.35 - Math.random() * 0.75,
        vy: -0.55 - Math.random() * 1.45,
        r: 1.4 + Math.random() * 3.0,
        col: Math.random() > 0.35 ? '#f5b544' : '#e62434',
        alpha: 0.16 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2
    }));

    function $(id) { return document.getElementById(id); }

    function init() {
        buildCharRoster();
        buildMapRoster();
        bindEvents();
        syncAudioControls();
        updateControlsUI();
        updateLobbyHeroMeta();
        startMenuLoop();
        window.addEventListener('resize', fitBattleViewport);
    }

    function syncAudioControls() {
        $('mute-btn').textContent = AC.Audio.isMuted() ? '🔇' : '🔊';
        $('sfx-vol').value = Math.round(AC.Audio.getSfxVolume() * 100);
        $('bgm-vol').value = Math.round(AC.Audio.getBgmVolume() * 100);
    }

    function updateLobbyHeroMeta() {
        const key = HERO_ORDER[heroIdx];
        const ch = AC.CHARACTERS[key];
        if (!ch) return;
        $('lobby-kanji').textContent = ch.jpName || ch.name;
        $('lobby-hero-arch').textContent = ch.archetype;
        $('lobby-hero-name').textContent = ch.name.toUpperCase();
        $('lobby-hero-ult').textContent = `ULTIMATE // ${ch.ultName.toUpperCase()} (${ch.ultJp})`;
    }

    function buildCharRoster() {
        const roster = $('char-roster');
        roster.innerHTML = '';
        Object.keys(AC.CHARACTERS).forEach(key => {
            const ch = AC.CHARACTERS[key];
            const card = document.createElement('div');
            card.className = 'char-card ui-btn';
            card.dataset.char = key;
            card.style.borderBottomColor = ch.projColor;

            const cnv = document.createElement('canvas');
            cnv.width = 96;
            cnv.height = 96;
            AC.Renderer.drawPortrait(cnv, key, 'normal', false);

            const txt = document.createElement('div');
            txt.className = 'char-card-text';

            const nameEl = document.createElement('span');
            nameEl.className = 'char-card-name';
            nameEl.textContent = ch.name;

            const specEl = document.createElement('span');
            specEl.className = 'char-card-spec';
            specEl.textContent = ch.ultName;

            txt.appendChild(nameEl);
            txt.appendChild(specEl);
            card.appendChild(cnv);
            card.appendChild(txt);

            card.addEventListener('mouseenter', () => {
                AC.Audio.playSFX('ui_hover');
                hoverChar = key;
                updatePreviewPanels();
            });
            card.addEventListener('mouseleave', () => {
                hoverChar = null;
                updatePreviewPanels();
            });
            card.addEventListener('click', () => selectCharacter(key));
            roster.appendChild(card);
        });
    }

    function buildMapRoster() {
        const roster = $('map-roster');
        roster.innerHTML = '';
        Object.keys(AC.MAPS).forEach(key => {
            const map = AC.MAPS[key];
            const card = document.createElement('div');
            card.className = 'map-card ui-btn';
            card.dataset.map = key;

            const cnv = document.createElement('canvas');
            cnv.width = 240;
            cnv.height = 135;
            AC.Stages.renderPreview(cnv, key);

            const nameEl = document.createElement('span');
            nameEl.className = 'map-name';
            nameEl.textContent = map.name;

            card.appendChild(cnv);
            card.appendChild(nameEl);

            card.addEventListener('mouseenter', () => {
                AC.Audio.playSFX('ui_hover');
                hoverMap = key;
                updateStageHeroMeta(key);
            });
            card.addEventListener('mouseleave', () => {
                hoverMap = null;
                updateStageHeroMeta(mapChoice || 'shibuya');
            });
            card.addEventListener('click', () => selectMap(key));
            card.addEventListener('dblclick', () => {
                selectMap(key);
                if (p1Choice && p2Choice && mapChoice) launchBattle();
            });
            roster.appendChild(card);
        });
    }

    function updateStageHeroMeta(key) {
        const map = AC.MAPS[key];
        if (!map) return;
        const tags = [];
        if (map.hazards && map.hazards.length) tags.push('HAZARD');
        if (map.platforms && map.platforms.length) tags.push(`${map.platforms.length} PLATFORMS`);
        else tags.push('FLAT RING');
        if (map.ambient) tags.push(map.ambient.toUpperCase());

        $('stage-preview-tag').textContent = tags.join('  •  ');
        $('stage-preview-name').textContent = map.name.toUpperCase();
        $('stage-preview-desc').textContent = map.desc;
    }

    function bindEvents() {
        const unlock = () => {
            if ($('unlock-screen').style.display === 'none') return;
            $('unlock-screen').style.display = 'none';
            $('menu-screen').style.display = 'flex';
            AC.Audio.init();
            AC.Audio.playSFX('ui_confirm');
            AC.Audio.startMenuBGM();
            goToMenu('mode');
        };
        $('unlock-screen').addEventListener('click', unlock);
        window.addEventListener('keydown', (e) => {
            if ($('unlock-screen').style.display !== 'none' && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                unlock();
            }
        });

        // Clicking hero showcase cycles spotlight fighter
        const showcase = document.querySelector('.lobby-showcase');
        if (showcase) {
            showcase.style.cursor = 'pointer';
            showcase.addEventListener('click', () => {
                AC.Audio.playSFX('ui_hover');
                heroIdx = (heroIdx + 1) % HERO_ORDER.length;
                lastHeroSwap = Date.now();
                updateLobbyHeroMeta();
            });
        }

        // Audio Dock
        $('mute-btn').addEventListener('click', () => {
            const muted = AC.Audio.toggleMute();
            $('mute-btn').textContent = muted ? '🔇' : '🔊';
        });
        $('sfx-vol').addEventListener('input', (e) => AC.Audio.setSfxVolume(Number(e.target.value) / 100));
        $('bgm-vol').addEventListener('input', (e) => AC.Audio.setBgmVolume(Number(e.target.value) / 100));

        document.querySelectorAll('.ui-btn').forEach(btn => {
            btn.addEventListener('mouseenter', () => AC.Audio.playSFX('ui_hover'));
        });

        // Mode Selection (Left Lobby Rail)
        document.querySelectorAll('.rail-item[data-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_confirm');
                gameMode = btn.dataset.mode;
                $('p2-tag-label').textContent = gameMode === 'pvp' ? 'P2' : (gameMode === 'training' ? 'DUMMY' : 'CPU');
                if (gameMode === 'cpu') goToMenu('diff');
                else goToMenu('char');
            });
        });

        // Difficulty Selection
        document.querySelectorAll('.diff-card').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_confirm');
                cpuDifficulty = btn.dataset.diff;
                goToMenu('char');
            });
        });

        // Round & Time Steppers
        document.querySelectorAll('[data-round-delta]').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_click');
                bestOfRounds = Math.max(1, Math.min(5, bestOfRounds + Number(btn.dataset.roundDelta)));
                $('rounds-display').textContent = bestOfRounds === 1 ? '1 ROUND' : `BEST OF ${bestOfRounds}`;
            });
        });
        document.querySelectorAll('[data-time-delta]').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_click');
                const delta = Number(btn.dataset.timeDelta);
                if (matchDuration === 99 && delta > 0) matchDuration = 120;
                else if (matchDuration === 99 && delta < 0) matchDuration = 60;
                else matchDuration = Math.max(30, Math.min(300, matchDuration + delta));
                $('time-display').textContent = `${matchDuration} SEC`;
            });
        });

        // Back Button
        $('back-btn').addEventListener('click', () => {
            AC.Audio.playSFX('ui_back');
            if (menuState === 'diff') goToMenu('mode');
            else if (menuState === 'char') {
                if (p2Choice) { p2Choice = null; refreshRosterHighlights(); goToMenu('char'); }
                else if (p1Choice) { p1Choice = null; refreshRosterHighlights(); goToMenu('char'); }
                else goToMenu(gameMode === 'cpu' ? 'diff' : 'mode');
            } else if (menuState === 'map') {
                mapChoice = null;
                refreshMapHighlights();
                p2Choice = null;
                refreshRosterHighlights();
                goToMenu('char');
            }
        });

        // Random Picks & Engage
        $('random-char-btn').addEventListener('click', () => {
            const keys = Object.keys(AC.CHARACTERS);
            selectCharacter(keys[Math.floor(Math.random() * keys.length)]);
        });
        $('random-map-btn').addEventListener('click', () => {
            const keys = Object.keys(AC.MAPS);
            selectMap(keys[Math.floor(Math.random() * keys.length)]);
        });
        $('start-btn').addEventListener('click', () => {
            if (!p1Choice || !p2Choice || !mapChoice) return;
            AC.Audio.playSFX('ui_confirm');
            launchBattle();
        });

        // Controls Modal
        $('open-controls-btn').addEventListener('click', () => openControls());
        $('pause-controls-btn').addEventListener('click', () => openControls());
        $('close-controls-btn').addEventListener('click', closeControls);
        document.querySelectorAll('.ctrl-btn').forEach(btn => {
            btn.addEventListener('click', () => listenForKey(btn.dataset.player, btn.dataset.action));
        });
        document.querySelectorAll('[data-reset]').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_click');
                const p = btn.dataset.reset;
                AC.Game.controls[p] = JSON.parse(JSON.stringify(AC.DEFAULT_CONTROLS[p]));
                AC.saveControls(AC.Game.controls);
                updateControlsUI();
                $('ctrl-warning').textContent = '';
            });
        });

        // Battle HUD, Pause & Result Buttons
        $('hud-pause-btn').addEventListener('click', () => AC.Game.togglePause());
        $('resume-btn').addEventListener('click', () => AC.Game.togglePause());
        $('pause-restart-btn').addEventListener('click', () => {
            AC.Audio.playSFX('ui_confirm');
            AC.Game.togglePause(false);
            AC.Game.startMatch(getMatchConfig());
        });
        $('quit-menu-btn').addEventListener('click', returnToMainMenu);
        $('rematch-btn').addEventListener('click', () => {
            AC.Audio.playSFX('ui_confirm');
            $('result-screen').style.display = 'none';
            AC.Game.startMatch(getMatchConfig());
        });
        $('change-fighters-btn').addEventListener('click', () => {
            AC.Audio.playSFX('ui_click');
            exitBattleTo('char');
        });
        $('main-menu-btn').addEventListener('click', returnToMainMenu);

        // Training Quick Controls
        document.querySelectorAll('.train-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                AC.Audio.playSFX('ui_click');
                const action = btn.dataset.train;
                if (action === 'reset') {
                    AC.Game.resetTrainingStage();
                } else {
                    AC.Game.setTrainingDummyState(action);
                    document.querySelectorAll('.train-btn[data-train]').forEach(b => {
                        if (b.dataset.train !== 'reset') b.classList.toggle('active', b.dataset.train === action);
                    });
                }
            });
        });
    }

    function getMatchConfig() {
        return {
            mode: gameMode,
            difficulty: cpuDifficulty,
            bestOf: gameMode === 'training' ? 1 : bestOfRounds,
            time: matchDuration,
            p1Key: p1Choice,
            p2Key: p2Choice,
            mapKey: mapChoice
        };
    }

    function goToMenu(state) {
        menuState = state;
        $('mode-select-container').style.display = state === 'mode' ? 'flex' : 'none';
        $('diff-select').style.display = state === 'diff' ? 'flex' : 'none';
        $('char-select-section').style.display = state === 'char' ? 'flex' : 'none';
        $('map-select-section').style.display = state === 'map' ? 'flex' : 'none';
        $('back-btn').style.display = state === 'mode' ? 'none' : 'inline-block';

        const statusEn = $('menu-status');
        const statusJp = $('menu-status-jp');

        if (state === 'mode') {
            statusJp.textContent = 'モード選択';
            statusEn.textContent = 'SELECT GAME MODE';
        } else if (state === 'diff') {
            statusJp.textContent = '難易度選択';
            statusEn.textContent = 'CHOOSE AI RANK';
        } else if (state === 'char') {
            statusJp.textContent = 'キャラクター選択';
            if (!p1Choice) statusEn.textContent = 'PLAYER 1 — CHOOSE FIGHTER';
            else statusEn.textContent = gameMode === 'pvp' ? 'PLAYER 2 — CHOOSE FIGHTER' : (gameMode === 'training' ? 'CHOOSE TRAINING DUMMY' : 'CHOOSE CPU RIVAL');
            updatePreviewPanels();
        } else if (state === 'map') {
            statusJp.textContent = 'ステージ選択';
            statusEn.textContent = 'SELECT BATTLE ARENA';
            if (!mapChoice) {
                mapChoice = 'shibuya'; // Pre-select Shibuya so Engage is ready immediately & preview is alive!
                refreshMapHighlights();
            }
            updateStageHeroMeta(mapChoice);
            $('start-btn').style.display = 'inline-block';
        }
    }

    function selectCharacter(key) {
        AC.Audio.playSFX('ui_confirm');
        if (!p1Choice) {
            p1Choice = key;
            refreshRosterHighlights();
            goToMenu('char');
        } else if (!p2Choice) {
            p2Choice = key;
            refreshRosterHighlights();
            updatePreviewPanels();
            goToMenu('map');
        }
    }

    function selectMap(key) {
        AC.Audio.playSFX('ui_confirm');
        mapChoice = key;
        refreshMapHighlights();
        updateStageHeroMeta(key);
        $('start-btn').style.display = 'inline-block';
    }

    function refreshRosterHighlights() {
        document.querySelectorAll('.char-card').forEach(c => {
            c.classList.toggle('selected-p1', c.dataset.char === p1Choice);
            c.classList.toggle('selected-p2', c.dataset.char === p2Choice);
        });
    }

    function refreshMapHighlights() {
        document.querySelectorAll('.map-card').forEach(c => {
            c.classList.toggle('selected-map', c.dataset.map === mapChoice);
        });
    }

    function fillStatsHTML(el, charKey, accentColor) {
        if (!charKey) { el.innerHTML = ''; return; }
        const st = AC.CHARACTERS[charKey].stats;
        el.innerHTML = ['spd', 'pwr', 'rng'].map(k => `
            <div class="stat-row">
                <span>${k.toUpperCase()}</span>
                <div class="stat-track"><div class="stat-fill" style="width:${st[k]}%; background:${accentColor};"></div></div>
            </div>
        `).join('');
    }

    function fillMovesHTML(el, charKey) {
        if (!charKey) { el.innerHTML = ''; return; }
        const ch = AC.CHARACTERS[charKey];
        el.innerHTML = `
            <div class="move-pill"><strong>SPECIAL</strong> ${ch.specialName}</div>
            <div class="move-pill"><strong>ULTIMATE</strong> ${ch.ultName} (${ch.ultJp})</div>
        `;
    }

    function updatePreviewPanels() {
        const showP1 = p1Choice || hoverChar;
        const showP2 = p2Choice || (p1Choice ? hoverChar : null);

        $('p1-bg-kanji').textContent = showP1 ? AC.CHARACTERS[showP1].jpName : '';
        $('p1-preview-name').textContent = showP1 ? AC.CHARACTERS[showP1].name.toUpperCase() : '???';
        $('p1-preview-arch').textContent = showP1 ? AC.CHARACTERS[showP1].archetype : 'CHOOSE FIGHTER';
        fillMovesHTML($('p1-preview-moves'), showP1);
        fillStatsHTML($('p1-preview-stats'), showP1, '#2e8bff');

        $('p2-bg-kanji').textContent = showP2 ? AC.CHARACTERS[showP2].jpName : '';
        $('p2-preview-name').textContent = showP2 ? AC.CHARACTERS[showP2].name.toUpperCase() : '???';
        $('p2-preview-arch').textContent = showP2 ? AC.CHARACTERS[showP2].archetype : (p1Choice ? 'CHOOSE RIVAL' : 'WAITING');
        fillMovesHTML($('p2-preview-moves'), showP2);
        fillStatsHTML($('p2-preview-stats'), showP2, '#e62434');
    }

    function launchBattle() {
        AC.Audio.stopBGM();
        document.body.classList.add('in-battle');
        $('menu-screen').style.display = 'none';
        $('menu-bg-canvas').style.display = 'none';
        $('battle-wrapper').style.display = 'flex';
        $('result-screen').style.display = 'none';
        $('pause-overlay').style.display = 'none';

        $('training-bar').style.display = gameMode === 'training' ? 'flex' : 'none';
        if (gameMode === 'training') {
            document.querySelectorAll('.train-btn[data-train]').forEach(b => {
                if (b.dataset.train !== 'reset') b.classList.toggle('active', b.dataset.train === 'dummy');
            });
        }

        updateControlsHint();
        fitBattleViewport();
        AC.Game.startMatch(getMatchConfig());
    }

    function exitBattleTo(targetMenuState) {
        AC.Game.stopMatch();
        document.body.classList.remove('in-battle');
        $('battle-wrapper').style.display = 'none';
        $('pause-overlay').style.display = 'none';
        $('result-screen').style.display = 'none';
        $('menu-bg-canvas').style.display = 'block';
        $('menu-screen').style.display = 'flex';
        hideClashHUD();

        if (targetMenuState === 'mode') {
            p1Choice = null; p2Choice = null; mapChoice = null;
        } else if (targetMenuState === 'char') {
            p1Choice = null; p2Choice = null;
        }
        refreshRosterHighlights();
        refreshMapHighlights();
        goToMenu(targetMenuState);
        AC.Audio.startMenuBGM();
    }

    function returnToMainMenu() {
        AC.Audio.playSFX('ui_back');
        exitBattleTo('mode');
    }

    function fitBattleViewport() {
        const wrapper = $('battle-wrapper');
        if (wrapper.style.display === 'none') return;
        const container = $('game-container');
        const vw = window.innerWidth - 16;
        const vh = window.innerHeight - 58;
        const scale = Math.min(vw / 1280, vh / 720, 1.25);
        container.style.transform = `scale(${scale})`;
        const scaledH = 720 * scale;
        const gap = (scaledH - 720) / 2;
        container.style.marginTop = `${gap}px`;
        container.style.marginBottom = `${gap + 4}px`;
    }

    // --- CONTROLS MODAL ---
    function openControls() {
        AC.Audio.playSFX('ui_click');
        $('controls-modal').style.display = 'flex';
        $('ctrl-warning').textContent = '';
        updateControlsUI();
    }

    function closeControls() {
        AC.Audio.playSFX('ui_confirm');
        listeningKey = null;
        document.querySelectorAll('.ctrl-btn.listening').forEach(b => b.classList.remove('listening'));
        $('controls-modal').style.display = 'none';
        updateControlsHint();
    }

    function updateControlsUI() {
        const ctrl = AC.Game ? AC.Game.controls : AC.loadControls();
        ['p1', 'p2'].forEach(p => {
            Object.keys(ctrl[p]).forEach(act => {
                const btn = $(`btn-${p}-${act}`);
                if (btn) btn.textContent = AC.formatKey(ctrl[p][act]);
            });
        });
    }

    function listenForKey(player, action) {
        if (listeningKey) return;
        AC.Audio.playSFX('ui_click');
        const btn = $(`btn-${player}-${action}`);
        btn.textContent = 'PRESS KEY...';
        btn.classList.add('listening');
        listeningKey = { player, action };
        $('ctrl-warning').textContent = '';
    }

    function handleControlRemapKey(event) {
        if (!listeningKey) return false;
        event.preventDefault();
        const key = event.key === ' ' ? ' ' : (event.key.length === 1 ? event.key.toLowerCase() : event.key);
        if (key !== 'Escape') {
            const ctrl = AC.Game.controls;
            let conflict = null;
            ['p1', 'p2'].forEach(p => {
                Object.keys(ctrl[p]).forEach(act => {
                    if (ctrl[p][act] === key && !(p === listeningKey.player && act === listeningKey.action)) {
                        conflict = { p, act };
                    }
                });
            });
            if (conflict) {
                ctrl[conflict.p][conflict.act] = ctrl[listeningKey.player][listeningKey.action];
                $('ctrl-warning').textContent = `${AC.formatKey(key)} SWAPPED WITH ${conflict.p.toUpperCase()} ${conflict.act.toUpperCase()}`;
            }
            ctrl[listeningKey.player][listeningKey.action] = key;
            AC.saveControls(ctrl);
        }
        $(`btn-${listeningKey.player}-${listeningKey.action}`).classList.remove('listening');
        listeningKey = null;
        updateControlsUI();
        return true;
    }

    function updateControlsHint() {
        const c = AC.Game.controls;
        const f = AC.formatKey;
        const p1Str = `<strong>P1</strong> ${f(c.p1.left)}/${f(c.p1.right)} Move • ${f(c.p1.jump)} Jump • ${f(c.p1.attack)} Attack (3-Hit / ↑Launch / ↓Sweep) • ${f(c.p1.block)} Block/Parry • <span class="hi-gold">${f(c.p1.special)} Special</span> • ${f(c.p1.dash)} Dash • <span class="hi-p1">${f(c.p1.ultimate)} Ultimate</span>`;
        const p2Str = gameMode === 'pvp'
            ? `<strong>P2</strong> ${f(c.p2.left)}/${f(c.p2.right)} Move • ${f(c.p2.jump)} Jump • ${f(c.p2.attack)} Attack • ${f(c.p2.block)} Block/Parry • <span class="hi-gold">${f(c.p2.special)} Special</span> • ${f(c.p2.dash)} Dash • <span class="hi-p2">${f(c.p2.ultimate)} Ultimate</span>`
            : (gameMode === 'training' ? `<strong>TRAINING DOJO</strong> Auto-Refill HP &amp; Spirit Gauge • Practice Combos, Parries &amp; Ultimates` : `<strong>CPU (${cpuDifficulty.toUpperCase()})</strong> Adaptive Tactical AI`);
        $('controls-hint').innerHTML = `${p1Str}  |  ${p2Str}`;
        $('clash-p1-key').textContent = `P1 MASH: ${f(c.p1.attack)}`;
        $('clash-p2-key').textContent = gameMode === 'pvp' ? `P2 MASH: ${f(c.p2.attack)}` : 'CPU MASHING';
    }

    // --- BATTLE HUD UPDATES ---
    function setupRoundHUD(p1, p2, roundNum, roundsToWin, p1Wins, p2Wins, timeLeft) {
        const c = AC.Game.controls;
        const f = AC.formatKey;
        $('p1-name').textContent = p1.data.name.toUpperCase();
        $('p2-name').textContent = p2.data.name.toUpperCase();
        $('round-banner').textContent = gameMode === 'training' ? 'TRAINING DOJO' : (roundNum === roundsToWin * 2 - 1 && roundsToWin > 1 ? 'FINAL ROUND' : `ROUND ${roundNum}`);
        $('timer').textContent = gameMode === 'training' ? '∞' : timeLeft;
        $('timer').classList.remove('low-time');

        // Live move hints inside bottom-corner Spirit Gauges
        $('p1-gauge-moves').innerHTML = `<span><strong>[${f(c.p1.special)}]</strong> ${p1.data.specialName}</span><span><strong>[${f(c.p1.ultimate)}]</strong> ${p1.data.ultName}</span>`;
        if (gameMode === 'pvp') {
            $('p2-gauge-moves').innerHTML = `<span><strong>[${f(c.p2.special)}]</strong> ${p2.data.specialName}</span><span><strong>[${f(c.p2.ultimate)}]</strong> ${p2.data.ultName}</span>`;
        } else {
            $('p2-gauge-moves').innerHTML = `<span>${p2.data.specialName}  •  ${p2.data.ultName}</span>`;
        }

        const buildPips = (el, wins, cls) => {
            el.innerHTML = '';
            if (gameMode === 'training') return;
            for (let i = 0; i < roundsToWin; i++) {
                const pip = document.createElement('div');
                pip.className = 'round-pip' + (i < wins ? ` ${cls}` : '');
                el.appendChild(pip);
            }
        };
        buildPips($('p1-rounds'), p1Wins, 'won-p1');
        buildPips($('p2-rounds'), p2Wins, 'won-p2');

        ['p1', 'p2'].forEach(p => {
            const tr = $(`${p}-health-trail`);
            tr.style.transition = 'none';
            tr.style.width = '100%';
            $(`${p}-health`).style.width = '100%';
            $(`${p}-health`).classList.remove('low-hp');
            $(`${p}-awakened-tag`).classList.remove('active');
            requestAnimationFrame(() => { tr.style.transition = ''; });
        });

        p1PortraitState = '';
        p2PortraitState = '';
        updateBattleHUD(p1, p2, timeLeft);
    }

    function getComboRank(hits) {
        if (hits >= 11) return 'GODLIKE';
        if (hits >= 8) return 'SAVAGE';
        if (hits >= 6) return 'SUPER';
        if (hits >= 4) return 'GREAT';
        return 'NICE';
    }

    function updateBattleHUD(p1, p2, timeLeft) {
        if (!p1 || !p2) return;

        const updateSide = (f, prefix) => {
            const hpPct = (f.health / AC.CONFIG.MAX_HEALTH) * 100;
            const enPct = (f.energy / AC.CONFIG.ULTIMATE_COST) * 100;
            const gPct = (f.guard / AC.CONFIG.MAX_GUARD) * 100;

            const hpEl = $(`${prefix}-health`);
            hpEl.style.width = `${hpPct}%`;
            $(`${prefix}-health-trail`).style.width = `${hpPct}%`;
            hpEl.classList.toggle('low-hp', hpPct <= 30 && hpPct > 0);
            $(`${prefix}-awakened-tag`).classList.toggle('active', f.isAwakened);

            const enEl = $(`${prefix}-energy`);
            enEl.style.width = `${enPct}%`;
            const ultReady = enPct >= 100;
            enEl.classList.toggle('ult-ready', ultReady);
            $(`${prefix}-ult-ready`).classList.toggle('active', ultReady);

            const gEl = $(`${prefix}-guard`);
            gEl.style.width = `${gPct}%`;
            gEl.classList.toggle('danger', gPct < 35);

            const comboEl = $(`${prefix}-combo`);
            if (f.comboCount >= 2 && f.comboTimer > 0) {
                comboEl.classList.add('active');
                comboEl.querySelector('.combo-num').textContent = f.comboCount;
                comboEl.querySelector('.combo-rank').textContent = getComboRank(f.comboCount);
                comboEl.querySelector('.combo-dmg').textContent = `${f.comboDamage} DMG`;
            } else {
                comboEl.classList.remove('active');
            }

            const mood = f.hitStunTimer > 0 ? 'hurt' : (f.isAttacking || f.isShooting ? 'shout' : 'normal');
            const stateKey = `${f.charKey}_${mood}_${f.isAwakened}`;
            if (prefix === 'p1' && stateKey !== p1PortraitState) {
                p1PortraitState = stateKey;
                AC.Renderer.drawPortrait($('p1-portrait'), f.charKey, mood, f.isAwakened);
            } else if (prefix === 'p2' && stateKey !== p2PortraitState) {
                p2PortraitState = stateKey;
                AC.Renderer.drawPortrait($('p2-portrait'), f.charKey, mood, f.isAwakened);
            }
        };

        updateSide(p1, 'p1');
        updateSide(p2, 'p2');

        if (gameMode !== 'training') {
            $('timer').textContent = timeLeft;
            $('timer').classList.toggle('low-time', timeLeft <= 15);
        }
    }

    function showCallout(isP1, text) {
        const key = isP1 ? 'p1' : 'p2';
        const el = $(`${key}-callout`);
        if (!el) return;
        el.textContent = text;
        el.classList.add('show');
        if (calloutTimers[key]) clearTimeout(calloutTimers[key]);
        calloutTimers[key] = setTimeout(() => el.classList.remove('show'), 1050);
    }

    function showAnnouncer(text, color = '#f5f1e8', sizePx = 136) {
        const el = $('announcer');
        el.textContent = text;
        el.style.color = color;
        el.style.fontSize = `${sizePx}px`;
        el.style.opacity = '1';
        el.style.transform = 'translate(-50%, -50%) scale(1.32)';
        setTimeout(() => { el.style.transform = 'translate(-50%, -50%) scale(1.0)'; }, 65);
    }

    function hideAnnouncer() { $('announcer').style.opacity = '0'; }
    function showClashHUD() { $('clash-hud').style.display = 'flex'; updateClashHUD(0.5); }
    function hideClashHUD() { $('clash-hud').style.display = 'none'; }

    function updateClashHUD(balance) {
        const pct = Math.round(balance * 100);
        $('clash-p1-fill').style.width = `${pct}%`;
        $('clash-p2-fill').style.width = `${100 - pct}%`;
        $('clash-spark-marker').style.left = `${pct}%`;
    }

    function showResultScreen(winnerText, subtitle, p1, p2) {
        $('winnerText').textContent = winnerText;
        $('result-subtitle').textContent = subtitle;
        $('match-stats-grid').innerHTML = `
            <div class="stat-card">
                <div class="stat-card-lbl">MAX COMBO</div>
                <div class="stat-card-vals"><span class="stat-p1">${p1.stats.maxCombo}</span> / <span class="stat-p2">${p2.stats.maxCombo}</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-card-lbl">PERFECT PARRIES</div>
                <div class="stat-card-vals"><span class="stat-p1">${p1.stats.parries}</span> / <span class="stat-p2">${p2.stats.parries}</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-card-lbl">DAMAGE DEALT</div>
                <div class="stat-card-vals"><span class="stat-p1">${p1.stats.damageDealt}</span> / <span class="stat-p2">${p2.stats.damageDealt}</span></div>
            </div>
        `;
        $('result-screen').style.display = 'flex';
    }

    // --- LIVE ANIMATED MENU, LOBBY HERO, VS SELECT & STAGE SHOWCASE LOOP ---
    function startMenuLoop() {
        const bgCanvas = $('menu-bg-canvas');
        const bgCtx = bgCanvas.getContext('2d');

        function tick() {
            requestAnimationFrame(tick);
            if ($('battle-wrapper').style.display === 'flex') return;

            const t = Date.now();
            if (bgCanvas.width !== window.innerWidth || bgCanvas.height !== window.innerHeight) {
                bgCanvas.width = window.innerWidth;
                bgCanvas.height = window.innerHeight;
            }
            const w = bgCanvas.width, h = bgCanvas.height;

            // Warm Sumi-e Obsidian & Subtle Crimson-Gold Atmospheric Backdrop
            const grad = bgCtx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, '#09090d');
            grad.addColorStop(0.55, '#12101a');
            grad.addColorStop(1, '#1b1118');
            bgCtx.fillStyle = grad;
            bgCtx.fillRect(0, 0, w, h);

            // Soft crimson editorial spotlight bloom in lower-right
            const glow = bgCtx.createRadialGradient(w * 0.78, h * 0.65, 20, w * 0.78, h * 0.65, Math.max(w, h) * 0.55);
            glow.addColorStop(0, 'rgba(230, 36, 52, 0.14)');
            glow.addColorStop(0.5, 'rgba(245, 181, 68, 0.05)');
            glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            bgCtx.fillStyle = glow;
            bgCtx.fillRect(0, 0, w, h);

            // Drifting glowing embers
            bgEmbers.forEach(e => {
                e.x += e.vx + Math.sin(t * 0.002 + e.phase) * 0.35;
                e.y += e.vy;
                if (e.y < -20) { e.y = h + 20; e.x = Math.random() * w; }
                if (e.x < -20) e.x = w + 20;
                bgCtx.save();
                bgCtx.globalAlpha = e.alpha;
                bgCtx.fillStyle = e.col;
                bgCtx.beginPath();
                bgCtx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
                bgCtx.fill();
                bgCtx.restore();
            });

            if ($('menu-screen').style.display !== 'flex') return;

            // 1. Lobby Hero Showcase (auto-cycles iconic legends smoothly!)
            if (menuState === 'mode') {
                if (t - lastHeroSwap > 3800) {
                    heroIdx = (heroIdx + 1) % HERO_ORDER.length;
                    lastHeroSwap = t;
                    updateLobbyHeroMeta();
                }
                AC.Renderer.drawHeroShowcase($('lobby-hero-canvas'), HERO_ORDER[heroIdx], t);
            }

            // 2. VS Split Character Select Live Previews
            if (menuState === 'char') {
                const showP1 = p1Choice || hoverChar;
                const showP2 = p2Choice || (p1Choice ? hoverChar : null);
                AC.Renderer.drawPreviewFighter($('p1-preview-canvas'), showP1, 1, t);
                AC.Renderer.drawPreviewFighter($('p2-preview-canvas'), showP2, -1, t);
            }

            // 3. Stage Select Live Animated Arena Preview!
            if (menuState === 'map') {
                const previewKey = hoverMap || mapChoice || 'shibuya';
                const cnv = $('stage-live-preview');
                const c = cnv.getContext('2d');
                c.save();
                c.clearRect(0, 0, cnv.width, cnv.height);
                c.scale(cnv.width / AC.CONFIG.WIDTH, cnv.height / AC.CONFIG.HEIGHT);
                const panX = AC.CONFIG.WIDTH / 2 + Math.sin(t * 0.0007) * 95;
                AC.Stages.drawStage(c, previewKey, panX, t, null);
                c.restore();
            }
        }
        tick();
    }

    return {
        init,
        handleControlRemapKey,
        isListeningKey: () => !!listeningKey,
        setupRoundHUD,
        updateBattleHUD,
        showCallout,
        showAnnouncer,
        hideAnnouncer,
        showClashHUD,
        updateClashHUD,
        hideClashHUD,
        showResultScreen,
        fitBattleViewport
    };
})();
