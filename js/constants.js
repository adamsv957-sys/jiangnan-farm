// Core data & configuration for 《桃源小院 · 江南像素种菜物语》

export const TILE_SIZE = 24;   // Crisp detailed pixel tile unit
export const MAP_COLS = 60;    // Expansive 60x44 Jiangnan countryside world!
export const MAP_ROWS = 44;

// Logical viewport (16:9 widescreen, high pixel density for rich Jiangnan scenery)
export const VIEW_W = 640;
export const VIEW_H = 360;

export const TILES = {
  GRASS: 0,
  FARM_MEADOW: 1,   // Rich warm meadow suitable for tilling
  DIRT_PATH: 2,
  FLAGSTONE: 3,     // 青石板路
  WATER: 4,         // 荷塘溪流
  BRIDGE: 5,        // 石桥/木栈道
  SOIL_TILLED: 6,
  COURTYARD: 7,     // 农家院坝夯土/青砖
};

export const ZONES = [
  { id: 'courtyard', name: '桃源小院', sub: '白墙黛瓦 · 农家烟火', x1: 14, y1: 4, x2: 34, y2: 16 },
  { id: 'farmland', name: '沃土菜园', sub: '千畦翠绿 · 晨露耕耘', x1: 8, y1: 16, x2: 38, y2: 31 },
  { id: 'bamboo', name: '翠竹桃林', sub: '清风拂竹 · 春笋野菇', x1: 2, y1: 3, x2: 14, y2: 26 },
  { id: 'lotus', name: '十里荷塘', sub: '石桥流水 · 锦鲤垂钓', x1: 4, y1: 31, x2: 56, y2: 42 },
  { id: 'market', name: '村口茶市', sub: '林婆杂货 · 邻里布告', x1: 38, y1: 8, x2: 57, y2: 30 },
];

export const SEASONS = [
  { id: 'spring', name: '春', solarTerm: '清明春', days: 7, bonusCrops: ['bokchoy', 'radish', 'strawberry', 'tea'], grassKey: 'spring' },
  { id: 'summer', name: '夏', solarTerm: '芒种夏', days: 7, bonusCrops: ['gourd', 'tomato', 'corn', 'lotus'], grassKey: 'summer' },
  { id: 'autumn', name: '秋', solarTerm: '秋分秋', days: 7, bonusCrops: ['pumpkin', 'rice', 'scallion', 'radish'], grassKey: 'autumn' },
  { id: 'winter', name: '冬', solarTerm: '小雪冬', days: 7, bonusCrops: ['bokchoy', 'radish', 'scallion', 'tea'], grassKey: 'winter' },
];

export const WEATHERS = {
  sunny: { id: 'sunny', name: '晴暖', desc: '微风和煦，桃林花影摇曳，记得给菜畦浇水。' },
  breezy: { id: 'breezy', name: '落花风', desc: '桃花瓣随风飘过小院，作物生长欣欣向荣。' },
  rainy: { id: 'rainy', name: '江南烟雨', desc: '细雨润泽江南，今日所有菜畦都会自动浇透！' },
};

