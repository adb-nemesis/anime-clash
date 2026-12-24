/* ============================================================
   ANIME CLASH 2.0 — CONFIGURATION, FIGHTERS & STAGE DATABASE
   ============================================================ */

window.AC = window.AC || {};

AC.CONFIG = {
    WIDTH: 1280,
    HEIGHT: 720,
    FLOOR_Y: 660,
    FIXED_DT: 1000 / 60,

    // Competitive Medium-Snappy Anime Physics
    GRAVITY: 0.96,
    TERMINAL_VELOCITY: 16,
    BASE_MOVE_SPEED: 10.6,
    JUMP_POWER: -17.4,
    DOUBLE_JUMP_POWER: -15.6,
    DASH_SPEED: 28,
    DASH_DURATION: 8,
    DASH_COOLDOWN: 18,

    // Combat Numbers
    MAX_HEALTH: 1000,
    MAX_GUARD: 100,
    GUARD_REGEN: 0.35,
    PARRY_WINDOW: 9,        // frames (~150ms) for Perfect Parry
    SPECIAL_COST: 30,       // energy cost for Signature Special
    ULTIMATE_COST: 100,     // energy cost for Ultimate
    BEAM_GROW_SPEED: 28,
    BEAM_MAX_LENGTH: 1320,
    CLASH_DURATION: 165,    // ~2.75s interactive mash battle
    COMBO_TIMEOUT: 95,
    AWAKENED_HP_RATIO: 0.30
};

