// views/diet.js - 复刻图1: 早餐 / 午餐 / 加餐 / 晚餐 + 4 时段卡 + FAB
import { todayKey, getTargets, getMeals, addMeal, removeMeal, dayTotals, cycleType, SLOTS, slotOf, getWeights, addWeight, removeWeight, getLatestWeight } from '../store.js';
import { html, readImageAsDataURL, compressImage, toast } from '../utils.js';
import { analyzeFoodImage, analyzeFoodText, hasApiKey } from '../ai.js';
import { icon } from '../icons.js';

export function render(root) {
  const dk = todayKey();
  const type = cycleType(dk);
  const target = getTargets(dk);
  const meals = getMeals(dk);
  const tot = dayTotals(dk);

  // 桶按 slot 分
  const buckets = { morning: [], lunch: [], snack: [], dinner: [] };
  meals.forEach(m => { const s = m.slot || slotOf(m.time); buckets[s]?.push(m); });

  root.innerHTML = `
    <div class="hero-card">
      <div class="ring" id="kcalRing">
        <svg width="140" height="140" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r="58" fill="none" stroke="rgba(0,0,0,0.06)" stroke-width="14"/>
          <circle id="ringArc" cx="70" cy="70" r="58" fill="none" stroke="url(#grad)" stroke-width="14" stroke-linecap="round" stroke-dasharray="364" stroke-dashoffset="0"/>
          <defs>
            <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fb923c"/>
              <stop offset="100%" stop-color="#f97316"/>
            </linearGradient>
          </defs>
        </svg>
        <div class="ring-inner">
          <div class="v">${Math.round(tot.kcal)}</div>
          <div class="l">kcal</div>
        </div>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;min-width:0">
        <div class="muted" style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;font-weight:600">Daily Goal</div>
        <div style="font-size:22px;font-weight:700;margin-top:2px">${target.kcal} <span style="font-size:13px;color:var(--muted);font-weight:500">kcal</span></div>
        <div class="muted" style="margin-top:6px;font-size:12px">${type==='high' ? '高碳日 · 肌肥' : '低碳日 · 减脂'} · 已完成 ${Math.min(100, Math.round(tot.kcal/target.kcal*100))}%</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">
          <span data-macro="p" class="tag ok" style="padding:5px 10px;font-size:11px"><b class="m-cur">${Math.round(tot.p)}</b>g / ${target.protein}g · 蛋白</span>
          <span data-macro="c" class="tag ok" style="padding:5px 10px;font-size:11px"><b class="m-cur">${Math.round(tot.c)}</b>g / ${target.carbs}g · 碳水</span>
          <span data-macro="f" class="tag ok" style="padding:5px 10px;font-size:11px"><b class="m-cur">${Math.round(tot.f)}</b>g / ${target.fat}g · 脂肪</span>
          <span data-macro="fiber" class="tag ok" style="padding:5px 10px;font-size:11px"><b class="m-cur">${Math.round(tot.fiber)}</b>g / ${target.fiber}g · 纤维</span>
        </div>
      </div>
    </div>

    <div class="section-title"><span>Today · 今日餐食</span> <span class="accent">${meals.length} 条</span></div>

    <div id="slots">
      ${SLOTS.map(s => renderSlot(s, buckets[s.key])).join('')}
    </div>

    <div class="section-title"><span>体重趋势</span><span class="accent" id="bwLatestTag">--</span></div>
    <div class="card" id="bwChart"></div>

    <div class="card" style="margin-top:10px" id="bwLogCard">
      <div class="flex-between" style="margin-bottom:10px">
        <div style="display:flex;gap:10px;flex:1">
          <div class="field" style="flex:1">
            <label>日期</label>
            <input id="bw_date" type="date" value="${dk}">
          </div>
          <div class="field" style="flex:1">
            <label>体重 (kg)</label>
            <input id="bw_kg" type="number" step="0.1" placeholder="如 62.7" value="${getLatestWeight()?.kg || ''}">
          </div>
        </div>
      </div>
      <button id="bwAdd" class="primary" style="width:100%">${icon('plus', 16)} 记录体重</button>
      <div id="bwHistory" style="margin-top:12px"></div>
    </div>

    <button class="fab" id="fab" title="拍照识别食物">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg>
    </button>
    <input type="file" id="imgFile" accept="image/*" style="display:none">
    <div id="imgPreview"></div>
  `;

  // 饼环动画
  const pct = target.kcal > 0 ? Math.min(1, tot.kcal / target.kcal) : 0;
  const arc = root.querySelector('#ringArc');
  const C = 2 * Math.PI * 58;
  arc.setAttribute('stroke-dasharray', C);
  arc.setAttribute('stroke-dashoffset', C * (1 - pct));

  // 渲染每个 slot 的餐食行 + 添加/删除
  SLOTS.forEach((s) => {
    const card = root.querySelector(`[data-slot="${s.key}"]`);
    if (!card) return;
    card.querySelector('.slot-add').onclick = () => openManualModal(root, s.key);
    card.querySelectorAll('.meal-row .delete').forEach(b => {
      b.onclick = () => { removeMeal(dk, b.dataset.id); toast('已删除餐食', 'ok'); };
    });
  });

  // 体重记录
  paintWeightLog(root);
  const bwAddBtn = root.querySelector('#bwAdd');
  if (bwAddBtn) {
    bwAddBtn.onclick = () => {
      const dateInp = root.querySelector('#bw_date');
      const kgInp = root.querySelector('#bw_kg');
      const date = (dateInp?.value || '').trim() || todayKey();
      const kg = +(kgInp?.value || 0);
      if (!kg || kg < 20 || kg > 200) { toast('请输入合理的体重 (20-200 kg)', 'warn', 2200); return; }
      addWeight(kg, date);
      toast(`已记录 ${date} ${kg} kg`, 'ok');
      paintWeightLog(root);
      paintWeightChart(root);
      kgInp.value = kg;
    };
  }

  // FAB 拍照识别
  root.querySelector('#fab').onclick = () => {
    const inp = root.querySelector('#imgFile');
    inp.click();
    toast('请选择食物图片', 'info', 1500);
  };
  root.querySelector('#imgFile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const dataUrl = await readImageAsDataURL(f);
    const compressed = await compressImage(dataUrl);
    const prev = root.querySelector('#imgPreview');
    prev.innerHTML = `<div class="callout" style="margin-top:10px">${icon('sparkle', 16)} <div>正在识别 · 请稍候</div></div>`;
    if (!hasApiKey()) {
      prev.innerHTML = `<div class="callout" style="margin-top:10px;color:var(--danger)">${icon('x', 16)} 请先在「设置」里填入 DeepSeek API Key</div>`;
      return;
    }
    try {
      const r = await analyzeFoodImage(compressed);
      openManualModal(root, slotOf(), {
        name: r.name || '未命名食物',
        kcal: r.kcal, p: r.protein_g, c: r.carbs_g, f: r.fat_g, fiber: r.fiber_g,
        source: 'DeepSeek 视觉',
        imageDataUrl: compressed,
      });
    } catch (err) {
      prev.innerHTML = `<div class="callout" style="margin-top:10px;color:var(--danger)">${icon('x', 16)} 识别失败: ${html(err.message)}</div>`;
    }
    e.target.value = '';
  };

  // 体重图表
  paintWeightChart(root);
  // 体重记录历史
  paintWeightLog(root);
}

