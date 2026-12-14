// Hybrid Hand-Drawn PNG Sprite Loader + Seamless Jiangnan Pixel Tile & Autotile Artist
// Polish Waves 1-3: Organic flagstones, connected soil beds, crop-family growth stages,
// reeds, stone tea table, rainwater jar, signposts, and miniature crop thumbnails on seed packets!

import { TILE_SIZE } from './constants.js';

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

function drawMatrix(ctx, rows, palette, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
}

function hash2(x, y, seed = 0) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn('Sprite missing:', url);
      resolve(null);
    };
    img.src = url;
  });
}

export const SEASON_PALETTES = {
  spring: {
    grassBase: '#7b9f4e',
    grassLight: '#90b45c',
    grassHi: '#a9ca6e',
    grassShade: '#65873e',
    grassDeep: '#4d6c2f',
    meadowBase: '#87aa54',
    meadowLight: '#9cbd64',
    meadowShade: '#709243',
    flower1: '#ffd2de',
    flower2: '#fff2b0',
    flower3: '#f293ab',
  },
  summer: {
    grassBase: '#689343',
    grassLight: '#7da84f',
    grassHi: '#96c260',
    grassShade: '#537c35',
    grassDeep: '#3f6227',
    meadowBase: '#739e4b',
    meadowLight: '#88b359',
    meadowShade: '#5e883c',
    flower1: '#ffe66d',
    flower2: '#ffffff',
    flower3: '#ffb3c6',
  },
  autumn: {
    grassBase: '#9ea049',
    grassLight: '#b4b559',
    grassHi: '#cbc96c',
    grassShade: '#86873a',
    grassDeep: '#6b6c2c',
    meadowBase: '#a8a351',
    meadowLight: '#bdb763',
    meadowShade: '#908c41',
    flower1: '#f0b846',
    flower2: '#e07a3d',
    flower3: '#f7d86a',
  },
  winter: {
    grassBase: '#87a28e',
    grassLight: '#9cb7a3',
    grassHi: '#c7dcd0',
    grassShade: '#6f8a77',
    grassDeep: '#57715f',
    meadowBase: '#90aa97',
    meadowLight: '#a5bfac',
    meadowShade: '#799380',
    flower1: '#eef7fa',
    flower2: '#d9ecf5',
    flower3: '#ffffff',
  },
};

const PNG_MANIFEST = {
  house: 'assets/sprites/house.png',
  shop: 'assets/sprites/shop.png',
  well: 'assets/sprites/well.png',
  bridge: 'assets/sprites/bridge.png',
  landmark_lantern: 'assets/sprites/lantern.png',
  landmark_sprinkler: 'assets/sprites/sprinkler.png',
  tree_peach: 'assets/sprites/tree_peach.png',
  tree_bamboo: 'assets/sprites/tree_bamboo.png',
  tree_camphor: 'assets/sprites/tree_camphor.png',
  tree_osmanthus: 'assets/sprites/tree_osmanthus.png',
  crop_bokchoy: 'assets/sprites/crop_bokchoy.png',
  crop_radish: 'assets/sprites/crop_radish.png',
  crop_scallion: 'assets/sprites/crop_scallion.png',
  crop_gourd: 'assets/sprites/crop_gourd.png',
  crop_tomato: 'assets/sprites/crop_tomato.png',
  crop_pumpkin: 'assets/sprites/crop_pumpkin.png',
  crop_strawberry: 'assets/sprites/crop_strawberry.png',
  crop_corn: 'assets/sprites/crop_corn.png',
  crop_rice: 'assets/sprites/crop_rice.png',
  crop_tea: 'assets/sprites/crop_tea.png',
  prop_lotus: 'assets/sprites/prop_lotus.png',
  prop_shoot: 'assets/sprites/prop_shoot.png',
  prop_basket: 'assets/sprites/prop_basket.png',
  prop_noticeboard: 'assets/sprites/prop_noticeboard.png',
  prop_scarecrow: 'assets/sprites/prop_scarecrow.png',
  prop_tray: 'assets/sprites/prop_tray.png',
  farmer_down: 'assets/sprites/farmer_down.png',
  farmer_up: 'assets/sprites/farmer_up.png',
  farmer_right: 'assets/sprites/farmer_right.png',
  npc_granny: 'assets/sprites/npc_granny.png',
  cat_sleep: 'assets/sprites/cat_sleep.png',
  cat_walk: 'assets/sprites/cat_walk.png',
  hen_white: 'assets/sprites/hen_white.png',
  hen_brown: 'assets/sprites/hen_brown.png',
};