AC.CHARACTERS = {
    goku: {
        name: 'Goku',
        jpName: '孫悟空',
        archetype: 'ALL-ROUNDER',
        color: '#ff6a00',
        sec: '#0044cc',
        accent: '#00f0ff',
        hair: '#141418',
        awakenedHair: '#ffe135',
        skin: '#ffe0bd',
        auraColor: '#ffdd33',
        weapon: 'brawler',
        projType: 'beam',
        projColor: '#00e5ff',
        specialName: 'Instant Transmission',
        specialType: 'blink_strike',
        specialDesc: 'Vanish behind your foe for a shockwave strike',
        ultName: 'Kamehameha',
        ultJp: 'かめはめ波',
        meleeSfx: 'punch',
        stats: { spd: 86, pwr: 84, rng: 78 },
        speedMult: 1.04,
        powerMult: 1.02,
        reach: 102
    },
    vegeta: {
        name: 'Vegeta',
        jpName: 'ベジータ',
        archetype: 'AGGRESSIVE ZONER',
        color: '#1e4dff',
        sec: '#f0f2f7',
        accent: '#ffcc00',
        hair: '#111116',
        awakenedHair: '#ffe135',
        skin: '#ffe0bd',
        auraColor: '#ffcf33',
        weapon: 'brawler',
        projType: 'beam',
        projColor: '#ffcc00',
        specialName: 'Galick Barrage',
        specialType: 'ki_volley',
        specialDesc: 'Unleash 3 rapid golden ki blasts',
        ultName: 'Final Flash',
        ultJp: 'ファイナルフラッシュ',
        meleeSfx: 'punch',
        stats: { spd: 84, pwr: 88, rng: 88 },
        speedMult: 1.03,
        powerMult: 1.06,
        reach: 98
    },
    naruto: {
        name: 'Naruto',
        jpName: 'うずまきナルト',
        archetype: 'RUSHDOWN',
        color: '#ff7b00',
        sec: '#18181f',
        accent: '#00b4ff',
        hair: '#ffd22b',
        awakenedHair: '#fff066',
        skin: '#ffdbac',
        auraColor: '#ff8800',
        weapon: 'ninja',
        projType: 'shuriken',
        projColor: '#00d4ff',
        specialName: 'Shadow Clone Rush',
        specialType: 'clone_rush',
        specialDesc: 'Launch a dashing shadow clone to break guard',
        ultName: 'Rasenshuriken',
        ultJp: '螺旋手裏剣',
        meleeSfx: 'punch',
        stats: { spd: 95, pwr: 78, rng: 80 },
        speedMult: 1.12,
        powerMult: 0.96,
        reach: 98
    },
    sasuke: {
        name: 'Sasuke',
        jpName: 'うちはサスケ',
        archetype: 'ASSASSIN',
        color: '#e8ecf5',
        sec: '#2b2250',
        accent: '#66d9ff',
        hair: '#161626',
        awakenedHair: '#292948',
        skin: '#f4cba0',
        auraColor: '#7755ff',
        weapon: 'sword',
        projType: 'fire',
        projColor: '#ff4800',
        specialName: 'Chidori Thrust',
        specialType: 'chidori',
        specialDesc: 'Lightning-charged high-speed piercing lunge',
        ultName: 'Fireball Jutsu',
        ultJp: '豪火球の術',
        meleeSfx: 'sword',
        stats: { spd: 94, pwr: 84, rng: 84 },
        speedMult: 1.10,
        powerMult: 1.02,
        reach: 118
    },
    luffy: {
        name: 'Luffy',
        jpName: 'モンキー・D・ルフィ',
        archetype: 'MID-RANGE BRAWLER',
        color: '#d9162a',
        sec: '#1e54b5',
        accent: '#ffd000',
        hair: '#141418',
        awakenedHair: '#141418',
        skin: '#ebb882',
        auraColor: '#ff77aa',
        weapon: 'stretchy',
        projType: 'fist',
        projColor: '#ffbb77',
        specialName: 'Gum-Gum Gatling',
        specialType: 'gatling',
        specialDesc: 'Rapid-fire elastic multi-hit punch flurry',
        ultName: 'Gum-Gum Bazooka',
        ultJp: 'ゴムゴムのバズーカ',
        meleeSfx: 'punch',
        stats: { spd: 85, pwr: 86, rng: 96 },
        speedMult: 1.03,
        powerMult: 1.03,
        reach: 158
    },
    zoro: {
        name: 'Zoro',
        jpName: 'ロロノア・ゾロ',
        archetype: 'SWORDSMAN',
        color: '#f2f5f2',
        sec: '#0f6e33',
        accent: '#00ff66',
        hair: '#12c75a',
        awakenedHair: '#33ff88',
        skin: '#dcb286',
        auraColor: '#00ff66',
        weapon: 'sword',
        projType: 'slash',
        projColor: '#00ff66',
        specialName: 'Onigiri Blink',
        specialType: 'onigiri',
        specialDesc: 'Flash-step through the opponent with triple blades',
        ultName: 'Pound Phoenix',
        ultJp: '煩悩鳳',
        meleeSfx: 'sword',
        stats: { spd: 86, pwr: 92, rng: 92 },
        speedMult: 1.04,
        powerMult: 1.09,
        reach: 136
    },
    tanjiro: {
        name: 'Tanjiro',
        jpName: '竈門炭治郎',
        archetype: 'TECHNICAL BLADE',
        color: '#00c46c',
        sec: '#16161d',
        accent: '#00aaff',
        hair: '#6b121c',
        awakenedHair: '#9c1a27',
        skin: '#ffdbac',
        auraColor: '#00aaff',
        weapon: 'sword',
        projType: 'water',
        projColor: '#0099ff',
        specialName: 'Water Wheel',
        specialType: 'water_wheel',
        specialDesc: 'Rising spinning aquatic slash that launches foes',
        ultName: 'Water Dragon',
        ultJp: '生生流転',
        meleeSfx: 'sword',
        stats: { spd: 90, pwr: 82, rng: 88 },
        speedMult: 1.07,
        powerMult: 1.00,
        reach: 130
    },
    muzan: {
        name: 'Muzan',
        jpName: '鬼舞辻無惨',
        archetype: 'WHIP CONTROL',
        color: '#191922',
        sec: '#f5f5fa',
        accent: '#ff1e3c',
        hair: '#101014',
        awakenedHair: '#e8e8f0',
        skin: '#f5f0f2',
        auraColor: '#ff1144',
        weapon: 'whip',
        projType: 'whip',
        projColor: '#e6002e',
        specialName: 'Blood Whip Lash',
        specialType: 'whip_pull',
        specialDesc: 'Long-range crimson tendril that yanks opponents in',
        ultName: 'Demon Whips',
        ultJp: '黒血枳棘',
        meleeSfx: 'whip',
        stats: { spd: 84, pwr: 88, rng: 95 },
        speedMult: 1.02,
        powerMult: 1.06,
        reach: 146
    },
    gojo: {
        name: 'Gojo',
        jpName: '五条悟',
        archetype: 'TACTICAL POWER',
        color: '#1b1e2e',
        sec: '#10121c',
        accent: '#b44dff',
        hair: '#f4f8ff',
        awakenedHair: '#ffffff',
        skin: '#ffe0bd',
        auraColor: '#aa44ff',
        weapon: 'brawler',
        projType: 'hollow',
        projColor: '#a822ff',
        specialName: 'Lapse: Blue',
        specialType: 'blue_pull',
        specialDesc: 'Gravitational singularity that pulls and crushes foes',
        ultName: 'Hollow Purple',
        ultJp: '虚式・茈',
        meleeSfx: 'magic',
        stats: { spd: 90, pwr: 92, rng: 90 },
        speedMult: 1.08,
        powerMult: 1.08,
        reach: 108
    },
    sukuna: {
        name: 'Sukuna',
        jpName: '両面宿儺',
        archetype: 'RELENTLESS BRUISER',
        color: '#f2ece6',
        sec: '#1a1216',
        accent: '#ff2442',
        hair: '#ff8fb8',
        awakenedHair: '#ff6699',
        skin: '#f0c4b8',
        auraColor: '#ff1a3c',
        weapon: 'claw',
        projType: 'cleave',
        projColor: '#ff2244',
        specialName: 'Dismantle',
        specialType: 'dismantle',
        specialDesc: 'Razor-fast flying crimson slash wave',
        ultName: 'Cleave',
        ultJp: '捌',
        meleeSfx: 'sword',
        stats: { spd: 88, pwr: 96, rng: 86 },
        speedMult: 1.06,
        powerMult: 1.12,
        reach: 112
    },
    deku: {
        name: 'Deku',
        jpName: '緑谷出久',
        archetype: 'MOBILITY STRIKER',
        color: '#008c64',
        sec: '#14181e',
        accent: '#44ffbb',
        hair: '#0b5c42',
        awakenedHair: '#22ffaa',
        skin: '#ffe0bd',
        auraColor: '#33ffaa',
        weapon: 'brawler',
        projType: 'smash',
        projColor: '#55ffbb',
        specialName: 'Air Force Flick',
        specialType: 'air_force',
        specialDesc: 'Compressed emerald shockwave blast with pushback',
        ultName: 'Detroit Smash',
        ultJp: 'デトロイトスマッシュ',
        meleeSfx: 'heavy_punch',
        stats: { spd: 94, pwr: 88, rng: 80 },
        speedMult: 1.11,
        powerMult: 1.05,
        reach: 104
    },
    bakugo: {
        name: 'Bakugo',
        jpName: '爆豪勝己',
        archetype: 'EXPLOSIVE RUSHDOWN',
        color: '#191a20',
        sec: '#ff6a00',
        accent: '#ffaa00',
        hair: '#f7d87c',
        awakenedHair: '#ffee88',
        skin: '#ffe0bd',
        auraColor: '#ff7700',
        weapon: 'brawler',
        projType: 'explosion',
        projColor: '#ff8800',
        specialName: 'Blast Rush',
        specialType: 'blast_rush',
        specialDesc: 'Nitro-propelled explosive lunging detonation',
        ultName: 'Howitzer Impact',
        ultJp: 'ハウザーインパクト',
        meleeSfx: 'explosion',
        stats: { spd: 92, pwr: 93, rng: 78 },
        speedMult: 1.09,
        powerMult: 1.10,
        reach: 106
    }
};

