// scripts/gen-icons.js
// 用 Node 自带 zlib 生成 PNG, 不依赖第三方库
// 主题色 #0f1115 + 渐变绿 (#10b981 → #34d399) + 哑铃图标
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function makePng(size, maskable = false) {
  // maskable 图标四周要留 12.5% 安全区; 我们让主视觉在中心 75% 区域
  const safe = maskable ? size * 0.125 : 0;
  const s = size;
  const buf = Buffer.alloc(s * s * 4);
  // 渐变中心 → 边缘: 从 #0f1115 渐变到 #1a1d24
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4;
      // 圆形背景 (maskable 时整体圆形, 非 maskable 也用圆角矩形)
      const cx = s / 2, cy = s / 2;
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radius = s / 2 - 1;
      const inCircle = dist < radius;

      // 主视觉区域: 在中心 safe+s*0.25 范围内绘制哑铃
      const cx2 = s / 2;
      const cy2 = s / 2;
      const localDx = x - cx2, localDy = y - cy2;
      const localR = Math.sqrt(localDx * localDx + localDy * localDy);

      // 哑铃: 两侧厚块 + 中间细杆
      const onBar = (Math.abs(localDy) < s * 0.045) && Math.abs(localDx) < s * 0.28;
      const leftBlock  = localDx < -s * 0.22 && localDx > -s * 0.34 && Math.abs(localDy) < s * 0.13;
      const rightBlock = localDx >  s * 0.22 && localDx <  s * 0.34 && Math.abs(localDy) < s * 0.13;

      let r = 0x10, g = 0xb9, b = 0x81; // 默认主色 #10b981
      let a = 0;
      if (inCircle) {
        // 背景渐变
        const t = dist / radius;
        r = Math.round(0x0f + (0x1a - 0x0f) * t);
        g = Math.round(0x11 + (0x1d - 0x11) * t);
        b = Math.round(0x15 + (0x24 - 0x15) * t);
        a = 255;
        // 主视觉: 哑铃白色
        if (onBar || leftBlock || rightBlock) {
          r = 0xff; g = 0xff; b = 0xff;
        }
      }
      buf[i] = r; buf[i+1] = g; buf[i+2] = b; buf[i+3] = a;
    }
  }

  // 构建 PNG
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(s, 0);
  ihdr.writeUInt32BE(s, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // color type RGBA
  ihdr[10] = 0;  // compression
  ihdr[11] = 0;  // filter
  ihdr[12] = 0;  // interlace

  // raw IDAT per scanline: 1 filter byte + RGBA
  const raw = Buffer.alloc(s * (1 + s * 4));
  for (let y = 0; y < s; y++) {
    raw[y * (1 + s * 4)] = 0; // None filter
    buf.copy(raw, y * (1 + s * 4) + 1, y * s * 4, (y + 1) * s * 4);
  }
  const idat = zlib.deflateSync(raw);

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = path.resolve(__dirname, '..', 'icons');
fs.mkdirSync(out, { recursive: true });

// 标准图标 (用于 app 主屏)
fs.writeFileSync(path.join(out, 'icon-192.png'), makePng(192, false));
fs.writeFileSync(path.join(out, 'icon-512.png'), makePng(512, false));

// maskable 图标 (用于 Android adaptive)
fs.writeFileSync(path.join(out, 'icon-maskable-192.png'), makePng(192, true));
fs.writeFileSync(path.join(out, 'icon-maskable-512.png'), makePng(512, true));

// Apple Touch Icon (iOS 主屏)
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), makePng(180, false));

console.log('✓ 图标已生成到 icons/');
console.log('  - icon-192.png / icon-512.png');
console.log('  - icon-maskable-192.png / icon-maskable-512.png');
console.log('  - apple-touch-icon.png');