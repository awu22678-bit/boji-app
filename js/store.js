// store.js - 全局数据层 (localStorage)
const KEY = 'boji_app_v1';

const DEFAULT_STATE = {
  settings: {
    // 部署到公网时, 推荐使用代理模式: 留空 apiKey, 设置 apiBase = '/api'
    // 代理 Key 由服务端 (Cloudflare Worker / Vercel Function) 保管
    // 个人本机使用: 填 apiKey, apiBase 保持 https://api.deepseek.com
    deepseekKey: '',
    // '/api' = 走代理 (推荐); 'https://api.deepseek.com' = 直连
    deepseekBase: '/api',
    model: 'deepseek-chat',
    visionModel: 'deepseek-chat',
    tavilyKey: '',
    tavilyBase: '/api/tavily',
    cycleAnchor: null, // ISO date - 锚定 5+2 循环起始日
    theme: 'cream',     // 'cream' | 'dark'
  },
  targets: {
    // 来自 docx: 62.7 kg
    bodyWeightKg: 62.7,
    low: { kcal: 1600, protein: 135, carbs: 110, fat: 62, fiber: 28 },
    high: { kcal: 2300, protein: 130, carbs: 320, fat: 55, fiber: 30 },
  },
  meals: {},   // { 'YYYY-MM-DD': [ {id, time, name, kcal, p, c, f, fiber, source, imageDataUrl?} ] }
  workouts: {},// { 'YYYY-MM-DD': [ {id, name, sets:[{reps, weight, rpe?}], note} ] }
  weights: [], // [ {id, date, kg, note?} ]  时间序列, 同一日取最新
  chat: [],    // [{role, content, tool?}]
  history: [], // 历史 7+2 锚定快照
};

let state = null;
const subs = new Set();

export function load() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      state = JSON.parse(raw);
      // 合并默认值(新增字段时)
      state.settings = { ...DEFAULT_STATE.settings, ...(state.settings || {}) };
      state.targets  = { ...DEFAULT_STATE.targets,  ...(state.targets  || {}) };
      state.targets.low  = { ...DEFAULT_STATE.targets.low,  ...(state.targets.low  || {}) };
      state.targets.high = { ...DEFAULT_STATE.targets.high, ...(state.targets.high || {}) };
    } else {
      state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  } catch (e) {
    console.error('load state failed', e);
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
  return state;
}

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  subs.forEach(fn => { try { fn(state); } catch {} });
}

export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }

export function resetAll() {
  state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  save();
}

export function getState() { return state; }

// --- helpers ---
export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function uid() { return Math.random().toString(36).slice(2, 10); }

// 计算某一天是 low (低碳) 还是 high (高碳) 还是 rest
export function cycleType(dateKey) {
  const s = load();
  if (!s.settings.cycleAnchor) return null;
  const a = new Date(s.settings.cycleAnchor + 'T00:00:00');
  const d = new Date(dateKey + 'T00:00:00');
  const diff = Math.round((d - a) / 86400000);
  if (diff < 0) return null;
  const idx = diff % 7;
  // 5 天低碳 + 2 天高碳: 0..4 low, 5..6 high
  return idx <= 4 ? 'low' : 'high';
}

export function getTargets(dateKey) {
  const t = cycleType(dateKey);
  const s = load();
  if (t === 'high') return s.targets.high;
  if (t === 'low')  return s.targets.low;
  return s.targets.low; // 默认
}

export function getMeals(dateKey) {
  const s = load();
  return s.meals[dateKey] || [];
}
export function addMeal(dateKey, meal) {
  const s = load();
  s.meals[dateKey] = s.meals[dateKey] || [];
  s.meals[dateKey].push({ id: uid(), ...meal });
  save();
}
export function removeMeal(dateKey, id) {
  const s = load();
  s.meals[dateKey] = (s.meals[dateKey] || []).filter(m => m.id !== id);
  save();
}
export function updateMeal(dateKey, id, patch) {
  const s = load();
  const arr = s.meals[dateKey] || [];
  const i = arr.findIndex(m => m.id === id);
  if (i >= 0) { arr[i] = { ...arr[i], ...patch }; save(); }
}

export function getWorkouts(dateKey) {
  const s = load();
  return s.workouts[dateKey] || [];
}
export function addWorkout(dateKey, w) {
  const s = load();
  s.workouts[dateKey] = s.workouts[dateKey] || [];
  s.workouts[dateKey].push({ id: uid(), ...w });
  save();
}
export function removeWorkout(dateKey, id) {
  const s = load();
  s.workouts[dateKey] = (s.workouts[dateKey] || []).filter(w => w.id !== id);
  save();
}
export function updateWorkout(dateKey, id, patch) {
  const s = load();
  const arr = s.workouts[dateKey] || [];
  const i = arr.findIndex(w => w.id === id);
  if (i >= 0) { arr[i] = { ...arr[i], ...patch }; save(); }
}

/* ===== 体重记录 ===== */
export function getWeights() {
  const s = load();
  return (s.weights || []).slice().sort((a, b) => a.date.localeCompare(b.date));
}
export function getLatestWeight() {
  const arr = getWeights();
  return arr.length ? arr[arr.length - 1] : null;
}
export function addWeight(kg, dateKey = todayKey(), note = '') {
  const s = load();
  s.weights = s.weights || [];
  s.weights.push({ id: uid(), date: dateKey, kg: +kg, note });
  save();
}
export function removeWeight(id) {
  const s = load();
  s.weights = (s.weights || []).filter(w => w.id !== id);
  save();
}

export function dayTotals(dateKey) {
  const meals = getMeals(dateKey);
  const t = meals.reduce((acc, m) => {
    acc.kcal  += +m.kcal  || 0;
    acc.p     += +m.p     || 0;
    acc.c     += +m.c     || 0;
    acc.f     += +m.f     || 0;
    acc.fiber += +m.fiber || 0;
    return acc;
  }, { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 });
  return t;
}

export function setCycleAnchor(dateKey) {
  const s = load();
  s.settings.cycleAnchor = dateKey;
  save();
}

export function setTheme(theme) {
  const s = load();
  s.settings.theme = theme;
  save();
  applyTheme();
}

export function applyTheme() {
  const s = load();
  if (typeof document !== 'undefined') {
    const cls = 'theme-cream';
    document.body.classList.toggle(cls, s.settings.theme === 'cream');
    document.documentElement.classList.toggle(cls, s.settings.theme === 'cream');
  }
}

/* 时段判断: 早 06-10 · 午 11-14 · 加餐 15-17 · 晚 18-23 · 0-5 算早 */
export function slotOf(time = new Date().toTimeString().slice(0,5)) {
  const h = +time.split(':')[0];
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 15 && h < 18) return 'snack';
  return 'dinner';
}

export const SLOTS = [
  { key: 'morning', title: '早餐', sub: 'Morning', icon: 'morning' },
  { key: 'lunch',   title: '午餐', sub: 'Lunch',   icon: 'lunch' },
  { key: 'snack',   title: '加餐', sub: 'Snack',   icon: 'snack' },
  { key: 'dinner',  title: '晚餐', sub: 'Dinner',  icon: 'dinner' },
];