export async function loadAllAssets() {
  const png = {};
  const entries = Object.entries(PNG_MANIFEST);
  const loaded = await Promise.all(entries.map(([, url]) => loadImage(url)));
  entries.forEach(([key], i) => {
    png[key] = loaded[i];
  });

  const flipH = (img) => {
    if (!img) return null;
    const c = createCanvas(img.width, img.height);
    const ctx = c.getContext('2d');
    ctx.translate(img.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    return c;
  };
  png.farmer_left = flipH(png.farmer_right);
  png.cat_walk_left = flipH(png.cat_walk);
  png.hen_white_left = flipH(png.hen_white);
  png.hen_brown_left = flipH(png.hen_brown);

  const tiles = buildTerrainTiles();
  const earlyStages = buildCropGrowthStages();
  const icons = buildUIIcons(png);

  return { png, tiles, earlyStages, icons };
}

function buildTerrainTiles() {
  const S = TILE_SIZE; // 24
  const tiles = {
    grass: {},
    meadow: {},
    dirt: [],
    flagstone: {}, // season -> [4 organic stepping-stone variants blending naturally into that season's grass!]
    courtyard: [],
    water: [],
    pier: null,
    stoneBridgeV: null,
    soilFert: null,
    bambooFenceH: null,
    bambooFenceV: null,
    bambooFencePost: null,
    stoneWallH: null,
    weed: null,
    reeds: null,
    flowerCluster: [],
    mossStone: null,
    waterJar: null,
    teaTable: null,
    signpost: null,
  };

  for (const [season, pal] of Object.entries(SEASON_PALETTES)) {
    // 1. Seasonal Grass (8 lush organic variants)
    tiles.grass[season] = [];
    for (let v = 0; v < 8; v++) {
      const c = createCanvas(S, S);
      const ctx = c.getContext('2d');
      px(ctx, 0, 0, pal.grassBase, S, S);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const r = hash2(x, y, v * 23 + 7);
          if (r < 0.14) px(ctx, x, y, pal.grassLight);
          else if (r > 0.90) px(ctx, x, y, pal.grassShade);
        }
      }
      if (v % 2 === 1) {
        const bx = 4 + ((v * 5) % 14);
        const by = 6 + ((v * 7) % 12);
        px(ctx, bx, by, pal.grassDeep, 1, 2);
        px(ctx, bx + 1, by - 1, pal.grassHi, 1, 2);
        px(ctx, bx + 2, by, pal.grassShade, 1, 2);
      }
      if (v === 2 || v === 5) {
        const cx = v === 2 ? 6 : 15;
        const cy = v === 2 ? 14 : 7;
        px(ctx, cx, cy, pal.grassDeep, 2, 1);
        px(ctx, cx - 1, cy - 1, pal.grassLight, 2, 1);
        px(ctx, cx + 1, cy - 2, pal.grassHi, 2, 1);
      }
      if (v === 4 || v === 7) {
        const fx = v === 4 ? 14 : 7;
        const fy = v === 4 ? 15 : 9;
        const fc = v === 4 ? pal.flower1 : pal.flower2;
        px(ctx, fx, fy + 2, pal.grassDeep, 1, 2);
        px(ctx, fx - 1, fy, fc, 3, 1);
        px(ctx, fx, fy - 1, fc, 1, 3);
        px(ctx, fx, fy, '#f2c249', 1, 1);
      }
      tiles.grass[season].push(c);
    }

    // 2. Farmable Rich Meadow (4 variants)
    tiles.meadow[season] = [];
    for (let v = 0; v < 4; v++) {
      const c = createCanvas(S, S);
      const ctx = c.getContext('2d');
      px(ctx, 0, 0, pal.meadowBase, S, S);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const r = hash2(x, y, v * 41 + 19);
          if (r < 0.18) px(ctx, x, y, pal.meadowLight);
          else if (r > 0.87) px(ctx, x, y, pal.meadowShade);
        }
      }
      if (v === 1 || v === 3) {
        px(ctx, 7 + v * 2, 15, pal.grassShade, 2, 1);
        px(ctx, 8 + v * 2, 14, pal.grassHi, 1, 1);
      }
      tiles.meadow[season].push(c);
    }

    // 3. Organic Jiangnan Stepping Flagstones (青石板路 — warm irregular rounded slabs nestled in mossy earth/grass!)
    tiles.flagstone[season] = [];
    const slabLayouts = [
      [[2, 2, 11, 9], [14, 3, 8, 9], [3, 13, 9, 9], [13, 13, 10, 9]],
      [[1, 2, 13, 8], [15, 2, 8, 10], [2, 12, 10, 10], [13, 14, 9, 8]],
      [[2, 1, 9, 10], [12, 2, 11, 9], [1, 13, 12, 9], [14, 12, 9, 10]],
      [[3, 2, 10, 9], [14, 1, 9, 10], [2, 12, 9, 10], [12, 13, 11, 9]],
    ];
    for (let v = 0; v < 4; v++) {
      const c = createCanvas(S, S);
      const ctx = c.getContext('2d');
      // Warm sandy-mossy earth bed with gentle seasonal grass edge tufts
      px(ctx, 0, 0, '#bfa175', S, S);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const r = hash2(x, y, v * 13 + 5);
          if (r < 0.25) px(ctx, x, y, pal.grassShade);
          else if (r > 0.78) px(ctx, x, y, '#ab8a5d');
        }
      }
      for (const [sx, sy, sw, sh] of slabLayouts[v]) {
        // Rounded stone slab (cut corners)
        px(ctx, sx + 1, sy, '#5b635e', sw - 2, sh);
        px(ctx, sx, sy + 1, '#5b635e', sw, sh - 2);
        px(ctx, sx + 1, sy + 1, '#a2a89f', sw - 2, sh - 2);
        px(ctx, sx + 2, sy + 1, '#bec4ba', sw - 4, 2); // top bevel
        px(ctx, sx + 1, sy + sh - 2, '#7e867f', sw - 2, 1); // bottom shadow
        // Stone grain speckle
        for (let y = sy + 2; y < sy + sh - 2; y++) {
          for (let x = sx + 2; x < sx + sw - 2; x++) {
            const r = hash2(x, y, v * 37 + sx * 3);
            if (r < 0.14) px(ctx, x, y, '#b2b8ae');
            else if (r > 0.89) px(ctx, x, y, '#89918a');
          }
        }
      }
      tiles.flagstone[season].push(c);
    }
  }

  // Warm Jiangnan Dirt Path
  for (let v = 0; v < 4; v++) {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, '#cda773', S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const r = hash2(x, y, v * 17 + 11);
        if (r < 0.18) px(ctx, x, y, '#dbb884');
        else if (r > 0.86) px(ctx, x, y, '#ba915c');
        else if (r > 0.82) px(ctx, x, y, '#a67c49');
      }
    }
    if (v === 1 || v === 3) {
      const rx = v === 1 ? 6 : 14;
      const ry = v === 1 ? 8 : 15;
      px(ctx, rx, ry, '#8a6f52', 4, 3);
      px(ctx, rx, ry, '#c4ae8d', 3, 2);
      px(ctx, rx, ry, '#dfd0b4', 2, 1);
    }
    tiles.dirt.push(c);
  }

  // Courtyard Warm Packed Earth
  for (let v = 0; v < 4; v++) {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, '#d2b484', S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const r = hash2(x, y, v * 37 + 3);
        if (r < 0.16) px(ctx, x, y, '#e0c596');
        else if (r > 0.87) px(ctx, x, y, '#bfa071');
      }
    }
    if (v === 2) {
      px(ctx, 5, 11, '#b09164', 3, 2);
      px(ctx, 16, 6, '#e3ca9f', 2, 2);
    }
    tiles.courtyard.push(c);
  }

  // Animated Lotus Pond Water (6 shimmering frames)
  for (let f = 0; f < 6; f++) {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, '#4c8c9c', S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const w = (x + f * 3 + Math.floor(Math.sin((y + f) * 0.45) * 2)) & 23;
        if (y % 6 === 1 && w >= 4 && w <= 11) px(ctx, x, y, '#63a6b6');
        else if (y % 6 === 2 && w >= 5 && w <= 10) px(ctx, x, y, '#407b8b');
      }
    }
    const gx = (f * 4 + 3) % 19;
    const gy = (f * 3 + 5) % 18;
    px(ctx, gx, gy, '#bde7f0', 3, 1);
    px(ctx, (gx + 11) % 20, (gy + 9) % 20, '#96d0de', 2, 1);
    tiles.water.push(c);
  }

  // Wooden Fishing Pier Tile (亲水木栈道)
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, '#4d301a', S, S);
    for (let y = 0; y < S; y += 6) {
      px(ctx, 1, y, '#a87646', S - 2, 5);
      px(ctx, 1, y, '#c4915d', S - 2, 1);
      px(ctx, 1, y + 4, '#80542d', S - 2, 1);
      px(ctx, 3, y + 2, '#4a2c16', 1, 1);
      px(ctx, S - 4, y + 2, '#4a2c16', 1, 1);
    }
    px(ctx, 0, 0, '#5e3b1f', 2, S);
    px(ctx, S - 2, 0, '#5e3b1f', 2, S);
    tiles.pier = c;
  }

  // Carved Jiangnan North-South Stone Bridge Deck Tile (青石小桥 — clean N-S crossing!)
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, '#4b534f', S, S);
    for (let y = 0; y < S; y += 6) {
      px(ctx, 2, y, '#a4aaa1', S - 4, 5);
      px(ctx, 2, y, '#c4cac0', S - 4, 1);
      px(ctx, 2, y + 4, '#7d857e', S - 4, 1);
    }
    // Carved stone side parapet balustrades
    px(ctx, 0, 0, '#525b57', 3, S);
    px(ctx, 1, 0, '#b5bcb2', 1, S);
    px(ctx, S - 3, 0, '#525b57', 3, S);
    px(ctx, S - 2, 0, '#b5bcb2', 1, S);
    tiles.stoneBridgeV = c;
  }

  // Fertilizer sparkle overlay
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 5, 6, '#e3ef7a', 2, 1);
    px(ctx, 16, 7, '#ffe875', 2, 1);
    px(ctx, 10, 12, '#b8e86b', 2, 1);
    px(ctx, 6, 17, '#ffe875', 2, 1);
    px(ctx, 17, 16, '#e3ef7a', 2, 1);
    tiles.soilFert = c;
  }

  // Bamboo Fence (翠竹篱笆)
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
    ctx.fillRect(0, 19, S, 4);
    for (const ry of [7, 15]) {
      px(ctx, 0, ry, '#4f3a1c', S, 3);
      px(ctx, 0, ry + 1, '#c9a35d', S, 1);
    }
    for (let x = 2; x < S; x += 5) {
      px(ctx, x, 3, '#453217', 4, 18);
      px(ctx, x + 1, 4, '#b8914b', 2, 16);
      px(ctx, x + 1, 4, '#dec07a', 1, 15);
      px(ctx, x + 1, 9, '#6e5226', 2, 1);
      px(ctx, x + 1, 15, '#6e5226', 2, 1);
    }
    tiles.bambooFenceH = c;
  }
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.22)';
    ctx.fillRect(9, 0, 7, S);
    px(ctx, 9, 0, '#453217', 6, S);
    px(ctx, 10, 0, '#b8914b', 4, S);
    px(ctx, 10, 0, '#dec07a', 2, S);
    for (let y = 4; y < S; y += 7) {
      px(ctx, 9, y, '#5e451e', 6, 2);
      px(ctx, 10, y, '#8f6c34', 4, 1);
    }
    tiles.bambooFenceV = c;
  }
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
    ctx.fillRect(7, 18, 10, 4);
    px(ctx, 8, 3, '#453217', 8, 18);
    px(ctx, 9, 4, '#c29a53', 6, 16);
    px(ctx, 9, 4, '#e3c782', 2, 15);
    px(ctx, 9, 10, '#6e5226', 6, 1);
    tiles.bambooFencePost = c;
  }

  // Mossy Low Courtyard Stone Wall (矮石墙)
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.28)';
    ctx.fillRect(0, 19, S, 5);
    px(ctx, 0, 5, '#474f4a', S, 16);
    const stones = [
      [1, 6, 10, 5], [12, 6, 11, 5],
      [0, 11, 7, 5], [8, 11, 9, 5], [18, 11, 6, 5],
      [1, 16, 11, 4], [13, 16, 10, 4],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      px(ctx, sx, sy, '#8f968f', sw, sh);
      px(ctx, sx, sy, '#b8bdb5', sw - 1, 2);
      px(ctx, sx, sy + sh - 1, '#6a726c', sw, 1);
    }
    px(ctx, 3, 5, '#59873e', 5, 2);
    px(ctx, 15, 5, '#689948', 4, 2);
    tiles.stoneWallH = c;
  }

  // Clearable Weed
  {
    const c = createCanvas(S, S);
    const ctx = c.getContext('2d');
    drawMatrix(ctx, [
      '...h....h...h...',
      '..hmd..hm..dmh..',
      '..dmmddmmmmdm...',
      '...dmmmmmmmdd...',
      '....dddddddd....',
    ], { d: '#28572a', m: '#4c8f43', h: '#82c75e' }, 4, 12);
    tiles.weed = c;
  }

  // NEW: Water Reeds & Cattails (荷塘芦苇香蒲) — 24x32
  {
    const c = createCanvas(24, 32);
    const ctx = c.getContext('2d');
    // Slender waving green blades
    px(ctx, 6, 12, '#3d7033', 2, 16);
    px(ctx, 5, 8, '#5a9442', 1, 10);
    px(ctx, 11, 6, '#34632c', 2, 22);
    px(ctx, 13, 10, '#6aa64d', 1, 16);
    px(ctx, 16, 11, '#3d7033', 2, 17);
    px(ctx, 18, 14, '#79b858', 1, 12);
    // Warm brown cattail heads!
    px(ctx, 10, 4, '#5e3418', 4, 7);
    px(ctx, 11, 5, '#8c5128', 2, 5);
    px(ctx, 16, 7, '#5e3418', 3, 6);
    px(ctx, 17, 8, '#8c5128', 1, 4);
    tiles.reeds = c;
  }

  // NEW: Lush Wildflower Clusters (3 pastel Jiangnan flower beds)
  const flowerColors = [
    ['#f79bb4', '#ffd6e2', '#ffe066'],
    ['#fff3b0', '#ffffff', '#f5b83d'],
    ['#9ecdf2', '#d9f0ff', '#fff08a'],
  ];
  for (const [f1, f2, ctr] of flowerColors) {
    const c = createCanvas(24, 24);
    const ctx = c.getContext('2d');
    for (const [fx, fy] of [[6, 13], [13, 10], [17, 16], [9, 18]]) {
      px(ctx, fx, fy + 2, '#3b6b2f', 2, 3);
      px(ctx, fx - 1, fy, f1, 4, 2);
      px(ctx, fx, fy - 1, f2, 2, 3);
      px(ctx, fx, fy, ctr, 1, 1);
    }
    tiles.flowerCluster.push(c);
  }

  // NEW: Mossy Garden Boulder (苔石)
  {
    const c = createCanvas(24, 24);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
    ctx.fillRect(3, 17, 18, 4);
    px(ctx, 5, 9, '#484f4b', 14, 10);
    px(ctx, 3, 12, '#484f4b', 18, 7);
    px(ctx, 6, 10, '#8f9690', 12, 8);
    px(ctx, 4, 13, '#8f9690', 16, 5);
    px(ctx, 6, 10, '#b9bfb7', 9, 3);
    px(ctx, 7, 9, '#5e9442', 7, 2); // mossy crown
    px(ctx, 12, 11, '#72ab52', 4, 2);
    tiles.mossStone = c;
  }

  // NEW: Traditional Ceramic Water Jar (农家大水缸) — 24x28
  {
    const c = createCanvas(24, 28);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.26)';
    ctx.fillRect(4, 22, 16, 4);
    px(ctx, 5, 8, '#3d2215', 14, 16);
    px(ctx, 4, 11, '#3d2215', 16, 10);
    px(ctx, 6, 9, '#7a452b', 12, 14);
    px(ctx, 5, 12, '#8f5436', 14, 8);
    px(ctx, 7, 12, '#ab6a48', 4, 7); // ceramic glaze highlight
    // Wide rim & blue water inside
    px(ctx, 5, 7, '#4d2b1a', 14, 4);
    px(ctx, 6, 8, '#a66844', 12, 2);
    px(ctx, 7, 8, '#4e96ad', 10, 2);
    px(ctx, 9, 8, '#a3e4f5', 4, 1);
    tiles.waterJar = c;
  }

  // NEW: Village Stone Tea Table & Two Stools (茶摊青石桌凳) — 48x36
  {
    const c = createCanvas(48, 36);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.24)';
    ctx.fillRect(4, 27, 40, 6);
    // Left & right stone stools
    for (const sx of [4, 34]) {
      px(ctx, sx, 16, '#4c5450', 10, 12);
      px(ctx, sx + 1, 17, '#9ba29a', 8, 4);
      px(ctx, sx + 1, 17, '#c2c8bf', 7, 2);
      px(ctx, sx + 2, 21, '#79827b', 6, 6);
    }
    // Center round stone table
    px(ctx, 14, 10, '#4a524e', 20, 18);
    px(ctx, 15, 11, '#a9b0a7', 18, 9);
    px(ctx, 16, 11, '#cbd1c7', 16, 3);
    px(ctx, 19, 20, '#747d76', 10, 7);
    // Cozy clay teapot & 2 tea cups on table!
    px(ctx, 21, 11, '#5e2c1c', 6, 5);
    px(ctx, 22, 12, '#a85234', 4, 3);
    px(ctx, 18, 14, '#d9e8dc', 3, 2);
    px(ctx, 28, 14, '#d9e8dc', 3, 2);
    tiles.teaTable = c;
  }

  // NEW: Wooden Milepost Signpost (指路木牌) — 24x30
  {
    const c = createCanvas(24, 30);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
    ctx.fillRect(7, 25, 10, 3);
    px(ctx, 10, 12, '#4a2b17', 4, 15);
    px(ctx, 11, 12, '#8c5a30', 2, 14);
    px(ctx, 3, 5, '#4a2b17', 18, 10);
    px(ctx, 4, 6, '#c78f54', 16, 8);
    px(ctx, 4, 6, '#dfb075', 16, 2);
    px(ctx, 6, 9, '#5e361a', 12, 1);
    px(ctx, 7, 11, '#5e361a', 9, 1);
    tiles.signpost = c;
  }

  return tiles;
}

