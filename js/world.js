// Expansive 60x44 Jiangnan Pastoral World — Polish Waves 1-3
// Clean road network, zero overlapping fences/walls, scenic East-West Stone Arch Bridge over lotus creek,
// lush reeds, wildflowers, mossy stones, stone tea table, rainwater jar, signposts, and rich wildlife!

import {
  TILE_SIZE, MAP_COLS, MAP_ROWS, TILES, CROPS, ZONES,
} from './constants.js';

export function createWorld() {
  const world = {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tiles: new Uint8Array(MAP_COLS * MAP_ROWS),
    variants: new Uint8Array(MAP_COLS * MAP_ROWS),
    plots: {},        // "x,y" -> { cropId, stage, daysGrown, watered, fertilized, ready }
    structures: {},   // "x,y" -> { type, ... }
    buildings: [],    // Major hand-drawn buildings & NPCs
    trees: [],        // Scenic trees
    animals: [],      // Chickens & Orange tabby cat
    koi: [],          // Multi-segment swimming koi fish
    butterflies: [],
    particles: [],
    ripples: [],      // Water ripple rings on lotus pond!
    floatingTexts: [],
    clouds: [],
  };

  const idx = (x, y) => y * MAP_COLS + x;
  const setTile = (x, y, t) => {
    if (x >= 0 && x < MAP_COLS && y >= 0 && y < MAP_ROWS) world.tiles[idx(x, y)] = t;
  };
  const fillRect = (x1, y1, x2, y2, t) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) setTile(x, y, t);
  };

  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      world.tiles[idx(x, y)] = TILES.GRASS;
      world.variants[idx(x, y)] = Math.abs((x * 13 + y * 29 + x * y * 7)) % 8;
    }
  }

  // 1. Ten-Mile Lotus River & Broad Pond (十里荷塘 - South) + Scenic Eastern Creek Branch!
  for (let x = 0; x < MAP_COLS; x++) {
    const wave = Math.round(Math.sin(x * 0.14) * 1.4);
    const topY = 33 + wave;
    const botY = 39 + Math.round(Math.cos(x * 0.11) * 1.1);
    for (let y = topY; y <= Math.min(MAP_ROWS - 3, botY); y++) {
      setTile(x, y, TILES.WATER);
    }
  }
  // Broad lotus pond bay in center-south (x: 18..33, y: 32..39)
  for (let y = 32; y <= 39; y++) {
    for (let x = 18; x <= 33; x++) {
      const dx = (x - 25.5) / 8.5;
      const dy = (y - 35.5) / 4.4;
      if (dx * dx + dy * dy <= 1.05) setTile(x, y, TILES.WATER);
    }
  }
  // Scenic North-South Lotus Creek at x=39..41 connecting down into the Lotus Pond — spanned by our Horizontal Stone Arch Bridge!
  for (let y = 24; y <= 34; y++) {
    for (let x = 39; x <= 41; x++) {
      setTile(x, y, TILES.WATER);
    }
  }
  // Natural little lotus spring pool at top of eastern creek (rounded organic shape!)
  setTile(40, 22, TILES.WATER);
  fillRect(39, 23, 41, 24, TILES.WATER);

  // 2. Huge Fertile Farmland Meadow (沃土菜园 — 24 x 11 tiles!)
  fillRect(11, 19, 34, 29, TILES.FARM_MEADOW);

  // 3. Jiangnan Courtyard Plaza (桃源小院 — cleanly bounded above stone wall at y=14!)
  fillRect(18, 9, 32, 13, TILES.COURTYARD);

  // 4. Village Tea Market Plaza (村口茶市 — East)
  fillRect(44, 14, 54, 22, TILES.COURTYARD);

  // 5. Clean Connected Flagstone Road Network (青石板路 — ZERO stubs, ZERO overlapping fences!)
  // Center vertical path: House door -> Courtyard gate -> Farmland -> Lotus Fishing Pier
  fillRect(24, 11, 25, 31, TILES.FLAGSTONE);
  // Wooden Fishing Pier extending into the Lotus Pond!
  fillRect(24, 32, 25, 34, TILES.BRIDGE);

  // Main East-West Flagstone Avenue (y=16..17): Bamboo Trail -> Courtyard Gate -> Tea Market Plaza!
  fillRect(8, 16, 44, 17, TILES.FLAGSTONE);

  // Eastern scenic avenue running south along farmland east (x=36..37) -> turns east across the Horizontal Stone Arch Bridge (y=27..28, x=38..44) -> up to Tea Market!
  fillRect(36, 17, 37, 32, TILES.FLAGSTONE);
  // Horizontal crossing over the eastern creek for our hand-drawn Stone Arch Bridge (`bridge.png`)!
  fillRect(38, 27, 45, 28, TILES.FLAGSTONE);
  fillRect(39, 27, 41, 28, TILES.BRIDGE); // walkable bridge tiles right under bridge.png!
  // Connect bridge east end north up into Tea Market Plaza & south to East Bank!
  fillRect(45, 22, 46, 32, TILES.FLAGSTONE);

  // North-South Carved Stone Bridges over the main South Lotus River (x=14..15 & x=45..46)
  fillRect(14, 30, 15, 41, TILES.FLAGSTONE);
  fillRect(14, 33, 15, 38, TILES.BRIDGE); // N-S stone bridge deck
  fillRect(45, 32, 46, 41, TILES.FLAGSTONE);
  fillRect(45, 32, 46, 38, TILES.BRIDGE); // N-S stone bridge deck

  // Scenic dirt trails: West Bamboo Grove winding trail + South Lotus Bank stroll
  fillRect(7, 10, 8, 29, TILES.DIRT_PATH);
  fillRect(8, 9, 10, 10, TILES.DIRT_PATH);
  fillRect(8, 25, 10, 26, TILES.DIRT_PATH); // enters west farmland gate!
  fillRect(8, 29, 14, 30, TILES.DIRT_PATH);
  fillRect(15, 40, 46, 41, TILES.DIRT_PATH);

  // 6. Major Hand-Drawn Buildings (strict native aspect-ratio sizing in game.js!)
  world.buildings.push({
    id: 'house',
    type: 'house',
    sprite: 'house',
    tx: 20.5, ty: 4.6,
    targetH: 6.2, // width auto-computed from sprite aspect ratio!
    colBox: { x1: 20.8, y1: 6.2, x2: 28.0, y2: 10.6 },
    interact: { tx: 24.5, ty: 11.2, radius: 2.2, action: 'house', label: '回屋歇息 / 农家灶台（左键歇息 · K键做菜）' },
    lightOffset: { x: 4.1, y: 4.1, radius: 78 },
    chimney: { x: 25.5, y: 5.5 },
  });

  // Stone Well (古井打水) in courtyard left
  world.buildings.push({
    id: 'well',
    type: 'well',
    sprite: 'well',
    tx: 19.2, ty: 10.8,
    targetH: 2.5,
    colBox: { x1: 19.4, y1: 11.5, x2: 21.4, y2: 13.0 },
    interact: { tx: 20.4, ty: 12.4, radius: 2.0, action: 'well', label: '古井打水（左键装满洒水壶）' },
  });

  // Woven Vegetable Shipping Basket (出货竹筐) near house right
  world.buildings.push({
    id: 'basket',
    type: 'basket',
    sprite: 'prop_basket',
    tx: 29.0, ty: 11.1,
    targetH: 1.9,
    colBox: { x1: 29.1, y1: 11.5, x2: 30.8, y2: 12.8 },
    interact: { tx: 30.0, ty: 12.2, radius: 1.9, action: 'ship', label: '出货竹筐（投入手中蔬果夜间结算）' },
  });

  // Village Tea & Seed Shop Pavilion (村口茶市 · 林婆杂货铺)
  world.buildings.push({
    id: 'shop',
    type: 'shop',
    sprite: 'shop',
    tx: 46.2, ty: 12.4,
    targetH: 5.4,
    colBox: { x1: 46.6, y1: 13.8, x2: 51.3, y2: 17.5 },
    interact: { tx: 48.8, ty: 18.2, radius: 2.7, action: 'shop', label: '林婆杂货茶铺（购买菜籽 / 农具 / 售卖）' },
    lightOffset: { x: 2.8, y: 3.4, radius: 74 },
  });

  // Friendly Granny Shopkeeper (proper sleek aspect ratio + clean collision!)
  world.buildings.push({
    id: 'granny',
    type: 'npc',
    sprite: 'npc_granny',
    tx: 51.6, ty: 16.0,
    targetH: 1.75,
    colBox: { x1: 51.7, y1: 16.8, x2: 52.8, y2: 17.7 },
    interact: { tx: 52.2, ty: 17.8, radius: 2.2, action: 'shop', label: '和林阿婆聊聊天（逛茶市杂货铺）' },
    speech: '小友来啦，刚晒好新菜籽~',
  });

  // Village Noticeboard (村口布告栏) cleanly placed at Tea Market entrance!
  world.buildings.push({
    id: 'noticeboard',
    type: 'noticeboard',
    sprite: 'prop_noticeboard',
    tx: 43.2, ty: 13.0,
    targetH: 2.4,
    colBox: { x1: 43.4, y1: 14.2, x2: 45.2, y2: 15.3 },
    interact: { tx: 44.3, ty: 15.6, radius: 2.2, action: 'orders', label: '村口布告栏（查看邻里采买委托）' },
  });

  // Hand-Drawn Horizontal Carved Stone Arch Bridge spanning the Eastern Lotus Creek!
  world.buildings.push({
    id: 'bridge_arch',
    type: 'bridge_decor',
    sprite: 'bridge',
    tx: 38.4, ty: 26.2,
    targetH: 3.0,
    colBox: null,
    layer: 'ground_decor',
  });

  // 7. Courtyard Stone Wall (y=14, cleanly separating courtyard from road at y=16..17!)
  for (let x = 18; x <= 22; x++) world.structures[`${x},14`] = { type: 'stonewall' };
  for (let x = 27; x <= 32; x++) world.structures[`${x},14`] = { type: 'stonewall' };

  // Ceramic Rainwater Jar right next to the house woodshed!
  world.structures['18,10'] = { type: 'waterjar' };

  // Stone Tea Table & Stools in the Village Tea Market plaza under the Osmanthus Tree!
  world.structures['49,20'] = { type: 'teatable' };

  // Wooden Milepost Signposts cleanly placed on grass verges beside crossroads!
  world.structures['23,15'] = { type: 'signpost', text: '← 翠竹桃林采春笋 · ↓ 沃土菜园与荷塘 · → 村口茶市' };
  world.structures['38,15'] = { type: 'signpost', text: '前方村口茶市：林婆杂货铺与布告栏就在东边！' };
  world.structures['22,31'] = { type: 'signpost', text: '十里荷塘亲水栈道：手持【翠竹钓竿】点击水面即可垂钓！' };

  // Warm Stone Lanterns lining key courtyards, piers, and market plaza (wide unobstructed walkways!)
  const initialLanterns = [
    [23, 14], [26, 14], // Courtyard stone gate
    [22, 30], [27, 30], // Wide Lotus fishing pier entrance
    [43, 18], [53, 18], // Market plaza
    [38, 26], [13, 32], // Bridgeside lanterns
  ];
  for (const [lx, ly] of initialLanterns) {
    world.structures[`${lx},${ly}`] = { type: 'lantern' };
  }

  // Clean Bamboo Fences framing the Farmland (x:10..35, y:18..30 — ZERO road overlap!)
  for (let x = 10; x <= 35; x++) {
    if (x >= 23 && x <= 26) continue; // North & South main road gates
    world.structures[`${x},18`] = { type: 'fence' };
    if (x < 13 || x > 16) world.structures[`${x},30`] = { type: 'fence' };
  }
  for (let y = 19; y <= 29; y++) {
    if (y >= 24 && y <= 26) continue; // West & East garden gates
    world.structures[`10,${y}`] = { type: 'fence' };
    world.structures[`35,${y}`] = { type: 'fence' };
  }

  // 8. Two Cozy Starter Vegetable Beds (merged seamlessly into continuous garden beds!)
  for (let y = 20; y <= 22; y++) {
    for (let x = 15; x <= 18; x++) {
      setTile(x, y, TILES.SOIL_TILLED);
      world.plots[`${x},${y}`] = {
        cropId: x <= 16 ? 'bokchoy' : 'radish',
        stage: y === 20 ? 4 : (y === 21 ? 3 : 2),
        daysGrown: y === 20 ? 2 : 1,
        watered: y <= 21,
        fertilized: false,
        ready: y === 20,
      };
    }
  }
  for (let y = 20; y <= 22; y++) {
    for (let x = 28; x <= 31; x++) {
      setTile(x, y, TILES.SOIL_TILLED);
      world.plots[`${x},${y}`] = {
        cropId: x <= 29 ? 'scallion' : 'gourd',
        stage: y === 20 ? 4 : (y === 21 ? 3 : 2),
        daysGrown: y === 20 ? 4 : 2,
        watered: y === 20,
        fertilized: false,
        ready: y === 20,
      };
    }
  }

  // 9. Rich Ground Props: Weeds, Wildflower Clusters, Mossy Stones & Water Reeds!
  const weedSpots = [[12, 27], [13, 28], [32, 27], [33, 28], [20, 28], [29, 28]];
  for (const [wx, wy] of weedSpots) world.structures[`${wx},${wy}`] = { type: 'weed' };

  const flowerSpots = [
    [16, 12], [17, 13], [33, 12], [34, 13], [12, 17], [19, 17], [31, 17],
    [12, 23], [21, 25], [27, 26], [33, 23], [42, 19], [43, 23], [52, 23],
    [10, 12], [11, 14], [19, 41], [32, 41], [49, 30],
  ];
  for (let i = 0; i < flowerSpots.length; i++) {
    const [fx, fy] = flowerSpots[i];
    if (!world.structures[`${fx},${fy}`] && world.tiles[idx(fx, fy)] <= TILES.FARM_MEADOW) {
      world.structures[`${fx},${fy}`] = { type: 'flower', variant: i % 3 };
    }
  }

  const stoneSpots = [[15, 10], [35, 11], [9, 20], [38, 19], [43, 25], [17, 32], [34, 32], [39, 22], [41, 22]];
  for (const [sx, sy] of stoneSpots) {
    if (!world.structures[`${sx},${sy}`]) world.structures[`${sx},${sy}`] = { type: 'stone' };
  }

  // Swaying Water Reeds & Cattails hugging the lotus pond & creek shorelines!
  const reedSpots = [
    [18, 32], [20, 32], [28, 32], [31, 32], [33, 33], [17, 34],
    [12, 33], [9, 34], [38, 33], [42, 33], [48, 32], [51, 33],
    [22, 39], [27, 39], [31, 39], [38, 24], [42, 25],
  ];
  for (const [rx, ry] of reedSpots) {
    if (!world.structures[`${rx},${ry}`]) world.structures[`${rx},${ry}`] = { type: 'reeds' };
  }

  // 10. Scenic Trees across all 5 zones (Bamboo Grove, Peach Orchard, Ancient Camphors, Golden Osmanthus)
  const treeSpecs = [
    // Western Bamboo Grove (翠竹林)
    ['tree_bamboo', 2, 4], ['tree_bamboo', 4, 5], ['tree_bamboo', 9, 4], ['tree_bamboo', 12, 4],
    ['tree_bamboo', 2, 10], ['tree_bamboo', 4, 14], ['tree_bamboo', 10, 12], ['tree_bamboo', 2, 18],
    ['tree_bamboo', 4, 22], ['tree_bamboo', 2, 26], ['tree_bamboo', 6, 30], ['tree_bamboo', 11, 7],
    // Blooming Peach Trees framing Courtyard & Orchard (桃花树)
    ['tree_peach', 15, 5], ['tree_peach', 17, 7], ['tree_peach', 33, 6], ['tree_peach', 36, 9],
    ['tree_peach', 9, 14], ['tree_peach', 5, 19], ['tree_peach', 8, 21], ['tree_peach', 11, 31],
    ['tree_peach', 38, 21], ['tree_peach', 55, 11],
    // Ancient Camphor Shade Trees (大香樟树)
    ['tree_camphor', 26, 2], ['tree_camphor', 31, 3], ['tree_camphor', 40, 6], ['tree_camphor', 47, 7],
    ['tree_camphor', 53, 6], ['tree_camphor', 56, 18], ['tree_camphor', 54, 27],
    ['tree_camphor', 18, 41], ['tree_camphor', 34, 41],
    // Golden Osmanthus Trees (金桂树)
    ['tree_osmanthus', 41, 11], ['tree_osmanthus', 53, 14], ['tree_osmanthus', 52, 22],
    ['tree_osmanthus', 28, 41], ['tree_osmanthus', 49, 40], ['tree_osmanthus', 6, 39],
  ];
  for (const [sprite, tx, ty] of treeSpecs) {
    world.trees.push({
      sprite, tx, ty,
      swayPhase: Math.random() * Math.PI * 2,
      colRadius: sprite === 'tree_bamboo' ? 0.6 : 0.72,
    });
  }

  // 11. Blooming Pink Lotuses across the Ten-Mile Lotus Pond!
  const lotusCoords = [
    [19, 34], [21, 36], [22, 33], [27, 33], [30, 35], [32, 34], [29, 37],
    [20, 38], [24, 37], [26, 38], [10, 35], [7, 36], [37, 35], [40, 36],
    [48, 35], [52, 36], [55, 34], [40, 23],
  ];
  for (const [lx, ly] of lotusCoords) {
    if (world.tiles[idx(lx, ly)] === TILES.WATER && !world.structures[`${lx},${ly}`]) {
      world.structures[`${lx},${ly}`] = { type: 'lotus', harvestable: Math.random() < 0.45 };
    }
  }

  spawnDailyForage(world, 'spring');

  // 12. Courtyard Animals (strictly kept inside courtyard plaza!)
  world.animals.push({
    id: 'cat_ju',
    kind: 'cat',
    name: '阿橘',
    x: 28.0 * TILE_SIZE,
    y: 12.8 * TILE_SIZE,
    homeX: 28.0 * TILE_SIZE,
    homeY: 12.4 * TILE_SIZE,
    vx: 0, vy: 0,
    dir: 1,
    state: 'sleep',
    timer: 6,
    pettedToday: false,
  });
  addChicken(world, 31.2, 11.4, 'white', '雪球');
  addChicken(world, 32.0, 12.8, 'brown', '花羽');

  // 13. Multi-segment Swimming Koi Fish in the Lotus Pond
  for (let i = 0; i < 9; i++) {
    world.koi.push({
      x: (19 + Math.random() * 13) * TILE_SIZE,
      y: (33.5 + Math.random() * 5) * TILE_SIZE,
      angle: Math.random() * Math.PI * 2,
      speed: 9 + Math.random() * 8,
      color: i % 3 === 0 ? '#e8482e' : (i % 3 === 1 ? '#f5952f' : '#f2c744'),
      phase: Math.random() * Math.PI * 2,
    });
  }

  // 14. Butterflies
  for (let i = 0; i < 12; i++) {
    world.butterflies.push({
      x: (11 + Math.random() * 38) * TILE_SIZE,
      y: (12 + Math.random() * 19) * TILE_SIZE,
      angle: Math.random() * Math.PI * 2,
      color: i % 3 === 0 ? '#ffd84d' : (i % 3 === 1 ? '#ffaec4' : '#8ed6f7'),
      phase: Math.random() * Math.PI * 2,
    });
  }

  // 15. Soft Drifting Cloud Shadows
  for (let i = 0; i < 6; i++) {
    world.clouds.push({
      x: Math.random() * MAP_COLS * TILE_SIZE,
      y: Math.random() * MAP_ROWS * TILE_SIZE,
      rx: 75 + Math.random() * 75,
      ry: 34 + Math.random() * 28,
      speed: 5 + Math.random() * 4.5,
    });
  }

  return world;
}

