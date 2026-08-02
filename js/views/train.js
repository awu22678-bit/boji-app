// views/train.js - 训练记录页
import { todayKey, getWorkouts, addWorkout, removeWorkout } from '../store.js';
import { html, fmtWeekday, toast } from '../utils.js';
import { icon } from '../icons.js';

let pickerDate = todayKey();

export function render(root) {
  root.innerHTML = `
    <div class="hero-card">
      <div class="ring"></div>
      <div class="header-line">
        <div>
          <div class="title">训练记录</div>
          <div style="font-size:18px;font-weight:700;margin-top:2px" id="dayBigLabel">--</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px" id="daySubLabel">选择日期 · 记录动作</div>
        </div>
        <span class="badge" id="dayBadge"><span class="dot"></span>今日</span>
      </div>
      <div class="row">
        <input type="date" id="datePick" value="${pickerDate}" style="flex:1.4">
        <button id="todayBtn" class="ghost" style="flex:0;padding:0 14px">${icon('refresh', 16)} 今天</button>
      </div>
    </div>

    <div class="card">
      <div class="toolbar">
        <button class="primary" id="addW" style="flex:1;padding:14px">${icon('plus', 16)} 新增训练动作</button>
      </div>
    </div>

    <div class="section-title"><span>当日动作</span> <span class="accent" id="countText">0 条</span></div>
    <div id="wlist"></div>
    <div class="callout" style="margin-top:14px">${icon('zap', 16)} <div><b>没有显示上面的训练动作?</b> 请先点击上方的「新增训练动作」按钮创建. 每个动作记录：次数 / 重量 (kg) / RPE (可选).</div></div>
  `;

  const datePick = root.querySelector('#datePick');
  const today = todayKey();
  const dayBig = root.querySelector('#dayBigLabel');
  const daySub = root.querySelector('#daySubLabel');
  const dayBadge = root.querySelector('#dayBadge');

  function refreshHeader() {
    const d = new Date(pickerDate + 'T00:00:00');
    dayBig.textContent = `${d.getMonth()+1} 月 ${d.getDate()} 日 · 周${fmtWeekday(d)}`;
    if (pickerDate === today) {
      daySub.textContent = '今天';
      dayBadge.className = 'badge';
      dayBadge.innerHTML = '<span class="dot"></span>今日';
    } else if (new Date(pickerDate) > new Date(today)) {
      daySub.textContent = '未来';
      dayBadge.className = 'badge';
      dayBadge.innerHTML = '<span class="dot"></span>计划';
    } else {
      daySub.textContent = '历史';
      dayBadge.className = 'badge';
      dayBadge.innerHTML = '<span class="dot"></span>过往';
    }
  }
  refreshHeader();

  datePick.onchange = () => { pickerDate = datePick.value; render(root); };
  root.querySelector('#todayBtn').onclick = () => { pickerDate = todayKey(); render(root); };
  root.querySelector('#addW').onclick = () => openWorkoutModal(root);

  const list = root.querySelector('#wlist');
  const items = getWorkouts(pickerDate);
  root.querySelector('#countText').textContent = `${items.length} 条`;
  if (!items.length) {
    list.innerHTML = `<div class="empty">该日还没有训练动作 · 点击上方按钮添加</div>`;
  } else {
    items.forEach(w => {
      const totalVol = (w.sets || []).reduce((a, s) => a + (s.reps * (s.weight || 0)), 0);
      const row = document.createElement('div');
      row.className = 'list-item';
      row.style.flexDirection = 'column'; row.style.alignItems = 'stretch'; row.style.gap = '10px';
      row.innerHTML = `
        <div class="flex-between">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:36px;height:36px;border-radius:10px;background:rgba(94,234,212,0.12);color:var(--accent);display:flex;align-items:center;justify-content:center">${icon('dumbbell', 18)}</div>
            <div>
              <div style="font-weight:700">${html(w.name)}</div>
              <div class="muted">${(w.sets||[]).length} 组 · 总容量 ${totalVol} kg·reps</div>
            </div>
          </div>
          <button class="danger wk-del" data-id="${w.id}" title="删除该动作" aria-label="删除">${icon('trash', 16)} 删除</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${(w.sets || []).map((s, i) => `
            <span class="set-chip"><span class="num">${i+1}</span>${s.reps} 次 × ${s.weight||0} kg${s.rpe?` · RPE ${s.rpe}`:''}</span>
          `).join('')}
        </div>
        ${w.note ? `<div class="muted" style="border-top:1px solid var(--line);padding-top:8px">${html(w.note)}</div>` : ''}
      `;
      list.appendChild(row);
    });
    list.querySelectorAll('.wk-del').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        if (!confirm('删除该训练动作?')) return;
        removeWorkout(pickerDate, b.dataset.id);
        toast('已删除训练动作', 'ok');
        update(root);
      };
    });
  }
}

