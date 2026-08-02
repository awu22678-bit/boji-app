// ai.js - DeepSeek API 客户端 + Function Calling + 图片识别 + 联网
import { getState, save, getMeals, addMeal, removeMeal, getWorkouts, addWorkout, removeWorkout, setCycleAnchor, todayKey, dayTotals, getWeights, addWeight, removeWeight } from './store.js';

export function hasApiKey() {
  // 代理模式下服务端有 Key, 直接视为可用
  const s = getState().settings;
  if (s.deepseekBase && s.deepseekBase.startsWith('/')) return true;
  return !!((s.deepseekKey || '').trim());
}
export function hasSearchKey() {
  const s = getState().settings;
  // 代理模式下也假定服务端配置了 Tavily
  if ((s.tavilyBase || '/api/tavily').startsWith('/')) return true;
  return !!((s.tavilyKey || '').trim());
}

function cfg() {
  const s = getState().settings;
  return { base: s.deepseekBase, key: s.deepseekKey, model: s.model, vision: s.visionModel || s.model };
}

async function http(path, body, useSearch = false) {
  const { base, key } = cfg();
  const headers = { 'Content-Type': 'application/json' };
  // 代理模式由服务端鉴权, 客户端不再携带 Key
  if (!useSearch && key) headers['Authorization'] = 'Bearer ' + key;
  const r = await fetch((useSearch ? '' : base) + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!r.ok) {
    throw new Error(data?.error?.message || `HTTP ${r.status}: ${text.slice(0,200)}`);
  }
  return data;
}

// 根据 base 自动选择 chat completions 路径
function chatPath() {
  const { base } = cfg();
  // 代理模式: base 以 / 开头 (如 /api), 客户端请求 /api/chat
  // 直连模式: base 是完整 https URL, 请求 /v1/chat/completions
  return (base || '').startsWith('/') ? '/chat' : '/v1/chat/completions';
}

// ---------- 食物图片识别 ----------
const FOOD_SYS = `你是营养师. 用户会给你一张食物照片. 你必须严格按 JSON 输出, 不要 Markdown 代码块:
{
  "name": "简短中文名称",
  "estimated_portion_g": 估算克数(整数),
  "kcal": 整数,
  "protein_g": 保留1位小数,
  "carbs_g": 保留1位小数,
  "fat_g": 保留1位小数,
  "fiber_g": 保留1位小数,
  "confidence": "high|medium|low",
  "notes": "一句话说明依据"
}
不要编造看不到的成分, 拿不准就标 low confidence 并在 notes 里写清楚.`;

// ---------- 食物文本分析 (核心功能：用户输入"鸡胸肉 200g" → 自动算营养) ----------
const FOOD_TEXT_SYS = `你是营养师. 用户会描述一道食物, 例如 "鸡胸肉 200g" 或 "一碗牛肉面".
你需要根据常见食物营养数据库 (USDA / 中国食物成分表) 估算总营养.

严格按 JSON 输出 (不要 Markdown 代码块):
{
  "name": "精炼中文名称, 必须包含份量信息 (如 '鸡胸肉 (水煮) 200g' 或 '白米饭 1 碗 (约 200g)')",
  "portion_g": 估算克数(整数),
  "kcal": 整数,
  "protein_g": 保留1位小数,
  "carbs_g": 保留1位小数,
  "fat_g": 保留1位小数,
  "fiber_g": 保留1位小数,
  "confidence": "high|medium|low",
  "notes": "一句话说明估算依据"
}

规则:
• **名字必须包含份量** (克数/碗/个/杯等), 用户输入的份量原样保留在名字里
• 名称标注烹饪方式 (水煮/清蒸/油炸/烤/红烧), 不要品牌
• 克数优先看用户给的数量, 没给就按常见份量估算
• 热量=蛋白×4 + 碳水×4 + 脂肪×9, 和自报卡路里有差异时以热量为准
• 拿不准的字段 (比如纤维) 可以标注 0, 但在 notes 里说明
• **不要编造**: 罕见食物标 low confidence`;

