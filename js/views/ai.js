// views/ai.js - AI 问答页
import { chatOnce, hasApiKey, hasSearchKey } from '../ai.js';
import { html, toast } from '../utils.js';
import { icon } from '../icons.js';
import { getState } from '../store.js';

let chatEl = null;

export function render(root) {
  root.innerHTML = `
    <div class="hero-card">
      <div class="ring"></div>
      <div class="header-line">
        <div>
          <div class="title">智能助手</div>
          <div style="font-size:18px;font-weight:700;margin-top:2px">DeepSeek 驱动</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px">可以直接下达指令 · 自动操作饮食与训练数据</div>
        </div>
        <span class="badge" id="statusBadge"></span>
      </div>
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:8px">
        <span class="tag ${hasApiKey() ? 'ok' : 'danger'}">
          <span class="status-dot ${hasApiKey() ? 'ok' : 'off'}"></span>DeepSeek Key
        </span>
        <span class="tag ${hasSearchKey() ? 'ok' : 'warn'}">
          <span class="status-dot ${hasSearchKey() ? 'ok' : 'off'}"></span>联网搜索
        </span>
      </div>
      <div class="callout">${icon('sparkle', 16)} <div>试试说：「我刚吃了 200g 鸡胸肉和一碗糙米, 加到今天的饮食」 · 「我做了 4 组深蹲 100kg 8 次, 加到今天的训练」 · 「查一下最新研究怎么提高基础代谢」</div></div>
    </div>

    <div class="section-title"><span>对话</span></div>
    <div class="card chat" id="chat"></div>

    <div class="card" style="margin-top:12px">
      <div class="field"><label>给 AI 发送指令</label>
        <textarea id="msg" rows="3" placeholder="用自然语言描述当前的饮食/训练, AI 会自动记录..."></textarea>
      </div>
      <div class="toolbar">
        <button class="primary" id="send">${icon('send', 16)} 发送</button>
        <button id="example" class="ghost">${icon('sparkle', 16)} 示例</button>
        <button id="clear" class="danger">${icon('trash', 16)} 清空</button>
      </div>
    </div>
  `;

  const chatElRef = root.querySelector('#chat');
  chatEl = chatElRef;
  const statusBadge = root.querySelector('#statusBadge');
  statusBadge.innerHTML = hasApiKey()
    ? '<span class="dot"></span>已就绪'
    : '<span class="dot"></span>未配置';

  function paint() {
    if (!chatElRef) return;
    const msgs = getState().chat || [];
    if (!msgs.length) {
      chatElRef.innerHTML = `<div class="empty">还没有对话. 描述你吃了什么 / 做了什么动作, AI 会自动记录到 App.</div>`;
      return;
    }
    chatElRef.innerHTML = msgs.map(m =>
      `<div class="msg ${m.role === 'user' ? 'user' : 'ai'}">${html(m.content)}</div>`
    ).join('');
    chatElRef.scrollTop = chatElRef.scrollHeight;
  }
  paint();

  root.querySelector('#send').onclick = async () => {
    const txt = root.querySelector('#msg').value.trim();
    if (!txt) { toast('请输入指令', 'warn'); return; }
    if (!hasApiKey()) { toast('请先到「设置」填入 DeepSeek API Key', 'warn', 2500); return; }
    root.querySelector('#msg').value = '';
    window.__appState.chat.push({ role: 'user', content: txt });
    paint();
    const btn = root.querySelector('#send'); btn.disabled = true; btn.innerHTML = '思考中...';
    try {
      const r = await chatOnce(txt, (ev) => {
        if (ev.type === 'search') {
          chatEl.insertAdjacentHTML('beforeend', `<div class="msg tool">${icon('search', 14)} 联网搜索 · ${html(ev.query)}</div>`);
        } else if (ev.type === 'tool') {
          chatEl.insertAdjacentHTML('beforeend', `<div class="msg tool">${icon('zap', 14)} 调用 ${html(ev.name)} · ${html(JSON.stringify(ev.result).slice(0, 120))}</div>`);
        }
        chatEl.scrollTop = chatEl.scrollHeight;
      });
      paint();
      if (r.usedSearch) chatEl.insertAdjacentHTML('beforeend', `<div class="msg tool">${icon('check', 14)} 已使用联网搜索结果</div>`);
      toast('AI 回复完成', 'ok');
    } catch (e) {
      window.__appState.chat.push({ role: 'assistant', content: '出错了: ' + e.message });
      paint();
      toast('AI 调用失败', 'err', 2500);
    } finally {
      btn.disabled = false; btn.innerHTML = `${icon('send', 16)} 发送`;
    }
  };

  root.querySelector('#clear').onclick = () => {
    if (!confirm('确认清空对话?')) return;
    window.__appState.chat = [];
    const m = root.querySelector('#msg'); if (m) m.value = '';
    toast('已清空对话', 'ok');
    paint();
  };
  root.querySelector('#example').onclick = () => {
    root.querySelector('#msg').value = '我刚才做了杠铃深蹲 4 组, 每组 8 次 100kg, 还有罗马尼亚硬拉 3 组 12 次 80kg. 帮我加进今天的训练.';
    toast('已填入示例 · 点击发送', 'info', 1500);
  };
}

/* 局部刷新 - 只刷新对话区, 不破坏正在打的 textarea */
export function update(root) {
  if (!chatEl) return;
  const msgs = getState().chat || [];
  if (!msgs.length) {
    chatEl.innerHTML = `<div class="empty">还没有对话. 描述你吃了什么 / 做了什么动作, AI 会自动记录到 App.</div>`;
    return;
  }
  chatEl.innerHTML = msgs.map(m =>
    `<div class="msg ${m.role === 'user' ? 'user' : 'ai'}">${html(m.content)}</div>`
  ).join('');
  chatEl.scrollTop = chatEl.scrollHeight;
}