AC.MAPS = {
    tournament: {
        name: 'World Tournament',
        desc: 'Sunlit martial arts ring with cheering crowds & stone pillars',
        bg1: '#2382f5',
        bg2: '#b8e0ff',
        floor: '#dfd0a5',
        line: '#8f7742',
        accent: '#3aa0ff',
        ambient: 'dust',
        platforms: [],
        hazards: []
    },
    ruins: {
        name: 'Sky Ruins',
        desc: 'Floating citadel platforms high above sunlit cloud layers',
        bg1: '#151c3a',
        bg2: '#374c7c',
        floor: '#5d6580',
        line: '#282d44',
        accent: '#8cb4ff',
        ambient: 'clouds',
        platforms: [
            { x: 185, y: 495, w: 220 },
            { x: 875, y: 495, w: 220 },
            { x: 525, y: 315, w: 230 }
        ],
        hazards: []
    },
    volcano: {
        name: 'Volcano Core',
        desc: 'Obsidian cavern split by a molten magma pit hazard',
        bg1: '#290505',
        bg2: '#6b1300',
        floor: '#2d2628',
        line: '#ff4800',
        accent: '#ff4800',
        ambient: 'embers',
        platforms: [
            { x: 520, y: 440, w: 240 }
        ],
        hazards: [
            { x: 455, y: 658, w: 370, h: 62, color: '#ff3300', type: 'lava' }
        ]
    },
    castle: {
        name: 'Infinity Castle',
        desc: 'Endless inverted staircases, glowing lanterns & shoji halls',
        bg1: '#1f100a',
        bg2: '#4a2514',
        floor: '#5a361f',
        line: '#ffae42',
        accent: '#ffae42',
        ambient: 'lanterns',
        platforms: [
            { x: 110, y: 420, w: 240 },
            { x: 930, y: 470, w: 240 },
            { x: 530, y: 270, w: 220 }
        ],
        hazards: []
    },
    shibuya: {
        name: 'Shibuya Night',
        desc: 'Rain-soaked cyberpunk intersection lit by neon billboards',
        bg1: '#070614',
        bg2: '#230b38',
        floor: '#1f202c',
        line: '#ff33aa',
        accent: '#ff22cc',
        ambient: 'rain',
        platforms: [],
        hazards: []
    },
    ua: {
        name: 'U.A. Stadium',
        desc: 'Pro hero sports arena with live jumbotron & center platform',
        bg1: '#2b7de9',
        bg2: '#c9e8ff',
        floor: '#d4dce6',
        line: '#0055ff',
        accent: '#00aaff',
        ambient: 'wind',
        platforms: [
            { x: 400, y: 465, w: 480 }
        ],
        hazards: []
    },
    leaf: {
        name: 'Hidden Leaf Village',
        desc: 'Sunset rooftops beneath the Hokage Rock & drifting sakura',
        bg1: '#ff7b4a',
        bg2: '#ffd49c',
        floor: '#8c4b2d',
        line: '#452010',
        accent: '#ff7eb6',
        ambient: 'sakura',
        platforms: [
            { x: 155, y: 445, w: 190 },
            { x: 870, y: 370, w: 220 }
        ],
        hazards: []
    },
    namek: {
        name: 'Planet Namek',
        desc: 'Alien grass plains under three suns & electric skies',
        bg1: '#3fd18d',
        bg2: '#9ff2be',
        floor: '#16663a',
        line: '#0b381f',
        accent: '#00f57a',
        ambient: 'lightning',
        platforms: [
            { x: 220, y: 480, w: 180 },
            { x: 880, y: 480, w: 180 }
        ],
        hazards: []
    }
};