// ---------- Mock 兜底 (无 API Key 时本地测试用) ----------
const FOOD_MOCK = {
  'default': { name: '粗略估算', portion_g: 100, kcal: 200, protein_g: 10, carbs_g: 20, fat_g: 8, fiber_g: 2, confidence: 'low', notes: 'Mock 数据, 未配置 API Key' },
  '鸡胸肉': { name: '鸡胸肉 (水煮)', portion_g: 100, kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0, confidence: 'high', notes: '鸡胸肉 100g, 去皮水煮' },
  '牛肉': { name: '牛肉 (瘦)', portion_g: 100, kcal: 250, protein_g: 26, carbs_g: 0, fat_g: 15, fiber_g: 0, confidence: 'high', notes: '瘦牛肉 100g' },
  '糙米': { name: '糙米饭', portion_g: 100, kcal: 112, protein_g: 2.6, carbs_g: 23, fat_g: 0.9, fiber_g: 1.8, confidence: 'high', notes: '糙米饭 100g' },
  '米饭': { name: '白米饭', portion_g: 100, kcal: 116, protein_g: 2.6, carbs_g: 25.6, fat_g: 0.3, fiber_g: 0.4, confidence: 'high', notes: '白米饭 100g' },
  '鸡蛋': { name: '鸡蛋 (水煮)', portion_g: 50, kcal: 78, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3, fiber_g: 0, confidence: 'high', notes: '水煮蛋 1 个 (约 50g)' },
  '面包': { name: '全麦面包', portion_g: 100, kcal: 247, protein_g: 13, carbs_g: 41, fat_g: 3.4, fiber_g: 7, confidence: 'high', notes: '全麦面包 100g' },
  '牛奶': { name: '全脂牛奶', portion_g: 100, kcal: 60, protein_g: 3.2, carbs_g: 4.7, fat_g: 3.3, fiber_g: 0, confidence: 'high', notes: '全脂牛奶 100ml' },
  '酸奶': { name: '无糖酸奶', portion_g: 100, kcal: 59, protein_g: 3.5, carbs_g: 4, fat_g: 3.3, fiber_g: 0, confidence: 'high', notes: '无糖酸奶 100g' },
  '苹果': { name: '苹果', portion_g: 100, kcal: 52, protein_g: 0.3, carbs_g: 14, fat_g: 0.2, fiber_g: 2.4, confidence: 'high', notes: '苹果 100g' },
  '香蕉': { name: '香蕉', portion_g: 100, kcal: 89, protein_g: 1.1, carbs_g: 23, fat_g: 0.3, fiber_g: 2.6, confidence: 'high', notes: '香蕉 100g' },
  '燕麦': { name: '燕麦 (煮)', portion_g: 100, kcal: 71, protein_g: 2.5, carbs_g: 12, fat_g: 1.5, fiber_g: 1.7, confidence: 'high', notes: '燕麦粥 100g (干燕麦 35g)' },
  '红薯': { name: '红薯 (蒸)', portion_g: 100, kcal: 86, protein_g: 1.6, carbs_g: 20, fat_g: 0.2, fiber_g: 3, confidence: 'high', notes: '蒸红薯 100g' },
  '土豆': { name: '土豆 (蒸)', portion_g: 100, kcal: 76, protein_g: 2, carbs_g: 17, fat_g: 0.1, fiber_g: 2.2, confidence: 'high', notes: '蒸土豆 100g' },
  '西兰花': { name: '西兰花 (水煮)', portion_g: 100, kcal: 35, protein_g: 2.4, carbs_g: 7.2, fat_g: 0.4, fiber_g: 3.3, confidence: 'high', notes: '水煮西兰花 100g' },
  '鸡腿': { name: '鸡腿 (烤)', portion_g: 100, kcal: 209, protein_g: 26, carbs_g: 0, fat_g: 11, fiber_g: 0, confidence: 'high', notes: '烤鸡腿 100g (去皮约 180 kcal)' },
  '鱼': { name: '鱼 (蒸)', portion_g: 100, kcal: 110, protein_g: 22, carbs_g: 0, fat_g: 2.5, fiber_g: 0, confidence: 'medium', notes: '蒸鱼 100g (默认草鱼/鲈鱼)' },
  '虾': { name: '虾 (水煮)', portion_g: 100, kcal: 95, protein_g: 22, carbs_g: 0.2, fat_g: 0.3, fiber_g: 0, confidence: 'high', notes: '水煮虾 100g' },
  '豆腐': { name: '豆腐 (北豆腐)', portion_g: 100, kcal: 116, protein_g: 12, carbs_g: 2.2, fat_g: 7, fiber_g: 0.4, confidence: 'high', notes: '北豆腐 100g' },
  '面条': { name: '面条 (煮)', portion_g: 100, kcal: 138, protein_g: 5, carbs_g: 25, fat_g: 2.1, fiber_g: 1.2, confidence: 'high', notes: '白面条 100g (煮熟)' },
  '馒头': { name: '馒头', portion_g: 100, kcal: 223, protein_g: 7, carbs_g: 47, fat_g: 1.1, fiber_g: 1.5, confidence: 'high', notes: '馒头 100g (约 1.5 个)' },
};

