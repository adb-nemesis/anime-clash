/* ============================================================
   ANIME CLASH 2.0 — LAYERED WEB AUDIO DSP SFX & DYNAMIC BGM
   Zero-latency, 100% offline-reliable, compressor + reverb bus
   ============================================================ */

window.AC = window.AC || {};

AC.Audio = (function () {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    let masterGain = null;
    let sfxGain = null;
    let bgmGain = null;
    let reverbNode = null;
    let reverbGain = null;
    let compressor = null;

    let whiteNoiseBuf = null;
    let pinkNoiseBuf = null;
    let crunchCurve = null;
    let warmCurve = null;

    let isMuted = localStorage.getItem('animeClash2_muted') === 'true';
    let sfxVolume = parseFloat(localStorage.getItem('animeClash2_sfxVol') ?? '0.80');
    let bgmVolume = parseFloat(localStorage.getItem('animeClash2_bgmVol') ?? '0.55');

    // Lookahead BGM Sequencer State
    let currentTrack = null; // 'menu' | 'battle' | null
    let bgmTimer = null;
    let nextNoteTime = 0;
    let currentStep = 0;
    let highIntensity = false;

    function makeDistortionCurve(amount) {
        const samples = 1024;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }
        return curve;
    }

    function createImpulseResponse(duration, decay) {
        const len = Math.floor(ctx.sampleRate * duration);
        const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
            }
        }
        return impulse;
    }

    function init() {
        if (!ctx) {
            ctx = new AudioCtx();

            compressor = ctx.createDynamicsCompressor();
            compressor.threshold.value = -12;
            compressor.knee.value = 18;
            compressor.ratio.value = 6;
            compressor.attack.value = 0.002;
            compressor.release.value = 0.14;

            masterGain = ctx.createGain();
            masterGain.gain.value = isMuted ? 0 : 1;

            sfxGain = ctx.createGain();
            sfxGain.gain.value = sfxVolume;

            bgmGain = ctx.createGain();
            bgmGain.gain.value = bgmVolume * 0.48;

            reverbNode = ctx.createConvolver();
            reverbNode.buffer = createImpulseResponse(0.68, 2.8);
            reverbGain = ctx.createGain();
            reverbGain.gain.value = 0.28;

            sfxGain.connect(compressor);
            reverbNode.connect(reverbGain);
            reverbGain.connect(compressor);
            bgmGain.connect(compressor);
            compressor.connect(masterGain);
            masterGain.connect(ctx.destination);

            // Pre-bake 2s White & Pink Noise Buffers
            const bufLen = ctx.sampleRate * 2;
            whiteNoiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
            pinkNoiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
            const wOut = whiteNoiseBuf.getChannelData(0);
            const pOut = pinkNoiseBuf.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < bufLen; i++) {
                const w = Math.random() * 2 - 1;
                wOut[i] = w;
                b0 = 0.99886 * b0 + w * 0.0555179;
                b1 = 0.99332 * b1 + w * 0.0750759;
                b2 = 0.96900 * b2 + w * 0.1538520;
                b3 = 0.86650 * b3 + w * 0.3104856;
                b4 = 0.55000 * b4 + w * 0.5329522;
                b5 = -0.7616 * b5 - w * 0.0168980;
                pOut[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
                b6 = w * 0.115926;
            }

            crunchCurve = makeDistortionCurve(85);
            warmCurve = makeDistortionCurve(28);
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => { });
        }
    }

    function createPanner(pan = 0) {
        if (ctx.createStereoPanner) {
            const p = ctx.createStereoPanner();
            p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
            p.connect(sfxGain);
            return p;
        }
        return sfxGain;
    }

    function sendReverb(node, amount = 0.45) {
        const g = ctx.createGain();
        g.gain.value = amount;
        node.connect(g);
        g.connect(reverbNode);
    }

    function playNoise(start, dur, filterType, freqStart, freqEnd, Q, gainPeak, dest, usePink = false, reverbAmt = 0) {
        const src = ctx.createBufferSource();
        src.buffer = usePink ? pinkNoiseBuf : whiteNoiseBuf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.Q.value = Q;
        filter.frequency.setValueAtTime(Math.max(20, freqStart), start);
        if (freqEnd !== freqStart) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
        }
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.012, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        if (reverbAmt > 0) sendReverb(gain, reverbAmt);

        src.start(start, Math.random() * 0.8);
        src.stop(start + dur + 0.02);
    }

    function playTone(start, dur, type, fStart, fEnd, gainPeak, dest, distort = false, reverbAmt = 0) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, fStart), start);
        if (fEnd !== fStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + dur);
        }
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.008, dur * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        if (distort) {
            const shaper = ctx.createWaveShaper();
            shaper.curve = crunchCurve;
            osc.connect(shaper);
            shaper.connect(gain);
        } else {
            osc.connect(gain);
        }
        gain.connect(dest);
        if (reverbAmt > 0) sendReverb(gain, reverbAmt);

        osc.start(start);
        osc.stop(start + dur + 0.02);
    }

    function playFM(start, dur, carrierFreq, modFreq, modIndex, gainPeak, dest, reverbAmt = 0.35) {
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const gain = ctx.createGain();

        carrier.type = 'sine';
        mod.type = 'sine';
        carrier.frequency.setValueAtTime(carrierFreq, start);
        mod.frequency.setValueAtTime(modFreq, start);
        modGain.gain.setValueAtTime(modIndex, start);
        modGain.gain.exponentialRampToValueAtTime(1, start + dur);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(gainPeak, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(gain);
        gain.connect(dest);
        if (reverbAmt > 0) sendReverb(gain, reverbAmt);

        mod.start(start);
        carrier.start(start);
        mod.stop(start + dur + 0.02);
        carrier.stop(start + dur + 0.02);
    }

    function duckBGM(dur = 0.55) {
        if (!ctx || !bgmGain) return;
        const t = ctx.currentTime;
        const base = bgmVolume * 0.48;
        bgmGain.gain.cancelScheduledValues(t);
        bgmGain.gain.setValueAtTime(base * 0.25, t);
        bgmGain.gain.linearRampToValueAtTime(base, t + dur);
    }

    // --- LAYERED ANIME SFX LIBRARY ---
    function playSFX(type, xPos = 640) {
        if (isMuted) return;
        init();
        if (!ctx || ctx.state !== 'running') return;

        const now = ctx.currentTime;
        const pan = ((xPos / 1280) * 2 - 1) * 0.65;
        const dest = createPanner(pan);
        const rnd = 0.93 + Math.random() * 0.14; // Subtle pitch variance

        switch (type) {
            case 'ui_hover':
                playTone(now, 0.045, 'triangle', 740 * rnd, 920 * rnd, 0.09, dest);
                break;

            case 'ui_click':
                playTone(now, 0.07, 'triangle', 520, 1040, 0.16, dest);
                playNoise(now, 0.03, 'highpass', 3200, 5000, 1, 0.07, dest);
                break;

            case 'ui_confirm':
                playTone(now, 0.12, 'sawtooth', 330, 660, 0.16, dest, false, 0.35);
                playTone(now + 0.04, 0.18, 'triangle', 660, 990, 0.18, dest, false, 0.45);
                playTone(now, 0.14, 'sine', 120, 48, 0.28, dest);
                break;

            case 'ui_back':
                playTone(now, 0.09, 'triangle', 520, 260, 0.14, dest);
                break;

            case 'swing':
                playNoise(now, 0.10, 'bandpass', 500 * rnd, 1900 * rnd, 1.8, 0.18, dest, true);
                break;

            case 'sword_swing':
                playNoise(now, 0.13, 'bandpass', 950 * rnd, 3800 * rnd, 2.5, 0.24, dest, false, 0.2);
                playFM(now, 0.11, 1400 * rnd, 2900 * rnd, 350, 0.08, dest, 0.25);
                break;

            case 'punch':
            case 'hit':
            case 'fist':
                playTone(now, 0.12, 'sine', 180 * rnd, 40, 0.55, dest, false, 0.15);
                playTone(now, 0.07, 'triangle', 360 * rnd, 95, 0.32, dest, true);
                playNoise(now, 0.055, 'bandpass', 1700 * rnd, 600, 1.2, 0.32, dest);
                break;

            case 'heavy_punch':
            case 'heavy_hit':
            case 'wall_splat':
                playTone(now, 0.28, 'sine', 145 * rnd, 26, 0.72, dest, false, 0.45);
                playTone(now, 0.16, 'sawtooth', 260 * rnd, 48, 0.36, dest, true, 0.35);
                playNoise(now, 0.18, 'bandpass', 1300 * rnd, 240, 0.9, 0.46, dest, true, 0.5);
                break;

            case 'sword':
            case 'slash':
            case 'cleave':
                playNoise(now, 0.16, 'bandpass', 2400 * rnd, 5600 * rnd, 2.2, 0.36, dest, false, 0.35);
                playFM(now, 0.22, 1650 * rnd, 3410 * rnd, 600, 0.22, dest, 0.55);
                playTone(now, 0.10, 'sine', 160, 48, 0.32, dest);
                break;

            case 'whip':
                playTone(now, 0.09, 'sawtooth', 320 * rnd, 2100 * rnd, 0.22, dest, true);
                playNoise(now + 0.05, 0.09, 'highpass', 2800, 6200, 2.4, 0.42, dest, false, 0.35);
                break;

            case 'parry':
                duckBGM(0.35);
                playTone(now, 0.14, 'sine', 160, 42, 0.45, dest);
                playFM(now, 0.48, 1760, 2637, 850, 0.34, dest, 0.75);
                playFM(now + 0.015, 0.42, 2637, 4186, 520, 0.24, dest, 0.7);
                playNoise(now, 0.07, 'highpass', 4500, 7500, 1.5, 0.25, dest, false, 0.4);
                break;

            case 'block':
                playTone(now, 0.09, 'triangle', 260 * rnd, 85, 0.36, dest);
                playNoise(now, 0.06, 'bandpass', 900, 400, 1.5, 0.22, dest);
                break;

            case 'guard_break':
                duckBGM(0.45);
                playTone(now, 0.25, 'sine', 130, 28, 0.62, dest, true, 0.5);
                for (let i = 0; i < 6; i++) {
                    const f = 1400 + Math.random() * 3400;
                    playFM(now + i * 0.022, 0.26, f, f * 1.41, 700, 0.18, dest, 0.65);
                }
                playNoise(now, 0.22, 'highpass', 2200, 5000, 1.2, 0.32, dest, false, 0.5);
                break;

            case 'dash':
            case 'vanish':
                playNoise(now, 0.14, 'bandpass', 380, 2900, 2.2, 0.34, dest, true, 0.25);
                playTone(now, 0.11, 'sine', 950 * rnd, 260 * rnd, 0.22, dest, false, 0.2);
                break;

            case 'jump':
                playTone(now, 0.11, 'sine', 190 * rnd, 510 * rnd, 0.18, dest);
                playNoise(now, 0.08, 'bandpass', 700, 2200, 1.4, 0.14, dest);
                break;

            case 'land':
                playTone(now, 0.07, 'sine', 95, 36, 0.22, dest);
                playNoise(now, 0.05, 'lowpass', 420, 120, 1.0, 0.16, dest, true);
                break;

            case 'charge':
            case 'cutin':
                duckBGM(0.75);
                playTone(now, 0.32, 'sine', 120, 32, 0.68, dest, false, 0.6);
                playTone(now, 0.42, 'sawtooth', 140, 740, 0.24, dest, true, 0.55);
                playFM(now + 0.05, 0.38, 880, 1760, 420, 0.22, dest, 0.65);
                playNoise(now, 0.42, 'bandpass', 350, 3600, 2.0, 0.26, dest, true, 0.5);
                break;

            case 'beam':
                duckBGM(0.65);
                playTone(now, 0.62, 'sawtooth', 220, 78, 0.34, dest, true, 0.55);
                playTone(now, 0.62, 'sine', 110, 42, 0.52, dest, false, 0.45);
                playNoise(now, 0.65, 'bandpass', 2800, 700, 1.1, 0.44, dest, true, 0.65);
                playFM(now, 0.45, 760, 1520, 500, 0.18, dest, 0.5);
                break;

            case 'fire':
                playNoise(now, 0.52, 'bandpass', 240, 1450, 1.4, 0.50, dest, true, 0.55);
                playNoise(now + 0.08, 0.42, 'lowpass', 900, 260, 0.8, 0.36, dest, true, 0.45);
                playTone(now, 0.34, 'sine', 130, 36, 0.45, dest);
                break;

            case 'water':
                playNoise(now, 0.50, 'bandpass', 380, 2400, 3.2, 0.40, dest, true, 0.6);
                playNoise(now + 0.12, 0.42, 'bandpass', 1800, 520, 2.6, 0.34, dest, false, 0.55);
                playTone(now + 0.04, 0.18, 'sine', 740, 1280, 0.14, dest, false, 0.5);
                playTone(now + 0.14, 0.20, 'sine', 980, 1540, 0.12, dest, false, 0.5);
                break;

            case 'shuriken':
            case 'wind':
                playNoise(now, 0.50, 'bandpass', 1100, 4400, 4.2, 0.36, dest, false, 0.5);
                playFM(now, 0.46, 860, 48, 320, 0.24, dest, 0.45);
                playTone(now, 0.45, 'sawtooth', 420, 1180, 0.16, dest, false, 0.4);
                break;

            case 'electric':
            case 'chidori':
                playFM(now, 0.36, 620, 145, 1100, 0.30, dest, 0.45);
                playNoise(now, 0.30, 'highpass', 2600, 6500, 1.8, 0.32, dest, false, 0.4);
                playTone(now, 0.20, 'sawtooth', 920, 180, 0.24, dest, true, 0.35);
                break;

            case 'magic':
            case 'hollow':
                duckBGM(0.6);
                playTone(now, 0.65, 'sine', 96, 30, 0.62, dest, false, 0.7);
                playFM(now, 0.60, 320, 338, 420, 0.28, dest, 0.8);
                playFM(now + 0.06, 0.52, 640, 956, 320, 0.18, dest, 0.7);
                playNoise(now, 0.55, 'bandpass', 500, 2600, 3.0, 0.28, dest, true, 0.65);
                break;

            case 'explosion':
            case 'smash':
                duckBGM(0.6);
                playTone(now, 0.58, 'sine', 120, 22, 0.78, dest, true, 0.65);
                playNoise(now, 0.62, 'lowpass', 2600, 160, 0.8, 0.58, dest, true, 0.75);
                playNoise(now, 0.16, 'bandpass', 2200, 900, 1.2, 0.40, dest, false, 0.45);
                break;

            case 'clash':
                playFM(now, 0.14, 520 * rnd, 120, 680, 0.22, dest, 0.4);
                playNoise(now, 0.14, 'bandpass', 1600 * rnd, 3400 * rnd, 2.4, 0.24, dest, false, 0.35);
                break;

            case 'announce':
                playTone(now, 0.24, 'sine', 135, 52, 0.58, dest, false, 0.45);
                playFM(now, 0.26, 587.33, 1174.66, 260, 0.22, dest, 0.5);
                break;

            case 'fight':
                playTone(now, 0.36, 'sine', 150, 36, 0.68, dest, true, 0.55);
                playTone(now, 0.38, 'sawtooth', 293.66, 293.66, 0.20, dest, false, 0.5);
                playTone(now + 0.02, 0.38, 'sawtooth', 440, 440, 0.20, dest, false, 0.5);
                playTone(now + 0.04, 0.44, 'sawtooth', 587.33, 587.33, 0.24, dest, false, 0.6);
                playFM(now, 0.42, 1174.66, 1760, 350, 0.20, dest, 0.65);
                break;

            case 'ko':
                duckBGM(1.2);
                playTone(now, 0.85, 'sine', 160, 22, 0.82, dest, true, 0.8);
                playNoise(now, 0.70, 'lowpass', 1900, 140, 0.9, 0.52, dest, true, 0.85);
                playFM(now, 0.95, 220, 311, 520, 0.28, dest, 0.9);
                break;

            case 'victory':
                [329.63, 440, 554.37, 659.25].forEach((freq, idx) => {
                    playTone(now + idx * 0.09, 0.55, 'sawtooth', freq, freq, 0.16, dest, false, 0.6);
                    playTone(now + idx * 0.09, 0.55, 'triangle', freq * 2, freq * 2, 0.10, dest, false, 0.5);
                });
                break;

            default:
                playTone(now, 0.11, 'sine', 170 * rnd, 45, 0.42, dest);
                playNoise(now, 0.05, 'bandpass', 1400, 500, 1.2, 0.22, dest);
        }
    }

    // --- SAMPLE-ACCURATE DYNAMIC MULTI-TRACK BGM SEQUENCER ---
    function scheduleBattleStep(step, t) {
        const s = step % 32;
        const stepDur = 60 / 146 / 4; // 146 BPM 16th notes

        // 1. Punchy Kick (E-minor shonen rock groove)
        if (s === 0 || s === 6 || s === 10 || s === 16 || s === 22 || s === 26 || (highIntensity && s === 30)) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(145, t);
            osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
            g.gain.setValueAtTime(0.55, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g); g.connect(bgmGain);
            osc.start(t); osc.stop(t + 0.14);
        }

        // 2. Crisp Snare on beats 2 & 4
        if (s === 4 || s === 12 || s === 20 || s === 28) {
            playNoise(t, 0.11, 'bandpass', 1900, 900, 1.1, 0.34, bgmGain, false, 0.15);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(210, t);
            osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
            g.gain.setValueAtTime(0.28, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(g); g.connect(bgmGain);
            osc.start(t); osc.stop(t + 0.09);
        }

        // 3. Hi-Hats (8ths normal, 16ths in Climax/High Intensity!)
        if (highIntensity || s % 2 === 0) {
            const accent = (s % 4 === 2) ? 0.12 : 0.065;
            playNoise(t, 0.035, 'highpass', 7200, 9500, 1.4, accent, bgmGain);
        }

        // 4. Driving Distorted Rock Bassline (E2, G2, A2, B2, C3, D3)
        const bassNotes = [
            82.41, 82.41, 0, 82.41, 98.00, 0, 110.00, 82.41,
            82.41, 82.41, 123.47, 0, 110.00, 0, 98.00, 73.42,
            65.41, 65.41, 0, 65.41, 73.42, 0, 82.41, 65.41,
            73.42, 73.42, 82.41, 0, 98.00, 110.00, 123.47, 98.00
        ];
        const bf = bassNotes[s];
        if (bf > 0) {
            const osc = ctx.createOscillator();
            const shaper = ctx.createWaveShaper();
            const filter = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(bf, t);
            shaper.curve = warmCurve;
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(highIntensity ? 1150 : 780, t);
            filter.frequency.exponentialRampToValueAtTime(260, t + stepDur * 1.4);
            g.gain.setValueAtTime(0.26, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.6);
            osc.connect(shaper); shaper.connect(filter); filter.connect(g); g.connect(bgmGain);
            osc.start(t); osc.stop(t + stepDur * 1.7);
        }

        // 5. Anime Shonen Synth Lead Melody
        const leadNotes = [
            329.63, 0, 392.00, 440.00, 493.88, 0, 440.00, 392.00,
            329.63, 0, 293.66, 329.63, 0, 0, 392.00, 0,
            523.25, 0, 493.88, 440.00, 392.00, 0, 440.00, 493.88,
            587.33, 0, 659.25, 0, 587.33, 493.88, 440.00, 392.00
        ];
        const lf = leadNotes[s];
        if (lf > 0) {
            const mult = highIntensity ? 2 : 1;
            const osc = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc2.type = 'triangle';
            osc.frequency.setValueAtTime(lf * mult, t);
            osc2.frequency.setValueAtTime(lf * mult * 1.005, t); // rich detune
            filter.type = 'lowpass';
            filter.frequency.value = highIntensity ? 3200 : 2100;
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(highIntensity ? 0.14 : 0.11, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.4);
            osc.connect(filter); osc2.connect(filter); filter.connect(g); g.connect(bgmGain);
            sendReverb(g, 0.25);
            osc.start(t); osc2.start(t);
            osc.stop(t + stepDur * 2.5); osc2.stop(t + stepDur * 2.5);
        }
    }

    function scheduleMenuStep(step, t) {
        const s = step % 16;
        const stepDur = 60 / 104 / 4; // 104 BPM atmospheric cyberpunk-dojo groove

        // Sub pulse
        const roots = [55.00, 55.00, 65.41, 49.00]; // A1, A1, C2, G1
        if (s % 4 === 0) {
            const root = roots[Math.floor((step % 64) / 16)];
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(root, t);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(340, t);
            filter.frequency.exponentialRampToValueAtTime(110, t + stepDur * 3.8);
            g.gain.setValueAtTime(0.24, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 3.9);
            osc.connect(filter); filter.connect(g); g.connect(bgmGain);
            osc.start(t); osc.stop(t + stepDur * 4);
        }

        // Japanese Hirajoshi Pentatonic Arpeggio
        const arp = [220, 246.94, 261.63, 329.63, 349.23, 440, 349.23, 329.63];
        if (s % 2 === 0) {
            const note = arp[(s / 2 + Math.floor(step / 16)) % arp.length];
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note * 2, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.09, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.2);
            osc.connect(g); g.connect(bgmGain);
            sendReverb(g, 0.45);
            osc.start(t); osc.stop(t + stepDur * 2.3);
        }

        // Soft kick on 0 and 10
        if (s === 0 || s === 10) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(110, t);
            osc.frequency.exponentialRampToValueAtTime(38, t + 0.1);
            g.gain.setValueAtTime(0.32, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g); g.connect(bgmGain);
            osc.start(t); osc.stop(t + 0.14);
        }
    }

    function schedulerTick() {
        if (!currentTrack || !ctx || isMuted) return;
        const stepDur = currentTrack === 'battle' ? (60 / 146 / 4) : (60 / 104 / 4);
        while (nextNoteTime < ctx.currentTime + 0.14) {
            if (currentTrack === 'battle') scheduleBattleStep(currentStep, nextNoteTime);
            else scheduleMenuStep(currentStep, nextNoteTime);
            nextNoteTime += stepDur;
            currentStep++;
        }
    }

    function startTrack(trackName) {
        if (currentTrack === trackName && bgmTimer) return;
        stopBGM();
        currentTrack = trackName;
        if (isMuted) return;
        init();
        if (!ctx) return;
        currentStep = 0;
        nextNoteTime = ctx.currentTime + 0.06;
        bgmTimer = setInterval(schedulerTick, 35);
    }

    function stopBGM() {
        if (bgmTimer) {
            clearInterval(bgmTimer);
            bgmTimer = null;
        }
        currentTrack = null;
    }

    function setIntensity(intense) {
        highIntensity = !!intense;
    }

    function toggleMute() {
        isMuted = !isMuted;
        localStorage.setItem('animeClash2_muted', String(isMuted));
        if (masterGain && ctx) {
            masterGain.gain.setValueAtTime(isMuted ? 0 : 1, ctx.currentTime);
        }
        if (isMuted) {
            if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
        } else {
            init();
            if (currentTrack) {
                const track = currentTrack;
                currentTrack = null;
                startTrack(track);
            }
        }
        return isMuted;
    }

    function setSfxVolume(v) {
        sfxVolume = Math.max(0, Math.min(1, v));
        localStorage.setItem('animeClash2_sfxVol', String(sfxVolume));
        if (sfxGain && ctx) sfxGain.gain.setValueAtTime(sfxVolume, ctx.currentTime);
    }

    function setBgmVolume(v) {
        bgmVolume = Math.max(0, Math.min(1, v));
        localStorage.setItem('animeClash2_bgmVol', String(bgmVolume));
        if (bgmGain && ctx) bgmGain.gain.setValueAtTime(bgmVolume * 0.48, ctx.currentTime);
    }

    return {
        init,
        playSFX,
        startMenuBGM: () => startTrack('menu'),
        startBattleBGM: () => startTrack('battle'),
        stopBGM,
        setIntensity,
        toggleMute,
        setSfxVolume,
        setBgmVolume,
        isMuted: () => isMuted,
        getSfxVolume: () => sfxVolume,
        getBgmVolume: () => bgmVolume
    };
})();