// Neighbor-aware Seamless Connected Soil Bed Renderer (eliminates separated grid squares!)
export function drawConnectedSoil(ctx, sx, sy, S, isWet, nU, nD, nL, nR) {
  const edge = isWet ? '#3b2214' : '#6b4427';
  const base = isWet ? '#593621' : '#96653d';
  const furrow = isWet ? '#472a18' : '#7d502e';
  const hi = isWet ? '#6f482e' : '#b27d51';
  const sheen = isWet ? '#8c6952' : '#c99569';

  const padL = nL ? 0 : 2;
  const padR = nR ? 0 : 2;
  const padU = nU ? 0 : 2;
  const padD = nD ? 0 : 2;

  const bx = sx + padL;
  const by = sy + padU;
  const bw = S - padL - padR;
  const bh = S - padU - padD;

  // Outer dark earth lip on exposed sides
  ctx.fillStyle = edge;
  ctx.fillRect(bx, by, bw, bh);

  const inL = nL ? 0 : 1;
  const inR = nR ? 0 : 1;
  const inU = nU ? 0 : 1;
  const inD = nD ? 0 : 2; // thicker bottom bevel for raised bed depth!

  ctx.fillStyle = base;
  ctx.fillRect(bx + inL, by + inU, bw - inL - inR, bh - inU - inD);

  // Continuous horizontal plowed furrows across connected beds
  for (const ry of [4, 10, 16]) {
    if (ry < padU + inU || ry + 2 > S - padD - inD) continue;
    ctx.fillStyle = hi;
    ctx.fillRect(bx + inL + 1, sy + ry, Math.max(0, bw - inL - inR - 2), 1);
    ctx.fillStyle = furrow;
    ctx.fillRect(bx + inL + 1, sy + ry + 2, Math.max(0, bw - inL - inR - 2), 1);
  }
  ctx.fillStyle = sheen;
  ctx.fillRect(sx + 6, sy + 4, 2, 1);
  ctx.fillRect(sx + 16, sy + 10, 2, 1);
  ctx.fillRect(sx + 9, sy + 16, 2, 1);
}

