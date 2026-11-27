import * as THREE from 'three';

type Palette = Record<string, string>;

function createPixelCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
  }
  return canvas;
}

function finalizePixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  return texture;
}

function textureFromGrid(grid: string[], palette: Palette): THREE.CanvasTexture {
  const height = grid.length;
  const width = grid[0]?.length ?? 16;
  const canvas = createPixelCanvas(width, height);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    for (let y = 0; y < height; y++) {
      const row = grid[y];
      for (let x = 0; x < width; x++) {
        const key = row[x];
        const color = palette[key];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  return finalizePixelTexture(canvas);
}

/** 🔵 BẠN (Kẻ Gác Đèn) */
export function createPlayerSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', B: '#ffffff', b: '#ffffff', L: '#ffffff', s: '#ffffff', e: '#ffffff', g: '#ffffff', y: '#ffffff' }
    : {
        o: '#0b132b',
        B: '#2563eb',
        b: '#1d4ed8',
        L: '#60a5fa',
        s: '#0f172a',
        e: '#fef08a',
        g: '#f97316',
        y: '#fde047',
      };

  const grid = [
    '........oooo........',
    '.......oLLLBo.......',
    '......oLLBBBBo......',
    '.....oLLBBBBBBo.....',
    '..ooooLLLLBBBBoooo..',
    '.oBBBBBBBBBBBBBBBBo.',
    '....oossssssssoo....',
    '....ossee..eesso....',
    '....oossssssssoo....',
    '...oLLBBBBBBBBbbo...',
    '..oLLLBBBBBBBBbbbo..',
    '..oLLBBBBBBBBBBbbog.',
    '..oLLBBBBBBBBBBbgyyo',
    '..oLLBBBBBBBBBBbbgyo',
    '...oLLBBBBBBBBbbo.o.',
    '...oLLBBBBBBBBbbo...',
    '....obbb....bbbo....',
    '....oooo....oooo....',
    '....................',
    '....................',
  ];

  return textureFromGrid(grid, palette);
}

/** 🔴 QUÁI CÀN (Grunt) */
export function createGruntSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', R: '#ffffff', r: '#ffffff', L: '#ffffff', e: '#ffffff', h: '#ffffff' }
    : {
        o: '#1f0808',
        R: '#ef4444',
        r: '#b91c1c',
        L: '#f87171',
        e: '#fef08a',
        h: '#fecaca',
      };

  const grid = [
    '..oo..........oo..',
    '.ohho........ohho.',
    '..ohhoooooooohho..',
    '...oLLRRRRRRLLo...',
    '..oLLRRRRRRRRrro..',
    '..oLRReeRReeRrro..',
    '..oLRReeRReeRrro..',
    '..oLRRRRRRRRRrro..',
    '..oLRRooooooRrro..',
    '...oLRRRRRRRrro...',
    '..oLLRRRRRRRRrro..',
    '..oLRRRRRRRRRrro..',
    '...oLRRRRRRRrro...',
    '....orr....rro....',
    '....ooo....ooo....',
    '..................',
  ];

  return textureFromGrid(grid, palette);
}

/** 🔴 KẺ TRỘM THAN (Fire Thief) */
export function createThiefSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', R: '#ffffff', L: '#ffffff', e: '#ffffff' }
    : {
        o: '#2a0610',
        R: '#f43f5e',
        L: '#fb7185',
        e: '#fde047',
      };

  const grid = [
    '.oo..........oo.',
    'oLLo........oLLo',
    'oLLRooooooooRLLo',
    'oLLRRRRRRRRRRLLo',
    '.oLRReeRReeRRLo.',
    '..oLRRRRRRRRRo..',
    '.oLLRRRRRRRRLLo.',
    'oLLRoRRRRRRoRLLo',
    '.oo..oRRRRo..oo.',
    '......oooo......',
  ];

  return textureFromGrid(grid, palette);
}

