# 薄肌 · 减脂塑形 — 移动端部署指南

> 5+2 碳水循环 · 饮食训练记录 · AI 营养师 (DeepSeek + Tavily)
> 纯前端单页 App，可作为 **PWA** 安装到手机主屏幕

---

## 一、本地开发

直接用浏览器打开 `index.html`，或起一个静态服务器：

```bash
# 任选其一
python -m http.server 8000
npx serve .
```

打开 `http://localhost:8000` 即可。

> 注意：Service Worker 和部分 Web API 要求 **HTTPS** 或 **localhost**，所以手机测试时建议通过 `http://你的电脑IP:8000` 或部署到 Cloudflare Pages 后访问。

---

## 二、部署到手机（推荐：**Cloudflare Pages**，0 元方案）

### 方案 A · 仅前端（直连模式）
适合个人使用，你和朋友各自填自己的 DeepSeek Key。

1. 把本目录推送到 GitHub
2. 登录 [Cloudflare Pages](https://pages.cloudflare.com) → "Create a project" → 选你的仓库
3. 构建命令：**留空**；构建输出目录：**留空**（根目录就是静态文件）
4. 部署完成后会得到 `https://xxx.pages.dev`
5. 手机浏览器打开 → 设置里填入你自己的 DeepSeek Key（Base 填 `https://api.deepseek.com`）

### 方案 B · **代理模式**（推荐，朋友也能用，Key 不暴露）
适合"我请客，朋友也能用"，DeepSeek Key 由 Cloudflare 托管。

1. 同上部署到 Cloudflare Pages
2. 进入 Pages 项目 → **Settings** → **Environment variables**，添加：
   - `DEEPSEEK_KEY` = `sk-你的key`
   - `TAVILY_KEY` = `tvly-你的key`（可选）
3. 重新部署（`functions/` 目录下的 `chat.js` 和 `tavily.js` 会自动作为 Pages Functions 生效）
4. 应用默认 `Base URL = /api`，**会自动走代理**，无需填 Key

### 方案 C · 部署到 Vercel
1. 安装 CLI：`npm i -g vercel`
2. 在项目目录运行 `vercel`，按提示选 Next.js/Other 都行（选 Other）
3. 环境变量：Project Settings → Environment Variables 加 `DEEPSEEK_KEY`
4. 把 `functions/` 目录改名为 `api/`，把 `[...path]` 风格的代码调整即可（或者就用 Cloudflare Pages）

---

## 三、安装到手机主屏幕

### Android（Chrome / Edge / 华为 / 小米浏览器）
打开你的部署网址 → 浏览器会自动弹出 "添加到主屏幕" 提示，或：
- Chrome 右上角菜单 → "安装应用" / "添加到主屏幕"
- 桌面出现"薄肌"图标，点击即像原生 App 一样打开（无地址栏、全屏）

### iOS Safari
1. 用 **Safari**（不能是 Chrome）打开网址
2. 底部分享按钮（方框带箭头） → "添加到主屏幕"
3. 桌面出现"薄肌"图标，全屏打开，无 Safari UI

---

## 四、目录结构

```
.
├── index.html              入口 HTML
├── styles.css              全部样式 (含 PWA 安装横幅)
├── manifest.json           PWA 元数据 + 图标声明
├── sw.js                   Service Worker (离线缓存)
├── js/
│   ├── app.js              路由 + 主题切换 + SW 注册 + 安装提示
│   ├── store.js            数据层 (localStorage)
│   ├── ai.js               DeepSeek 客户端 (支持代理/直连双模式)
│   ├── utils.js            工具 + Toast
│   ├── icons.js            SVG 图标库
│   └── views/              5 个 tab 视图
├── icons/                  PWA 图标 (192/512/maskable/apple-touch)
├── functions/              Cloudflare Pages Functions
│   └── api/
│       ├── chat.js         DeepSeek 代理
│       └── tavily.js       Tavily 代理
├── scripts/
│   └── gen-icons.js        图标生成脚本 (无需依赖)
└── README.md
```

---

## 五、关键技术决策

| 问题 | 方案 |
|---|---|
| API Key 安全 | 代理模式 (Cloudflare Function) 持有 Key, 客户端永不接触 |
| 离线体验 | Service Worker 缓存 App Shell, API 永远走网络 |
| 数据持久化 | localStorage (5–10 MB 配额足够), 设置页提供 JSON 导入/导出 |
| 跨设备同步 | **未实现**（如需可用 Supabase，本地导出 JSON 手工同步已够个人使用）|
| 安装分发 | PWA 主屏图标（无需应用商店审核）；如需上架用 Capacitor 打包 |
| 图片识别 | base64 dataURL → 通过代理转发到 DeepSeek Vision |

---

## 六、安全清单（部署前必看）

- [ ] 移除 `js/store.js` 里所有内置 Key（已默认留空）
- [ ] 设置页 Base URL 确认是 `/api`（代理）或 `https://api.deepseek.com`（直连）
- [ ] 直连模式时，**不要**部署到公网（Key 会泄露）；只在本机 `localhost` 用
- [ ] Cloudflare Pages Functions 的环境变量不要 commit 到 git
- [ ] HTTPS 已自动启用（Cloudflare Pages 默认）

---

## 七、未来扩展路线

按工作量从低到高：

1. **推送通知**（Capacitor Push 或 Web Push API）— 到点提醒吃饭/训练
2. **Supabase 多设备云同步** — 换手机不丢数据
3. **健康数据接入**（Apple HealthKit / Google Fit）— 自动获取步数/心率算消耗
4. **Capacitor 打包原生 APK/IPA** — 上架应用商店
5. **桌面小组件**（iOS Widget / Android App Widget）— 主屏速记体重

---

## 八、常见问题

**Q：必须注册 Cloudflare 才能用吗？**
A：不一定。如果你只是本地用，直接打开 `index.html` 也可以，但 Key 不会隐藏。

**Q：能完全离线用吗？**
A：UI 可以（Service Worker 缓存了 App Shell），但 DeepSeek 对话和 Tavily 搜索需要网络。这是合理设计。

**Q：换手机数据会不会丢？**
A：localStorage 是浏览器隔离的，会丢。在设置页导出 JSON，新手机导入即可。1.0 版本未做云端同步。

**Q：图标可以换吗？**
A：编辑 `scripts/gen-icons.js` 里的颜色和图形，运行 `node scripts/gen-icons.js` 重新生成。或直接用 Figma / Photoshop 替换 `icons/*.png`。