// Per-crop distinctive early growth stages (0..3 -> transitions seamlessly to hand-drawn PNG stage 4!)
function buildCropGrowthStages() {
  const S = TILE_SIZE;
  const stage0 = createCanvas(S, S);
  {
    const ctx = stage0.getContext('2d');
    for (const [x, y] of [[7, 12], [14, 15], [11, 9], [16, 11], [9, 17]]) {
      px(ctx, x, y, '#3d2415', 3, 2);
      px(ctx, x, y, '#e6c883', 2, 1);
    }
  }

  const stage1 = createCanvas(S, S);
  {
    const ctx = stage1.getContext('2d');
    drawMatrix(ctx, [
      '...hh....hh...',
      '..hmmd..dmmh..',
      '..ddmmdmmdd...',
      '.....dmd......',
      '.....ddd......',
    ], { d: '#295c29', m: '#56a145', h: '#8fd966' }, 5, 11);
  }

  // Leafy family stage 2 & 3 (bokchoy, radish, strawberry, pumpkin, tea)
  const leafy2 = createCanvas(S, S);
  drawMatrix(leafy2.getContext('2d'), [
    '......hh......',
    '..hh.hmmd.hh..',
    '.hmdmmmmmmddh.',
    '.dmmddmmddmmd.',
    '...ddmmmmdd...',
    '.....dddd.....',
  ], { d: '#245728', m: '#4a9640', h: '#84d45e' }, 5, 9);

  const leafy3 = createCanvas(S, S);
  drawMatrix(leafy3.getContext('2d'), [
    '....hh..hh....',
    '..hhmmdmmhh...',
    '.hmddmmmmddmh.',
    'hmmddwmmwddmmh',
    '.ddmmmmmmmmdd.',
    '...ddmmmmdd...',
    '.....dddd.....',
  ], { d: '#1f4f25', m: '#438f3d', h: '#7ecf5b', w: '#fff5b8' }, 5, 7);

  // Trellis climbing family stage 2 & 3 (gourd, tomato) — bamboo stakes + vines + blossoms!
  const trellis2 = createCanvas(S, 32);
  {
    const ctx = trellis2.getContext('2d');
    px(ctx, 7, 4, '#6e4a22', 2, 23);
    px(ctx, 15, 4, '#6e4a22', 2, 23);
    px(ctx, 5, 9, '#b5894c', 14, 2);
    px(ctx, 5, 17, '#b5894c', 14, 2);
    px(ctx, 6, 15, '#438f3d', 5, 4);
    px(ctx, 13, 13, '#58a846', 5, 4);
    px(ctx, 9, 19, '#7ecf5b', 6, 3);
  }
  const trellis3 = createCanvas(S, 32);
  {
    const ctx = trellis3.getContext('2d');
    px(ctx, 7, 2, '#6e4a22', 2, 25);
    px(ctx, 15, 2, '#6e4a22', 2, 25);
    px(ctx, 4, 8, '#c79b5a', 16, 2);
    px(ctx, 4, 16, '#c79b5a', 16, 2);
    for (const [vx, vy] of [[6, 7], [12, 6], [8, 12], [14, 13], [6, 17], [12, 18]]) {
      px(ctx, vx, vy, '#3a8538', 5, 4);
      px(ctx, vx + 1, vy, '#79c959', 3, 2);
    }
    // Little yellow blossoms!
    px(ctx, 8, 9, '#ffe052', 2, 2);
    px(ctx, 15, 13, '#ffe052', 2, 2);
  }

  // Tall blade family stage 2 & 3 (scallion, corn, rice)
  const tall2 = createCanvas(S, 28);
  {
    const ctx = tall2.getContext('2d');
    for (const [bx, bh] of [[7, 12], [11, 16], [15, 13]]) {
      px(ctx, bx, 24 - bh, '#2a612a', 3, bh);
      px(ctx, bx + 1, 24 - bh, '#5eb048', 1, bh - 1);
    }
  }
  const tall3 = createCanvas(S, 30);
  {
    const ctx = tall3.getContext('2d');
    for (const [bx, bh] of [[5, 16], [9, 21], [13, 22], [17, 15]]) {
      px(ctx, bx, 26 - bh, '#255926', 3, bh);
      px(ctx, bx + 1, 26 - bh, '#78c959', 1, bh - 2);
    }
    px(ctx, 10, 5, '#e8c454', 4, 2);
  }

  return {
    get(cropId, stage) {
      if (stage <= 0) return stage0;
      if (stage === 1) return stage1;
      if (cropId === 'gourd' || cropId === 'tomato') return stage === 2 ? trellis2 : trellis3;
      if (cropId === 'scallion' || cropId === 'corn' || cropId === 'rice') return stage === 2 ? tall2 : tall3;
      return stage === 2 ? leafy2 : leafy3;
    },
  };
}