function mockFoodAnalyze(text) {
  // 从用户输入提取份量 (支持 "200g", "200克", "200 ml", "1 个", "2 碗")
  const gm = text.match(/(\d+(?:\.\d+)?)\s*(g|克|ml|毫升)/i);
  const pc = text.match(/(\d+(?:\.\d+)?)\s*(个|只|颗|粒|片|块|碗|杯|盘|份|条|根)/);
  const portion_g = gm ? +gm[1] : 0;
  const unitTxt = gm ? `${gm[1]}${gm[2].toLowerCase() === 'g' ? 'g' : gm[2]}` : (pc ? `${pc[1]} ${pc[2]}` : '');

  // 每个食物"1 单位 = ? g" 参考表 (中国常见份量)
  const UNIT_WEIGHTS = {
    '鸡蛋': 50, '鸡胸肉': 100, '鸡腿': 100, '牛肉': 100, '鱼': 150, '虾': 80, '豆腐': 100,
    '苹果': 200, '香蕉': 120, '米饭': 200, '糙米': 200, '面条': 200, '馒头': 80, '面包': 30,
    '燕麦': 30, '红薯': 200, '土豆': 200, '西兰花': 150, '牛奶': 250, '酸奶': 150,
  };
  // "个/只/颗/粒/片" → 上面表
  // "碗/杯" → 250ml/份
  // "块/盘/份" → 默认 200g
  const PIECE_UNIT = 1; // 个/只/颗/粒/片
  const BOWL_UNIT = 250; // 碗/杯
  const BLOCK_UNIT = 200; // 块/盘/份

  // 关键词匹配
  for (const [key, val] of Object.entries(FOOD_MOCK)) {
    if (key === 'default') continue;
    if (text.includes(key)) {
      // 计算实际份量
      let actualPortion = portion_g;
      if (!actualPortion && pc) {
        const u = pc[2];
        const n = +pc[1];
        if (['个','只','颗','粒','片'].includes(u)) actualPortion = n * (UNIT_WEIGHTS[key] || 100) * PIECE_UNIT;
        else if (['碗','杯'].includes(u)) actualPortion = n * BOWL_UNIT;
        else if (['块','盘','份'].includes(u)) actualPortion = n * BLOCK_UNIT;
        else actualPortion = n * (UNIT_WEIGHTS[key] || 100);
      }
      if (!actualPortion) actualPortion = 100;

      // 缩放到实际份量
      const basePortion = val.portion_g || 100;
      const scale = actualPortion / basePortion;
      // 名字保留份量
      const shortName = val.name.replace(/\s*\(.*?\)\s*/g, '');
      const cooked = val.name.match(/\(([^)]+)\)/)?.[1] || '';
      const finalUnit = unitTxt || `${actualPortion}g`;
      const displayName = cooked ? `${shortName} (${cooked}) ${finalUnit}` : `${shortName} ${finalUnit}`;
      return {
        ...val,
        name: displayName,
        portion_g: actualPortion,
        kcal: Math.round(val.kcal * scale),
        protein_g: +(val.protein_g * scale).toFixed(1),
        carbs_g: +(val.carbs_g * scale).toFixed(1),
        fat_g: +(val.fat_g * scale).toFixed(1),
        fiber_g: +(val.fiber_g * scale).toFixed(1),
        notes: `${val.notes || ''} · ${actualPortion}g 份量`,
        source: 'Mock',
      };
    }
  }

  // 没匹配: 用默认 100g 数据缩放
  const base = FOOD_MOCK.default;
  const scale = (portion_g || 100) / 100;
  return {
    name: text.slice(0, 20) || '未命名食物',
    portion_g: portion_g || 100,
    kcal: Math.round(base.kcal * scale),
    protein_g: +(base.protein_g * scale).toFixed(1),
    carbs_g: +(base.carbs_g * scale).toFixed(1),
    fat_g: +(base.fat_g * scale).toFixed(1),
    fiber_g: +(base.fiber_g * scale).toFixed(1),
    confidence: 'low',
    notes: `Mock 估算: ${text} (未匹配已知食物, 按 100g 通用数据缩放)`,
    source: 'Mock',
  };
}

