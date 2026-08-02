// app.js - 主路由
import { load, subscribe, getState, applyTheme } from './store.js';
import * as diet from './views/diet.js';
import * as train from './views/train.js';
import * as ai from './views/ai.js';
import * as plan from './views/plan.js';
import * as settings from './views/settings.js';
import { todayKey } from './store.js';
import { icon } from './icons.js';

const VIEWS = { diet, train, ai, plan, settings };

/* 每个 view 模块导出 render(root). 选填 update(root) 在 state 变化时做局部刷新.
   render 会返回当前 view, 用作更新引用. */
let activeView = 'diet';
let activeRoot = null;

function mount() {
  document.querySelector('#todayChip').innerHTML = icon('plan', 12) + '<span>' + todayKey() + '</span>';
  const tab = location.hash.replace('#','') || 'diet';
  if (!VIEWS[tab]) location.hash = '#diet';
  activeView = tab;
  activeRoot = document.getElementById('view-root');
  document.querySelectorAll('.tab').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.onclick = (e) => { e.preventDefault(); location.hash = '#' + b.dataset.tab; };
  });
  VIEWS[tab].render(activeRoot);
  updateThemeIcon();
  // mount 完调用一次 update 让派生数据初始化
  if (typeof VIEWS[tab].update === 'function') VIEWS[tab].update(activeRoot);
}

/* 仅局部刷新当前 view (数据态变化时) - 不重挂 DOM, 保留 input 焦点 */
function refresh() {
  if (!activeRoot) return;
  const v = VIEWS[activeView];
  if (v && typeof v.update === 'function') {
    v.update(activeRoot);
  } else {
    // 兜底: 整页重画
    mount();
  }
  updateThemeIcon();
}

// 主题切换按钮 (右上角)
function ensureThemeToggle() {
  let btn = document.querySelector('.theme-toggle');
  if (!btn) {
    btn = document.createElement('button');
    btn.className = 'theme-toggle';
    btn.id = 'themeBtn';
    document.body.appendChild(btn);
    btn.onclick = () => {
      const cur = getState().settings.theme || 'cream';
      import('./store.js').then(({ setTheme }) => setTheme(cur === 'cream' ? 'dark' : 'cream'));
      import('./utils.js').then(({ toast }) => toast(cur === 'cream' ? '已切换深色主题' : '已切换浅色主题', 'info', 1200));
    };
  }
  updateThemeIcon();
}
function updateThemeIcon() {
  const btn = document.querySelector('#themeBtn');
  if (!btn) return;
  const cur = getState().settings.theme || 'cream';
  btn.innerHTML = cur === 'cream' ? icon('moon', 18) : icon('sun', 18);
  btn.title = cur === 'cream' ? '切换深色' : '切换浅色';
}

window.addEventListener('hashchange', mount);
load();
window.__appState = getState();
applyTheme();
ensureThemeToggle();
subscribe(s => { window.__appState = s; refresh(); });
mount();

// 注册 Service Worker (离线缓存)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js?v=1').catch(err => {
      console.warn('SW 注册失败:', err);
    });
  });
}

// PWA 安装提示 (Android Chrome / Edge / Samsung 等支持 beforeinstallprompt)
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  // 已在 PWA 模式打开就不显示
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  // 用户已关闭过就不再弹
  if (localStorage.getItem('boji_pwa_dismissed') === '1') return;
  showInstallBanner();
});

function showInstallBanner() {
  if (document.querySelector('.install-banner')) return;
  const banner = document.createElement('div');
  banner.className = 'install-banner';
  banner.innerHTML = `
    <div class="icon">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#08110d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 3v18"/><path d="M19 3v18"/><path d="M5 8h14"/><path d="M5 14h14"/>
      </svg>
    </div>
    <div class="txt">
      <b>添加到主屏幕</b>
      <span>像 App 一样使用, 离线可访问</span>
    </div>
    <button class="install">安装</button>
    <button class="dismiss">×</button>
  `;
  banner.querySelector('.install').onclick = async () => {
    banner.remove();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (outcome === 'accepted') localStorage.setItem('boji_pwa_dismissed', '1');
    }
  };
  banner.querySelector('.dismiss').onclick = () => {
    banner.remove();
    localStorage.setItem('boji_pwa_dismissed', '1');
  };
  document.body.appendChild(banner);
  // 12 秒自动消失
  setTimeout(() => banner?.remove(), 12000);
}

// iOS Safari 特殊提示 (不支持 beforeinstallprompt)
if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.navigator.standalone) {
  if (!localStorage.getItem('boji_pwa_dismissed')) {
    setTimeout(() => {
      import('./utils.js').then(({ toast }) =>
        toast('点击底部分享按钮 → "添加到主屏幕" 即可安装', 'info', 4500)
      );
    }, 2000);
  }
}

// 键盘弹起时, 隐藏 tabbar 防止遮挡输入框
if (window.visualViewport) {
  const root = document.getElementById('app');
  window.visualViewport.addEventListener('resize', () => {
    // 视口比初始高度小很多 → 键盘打开
    const isOpen = window.visualViewport.height < window.innerHeight * 0.75;
    root?.classList.toggle('keyboard-open', isOpen);
  });
}