AC.DEFAULT_CONTROLS = {
    p1: {
        left: 'a',
        right: 'd',
        jump: 'w',
        block: 's',
        attack: ' ',
        special: 'r',
        dash: 'q',
        ultimate: 'e'
    },
    p2: {
        left: 'ArrowLeft',
        right: 'ArrowRight',
        jump: 'ArrowUp',
        block: 'ArrowDown',
        attack: 'Enter',
        special: '.',
        dash: '/',
        ultimate: 'Shift'
    }
};

AC.loadControls = function () {
    try {
        const saved = JSON.parse(localStorage.getItem('animeClash2_controls'));
        if (saved && saved.p1 && saved.p2 && saved.p1.special && saved.p2.special) {
            return saved;
        }
    } catch (e) { }
    return JSON.parse(JSON.stringify(AC.DEFAULT_CONTROLS));
};

AC.saveControls = function (controls) {
    try {
        localStorage.setItem('animeClash2_controls', JSON.stringify(controls));
    } catch (e) { }
};

AC.formatKey = function (key) {
    if (!key) return '?';
    if (key === ' ') return 'SPACE';
    if (key === 'ArrowLeft') return '◀';
    if (key === 'ArrowRight') return '▶';
    if (key === 'ArrowUp') return '▲';
    if (key === 'ArrowDown') return '▼';
    return key.toUpperCase();
};