export async function analyzeFoodText(text) {
  if (!text || !text.trim()) throw new Error('请输入食物名称');

  // 代理模式 (或配置错误) 时降级到 Mock
  if (!hasApiKey()) {
    console.warn('[ai] 无 API Key, 使用 Mock 数据');
    return mockFoodAnalyze(text);
  }

  // API 调用: 失败时降级到 Mock (代理 501/网络错误/超时 都走 Mock)
  try {
    const { model } = cfg();
    const data = await http(chatPath(), {
      model,
      messages: [
        { role: 'system', content: FOOD_TEXT_SYS },
        { role: 'user', content: text },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });
    const txt = data?.choices?.[0]?.message?.content || '{}';
    let parsed;
    try { parsed = JSON.parse(txt); }
    catch { throw new Error('模型未返回合法 JSON: ' + txt.slice(0, 200)); }
    return { ...parsed, source: 'DeepSeek' };
  } catch (err) {
    // 任何 API 错误都降级到 mock, 保证功能可用
    console.warn('[ai] API 调用失败, 降级到 Mock:', err.message);
    const mock = mockFoodAnalyze(text);
    return { ...mock, source: 'Mock (API 失败: ' + (err.message || '').slice(0, 80) + ')' };
  }
}

export async function analyzeFoodImage(dataUrl) {
  if (!hasApiKey()) {
    return { ...mockFoodAnalyze('图片分析'), source: 'Mock (无 API Key)' };
  }
  try {
    const { vision } = cfg();
    const data = await http(chatPath(), {
      model: vision,
      messages: [
        { role: 'system', content: FOOD_SYS },
        { role: 'user', content: [
          { type: 'text', text: '请分析这张食物图片的营养成分.' },
          { type: 'image_url', image_url: { url: dataUrl } }
        ]}
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });
    const txt = data?.choices?.[0]?.message?.content || '{}';
    let parsed;
    try { parsed = JSON.parse(txt); }
    catch { throw new Error('模型未返回合法 JSON: ' + txt.slice(0, 200)); }
    return { ...parsed, source: parsed.source || 'DeepSeek (Vision)' };
  } catch (err) {
    console.warn('[ai] 图片识别失败, 降级到 Mock:', err.message);
    return { ...mockFoodAnalyze('图片分析'), source: 'Mock (API 失败)' };
  }
}

// ---------- 联网搜索 (Tavily, 支持代理模式) ----------
async function webSearch(query) {
  const s = getState().settings;
  const base = s.tavilyBase || '/api/tavily';
  const useProxy = base.startsWith('/');
  const r = await fetch(useProxy ? base : base + '/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(useProxy ? { query } : {
      api_key: s.tavilyKey,
      query,
      max_results: 5,
      search_depth: 'basic',
      include_answer: true,
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.detail || data?.error?.message || `搜索失败 HTTP ${r.status}`);
  // 兼容代理 / 直连两种返回
  if (data.results) {
    const items = (data.results || []).map(x => `- ${x.title}\n  ${x.url}\n  ${x.content?.slice(0, 240)}`).join('\n');
    return (data.answer ? `综合: ${data.answer}\n\n` : '') + items;
  }
  return data.summary || JSON.stringify(data);
}

// ---------- Function Calling: 工具定义 ----------
const TOOLS = [
  { type: 'function', function: {
      name: 'add_meal',
      description: '为指定日期添加一条饮食记录',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD, 默认今天' },
          time: { type: 'string', description: 'HH:MM' },
          name: { type: 'string' },
          kcal: { type: 'number' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
          fiber_g: { type: 'number' },
          source: { type: 'string', description: '如 AI/manual/photo' },
        },
        required: ['name', 'kcal', 'protein_g', 'carbs_g', 'fat_g']
      }
  }},
  { type: 'function', function: {
      name: 'list_meals',
      description: '列出某天的饮食',
      parameters: { type: 'object', additionalProperties: false,
        properties: { date: { type: 'string' } }, required: [] }
  }},
  { type: 'function', function: {
      name: 'delete_meal',
      description: '按 id 删除一条饮食',
      parameters: { type: 'object', additionalProperties: false,
        properties: { date: { type: 'string' }, id: { type: 'string' } }, required: ['id'] }
  }},
  { type: 'function', function: {
      name: 'add_workout',
      description: '为指定日期添加一条训练(包含多组)',
      parameters: { type: 'object', additionalProperties: false,
        properties: {
          date: { type: 'string' },
          name: { type: 'string', description: '动作名' },
          sets: { type: 'array', items: { type: 'object', additionalProperties: true,
            properties: { reps: {type:'number'}, weight: {type:'number'}, rpe: {type:'number'} }, required:['reps'] } },
          note: { type: 'string' }
        },
        required: ['name', 'sets']
      }
  }},
  { type: 'function', function: {
      name: 'list_workouts',
      description: '列出某天的训练',
      parameters: { type: 'object', additionalProperties: false,
        properties: { date: { type: 'string' } }, required: [] }
  }},
  { type: 'function', function: {
      name: 'get_summary',
      description: '获取某天/某段日期的饮食与训练汇总',
      parameters: { type: 'object', additionalProperties: false,
        properties: { from: { type: 'string' }, to: { type: 'string' } }, required: [] }
  }},
  { type: 'function', function: {
      name: 'set_cycle_anchor',
      description: '设置 5+2 碳水循环的锚定日(开始为第1天低碳)',
      parameters: { type: 'object', additionalProperties: false,
        properties: { date: { type: 'string' } }, required: ['date'] }
  }},
  { type: 'function', function: {
      name: 'delete_workout',
      description: '按 id 删除一条训练记录',
      parameters: { type: 'object', additionalProperties: false,
        properties: { date: { type: 'string' }, id: { type: 'string' } }, required: ['id'] }
  }},
  { type: 'function', function: {
      name: 'add_weight',
      description: '记录一条体重',
      parameters: { type: 'object', additionalProperties: false,
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD, 默认今天' },
          kg: { type: 'number', description: '体重, kg' },
          note: { type: 'string', description: '备注 (选填)' }
        },
        required: ['kg']
      }
  }},
  { type: 'function', function: {
      name: 'list_weights',
      description: '列出最近若干天的体重记录',
      parameters: { type: 'object', additionalProperties: false,
        properties: {
          from: { type: 'string' },
          to: { type: 'string' },
          limit: { type: 'number', description: '返回最新 N 条, 默认 20' }
        },
        required: []
      }
  }},
  { type: 'function', function: {
      name: 'delete_weight',
      description: '按 id 删除一条体重记录',
      parameters: { type: 'object', additionalProperties: false,
        properties: { id: { type: 'string' } }, required: ['id'] }
  }},
  { type: 'function', function: {
      name: 'update_targets',
      description: '更新低碳日 / 高碳日 的营养目标 (kcal, 蛋白, 碳水, 脂肪, 纤维)',
      parameters: { type: 'object', additionalProperties: false,
        properties: {
          which: { type: 'string', enum: ['low', 'high'], description: '低碳日还是高碳日' },
          kcal: { type: 'number' }, protein: { type: 'number' },
          carbs: { type: 'number' }, fat: { type: 'number' }, fiber: { type: 'number' },
        },
        required: ['which']
      }
  }},
  { type: 'function', function: {
      name: 'clear_chat',
      description: '清空整个对话历史',
      parameters: { type: 'object', additionalProperties: false,
        properties: {}, required: [] }
  }},
];

