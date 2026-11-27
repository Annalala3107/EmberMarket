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

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  return texture;
}

/**
 * Generates the 16x16 procedural pixel sprite for the player (Kẻ Gác Đèn).
 * Cloaked underworld toll-keeper holding a glowing amber lantern.
 */
export function createPlayerTexture(): THREE.CanvasTexture {
  const palette: Palette = {
    h: '#141824', // Hat outline
    H: '#242b3d', // Hat body
    s: '#0b0d14', // Shadow face
    e: '#ffd166', // Glowing eyes
    c: '#2a3247', // Cloak outer
    C: '#3c4763', // Cloak highlight
    b: '#6e4c36', // Belt / staff
    g: '#ff9f1c', // Lantern glow
    G: '#fff3b0', // Lantern core
    k: '#12151f', // Boots
  };

  const grid = [
    '......hhhh......',
    '.....hHHHHh.....',
    '....hHHHHHHh....',
    '..hhhhhhhhhhhh..',
    '....hssssssh....',
    '....hse..esh....',
    '....hssssssh....',
    '...hcCCCCCCch...',
    '..hccCCCCCCcch..',
    '..hccCbbbbCcch.g',
    '..hccCCCCCCccbgG',
    '..hccCCCCCCcchgg',
    '...hccCCCCcch...',
    '...hcc....cch...',
    '....kk....kk....',
    '................',
  ];

  return textureFromGrid(grid, palette);
}

/**
 * Generates 3 procedural 16x16 campfire frames for flickering light animation.
 */
export function createCampfireFrames(): THREE.CanvasTexture[] {
  const palette: Palette = {
    w: '#5c3c28', // Wood
    W: '#3d2518', // Charred wood
    r: '#e6482e', // Outer flame
    o: '#ff9633', // Mid flame
    y: '#ffe66d', // Core flame
    s: '#4f5766', // Ash stone
  };

  const frames: string[][] = [
    [
      '.......y........',
      '......ryr.......',
      '.....rooor......',
      '....royyyor.....',
      '....rooyoor.....',
      '...rroyyyorr....',
      '...rooyyyoor....',
      '...rrooooorr....',
      '....rrooorr.....',
      '.....rroor......',
      '...WWWWwWWWW....',
      '..wWWWWWWWWWw...',
      '.ssWWWWwWWWWss..',
      '.sssssssssssss..',
      '..sssssssssss...',
      '................',
    ],
    [
      '........r.......',
      '......ryy.......',
      '.....rooorr.....',
      '....rooyyor.....',
      '...rroyyyor.....',
      '...rooyyyoor....',
      '...rooyyyoor....',
      '..rrooooooorr...',
      '....rrooorr.....',
      '.....rroor......',
      '...WWWWwWWWW....',
      '..wWWWWWWWWWw...',
      '.ssWWWWwWWWWss..',
      '.sssssssssssss..',
      '..sssssssssss...',
      '................',
    ],
    [
      '......r.........',
      '.......yy.......',
      '.....rooor......',
      '....royyyor.....',
      '...rroyyyoor....',
      '...rooyyyoor....',
      '...rooyyyoorr...',
      '...rrooooorr....',
      '....rrooorr.....',
      '.....rooor......',
      '...WWWWwWWWW....',
      '..wWWWWWWWWWw...',
      '.ssWWWWwWWWWss..',
      '.sssssssssssss..',
      '..sssssssssss...',
      '................',
    ],
  ];

  return frames.map((grid) => textureFromGrid(grid, palette));
}

/**
 * Generates a tileable 64x64 pixel-art stone & ash ground texture.
 */
export function createGroundTexture(): THREE.CanvasTexture {
  const canvas = createPixelCanvas(64, 64);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#141922';
    ctx.fillRect(0, 0, 64, 64);

    // Deterministic stone speckles & subtle tile seams (no Math.random flicker across runs)
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const hash = (x * 73856093) ^ (y * 19349663);
        const mod = Math.abs(hash) % 23;
        if (x % 16 === 0 || y % 16 === 0) {
          ctx.fillStyle = '#0e1219';
          ctx.fillRect(x, y, 1, 1);
        } else if (mod === 0) {
          ctx.fillStyle = '#1d2432';
          ctx.fillRect(x, y, 2, 1);
        } else if (mod === 1) {
          ctx.fillStyle = '#10141c';
          ctx.fillRect(x, y, 1, 1);
        } else if (mod === 2) {
          ctx.fillStyle = '#252d3d';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.generateMipmaps = false;
  return texture;
}