/* 局部刷新 - 不破坏当前 focus 和正在编辑的内容 */
export function update(root) {
  const dk = todayKey();
  const meals = getMeals(dk);
  const tot = dayTotals(dk);
  const target = getTargets(dk);
  const type = cycleType(dk);

  // 饼环数字
  const ring = root.querySelector('.ring-inner .v');
  if (ring) ring.textContent = Math.round(tot.kcal);
  // 饼环进度
  const arc = root.querySelector('#ringArc');
  if (arc) {
    const C = 2 * Math.PI * 58;
    const pct = target.kcal > 0 ? Math.min(1, tot.kcal / target.kcal) : 0;
    arc.setAttribute('stroke-dashoffset', C * (1 - pct));
  }
  // 进度文字
  const goalLine = root.querySelector('.goal-line') || root.querySelector('[class*="Daily"]');
  // 完成百分比
  const pctLabel = root.querySelector('#pctLabel');
  if (pctLabel) pctLabel.textContent = Math.round((tot.kcal / target.kcal) * 100);
  // chip 显示 - 找 macro-chip
  root.querySelectorAll('[data-macro]').forEach(chip => {
    const k = chip.dataset.macro;
    const cur = ({ kcal: tot.kcal, p: tot.p, c: tot.c, f: tot.f, fiber: tot.fiber })[k];
    const tgt = ({ kcal: target.kcal, p: target.protein, c: target.carbs, f: target.fat, fiber: target.fiber })[k];
    const unit = k === 'kcal' ? '' : 'g';
    chip.querySelector('.m-cur').textContent = Math.round(cur) + unit;
  });

  // 4 个 slot 区域重渲染 (因为是列表数据, 整块重建更简单且不影响外部 input)
  const buckets = { morning: [], lunch: [], snack: [], dinner: [] };
  meals.forEach(m => { const s = m.slot || slotOf(m.time); buckets[s]?.push(m); });
  SLOTS.forEach(s => {
    const card = root.querySelector(`[data-slot="${s.key}"]`);
    if (!card) return;
    const items = buckets[s.key];
    const list = card.querySelector('.slot-items');
    if (list) {
      list.innerHTML = items.length
        ? items.map(m => `
          <div class="meal-row">
            ${m.imageDataUrl
              ? `<img class="thumb" src="${m.imageDataUrl}">`
              : `<div class="thumb" style="display:flex;align-items:center;justify-content:center;color:var(--accent);background:rgba(251,146,60,0.12)">${icon('food', 18)}</div>`}
            <div class="info">
              <div class="name">${html(m.name)}</div>
              <div class="meta">${html(m.time || '')} · 蛋白 ${Math.round(m.p)}g · 碳水 ${Math.round(m.c)}g</div>
            </div>
            <span class="kcal-pill">${Math.round(m.kcal)} kcal</span>
            <button class="delete" data-id="${m.id}" title="删除">${icon('x', 14)}</button>
          </div>`).join('')
        : `<div class="empty-slot">点击 + 按钮添加</div>`;
    }
    // 顶部 kcal 数字
    const sum = items.reduce((a, m) => a + (+m.kcal || 0), 0);
    const sumEl = card.querySelector('.slot-sum');
    if (sumEl) sumEl.textContent = `${Math.round(sum)} kcal`;
    // 重新绑定删除
    list?.querySelectorAll('.delete').forEach(b => {
      b.onclick = () => { removeMeal(dk, b.dataset.id); toast('已删除餐食', 'ok'); };
    });
  });

  // 体重图表
  paintWeightChart(root);
}