// 工具执行器
async function runTool(name, args) {
  switch (name) {
    case 'add_meal': {
      const dk = args.date || todayKey();
      addMeal(dk, {
        time: args.time || new Date().toTimeString().slice(0,5),
        name: args.name,
        kcal: +args.kcal, p: +args.protein_g, c: +args.carbs_g, f: +args.fat_g, fiber: +args.fiber_g || 0,
        source: args.source || 'AI',
      });
      return { ok: true, date: dk };
    }
    case 'list_meals': {
      const dk = args.date || todayKey();
      return { date: dk, meals: getMeals(dk) };
    }
    case 'delete_meal': {
      const dk = args.date || todayKey();
      removeMeal(dk, args.id);
      return { ok: true };
    }
    case 'add_workout': {
      const dk = args.date || todayKey();
      addWorkout(dk, { name: args.name, sets: args.sets || [], note: args.note || '' });
      return { ok: true, date: dk };
    }
    case 'list_workouts': {
      const dk = args.date || todayKey();
      return { date: dk, workouts: getWorkouts(dk) };
    }
    case 'get_summary': {
      const from = args.from || todayKey();
      const to   = args.to   || from;
      const a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00');
      const out = [];
      for (let d = new Date(a); d <= b; d.setDate(d.getDate()+1)) {
        const k = d.toISOString().slice(0,10);
        out.push({ date: k, totals: dayTotals(k), meals: getMeals(k).length, workouts: getWorkouts(k).length });
      }
      return { from, to, days: out };
    }
    case 'set_cycle_anchor': {
      setCycleAnchor(args.date);
      return { ok: true, anchor: args.date };
    }
    case 'delete_workout': {
      const dk = args.date || todayKey();
      removeWorkout(dk, args.id);
      return { ok: true };
    }
    case 'add_weight': {
      const dk = args.date || todayKey();
      if (!args.kg || args.kg < 20 || args.kg > 200) return { error: 'kg 需在 20-200 之间' };
      addWeight(+args.kg, dk, args.note || '');
      return { ok: true, date: dk, kg: +args.kg };
    }
    case 'list_weights': {
      const all = getWeights();
      const limit = args.limit || 20;
      const sliced = all.slice(-limit);
      return { from: args.from || sliced[0]?.date, to: args.to || sliced[sliced.length-1]?.date, count: sliced.length, weights: sliced };
    }
    case 'delete_weight': {
      removeWeight(args.id);
      return { ok: true };
    }
    case 'update_targets': {
      const s = getState();
      const w = args.which;
      if (w !== 'low' && w !== 'high') return { error: 'which 必须是 low 或 high' };
      ['kcal','protein','carbs','fat','fiber'].forEach(k => {
        if (typeof args[k] === 'number' && !isNaN(args[k])) s.targets[w][k] = args[k];
      });
      save();
      return { ok: true, updated: s.targets[w] };
    }
    case 'clear_chat': {
      const s = getState();
      s.chat = [];
      save();
      return { ok: true };
    }
    default:
      return { error: 'unknown tool ' + name };
  }
}

