// views/plan.js - 5+2 循环 + 目标宏量 + 本周训练
import { getState, save, cycleType, setCycleAnchor, todayKey } from '../store.js';
import { fmtDate, fmtWeekday, html, toast } from '../utils.js';
import { icon } from '../icons.js';

export function render(root) {
  const s = getState();
  const t = todayKey();
  const anchor = s.settings.cycleAnchor || t;
  const todayType = cycleType(t);

  root.innerHTML = `
    <div class="hero-card">
      <div class="ring"></div>
      <div class="header-line">
        <div>
          <div class="title">5 + 2 碳水循环</div>
          <div style="font-size:18px;font-weight:700;margin-top:2px">今日 · ${todayType === 'high' ? '高碳日 · 肌肥' : '低碳日 · 减脂'}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px">5 天低碳 · 2 天高碳 · 锚定日 ${html(anchor)}</div>
        </div>
        <span class="badge ${todayType === 'high' ? 'high' : 'low'}"><span class="dot"></span>${todayType === 'high' ? '高碳' : '低碳'}</span>
      </div>
      <div class="row">
        <button class="primary" id="anchorBtn">${icon('anchor', 16)} 锚定今天为第 1 天</button>
        <button id="resetT" class="ghost">${icon('refresh', 16)} 恢复默认</button>
      </div>
    </div>

    <div class="section-title"><span>本周循环</span></div>
    <div class="card">
      <div class="cycle-grid" id="cycleGrid"></div>
    </div>

    <div class="section-title"><span>未来 14 天预览</span></div>
    <div class="card">
      <div class="cycle-grid" id="cyclePreview" style="grid-template-columns:repeat(7,1fr);"></div>
    </div>

    <div class="section-title"><span>每日目标宏量</span></div>
    <div class="card">
      <div class="field"><label>体重 (kg) · 用于参考</label><input id="bw" type="number" step="0.1" value="${s.targets.bodyWeightKg}"></div>
    </div>

    <div class="row" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="card" style="margin:0;border-color:rgba(147,197,253,0.35)">
        <div class="flex-between" style="margin-bottom:8px">
          <b style="color:#cfe4ff">低碳日</b>
          <span class="tag low">5 天每周</span>
        </div>
        <div class="muted" style="margin-bottom:10px">热量目标 1600 · 减脂期</div>
        ${macroInputs('low')}
      </div>
      <div class="card" style="margin:0;border-color:rgba(251,191,36,0.35)">
        <div class="flex-between" style="margin-bottom:8px">
          <b style="color:#ffe6b3">高碳日</b>
          <span class="tag high">2 天每周</span>
        </div>
        <div class="muted" style="margin-bottom:10px">热量目标 2300 · 肌肥日</div>
        ${macroInputs('high')}
      </div>
    </div>

    <div class="card" style="margin-top:10px">
      <button class="primary" id="saveBtn" style="width:100%">${icon('check', 16)} 保存修改</button>
    </div>

    <div class="section-title"><span>本周训练参考</span></div>
    <div class="card" id="weekRef"></div>
  `;

  // 7 天循环
  const grid = root.querySelector('#cycleGrid');
  const start = new Date(anchor + 'T00:00:00');
  for (let i = 0; i < 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const dk = fmtDate(d);
    const type = i <= 4 ? 'low' : 'high';
    const isToday = dk === t;
    const div = document.createElement('div');
    div.className = `cycle-cell ${type} ${isToday ? 'today' : ''}`;
    div.innerHTML = `<div class="d">周${fmtWeekday(d)}</div><div class="sub">${type==='low' ? '低碳' : '高碳'}</div>`;
    grid.appendChild(div);
  }

  // 14 天预览
  const preview = root.querySelector('#cyclePreview');
  const todayD = new Date(t + 'T00:00:00');
  const start2 = (() => {
    if (!anchor) return todayD;
    const a = new Date(anchor + 'T00:00:00');
    const diff = Math.floor((todayD - a) / 86400000);
    const offset = diff - (diff % 7);
    const r = new Date(a); r.setDate(a.getDate() + offset);
    return r;
  })();
  for (let i = 0; i < 14; i++) {
    const d = new Date(start2); d.setDate(start2.getDate() + i);
    const dk = fmtDate(d);
    const idx = (i % 7);
    const type = idx <= 4 ? 'low' : 'high';
    const isToday = dk === t;
    const cell = document.createElement('div');
    cell.className = `cycle-cell ${type} ${isToday ? 'today' : ''}`;
    cell.innerHTML = `<div class="d">${d.getMonth()+1}/${d.getDate()}</div><div class="sub">${type==='low' ? '低碳' : '高碳'}</div>`;
    preview.appendChild(cell);
  }

  // 本周训练参考
  const weekRef = [
    ['周一', '上肢推 · 胸肩三头', '平板卧推 · 上斜哑铃 · 推举 · 夹胸 · 三头下压'],
    ['周二', '下肢 + HIIT', '深蹲 · 罗马尼亚硬拉 · 弓步 · 提踵 · 8 组 30s 冲刺'],
    ['周三', '腰腹核心 · 高碳', '悬垂举腿 · 卷腹 · 平板 · Deadbug · 侧平板'],
    ['周四', '主动恢复', '散步 · 拉伸 · 泡沫轴 · 拉伸横膈膜'],
    ['周五', '上肢拉 · 背', '引体 · 划船 · 高位下拉 · 二头弯举 · 面拉'],
    ['周六', '全身 + LISS 40 分钟', '硬拉 · 卧推 · 高翻 · 6-8% 坡度走 40 分钟'],
    ['周日', '完全休息', '睡眠 7.5 - 8 小时 · NEAT 步数增加'],
  ];
  const w = root.querySelector('#weekRef');
  weekRef.forEach(([d, name, acts]) => {
    const row = document.createElement('div');
    row.className = 'list-item';
    row.style.flexDirection = 'column'; row.style.alignItems = 'stretch'; row.style.gap = '6px';
    row.innerHTML = `
      <div class="flex-between">
        <div style="display:flex;gap:10px;align-items:center">
          <div style="width:32px;height:32px;border-radius:8px;background:rgba(94,234,212,0.12);color:var(--accent);display:flex;align-items:center;justify-content:center">${icon('dumbbell', 16)}</div>
          <div>
            <div style="font-weight:600">${html(d)} · ${html(name)}</div>
            <div class="muted" style="margin-top:2px">${html(acts)}</div>
          </div>
        </div>
        <span class="tag train">训练</span>
      </div>
    `;
    w.appendChild(row);
  });

  // 事件
  root.querySelector('#anchorBtn').onclick = () => {
    setCycleAnchor(todayKey());
    toast('已锚定今天为循环第 1 天', 'ok');
    render(root);
  };
  root.querySelector('#resetT').onclick = () => {
    if (!confirm('恢复低碳/高碳默认目标?')) return;
    s.targets.low = { kcal: 1600, protein: 135, carbs: 110, fat: 62, fiber: 28 };
    s.targets.high = { kcal: 2300, protein: 130, carbs: 320, fat: 55, fiber: 30 };
    save();
    toast('已恢复默认目标', 'ok');
    render(root);
  };
  root.querySelector('#saveBtn').onclick = () => {
    s.targets.bodyWeightKg = +root.querySelector('#bw').value || 62.7;
    ['low','high'].forEach(k => {
      ['kcal','protein','carbs','fat','fiber'].forEach(m => {
        const v = +root.querySelector(`#${k}_${m}`).value;
        if (!isNaN(v)) s.targets[k][m] = v;
      });
    });
    save();
    root.querySelector('#saveBtn').innerHTML = `${icon('check', 16)} 已保存`;
    toast('目标已保存', 'ok');
    setTimeout(() => { root.querySelector('#saveBtn').innerHTML = `${icon('check', 16)} 保存修改`; }, 1500);
  };
}

/* 计划页无体重记录区, 全部操作由 store.subscribe 触发的 update 完成. 占位保持与其他 view 一致. */
export function update(root) { /* no-op */ }

function macroInputs(prefix) {
  const labels = { kcal: '热量 (千卡)', protein: '蛋白质 (克)', carbs: '碳水 (克)', fat: '脂肪 (克)', fiber: '纤维 (克)' };
  return Object.keys(labels).map(k => `
    <div class="field">
      <label>${labels[k]}</label>
      <input id="${prefix}_${k}" type="number" step="1" value="${getState().targets[prefix][k]}">
    </div>
  `).join('');
}