/** 🔴 QUÁI ĐÁNH XA (Ranged Cultist Đỏ mũ nhọn cầm trượng) */
export function createRangedSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', R: '#ffffff', D: '#ffffff', L: '#ffffff', e: '#ffffff', p: '#ffffff', s: '#ffffff' }
    : {
        o: '#1a0612',
        R: '#e11d48',
        D: '#881337',
        L: '#fda4af',
        e: '#fde047',
        p: '#c084fc',
        s: '#78350f',
      };

  const grid = [
    '.......oooo.......',
    '......oLLRRo......',
    '.....oLLRRRRo.....',
    '....oLLRRRRRRo....',
    '..oooRRRRRRRRooo..',
    '....oossssssoo....',
    '....osee..eeso....',
    '...oLLRRRRRRDDo.p.',
    '..oLLRRRRRRRRDosp.',
    '..oLLRRRRRRRRDos..',
    '..oLLRRRRRRRRDos..',
    '...oLRRRRRRRDDos..',
    '...oLRRRRRRRDDos..',
    '....oDDD..DDDo.o..',
    '....oooo..oooo....',
    '..................',
  ];

  return textureFromGrid(grid, palette);
}

/** 🔴 QUÁI TINH ANH (Elite) */
export function createEliteSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', R: '#ffffff', D: '#ffffff', L: '#ffffff', e: '#ffffff', h: '#ffffff' }
    : {
        o: '#1a0505',
        R: '#dc2626',
        D: '#7f1d1d',
        L: '#f87171',
        e: '#fde047',
        h: '#fef2f2',
      };

  const grid = [
    '.oo................oo.',
    'ohho..............ohho',
    'ohhho....oooo....ohhho',
    '.ohhhoooLLLLLLooohhho.',
    '..ooLLLRRRRRRRRDDDoo..',
    '..oLLRRRRRRRRRRRRDDo..',
    '..oLRRReeeRReeeRRDDo..',
    '..oLRRRRRRRRRRRRRDDo..',
    '.ooLLRRRRooooRRRRDDoo.',
    'oLLRRRRRRRRRRRRRRRRDDo',
    'oLLRRRRRRRRRRRRRRRRDDo',
    'oLLRRRRRRRRRRRRRRRRDDo',
    '.ooLRRRRRRRRRRRRRDDoo.',
    '...oLRRRRRRRRRRRDDo...',
    '...oLRRRRRRRRRRRDDo...',
    '....oDDDo....oDDDo....',
    '....ooooo....ooooo....',
    '......................',
  ];

  return textureFromGrid(grid, palette);
}

/** 👔 BOSS ĐÊM 8: THANH TRA NỢ (Vest công sở âm phủ, mũ chóp, cà vạt máu & sổ nợ phát sáng) */
export function createBossInspectorSprite(
  flashWhite = false,
  enraged = false,
): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? {
        o: '#ffffff',
        S: '#ffffff',
        s: '#ffffff',
        P: '#ffffff',
        t: '#ffffff',
        w: '#ffffff',
        e: '#ffffff',
        b: '#ffffff',
        g: '#ffffff',
      }
    : {
        o: '#0f0518',
        S: enraged ? '#581c87' : '#1e1b4b',
        s: enraged ? '#3b0764' : '#0f172a',
        P: enraged ? '#e879f9' : '#a855f7',
        t: '#ef4444',
        w: '#f8fafc',
        e: enraged ? '#f43f5e' : '#fde047',
        b: '#f59e0b',
        g: '#fef08a',
      };

  const grid = [
    '.......oooooooooo.......',
    '......oSSSSSSSSSSo......',
    '......oSSSSSSSSSSo......',
    '......oPPPPPPPPPPo......',
    '...ooooSSSSSSSSSSoooo...',
    '..oSSSSSSSSSSSSSSSSSSo..',
    '.....oossssssssssoo.....',
    '.....oseee....eeeso.....',
    '.....oossswwwwsssoo.....',
    '...ooSSSSSwttwSSSSSoo...',
    '..oSSSSSSSwttwSSSSSSSo..',
    '.oSSSSSSSSwttwSSSSSSbbo.',
    '.oSSSSSSSSwttwSSSSSbggbo',
    '.oSSSSSSSSSwtwSSSSSbggbo',
    '..oSSSSSSSSStSSSSSSSbbo.',
    '..oSSSSSSSSSSSSSSSSSo...',
    '...oSSSSSSSSSSSSSSSo....',
    '...oSSSSSSooooSSSSSo....',
    '....osssso....osssso....',
    '....ooooo......ooooo....',
  ];

  return textureFromGrid(grid, palette);
}