export const CROPS = {
  bokchoy: {
    id: 'bokchoy',
    name: '小白菜',
    seedName: '小白菜籽',
    seedPrice: 14,
    sellPrice: 36,
    days: 2,
    regrowDays: 0,
    energy: 14,
    exp: 8,
    spriteKey: 'crop_bokchoy',
    seasons: ['spring', 'autumn', 'winter'],
    desc: '江南人家餐桌常客，玉白菜梗配翠绿嫩叶，生长极快。',
  },
  radish: {
    id: 'radish',
    name: '白萝卜',
    seedName: '白萝卜籽',
    seedPrice: 18,
    sellPrice: 46,
    days: 2,
    regrowDays: 0,
    energy: 16,
    exp: 10,
    spriteKey: 'crop_radish',
    seasons: ['spring', 'autumn', 'winter'],
    desc: '破土而出的水灵大白萝卜，清甜多汁，炖汤最鲜美。',
  },
  scallion: {
    id: 'scallion',
    name: '香大葱',
    seedName: '香葱秧',
    seedPrice: 24,
    sellPrice: 52,
    days: 3,
    regrowDays: 2,
    energy: 12,
    exp: 12,
    spriteKey: 'crop_scallion',
    seasons: ['spring', 'autumn', 'winter'],
    desc: '割了一茬还能再长！葱白脆嫩，农家小炒少不了它。',
  },
  gourd: {
    id: 'gourd',
    name: '青葫芦',
    seedName: '葫芦藤籽',
    seedPrice: 55,
    sellPrice: 68,
    days: 4,
    regrowDays: 2,
    energy: 22,
    exp: 18,
    spriteKey: 'crop_gourd',
    seasons: ['summer', 'spring'],
    desc: '攀着竹架垂挂满棚翠绿葫芦，每隔2日可再采收一轮！',
  },
  tomato: {
    id: 'tomato',
    name: '红番茄',
    seedName: '番茄秧苗',
    seedPrice: 58,
    sellPrice: 66,
    days: 4,
    regrowDays: 2,
    energy: 22,
    exp: 18,
    spriteKey: 'crop_tomato',
    seasons: ['summer', 'autumn'],
    desc: '竹架下缀满晶莹红果，酸甜爆汁，能连续采摘多次。',
  },
  strawberry: {
    id: 'strawberry',
    name: '红草莓',
    seedName: '草莓匍匐苗',
    seedPrice: 68,
    sellPrice: 78,
    days: 4,
    regrowDays: 2,
    energy: 26,
    exp: 20,
    spriteKey: 'crop_strawberry',
    seasons: ['spring', 'summer'],
    desc: '绿叶掩映间的嫣红鲜果，香甜诱人，深受镇上茶客喜爱。',
  },
  corn: {
    id: 'corn',
    name: '甜玉米',
    seedName: '金玉米粒',
    seedPrice: 72,
    sellPrice: 86,
    days: 5,
    regrowDays: 2,
    energy: 28,
    exp: 24,
    spriteKey: 'crop_corn',
    seasons: ['summer', 'autumn'],
    desc: '穗大粒满的金黄甜玉米，收了还能挂在屋檐下晒秋！',
  },
  pumpkin: {
    id: 'pumpkin',
    name: '金南瓜',
    seedName: '老南瓜籽',
    seedPrice: 95,
    sellPrice: 275,
    days: 6,
    regrowDays: 0,
    energy: 42,
    exp: 36,
    spriteKey: 'crop_pumpkin',
    seasons: ['autumn', 'summer'],
    desc: '厚实甜糯的田园压轴大瓜，精心施肥有几率得金星珍品！',
  },
  rice: {
    id: 'rice',
    name: '金稻穗',
    seedName: '江南香稻秧',
    seedPrice: 48,
    sellPrice: 138,
    days: 4,
    regrowDays: 0,
    energy: 30,
    exp: 22,
    spriteKey: 'crop_rice',
    seasons: ['autumn', 'summer'],
    desc: '沉甸甸弯下腰的江南香稻，风吹稻浪阵阵飘香。',
  },
  tea: {
    id: 'tea',
    name: '龙井嫩茶',
    seedName: '明前茶树苗',
    seedPrice: 110,
    sellPrice: 98,
    days: 5,
    regrowDays: 2,
    energy: 32,
    exp: 28,
    spriteKey: 'crop_tea',
    seasons: ['spring', 'winter'],
    desc: '采摘鲜嫩茶芽炒制清茶，茶树成活后可持续采收嫩叶！',
  },
};

