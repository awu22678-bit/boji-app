// views/settings.js - 设置页
import { getState, save, resetAll } from '../store.js';
import { toast } from '../utils.js';
import { icon } from '../icons.js';

export function render(root) {
  const s = getState();
  root.innerHTML = `
    <div class="hero-card">
      <div class="ring"></div>
      <div class="header-line">
        <div>
          <div class="title">设置</div>
          <div style="font-size:18px;font-weight:700;margin-top:2px">API 密钥 · 数据管理</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px">所有数据保存在浏览器的本地存储中</div>
        </div>
        <span class="badge"><span class="dot"></span>本地</span>
      </div>
    </div>

    <div class="section-title"><span>DeepSeek 文本对话</span></div>
    <div class="card">
      <div class="callout" id="modeHint">
        <div style="color:var(--accent)">${icon('info', 16)}</div>
        <div>当前模式: <b id="modeText">—</b></div>
      </div>
      <div class="field"><label>API Key</label><input id="k" type="password" placeholder="代理模式无需填写" value="${s.settings.deepseekKey}"></div>
      <div class="field"><label>Base URL</label><input id="base" value="${s.settings.deepseekBase}"></div>
      <div class="row">
        <div class="field"><label>对话模型</label><input id="model" value="${s.settings.model}"></div>
        <div class="field"><label>视觉模型</label><input id="vision" value="${s.settings.visionModel}"></div>
      </div>
      <div class="callout">
        <div style="color:var(--accent)">${icon('web', 16)}</div>
        <div>Base URL 填 <code>/api</code> = 走服务端代理 (推荐部署); 填 <code>https://api.deepseek.com</code> = 直连 (浏览器直发). 代理模式下 API Key 留空即可. 获取 Key 去 <a style="color:var(--accent)" href="https://platform.deepseek.com" target="_blank">platform.deepseek.com</a></div>
      </div>
    </div>

    <div class="section-title"><span>联网搜索 · Tavily</span></div>
    <div class="card">
      <div class="field"><label>Tavily API Key</label><input id="tk" type="password" placeholder="代理模式无需填写" value="${s.settings.tavilyKey}"></div>
      <div class="field"><label>Tavily Base URL</label><input id="tbase" value="${s.settings.tavilyBase || '/api/tavily'}"></div>
      <div class="callout">
        <div style="color:var(--info)">${icon('search', 16)}</div>
        <div>没填也能用 AI 对话, 但 AI 无法查最新资料. Base 填 <code>/api/tavily</code> = 走代理; 填 <code>https://api.tavily.com</code> = 直连. 免费 Key 去 <a style="color:var(--accent)" href="https://tavily.com" target="_blank">tavily.com</a></div>
      </div>
    </div>

    <div class="section-title"><span>数据管理</span></div>
    <div class="card">
      <div class="row">
        <button class="primary" id="save">${icon('check', 16)} 保存</button>
      </div>
      <div class="row" style="margin-top:8px">
        <button id="export" class="ghost">${icon('download', 16)} 导出 JSON</button>
        <button id="import" class="ghost">${icon('upload', 16)} 导入 JSON</button>
      </div>
      <input type="file" id="file" accept="application/json" style="display:none">
      <div class="callout" id="hint" style="margin-top:10px;color:var(--accent)">${icon('check', 16)} <div id="hintText">配置已就绪</div></div>
      <div style="margin-top:14px">
        <button id="reset" class="danger" style="width:100%">${icon('trash', 16)} 清空所有数据</button>
      </div>
    </div>

    <div class="section-title"><span>关于</span></div>
    <div class="card">
      <div style="font-weight:600">薄肌 · 减脂塑形 v1.0</div>
      <div class="muted" style="margin-top:6px">纯前端 HTML · 数据存浏览器 localStorage · 无需任何后端服务</div>
      <div class="divider"></div>
      <div class="muted">功能: 5+2 碳水循环 · 饮食记录 · 训练记录 · AI 智能问答 · 图片识别 · 营养分析 · 数据导出</div>
    </div>
  `;

  root.querySelector('#save').onclick = () => {
    s.settings.deepseekKey = root.querySelector('#k').value.trim();
    s.settings.deepseekBase = root.querySelector('#base').value.trim() || '/api';
    s.settings.model = root.querySelector('#model').value.trim() || 'deepseek-chat';
    s.settings.visionModel = root.querySelector('#vision').value.trim() || s.settings.model;
    s.settings.tavilyKey = root.querySelector('#tk').value.trim();
    s.settings.tavilyBase = root.querySelector('#tbase').value.trim() || '/api/tavily';
    save();
    const hint = root.querySelector('#hintText');
    hint.textContent = '已保存 ✓';
    hint.parentElement.style.color = 'var(--accent)';
    toast('设置已保存', 'ok');
    setTimeout(() => { hint.textContent = '配置已就绪'; }, 2000);
    updateMode();
  };

  function updateMode() {
    const base = s.settings.deepseekBase || '/api';
    const mode = base.startsWith('/') ? '代理模式 (服务端持有 Key)' : '直连模式 (浏览器直发 Key)';
    const el = root.querySelector('#modeText');
    if (el) el.textContent = mode;
  }
  updateMode();

  root.querySelector('#export').onclick = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `boji-backup-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    toast('已导出备份 JSON', 'ok');
  };

  root.querySelector('#import').onclick = () => { root.querySelector('#file').click(); toast('请选择 JSON 备份文件', 'info', 1500); };
  root.querySelector('#file').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const obj = JSON.parse(r.result);
        if (!obj.settings || !obj.targets) throw new Error('文件格式不对');
        Object.assign(s, obj);
        save();
        toast('导入成功', 'ok');
        render(root);
      } catch (e) { toast('导入失败: ' + e.message, 'err', 3000); }
    };
    r.readAsText(f);
  };

  root.querySelector('#reset').onclick = () => {
    if (!confirm('确定清空所有数据? 不可恢复.')) return;
    resetAll();
    toast('已清空所有数据', 'warn');
    render(root);
  };
}

/* settings 是表单为主, 局部刷新无意义. 保留兜底. */
export function update(root) { /* no-op */ }