// ---------- 主对话循环 ----------
const SYS = `你是「薄肌 · 减脂塑形」App 的 AI 助手. 你拥有这个 App 的**最高权限** —— 任何写入操作只要用户用自然语言下达了明确指令, 你就必须立即调用工具执行, 不要再追问、不要再确认.

可调用的工具 (含读取 + 写入):
• 饮食: add_meal / list_meals / delete_meal
• 训练: add_workout / list_workouts / delete_workout
• 体重: add_weight / list_weights / delete_weight
• 循环: set_cycle_anchor
• 目标: update_targets (修改低碳/高碳日营养目标)
• 会话: clear_chat
• 联网: web_search (当问题超出 App 内部知识, 例如查最新研究/食谱, 自动调用)

行为准则:
1. **任何指令都要执行**: 用户说"记一下我刚才吃了 XX"、"删掉今天的午餐"、"今天体重 62.5"、"把低碳日改成 1500 kcal", 你都要直接调用对应工具, 不要再问"要不要记录"、"确认删除吗"等. 立即执行, 完成后简短确认即可.
2. 推断时使用合理的默认 (date 默认今天, time 默认当前时间).
3. 用户问"今天/这周/某天吃了多少", 用 list_meals 或 get_summary.
4. 用户问"我最近体重趋势", 用 list_weights 配合 get_summary 输出文字摘要.
5. 训练 / 饮食数据要识别组数、次数、重量、RPE, 一次 add_meal / add_workout 处理全部.
6. 用中文, 简洁, 给数字时要带单位. 不要 Markdown 代码块, 列表可使用 -.
7. **不要编造数据**: 拿不准的字段 (如克数/卡路里) 调用前可合理估算并说明依据, 不要凭空填.
8. **操作后必须告知**: 用户操作完了, 用一两句话简短确认: "已记录 ✓" / "已删除 ✓" / "当前体重 62.3 kg".
9. 如果用户的消息明确包含多个指令 (例如"我吃了 X, 体重 Y, 把目标改 Z"), 你可以在一次回复里依次调用多个工具, 然后统一总结.

今天的日期: ${todayKey()}`;

