/* icons.js — 自制 SVG 图标库 (全部中文对齐, 无 emoji) */
const I = (size = 18, d, opts = {}) => {
  const sw = opts.stroke || 1.7;
  const fill = opts.fill || 'none';
  const stroke = opts.strokeColor || 'currentColor';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
};

export const icons = {
  food:    (s=18) => I(s, `<path d="M4 3v8a4 4 0 0 0 8 0V3"/><path d="M8 3v18"/><path d="M16 3c-1.5 1-3 3-3 6s1.5 5 3 6"/><path d="M16 3v18"/>`),
  camera:  (s=18) => I(s, `<path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>`),
  dumbbell:(s=18) => I(s, `<path d="M2 12h2"/><path d="M20 12h2"/><rect x="3" y="9" width="3" height="6" rx="1"/><rect x="18" y="9" width="3" height="6" rx="1"/><rect x="6" y="10" width="3" height="4" rx="1"/><rect x="15" y="10" width="3" height="4" rx="1"/><rect x="9" y="11" width="6" height="2" rx="1"/>`),
  plan:    (s=18) => I(s, `<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18"/><path d="M8 2v4"/><path d="M16 2v4"/><circle cx="12" cy="15" r="2.5"/>`),
  settings:(s=18) => I(s, `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>`),
  ai:      (s=18) => I(s, `<path d="M12 2l1.6 4.2L18 8l-4.4 1.8L12 14l-1.6-4.2L6 8l4.4-1.8z"/><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/><path d="M5 14l.6 1.6L7 16l-1.4.6L5 18l-.6-1.4L3 16l1.4-.6z"/>`),
  plus:    (s=18) => I(s, `<path d="M12 5v14"/><path d="M5 12h14"/>`),
  trash:   (s=18) => I(s, `<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>`),
  send:    (s=18) => I(s, `<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>`),
  search:  (s=18) => I(s, `<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>`),
  anchor:  (s=18) => I(s, `<circle cx="12" cy="5" r="2"/><path d="M12 7v15"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><path d="M9 12H4"/><path d="M20 12h-5"/>`),
  flame:   (s=18) => I(s, `<path d="M12 2c0 5-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 2 1 3 3 3 6a6 6 0 0 1-12 0c0-5 6-7 6-12z"/>`),
  protein: (s=18) => I(s, `<path d="M5 3v18"/><path d="M19 3v18"/><path d="M5 7h14"/><path d="M5 12h14"/><path d="M5 17h14"/>`),
  carb:    (s=18) => I(s, `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>`),
  fat:     (s=18) => I(s, `<path d="M6 12c0-4 3-9 6-9s6 5 6 9-3 9-6 9-6-5-6-9z"/><ellipse cx="12" cy="12" rx="2.5" ry="5"/>`),
  fiber:   (s=18) => I(s, `<path d="M4 12c4-6 12-6 16 0-4 6-12 6-16 0z"/><path d="M4 12h16"/>`),
  check:   (s=18) => I(s, `<path d="M5 12l5 5L20 7"/>`),
  x:       (s=18) => I(s, `<path d="M6 6l12 12"/><path d="M18 6L6 18"/>`),
  chevron: (s=18) => I(s, `<path d="M9 6l6 6-6 6"/>`),
  download:(s=18) => I(s, `<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>`),
  upload:  (s=18) => I(s, `<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M5 3h14"/>`),
  refresh: (s=18) => I(s, `<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>`),
  zap:     (s=18) => I(s, `<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>`),
  web:     (s=18) => I(s, `<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>`),
  sparkle: (s=18) => I(s, `<path d="M12 2l1.8 4.6L18 8l-4.2 1.4L12 14l-1.8-4.6L6 8l4.2-1.4z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8z"/>`),
  /* 4 时段 */
  morning:  (s=18) => I(s, `<circle cx="12" cy="12" r="4"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><path d="M5 5l2 2"/><path d="M17 17l2 2"/><path d="M5 19l2-2"/><path d="M17 7l2-2"/>`),
  lunch:    (s=18) => I(s, `<path d="M3 11h18"/><path d="M5 11l1 8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-8"/><path d="M8 7c0-2 1-4 4-4s4 2 4 4"/><path d="M9 11V5"/><path d="M15 11V5"/>`),
  snack:    (s=18) => I(s, `<path d="M12 2a5 5 0 0 0-5 5c0 2 1 3 2 4l-3 3 3 3 3-3c1 1 2 2 4 2a5 5 0 0 0 0-10z"/><path d="M9 9l6 6"/><path d="M15 9l-6 6"/>`),
  dinner:   (s=18) => I(s, `<path d="M5 3v18"/><path d="M19 3v18"/><path d="M5 3c-1 2-1 4 0 6"/><path d="M19 3c1 2 1 4 0 6"/><path d="M5 9h14"/><path d="M5 15h14"/><path d="M9 3v18"/><path d="M15 3v18"/>`),
  fork:     (s=18) => I(s, `<path d="M7 2v8a2 2 0 0 0 4 0V2"/><path d="M9 10v12"/><path d="M17 2c-1 0-2 1-2 4v4a2 2 0 0 0 4 0V6c0-3-1-4-2-4z"/><path d="M17 10v12"/>`),
  /* 主题切换 */
  sun:      (s=18) => I(s, `<circle cx="12" cy="12" r="4"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><path d="M5 5l2 2"/><path d="M17 17l2 2"/><path d="M5 19l2-2"/><path d="M17 7l2-2"/>`),
  moon:     (s=18) => I(s, `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>`),
};

export const icon = (name, size = 18) => (icons[name] || (() => ''))(size);