export function addChicken(world, tx, ty, variant = 'white', name = '小鸡') {
  world.animals.push({
    id: `hen_${world.animals.length}_${Date.now()}`,
    kind: variant === 'white' ? 'hen_white' : 'hen_brown',
    name,
    x: tx * TILE_SIZE,
    y: ty * TILE_SIZE,
    homeX: 31.2 * TILE_SIZE,
    homeY: 12.2 * TILE_SIZE,
    vx: 0, vy: 0,
    dir: 1,
    state: 'idle',
    timer: 1 + Math.random() * 3,
    pettedToday: false,
  });
}

export function spawnDailyForage(world, seasonId) {
  const shootZones = [
    [4, 7], [5, 11], [4, 16], [5, 22], [9, 10], [4, 27], [6, 25], [10, 7],
  ];
  let spawned = 0;
  for (const [sx, sy] of shootZones) {
    const key = `${sx},${sy}`;
    if (!world.structures[key] && Math.random() < 0.5 && spawned < 4) {
      world.structures[key] = { type: 'shoot' };
      spawned++;
    }
  }
  for (const st of Object.values(world.structures)) {
    if (st.type === 'lotus' && Math.random() < (seasonId === 'summer' ? 0.65 : 0.4)) {
      st.harvestable = true;
    }
  }
}