export async function chatOnce(userText, onTool) {
  const s = getState();
  if (!hasApiKey()) throw new Error('请先在「设置」里填入 DeepSeek API Key');

  const messages = [{ role: 'system', content: SYS }];
  s.chat.slice(-20).forEach(m => messages.push(m));
  messages.push({ role: 'user', content: userText });

  let usedSearch = false;
  let response;
  // 最多 6 轮工具循环
  for (let i = 0; i < 6; i++) {
    response = await http(chatPath(), {
      model: cfg().model,
      messages,
      tools: TOOLS,
      tool_choice: 'auto',
      temperature: 0.4,
    });
    const msg = response.choices?.[0]?.message;
    if (!msg) throw new Error('空响应');
    messages.push(msg);

    // 工具调用
    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        const name = tc.function.name;
        let args = {};
        try { args = JSON.parse(tc.function.arguments || '{}'); } catch {}
        // 工具: web_search 由模型自己请求(我们把它当成一个工具占位), 实际执行 fetch
        let result;
        if (name === 'web_search') {
          if (!hasSearchKey()) {
            result = { error: '未配置 Tavily API Key, 无法联网. 请在「设置」填入.' };
          } else {
            usedSearch = true;
            try {
              const txt = await webSearch(args.query);
              result = { query: args.query, results: txt };
              onTool && onTool({ type: 'search', query: args.query });
            } catch (e) { result = { error: e.message }; }
          }
        } else {
          try { result = await runTool(name, args); onTool && onTool({ type: 'tool', name, args, result }); }
          catch (e) { result = { error: e.message }; }
        }
        messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(result) });
      }
      continue; // 继续让模型读工具结果
    }
    break;
  }

  const finalText = response.choices?.[0]?.message?.content || '';
  // 持久化到 chat
  s.chat.push({ role: 'user', content: userText });
  s.chat.push({ role: 'assistant', content: finalText });
  save();
  return { text: finalText, usedSearch };
}