export const EXTRA_ITEMS = {
  egg: { id: 'egg', name: '农家土鸡蛋', sellPrice: 48, energy: 22, spriteKey: 'icon_egg', desc: '小院散养土鸡每日清晨下的温热蛋。' },
  bamboo_shoot: { id: 'bamboo_shoot', name: '鲜春笋', sellPrice: 65, energy: 26, spriteKey: 'prop_shoot', desc: '翠竹林里刚冒尖的鲜嫩竹笋，煲汤鲜掉眉毛。' },
  lotus_pod: { id: 'lotus_pod', name: '鲜莲蓬', sellPrice: 75, energy: 28, spriteKey: 'prop_lotus', desc: '荷塘采来的清甜莲蓬，夏日消暑佳品。' },
  crucian: { id: 'crucian', name: '河鲫鱼', sellPrice: 82, energy: 30, spriteKey: 'icon_fish_crucian', desc: '十里荷塘钓起的肥美鲫鱼，煎炖皆宜。' },
  koi: { id: 'koi', name: '红白锦鲤', sellPrice: 185, energy: 35, spriteKey: 'icon_fish_koi', desc: '荷花影里罕见的祥瑞锦鲤，集市颇受欢迎。' },
  fertilizer: { id: 'fertilizer', name: '草木灰肥', buyPrice: 25, spriteKey: 'icon_fertilizer', desc: '农家自制草木有机肥，大幅提升作物金星品质并提速！' },
  sprinkler: { id: 'sprinkler', name: '竹筒水车', buyPrice: 220, spriteKey: 'landmark_sprinkler', desc: '置于菜园中，每日清晨自动引水浇透周围 8 格农田！' },
  lantern: { id: 'lantern', name: '青石灯笼', buyPrice: 120, spriteKey: 'landmark_lantern', desc: '立于小院或桥头，入夜自动亮起温润暖光。' },
  fence: { id: 'fence', name: '翠竹篱笆', buyPrice: 12, spriteKey: 'icon_fence', desc: '雅致耐用的竹编篱笆，自由围出你的专属菜畦！' },
};

// Hearth Kitchen Recipes (农家灶台)
export const RECIPES = [
  {
    id: 'dish_radish_soup',
    name: '鲜笋萝卜老鸭汤',
    ingredients: { radish: 2, bamboo_shoot: 1 },
    sellPrice: 210,
    energy: 65,
    desc: '清润甘甜的江南头牌汤煲，喝一碗瞬间精神满满！',
    icon: 'dish_soup',
  },
  {
    id: 'dish_tomato_egg',
    name: '番茄炒土鸡蛋',
    ingredients: { tomato: 2, egg: 1 },
    sellPrice: 230,
    energy: 60,
    desc: '红亮诱人的国民家常菜，拌饭能吃两大碗。',
    icon: 'dish_tomato_egg',
  },
  {
    id: 'dish_scallion_fish',
    name: '葱油荷塘鲫鱼',
    ingredients: { crucian: 1, scallion: 2 },
    sellPrice: 265,
    energy: 72,
    desc: '热油泼出香葱焦香，鱼肉细嫩鲜美无比。',
    icon: 'dish_fish',
  },
  {
    id: 'dish_pumpkin_porridge',
    name: '金桂南瓜香米粥',
    ingredients: { pumpkin: 1, rice: 1 },
    sellPrice: 520,
    energy: 95,
    desc: '绵密香甜的秋日滋补粥，金黄透亮，价值不菲。',
    icon: 'dish_porridge',
  },
  {
    id: 'dish_longjing_tea',
    name: '明前龙井莲心茶',
    ingredients: { tea: 2, lotus_pod: 1 },
    sellPrice: 340,
    energy: 55,
    desc: '茶香清幽伴着荷韵回甘，茶客重金求购的雅品。',
    icon: 'dish_tea',
  },
  {
    id: 'dish_bokchoy_stir',
    name: '清炒翠玉小白菜',
    ingredients: { bokchoy: 2, scallion: 1 },
    sellPrice: 145,
    energy: 48,
    desc: '猛火快炒出锅，脆嫩爽口带着淡淡猪油香。',
    icon: 'dish_greens',
  },
];