function buildUIIcons(png) {
  const icons = {};

  function icon16(rows, pal, ox = 0, oy = 0) {
    const c = createCanvas(16, 16);
    drawMatrix(c.getContext('2d'), rows, pal, ox, oy);
    return c;
  }

  function fromPng(img) {
    const c = createCanvas(32, 32);
    if (!img) return c;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const scale = Math.min(28 / img.width, 28 / img.height);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    ctx.drawImage(img, Math.round((32 - w) / 2), Math.round((32 - h) / 2), w, h);
    return c;
  }

  function makeHoe(blade, hi, dark) {
    return icon16([
      '........dddd....',
      '.......dHHBbd...',
      '......dHBBbdd...',
      '.....dBBbd......',
      '....dBBbd.......',
      '....ddwd........',
      '.....dwd........',
      '....dwWd........',
      '...dwWd.........',
      '..dwWd..........',
      '.dwWd...........',
      '.dwd............',
    ], { d: '#362012', w: '#8c582e', W: '#c48b54', b: dark, B: blade, H: hi }, 0, 2);
  }
  icons.hoe = makeHoe('#9aa5b0', '#dce6f0', '#5e6873');
  icons.hoe_copper = makeHoe('#db8143', '#ffbd78', '#994b21');

  function makeCan(body, hi, shade) {
    return icon16([
      '.....dddddd.....',
      '....dBBBBBBd....',
      '....dBddddBd....',
      '..dd.dHHHHd.....',
      '.dHbdBBBBBBdd...',
      '.dBbdBBHBBBdBd..',
      '..ddBBBBBBBdBd..',
      '...dBBBBBBsdBd..',
      '...dBBBBBssdd...',
      '...dsssssssd....',
      '....ddddddd.....',
    ], { d: '#332318', B: body, H: hi, s: shade, b: '#6bc4f0' }, 1, 3);
  }
  icons.watering_can = makeCan('#5691b5', '#9bd2f0', '#396887');
  icons.can_copper = makeCan('#d97d3b', '#ffbc75', '#994c1f');

  icons.fishing_rod = icon16([
    '...........dd...',
    '..........dBd...',
    '.........dBd.w..',
    '........dBd..w..',
    '.......dBd...w..',
    '......dBd....w..',
    '.....dBd.....r..',
    '....dBd......r..',
    '...dBd..........',
    '..dBd...........',
    '.dBd............',
    '.dd.............',
  ], { d: '#3d2815', B: '#b8944a', w: '#e6f4fa', r: '#e0483b' }, 1, 2);

  icons.sickle = icon16([
    '......ddddd.....',
    '....ddHHHBBd....',
    '...dHHBBBBBd....',
    '..dHBBddddd.....',
    '..dBBd..........',
    '...dd...dwWd....',
    '.......dwWd.....',
    '......dwWd......',
    '.....dwWd.......',
    '....dwd.........',
  ], { d: '#382214', H: '#e4edf5', B: '#94a2b0', w: '#8a552c', W: '#c48954' }, 1, 3);

  icons.icon_fertilizer = icon16([
    '.....dddddd.....',
    '....dggggggd....',
    '.....dttttd.....',
    '...ddBBBBBBdd...',
    '..dBHHHHHHHHBd..',
    '..dBHggYYggHBd..',
    '..dBHggggggHBd..',
    '..dBHggYYggHBd..',
    '..dBBBBBBBBBBd..',
    '...dssssssssd...',
    '....dddddddd....',
  ], { d: '#3b2415', g: '#58a845', t: '#c94c38', B: '#c49a64', H: '#e8c897', s: '#9c7344', Y: '#ffe359' }, 0, 3);

  icons.icon_fence = icon16([
    '..dd..dd..dd....',
    '..dBd.dBd.dBd...',
    '.dBBBBBBBBBBBd..',
    '..dBd.dBd.dBd...',
    '..dBd.dBd.dBd...',
    '.dBBBBBBBBBBBd..',
    '..dBd.dBd.dBd...',
    '..dBd.dBd.dBd...',
    '..dd..dd..dd....',
  ], { d: '#453016', B: '#c9a057' }, 1, 3);

  icons.icon_egg = icon16([
    '.....dddd.....',
    '...ddWWWWdd...',
    '..dWWwwwwWWd..',
    '..dWwwwwwwWd..',
    '..dsssssswwd..',
    '...dssssssd...',
    '....dddddd....',
  ], { d: '#5c4128', s: '#d9c09c', w: '#f7ebd5', W: '#ffffff' }, 1, 4);

  icons.icon_fish_crucian = icon16([
    '......ddddd.....',
    '....ddBBBBBdd...',
    '.dd.dBHHBBBBed..',
    '.dBdBBBBBBBBBd..',
    '.dBdBBBsssssBd..',
    '.dd.dBsssssdd...',
    '.....dddddd.....',
  ], { d: '#2c3d47', B: '#7fa4b5', H: '#bfd9e6', s: '#5c7e8f', e: '#1d252b' }, 1, 4);

  icons.icon_fish_koi = icon16([
    '......ddddd.....',
    '....ddWWWWWdd...',
    '.dd.dWRRWWWRWd..',
    '.dRdWWRRWWWRed..',
    '.dWdWWWWWWRRWd..',
    '.dd.dWWWWWWdd...',
    '.....dddddd.....',
  ], { d: '#4a241b', W: '#fff9ed', R: '#eb4d34', e: '#1f1612' }, 1, 4);

  function makeBowl(fill1, fill2, topAccent) {
    return icon16([
      '....s....s......',
      '.....s..s.......',
      '..dddddddddd....',
      '.dAAAAAAAAAAd...',
      '.d1122112211d...',
      '.dBBBBBBBBBBd...',
      '..dBWWWWWWBd....',
      '...dBBBBBBd.....',
      '....dddddd......',
    ], { d: '#3d281a', s: '#ffffff', A: topAccent, 1: fill1, 2: fill2, B: '#4a6e8a', W: '#dce8f0' }, 1, 3);
  }
  icons.dish_soup = makeBowl('#f5e5ba', '#e6c887', '#79c255');
  icons.dish_tomato_egg = makeBowl('#e84938', '#ffd242', '#64b848');
  icons.dish_fish = makeBowl('#d49a57', '#b57b3c', '#58b046');
  icons.dish_porridge = makeBowl('#f2a530', '#ffd45e', '#f5e1a4');
  icons.dish_tea = makeBowl('#87bd59', '#629c3f', '#f5a3b7');
  icons.dish_greens = makeBowl('#5ab048', '#87d466', '#e8f5df');

  // Upgraded Seed Packets: parchment bag + miniature hand-drawn crop emblem right on the label!
  const cropIds = ['bokchoy', 'radish', 'scallion', 'gourd', 'tomato', 'strawberry', 'corn', 'pumpkin', 'rice', 'tea'];
  for (const id of cropIds) {
    const c = createCanvas(32, 32);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // Kraft seed envelope
    px(ctx, 5, 3, '#472c18', 22, 26);
    px(ctx, 7, 5, '#f2dfb8', 18, 22);
    px(ctx, 7, 5, '#d6b67e', 18, 4); // top fold
    px(ctx, 7, 9, '#8c6239', 18, 1);
    px(ctx, 7, 25, '#d6ba8b', 18, 2);
    // Miniature hand-drawn crop painted on the bag!
    const cropImg = png[`crop_${id}`];
    if (cropImg) {
      const sc = Math.min(16 / cropImg.width, 14 / cropImg.height);
      const cw = Math.round(cropImg.width * sc);
      const ch = Math.round(cropImg.height * sc);
      ctx.drawImage(cropImg, Math.round(16 - cw / 2), Math.round(17 - ch / 2), cw, ch);
    }
    icons[`seed_${id}`] = c;
    icons[`crop_${id}`] = fromPng(cropImg);
  }

  icons.prop_lotus = fromPng(png.prop_lotus);
  icons.prop_shoot = fromPng(png.prop_shoot);
  icons.prop_scarecrow = fromPng(png.prop_scarecrow);
  icons.prop_tray = fromPng(png.prop_tray);
  icons.landmark_sprinkler = fromPng(png.landmark_sprinkler);
  icons.landmark_lantern = fromPng(png.landmark_lantern);
  icons.chicken_icon = fromPng(png.hen_brown);

  icons.coin = icon16([
    '....dddddd....',
    '..ddYYYYYYdd..',
    '.dYYHHHHHHYYd.',
    '.dYHYYddYYHYd.',
    '.dYHYd..dYHYd.',
    '.dYHYd..dYHYd.',
    '.dYHYYddYYHYd.',
    '.dYYooooooYYd.',
    '..ddooooooDd..',
    '....dddddd....',
  ], { d: '#57330a', D: '#875011', o: '#c4831b', Y: '#f2be38', H: '#fff08a' }, 1, 3);

  icons.weather_sunny = icon16([
    '......yy......',
    '..y...yy...y..',
    '...y.YYYY.y...',
    '....YHHHHY....',
    '.yy.YHHHHY.yy.',
    '....YHHHHY....',
    '...y.YYYY.y...',
    '..y...yy...y..',
    '......yy......',
  ], { y: '#e89d23', Y: '#ffd03b', H: '#fff394' }, 1, 3);

  icons.weather_breezy = icon16([
    '....pppp......',
    '...pPPPPp..c..',
    '....pppp..ccc.',
    '..ccccccccc...',
    '.......ccc....',
    '...cccccc.....',
    '.........ppp..',
    '........pPPp..',
  ], { c: '#86c9e8', p: '#f28fa8', P: '#ffd1de' }, 1, 4);

  icons.weather_rainy = icon16([
    '....dddddd....',
    '..ddCCCCCCdd..',
    '.dCCCCCCCCCCd.',
    '.dssssssssssd.',
    '..dddddddddd..',
    '...b...b...b..',
    '..b...b...b...',
    '....b...b.....',
  ], { d: '#4f5d6b', C: '#dbe6f0', s: '#a4b5c4', b: '#4fa8e0' }, 1, 4);

  icons.shop_icon = icon16([
    '..dddddddddd..',
    '.dGGGGGGGGGGd.',
    'dGGddddddddGGd',
    '..dBBBBBBBBd..',
    '..dBrrBBYYBd..',
    '..dBggBBrrBd..',
    '..dBBBBBBBBd..',
    '..dddddddddd..',
  ], { d: '#3d2415', G: '#5c6c7d', B: '#b8814a', r: '#d9483b', Y: '#f2c94c', g: '#58a845' }, 1, 4);

  icons.cook_icon = icon16([
    '.....w..w.....',
    '....w....w....',
    '..dddddddddd..',
    '.dCCCCCCCCCCd.',
    '.dCccccccccCd.',
    '..dccccccccd..',
    '...drrrrrrd...',
    '....dYYYYd....',
  ], { d: '#362319', w: '#ffffff', C: '#626970', c: '#40464d', r: '#e04f34', Y: '#ffd047' }, 1, 4);

  icons.mail_icon = icon16([
    '.dddddddddddd.',
    'dWddddddddddWd',
    'dWWdWWWWWWdWWd',
    'dWWWddWWddWWWd',
    'dWWWWWddWWWWWd',
    'dWWWWWWWWWWWWd',
    'dssssssssssssd',
    '.dddddddddddd.',
  ], { d: '#472c18', W: '#fff8e6', s: '#e0cda8' }, 1, 4);

  icons.book_icon = icon16([
    '..dddddddddd..',
    '.dGGGGGGGGGGd.',
    '.dGggYYYYggGd.',
    '.dGggggggggGd.',
    '.dGggWWWWggGd.',
    '.dGggggggggGd.',
    '.dGGGGGGGGGGd.',
    '.dWWWWWWWWWWd.',
    '..dddddddddd..',
  ], { d: '#362315', G: '#467d59', g: '#315e41', Y: '#ffd54f', W: '#fff6de' }, 1, 3);

  icons.moon_icon = icon16([
    '.....ddddd....',
    '...ddYYYYd....',
    '..dYYHHHd.....',
    '.dYYHHd.......',
    '.dYYHd........',
    '.dYYHHd.......',
    '..dYYHHHd.....',
    '...ddYYYYd....',
    '.....ddddd....',
  ], { d: '#4a3a18', Y: '#f7c948', H: '#fff4a3' }, 1, 3);

  icons.sound_on = icon16([
    '......dd......',
    '.....dWd..b...',
    '..dddWWd...b..',
    '.dWWWWWWd..b..',
    '.dWWWWWWd..b..',
    '..dddWWd...b..',
    '.....dWd..b...',
    '......dd......',
  ], { d: '#472c18', W: '#d99a4e', b: '#4f9c46' }, 1, 4);

  icons.sound_off = icon16([
    '......dd......',
    '.....dWd.r..r.',
    '..dddWWd..rr..',
    '.dWWWWWWd.rr..',
    '.dWWWWWWdr..r.',
    '..dddWWd......',
    '.....dWd......',
    '......dd......',
  ], { d: '#472c18', W: '#9c8c7a', r: '#d9483b' }, 1, 4);

  return icons;
}