export function getZoneAt(tx, ty) {
  for (const z of ZONES) {
    if (tx >= z.x1 && tx <= z.x2 && ty >= z.y1 && ty <= z.y2) return z;
  }
  return ZONES[0];
}

export function isSolidTile(world, tx, ty) {
  if (tx < 1 || ty < 1 || tx >= world.cols - 1 || ty >= world.rows - 1) return true;
  const tile = world.tiles[ty * world.cols + tx];
  if (tile === TILES.WATER) return true;

  const st = world.structures[`${tx},${ty}`];
  if (st && (
    st.type === 'fence' || st.type === 'stonewall' || st.type === 'lantern' ||
    st.type === 'sprinkler' || st.type === 'stone' || st.type === 'waterjar' ||
    st.type === 'teatable' || st.type === 'signpost'
  )) {
    return true;
  }

  for (const b of world.buildings) {
    if (b.colBox && tx + 0.5 >= b.colBox.x1 && tx + 0.5 <= b.colBox.x2 && ty + 0.5 >= b.colBox.y1 && ty + 0.5 <= b.colBox.y2) {
      return true;
    }
  }
  for (const t of world.trees) {
    const dx = tx + 0.5 - t.tx;
    const dy = ty + 0.5 - t.ty;
    if (dx * dx + dy * dy < t.colRadius * t.colRadius) return true;
  }
  return false;
}

