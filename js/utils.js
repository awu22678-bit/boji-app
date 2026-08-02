// utils.js
import { icon } from './icons.js?v=12';

export function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function fmtWeekday(d) {
  return ['日','一','二','三','四','五','六'][d.getDay()];
}
export function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
export function html(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function readImageAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
export function compressImage(dataUrl, maxSide = 1024, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width, h = img.height;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      const cw = Math.round(w * scale), ch = Math.round(h * scale);
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      c.getContext('2d').drawImage(img, 0, 0, cw, ch);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/* 全局 Toast 系统 */
const TOASTS = [];
export function toast(msg, kind = 'ok', ms = 1800) {
  const colors = { ok: '#10b981', err: '#ef4444', warn: '#f59e0b', info: '#6366f1' };
  const icons = { ok: 'check', err: 'x', warn: '!', info: 'i' };
  const wrap = document.getElementById('toast-wrap') || (() => {
    const d = document.createElement('div');
    d.id = 'toast-wrap';
    Object.assign(d.style, {
      position: 'fixed', left: '50%', transform: 'translateX(-50%)',
      top: '20px', zIndex: 9999, display: 'flex', flexDirection: 'column',
      gap: '8px', pointerEvents: 'none', maxWidth: '90vw',
    });
    document.body.appendChild(d);
    return d;
  })();
  const el = document.createElement('div');
  el.style.cssText = `
    display:flex; align-items:center; gap:10px;
    padding:11px 16px; border-radius:14px;
    background:rgba(15,18,25,0.95); backdrop-filter:blur(8px);
    color:#fff; font-size:13px; font-weight:500;
    box-shadow:0 8px 24px rgba(0,0,0,0.4);
    border:1px solid ${colors[kind] || colors.ok};
    animation: toastIn .25s ease;
    max-width: 90vw;
  `;
  el.innerHTML = `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;color:${colors[kind]}">${icon(icons[kind] || 'check', 16)}</span><span>${html(msg)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'all .25s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-12px)';
    setTimeout(() => el.remove(), 250);
  }, ms);
}