function macroChip(label, cur, tgt, kpiKey, unit) {
  const pct = tgt > 0 ? Math.min(150, Math.round(cur / tgt * 100)) : 0;
  const cls = pct > 105 ? 'tag high' : (pct > 130 ? 'tag danger' : 'tag ok');
  return `<span class="${cls}" style="padding:5px 10px;font-size:11px"><b>${Math.round(cur)}</b>${unit} / ${tgt}${unit} · ${label}</span>`;
}

function renderSlot(s, items) {
  const sum = items.reduce((a, m) => a + (+m.kcal || 0), 0);
  const itemsHtml = items.length
    ? items.map(m => `
      <div class="meal-row">
        ${m.imageDataUrl
          ? `<img class="thumb" src="${m.imageDataUrl}">`
          : `<div class="thumb" style="display:flex;align-items:center;justify-content:center;color:var(--accent);background:rgba(251,146,60,0.12)">${icon('food', 18)}</div>`}
        <div class="info">
          <div class="name">${html(m.name)}</div>
          <div class="meta">${html(m.time || '')} · 蛋白 ${Math.round(m.p)}g · 碳水 ${Math.round(m.c)}g</div>
        </div>
        <span class="kcal-pill">${Math.round(m.kcal)} kcal</span>
        <button class="delete" data-id="${m.id}" title="删除">${icon('x', 14)}</button>
      </div>`).join('')
    : `<div class="empty-slot">点击 + 按钮添加</div>`;
  return `
    <div class="slot-card ${s.key}" data-slot="${s.key}">
      <div class="slot-head">
        <div class="slot-title-group">
          <div class="slot-icon-bg">${icon(s.icon, 18)}</div>
          <div>
            <div class="slot-title">${s.title}</div>
            <div class="slot-sub">${s.sub}</div>
          </div>
        </div>
        <div class="slot-kcal"><span class="slot-sum">${sum}</span> kcal</div>
      </div>
      <div class="slot-items">${itemsHtml}</div>
      <div class="slot-add">${icon('plus', 14)} 添加</div>
    </div>
  `;
}