/** ☄️ CẦU LỬA THIÊN THẠCH TRO (Ultimate npc_ash) */
export function createMeteorSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#290905',
    r: '#dc2626',
    O: '#f97316',
    y: '#facc15',
    w: '#ffffff',
  };

  const grid = [
    '.....oooo.....',
    '...oorrrroo...',
    '..orrOOOOroo..',
    '.orOOyyyyOOro.',
    'orOOyywwyyOOro',
    'orOyywwwwyyOro',
    'orOyywwwwyyOro',
    'orOOyywwyyOOro',
    '.orOOyyyyOOro.',
    '..orrOOOOroo..',
    '...oorrrroo...',
    '.....oooo.....',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 1: GÃ BUÔN TRO (npc_ash — Áo choàng vàng cam rách, vác bao lửa sau lưng) */
export function createAshNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#241404',
    Y: '#facc15',
    y: '#ca8a04',
    L: '#fef08a',
    f: '#ea580c',
    F: '#fb923c',
    s: '#1c1917',
    e: '#ffffff',
  };

  const grid = [
    '......oooooooo......',
    '.....oLLLLLLLLo.....',
    '....oLYYYYYYYYyo....',
    '...ooossssssssooo...',
    '.....ossee.eesso....',
    '....ooossssssooo....',
    '.ffoLLYYYYYYYYyyo...',
    'fFFoLLYYYYYYYYyyyo..',
    'fFFoLLYYYYYYYYyyyo..',
    'offoLLYYYYYYYYyyyo..',
    '...oLLYYYYYYYYyyo...',
    '...oLLYYYYYYYYyyo...',
    '....oyyy....yyyo....',
    '....oooo....oooo....',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 2: BÀ LÃO KHÂU BÓNG (npc_shadow — Lưng còng, áo vàng tím, cầm kéo bạc lớn) */
export function createShadowNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#1a1026',
    Y: '#fde047',
    y: '#a16207',
    p: '#a855f7',
    s: '#e2e8f0',
    k: '#1c1917',
    e: '#f0abfc',
  };

  const grid = [
    '....oooooooo........',
    '...oYYYYYYYYo.......',
    '..oYYYYYYYYYYo......',
    '..ookkkkkkkkoo......',
    '..okee...eekoo......',
    '..ooYYYYYYYYYo...ss.',
    '.oYYYYppppYYYYo.s..s',
    'oYYYYppppppYYYYoss..',
    'oYYYYppppppYYYYo.ss.',
    '.oYYYYppppYYYYo.s..s',
    '..oYYYYYYYYYYo...ss.',
    '...oyyy..yyyo.......',
    '...oooo..oooo.......',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC ĐỘC HÀNH (Set 0: Lửa Tàn Độc Hành — Tinh linh Lửa Vàng) */
export function createSoloNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#291504',
    Y: '#fef08a',
    O: '#f59e0b',
    r: '#ea580c',
    w: '#ffffff',
  };

  const grid = [
    '......oooo......',
    '.....oYYYYo.....',
    '....oYYwwYYo....',
    '...oOYYYYYYOo...',
    '..orOYYYYYYOro..',
    '..orOOYYYYOOro..',
    '...orOOOOOOro...',
    '....orOOOOro....',
    '.....oorroo.....',
    '.......oo.......',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 3: KẺ ĐÁNH CƯỢC (npc_gambler — Mặt nạ cười/khóc vàng đỏ & áo choàng) */
export function createGamblerNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#1a0b12',
    Y: '#facc15',
    w: '#f8fafc',
    r: '#ef4444',
    d: '#881337',
    e: '#0f172a',
  };

  const grid = [
    '.....oooooooo.....',
    '....oYYYYYYYYo....',
    '....oYwwwwrrYo....',
    '....oYwewryeyo....',
    '....oYwwwwrrYo....',
    '...ooYYYYYYYYoo...',
    '..oYYddddddddYYo..',
    '.oYYYdddYYdddYYYo.',
    '.oYYYdddYYdddYYYo.',
    '..oYYddddddddYYo..',
    '...oYYddddddYYo...',
    '...oYYddddddYYo...',
    '....oyy....yyo....',
    '....ooo....ooo....',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 4: CÔNG CHỨNG VIÊN MA (npc_notary — Vest cũ, đầu là chiếc cân công lý vàng) */
export function createNotaryNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#111827',
    Y: '#fde047',
    y: '#ca8a04',
    V: '#334155',
    v: '#1e293b',
    w: '#f1f5f9',
  };

  const grid = [
    '.......oooo.......',
    '..ooooYYYYYYoooo..',
    '.oYYYYoYYYYoYYYYo.',
    '.oYYYY..YY..YYYYo.',
    '..oooo..YY..oooo..',
    '......ooYYoo......',
    '...oooVVwwVVooo...',
    '..oVVVVVwwVVVVVo..',
    '..oVVVVVwwVVVVVo..',
    '..oVVVVVVVVVVVVo..',
    '...oVVVVVVVVVVo...',
    '...oVVVVVVVVVVo...',
    '....ovv....vvo....',
    '....ooo....ooo....',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 5: LINH HỒN LẠC LỐI (npc_soul — Trắng mờ vàng dịu, không mặt, bay lơ lửng) */
export function createSoulNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#1e293b',
    w: '#f8fafc',
    c: '#bae6fd',
    Y: '#fef08a',
  };

  const grid = [
    '.....oooooo.....',
    '...ooccccccOo...',
    '..ocwwwwwwwwco..',
    '..ocwwwwwwwwco..',
    '..ocwwYYYYwwco..',
    '..ocwwwwwwwwco..',
    '...ocwwwwwwco...',
    '...oocwwwwcoo...',
    '....ocwwwwco....',
    '....ocw..wco....',
    '.....oo..oo.....',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟡 NPC 6: CON QUẠ THU NỢ (npc_crow — Quạ đen đội mũ chóp vàng) */
export function createCrowNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#09090b',
    B: '#27272a',
    Y: '#facc15',
    y: '#eab308',
    w: '#fef08a',
  };

  const grid = [
    '.....ooooooo.....',
    '....oBBBBBBBo....',
    '....oYYYYYYYo....',
    '..oooBBBBBBBooo..',
    '...ooBBBBBBBoo...',
    '...oBBBwBYYYYo...',
    '...oBBBBBBBBBo...',
    '..oBBBBBBBBBBBo..',
    '..oBBBBBBBBBBBo..',
    '...oBBBBBBBBBo...',
    '....oBBBBBBBo....',
    '.....oyy..yyo....',
    '.....ooo..ooo....',
  ];

  return textureFromGrid(grid, palette);
}