/* 局部刷新 - 不重挂 DOM, 保留输入焦点 */
export function update(root) {
  const items = getWorkouts(pickerDate);
  root.querySelector('#countText').textContent = `${items.length} 条`;
  const list = root.querySelector('#wlist');
  if (!items.length) {
    list.innerHTML = `<div class="empty">该日还没有训练动作 · 点击上方按钮添加</div>`;
  } else {
    list.innerHTML = '';
    items.forEach(w => {
      const totalVol = (w.sets || []).reduce((a, s) => a + (s.reps * (s.weight || 0)), 0);
      const row = document.createElement('div');
      row.className = 'list-item';
      row.style.flexDirection = 'column'; row.style.alignItems = 'stretch'; row.style.gap = '10px';
      row.innerHTML = `
        <div class="flex-between">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:36px;height:36px;border-radius:10px;background:rgba(94,234,212,0.12);color:var(--accent);display:flex;align-items:center;justify-content:center">${icon('dumbbell', 18)}</div>
            <div>
              <div style="font-weight:700">${html(w.name)}</div>
              <div class="muted">${(w.sets||[]).length} 组 · 总容量 ${totalVol} kg·reps</div>
            </div>
          </div>
          <button class="danger wk-del" data-id="${w.id}" title="删除该动作" aria-label="删除">${icon('trash', 16)} 删除</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${(w.sets || []).map((s, i) => `
            <span class="set-chip"><span class="num">${i+1}</span>${s.reps} 次 × ${s.weight||0} kg${s.rpe?` · RPE ${s.rpe}`:''}</span>
          `).join('')}
        </div>
        ${w.note ? `<div class="muted" style="border-top:1px solid var(--line);padding-top:8px">${html(w.note)}</div>` : ''}
      `;
      list.appendChild(row);
    });
    list.querySelectorAll('.wk-del').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        if (!confirm('删除该训练动作?')) return;
        removeWorkout(pickerDate, b.dataset.id);
        toast('已删除训练动作', 'ok');
        update(root);
      };
    });
  }
}

function openWorkoutModal(root) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `
    <div class="modal">
      <div class="grab"></div>
      <h3>${icon('dumbbell', 18)} 新增训练动作</h3>
      <div class="field"><label>动作名称</label><input id="w_name" placeholder="如 杠铃卧推"></div>
      <div id="sets"></div>
      <button id="addSet" class="ghost" style="margin-top:10px">${icon('plus', 14)} 添加一组</button>
      <div class="field" style="margin-top:14px"><label>备注</label><input id="w_note" placeholder="可选, 例如 站距 / 握距 / 感受"></div>
      <div class="row" style="margin-top:16px">
        <button id="cancel">${icon('x', 16)} 取消</button>
        <button class="primary" id="save">${icon('check', 16)} 保存</button>
      </div>
    </div>
  `;
  document.body.appendChild(bg);

  const setsRoot = bg.querySelector('#sets');
  function addSet(reps = 10, weight = 0, rpe = '') {
    const row = document.createElement('div');
    row.className = 'row';
    row.style.marginTop = '8px';
    row.innerHTML = `
      <div class="field"><label>次数</label><input type="number" class="s_reps" value="${reps}"></div>
      <div class="field"><label>重量 (kg)</label><input type="number" step="0.5" class="s_w" value="${weight}"></div>
      <div class="field"><label>RPE</label><input type="number" step="0.5" class="s_rpe" value="${rpe}" placeholder="6-10"></div>
      <button class="danger del" style="align-self:flex-end;flex:0;padding:10px 12px" title="删除该组">${icon('trash', 14)}</button>
    `;
    row.querySelector('.del').onclick = () => row.remove();
    setsRoot.appendChild(row);
  }
  addSet(10, 40);
  addSet(10, 40);
  bg.querySelector('#addSet').onclick = () => { addSet(); toast('已添加一组', 'info', 1000); };

  bg.querySelector('#cancel').onclick = () => { bg.remove(); toast('已取消', 'warn'); };
  bg.querySelector('#save').onclick = () => {
    const name = bg.querySelector('#w_name').value.trim();
    if (!name) { toast('请输入动作名称', 'warn', 2200); return; }
    const sets = [...setsRoot.querySelectorAll('.row')].map(r => ({
      reps: +r.querySelector('.s_reps').value || 0,
      weight: +r.querySelector('.s_w').value || 0,
      rpe: r.querySelector('.s_rpe').value ? +r.querySelector('.s_rpe').value : undefined,
    })).filter(s => s.reps > 0);
    if (!sets.length) { toast('至少一组有效次数', 'warn', 2200); return; }
    addWorkout(pickerDate, { name, sets, note: bg.querySelector('#w_note').value.trim() });
    bg.remove();
    toast(`已保存动作 ${name} (${sets.length} 组)`, 'ok');
    update(root);
  };
}
