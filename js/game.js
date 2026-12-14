// Core Game Engine for 《桃源小院 · 江南像素种菜物语》 — Polish Waves 1–3 Edition
// Dynamic Edge-to-Edge Pixel Viewport, Organic Autotiled Terrain & Connected Soil Beds,
// Native-Aspect Hand-Drawn Sprites, Animated Watering Arcs & Tool Swings, Hold-to-Farm,
// Multi-Segment Swimming Koi, Sunbeams, Lantern Glow, Speech Bubbles & Milestones!

import {
  TILE_SIZE, MAP_COLS, MAP_ROWS, TILES,
  CROPS, EXTRA_ITEMS, RECIPES, UPGRADES, QUALITY_INFO, SEASONS, WEATHERS, ORDER_TEMPLATES,
  GAME_MINUTES_PER_REAL_SEC, DAY_START_MIN, DAY_END_MIN,
} from './constants.js';
import { loadAllAssets, SEASON_PALETTES, drawConnectedSoil } from './sprites.js';
import {
  createWorld, addChicken, getZoneAt, isSolidTile, isNearWater,
  advanceNightGrowth, spawnParticles, addWaterRipple, addFloatingText, updateWorldEntities,
} from './world.js';
import { audio } from './audio.js';
import { UIManager } from './ui.js';

const SAVE_KEY = 'jiangnan_farm_save_v2';

const MILESTONES = [
  { id: 'first_harvest', name: '初尝丰收', check: (s) => s.totalHarvested >= 1, reward: 50 },
  { id: 'ten_harvests', name: '十畦新绿', check: (s) => s.totalHarvested >= 10, reward: 120 },
  { id: 'first_fish', name: '荷塘垂钓客', check: (s) => (s.extras.crucian || 0) + (s.extras.koi || 0) >= 1, reward: 80 },
  { id: 'first_dish', name: '江南小厨神', check: (s) => Object.values(s.dishes).some((v) => v > 0), reward: 100 },
  { id: 'gold_crop', name: '金星珍品', check: (s) => Object.values(s.almanac).some((a) => a.bestQuality >= 2), reward: 150 },
];

class JiangnanFarmGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.viewW = 640;
    this.viewH = 360;
    this.resizeCanvas();

    this.assets = null;
    this.world = createWorld();
    this.ui = new UIManager(this);

    this.running = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.shakeTime = 0;
    this.footstepTimer = 0;

    this.cam = { x: 0, y: 0 };

    // Player starts right in front of the Jiangnan courtyard cottage!
    this.player = {
      x: 24.8 * TILE_SIZE,
      y: 12.2 * TILE_SIZE,
      dir: 'down',
      moving: false,
      walkPhase: 0,
      actionTimer: 0,
      actionKind: '',
      actionTargetX: 0,
      actionTargetY: 0,
    };

    this.currentZone = getZoneAt(25, 12);
    this.selectedSlot = 0;

    // Input + Smooth Hold-to-Farm + Mobile Analog Touch Joystick state
    this.keys = new Set();
    this.mouse = { clientX: 0, clientY: 0, worldX: 0, worldY: 0, tx: -1, ty: -1, inside: false, down: false, lastActionTile: '' };
    this.touch = {
      joyId: null,
      joyX: 0,
      joyY: 0,
      canvasTouchId: null,
      holdPrimary: false,
      holdCooldown: 0,
    };
    // Tap-to-walk + auto-interact destination (super convenient on portrait phones!)
    this.autoMove = null; // { x, y, tx, ty, timer }

    this.fishing = {
      active: false,
      phase: 'wait',
      waitTimer: 0,
      cursor: 0.15,
      dir: 1,
      speed: 1.25,
      targetStart: 0.35,
      targetWidth: 0.24,
      bobberX: 0,
      bobberY: 0,
      fishKind: 'crucian',
    };

    this.state = this.makeInitialState();
    this.bootstrap();
  }

  // Dynamic crisp pixel viewport matching exact window aspect ratio — tuned for desktop, portrait phone, and landscape phone!
  resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isPhone = w <= 900 || window.matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('is-mobile', isPhone);
    this.isPortraitMobile = isPhone && h > w;

    let scale = 2.0;
    if (w >= 1400) scale = 2.15;
    else if (w <= 480) scale = 1.62;       // Portrait smartphone: lush, crisp, easy-to-tap tiles!
    else if (h <= 480) scale = 1.65;       // Landscape smartphone: crisp widescreen view!
    else if (w <= 900) scale = 1.75;       // Tablet / compact window

    this.viewW = Math.max(220, Math.round(w / scale));
    this.viewH = Math.max(200, Math.round(h / scale));
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;
  }

  haptic(pattern = 10) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (_) {}
  }

  warpToZone(zoneId) {
    const spots = {
      courtyard: { tx: 24.8, ty: 12.2, name: '桃源小院' },
      farmland: { tx: 24.5, ty: 21.5, name: '沃土菜园' },
      bamboo: { tx: 7.5, ty: 15.5, name: '翠竹桃林' },
      lotus: { tx: 24.8, ty: 32.8, name: '十里荷塘栈道' },
      market: { tx: 48.0, ty: 18.8, name: '村口茶市' },
    };
    const dst = spots[zoneId];
    if (!dst) return;
    if (this.fishing.active) this.cancelFishing();
    this.autoMove = null;
    this.player.x = dst.tx * TILE_SIZE;
    this.player.y = dst.ty * TILE_SIZE;
    this.player.dir = 'down';
    this.haptic(12);
    audio.sfxPlant();
    spawnParticles(this.world, this.player.x, this.player.y - 8, '#ffd4de', 12, 'spark');
    this.ui.toast(`已漫步至【${dst.name}】`, 'good');
  }

  makeInitialState() {
    return {
      day: 1,
      seasonIdx: 0,
      timeMin: DAY_START_MIN,
      weather: 'sunny',
      tomorrowWeather: 'breezy',
      gold: 220,
      level: 1,
      exp: 0,
      energy: 100,
      maxEnergy: 100,
      water: 24,
      maxWater: 24,
      totalHarvested: 0,
      seeds: { bokchoy: 6, radish: 6, scallion: 4, gourd: 2, tomato: 2 },
      harvests: {},
      extras: { fertilizer: 4, fence: 6 },
      dishes: {},
      upgrades: {},
      almanac: {},
      milestones: {},
      orders: this.generateOrders(),
      shippedToday: [],
    };
  }

  generateOrders() {
    const pool = [...ORDER_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, 3);
    return pool.map((tpl) => {
      const amount = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
      const base = CROPS[tpl.crop]?.sellPrice || EXTRA_ITEMS[tpl.crop]?.sellPrice || 50;
      return {
        npc: tpl.npc,
        crop: tpl.crop,
        amount,
        reward: Math.round(base * amount * tpl.rewardMult),
        text: tpl.text,
        done: false,
      };
    });
  }

  async bootstrap() {
    this.assets = await loadAllAssets();
    this.ui.initIcons();
    const hasSave = !!localStorage.getItem(SAVE_KEY);
    this.ui.showContinueButton(hasSave);

    this.cam.x = Math.max(0, this.player.x - this.viewW / 2);
    this.cam.y = Math.max(0, this.player.y - this.viewH / 2 + 24);

    this.bindInputs();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  startNewGame() {
    this.world = createWorld();
    this.state = this.makeInitialState();
    this.player.x = 24.8 * TILE_SIZE;
    this.player.y = 12.2 * TILE_SIZE;
    this.player.dir = 'down';
    this.selectedSlot = 0;
    this.running = true;
    this.ui.showGameHUD(true);
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.ui.showZoneBanner(getZoneAt(25, 12));
    this.ui.toast('欢迎回到桃源小院！按住左键可连片翻地浇水，去南边荷塘还能垂钓~', 'good');
    this.saveGame();
  }

  continueSavedGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return this.startNewGame();
      const data = JSON.parse(raw);
      this.world = createWorld();
      Object.assign(this.state, data.state);
      if (!this.state.milestones) this.state.milestones = {};
      if (data.tiles) this.world.tiles = new Uint8Array(data.tiles);
      if (data.plots) this.world.plots = data.plots;
      if (data.structures) this.world.structures = data.structures;
      if (data.player) {
        this.player.x = data.player.x;
        this.player.y = data.player.y;
      }
      this.syncUpgradeProps();
      this.running = true;
      this.ui.showGameHUD(true);
      this.ui.updateHUD();
      this.ui.renderHotbar();
      this.ui.showZoneBanner(getZoneAt(Math.floor(this.player.x / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE)));
      this.ui.toast(`欢迎归来 · 第 ${this.state.day} 日`, 'good');
      audio.setRain(this.state.weather === 'rainy');
    } catch (e) {
      console.warn('Load failed, starting fresh', e);
      this.startNewGame();
    }
  }

  saveGame() {
    try {
      const payload = {
        state: this.state,
        tiles: Array.from(this.world.tiles),
        plots: this.world.plots,
        structures: this.world.structures,
        player: { x: this.player.x, y: this.player.y },
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  checkMilestones() {
    for (const m of MILESTONES) {
      if (!this.state.milestones[m.id] && m.check(this.state)) {
        this.state.milestones[m.id] = true;
        this.state.gold += m.reward;
        audio.sfxHarvest(true);
        this.ui.toast(`达成田园雅事【${m.name}】！赏银 +${m.reward} 文`, 'good');
      }
    }
  }

  syncUpgradeProps() {
    if (this.state.upgrades.scarecrow && !this.world.buildings.some((b) => b.id === 'scarecrow')) {
      this.world.buildings.push({
        id: 'scarecrow', type: 'decor', sprite: 'prop_scarecrow',
        tx: 21.8, ty: 22.8, targetH: 2.4, colBox: { x1: 22.2, y1: 24.0, x2: 23.2, y2: 24.9 },
      });
    }
    if (this.state.upgrades.drying_tray && !this.world.buildings.some((b) => b.id === 'tray')) {
      this.world.buildings.push({
        id: 'tray', type: 'decor', sprite: 'prop_tray',
        tx: 21.6, ty: 11.4, targetH: 1.7, colBox: { x1: 21.8, y1: 11.8, x2: 23.1, y2: 12.8 },
      });
    }
    if (this.state.upgrades.extra_chicken && this.world.animals.filter((a) => a.kind.startsWith('hen')).length < 3) {
      addChicken(this.world, 31.8, 11.8, 'brown', '金羽');
    }
  }

  bindInputs() {
    window.addEventListener('resize', () => this.resizeCanvas());

    window.addEventListener('keydown', (e) => {
      if (!this.running) return;
      const k = e.key.toLowerCase();

      if (k === 'escape') {
        if (this.fishing.active) this.cancelFishing();
        else if (this.ui.activeModal && this.ui.activeModal !== 'summary') this.ui.closeModal();
        return;
      }

      if (this.ui.activeModal) return;

      if (this.fishing.active) {
        if (k === ' ' || k === 'e') {
          e.preventDefault();
          this.pullFishingRod();
        }
        return;
      }

      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        return;
      }

      if (k >= '1' && k <= '9') {
        this.selectSlot(Number(k) - 1);
      } else if (k === 'b') {
        this.ui.openModal('shop');
      } else if (k === 'k') {
        this.ui.openModal('cook');
      } else if (k === 'q') {
        this.ui.openModal('orders');
      } else if (k === 'c') {
        this.ui.openModal('almanac');
      } else if (k === 'h') {
        this.ui.openModal('help');
      } else if (k === 'm') {
        document.getElementById('btn-sound').click();
      } else if (k === ' ') {
        e.preventDefault();
        const t = this.getFacingTile();
        this.primaryActionAt(t.tx, t.ty);
      } else if (k === 'e') {
        e.preventDefault();
        const t = this.getFacingTile();
        this.secondaryActionAt(t.tx, t.ty);
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    this.canvas.addEventListener('mousemove', (e) => {
      this.mouse.clientX = e.clientX;
      this.mouse.clientY = e.clientY;
      this.mouse.inside = true;
      this.updateMouseWorld();
      // Smooth drag/hold farming across adjacent tiles!
      if (this.mouse.down && this.running && !this.ui.activeModal && !this.fishing.active) {
        const tk = `${this.mouse.tx},${this.mouse.ty}`;
        if (tk !== this.mouse.lastActionTile) {
          this.mouse.lastActionTile = tk;
          this.primaryActionAt(this.mouse.tx, this.mouse.ty, true);
        }
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
      this.mouse.down = false;
      this.ui.updateInspector(-1, -1);
    });

    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
      this.mouse.lastActionTile = '';
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.running || this.ui.activeModal) return;
      audio.init();
      this.updateMouseWorld();
      if (this.fishing.active) {
        this.pullFishingRod();
        return;
      }
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.lastActionTile = `${this.mouse.tx},${this.mouse.ty}`;
        this.primaryActionAt(this.mouse.tx, this.mouse.ty, false);
      } else if (e.button === 2) {
        this.secondaryActionAt(this.mouse.tx, this.mouse.ty);
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (!this.running || this.ui.activeModal) return;
      const slots = this.getHotbarSlots();
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectSlot((this.selectedSlot + dir + slots.length) % slots.length);
    }, { passive: true });

    this.bindTouchControls();
  }

  bindTouchControls() {
    // Unlock Web Audio cleanly on first touch on iOS / Android
    const unlockAudio = () => audio.init();
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });

    // 1. Virtual Analog Thumb Joystick (bottom-left)
    const joyZone = document.getElementById('joy-zone');
    const joyBase = document.getElementById('joy-base');
    const joyKnob = document.getElementById('joy-knob');

    const updateJoyFromPoint = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.touch.joyX = dist > 6 ? dx / maxR : 0;
      this.touch.joyY = dist > 6 ? dy / maxR : 0;
      joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    };

    const resetJoy = () => {
      this.touch.joyId = null;
      this.touch.joyX = 0;
      this.touch.joyY = 0;
      joyBase.classList.remove('active');
      joyKnob.style.transform = 'translate(0px, 0px)';
    };

    if (joyZone) {
      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        audio.init();
        if (this.touch.joyId !== null) return;
        this.autoMove = null;
        const t = e.changedTouches[0];
        this.touch.joyId = t.identifier;
        joyBase.classList.add('active');
        updateJoyFromPoint(t.clientX, t.clientY);
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.touch.joyId) {
            updateJoyFromPoint(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.touch.joyId) { resetJoy(); break; }
        }
      };
      joyZone.addEventListener('touchend', endJoy, { passive: true });
      joyZone.addEventListener('touchcancel', endJoy, { passive: true });
    }

    // 2. Right-Thumb Smart Action Buttons (Primary Hold-to-Farm + Secondary Quick Harvest/Eat)
    const btnPri = document.getElementById('btn-act-primary');
    const btnSec = document.getElementById('btn-act-secondary');

    const triggerPrimaryFacing = () => {
      if (!this.running || this.ui.activeModal) return;
      audio.init();
      if (this.fishing.active) {
        this.pullFishingRod();
        return;
      }
      // Check if standing right next to an interactable building first!
      const ptx = this.player.x / TILE_SIZE;
      const pty = this.player.y / TILE_SIZE;
      for (const b of this.world.buildings) {
        if (!b.interact) continue;
        if (Math.hypot(ptx - b.interact.tx, pty - b.interact.ty) <= b.interact.radius) {
          this.handleBuildingInteract(b.interact.action);
          return;
        }
      }
      // Check nearby animal to pet
      for (const a of this.world.animals) {
        if (Math.hypot(this.player.x - a.x, this.player.y - a.y) < TILE_SIZE * 1.9) {
          this.petAnimal(a);
          return;
        }
      }
      const f = this.getFacingTile();
      this.primaryActionAt(f.tx, f.ty, false);
    };

    if (btnPri) {
      btnPri.addEventListener('touchstart', (e) => {
        e.preventDefault();
        btnPri.classList.add('pressed');
        this.touch.holdPrimary = true;
        this.touch.holdCooldown = 0.28;
        triggerPrimaryFacing();
      }, { passive: false });
      const endPri = () => {
        btnPri.classList.remove('pressed');
        this.touch.holdPrimary = false;
      };
      btnPri.addEventListener('touchend', endPri, { passive: true });
      btnPri.addEventListener('touchcancel', endPri, { passive: true });
      btnPri.addEventListener('click', (e) => {
        // Fallback for non-touch pointer testing
        if (e.detail > 0 && !window.matchMedia('(pointer: coarse)').matches) triggerPrimaryFacing();
      });
    }

    if (btnSec) {
      btnSec.addEventListener('touchstart', (e) => {
        e.preventDefault();
        btnSec.classList.add('pressed');
        audio.init();
        if (!this.running || this.ui.activeModal) return;
        const f = this.getFacingTile();
        this.secondaryActionAt(f.tx, f.ty);
      }, { passive: false });
      const endSec = () => btnSec.classList.remove('pressed');
      btnSec.addEventListener('touchend', endSec, { passive: true });
      btnSec.addEventListener('touchcancel', endSec, { passive: true });
      btnSec.addEventListener('click', (e) => {
        if (e.detail > 0 && !window.matchMedia('(pointer: coarse)').matches) {
          const f = this.getFacingTile();
          this.secondaryActionAt(f.tx, f.ty);
        }
      });
    }

    // 3. Direct Touch-to-Farm, Tap-to-Walk & Drag-to-Farm right on the Canvas!
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.running || this.ui.activeModal) return;
      e.preventDefault();
      audio.init();
      if (this.fishing.active) {
        this.pullFishingRod();
        return;
      }
      const t = e.changedTouches[0];
      this.touch.canvasTouchId = t.identifier;
      this.mouse.clientX = t.clientX;
      this.mouse.clientY = t.clientY;
      this.mouse.inside = true;
      this.updateMouseWorld();
      this.mouse.lastActionTile = `${this.mouse.tx},${this.mouse.ty}`;

      // If tapped tile is far away (> 2.8 tiles), smoothly auto-walk over & auto-interact!
      const distTiles = Math.hypot((this.mouse.tx + 0.5) - this.player.x / TILE_SIZE, (this.mouse.ty + 0.5) - this.player.y / TILE_SIZE);
      if (distTiles > 2.8 && this.mouse.tx >= 1 && this.mouse.ty >= 1 && this.mouse.tx < MAP_COLS - 1 && this.mouse.ty < MAP_ROWS - 1) {
        this.autoMove = {
          x: (this.mouse.tx + 0.5) * TILE_SIZE,
          y: (this.mouse.ty + 0.5) * TILE_SIZE,
          tx: this.mouse.tx,
          ty: this.mouse.ty,
          timer: 4.5,
        };
        spawnParticles(this.world, this.autoMove.x, this.autoMove.y, '#ffe57f', 5, 'spark');
      } else {
        this.autoMove = null;
        this.primaryActionAt(this.mouse.tx, this.mouse.ty, false);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.running || this.ui.activeModal || this.fishing.active) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.canvasTouchId) {
          this.mouse.clientX = t.clientX;
          this.mouse.clientY = t.clientY;
          this.updateMouseWorld();
          const tk = `${this.mouse.tx},${this.mouse.ty}`;
          if (tk !== this.mouse.lastActionTile) {
            this.mouse.lastActionTile = tk;
            this.primaryActionAt(this.mouse.tx, this.mouse.ty, true);
          }
          break;
        }
      }
    }, { passive: false });

    const endCanvasTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.canvasTouchId) {
          this.touch.canvasTouchId = null;
          this.mouse.lastActionTile = '';
          break;
        }
      }
    };
    this.canvas.addEventListener('touchend', endCanvasTouch, { passive: true });
    this.canvas.addEventListener('touchcancel', endCanvasTouch, { passive: true });

    // Tapping directly on the fishing bar overlay pulls the rod cleanly on phones!
    if (this.ui.el.fishingOverlay) {
      this.ui.el.fishingOverlay.addEventListener('touchstart', (e) => {
        if (!this.fishing.active) return;
        e.preventDefault();
        this.pullFishingRod();
      }, { passive: false });
    }
  }

  updateMouseWorld() {
    const rect = this.canvas.getBoundingClientRect();
    const vx = ((this.mouse.clientX - rect.left) / rect.width) * this.viewW;
    const vy = ((this.mouse.clientY - rect.top) / rect.height) * this.viewH;
    this.mouse.worldX = vx + this.cam.x;
    this.mouse.worldY = vy + this.cam.y;
    this.mouse.tx = Math.floor(this.mouse.worldX / TILE_SIZE);
    this.mouse.ty = Math.floor(this.mouse.worldY / TILE_SIZE);
  }

  getFacingTile() {
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    const d = this.player.dir;
    return {
      tx: ptx + (d === 'right' ? 1 : d === 'left' ? -1 : 0),
      ty: pty + (d === 'down' ? 1 : d === 'up' ? -1 : 0),
    };
  }

  getHotbarSlots() {
    const s = this.state;
    const slots = [
      { kind: 'tool', id: 'hoe', label: s.upgrades.copper_hoe ? '精钢宽锄 (1×3)' : '农家铁锄', hint: '按住左键在沃土草地连片翻垦菜畦' },
      { kind: 'tool', id: 'can', label: s.upgrades.copper_can ? '红铜长嘴壶 (1×3)' : '木柄洒水壶', hint: '按住左键浇灌菜畦，去古井/水缸/荷塘打水' },
      { kind: 'tool', id: 'rod', label: '翠竹钓竿', hint: '在十里荷塘栈道或岸边左键垂钓鲫鱼、锦鲤' },
      { kind: 'tool', id: 'sickle', label: '弯月采摘镰', hint: '采摘蔬果、割除杂草、收回篱笆与水车' },
    ];

    for (const [id, cnt] of Object.entries(s.seeds)) {
      if (cnt > 0 && CROPS[id]) {
        slots.push({ kind: 'seed', id, count: cnt, label: CROPS[id].seedName, hint: `按住左键连片播撒在已翻垦菜畦（${CROPS[id].days}日成熟）` });
      }
    }
    for (const id of ['fertilizer', 'fence', 'lantern', 'sprinkler']) {
      const cnt = s.extras[id] || 0;
      if (cnt > 0) {
        const ex = EXTRA_ITEMS[id];
        slots.push({ kind: 'extra', id, count: cnt, label: ex.name, hint: ex.desc });
      }
    }
    for (const [id, cnt] of Object.entries(s.dishes)) {
      if (cnt > 0) {
        const rec = RECIPES.find((r) => r.id === id);
        if (rec) slots.push({ kind: 'dish', id, count: cnt, label: rec.name, hint: `右键品尝回体力 +${rec.energy}，或投入出货竹筐卖 ${rec.sellPrice}文` });
      }
    }
    for (const [key, cnt] of Object.entries(s.harvests)) {
      if (cnt <= 0) continue;
      const [cid, qStr] = key.split('_');
      const q = Number(qStr) || 0;
      const crop = CROPS[cid];
      if (crop) {
        slots.push({
          kind: 'crop', id: cid, quality: q, count: cnt,
          label: `${crop.name}${QUALITY_INFO[q].badge}`,
          hint: `右键生吃回体力 +${crop.energy}，或去茶市/出货竹筐售卖`,
        });
      }
    }
    for (const id of ['egg', 'bamboo_shoot', 'lotus_pod', 'crucian', 'koi']) {
      const cnt = s.extras[id] || 0;
      if (cnt > 0) {
        const ex = EXTRA_ITEMS[id];
        slots.push({ kind: 'extra', id, count: cnt, label: ex.name, hint: `可在灶台做菜、交布告订单或茶市售卖 (${ex.sellPrice}文)` });
      }
    }

    const padded = slots.slice(0, 9);
    while (padded.length < 9) padded.push(null);
    return padded;
  }

  selectSlot(index) {
    this.selectedSlot = Math.max(0, Math.min(8, index));
    this.ui.renderHotbar();
  }

  countItem(id) {
    if (CROPS[id]) {
      return (this.state.harvests[`${id}_0`] || 0) + (this.state.harvests[`${id}_1`] || 0) + (this.state.harvests[`${id}_2`] || 0);
    }
    return this.state.extras[id] || 0;
  }

  consumeItem(id, amount) {
    let rem = amount;
    if (CROPS[id]) {
      for (const q of [0, 1, 2]) {
        const k = `${id}_${q}`;
        const have = this.state.harvests[k] || 0;
        const take = Math.min(have, rem);
        if (take > 0) { this.state.harvests[k] -= take; rem -= take; }
        if (rem <= 0) break;
      }
    } else if (this.state.extras[id]) {
      this.state.extras[id] = Math.max(0, this.state.extras[id] - rem);
    }
  }

  gainExp(amount) {
    this.state.exp += amount;
    const need = this.state.level * 120;
    if (this.state.exp >= need) {
      this.state.exp -= need;
      this.state.level++;
      this.state.maxEnergy += 10;
      this.state.energy = this.state.maxEnergy;
      audio.sfxHarvest(true);
      this.ui.toast(`农艺精进！升至 Lv.${this.state.level}，体力上限提升至 ${this.state.maxEnergy}！`, 'good');
      spawnParticles(this.world, this.player.x, this.player.y - 12, '#ffe066', 18, 'spark');
    }
  }

  primaryActionAt(tx, ty, isDrag = false) {
    if (tx < 0 || ty < 0 || tx >= this.world.cols || ty >= this.world.rows) return;
    const ptx = this.player.x / TILE_SIZE;
    const pty = this.player.y / TILE_SIZE;
    const dx = (tx + 0.5) - ptx;
    const dy = (ty + 0.5) - pty;
    if (Math.abs(dx) > Math.abs(dy)) this.player.dir = dx >= 0 ? 'right' : 'left';
    else this.player.dir = dy >= 0 ? 'down' : 'up';

    const dist = Math.hypot(dx, dy);

    // Non-drag direct interactions (buildings, animals, signposts, water jar)
    if (!isDrag) {
      for (const b of this.world.buildings) {
        if (!b.interact) continue;
        const distClick = Math.hypot((tx + 0.5) - b.interact.tx, (ty + 0.5) - b.interact.ty);
        const distPlayer = Math.hypot(ptx - b.interact.tx, pty - b.interact.ty);
        if (distClick <= 2.3 && distPlayer <= b.interact.radius + 1.4) {
          this.handleBuildingInteract(b.interact.action);
          return;
        }
      }

      for (const a of this.world.animals) {
        const adx = (tx + 0.5) * TILE_SIZE - a.x;
        const ady = (ty + 0.5) * TILE_SIZE - a.y;
        if (Math.hypot(adx, ady) < TILE_SIZE * 1.4 && Math.hypot(this.player.x - a.x, this.player.y - a.y) < TILE_SIZE * 3.2) {
          this.petAnimal(a);
          return;
        }
      }
    }

    if (dist > 3.2) {
      if (!isDrag) this.ui.toast('离得有点远，走近一点再动手吧~', 'warn');
      return;
    }

    const key = `${tx},${ty}`;
    const plot = this.world.plots[key];
    const st = this.world.structures[key];

    // Interactive world props: signpost & ceramic rainwater jar
    if (!isDrag && st) {
      if (st.type === 'signpost') {
        audio.sfxUI();
        this.ui.toast(`指路木牌：${st.text}`);
        return;
      }
      if (st.type === 'waterjar') {
        this.state.water = this.state.maxWater;
        audio.sfxWater();
        spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '#88d8f7', 12, 'water');
        addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE - 4, '大水缸盛满清水！', '#9ee6ff');
        this.ui.updateHUD();
        return;
      }
      if (st.type === 'teatable') {
        audio.sfxUI();
        this.state.energy = Math.min(this.state.maxEnergy, this.state.energy + 6);
        addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE - 4, '小憩品茗 +6体力', '#a6f08c');
        this.ui.updateHUD();
        return;
      }
    }

    // Instant harvest & forage!
    if (plot && plot.ready) {
      this.harvestPlot(tx, ty);
      return;
    }
    if (st && (st.type === 'shoot' || st.type === 'egg' || (st.type === 'lotus' && st.harvestable))) {
      this.collectForage(tx, ty, st);
      return;
    }

    const slot = this.getHotbarSlots()[this.selectedSlot];
    if (!slot) return;

    this.player.actionTimer = 0.24;
    this.player.actionKind = slot.id;
    this.player.actionTargetX = (tx + 0.5) * TILE_SIZE;
    this.player.actionTargetY = (ty + 0.5) * TILE_SIZE;

    if (slot.kind === 'tool') {
      if (slot.id === 'hoe') this.useHoe(tx, ty, isDrag);
      else if (slot.id === 'can') this.useWateringCan(tx, ty, isDrag);
      else if (slot.id === 'rod' && !isDrag) this.tryStartFishing(tx, ty);
      else if (slot.id === 'sickle') this.useSickle(tx, ty);
    } else if (slot.kind === 'seed') {
      this.plantSeed(tx, ty, slot.id, isDrag);
    } else if (slot.kind === 'extra') {
      if (slot.id === 'fertilizer') this.applyFertilizer(tx, ty, isDrag);
      else if (slot.id === 'fence' || slot.id === 'lantern' || slot.id === 'sprinkler') this.placeStructure(tx, ty, slot.id, isDrag);
    }
  }

  secondaryActionAt(tx, ty) {
    const key = `${tx},${ty}`;
    const plot = this.world.plots[key];
    const st = this.world.structures[key];
    const dist = Math.hypot((tx + 0.5) - this.player.x / TILE_SIZE, (ty + 0.5) - this.player.y / TILE_SIZE);

    if (dist <= 3.2) {
      if (plot && plot.ready) return this.harvestPlot(tx, ty);
      if (st && (st.type === 'shoot' || st.type === 'egg' || (st.type === 'lotus' && st.harvestable))) {
        return this.collectForage(tx, ty, st);
      }
      for (const a of this.world.animals) {
        if (Math.hypot((tx + 0.5) * TILE_SIZE - a.x, (ty + 0.5) * TILE_SIZE - a.y) < TILE_SIZE * 1.5) {
          return this.petAnimal(a);
        }
      }
    }

    const slot = this.getHotbarSlots()[this.selectedSlot];
    if (!slot) return;
    if (slot.kind === 'dish') {
      const rec = RECIPES.find((r) => r.id === slot.id);
      if (rec && this.state.dishes[rec.id] > 0) {
        this.state.dishes[rec.id]--;
        this.state.energy = Math.min(this.state.maxEnergy, this.state.energy + rec.energy);
        audio.sfxHarvest(false);
        addFloatingText(this.world, this.player.x, this.player.y - 24, `美味！体力 +${rec.energy}`, '#95eb6b');
        this.ui.updateHUD();
        this.ui.renderHotbar();
      }
    } else if (slot.kind === 'crop') {
      const crop = CROPS[slot.id];
      const hk = `${slot.id}_${slot.quality}`;
      if (crop && this.state.harvests[hk] > 0) {
        this.state.harvests[hk]--;
        this.state.energy = Math.min(this.state.maxEnergy, this.state.energy + crop.energy);
        audio.sfxPlant();
        addFloatingText(this.world, this.player.x, this.player.y - 24, `品尝${crop.name} +${crop.energy}体力`, '#95eb6b');
        this.ui.updateHUD();
        this.ui.renderHotbar();
      }
    }
  }

  handleBuildingInteract(action) {
    if (action === 'shop') {
      this.ui.openModal('shop');
    } else if (action === 'orders') {
      this.ui.openModal('orders');
    } else if (action === 'well') {
      this.state.water = this.state.maxWater;
      audio.sfxWater();
      spawnParticles(this.world, 20.4 * TILE_SIZE, 12.0 * TILE_SIZE, '#88d8f7', 14, 'water');
      addFloatingText(this.world, 20.4 * TILE_SIZE, 11.0 * TILE_SIZE, '古井清泉已装满！', '#9ee6ff');
      this.ui.updateHUD();
    } else if (action === 'house') {
      this.triggerSleep();
    } else if (action === 'ship') {
      const slot = this.getHotbarSlots()[this.selectedSlot];
      if (slot && (slot.kind === 'crop' || slot.kind === 'dish' || (slot.kind === 'extra' && EXTRA_ITEMS[slot.id]?.sellPrice))) {
        const price = this.getSlotSellPrice(slot);
        if (slot.kind === 'crop') this.state.harvests[`${slot.id}_${slot.quality}`]--;
        else if (slot.kind === 'dish') this.state.dishes[slot.id]--;
        else this.state.extras[slot.id]--;
        this.state.shippedToday.push({ name: slot.label, price });
        audio.sfxCoin();
        spawnParticles(this.world, 30 * TILE_SIZE, 12 * TILE_SIZE, '#ffe066', 10, 'spark');
        addFloatingText(this.world, 30 * TILE_SIZE, 11 * TILE_SIZE, `已入筐 (${price}文)`, '#ffe875');
        this.ui.renderHotbar();
        this.saveGame();
      } else {
        this.ui.toast('手持蔬果、鲜鱼、鸡蛋或佳肴点击竹筐即可出货，夜间统一结账！');
      }
    }
  }

  getSlotSellPrice(slot) {
    const trayBonus = this.state.upgrades.drying_tray ? 1.12 : 1.0;
    if (slot.kind === 'crop') {
      return Math.round(CROPS[slot.id].sellPrice * QUALITY_INFO[slot.quality || 0].mult * trayBonus);
    }
    if (slot.kind === 'dish') {
      const rec = RECIPES.find((r) => r.id === slot.id);
      return Math.round((rec ? rec.sellPrice : 100) * trayBonus);
    }
    if (slot.kind === 'extra') {
      return Math.round((EXTRA_ITEMS[slot.id]?.sellPrice || 20) * trayBonus);
    }
    return 0;
  }

  getAreaTargets(tx, ty, upgraded) {
    if (!upgraded) return [[tx, ty]];
    if (this.player.dir === 'left' || this.player.dir === 'right') {
      return [[tx, ty - 1], [tx, ty], [tx, ty + 1]];
    }
    return [[tx - 1, ty], [tx, ty], [tx + 1, ty]];
  }

  useHoe(tx, ty, isDrag = false) {
    if (this.state.energy < 2) return !isDrag && this.ui.toast('体力见底啦，吃点蔬果或回屋歇息吧~', 'warn');
    const targets = this.getAreaTargets(tx, ty, !!this.state.upgrades.copper_hoe);
    let tilled = 0;
    for (const [cx, cy] of targets) {
      if (cx < 2 || cy < 2 || cx >= this.world.cols - 2 || cy >= this.world.rows - 2) continue;
      const t = this.world.tiles[cy * this.world.cols + cx];
      const key = `${cx},${cy}`;
      if ((t === TILES.FARM_MEADOW || t === TILES.GRASS) && !this.world.structures[key] && !isSolidTile(this.world, cx, cy)) {
        this.world.tiles[cy * this.world.cols + cx] = TILES.SOIL_TILLED;
        tilled++;
        spawnParticles(this.world, (cx + 0.5) * TILE_SIZE, (cy + 0.5) * TILE_SIZE, '#8f623e', 7, 'dirt');
      }
    }
    if (tilled > 0) {
      this.state.energy = Math.max(0, this.state.energy - 2);
      this.shakeTime = 0.08;
      this.haptic(10);
      audio.sfxHoe();
      this.ui.updateHUD();
      this.saveGame();
    } else if (!isDrag) {
      this.ui.toast('只能在平整的草地或沃土菜园翻地哦~');
    }
  }

  useWateringCan(tx, ty, isDrag = false) {
    const tile = this.world.tiles[ty * this.world.cols + tx];
    if (tile === TILES.WATER) {
      this.state.water = this.state.maxWater;
      audio.sfxWater();
      spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#8cdbff', 12, 'water');
      addWaterRipple(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, 14);
      addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '荷塘打水已装满！', '#9ee6ff');
      this.ui.updateHUD();
      return;
    }
    if (this.state.water <= 0) {
      return !isDrag && this.ui.toast('水壶空了！去古井、大水缸或荷塘点击装满清泉吧~', 'warn');
    }
    if (this.state.energy < 1) return !isDrag && this.ui.toast('体力不足啦，吃点蔬果或回屋歇息吧~', 'warn');

    const targets = this.getAreaTargets(tx, ty, !!this.state.upgrades.copper_can);
    let watered = 0;
    for (const [cx, cy] of targets) {
      const key = `${cx},${cy}`;
      const t = this.world.tiles[cy * this.world.cols + cx];
      if (t === TILES.SOIL_TILLED) {
        if (this.world.plots[key]) this.world.plots[key].watered = true;
        spawnParticles(this.world, (cx + 0.5) * TILE_SIZE, (cy + 0.5) * TILE_SIZE, '#78ccf2', 9, 'water');
        watered++;
      }
    }
    if (watered > 0) {
      this.state.water = Math.max(0, this.state.water - 1);
      this.state.energy = Math.max(0, this.state.energy - 1);
      audio.sfxWater();
      this.ui.updateHUD();
      this.saveGame();
    }
  }

  plantSeed(tx, ty, cropId, isDrag = false) {
    const key = `${tx},${ty}`;
    if (this.world.tiles[ty * this.world.cols + tx] !== TILES.SOIL_TILLED) {
      return !isDrag && this.ui.toast('请先用锄头把沃土翻松成菜畦，再播撒菜籽哦~', 'warn');
    }
    if (this.world.plots[key]) {
      return !isDrag && this.ui.toast('这格菜畦已经种上作物啦~');
    }
    if ((this.state.seeds[cropId] || 0) <= 0) return;

    this.state.seeds[cropId]--;
    this.world.plots[key] = {
      cropId, stage: 0, daysGrown: 0,
      watered: this.state.weather === 'rainy',
      fertilized: false, ready: false,
    };
    audio.sfxPlant();
    spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#f0d68a', 7, 'spark');
    addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, `种下${CROPS[cropId].name}`, '#d9f799');
    this.ui.renderHotbar();
    this.saveGame();
  }

  applyFertilizer(tx, ty, isDrag = false) {
    const key = `${tx},${ty}`;
    const plot = this.world.plots[key];
    if (!plot) return !isDrag && this.ui.toast('草木灰肥要撒在已经播种的菜畦上哦~', 'warn');
    if (plot.fertilized) return !isDrag && this.ui.toast('这格菜畦已经施过草木灰肥啦~');
    if ((this.state.extras.fertilizer || 0) <= 0) return;

    this.state.extras.fertilizer--;
    plot.fertilized = true;
    audio.sfxPlant();
    spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#e6f573', 12, 'spark');
    addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '已施草木灰肥 ✨', '#f7f07c');
    this.ui.renderHotbar();
    this.saveGame();
  }

  placeStructure(tx, ty, kind, isDrag = false) {
    const key = `${tx},${ty}`;
    const t = this.world.tiles[ty * this.world.cols + tx];
    if (t === TILES.WATER || this.world.structures[key] || this.world.plots[key] || isSolidTile(this.world, tx, ty)) {
      return !isDrag && this.ui.toast('此处已有物件，换一块空地安放吧~', 'warn');
    }
    if ((this.state.extras[kind] || 0) <= 0) return;
    this.state.extras[kind]--;
    this.world.structures[key] = { type: kind };
    audio.sfxHoe();
    spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#f5d98e', 9, 'spark');
    addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, `安放${EXTRA_ITEMS[kind].name}`, '#ffe89c');
    this.ui.renderHotbar();
    this.saveGame();
  }

  useSickle(tx, ty) {
    const key = `${tx},${ty}`;
    const st = this.world.structures[key];
    if (st && st.type === 'weed') {
      delete this.world.structures[key];
      audio.sfxHoe();
      spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#68b048', 10, 'spark');
      this.gainExp(3);
      return;
    }
    if (st && (st.type === 'fence' || st.type === 'lantern' || st.type === 'sprinkler')) {
      delete this.world.structures[key];
      this.state.extras[st.type] = (this.state.extras[st.type] || 0) + 1;
      audio.sfxPlant();
      addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, `收回${EXTRA_ITEMS[st.type].name}`, '#fff2cc');
      this.ui.renderHotbar();
      this.saveGame();
    }
  }

  harvestPlot(tx, ty) {
    const key = `${tx},${ty}`;
    const plot = this.world.plots[key];
    if (!plot || !plot.ready) return;
    const crop = CROPS[plot.cropId];
    const season = SEASONS[this.state.seasonIdx];

    let goldChance = 0.1 + this.state.level * 0.025;
    if (plot.fertilized) goldChance += 0.30;
    if (crop.seasons.includes(season.id)) goldChance += 0.12;
    if (this.state.upgrades.scarecrow) goldChance += 0.22;

    const r = Math.random();
    const quality = r < goldChance * 0.5 ? 2 : (r < goldChance ? 1 : 0);

    const hk = `${crop.id}_${quality}`;
    this.state.harvests[hk] = (this.state.harvests[hk] || 0) + 1;
    this.state.totalHarvested++;

    const alm = this.state.almanac[crop.id] || { count: 0, bestQuality: -1 };
    alm.count++;
    alm.bestQuality = Math.max(alm.bestQuality, quality);
    this.state.almanac[crop.id] = alm;

    if (crop.regrowDays > 0) {
      plot.ready = false;
      plot.stage = 3;
      plot.daysGrown = Math.max(0, crop.days - crop.regrowDays);
    } else {
      delete this.world.plots[key];
    }

    audio.sfxHarvest(quality === 2);
    this.haptic(quality === 2 ? [14, 24, 18] : 12);
    this.gainExp(crop.exp + quality * 6);
    this.checkMilestones();
    spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, quality === 2 ? '#ffe052' : '#96eb68', quality === 2 ? 16 : 10, 'spark');
    addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE - 6, `+1 ${crop.name}${QUALITY_INFO[quality].badge}`, QUALITY_INFO[quality].color);

    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  collectForage(tx, ty, st) {
    const key = `${tx},${ty}`;
    if (st.type === 'shoot') {
      delete this.world.structures[key];
      this.state.extras.bamboo_shoot = (this.state.extras.bamboo_shoot || 0) + 1;
      audio.sfxHarvest(false);
      spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#b8e06c', 10, 'spark');
      addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '+1 鲜春笋', '#d8f79c');
      this.gainExp(10);
    } else if (st.type === 'egg') {
      delete this.world.structures[key];
      this.state.extras.egg = (this.state.extras.egg || 0) + 1;
      audio.sfxHarvest(false);
      spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#fff5d6', 10, 'spark');
      addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '+1 农家土鸡蛋', '#fff2c2');
      this.gainExp(8);
    } else if (st.type === 'lotus' && st.harvestable) {
      st.harvestable = false;
      this.state.extras.lotus_pod = (this.state.extras.lotus_pod || 0) + 1;
      audio.sfxHarvest(false);
      spawnParticles(this.world, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#ffb3c9', 12, 'spark');
      addFloatingText(this.world, (tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, '+1 鲜莲蓬', '#ffd6e2');
      this.gainExp(12);
    }
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  petAnimal(a) {
    if (a.kind === 'cat') audio.sfxMeow();
    else audio.sfxCluck();
    spawnParticles(this.world, a.x, a.y - 12, '#ff7890', 6, 'heart');
    if (!a.pettedToday) {
      a.pettedToday = true;
      this.gainExp(6);
      addFloatingText(this.world, a.x, a.y - 20, `${a.name} 很开心 ♥`, '#ffb8c8');
    } else {
      addFloatingText(this.world, a.x, a.y - 20, a.kind === 'cat' ? '呼噜呼噜~' : '咯咯哒~', '#fff0d6');
    }
    this.ui.updateHUD();
  }

  // --- LOTUS POND FISHING ---
  tryStartFishing(tx, ty) {
    const t = this.world.tiles[ty * this.world.cols + tx];
    if (t !== TILES.WATER) {
      return this.ui.toast('拿着翠竹钓竿，点击南边十里荷塘的水面即可下竿垂钓！');
    }
    if (this.state.energy < 4) return this.ui.toast('体力不足啦，先吃点东西再钓鱼吧~', 'warn');

    audio.sfxFishCast();
    this.fishing.active = true;
    this.fishing.phase = 'wait';
    this.fishing.waitTimer = 1.1 + Math.random() * 1.4;
    this.fishing.bobberX = (tx + 0.5) * TILE_SIZE;
    this.fishing.bobberY = (ty + 0.5) * TILE_SIZE;
    this.fishing.fishKind = Math.random() < 0.30 ? 'koi' : 'crucian';
    this.fishing.targetWidth = this.fishing.fishKind === 'koi' ? 0.19 : 0.28;
    this.fishing.targetStart = 0.2 + Math.random() * (0.6 - this.fishing.targetWidth);
    this.fishing.cursor = 0.08;
    this.fishing.dir = 1;
    this.fishing.speed = this.fishing.fishKind === 'koi' ? 1.5 : 1.15;

    spawnParticles(this.world, this.fishing.bobberX, this.fishing.bobberY, '#bfefff', 10, 'water');
    addWaterRipple(this.world, this.fishing.bobberX, this.fishing.bobberY, 13);

    this.ui.el.fishingOverlay.classList.remove('hidden');
    this.ui.el.fishingTarget.style.left = `${this.fishing.targetStart * 100}%`;
    this.ui.el.fishingTarget.style.width = `${this.fishing.targetWidth * 100}%`;
    this.ui.el.fishingCursor.style.left = '8%';
    this.ui.el.fishingStatus.textContent = '浮漂轻晃，静候鱼儿上钩……';
  }

  updateFishing(dt) {
    if (!this.fishing.active) return;
    if (this.fishing.phase === 'wait') {
      this.fishing.waitTimer -= dt;
      if (this.fishing.waitTimer <= 0) {
        this.fishing.phase = 'bite';
        this.haptic([24, 30, 24]);
        audio.sfxFishBite();
        spawnParticles(this.world, this.fishing.bobberX, this.fishing.bobberY, '#ffffff', 12, 'water');
        addWaterRipple(this.world, this.fishing.bobberX, this.fishing.bobberY, 16);
        this.ui.el.fishingStatus.textContent = '鱼咬钩啦！趁指针落在绿区按 空格 / 左键 提竿！';
      }
    } else if (this.fishing.phase === 'bite') {
      this.fishing.cursor += this.fishing.dir * this.fishing.speed * dt;
      if (this.fishing.cursor >= 0.96) { this.fishing.cursor = 0.96; this.fishing.dir = -1; }
      if (this.fishing.cursor <= 0.04) { this.fishing.cursor = 0.04; this.fishing.dir = 1; }
      this.ui.el.fishingCursor.style.left = `${this.fishing.cursor * 100}%`;
    }
  }

  pullFishingRod() {
    if (!this.fishing.active) return;
    if (this.fishing.phase === 'wait') {
      this.cancelFishing();
      this.ui.toast('提竿太早啦，鱼儿还没咬钩呢~');
      return;
    }
    const c = this.fishing.cursor;
    const hit = c >= this.fishing.targetStart && c <= this.fishing.targetStart + this.fishing.targetWidth;
    this.state.energy = Math.max(0, this.state.energy - 4);
    this.cancelFishing();

    if (hit) {
      const fk = this.fishing.fishKind;
      this.state.extras[fk] = (this.state.extras[fk] || 0) + 1;
      const item = EXTRA_ITEMS[fk];
      audio.sfxHarvest(fk === 'koi');
      this.gainExp(fk === 'koi' ? 28 : 16);
      this.checkMilestones();
      spawnParticles(this.world, this.fishing.bobberX, this.fishing.bobberY, fk === 'koi' ? '#ffd954' : '#9ee6ff', 16, 'spark');
      addFloatingText(this.world, this.player.x, this.player.y - 24, `钓到 ${item.name}！`, fk === 'koi' ? '#ffe066' : '#a8eeff');
      this.ui.toast(`好竿法！荷塘钓起一条肥美的【${item.name}】！`, 'good');
      this.saveGame();
    } else {
      audio.sfxWater();
      this.ui.toast('差一点点，鱼儿摆尾溜回荷叶底下了~', 'warn');
    }
    this.ui.updateHUD();
    this.ui.renderHotbar();
  }

  cancelFishing() {
    this.fishing.active = false;
    this.ui.el.fishingOverlay.classList.add('hidden');
  }

  // --- ECONOMY, COOKING & ORDERS ---
  buySeed(cropId, count) {
    const cost = CROPS[cropId].seedPrice * count;
    if (this.state.gold < cost) return;
    this.state.gold -= cost;
    this.state.seeds[cropId] = (this.state.seeds[cropId] || 0) + count;
    audio.sfxCoin();
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  buyExtra(id, count) {
    const cost = EXTRA_ITEMS[id].buyPrice * count;
    if (this.state.gold < cost) return;
    this.state.gold -= cost;
    this.state.extras[id] = (this.state.extras[id] || 0) + count;
    audio.sfxCoin();
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  buyUpgrade(id) {
    const u = UPGRADES.find((x) => x.id === id);
    if (!u || this.state.upgrades[id] || this.state.gold < u.price) return;
    this.state.gold -= u.price;
    this.state.upgrades[id] = true;
    if (id === 'copper_can') { this.state.maxWater = 48; this.state.water = 48; }
    this.syncUpgradeProps();
    audio.sfxHarvest(true);
    this.ui.toast(`小院喜添【${u.name}】！`, 'good');
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  getSellableItems() {
    const list = [];
    const { icons } = this.assets;
    const trayBonus = this.state.upgrades.drying_tray ? 1.12 : 1.0;

    for (const [k, cnt] of Object.entries(this.state.harvests)) {
      if (cnt <= 0) continue;
      const [cid, qStr] = k.split('_');
      const q = Number(qStr) || 0;
      const crop = CROPS[cid];
      if (!crop) continue;
      list.push({
        kind: 'crop', id: cid, quality: q, count: cnt, name: crop.name, icon: icons[`crop_${cid}`],
        unitPrice: Math.round(crop.sellPrice * QUALITY_INFO[q].mult * trayBonus),
      });
    }
    for (const [id, cnt] of Object.entries(this.state.dishes)) {
      if (cnt <= 0) continue;
      const rec = RECIPES.find((r) => r.id === id);
      if (!rec) continue;
      list.push({
        kind: 'dish', id, quality: 0, count: cnt, name: rec.name, icon: icons[rec.icon],
        unitPrice: Math.round(rec.sellPrice * trayBonus),
      });
    }
    for (const id of ['egg', 'bamboo_shoot', 'lotus_pod', 'crucian', 'koi']) {
      const cnt = this.state.extras[id] || 0;
      if (cnt <= 0) continue;
      const ex = EXTRA_ITEMS[id];
      list.push({
        kind: 'extra', id, quality: 0, count: cnt, name: ex.name, icon: icons[ex.spriteKey],
        unitPrice: Math.round(ex.sellPrice * trayBonus),
      });
    }
    return list;
  }

  sellOneItem(it) {
    if (it.kind === 'crop') this.state.harvests[`${it.id}_${it.quality}`]--;
    else if (it.kind === 'dish') this.state.dishes[it.id]--;
    else this.state.extras[it.id]--;
    this.state.gold += it.unitPrice;
    audio.sfxCoin();
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  sellAllItems() {
    const items = this.getSellableItems();
    let total = 0;
    for (const it of items) {
      total += it.unitPrice * it.count;
      if (it.kind === 'crop') this.state.harvests[`${it.id}_${it.quality}`] = 0;
      else if (it.kind === 'dish') this.state.dishes[it.id] = 0;
      else this.state.extras[it.id] = 0;
    }
    if (total > 0) {
      this.state.gold += total;
      audio.sfxCoin();
      this.ui.toast(`茶市售出全部农产，进账 +${total} 文铜钱！`, 'good');
      this.ui.updateHUD();
      this.ui.renderHotbar();
      this.saveGame();
    }
  }

  cookRecipe(rec) {
    for (const [id, need] of Object.entries(rec.ingredients)) {
      if (this.countItem(id) < need) return;
    }
    for (const [id, need] of Object.entries(rec.ingredients)) this.consumeItem(id, need);
    this.state.dishes[rec.id] = (this.state.dishes[rec.id] || 0) + 1;
    audio.sfxCook();
    this.gainExp(24);
    this.checkMilestones();
    this.ui.toast(`柴火灶飘香！烹成【${rec.name}】× 1`, 'good');
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  completeOrder(idx) {
    const o = this.state.orders[idx];
    if (!o || o.done || this.countItem(o.crop) < o.amount) return;
    this.consumeItem(o.crop, o.amount);
    o.done = true;
    this.state.gold += o.reward;
    this.gainExp(35);
    audio.sfxHarvest(true);
    this.ui.toast(`完成 ${o.npc} 的委托！获得赏金 +${o.reward} 文`, 'good');
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();
  }

  // --- SLEEP & NEXT MORNING (defer HUD day/time advance until waking up!) ---
  triggerSleep() {
    if (this.fishing.active) this.cancelFishing();
    const prevDay = this.state.day;
    const shippedList = [...this.state.shippedToday];
    const shippedTotal = shippedList.reduce((acc, s) => acc + s.price, 0);
    this.state.gold += shippedTotal;
    this.state.shippedToday = [];

    const nextDay = this.state.day + 1;
    const curSeason = SEASONS[this.state.seasonIdx];
    const nextSeasonIdx = ((nextDay - 1) % curSeason.days === 0)
      ? (this.state.seasonIdx + 1) % SEASONS.length
      : this.state.seasonIdx;
    const nextSeason = SEASONS[nextSeasonIdx];

    const nextWeather = this.state.tomorrowWeather;
    const wRoll = Math.random();
    const afterWeather = wRoll < 0.28 ? 'rainy' : (wRoll < 0.62 ? 'breezy' : 'sunny');

    const nightReport = advanceNightGrowth(this.world, nextWeather, nextSeason.id);
    this.pendingWakeup = {
      day: nextDay,
      seasonIdx: nextSeasonIdx,
      weather: nextWeather,
      tomorrowWeather: afterWeather,
    };

    // Keep current day & night clock displayed in HUD while reviewing the evening ledger
    this.ui.updateHUD();
    this.ui.renderHotbar();

    this.ui.showDailySummary(
      prevDay, shippedList, shippedTotal, nightReport,
      nextSeason.solarTerm, WEATHERS[nextWeather].name
    );
  }

  finishMorningWakeup() {
    if (this.pendingWakeup) {
      this.state.day = this.pendingWakeup.day;
      this.state.seasonIdx = this.pendingWakeup.seasonIdx;
      this.state.weather = this.pendingWakeup.weather;
      this.state.tomorrowWeather = this.pendingWakeup.tomorrowWeather;
      this.pendingWakeup = null;
    }
    this.state.timeMin = DAY_START_MIN;
    this.state.energy = this.state.maxEnergy;
    if (this.state.day % 2 === 1 || this.state.orders.every((o) => o.done)) {
      this.state.orders = this.generateOrders();
    }
    this.player.x = 24.8 * TILE_SIZE;
    this.player.y = 12.2 * TILE_SIZE;
    this.player.dir = 'down';

    audio.setRain(this.state.weather === 'rainy');
    this.ui.updateHUD();
    this.ui.renderHotbar();
    this.saveGame();

    const w = WEATHERS[this.state.weather];
    this.ui.toast(`第 ${this.state.day} 日清晨 · 今日${w.name}，${w.desc}`, 'good');
  }

  // --- MAIN LOOP ---
  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.running && !this.ui.activeModal) {
      this.update(dt);
    } else if (this.assets) {
      updateWorldEntities(this.world, dt * 0.6, this.state.timeMin, this.state.weather, SEASONS[this.state.seasonIdx].id);
    }

    if (this.assets) this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    this.state.timeMin += dt * GAME_MINUTES_PER_REAL_SEC;
    if (this.state.timeMin >= DAY_END_MIN) {
      this.triggerSleep();
      return;
    }

    if (!this.fishing.active) {
      let mx = this.touch.joyX;
      let my = this.touch.joyY;
      if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

      // Cancel auto-walk if player uses joystick or keyboard
      if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
        this.autoMove = null;
      } else if (this.autoMove) {
        this.autoMove.timer -= dt;
        const adx = this.autoMove.x - this.player.x;
        const ady = this.autoMove.y - this.player.y;
        const adist = Math.hypot(adx, ady);
        if (adist <= TILE_SIZE * 1.45 || this.autoMove.timer <= 0) {
          const target = this.autoMove;
          this.autoMove = null;
          if (adist <= TILE_SIZE * 2.9) {
            this.primaryActionAt(target.tx, target.ty, false);
          }
        } else {
          mx = adx / adist;
          my = ady / adist;
        }
      }

      if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
        const len = Math.hypot(mx, my);
        if (len > 1) { mx /= len; my /= len; }
        if (Math.abs(mx) > Math.abs(my)) this.player.dir = mx > 0 ? 'right' : 'left';
        else this.player.dir = my > 0 ? 'down' : 'up';

        const speed = 108;
        const prevX = this.player.x;
        const prevY = this.player.y;
        const nx = this.player.x + mx * speed * dt;
        const ny = this.player.y + my * speed * dt;

        if (!this.collidesPlayer(nx, this.player.y)) this.player.x = nx;
        if (!this.collidesPlayer(this.player.x, ny)) this.player.y = ny;

        // If auto-walking got blocked by a fence/tree, stop cleanly & try interacting if close
        if (this.autoMove && Math.hypot(this.player.x - prevX, this.player.y - prevY) < 0.25) {
          const target = this.autoMove;
          this.autoMove = null;
          if (Math.hypot(target.x - this.player.x, target.y - this.player.y) <= TILE_SIZE * 3.1) {
            this.primaryActionAt(target.tx, target.ty, false);
          }
        }

        this.player.moving = true;
        this.player.walkPhase += dt * 9.8 * Math.max(0.5, Math.min(1, len));

        // Subtle walking footstep dust puffs!
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = 0.24;
          const under = this.world.tiles[Math.floor(this.player.y / TILE_SIZE) * MAP_COLS + Math.floor(this.player.x / TILE_SIZE)];
          const dustCol = (under === TILES.COURTYARD || under === TILES.DIRT_PATH) ? 'rgba(218, 192, 148, 0.55)' : 'rgba(155, 192, 108, 0.45)';
          this.world.particles.push({
            x: this.player.x + (Math.random() - 0.5) * 6,
            y: this.player.y + 4,
            vx: -mx * 10, vy: -6,
            life: 0.35, maxLife: 0.35, size: 2.2, color: dustCol, kind: 'dust',
          });
        }
      } else {
        this.player.moving = false;
      }

      // Hold-to-farm repeat when holding mobile primary action button while walking!
      if (this.touch.holdPrimary) {
        this.touch.holdCooldown -= dt;
        if (this.touch.holdCooldown <= 0) {
          this.touch.holdCooldown = 0.24;
          const f = this.getFacingTile();
          this.primaryActionAt(f.tx, f.ty, true);
        }
      }
    }

    if (this.player.actionTimer > 0) this.player.actionTimer -= dt;
    if (this.shakeTime > 0) this.shakeTime -= dt;

    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    const zone = getZoneAt(ptx, pty);
    if (zone.id !== this.currentZone.id) {
      this.currentZone = zone;
      this.ui.showZoneBanner(zone);
    }
    this.ui.updateZoneBanner(dt);

    let nearHint = '';
    let nearAction = '';
    for (const b of this.world.buildings) {
      if (!b.interact) continue;
      if (Math.hypot(this.player.x / TILE_SIZE - b.interact.tx, this.player.y / TILE_SIZE - b.interact.ty) <= b.interact.radius) {
        nearHint = b.interact.label;
        nearAction = b.interact.action;
        break;
      }
    }
    this.ui.setContextHint(nearHint);

    // Update dynamic smart labels on mobile touch action buttons!
    const fTile = this.getFacingTile();
    const fPlot = this.world.plots[`${fTile.tx},${fTile.ty}`];
    const slot = this.getHotbarSlots()[this.selectedSlot];
    let priLabel = '劳作';
    if (this.fishing.active) priLabel = '提竿';
    else if (nearAction === 'shop') priLabel = '进铺';
    else if (nearAction === 'orders') priLabel = '布告';
    else if (nearAction === 'well') priLabel = '打水';
    else if (nearAction === 'ship') priLabel = '出货';
    else if (nearAction === 'house') priLabel = '歇息';
    else if (fPlot && fPlot.ready) priLabel = '采摘';
    else if (slot) {
      if (slot.kind === 'tool') {
        priLabel = slot.id === 'hoe' ? '翻地' : (slot.id === 'can' ? '浇水' : (slot.id === 'rod' ? '垂钓' : '采割'));
      } else if (slot.kind === 'seed') priLabel = '播种';
      else if (slot.id === 'fertilizer') priLabel = '施肥';
      else if (slot.kind === 'extra') priLabel = '安放';
    }
    const secLabel = (slot && (slot.kind === 'dish' || slot.kind === 'crop')) ? '品尝' : '采摘';
    this.ui.updateMobileActionLabels(priLabel, secLabel);

    // Portrait phone optical framing: shift camera slightly downward so farmer sits cleanly above bottom thumb controls!
    const portraitBiasY = this.isPortraitMobile ? 28 : 0;
    const targetCamX = Math.max(0, Math.min(MAP_COLS * TILE_SIZE - this.viewW, this.player.x - this.viewW / 2));
    const targetCamY = Math.max(0, Math.min(MAP_ROWS * TILE_SIZE - this.viewH, this.player.y - this.viewH / 2 + portraitBiasY));
    this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 8.5);
    this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 8.5);

    if (document.body.classList.contains('is-mobile')) {
      // On mobile, automatically inspect the tile right in front of the farmer!
      this.ui.updateInspector(fTile.tx, fTile.ty);
    } else if (this.mouse.inside) {
      this.updateMouseWorld();
      this.ui.updateInspector(this.mouse.tx, this.mouse.ty);
    }

    this.updateFishing(dt);
    updateWorldEntities(this.world, dt, this.state.timeMin, this.state.weather, SEASONS[this.state.seasonIdx].id);

    this.ui.updateHUD();
    this.ui.renderMinimap(this.currentZone);
  }

  collidesPlayer(px, py) {
    const r = 6;
    const pts = [[px - r, py - 2], [px + r, py - 2], [px - r, py + 6], [px + r, py + 6]];
    for (const [x, y] of pts) {
      if (isSolidTile(this.world, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) return true;
    }
    return false;
  }

  // --- CRISP PIXEL RENDERER WITH ORGANIC TRANSITIONS, CONNECTED SOIL & ANIMATED FX ---
  render() {
    const ctx = this.ctx;
    const { png, tiles, earlyStages } = this.assets;
    const seasonKey = SEASONS[this.state.seasonIdx].grassKey;
    const pal = SEASON_PALETTES[seasonKey];
    const S = TILE_SIZE;
    const VW = this.viewW;
    const VH = this.viewH;

    const shakeX = this.shakeTime > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
    const shakeY = this.shakeTime > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
    const camX = Math.round(this.cam.x) + shakeX;
    const camY = Math.round(this.cam.y) + shakeY;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VW, VH);

    const startCol = Math.max(0, Math.floor(camX / S) - 2);
    const endCol = Math.min(MAP_COLS - 1, Math.ceil((camX + VW) / S) + 2);
    const startRow = Math.max(0, Math.floor(camY / S) - 2);
    const endRow = Math.min(MAP_ROWS - 1, Math.ceil((camY + VH) / S) + 2);
    const waterFrame = Math.floor(this.elapsed * 3.2) % tiles.water.length;

    const tileAt = (x, y) => (x < 0 || y < 0 || x >= MAP_COLS || y >= MAP_ROWS) ? TILES.GRASS : this.world.tiles[y * MAP_COLS + x];
    const isGrassLike = (t) => t === TILES.GRASS || t === TILES.FARM_MEADOW;

    // 1. Ground Terrain Layer + Soft Organic Edge Blending + Connected Soil Beds!
    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        const idx = y * MAP_COLS + x;
        const t = this.world.tiles[idx];
        const v = this.world.variants[idx];
        const sx = x * S - camX;
        const sy = y * S - camY;

        if (t === TILES.SOIL_TILLED) {
          ctx.drawImage(tiles.meadow[seasonKey][v % 4], sx, sy);
          const plot = this.world.plots[`${x},${y}`];
          const isWet = !!(plot && plot.watered);
          drawConnectedSoil(
            ctx, sx, sy, S, isWet,
            tileAt(x, y - 1) === TILES.SOIL_TILLED,
            tileAt(x, y + 1) === TILES.SOIL_TILLED,
            tileAt(x - 1, y) === TILES.SOIL_TILLED,
            tileAt(x + 1, y) === TILES.SOIL_TILLED
          );
          if (plot && plot.fertilized) ctx.drawImage(tiles.soilFert, sx, sy);
          continue;
        }

        let img = tiles.grass[seasonKey][v % 8];
        if (t === TILES.FARM_MEADOW) img = tiles.meadow[seasonKey][v % 4];
        else if (t === TILES.DIRT_PATH) img = tiles.dirt[v % 4];
        else if (t === TILES.FLAGSTONE) img = tiles.flagstone[seasonKey][v % 4];
        else if (t === TILES.COURTYARD) img = tiles.courtyard[v % 4];
        else if (t === TILES.WATER) img = tiles.water[(waterFrame + ((x + y) & 1)) % tiles.water.length];
        else if (t === TILES.BRIDGE) {
          ctx.drawImage(tiles.water[waterFrame], sx, sy);
          // Fishing pier uses wooden planks; N-S river crossings use carved stone bridge deck; horizontal arch bridge sits cleanly on water!
          const isArchBridge = (x >= 39 && x <= 41 && y >= 27 && y <= 28);
          const isFishingPier = (x >= 24 && x <= 25 && y >= 32 && y <= 34);
          img = isArchBridge ? null : (isFishingPier ? tiles.pier : tiles.stoneBridgeV);
        }

        if (img) ctx.drawImage(img, sx, sy);

        // Soft scalloped grass-overhang transitions on Courtyard, Dirt Path & Flagstone borders (eliminates harsh rectangular edges!)
        if (t === TILES.COURTYARD || t === TILES.DIRT_PATH || t === TILES.FLAGSTONE) {
          const gN = isGrassLike(tileAt(x, y - 1));
          const gS = isGrassLike(tileAt(x, y + 1));
          const gW = isGrassLike(tileAt(x - 1, y));
          const gE = isGrassLike(tileAt(x + 1, y));
          ctx.fillStyle = pal.grassBase;
          if (gN) {
            ctx.fillRect(sx, sy, S, 2);
            for (let gx = 2; gx < S - 2; gx += 5) ctx.fillRect(sx + gx, sy + 2, 3, 1 + ((x + gx) & 1));
          }
          if (gS) {
            ctx.fillRect(sx, sy + S - 2, S, 2);
            for (let gx = 1; gx < S - 2; gx += 5) ctx.fillRect(sx + gx, sy + S - 3 - ((x + gx) & 1), 3, 2);
          }
          if (gW) {
            ctx.fillRect(sx, sy, 2, S);
            for (let gy = 2; gy < S - 2; gy += 5) ctx.fillRect(sx + 2, sy + gy, 1 + ((y + gy) & 1), 3);
          }
          if (gE) {
            ctx.fillRect(sx + S - 2, sy, 2, S);
            for (let gy = 1; gy < S - 2; gy += 5) ctx.fillRect(sx + S - 3 - ((y + gy) & 1), sy + gy, 2, 3);
          }
        }

        // Natural Organic Water Shoreline Banking (top undercut earth bank + grassy overhanging lip + water foam shimmer!)
        if (t === TILES.WATER) {
          const lN = tileAt(x, y - 1) !== TILES.WATER && tileAt(x, y - 1) !== TILES.BRIDGE;
          const lS = tileAt(x, y + 1) !== TILES.WATER && tileAt(x, y + 1) !== TILES.BRIDGE;
          const lW = tileAt(x - 1, y) !== TILES.WATER && tileAt(x - 1, y) !== TILES.BRIDGE;
          const lE = tileAt(x + 1, y) !== TILES.WATER && tileAt(x + 1, y) !== TILES.BRIDGE;

          if (lN) {
            ctx.fillStyle = pal.grassShade;
            ctx.fillRect(sx, sy, S, 2);
            ctx.fillStyle = '#5c462e';
            ctx.fillRect(sx, sy + 2, S, 3);
            ctx.fillStyle = 'rgba(215, 245, 255, 0.35)';
            ctx.fillRect(sx, sy + 5, S, 1);
          }
          if (lS) {
            ctx.fillStyle = '#5c462e';
            ctx.fillRect(sx, sy + S - 3, S, 2);
            ctx.fillStyle = pal.grassBase;
            ctx.fillRect(sx, sy + S - 1, S, 1);
          }
          if (lW) {
            ctx.fillStyle = '#5c462e';
            ctx.fillRect(sx, sy, 3, S);
            ctx.fillStyle = 'rgba(215, 245, 255, 0.25)';
            ctx.fillRect(sx + 3, sy, 1, S);
          }
          if (lE) {
            ctx.fillStyle = '#5c462e';
            ctx.fillRect(sx + S - 3, sy, 3, S);
            ctx.fillStyle = 'rgba(215, 245, 255, 0.25)';
            ctx.fillRect(sx + S - 4, sy, 1, S);
          }
        }
      }
    }

    // 2. Water Ripple Rings & Curved Multi-Segment Swimming Koi Fish!
    for (const rp of this.world.ripples) {
      const rx = Math.round(rp.x - camX);
      const ry = Math.round(rp.y - camY);
      if (rx < -20 || rx > VW + 20 || ry < -20 || ry > VH + 20) continue;
      ctx.strokeStyle = `rgba(215, 246, 255, ${(rp.life / rp.maxLife) * 0.48})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rp.r, rp.r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const k of this.world.koi) {
      const kx = Math.round(k.x - camX);
      const ky = Math.round(k.y - camY);
      if (kx < -24 || kx > VW + 24 || ky < -24 || ky > VH + 24) continue;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(k.angle);
      const wag = Math.sin(k.phase * 2.1) * 1.8;
      // Soft shadow beneath koi
      ctx.fillStyle = 'rgba(22, 54, 66, 0.32)';
      ctx.fillRect(-5, 1, 9, 4);
      // Graceful 3-segment pixel koi silhouette
      ctx.fillStyle = '#fff9ed';
      ctx.fillRect(-2, -2, 6, 4); // body
      ctx.fillRect(4, -1, 2, 2);  // nose
      ctx.fillStyle = k.color;
      ctx.fillRect(0, -2, 4, 3);  // dorsal vermilion patch
      ctx.fillRect(-5, -1 + wag * 0.5, 4, 2); // tail stem
      ctx.fillStyle = '#fff5e0';
      ctx.fillRect(-8, -2 + wag, 3, 4); // flowing tail fin!
      ctx.restore();
    }

    // 3. Hand-Drawn Horizontal Stone Arch Bridge & Pond Lotuses
    for (const b of this.world.buildings) {
      if (b.layer === 'ground_decor' && png[b.sprite]) {
        const img = png[b.sprite];
        const bh = Math.round(b.targetH * S);
        const bw = Math.round((img.width / img.height) * bh);
        const bx = Math.round(b.tx * S - camX);
        const by = Math.round(b.ty * S - camY);
        ctx.drawImage(img, bx, by, bw, bh);
      }
    }

    for (const [key, st] of Object.entries(this.world.structures)) {
      if (st.type !== 'lotus') continue;
      const [lx, ly] = key.split(',').map(Number);
      const sx = lx * S - camX;
      const sy = ly * S - camY;
      if (sx < -44 || sx > VW + 44 || sy < -44 || sy > VH + 44) continue;
      const bob = Math.sin(this.elapsed * 2 + lx + ly) * 1.1;
      if (png.prop_lotus) {
        const img = png.prop_lotus;
        const lh = 32;
        const lw = Math.round((img.width / img.height) * lh);
        ctx.drawImage(img, Math.round(sx + (S - lw) / 2), Math.round(sy + (S - lh) / 2 + bob), lw, lh);
      }
      if (st.harvestable) {
        const sp = 0.45 + 0.55 * Math.sin(this.elapsed * 5 + lx);
        ctx.fillStyle = `rgba(255, 240, 140, ${sp})`;
        ctx.fillRect(Math.round(sx + 10), Math.round(sy - 2 + bob), 3, 3);
      }
    }

    // 4. Smart Reach-Aware Hover Cursor (Desktop) OR Facing-Tile Corner Reticle + Tap-to-Walk Marker (Mobile)!
    if (this.running && !this.ui.activeModal) {
      const isMobileMode = document.body.classList.contains('is-mobile');
      const slot = this.getHotbarSlots()[this.selectedSlot];
      const upgradedArea = slot && slot.kind === 'tool' && ((slot.id === 'hoe' && this.state.upgrades.copper_hoe) || (slot.id === 'can' && this.state.upgrades.copper_can));

      if (isMobileMode) {
        const ft = this.getFacingTile();
        if (ft.tx >= 0 && ft.ty >= 0 && ft.tx < MAP_COLS && ft.ty < MAP_ROWS) {
          const cells = this.getAreaTargets(ft.tx, ft.ty, upgradedArea);
          const fPlot = this.world.plots[`${ft.tx},${ft.ty}`];
          const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 6);
          ctx.strokeStyle = fPlot && fPlot.ready
            ? `rgba(138, 245, 108, ${pulse})`
            : `rgba(255, 240, 148, ${pulse * 0.85})`;
          ctx.lineWidth = 1.5;
          for (const [cx, cy] of cells) {
            const rx = cx * S - camX + 2;
            const ry = cy * S - camY + 2;
            const sz = S - 4;
            const b = 5;
            // Crisp corner brackets (non-intrusive!)
            ctx.beginPath();
            ctx.moveTo(rx, ry + b); ctx.lineTo(rx, ry); ctx.lineTo(rx + b, ry);
            ctx.moveTo(rx + sz - b, ry); ctx.lineTo(rx + sz, ry); ctx.lineTo(rx + sz, ry + b);
            ctx.moveTo(rx, ry + sz - b); ctx.lineTo(rx, ry + sz); ctx.lineTo(rx + b, ry + sz);
            ctx.moveTo(rx + sz - b, ry + sz); ctx.lineTo(rx + sz, ry + sz); ctx.lineTo(rx + sz, ry + sz - b);
            ctx.stroke();
          }
        }
      } else if (this.mouse.inside) {
        const htx = this.mouse.tx, hty = this.mouse.ty;
        if (htx >= 0 && hty >= 0 && htx < MAP_COLS && hty < MAP_ROWS) {
          const dist = Math.hypot((htx + 0.5) - this.player.x / S, (hty + 0.5) - this.player.y / S);
          const inReach = dist <= 3.2;
          const plot = this.world.plots[`${htx},${hty}`];
          const cells = this.getAreaTargets(htx, hty, upgradedArea);
          ctx.strokeStyle = plot && plot.ready
            ? 'rgba(138, 242, 104, 0.95)'
            : (inReach ? 'rgba(255, 238, 138, 0.9)' : 'rgba(245, 135, 118, 0.55)');
          ctx.lineWidth = 1.5;
          for (const [cx, cy] of cells) {
            ctx.strokeRect(cx * S - camX + 1.5, cy * S - camY + 1.5, S - 3, S - 3);
          }
        }
      }

      // Tap-to-walk destination golden ripple ring!
      if (this.autoMove) {
        const ax = Math.round(this.autoMove.x - camX);
        const ay = Math.round(this.autoMove.y - camY);
        const r = 4 + ((this.elapsed * 16) % 7);
        ctx.strokeStyle = 'rgba(255, 235, 120, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(ax, ay, r, r * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5. Build Y-Sorted Render Queue with STRICT NATIVE ASPECT RATIO for every sprite!
    const drawables = [];
    const speechBubbles = []; // Rendered ABOVE roofs & canopies so never occluded!

    for (const b of this.world.buildings) {
      if (b.layer === 'ground_decor') continue;
      const img = png[b.sprite];
      if (!img) continue;
      const bh = Math.round(b.targetH * S);
      const bw = Math.round((img.width / img.height) * bh);
      const bx = Math.round(b.tx * S - camX);
      const by = Math.round(b.ty * S - camY);
      if (bx + bw < -40 || bx > VW + 40 || by + bh < -40 || by > VH + 40) continue;
      const sortY = (b.ty + b.targetH) * S;

      if (b.speech && Math.hypot(this.player.x / S - b.tx, this.player.y / S - b.ty) < 4.8) {
        speechBubbles.push({ x: bx + bw / 2, y: by - 6, text: b.speech });
      }

      drawables.push({
        sortY,
        draw: () => {
          ctx.fillStyle = 'rgba(22, 34, 18, 0.22)';
          ctx.beginPath();
          ctx.ellipse(bx + bw / 2, by + bh - 4, bw * 0.42, Math.min(11, bh * 0.11), 0, 0, Math.PI * 2);
          ctx.fill();
          const idleBob = b.type === 'npc' ? Math.sin(this.elapsed * 3) * 0.8 : 0;
          ctx.drawImage(img, bx, Math.round(by + idleBob), bw, bh);
        },
      });
    }

    // Scenic Trees (native aspect ratio + gentle breeze sway!)
    for (const t of this.world.trees) {
      const img = png[t.sprite];
      if (!img) continue;
      const h = t.sprite === 'tree_bamboo' ? 104 : 98;
      const w = Math.round((img.width / img.height) * h);
      const bx = Math.round(t.tx * S - w / 2 - camX);
      const by = Math.round(t.ty * S - h + 14 - camY);
      if (bx + w < -30 || bx > VW + 30 || by + h < -30 || by > VH + 30) continue;
      const sway = Math.sin(this.elapsed * 1.6 + t.swayPhase) * (this.state.weather === 'breezy' ? 2.2 : 0.9);
      drawables.push({
        sortY: t.ty * S + 8,
        draw: () => {
          ctx.fillStyle = 'rgba(20, 34, 16, 0.25)';
          ctx.beginPath();
          ctx.ellipse(t.tx * S - camX, t.ty * S + 4 - camY, w * 0.34, 8.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(img, Math.round(bx + sway * 0.5), by, w, h);
        },
      });
    }

    // Crops (Crop-Family Early Stages -> Hand-Drawn Native-Aspect PNG Stage 4!)
    for (const [key, plot] of Object.entries(this.world.plots)) {
      const [cx, cy] = key.split(',').map(Number);
      if (cx < startCol || cx > endCol || cy < startRow || cy > endRow) continue;
      const sx = cx * S - camX;
      const sy = cy * S - camY;
      const sway = Math.sin(this.elapsed * 2.5 + cx * 0.7 + cy) * (plot.ready ? 1.1 : 0.45);

      drawables.push({
        sortY: (cy + 0.88) * S,
        draw: () => {
          if (plot.stage < 4) {
            const stImg = earlyStages.get(plot.cropId, plot.stage);
            ctx.drawImage(stImg, Math.round(sx + sway * 0.4), Math.round(sy + S - stImg.height));
          } else {
            const crop = CROPS[plot.cropId];
            const img = png[crop?.spriteKey];
            if (img) {
              // Subtle contact shadow grounding the crop onto soil
              ctx.fillStyle = 'rgba(30, 18, 8, 0.24)';
              ctx.beginPath();
              ctx.ellipse(sx + S / 2, sy + S - 4, 9, 3.5, 0, 0, Math.PI * 2);
              ctx.fill();

              const drawH = (crop.id === 'gourd' || crop.id === 'tomato' || crop.id === 'corn' || crop.id === 'rice') ? 38 : 30;
              const drawW = Math.round((img.width / img.height) * drawH);
              ctx.drawImage(img, Math.round(sx + (S - drawW) / 2 + sway), Math.round(sy + S - drawH + 2), drawW, drawH);

              // Golden harvest dew sparkle
              const sp = 0.4 + 0.6 * Math.sin(this.elapsed * 5.5 + cx * 2 + cy);
              ctx.fillStyle = `rgba(255, 245, 155, ${sp})`;
              ctx.fillRect(Math.round(sx + S / 2 - 1), Math.round(sy + S - drawH - 2), 3, 3);
            }
          }
        },
      });
    }

    // All World Structures & Environmental Storytelling Props!
    for (const [key, st] of Object.entries(this.world.structures)) {
      if (st.type === 'lotus') continue;
      const [cx, cy] = key.split(',').map(Number);
      if (cx < startCol - 1 || cx > endCol + 1 || cy < startRow - 1 || cy > endRow + 1) continue;
      const sx = cx * S - camX;
      const sy = cy * S - camY;

      drawables.push({
        sortY: (cy + (st.type === 'flower' ? 0.2 : 0.85)) * S,
        draw: () => {
          if (st.type === 'fence') {
            const hasL = this.world.structures[`${cx - 1},${cy}`]?.type === 'fence';
            const hasR = this.world.structures[`${cx + 1},${cy}`]?.type === 'fence';
            const hasU = this.world.structures[`${cx},${cy - 1}`]?.type === 'fence';
            const hasD = this.world.structures[`${cx},${cy + 1}`]?.type === 'fence';
            const sprite = (hasL || hasR) ? tiles.bambooFenceH : ((hasU || hasD) ? tiles.bambooFenceV : tiles.bambooFencePost);
            ctx.drawImage(sprite, sx, sy);
          } else if (st.type === 'stonewall') {
            ctx.drawImage(tiles.stoneWallH, sx, sy);
          } else if (st.type === 'weed') {
            ctx.drawImage(tiles.weed, sx, sy);
          } else if (st.type === 'flower') {
            ctx.drawImage(tiles.flowerCluster[st.variant % 3], sx, sy);
          } else if (st.type === 'stone') {
            ctx.drawImage(tiles.mossStone, sx, sy);
          } else if (st.type === 'reeds') {
            const sway = Math.sin(this.elapsed * 2.2 + cx) * 1.4;
            ctx.drawImage(tiles.reeds, Math.round(sx + sway), sy - 10);
          } else if (st.type === 'waterjar') {
            ctx.drawImage(tiles.waterJar, sx, sy - 6);
          } else if (st.type === 'teatable') {
            ctx.drawImage(tiles.teaTable, sx - 12, sy - 10);
          } else if (st.type === 'signpost') {
            ctx.drawImage(tiles.signpost, sx, sy - 8);
          } else if (st.type === 'lantern' && png.landmark_lantern) {
            const img = png.landmark_lantern;
            const lh = 38;
            const lw = Math.round((img.width / img.height) * lh);
            ctx.drawImage(img, Math.round(sx + (S - lw) / 2), sy - 15, lw, lh);
          } else if (st.type === 'sprinkler' && png.landmark_sprinkler) {
            const img = png.landmark_sprinkler;
            const sh = 34;
            const sw = Math.round((img.width / img.height) * sh);
            ctx.drawImage(img, Math.round(sx + (S - sw) / 2), sy - 10, sw, sh);
          } else if (st.type === 'shoot' && png.prop_shoot) {
            const img = png.prop_shoot;
            const sh = 28;
            const sw = Math.round((img.width / img.height) * sh);
            ctx.drawImage(img, Math.round(sx + (S - sw) / 2), sy - 4, sw, sh);
          } else if (st.type === 'egg') {
            ctx.drawImage(this.assets.icons.icon_egg, sx + 4, sy + 5, 16, 16);
          }
        },
      });
    }

    // Animals (native aspect ratio + cute sleeping "Zzz"!)
    for (const a of this.world.animals) {
      const ax = Math.round(a.x - camX);
      const ay = Math.round(a.y - camY);
      if (ax < -40 || ax > VW + 40 || ay < -40 || ay > VH + 40) continue;
      drawables.push({
        sortY: a.y + 6,
        draw: () => {
          ctx.fillStyle = 'rgba(20, 32, 16, 0.24)';
          ctx.beginPath();
          ctx.ellipse(ax, ay + 4, 10, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();
          let img = null;
          const hop = a.state === 'walk' ? Math.abs(Math.sin(this.elapsed * 10)) * 2.5 : 0;
          if (a.kind === 'cat') img = a.state === 'sleep' ? png.cat_sleep : (a.dir >= 0 ? png.cat_walk : png.cat_walk_left);
          else if (a.kind === 'hen_white') img = a.dir >= 0 ? png.hen_white : png.hen_white_left;
          else img = a.dir >= 0 ? png.hen_brown : png.hen_brown_left;

          if (img) {
            const ah = a.kind === 'cat' && a.state === 'sleep' ? 20 : 25;
            const aw = Math.round((img.width / img.height) * ah);
            ctx.drawImage(img, Math.round(ax - aw / 2), Math.round(ay - ah + 5 - hop), aw, ah);
          }
          // Cute outlined floating "Zzz" when orange cat naps!
          if (a.kind === 'cat' && a.state === 'sleep') {
            const zOff = (this.elapsed * 6.5) % 12;
            const zx = Math.round(ax + 11 + zOff * 0.35);
            const zy = Math.round(ay - 12 - zOff);
            const alpha = Math.max(0.15, 1 - zOff / 12);
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(54, 30, 14, ${alpha * 0.85})`;
            ctx.fillText('Z', zx + 1, zy + 1);
            ctx.fillStyle = `rgba(255, 250, 224, ${alpha})`;
            ctx.fillText('Z', zx, zy);
          }
        },
      });
    }

    // Player (Bamboo-Hat Jiangnan Farmer with native aspect ratio + animated Watering Stream & Tool Arcs!)
    {
      const px = Math.round(this.player.x - camX);
      const py = Math.round(this.player.y - camY);
      drawables.push({
        sortY: this.player.y + 6,
        draw: () => {
          ctx.fillStyle = 'rgba(20, 32, 16, 0.28)';
          ctx.beginPath();
          ctx.ellipse(px, py + 5, 10, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();

          const img = png[`farmer_${this.player.dir}`] || png.farmer_down;
          const bob = this.player.moving ? Math.abs(Math.sin(this.player.walkPhase)) * 3 : Math.sin(this.elapsed * 2.5) * 0.6;
          const tilt = this.player.moving ? Math.sin(this.player.walkPhase) * 0.05 : 0;
          const lunge = this.player.actionTimer > 0 ? Math.sin((this.player.actionTimer / 0.24) * Math.PI) * 4 : 0;
          const lx = this.player.dir === 'right' ? lunge : (this.player.dir === 'left' ? -lunge : 0);
          const ly = this.player.dir === 'down' ? lunge : (this.player.dir === 'up' ? -lunge : 0);

          ctx.save();
          ctx.translate(px + lx, py - 14 - bob + ly);
          ctx.rotate(tilt);
          if (img) {
            const fh = 42;
            const fw = Math.round((img.width / img.height) * fh);
            ctx.drawImage(img, Math.round(-fw / 2), -22, fw, fh);
          }
          ctx.restore();

          // Live Animated Tool Effects (Parabolic Watering Stream / Hoe Swing / Sickle Crescent!)
          if (this.player.actionTimer > 0) {
            const prog = 1 - this.player.actionTimer / 0.24;
            const tx = Math.round(this.player.actionTargetX - camX);
            const ty = Math.round(this.player.actionTargetY - camY);
            if (this.player.actionKind === 'can') {
              // Sparkling curved water droplets arcing from farmer to garden bed!
              for (let i = 0; i < 7; i++) {
                const t = ((prog + i * 0.14) % 1);
                const dx = px + (tx - px) * t;
                const dy = (py - 10) + (ty - (py - 10)) * t - Math.sin(t * Math.PI) * 14;
                ctx.fillStyle = i % 2 === 0 ? '#a8ecff' : '#56b9e6';
                ctx.fillRect(Math.round(dx), Math.round(dy), 2, 2);
              }
            } else if (this.player.actionKind === 'hoe' || this.player.actionKind === 'sickle') {
              ctx.strokeStyle = this.player.actionKind === 'sickle' ? 'rgba(235, 248, 255, 0.85)' : 'rgba(240, 198, 120, 0.85)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(tx, ty - 4, 9, -Math.PI * 0.8 + prog * 1.4, -Math.PI * 0.1 + prog * 1.4);
              ctx.stroke();
            }
          }

          // Fishing Line & Bobber
          if (this.fishing.active) {
            const bx = Math.round(this.fishing.bobberX - camX);
            const by = Math.round(this.fishing.bobberY - camY + (this.fishing.phase === 'bite' ? Math.sin(this.elapsed * 26) * 3 : Math.sin(this.elapsed * 3) * 1.2));
            ctx.strokeStyle = '#eef7fa';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px + 6, py - 18);
            ctx.quadraticCurveTo((px + bx) / 2, Math.min(py - 28, by - 14), bx, by);
            ctx.stroke();
            ctx.fillStyle = '#e04234';
            ctx.fillRect(bx - 2, by - 3, 4, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx - 2, by + 1, 4, 2);
          }
        },
      });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) d.draw();

    // 6. Butterflies
    if (this.state.timeMin < 18.5 * 60 && this.state.weather !== 'rainy') {
      for (const bf of this.world.butterflies) {
        const bx = Math.round(bf.x - camX);
        const by = Math.round(bf.y - camY);
        if (bx < -10 || bx > VW + 10 || by < -10 || by > VH + 10) continue;
        const wing = Math.sin(bf.phase) > 0 ? 3 : 1;
        ctx.fillStyle = bf.color;
        ctx.fillRect(bx - wing, by - 1, wing, 3);
        ctx.fillRect(bx + 1, by - 1, wing, 3);
        ctx.fillStyle = '#3d2415';
        ctx.fillRect(bx, by - 1, 1, 3);
      }
    }

    // 7. Particles
    for (const p of this.world.particles) {
      const px = Math.round(p.x - camX);
      const py = Math.round(p.y - camY);
      if (px < -16 || px > VW + 16 || py < -16 || py > VH + 16) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      if (p.kind === 'heart') {
        ctx.fillStyle = '#ff6b85';
        ctx.fillRect(px - 2, py - 2, 2, 2);
        ctx.fillRect(px + 1, py - 2, 2, 2);
        ctx.fillRect(px - 2, py, 5, 2);
        ctx.fillRect(px - 1, py + 2, 3, 1);
      } else if (p.kind === 'firefly') {
        const glow = 0.4 + 0.6 * Math.sin(this.elapsed * 7 + p.x);
        ctx.globalAlpha = alpha * glow;
        ctx.fillStyle = 'rgba(235, 255, 130, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8ff9c';
        ctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, Math.ceil(p.size), Math.ceil(p.size));
      }
    }
    ctx.globalAlpha = 1;

    // 8. Soft Drifting Cloud Shadows
    if (this.state.weather !== 'rainy' && this.state.timeMin < 18 * 60) {
      ctx.fillStyle = 'rgba(22, 38, 24, 0.065)';
      for (const cl of this.world.clouds) {
        ctx.beginPath();
        ctx.ellipse(cl.x - camX, cl.y - camY, cl.rx, cl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 9. Rain Streaks
    if (this.state.weather === 'rainy') {
      ctx.strokeStyle = 'rgba(205, 232, 248, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 72; i++) {
        const rx = ((i * 73 + this.elapsed * 190) % (VW + 40)) - 20;
        const ry = ((i * 59 + this.elapsed * 360) % (VH + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 11);
      }
      ctx.stroke();
    }

    // 10. Dynamic Day-Night Lighting, Golden Sunbeams & Glowing Lanterns!
    this.renderLighting(ctx, camX, camY);

    // 10.5 Top-Layer NPC Speech Bubbles (always crisp & unoccluded above roofs!)
    for (const sb of speechBubbles) {
      this.drawSpeechBubble(ctx, sb.x, sb.y, sb.text);
    }

    // 11. Floating Text Popups
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.world.floatingTexts) {
      const fx = Math.round(ft.x - camX);
      const fy = Math.round(ft.y - camY);
      ctx.globalAlpha = Math.min(1, ft.life / 0.45);
      ctx.fillStyle = 'rgba(34, 18, 8, 0.85)';
      ctx.fillText(ft.text, fx + 1, fy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
    }
    ctx.globalAlpha = 1;
  }

  drawSpeechBubble(ctx, cx, cy, text) {
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    const w = Math.ceil(ctx.measureText(text).width) + 12;
    const h = 16;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h);
    ctx.fillStyle = '#3d2415';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#fff9e8';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#3d2415';
    ctx.textAlign = 'center';
    ctx.fillText(text, Math.round(cx), y + 11);
  }

  renderLighting(ctx, camX, camY) {
    const VW = this.viewW;
    const VH = this.viewH;
    const h = this.state.timeMin / 60;
    let tint = null;
    let nightStrength = 0;

    if (h < 8.0) {
      const t = 1 - (h - 6) / 2.0;
      tint = `rgba(255, 206, 146, ${(t * 0.16).toFixed(3)})`;
      // Warm diagonal morning sunbeams across the courtyard!
      if (this.state.weather !== 'rainy') {
        ctx.save();
        ctx.fillStyle = `rgba(255, 240, 186, ${(t * 0.08).toFixed(3)})`;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(80 + i * 200, 0);
          ctx.lineTo(150 + i * 200, 0);
          ctx.lineTo(40 + i * 200, VH);
          ctx.lineTo(-30 + i * 200, VH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (h >= 16.5 && h < 19.3) {
      const t = (h - 16.5) / 2.8;
      const r = Math.round(238 * (1 - t) + 26 * t);
      const g = Math.round(138 * (1 - t) + 34 * t);
      const b = Math.round(68 * (1 - t) + 78 * t);
      tint = `rgba(${r}, ${g}, ${b}, ${(0.12 + t * 0.34).toFixed(3)})`;
      nightStrength = t;
    } else if (h >= 19.3) {
      tint = 'rgba(20, 28, 66, 0.48)';
      nightStrength = 1;
    } else if (this.state.weather === 'rainy') {
      tint = 'rgba(42, 66, 86, 0.16)';
    }

    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, VW, VH);
    }

    if (nightStrength > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flicker = 0.92 + 0.08 * Math.sin(this.elapsed * 9.5);
      const drawGlow = (gx, gy, rad, col) => {
        if (gx < -rad || gx > VW + rad || gy < -rad || gy > VH + rad) return;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad * flicker);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, rad * flicker, 0, Math.PI * 2);
        ctx.fill();
      };

      for (const b of this.world.buildings) {
        if (b.lightOffset) {
          drawGlow(
            (b.tx + b.lightOffset.x) * TILE_SIZE - camX,
            (b.ty + b.lightOffset.y) * TILE_SIZE - camY,
            b.lightOffset.radius,
            `rgba(255, 178, 76, ${(0.38 * nightStrength).toFixed(3)})`
          );
        }
      }
      for (const [key, st] of Object.entries(this.world.structures)) {
        if (st.type !== 'lantern') continue;
        const [lx, ly] = key.split(',').map(Number);
        drawGlow(
          (lx + 0.5) * TILE_SIZE - camX,
          (ly + 0.1) * TILE_SIZE - camY,
          56,
          `rgba(255, 198, 92, ${(0.34 * nightStrength).toFixed(3)})`
        );
      }
      ctx.restore();
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__jiangnanGame = new JiangnanFarmGame();
});