export const QUALITY_INFO = [
  { tier: 0, name: '凡品', mult: 1.0, badge: '', color: '#f3ebd8' },
  { tier: 1, name: '银星', mult: 1.35, badge: '★', color: '#dce6f2' },
  { tier: 2, name: '金星', mult: 1.85, badge: '★★', color: '#ffd954' },
];

export const UPGRADES = [
  { id: 'copper_hoe', name: '精钢宽锄', price: 260, desc: '一次可翻垦前方 1×3 格沃土，开荒事半功倍！', icon: 'hoe_copper' },
  { id: 'copper_can', name: '红铜长嘴壶', price: 300, desc: '一次浇灌前方 1×3 格菜畦，蓄水量升至 48 次！', icon: 'can_copper' },
  { id: 'extra_chicken', name: '再添散养土鸡', price: 280, desc: '小院再添一只活泼母鸡，每日收获更多土鸡蛋！', icon: 'chicken_icon' },
  { id: 'scarecrow', name: '斗笠稻草人', price: 340, desc: '立于菜园正中守望丰收，全园作物金星率额外 +22%！', icon: 'prop_scarecrow' },
  { id: 'drying_tray', name: '院坝晒秋竹匾', price: 380, desc: '置放于小院门前晒红椒金玉米，所有作物售卖溢价 +12%！', icon: 'prop_tray' },
];

export const ORDER_TEMPLATES = [
  { npc: '茶铺林阿婆', crop: 'bokchoy', min: 3, max: 5, rewardMult: 1.6, text: '早市清汤面配几棵水嫩小白菜最妙，匀我几棵吧~' },
  { npc: '酒楼吴掌柜', crop: 'radish', min: 3, max: 5, rewardMult: 1.6, text: '今日炖老鸭汤急需脆甜白萝卜，小友可有多余？' },
  { npc: '木匠沈师傅', crop: 'scallion', min: 3, max: 6, rewardMult: 1.65, text: '老婆子要做葱油拌面，就缺自家园里现拔的香大葱！' },
  { npc: '书院柳先生', crop: 'gourd', min: 2, max: 4, rewardMult: 1.7, text: '瞧见你架上的青葫芦圆润喜人，买几个煮清汤兼做画稿！' },
  { npc: '点心铺芸娘', crop: 'strawberry', min: 3, max: 5, rewardMult: 1.7, text: '新研发的草莓桂花糕大受欢迎，想要最鲜甜的红草莓~' },
  { npc: '面馆老陈', crop: 'tomato', min: 3, max: 5, rewardMult: 1.65, text: '番茄鸡蛋打卤面卖脱销啦，来几斤熟透的小番茄！' },
  { npc: '画师子墨', crop: 'corn', min: 3, max: 5, rewardMult: 1.7, text: '檐下晒秋的甜玉米实在诱人，匀我几穗解解馋~' },
  { npc: '镇长周公', crop: 'pumpkin', min: 1, max: 3, rewardMult: 1.85, text: '村口丰收宴需几颗压轴金南瓜，价钱绝不亏待！' },
  { npc: '茶客陆羽生', crop: 'tea', min: 2, max: 4, rewardMult: 1.8, text: '久闻桃源小院明前茶清雅回甘，愿高价收购新采茶芽。' },
  { npc: '渔翁赵伯', crop: 'rice', min: 2, max: 4, rewardMult: 1.75, text: '新打的江南香稻熬粥最香，匀我几捆可好？' },
  { npc: '酒楼吴掌柜', crop: 'crucian', min: 1, max: 3, rewardMult: 1.75, text: '荷塘野生鲫鱼肉质最鲜，钓到了务必先紧着我呀！' },
  { npc: '茶铺林阿婆', crop: 'egg', min: 2, max: 3, rewardMult: 1.75, text: '烤蛋酥还是散养土鸡蛋最香，有新鲜的尽管送来！' },
];

export const GAME_MINUTES_PER_REAL_SEC = 6.5; // Relaxed, unhurried countryside pace
export const DAY_START_MIN = 6 * 60;          // 06:00
export const DAY_END_MIN = 24 * 60;           // 24:00