/** 👻 QUÁI TÀNG HÌNH (Stealth — Bộ 5 Bargain / Đêm 5+) */
export function createStealthSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', P: '#ffffff', L: '#ffffff', e: '#ffffff' }
    : {
        o: '#1e1b4b',
        P: '#6366f1',
        L: '#a5b4fc',
        e: '#f43f5e',
      };

  const grid = [
    '....oooooooo....',
    '...oLLPPPPPPo...',
    '..oLLPPPPPPPPo..',
    '..oLPeePPeePPo..',
    '..oLPPPPPPPPPo..',
    '..oLPPPPPPPPPo..',
    '...oLPPPPPPPo...',
    '...oLP.PP.PPo...',
    '....oo.oo.oo....',
  ];

  return textureFromGrid(grid, palette);
}

/** Đạn quái đánh xa & Boss (Hình cầu pixel đỏ tím) */
export function createProjectileSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#1f0514',
    R: '#f43f5e',
    p: '#e879f9',
    w: '#fff1f2',
  };

  const grid = [
    '..oooo..',
    '.oRRRRo.',
    'oRRppRRo',
    'oRpwwpRo',
    'oRpwwpRo',
    'oRRppRRo',
    '.oRRRRo.',
    '..oooo..',
  ];

  return textureFromGrid(grid, palette);
}

