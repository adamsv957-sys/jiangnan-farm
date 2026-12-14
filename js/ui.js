// Jiangnan UI Manager: Hotbar, Hover Inspector, Tea Shop, Hearth Kitchen, Noticeboard Orders, Almanac, Minimap & Daily Ledger

import {
  CROPS, EXTRA_ITEMS, RECIPES, UPGRADES, QUALITY_INFO, SEASONS, WEATHERS, TILES, TILE_SIZE,
} from './constants.js';
import { audio } from './audio.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeModal = null;
    this.shopTab = 'seeds';
    this.zoneBannerTimer = 0;

    this.el = {
      titleScreen: document.getElementById('title-screen'),
      titleStrip: document.getElementById('title-sprite-strip'),
      btnStart: document.getElementById('btn-start-game'),
      btnContinue: document.getElementById('btn-continue-game'),

      hudTopLeft: document.getElementById('hud-top-left'),
      hudTopRight: document.getElementById('hud-top-right'),
      hotbarWrap: document.getElementById('hotbar-wrap'),
      hotbar: document.getElementById('hotbar'),
      hotbarLabel: document.getElementById('hotbar-selected-label'),
      minimapBox: document.getElementById('minimap-box'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      minimapZoneLabel: document.getElementById('minimap-zone-label'),
      minimapCoords: document.getElementById('minimap-coords'),
      btnMinimapToggle: document.getElementById('btn-minimap-toggle'),
      mobileControls: document.getElementById('mobile-controls'),
      btnActPriLabel: document.getElementById('btn-act-pri-label'),
      btnActSecLabel: document.getElementById('btn-act-sec-label'),

      weatherIcon: document.getElementById('hud-weather-icon'),
      coinIcon: document.getElementById('hud-coin-icon'),
      dateText: document.getElementById('hud-date-text'),
      timeText: document.getElementById('hud-time-text'),
      goldText: document.getElementById('hud-gold-text'),
      lvText: document.getElementById('hud-lv-text'),
      expBar: document.getElementById('hud-exp-bar'),
      energyBar: document.getElementById('hud-energy-bar'),
      energyNum: document.getElementById('hud-energy-num'),
      waterBar: document.getElementById('hud-water-bar'),
      waterNum: document.getElementById('hud-water-num'),

      zoneBanner: document.getElementById('zone-banner'),
      zoneName: document.getElementById('zone-name'),
      zoneSub: document.getElementById('zone-sub'),

      inspector: document.getElementById('tile-inspector'),
      inspectorIcon: document.getElementById('inspector-icon'),
      inspectorTitle: document.getElementById('inspector-title'),
      inspectorSub: document.getElementById('inspector-sub'),
      inspectorProgWrap: document.getElementById('inspector-progress-wrap'),
      inspectorProg: document.getElementById('inspector-progress'),
      inspectorHint: document.getElementById('inspector-hint'),

      fishingOverlay: document.getElementById('fishing-overlay'),
      fishingTarget: document.getElementById('fishing-target'),
      fishingCursor: document.getElementById('fishing-cursor'),
      fishingStatus: document.getElementById('fishing-status'),

      contextPill: document.getElementById('context-pill'),
      toastContainer: document.getElementById('toast-container'),
      ordersBadge: document.getElementById('orders-badge'),
      soundIcon: document.getElementById('sound-icon-canvas'),

      backdrop: document.getElementById('modal-backdrop'),
      modalShop: document.getElementById('modal-shop'),
      shopGold: document.getElementById('shop-gold'),
      shopBody: document.getElementById('shop-body'),
      modalCook: document.getElementById('modal-cook'),
      cookBody: document.getElementById('cook-body'),
      modalOrders: document.getElementById('modal-orders'),
      ordersBody: document.getElementById('orders-body'),
      forecastLine: document.getElementById('weather-forecast-line'),
      modalAlmanac: document.getElementById('modal-almanac'),
      almanacSummary: document.getElementById('almanac-summary'),
      almanacBody: document.getElementById('almanac-body'),
      modalSummary: document.getElementById('modal-summary'),
      summaryTitle: document.getElementById('summary-title'),
      summaryBody: document.getElementById('summary-body'),
      modalHelp: document.getElementById('modal-help'),
    };

    this.bindEvents();
  }

  initIcons() {
    const { icons, png } = this.game.assets;

    // Populate title strip with adorable hand-drawn PNG crops & cat!
    this.el.titleStrip.innerHTML = '';
    const previewKeys = ['farmer_down', 'crop_bokchoy', 'crop_radish', 'crop_gourd', 'crop_tomato', 'crop_pumpkin', 'cat_sleep'];
    for (const k of previewKeys) {
      if (png[k]) {
        const img = document.createElement('img');
        img.src = png[k].src;
        img.alt = k;
        this.el.titleStrip.appendChild(img);
      }
    }

    // Paint all static HUD button icons
    this.drawIcon(this.el.coinIcon, icons.coin);
    document.querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const key = cv.getAttribute('data-icon');
      if (icons[key]) this.drawIcon(cv, icons[key]);
    });
  }

  drawIcon(canvas, source) {
    if (!canvas || !source) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / source.width, canvas.height / source.height);
    const w = Math.round(source.width * scale);
    const h = Math.round(source.height * scale);
    ctx.drawImage(source, Math.round((canvas.width - w) / 2), Math.round((canvas.height - h) / 2), w, h);
  }

  bindEvents() {
    this.el.btnStart.addEventListener('click', () => {
      audio.init();
      audio.sfxUI();
      this.game.startNewGame();
    });

    this.el.btnContinue.addEventListener('click', () => {
      audio.init();
      audio.sfxUI();
      this.game.continueSavedGame();
    });

    document.getElementById('btn-shop').addEventListener('click', () => this.openModal('shop'));
    document.getElementById('btn-cook').addEventListener('click', () => this.openModal('cook'));
    document.getElementById('btn-orders').addEventListener('click', () => this.openModal('orders'));
    document.getElementById('btn-almanac').addEventListener('click', () => this.openModal('almanac'));
    document.getElementById('btn-sleep-quick').addEventListener('click', () => this.game.triggerSleep());
    document.getElementById('btn-help').addEventListener('click', () => this.openModal('help'));
    if (this.el.btnMinimapToggle) {
      this.el.btnMinimapToggle.addEventListener('click', () => {
        audio.sfxUI();
        this.el.minimapBox.classList.toggle('mobile-collapsed');
      });
    }
    document.querySelectorAll('[data-warp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.sfxUI();
        const zoneId = btn.getAttribute('data-warp');
        this.game.warpToZone(zoneId);
        if (window.innerWidth <= 900) this.el.minimapBox.classList.add('mobile-collapsed');
      });
    });

    document.getElementById('btn-sound').addEventListener('click', () => {
      audio.init();
      const on = audio.toggle();
      this.drawIcon(this.el.soundIcon, on ? this.game.assets.icons.sound_on : this.game.assets.icons.sound_off);
      this.toast(on ? '已开启江南古筝雅乐与音效' : '已静音');
    });

    document.getElementById('btn-next-day').addEventListener('click', () => {
      audio.sfxMorning();
      this.closeModal();
      this.game.finishMorningWakeup();
    });

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (confirm('确定要重置桃源小院存档，重新开启田园生活吗？')) {
        localStorage.removeItem('jiangnan_farm_save_v1');
        location.reload();
      }
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeModal());
    });

    this.el.backdrop.addEventListener('click', () => {
      if (this.activeModal !== 'summary') this.closeModal();
    });

    document.querySelectorAll('[data-shop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.sfxUI();
        this.shopTab = btn.getAttribute('data-shop-tab');
        document.querySelectorAll('[data-shop-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderShop();
      });
    });
  }

  showGameHUD(show) {
    this.el.titleScreen.classList.toggle('hidden', show);
    this.el.hudTopLeft.classList.toggle('hidden', !show);
    this.el.hudTopRight.classList.toggle('hidden', !show);
    this.el.hotbarWrap.classList.toggle('hidden', !show);
    this.el.minimapBox.classList.toggle('hidden', !show);
    if (this.el.mobileControls) this.el.mobileControls.classList.toggle('hidden', !show);
    // Start minimap collapsed on narrow mobile screens so the countryside stays wide open
    if (show && window.innerWidth <= 900) {
      this.el.minimapBox.classList.add('mobile-collapsed');
    }
  }

  updateMobileActionLabels(priText, secText) {
    if (this.el.btnActPriLabel) this.el.btnActPriLabel.textContent = priText;
    if (this.el.btnActSecLabel) this.el.btnActSecLabel.textContent = secText;
  }

  showContinueButton(hasSave) {
    this.el.btnContinue.classList.toggle('hidden', !hasSave);
  }

  showZoneBanner(zone) {
    this.el.zoneName.textContent = zone.name;
    this.el.zoneSub.textContent = zone.sub;
    this.el.zoneBanner.classList.remove('hidden');
    this.zoneBannerTimer = 2.6;
  }

  updateZoneBanner(dt) {
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) this.el.zoneBanner.classList.add('hidden');
    }
  }

  toast(msg, tone = '') {
    const div = document.createElement('div');
    div.className = `toast ${tone}`;
    div.textContent = msg;
    this.el.toastContainer.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.25s';
      setTimeout(() => div.remove(), 260);
    }, 2400);
  }

  setContextHint(text) {
    if (text) {
      const mobile = document.body.classList.contains('is-mobile');
      const display = mobile
        ? text.replace(/左键/g, '点击').replace(/ · K键做菜/g, ' · 点灶台做菜')
        : text;
      this.el.contextPill.textContent = display;
      this.el.contextPill.classList.remove('hidden');
    } else {
      this.el.contextPill.classList.add('hidden');
    }
  }

  updateHUD() {
    const s = this.game.state;
    const season = SEASONS[s.seasonIdx];
    const h = Math.floor(s.timeMin / 60);
    const m = Math.floor(s.timeMin % 60);
    const period = h < 9 ? '清晨' : (h < 14 ? '正午' : (h < 17 ? '午后' : (h < 19 ? '暮色' : '夜深')));
    this.el.dateText.textContent = `${season.solarTerm} · 第${s.day}日`;
    this.el.timeText.textContent = `${period} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    this.el.goldText.textContent = s.gold;
    this.el.lvText.textContent = s.level;
    const nextExp = s.level * 120;
    this.el.expBar.style.width = `${Math.min(100, (s.exp / nextExp) * 100)}%`;

    this.el.energyBar.style.width = `${Math.max(0, (s.energy / s.maxEnergy) * 100)}%`;
    this.el.energyNum.textContent = `${Math.round(s.energy)}/${s.maxEnergy}`;
    this.el.waterBar.style.width = `${Math.max(0, (s.water / s.maxWater) * 100)}%`;
    this.el.waterNum.textContent = `${s.water}/${s.maxWater}`;

    // Show crescent moon icon at night (unless raining) so top-left badge matches dusk/night!
    const weatherIconKey = (h >= 19 && s.weather !== 'rainy') ? 'moon_icon' : `weather_${s.weather}`;
    this.drawIcon(this.el.weatherIcon, this.game.assets.icons[weatherIconKey]);

    // Check if any order is currently deliverable
    const canDeliver = s.orders.some((o) => !o.done && this.game.countItem(o.crop) >= o.amount);
    this.el.ordersBadge.classList.toggle('hidden', !canDeliver);
  }

  renderHotbar() {
    const slots = this.game.getHotbarSlots();
    const sel = this.game.selectedSlot;
    this.el.hotbar.innerHTML = '';

    slots.forEach((slot, i) => {
      const btn = document.createElement('div');
      btn.className = `hotbar-slot ${i === sel ? 'active' : ''}`;
      btn.addEventListener('click', () => {
        audio.sfxUI();
        this.game.selectSlot(i);
      });

      const keyTag = document.createElement('span');
      keyTag.className = 'slot-key';
      keyTag.textContent = i + 1;
      btn.appendChild(keyTag);

      if (slot) {
        const cv = document.createElement('canvas');
        cv.width = 32;
        cv.height = 32;
        const iconSrc = this.resolveSlotIcon(slot);
        if (iconSrc) this.drawIcon(cv, iconSrc);
        btn.appendChild(cv);

        if (slot.count !== undefined && slot.count !== null) {
          const cnt = document.createElement('span');
          cnt.className = 'slot-count';
          cnt.textContent = slot.count;
          btn.appendChild(cnt);
        }
        if (slot.quality > 0) {
          const st = document.createElement('span');
          st.className = 'slot-star';
          st.style.color = QUALITY_INFO[slot.quality].color;
          st.textContent = QUALITY_INFO[slot.quality].badge;
          btn.appendChild(st);
        }
      }
      this.el.hotbar.appendChild(btn);
    });

    const cur = slots[sel];
    if (cur) {
      const mobile = document.body.classList.contains('is-mobile');
      const hint = mobile
        ? cur.hint
            .replace(/按住左键/g, '点菜地或按住右下角')
            .replace(/左键/g, '点击')
            .replace(/右键/g, '点【品尝/采摘】')
        : cur.hint;
      this.el.hotbarLabel.textContent = `${cur.label} — ${hint}`;
    } else {
      this.el.hotbarLabel.textContent = '空栏位 — 可在茶市购买菜籽或农具';
    }
  }

  resolveSlotIcon(slot) {
    const { icons } = this.game.assets;
    if (!slot) return null;
    if (slot.kind === 'tool') {
      if (slot.id === 'hoe') return this.game.state.upgrades.copper_hoe ? icons.hoe_copper : icons.hoe;
      if (slot.id === 'can') return this.game.state.upgrades.copper_can ? icons.can_copper : icons.watering_can;
      if (slot.id === 'rod') return icons.fishing_rod;
      if (slot.id === 'sickle') return icons.sickle;
    }
    if (slot.kind === 'seed') return icons[`seed_${slot.id}`];
    if (slot.kind === 'crop') return icons[`crop_${slot.id}`];
    if (slot.kind === 'extra') return icons[EXTRA_ITEMS[slot.id]?.spriteKey] || icons.icon_egg;
    if (slot.kind === 'dish') {
      const r = RECIPES.find((x) => x.id === slot.id);
      return r ? icons[r.icon] : icons.dish_soup;
    }
    return null;
  }

  updateInspector(hoverTx, hoverTy) {
    const world = this.game.world;
    if (hoverTx < 0 || hoverTy < 0 || hoverTx >= world.cols || hoverTy >= world.rows) {
      this.el.inspector.classList.add('hidden');
      return;
    }
    const key = `${hoverTx},${hoverTy}`;
    const plot = world.plots[key];
    const st = world.structures[key];
    const { icons } = this.game.assets;

    if (plot && CROPS[plot.cropId]) {
      const crop = CROPS[plot.cropId];
      this.el.inspector.classList.remove('hidden');
      this.drawIcon(this.el.inspectorIcon, icons[`crop_${crop.id}`]);
      this.el.inspectorTitle.textContent = crop.name + (plot.fertilized ? ' · 已施灰肥' : '');
      const pct = Math.min(100, Math.round((plot.daysGrown / crop.days) * 100));
      this.el.inspectorProgWrap.classList.remove('hidden');
      this.el.inspectorProg.style.width = `${plot.ready ? 100 : pct}%`;
      if (plot.ready) {
        this.el.inspectorSub.textContent = '已完全成熟！晶莹饱满';
        this.el.inspectorHint.textContent = '左键或右键 立刻采摘';
      } else {
        const left = Math.max(1, Math.ceil(crop.days - plot.daysGrown));
        this.el.inspectorSub.textContent = `${plot.watered ? '土壤湿润 ✓' : '待浇水 💧'} · 约需 ${left} 日`;
        this.el.inspectorHint.textContent = plot.watered ? '明日清晨将继续生长' : '用洒水壶点击浇灌';
      }
      return;
    }

    if (st) {
      if (st.type === 'shoot') {
        this.el.inspector.classList.remove('hidden');
        this.drawIcon(this.el.inspectorIcon, icons.prop_shoot);
        this.el.inspectorTitle.textContent = '鲜春笋';
        this.el.inspectorSub.textContent = '翠竹林山野鲜货';
        this.el.inspectorProgWrap.classList.add('hidden');
        this.el.inspectorHint.textContent = '左键或右键 采掘入袋';
        return;
      }
      if (st.type === 'egg') {
        this.el.inspector.classList.remove('hidden');
        this.drawIcon(this.el.inspectorIcon, icons.icon_egg);
        this.el.inspectorTitle.textContent = '农家土鸡蛋';
        this.el.inspectorSub.textContent = '小院母鸡刚下的鲜蛋';
        this.el.inspectorProgWrap.classList.add('hidden');
        this.el.inspectorHint.textContent = '左键或右键 拾取';
        return;
      }
      if (st.type === 'lotus' && st.harvestable) {
        this.el.inspector.classList.remove('hidden');
        this.drawIcon(this.el.inspectorIcon, icons.prop_lotus);
        this.el.inspectorTitle.textContent = '盛开荷花 · 鲜莲蓬';
        this.el.inspectorSub.textContent = '十里荷塘时令清雅风物';
        this.el.inspectorProgWrap.classList.add('hidden');
        this.el.inspectorHint.textContent = '靠近岸边点击 采摘莲蓬';
        return;
      }
      if (st.type === 'sprinkler') {
        this.el.inspector.classList.remove('hidden');
        this.drawIcon(this.el.inspectorIcon, icons.landmark_sprinkler);
        this.el.inspectorTitle.textContent = '竹筒自动水车';
        this.el.inspectorSub.textContent = '每日清晨自动浇灌周围 8 格';
        this.el.inspectorProgWrap.classList.add('hidden');
        this.el.inspectorHint.textContent = '用镰刀点击可收回背包';
        return;
      }
    }

    this.el.inspector.classList.add('hidden');
  }

  // Render live pixel minimap of the entire 60x44 world
  renderMinimap(zone) {
    const cv = this.el.minimapCanvas;
    const ctx = cv.getContext('2d');
    const w = this.game.world;
    const sx = cv.width / w.cols;
    const sy = cv.height / w.rows;

    this.el.minimapZoneLabel.textContent = zone.name;
    const ptx = Math.floor(this.game.player.x / TILE_SIZE);
    const pty = Math.floor(this.game.player.y / TILE_SIZE);
    this.el.minimapCoords.textContent = `${ptx},${pty}`;

    for (let y = 0; y < w.rows; y++) {
      for (let x = 0; x < w.cols; x++) {
        const t = w.tiles[y * w.cols + x];
        let col = '#6f9147';
        if (t === TILES.FARM_MEADOW) col = '#8bb056';
        else if (t === TILES.WATER) col = '#4a8ea1';
        else if (t === TILES.FLAGSTONE) col = '#a8ada5';
        else if (t === TILES.DIRT_PATH || t === TILES.COURTYARD) col = '#cfa977';
        else if (t === TILES.BRIDGE) col = '#b3824c';
        else if (t === TILES.SOIL_TILLED) {
          const p = w.plots[`${x},${y}`];
          col = p && p.ready ? '#f2cc49' : (p && p.watered ? '#4e2f1c' : '#855836');
        }
        ctx.fillStyle = col;
        ctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
      }
    }

    // Major buildings dots
    ctx.fillStyle = '#475566';
    for (const b of w.buildings) {
      if (b.type === 'house' || b.type === 'shop') {
        const bw = b.targetH * 1.15;
        ctx.fillRect(Math.floor(b.tx * sx), Math.floor(b.ty * sy), Math.ceil(bw * sx), Math.ceil(b.targetH * sy * 0.7));
      }
    }

    // Crisp miniature zone kanji tags on minimap so the big 60x44 world is effortless to navigate!
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    const marks = [
      ['林', 5.5, 16], ['院', 25, 11], ['园', 22, 24], ['市', 49, 18], ['塘', 26, 36.5],
    ];
    for (const [ch, mx, my] of marks) {
      ctx.fillStyle = 'rgba(36, 20, 10, 0.72)';
      ctx.fillText(ch, Math.round(mx * sx) + 1, Math.round(my * sy) + 1);
      ctx.fillStyle = '#fff6dc';
      ctx.fillText(ch, Math.round(mx * sx), Math.round(my * sy));
    }

    // Player blinking bright vermilion dot!
    const pulse = (Math.sin(performance.now() * 0.008) > 0) ? '#ff4a36' : '#ffe45e';
    ctx.fillStyle = '#2b1408';
    ctx.fillRect(Math.floor(ptx * sx) - 2, Math.floor(pty * sy) - 2, 6, 6);
    ctx.fillStyle = pulse;
    ctx.fillRect(Math.floor(ptx * sx) - 1, Math.floor(pty * sy) - 1, 4, 4);
  }

  openModal(name) {
    audio.sfxUI();
    this.closeModal(true);
    this.activeModal = name;
    this.el.backdrop.classList.remove('hidden');

    if (name === 'shop') {
      this.el.modalShop.classList.remove('hidden');
      this.renderShop();
    } else if (name === 'cook') {
      this.el.modalCook.classList.remove('hidden');
      this.renderCook();
    } else if (name === 'orders') {
      this.el.modalOrders.classList.remove('hidden');
      this.renderOrders();
    } else if (name === 'almanac') {
      this.el.modalAlmanac.classList.remove('hidden');
      this.renderAlmanac();
    } else if (name === 'summary') {
      this.el.modalSummary.classList.remove('hidden');
    } else if (name === 'help') {
      this.el.modalHelp.classList.remove('hidden');
    }
  }

  closeModal(silent = false) {
    if (!silent && this.activeModal) audio.sfxUI();
    this.activeModal = null;
    this.el.backdrop.classList.add('hidden');
    this.el.modalShop.classList.add('hidden');
    this.el.modalCook.classList.add('hidden');
    this.el.modalOrders.classList.add('hidden');
    this.el.modalAlmanac.classList.add('hidden');
    this.el.modalSummary.classList.add('hidden');
    this.el.modalHelp.classList.add('hidden');
  }

  renderShop() {
    const s = this.game.state;
    const season = SEASONS[s.seasonIdx];
    const { icons } = this.game.assets;
    this.el.shopGold.textContent = s.gold;
    this.el.shopBody.innerHTML = '';

    if (this.shopTab === 'seeds') {
      Object.values(CROPS).forEach((crop) => {
        const isSeason = crop.seasons.includes(season.id);
        const card = document.createElement('div');
        card.className = `item-card ${isSeason ? 'bonus' : ''}`;

        const cv = document.createElement('canvas');
        cv.width = 36; cv.height = 36;
        this.drawIcon(cv, icons[`crop_${crop.id}`]);
        card.appendChild(cv);

        const info = document.createElement('div');
        info.className = 'item-info';
        info.innerHTML = `
          <div class="item-name">
            ${crop.seedName}
            ${isSeason ? '<span class="tag season">当季提速</span>' : ''}
            ${crop.regrowDays ? `<span class="tag regrow">每${crop.regrowDays}日再结</span>` : ''}
          </div>
          <div class="item-desc">${crop.desc}</div>
          <div class="item-meta">生长期 ${crop.days}日 · 售价 ${crop.sellPrice}文 · 现有 ${s.seeds[crop.id] || 0}包</div>
        `;
        card.appendChild(info);

        const acts = document.createElement('div');
        acts.className = 'item-actions';
        const b1 = document.createElement('button');
        b1.className = 'jn-btn primary';
        b1.textContent = `买1 (${crop.seedPrice}文)`;
        b1.disabled = s.gold < crop.seedPrice;
        b1.addEventListener('click', () => {
          this.game.buySeed(crop.id, 1);
          this.renderShop();
        });

        const b5 = document.createElement('button');
        b5.className = 'jn-btn';
        b5.textContent = `买5 (${crop.seedPrice * 5}文)`;
        b5.disabled = s.gold < crop.seedPrice * 5;
        b5.addEventListener('click', () => {
          this.game.buySeed(crop.id, 5);
          this.renderShop();
        });

        acts.appendChild(b1);
        acts.appendChild(b5);
        card.appendChild(acts);
        this.el.shopBody.appendChild(card);
      });
    } else if (this.shopTab === 'supplies') {
      ['fertilizer', 'fence', 'lantern', 'sprinkler'].forEach((id) => {
        const item = EXTRA_ITEMS[id];
        const card = document.createElement('div');
        card.className = 'item-card';
        const cv = document.createElement('canvas');
        cv.width = 36; cv.height = 36;
        this.drawIcon(cv, icons[item.spriteKey]);
        card.appendChild(cv);

        const info = document.createElement('div');
        info.className = 'item-info';
        info.innerHTML = `
          <div class="item-name">${item.name}</div>
          <div class="item-desc">${item.desc}</div>
          <div class="item-meta">持有 ${s.extras[id] || 0} 件</div>
        `;
        card.appendChild(info);

        const acts = document.createElement('div');
        acts.className = 'item-actions';
        const b1 = document.createElement('button');
        b1.className = 'jn-btn primary';
        b1.textContent = `买1 (${item.buyPrice}文)`;
        b1.disabled = s.gold < item.buyPrice;
        b1.addEventListener('click', () => {
          this.game.buyExtra(id, 1);
          this.renderShop();
        });
        acts.appendChild(b1);

        if (id === 'fertilizer' || id === 'fence') {
          const b5 = document.createElement('button');
          b5.className = 'jn-btn';
          b5.textContent = `买5 (${item.buyPrice * 5}文)`;
          b5.disabled = s.gold < item.buyPrice * 5;
          b5.addEventListener('click', () => {
            this.game.buyExtra(id, 5);
            this.renderShop();
          });
          acts.appendChild(b5);
        }
        card.appendChild(acts);
        this.el.shopBody.appendChild(card);
      });
    } else if (this.shopTab === 'upgrades') {
      UPGRADES.forEach((u) => {
        const owned = !!s.upgrades[u.id];
        const card = document.createElement('div');
        card.className = `item-card ${owned ? 'bonus' : ''}`;
        const cv = document.createElement('canvas');
        cv.width = 36; cv.height = 36;
        this.drawIcon(cv, icons[u.icon]);
        card.appendChild(cv);

        const info = document.createElement('div');
        info.className = 'item-info';
        info.innerHTML = `
          <div class="item-name">${u.name} ${owned ? '<span class="tag season">已拥有</span>' : ''}</div>
          <div class="item-desc">${u.desc}</div>
        `;
        card.appendChild(info);

        const acts = document.createElement('div');
        acts.className = 'item-actions';
        const btn = document.createElement('button');
        btn.className = owned ? 'jn-btn' : 'jn-btn accent';
        btn.textContent = owned ? '已建成' : `购置 (${u.price}文)`;
        btn.disabled = owned || s.gold < u.price;
        btn.addEventListener('click', () => {
          this.game.buyUpgrade(u.id);
          this.renderShop();
        });
        acts.appendChild(btn);
        card.appendChild(acts);
        this.el.shopBody.appendChild(card);
      });
    } else if (this.shopTab === 'sell') {
      const sellables = this.game.getSellableItems();
      if (sellables.length === 0) {
        this.el.shopBody.innerHTML = '<div class="empty-state">背篓里暂无可售卖的蔬果、山货、鲜鱼或农家菜哦，快去菜园和荷塘逛逛吧~</div>';
        return;
      }
      // Sell All button card
      const totalAll = sellables.reduce((acc, it) => acc + it.unitPrice * it.count, 0);
      const allCard = document.createElement('div');
      allCard.className = 'item-card bonus';
      allCard.innerHTML = `
        <div class="item-info">
          <div class="item-name">一键售出全部农产与佳肴</div>
          <div class="item-desc">共 ${sellables.length} 类，立刻入账 ${totalAll} 文铜钱</div>
        </div>
      `;
      const sellAllBtn = document.createElement('button');
      sellAllBtn.className = 'jn-btn accent';
      sellAllBtn.textContent = `全部售出 (+${totalAll}文)`;
      sellAllBtn.addEventListener('click', () => {
        this.game.sellAllItems();
        this.renderShop();
      });
      allCard.appendChild(sellAllBtn);
      this.el.shopBody.appendChild(allCard);

      for (const it of sellables) {
        const card = document.createElement('div');
        card.className = 'item-card';
        const cv = document.createElement('canvas');
        cv.width = 36; cv.height = 36;
        this.drawIcon(cv, it.icon);
        card.appendChild(cv);

        const info = document.createElement('div');
        info.className = 'item-info';
        info.innerHTML = `
          <div class="item-name">${it.name} <span style="color:${QUALITY_INFO[it.quality].color};text-shadow:0 1px 0 #3c2415">${QUALITY_INFO[it.quality].badge}</span></div>
          <div class="item-meta">单价 ${it.unitPrice}文 · 持有 ${it.count}</div>
        `;
        card.appendChild(info);

        const acts = document.createElement('div');
        acts.className = 'item-actions';
        const b1 = document.createElement('button');
        b1.className = 'jn-btn primary';
        b1.textContent = `卖1 (+${it.unitPrice}文)`;
        b1.addEventListener('click', () => {
          this.game.sellOneItem(it);
          this.renderShop();
        });
        acts.appendChild(b1);
        card.appendChild(acts);
        this.el.shopBody.appendChild(card);
      }
    }
  }

  renderCook() {
    const { icons } = this.game.assets;
    this.el.cookBody.innerHTML = '';

    for (const rec of RECIPES) {
      const canCook = Object.entries(rec.ingredients).every(([id, need]) => this.game.countItem(id) >= need);
      const card = document.createElement('div');
      card.className = `item-card ${canCook ? 'bonus' : ''}`;
      const cv = document.createElement('canvas');
      cv.width = 36; cv.height = 36;
      this.drawIcon(cv, icons[rec.icon]);
      card.appendChild(cv);

      const ingText = Object.entries(rec.ingredients).map(([id, need]) => {
        const name = CROPS[id]?.name || EXTRA_ITEMS[id]?.name || id;
        const have = this.game.countItem(id);
        return `<span style="color:${have >= need ? '#35732b' : '#b53a2a'}">${name} ${have}/${need}</span>`;
      }).join(' · ');

      const info = document.createElement('div');
      info.className = 'item-info';
      info.innerHTML = `
        <div class="item-name">${rec.name}</div>
        <div class="item-desc">${rec.desc}</div>
        <div class="item-meta">${ingText}</div>
        <div class="item-meta">售价 ${rec.sellPrice}文 · 食用回体力 +${rec.energy}</div>
      `;
      card.appendChild(info);

      const acts = document.createElement('div');
      acts.className = 'item-actions';
      const btn = document.createElement('button');
      btn.className = canCook ? 'jn-btn primary' : 'jn-btn';
      btn.textContent = '生火烹饪';
      btn.disabled = !canCook;
      btn.addEventListener('click', () => {
        this.game.cookRecipe(rec);
        this.renderCook();
      });
      acts.appendChild(btn);
      card.appendChild(acts);
      this.el.cookBody.appendChild(card);
    }
  }

  renderOrders() {
    const s = this.game.state;
    const { icons } = this.game.assets;
    const nextW = WEATHERS[s.tomorrowWeather];
    this.el.forecastLine.textContent = `明日天色预告：${nextW.name} — ${nextW.desc}`;
    this.el.ordersBody.innerHTML = '';

    s.orders.forEach((o, idx) => {
      const name = CROPS[o.crop]?.name || EXTRA_ITEMS[o.crop]?.name || o.crop;
      const iconKey = CROPS[o.crop] ? `crop_${o.crop}` : EXTRA_ITEMS[o.crop]?.spriteKey;
      const have = this.game.countItem(o.crop);
      const canFinish = !o.done && have >= o.amount;

      const card = document.createElement('div');
      card.className = 'order-card';
      const cv = document.createElement('canvas');
      cv.width = 40; cv.height = 40;
      this.drawIcon(cv, icons[iconKey]);
      card.appendChild(cv);

      const info = document.createElement('div');
      info.className = 'item-info';
      info.innerHTML = `
        <div class="order-npc">${o.npc} ${o.done ? '<span class="tag season">已交付</span>' : ''}</div>
        <div class="order-quote">“${o.text}”</div>
        <div class="order-req">需求：${name} × ${o.amount}（当前持有 ${have}） · 赏金 <b>${o.reward}文</b> + 农艺经验</div>
      `;
      card.appendChild(info);

      const btn = document.createElement('button');
      btn.className = canFinish ? 'jn-btn primary' : 'jn-btn';
      btn.textContent = o.done ? '已完成' : '交付订单';
      btn.disabled = !canFinish;
      btn.addEventListener('click', () => {
        this.game.completeOrder(idx);
        this.renderOrders();
      });
      card.appendChild(btn);
      this.el.ordersBody.appendChild(card);
    });
  }

  renderAlmanac() {
    const s = this.game.state;
    const { icons } = this.game.assets;
    const allCrops = Object.values(CROPS);
    const unlocked = allCrops.filter((c) => (s.almanac[c.id]?.count || 0) > 0).length;
    this.el.almanacSummary.textContent = `已收录 ${unlocked} / ${allCrops.length} 种江南风物作物 · 累计丰收 ${s.totalHarvested} 次`;
    this.el.almanacBody.innerHTML = '';

    for (const c of allCrops) {
      const rec = s.almanac[c.id] || { count: 0, bestQuality: -1 };
      const known = rec.count > 0;
      const card = document.createElement('div');
      card.className = `item-card ${known ? 'bonus' : ''}`;
      const cv = document.createElement('canvas');
      cv.width = 40; cv.height = 40;
      this.drawIcon(cv, icons[`crop_${c.id}`]);
      if (!known) cv.style.filter = 'brightness(0.25) grayscale(1)';
      card.appendChild(cv);

      const bestBadge = rec.bestQuality > 0 ? QUALITY_INFO[rec.bestQuality].name + QUALITY_INFO[rec.bestQuality].badge : (known ? '凡品' : '未收录');
      const info = document.createElement('div');
      info.className = 'item-info';
      info.innerHTML = `
        <div class="item-name">${known ? c.name : '？？？'}</div>
        <div class="item-desc">${c.desc}</div>
        <div class="item-meta">累计采收：${rec.count} · 最高品相：${bestBadge}</div>
      `;
      card.appendChild(info);
      this.el.almanacBody.appendChild(card);
    }
  }

  showDailySummary(day, shippedList, shippedTotal, nightReport, newSeasonName, newWeatherName) {
    this.el.summaryTitle.textContent = `第 ${day} 日 · 暮色账簿`;
    this.el.summaryBody.innerHTML = '';

    const rows = [
      ['出货竹筐结算', `${shippedList.length} 笔农产，入账 +${shippedTotal} 文`],
      ['夜间农田生长', `生长 ${nightReport.cropsGrown} 格 · 喜迎成熟 ${nightReport.cropsMatured} 格`],
      ['竹筒水车灌溉', nightReport.wateredBySprinklers > 0 ? `自动浇灌 ${nightReport.wateredBySprinklers} 格沃土` : '暂未安放竹筒水车'],
      ['小院清晨新喜', nightReport.eggsLaid > 0 ? `散养母鸡产下 ${nightReport.eggsLaid} 枚新鲜土鸡蛋！` : '翠竹林里冒出了新鲜春笋~'],
      ['明日节气与天色', `${newSeasonName} · ${newWeatherName}`],
    ];

    for (const [k, v] of rows) {
      const r = document.createElement('div');
      r.className = 'summary-row';
      r.innerHTML = `<span>${k}</span><b>${v}</b>`;
      this.el.summaryBody.appendChild(r);
    }

    const total = document.createElement('div');
    total.className = 'summary-row summary-total';
    total.innerHTML = `<span>当前钱袋总计</span><span>${this.game.state.gold} 文铜钱</span>`;
    this.el.summaryBody.appendChild(total);

    this.openModal('summary');
  }
}