function openManualModal(root, slotKey, prefill = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  const inferredSlot = prefill.source ? slotKey : slotKey;
  bg.innerHTML = `
    <div class="modal">
      <div class="grab"></div>
      <h3>${icon('food', 18)} 添加饮食</h3>
      ${prefill.imageDataUrl ? `<img src="${prefill.imageDataUrl}" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;margin-bottom:12px">` : ''}

      <!-- 食物名称 + AI 按钮 -->
      <div class="field">
        <label>食物名称</label>
        <input id="m_name" placeholder="如 鸡胸肉 200g · 牛肉面 · 燕麦粥 1 碗" value="${html(prefill.name||'')}">
      </div>

      <!-- 🤖 AI 智能计算 醒目卡片 -->
      <button id="ai_fill" class="ai-fill-btn" type="button">
        <span class="ai-spark">${icon('sparkle', 18)}</span>
        <span class="ai-fill-text">
          <span class="ai-fill-title">AI 智能计算</span>
          <span class="ai-fill-sub">输入名称后点此, 自动算出热量/蛋白/碳水/脂肪/纤维</span>
        </span>
        <span class="ai-fill-arrow">→</span>
      </button>
      <div id="ai_status" class="ai-status" style="display:none"></div>

      <div class="row">
        <div class="field"><label>用餐时间</label><input id="m_time" type="time" value="${new Date().toTimeString().slice(0,5)}"></div>
        <div class="field"><label>归类到</label>
          <select id="m_slot">
            <option value="morning">早餐</option>
            <option value="lunch">午餐</option>
            <option value="snack">加餐</option>
            <option value="dinner">晚餐</option>
          </select>
        </div>
      </div>
      <div class="row">
        <div class="field"><label>热量 (千卡)</label><input id="m_kcal" type="number" value="${prefill.kcal||0}"></div>
        <div class="field"><label>蛋白质 (克)</label><input id="m_p" type="number" value="${prefill.p||0}"></div>
      </div>
      <div class="row">
        <div class="field"><label>碳水 (克)</label><input id="m_c" type="number" value="${prefill.c||0}"></div>
        <div class="field"><label>脂肪 (克)</label><input id="m_f" type="number" value="${prefill.f||0}"></div>
      </div>
      <div class="field"><label>膳食纤维 (克)</label><input id="m_fiber" type="number" value="${prefill.fiber||0}"></div>
      ${prefill.source ? `<div class="callout">${icon('sparkle', 16)} <div>数据来源: ${html(prefill.source)}${prefill.notes ? ' · ' + html(prefill.notes) : ''}</div></div>` : ''}
      <div class="row" style="margin-top:16px">
        <button id="cancel">${icon('x', 16)} 取消</button>
        <button class="primary" id="save">${icon('check', 16)} 保存</button>
      </div>
    </div>
  `;
  document.body.appendChild(bg);
  bg.querySelector('#m_slot').value = inferredSlot;
  bg.querySelector('#cancel').onclick = () => { bg.remove(); toast('已取消', 'warn'); };

  // 🤖 AI 填充逻辑
  const aiBtn = bg.querySelector('#ai_fill');
  const aiStatus = bg.querySelector('#ai_status');
  aiBtn.onclick = async () => {
    const name = bg.querySelector('#m_name').value.trim();
    if (!name) {
      toast('先在上方输入食物名称', 'warn', 2000);
      bg.querySelector('#m_name').focus();
      return;
    }
    aiBtn.disabled = true;
    aiBtn.classList.add('loading');
    aiStatus.style.display = 'flex';
    aiStatus.className = 'ai-status loading';
    aiStatus.innerHTML = `${icon('sparkle', 14)} <span>AI 正在分析中...</span>`;
    try {
      const r = await analyzeFoodText(name);
      // 填入数据
      bg.querySelector('#m_name').value = r.name || name;
      bg.querySelector('#m_kcal').value = Math.round(r.kcal || 0);
      bg.querySelector('#m_p').value    = +(r.protein_g || 0).toFixed(1);
      bg.querySelector('#m_c').value    = +(r.carbs_g || 0).toFixed(1);
      bg.querySelector('#m_f').value    = +(r.fat_g || 0).toFixed(1);
      bg.querySelector('#m_fiber').value = +(r.fiber_g || 0).toFixed(1);
      // 状态条
      const badge = r.confidence === 'high' ? 'ok' : r.confidence === 'medium' ? 'warn' : 'err';
      const conf = r.confidence === 'high' ? '高' : r.confidence === 'medium' ? '中' : '低';
      aiStatus.className = `ai-status success`;
      aiStatus.innerHTML = `
        ${icon('check', 14)}
        <div style="flex:1">
          <div style="font-weight:600">已自动填充 · ${r.kcal} kcal · 置信度 <span class="tag ${badge}" style="padding:2px 6px;font-size:10px">${conf}</span></div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px">${html(r.notes || '')}</div>
        </div>
      `;
      toast('AI 自动填充完成', 'ok');
    } catch (e) {
      aiStatus.className = 'ai-status error';
      aiStatus.innerHTML = `${icon('x', 14)} <span>调用失败: ${html(e.message)}</span>`;
      toast('AI 计算失败', 'err', 2500);
    } finally {
      aiBtn.disabled = false;
      aiBtn.classList.remove('loading');
    }
  };

  // 输入框实时变化: 已有 AI 数据时, 提示"修改名称后再次点击 AI 重新计算"
  const nameInput = bg.querySelector('#m_name');
  nameInput.addEventListener('input', () => {
    const hasData = +bg.querySelector('#m_kcal').value > 0;
    if (hasData) {
      aiStatus.style.display = 'flex';
      aiStatus.className = 'ai-status hint';
      aiStatus.innerHTML = `${icon('sparkle', 14)} <span>名称已修改, 点击 AI 按钮可重新计算</span>`;
    }
  });

  bg.querySelector('#save').onclick = () => {
    const name = bg.querySelector('#m_name').value.trim() || '未命名';
    const time = bg.querySelector('#m_time').value;
    const slot = bg.querySelector('#m_slot').value;
    addMeal(todayKey(), {
      time,
      slot,
      name,
      kcal: +bg.querySelector('#m_kcal').value || 0,
      p: +bg.querySelector('#m_p').value || 0,
      c: +bg.querySelector('#m_c').value || 0,
      f: +bg.querySelector('#m_f').value || 0,
      fiber: +bg.querySelector('#m_fiber').value || 0,
      source: prefill.source || '手工',
      imageDataUrl: prefill.imageDataUrl || null,
    });
    bg.remove();
    toast(`已保存 ${name}`, 'ok');
    update(root);
  };
}

function paintWeightChart(root) {
  const data = getWeights();
  const card = root.querySelector('#bwChart');
  const tag = root.querySelector('#bwLatestTag');
  if (!data.length) {
    if (tag) tag.textContent = '未记录';
    card.innerHTML = `<div class="muted" style="padding:24px 8px;text-align:center">还没有体重记录 · 前往「计划」页添加</div>`;
    return;
  }
  if (tag) tag.textContent = `${data[data.length-1].kg} kg`;
  // 简单的 SVG 折线图
  const W = 320, H = 140, P = 24;
  const xs = data.map((_, i) => i);
  const ys = data.map(d => d.kg);
  const minY = Math.min(...ys) - 0.5;
  const maxY = Math.max(...ys) + 0.5;
  const x = (i) => P + (i / Math.max(1, xs.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - ((v - minY) / (maxY - minY)) * (H - 2 * P);
  const pts = data.map((d, i) => `${x(i)},${y(d.kg)}`).join(' ');
  const fillPts = `${P},${H - P} ${pts} ${W - P},${H - P}`;
  const dots = data.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.kg)}" r="3.5" fill="#fb923c" stroke="#fff" stroke-width="1.5"><title>${d.date} · ${d.kg} kg</title></circle>`).join('');
  // Y 轴标签 (min / mid / max)
  const yLabels = [maxY, (maxY + minY) / 2, minY].map(v => `<text x="6" y="${y(v) + 4}" font-size="10" fill="var(--muted)">${v.toFixed(1)}</text>`).join('');
  // X 轴标签 (首 / 中 / 末)
  const xLabels = (() => {
    const idxs = data.length <= 3 ? xs : [0, Math.floor(xs.length / 2), xs.length - 1];
    return idxs.map(i => `<text x="${x(i)}" y="${H - 6}" font-size="10" text-anchor="middle" fill="var(--muted)">${data[i].date.slice(5)}</text>`).join('');
  })();
  // 趋势
  const first = ys[0], last = ys[ys.length - 1];
  const trend = last - first;
  const trendTxt = (trend > 0 ? '+' : '') + trend.toFixed(1);
  const trendColor = trend < 0 ? '#10b981' : trend > 0 ? '#ef4444' : 'var(--muted)';
  const trendSign = trend < 0 ? '↓' : trend > 0 ? '↑' : '→';
  card.innerHTML = `
    <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:10px">
      <div>
        <div style="font-size:12px;color:var(--muted)">当前 / 共 ${data.length} 条</div>
        <div style="font-size:24px;font-weight:700">${last.toFixed(1)} <span style="font-size:13px;font-weight:500;color:var(--muted)">kg</span></div>
      </div>
      <div style="text-align:right">
        <div style="font-size:12px;color:var(--muted)">总变化</div>
        <div style="font-size:18px;font-weight:700;color:${trendColor}">${trendSign} ${trendTxt} kg</div>
      </div>
    </div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="auto" style="display:block;border-radius:10px">
      <defs>
        <linearGradient id="bwFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fb923c" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#fb923c" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="bwLine" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#f97316"/>
        </linearGradient>
      </defs>
      ${yLabels}
      ${xLabels}
      <polygon points="${fillPts}" fill="url(#bwFill)"/>
      <polyline points="${pts}" fill="none" stroke="url(#bwLine)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>
  `;
}