/** 🟠 LỬA TRẠI (Campfire) */
export function createCampfireFrames(): THREE.CanvasTexture[] {
  const palette: Palette = {
    o: '#1c1008',
    w: '#78350f',
    W: '#451a03',
    r: '#ea580c',
    O: '#f97316',
    y: '#facc15',
    Y: '#fef9c3',
    s: '#475569',
  };

  const frames: string[][] = [
    [
      '........oYo.......',
      '.......orYro......',
      '......orOOOro.....',
      '.....orOyyyOro....',
      '.....orOyYyOro....',
      '....orOOyYyOOro...',
      '....orOOyyyOOro...',
      '....orrOOOOOrro...',
      '.....orrOOOrro....',
      '...ooWWWWwWWWWoo..',
      '..owWWWWWWWWWWWwo.',
      '.ossWWWWwWWWWssso.',
      '.osssssssssssssso.',
      '..oooooooooooooo..',
    ],
    [
      '.........oo.......',
      '.......ooYo.......',
      '......orOOOro.....',
      '.....orOyyyOro....',
      '....orOOyYyOro....',
      '....orOOyYyOOro...',
      '....orOOyyyOOro...',
      '...orrOOOOOOOrro..',
      '.....orrOOOrro....',
      '...ooWWWWwWWWWoo..',
      '..owWWWWWWWWWWWwo.',
      '.ossWWWWwWWWWssso.',
      '.osssssssssssssso.',
      '..oooooooooooooo..',
    ],
    [
      '.......oo.........',
      '.......oYoo.......',
      '......orOOOro.....',
      '.....orOyyyOro....',
      '....orOOyYyOOro...',
      '....orOOyYyOOro...',
      '....orOOyyyOOOro..',
      '....orrOOOOOrro...',
      '.....orOOOOro.....',
      '...ooWWWWwWWWWoo..',
      '..owWWWWWWWWWWWwo.',
      '.ossWWWWwWWWWssso.',
      '.osssssssssssssso.',
      '..oooooooooooooo..',
    ],
  ];

  return frames.map((g) => textureFromGrid(g, palette));
}

/** 🟠 CỦI HỒN (Soul Wood) */
export function createSoulWoodSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#271205',
    w: '#9a3412',
    O: '#f97316',
    y: '#fde047',
  };

  const grid = [
    '....oooo....',
    '...oOyyOo...',
    '..oOOyyOOo..',
    '.owwOOOOwwo.',
    'owwwwOOwwwwo',
    'owwwwwwwwwwo',
    '.oooooooooo.',
  ];

  return textureFromGrid(grid, palette);
}

export function createDeadTreeSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#090d16',
    t: '#1e293b',
    L: '#334155',
  };

  const grid = [
    '..oo........oo..',
    '..oLo......oLo..',
    '...oLo..oo.oLo..',
    '...ooLooLLooLo..',
    '.....ooLLttto...',
    '......oLLtto....',
    '......oLLtto....',
    '......oLLtto....',
    '.....ooLLttoo...',
    '....oLLttttLLo..',
    '....oooooooooo..',
  ];

  return textureFromGrid(grid, palette);
}

export function createLanternPostSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#090d16',
    p: '#334155',
    c: '#60a5fa',
    w: '#e0f2fe',
  };

  const grid = [
    '...oooooo...',
    '..oppppppo..',
    '..op.oo.po..',
    '..op.cw.po..',
    '..op.oo.po..',
    '...oppppo...',
    '....oppo....',
    '....oppo....',
    '....oppo....',
    '....oppo....',
    '...oppppo...',
    '...oooooo...',
  ];

  return textureFromGrid(grid, palette);
}

export function createGroundTexture(): THREE.CanvasTexture {
  const canvas = createPixelCanvas(64, 64);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Don't Starve Together dark hand-inked charcoal earth base
    ctx.fillStyle = '#161210';
    ctx.fillRect(0, 0, 64, 64);

    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const h1 = Math.abs((x * 73856093) ^ (y * 19349663));
        const h2 = Math.abs((x * 83492791) ^ (y * 2971215073));
        const m1 = h1 % 37;
        const m2 = h2 % 29;

        if (m1 === 0) {
          // Hand-drawn rough ash crack / pebble stroke
          ctx.fillStyle = '#0d0a09';
          ctx.fillRect(x, y, 2, 1);
        } else if (m1 === 1 || m1 === 2) {
          // Warm dark soil patch
          ctx.fillStyle = '#221c18';
          ctx.fillRect(x, y, 1, 1);
        } else if (m2 === 0) {
          // Subtle dry tuft / scratch hatching
          ctx.fillStyle = '#2b231d';
          ctx.fillRect(x, y, 1, 2);
        } else if ((x + y * 3) % 41 === 0) {
          ctx.fillStyle = '#1b1613';
          ctx.fillRect(x, y, 2, 1);
        }
      }
    }
  }

  const texture = finalizePixelTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  return texture;
}