export function isNearWater(world, tx, ty) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = tx + dx, ny = ty + dy;
      if (nx >= 0 && nx < world.cols && ny >= 0 && ny < world.rows) {
        if (world.tiles[ny * world.cols + nx] === TILES.WATER) return true;
      }
    }
  }
  return false;
}

export function advanceNightGrowth(world, weather, seasonId) {
  const report = { wateredBySprinklers: 0, cropsGrown: 0, cropsMatured: 0, eggsLaid: 0 };

  for (const plot of Object.values(world.plots)) {
    const crop = CROPS[plot.cropId];
    if (!crop) continue;
    if (plot.watered && !plot.ready) {
      const speedBonus = plot.fertilized ? 1.35 : 1.0;
      const seasonBonus = crop.seasons.includes(seasonId) ? 1.15 : 1.0;
      plot.daysGrown += 1 * speedBonus * seasonBonus;
      report.cropsGrown++;
      if (plot.daysGrown >= crop.days) {
        plot.stage = 4;
        plot.ready = true;
        report.cropsMatured++;
      } else {
        plot.stage = Math.min(3, Math.max(1, Math.floor((plot.daysGrown / crop.days) * 4)));
      }
    }
    plot.watered = (weather === 'rainy');
  }

  for (const [key, st] of Object.entries(world.structures)) {
    if (st.type !== 'sprinkler') continue;
    const [sx, sy] = key.split(',').map(Number);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const p = world.plots[`${sx + dx},${sy + dy}`];
        if (p && !p.watered) {
          p.watered = true;
          report.wateredBySprinklers++;
        }
      }
    }
  }

  for (const a of world.animals) {
    if (a.kind === 'hen_white' || a.kind === 'hen_brown') {
      const chance = a.pettedToday ? 0.92 : 0.5;
      if (Math.random() < chance) {
        const ex = Math.round(a.homeX / TILE_SIZE + (Math.random() * 2.5 - 1.2));
        const ey = Math.round(a.homeY / TILE_SIZE + (Math.random() * 1.6 - 0.8));
        const k = `${ex},${ey}`;
        if (!world.structures[k] && world.tiles[ey * world.cols + ex] === TILES.COURTYARD) {
          world.structures[k] = { type: 'egg' };
          report.eggsLaid++;
        }
      }
    }
    a.pettedToday = false;
  }

  spawnDailyForage(world, seasonId);
  return report;
}