function paintWeightLog(root) {
  const hist = root.querySelector('#bwHistory');
  if (!hist) return;
  const arr = getWeights();
  if (!arr.length) {
    hist.innerHTML = `<div class="muted" style="padding:14px 8px;text-align:center">还没有记录 · 每天早上空腹称一下</div>`;
    return;
  }
  const last = arr.slice(-10).reverse();
  hist.innerHTML = last.map(w => {
    const idx = arr.findIndex(x => x.id === w.id);
    const prev = idx > 0 ? arr[idx - 1] : null;
    const diff = prev ? (w.kg - prev.kg) : 0;
    const diffColor = diff < 0 ? '#10b981' : diff > 0 ? '#ef4444' : 'var(--muted)';
    const diffTxt = diff === 0 ? '—' : (diff > 0 ? '+' : '') + diff.toFixed(1);
    return `
      <div class="list-item" style="padding:10px 4px;gap:10px">
        <div style="flex:1">
          <div style="font-weight:600">${w.kg.toFixed(1)} <span style="color:var(--muted);font-weight:400;font-size:12px">kg</span></div>
          <div class="muted" style="font-size:11px">${html(w.date)}${w.note ? ' · ' + html(w.note) : ''}</div>
        </div>
        <span style="color:${diffColor};font-weight:600;font-size:13px">${diffTxt}</span>
        <button class="ghost bw-del" data-id="${w.id}" style="flex:0;padding:6px 10px" title="删除">${icon('x', 14)}</button>
      </div>
    `;
  }).join('');
  hist.querySelectorAll('.bw-del').forEach(b => {
    b.onclick = () => {
      if (!confirm('删除该条体重记录?')) return;
      removeWeight(b.dataset.id);
      toast('已删除体重记录', 'ok');
      paintWeightLog(root);
      paintWeightChart(root);
    };
  });
}
