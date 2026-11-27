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

/**
 * 🔵 BẠN (Kẻ Gác Đèn) — 20x20 2D Pixel Sprite (Tông Xanh Lam rõ nét + viền tối sắc cạnh).
 */
export function createPlayerSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? {
        o: '#ffffff',
        B: '#ffffff',
        b: '#ffffff',
        L: '#ffffff',
        s: '#ffffff',
        e: '#ffffff',
        g: '#ffffff',
        y: '#ffffff',
      }
    : {
        o: '#0b132b', // Crisp dark pixel outline
        B: '#2563eb', // Primary royal blue cloak/hat
        b: '#1d4ed8', // Shaded blue
        L: '#60a5fa', // Highlight cyan-blue
        s: '#0f172a', // Shadowed face under brim
        e: '#fef08a', // Glowing pixel eyes
        g: '#f97316', // Small lantern frame
        y: '#fde047', // Lantern core light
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

/**
 * 🔴 QUÁI CÀN (Grunt) — 18x18 2D Pixel Sprite (Quỷ Đỏ có sừng).
 */
export function createGruntSprite(flashWhite = false): THREE.CanvasTexture {
  const palette: Palette = flashWhite
    ? { o: '#ffffff', R: '#ffffff', r: '#ffffff', L: '#ffffff', e: '#ffffff', h: '#ffffff' }
    : {
        o: '#1f0808',
        R: '#ef4444', // Vivid Red
        r: '#b91c1c', // Deep Red shade
        L: '#f87171', // Highlight Red
        e: '#fef08a', // Yellow eyes
        h: '#fecaca', // Horns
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

/**
 * 🔴 KẺ TRỘM THAN (Fire Thief) — 16x16 2D Pixel Sprite (Bướm lửa / Tiểu quỷ Đỏ Hồng).
 */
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

/**
 * 🔴 QUÁI TINH ANH (Elite) — 22x22 2D Pixel Sprite (Giáp sĩ Đỏ Thẫm khổng lồ).
 */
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

/**
 * 🟡 NPC GIAO DỊCH — 20x22 2D Pixel Sprite (Thương nhân Áo Vàng đội mũ chóp).
 */
export function createNpcSprite(): THREE.CanvasTexture {
  const palette: Palette = {
    o: '#241a04',
    Y: '#facc15', // Bright Gold/Yellow
    y: '#ca8a04', // Shaded Gold
    L: '#fef08a', // Highlight Yellow
    h: '#451a03', // Dark Merchant Hat
    s: '#1c1917', // Mask shadow
    e: '#ffffff', // Glowing eyes
  };

  const grid = [
    '......oooooooo......',
    '.....ohhhhhhhho.....',
    '.....ohhhhhhhho.....',
    '.....oLLLLLLLLo.....',
    '..oooohhhhhhhhhoooo.',
    '.....oossssssoo.....',
    '.....osee..eeso.....',
    '.....oossssssoo.....',
    '....oLLYYYYYYyyo....',
    '...oLLYYYYYYYYyyo...',
    '..oLLYYYYYYYYYYyyo..',
    '..oLLYYYooooYYYYyo..',
    '..oLLYYYYYYYYYYyyo..',
    '..oLLYYYYYYYYYYyyo..',
    '...oLLYYYYYYYYyyo...',
    '...oLLYYYYYYYYyyo...',
    '....oyyy....yyyo....',
    '....oooo....oooo....',
  ];

  return textureFromGrid(grid, palette);
}

/**
 * 🟠 LỬA TRẠI (Campfire) — 3 frames 18x18 2D Pixel Sprite (Ngọn lửa Cam bập bùng).
 */
export function createCampfireFrames(): THREE.CanvasTexture[] {
  const palette: Palette = {
    o: '#1c1008',
    w: '#78350f',
    W: '#451a03',
    r: '#ea580c', // Deep Orange
    O: '#f97316', // Bright Orange
    y: '#facc15', // Golden Flame
    Y: '#fef9c3', // Hot Core
    s: '#475569', // Stone ring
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

/**
 * 🟠 CỦI HỒN (Soul Wood) — 12x12 2D Pixel Sprite (Khúc củi cháy cam rực).
 */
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

/**
 * Cây khô 2D Cutout & Cột đèn ranh giới 2D Cutout quanh rìa sân (tạo chiều sâu 2.5D chuẩn Don't Starve / Cult of the Lamb).
 */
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

/**
 * Mặt sân đá cuội Pixel Art 64x64 (`NearestFilter`).
 */
export function createGroundTexture(): THREE.CanvasTexture {
  const canvas = createPixelCanvas(64, 64);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 64, 64);

    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const hash = (x * 73856093) ^ (y * 19349663);
        const mod = Math.abs(hash) % 23;
        if (x % 16 === 0 || y % 16 === 0) {
          ctx.fillStyle = '#0d1118';
          ctx.fillRect(x, y, 1, 1);
        } else if (mod === 0) {
          ctx.fillStyle = '#1f2737';
          ctx.fillRect(x, y, 2, 1);
        } else if (mod === 1) {
          ctx.fillStyle = '#10141d';
          ctx.fillRect(x, y, 1, 1);
        } else if (mod === 2) {
          ctx.fillStyle = '#283246';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  const texture = finalizePixelTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  return texture;
}
