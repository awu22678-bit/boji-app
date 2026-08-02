// 直接 import 浏览器端代码来测试 mockFoodAnalyze 的输出
// 浏览器是 ES module, 我们也用 ES module 来跑

// 复制 ai.js 里的关键部分 (避免依赖 settings/store)
const FOOD_MOCK = {
  'default': { name: '粗略估算', portion_g: 100, kcal: 200, protein_g: 10, carbs_g: 20, fat_g: 8, fiber_g: 2, confidence: 'low', notes: 'Mock 数据' },
  '鸡胸肉': { name: '鸡胸肉 (水煮)', portion_g: 100, kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0, confidence: 'high', notes: '鸡胸肉 100g, 去皮水煮' },
  '糙米': { name: '糙米饭', portion_g: 100, kcal: 112, protein_g: 2.6, carbs_g: 23, fat_g: 0.9, fiber_g: 1.8, confidence: 'high', notes: '糙米饭 100g' },
  '鸡蛋': { name: '鸡蛋 (水煮)', portion_g: 50, kcal: 78, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3, fiber_g: 0, confidence: 'high', notes: '水煮蛋 1 个 (约 50g)' },
  '苹果': { name: '苹果', portion_g: 100, kcal: 52, protein_g: 0.3, carbs_g: 14, fat_g: 0.2, fiber_g: 2.4, confidence: 'high', notes: '苹果 100g' },
  '燕麦': { name: '燕麦 (煮)', portion_g: 100, kcal: 71, protein_g: 2.5, carbs_g: 12, fat_g: 1.5, fiber_g: 1.7, confidence: 'high', notes: '燕麦粥 100g' },
};

function mockFoodAnalyze(text) {
  const gm = text.match(/(\d+(?:\.\d+)?)\s*(g|克|ml|毫升)/i);
  const pc = text.match(/(\d+(?:\.\d+)?)\s*(个|只|颗|粒|片|块|碗|杯|盘|份|条|根)/);
  const portion_g = gm ? +gm[1] : 0;
  const unitTxt = gm ? `${gm[1]}${gm[2].toLowerCase() === 'g' ? 'g' : gm[2]}` : (pc ? `${pc[1]} ${pc[2]}` : '');

  const UNIT_WEIGHTS = {
    '鸡蛋': 50, '鸡胸肉': 100, '鸡腿': 100, '牛肉': 100, '鱼': 150, '虾': 80, '豆腐': 100,
    '苹果': 200, '香蕉': 120, '米饭': 200, '糙米': 200, '面条': 200, '馒头': 80, '面包': 30,
    '燕麦': 30, '红薯': 200, '土豆': 200, '西兰花': 150, '牛奶': 250, '酸奶': 150,
  };
  const PIECE_UNIT = 1;
  const BOWL_UNIT = 250;
  const BLOCK_UNIT = 200;

  for (const [key, val] of Object.entries(FOOD_MOCK)) {
    if (key === 'default') continue;
    if (text.includes(key)) {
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
      const basePortion = val.portion_g || 100;
      const scale = actualPortion / basePortion;
      const shortName = val.name.replace(/\s*\(.*?\)\s*/g, '');
      const cooked = val.name.match(/\(([^)]+)\)/)?.[1] || '';
      const finalUnit = unitTxt || `${actualPortion}g`;
      const displayName = cooked ? `${shortName} (${cooked}) ${finalUnit}` : `${shortName} ${finalUnit}`;
      return {
        name: displayName, portion_g: actualPortion,
        kcal: Math.round(val.kcal * scale),
        protein_g: +(val.protein_g * scale).toFixed(1),
        carbs_g: +(val.carbs_g * scale).toFixed(1),
        fat_g: +(val.fat_g * scale).toFixed(1),
        fiber_g: +(val.fiber_g * scale).toFixed(1),
        notes: `${val.notes} · ${actualPortion}g`,
      };
    }
  }
  const base = FOOD_MOCK.default;
  const scale = (portion_g || 100) / 100;
  return {
    name: text.slice(0, 20),
    portion_g: portion_g || 100,
    kcal: Math.round(base.kcal * scale),
    protein_g: +(base.protein_g * scale).toFixed(1),
    carbs_g: +(base.carbs_g * scale).toFixed(1),
    fat_g: +(base.fat_g * scale).toFixed(1),
    fiber_g: +(base.fiber_g * scale).toFixed(1),
    notes: 'Mock 估算',
  };
}

// ===== 测试 =====
const cases = [
  '鸡胸肉 200g',
  '糙米 150g',
  '鸡蛋 2 个',
  '苹果 1 个',
  '燕麦粥 1 碗',
  '牛奶 250ml',
  '未知食物 100g',  // 测默认匹配
];

console.log('═'.repeat(70));
for (const t of cases) {
  const r = mockFoodAnalyze(t);
  console.log(`\n📝 输入: "${t}"`);
  console.log(`   ✅ 名字: ${r.name}`);
  console.log(`   ✅ 份量: ${r.portion_g}g`);
  console.log(`   ✅ 热量: ${r.kcal} kcal · 蛋白 ${r.protein_g}g · 碳水 ${r.carbs_g}g · 脂肪 ${r.fat_g}g · 纤维 ${r.fiber_g}g`);
  console.log(`   ℹ️  备注: ${r.notes}`);
}
console.log('\n' + '═'.repeat(70));

// ===== 断言验证 =====
console.log('\n\n🔍 断言验证 (份量保留在名字里):');
const tests = [
  { input: '鸡胸肉 200g',     expectNameIncludes: '200g' },
  { input: '糙米 150g',       expectNameIncludes: '150g' },
  { input: '鸡蛋 2 个',       expectNameIncludes: '2 个' },
  { input: '苹果 1 个',       expectNameIncludes: '1 个' },
  { input: '燕麦粥 1 碗',     expectNameIncludes: '1 碗' },
  { input: '牛奶 250ml',      expectNameIncludes: '250ml' },
];

let pass = 0, fail = 0;
for (const t of tests) {
  const r = mockFoodAnalyze(t.input);
  const ok = r.name.includes(t.expectNameIncludes);
  console.log(`  ${ok ? '✅' : '❌'} "${t.input}" → "${r.name}" (期望含 "${t.expectNameIncludes}")`);
  ok ? pass++ : fail++;
}
console.log(`\n${pass} 通过, ${fail} 失败`);
process.exit(fail > 0 ? 1 : 0);