export function spawnParticles(world, x, y, color, count = 8, kind = 'spark') {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = kind === 'smoke' ? (4 + Math.random() * 7) : (18 + Math.random() * 44);
    world.particles.push({
      x,
      y,
      vx: kind === 'smoke' ? (3 + Math.random() * 4) : Math.cos(ang) * spd,
      vy: kind === 'smoke' ? (-12 - Math.random() * 9) : (Math.sin(ang) * spd - (kind === 'dirt' ? 28 : 16)),
      life: kind === 'smoke' ? 2.2 : (0.45 + Math.random() * 0.4),
      maxLife: kind === 'smoke' ? 2.2 : 0.85,
      size: kind === 'smoke' ? (3 + Math.random() * 3) : (kind === 'heart' ? 5 : 2 + Math.random() * 2),
      color,
      kind,
    });
  }
}

export function addWaterRipple(world, x, y, maxR = 11) {
  world.ripples.push({ x, y, r: 2, maxR, life: 0.75, maxLife: 0.75 });
}

export function addFloatingText(world, x, y, text, color = '#fff5cc') {
  world.floatingTexts.push({ x, y, text, color, life: 1.45, maxLife: 1.45 });
}

function animalCanStand(world, x, y) {
  // Check 4 foot points so cat/hens never clip into stone walls, fences, or water!
  const pts = [[x - 6, y - 4], [x + 6, y - 4], [x - 6, y + 6], [x + 6, y + 6]];
  for (const [px, py] of pts) {
    if (isSolidTile(world, Math.floor(px / TILE_SIZE), Math.floor(py / TILE_SIZE))) return false;
  }
  return true;
}

export function updateWorldEntities(world, dt, timeMin, weather, seasonId) {
  // 1. Courtyard Animals
  for (const a of world.animals) {
    a.timer -= dt;
    if (a.kind === 'cat') {
      if (a.timer <= 0) {
        if (Math.random() < 0.62) {
          a.state = 'sleep';
          a.vx = 0; a.vy = 0;
          a.timer = 4.5 + Math.random() * 6;
        } else {
          a.state = 'walk';
          const ang = Math.random() * Math.PI * 2;
          a.vx = Math.cos(ang) * 15;
          a.vy = Math.sin(ang) * 15;
          if (Math.abs(a.vx) > 2) a.dir = a.vx >= 0 ? 1 : -1;
          a.timer = 1.2 + Math.random() * 2.0;
        }
      }
      if (a.state === 'walk') {
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        if (Math.hypot(nx - a.homeX, ny - a.homeY) < TILE_SIZE * 2.8 && animalCanStand(world, nx, ny)) {
          a.x = nx; a.y = ny;
        } else {
          a.state = 'sleep';
          a.vx = 0; a.vy = 0;
        }
      }
    } else {
      if (a.timer <= 0) {
        if (Math.random() < 0.45) {
          a.state = 'idle';
          a.vx = 0; a.vy = 0;
          a.timer = 1.5 + Math.random() * 2.5;
        } else {
          a.state = 'walk';
          const ang = Math.random() * Math.PI * 2;
          a.vx = Math.cos(ang) * 19;
          a.vy = Math.sin(ang) * 19;
          if (Math.abs(a.vx) > 2) a.dir = a.vx >= 0 ? 1 : -1;
          a.timer = 1.2 + Math.random() * 1.8;
        }
      }
      if (a.state === 'walk') {
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        if (Math.hypot(nx - a.homeX, ny - a.homeY) < TILE_SIZE * 3.4 && animalCanStand(world, nx, ny)) {
          a.x = nx; a.y = ny;
        } else {
          a.vx = -a.vx; a.vy = -a.vy;
          a.dir = a.vx >= 0 ? 1 : -1;
        }
      }
    }
  }

  // 2. Swimming Koi Fish + Occasional Surface Ripples
  for (const k of world.koi) {
    k.phase += dt * 4.5;
    k.angle += Math.sin(k.phase * 0.35) * dt * 0.65;
    const nx = k.x + Math.cos(k.angle) * k.speed * dt;
    const ny = k.y + Math.sin(k.angle) * k.speed * dt;
    const tx = Math.floor(nx / TILE_SIZE);
    const ty = Math.floor(ny / TILE_SIZE);
    if (tx >= 2 && tx < world.cols - 2 && ty >= 2 && ty < world.rows - 2 && world.tiles[ty * world.cols + tx] === TILES.WATER) {
      k.x = nx; k.y = ny;
      if (Math.random() < dt * 0.35) addWaterRipple(world, k.x, k.y, 9);
    } else {
      k.angle += Math.PI * 0.72 + (Math.random() - 0.5) * 0.5;
    }
  }

  // 3. Butterflies
  if (timeMin < 18.5 * 60 && weather !== 'rainy') {
    for (const bf of world.butterflies) {
      bf.phase += dt * 8;
      bf.angle += (Math.random() - 0.5) * dt * 3.4;
      bf.x += Math.cos(bf.angle) * 16 * dt;
      bf.y += Math.sin(bf.angle) * 12 * dt;
      if (bf.x < 10 * TILE_SIZE || bf.x > 50 * TILE_SIZE) bf.angle = Math.PI - bf.angle;
      if (bf.y < 10 * TILE_SIZE || bf.y > 32 * TILE_SIZE) bf.angle = -bf.angle;
    }
  }

  // 4. Clouds
  for (const cl of world.clouds) {
    cl.x += cl.speed * dt;
    if (cl.x - cl.rx > MAP_COLS * TILE_SIZE) {
      cl.x = -cl.rx;
      cl.y = Math.random() * MAP_ROWS * TILE_SIZE;
    }
  }

  // 5. Chimney smoke, peach petals, fireflies, rain pond ripples
  const house = world.buildings.find((b) => b.id === 'house');
  if (house && Math.random() < dt * 2.2) {
    spawnParticles(world, house.chimney.x * TILE_SIZE, house.chimney.y * TILE_SIZE, 'rgba(245, 240, 232, 0.55)', 1, 'smoke');
  }

  const petalRate = weather === 'breezy' ? 9.5 : 2.8;
  if (weather !== 'rainy' && Math.random() < dt * petalRate) {
    const col = seasonId === 'autumn' ? '#f5c749' : (seasonId === 'winter' ? '#eef8ff' : '#ffb8cc');
    world.particles.push({
      x: Math.random() * MAP_COLS * TILE_SIZE,
      y: Math.random() * MAP_ROWS * TILE_SIZE - 40,
      vx: 14 + Math.random() * 14,
      vy: 10 + Math.random() * 12,
      life: 4.5, maxLife: 4.5, size: 2.5, color: col, kind: 'petal',
    });
  }

  if (weather === 'rainy' && Math.random() < dt * 8) {
    const rx = (16 + Math.random() * 34) * TILE_SIZE;
    const ry = (33 + Math.random() * 6) * TILE_SIZE;
    addWaterRipple(world, rx, ry, 7);
  }

  if (timeMin >= 18 * 60 && weather !== 'rainy' && Math.random() < dt * 5) {
    world.particles.push({
      x: (8 + Math.random() * 44) * TILE_SIZE,
      y: (12 + Math.random() * 28) * TILE_SIZE,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 10,
      life: 3.5 + Math.random() * 2, maxLife: 5.5, size: 2.2, color: '#e8ff78', kind: 'firefly',
    });
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) { world.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'dirt' || p.kind === 'water') p.vy += 95 * dt;
    if (p.kind === 'petal') p.x += Math.sin(p.life * 3) * 8 * dt;
    if (p.kind === 'firefly') {
      p.vx += (Math.random() - 0.5) * 18 * dt;
      p.vy += (Math.random() - 0.5) * 18 * dt;
    }
  }

  for (let i = world.ripples.length - 1; i >= 0; i--) {
    const rp = world.ripples[i];
    rp.life -= dt;
    if (rp.life <= 0) { world.ripples.splice(i, 1); continue; }
    rp.r = 2 + (1 - rp.life / rp.maxLife) * (rp.maxR - 2);
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.life -= dt;
    ft.y -= 16 * dt;
    if (ft.life <= 0) world.floatingTexts.splice(i, 1);
  }
}
