# 薄肌｜技术实现与部署

原生 JavaScript 单页应用。本地存储由浏览器维护，AI 功能可以通过 Cloudflare Worker 或 Pages Functions 转发。

## 系统架构

| 模块 | 入口 | 责任 |
| --- | --- | --- |
| 页面与路由 | [js/app.js](../js/app.js)、[js/views](../js/views/) | 饮食、训练、AI、计划和设置 |
| 数据层 | [js/store.js](../js/store.js) | 本地状态、日期分组和记录更新 |
| 模型客户端 | [js/ai.js](../js/ai.js) | 文本与图片请求、工具调用、Mock 回退 |
| API 代理 | [模型代理](../functions/api/chat.js)、[搜索代理](../functions/api/tavily.js) | 从托管环境读取凭据，调用上游服务 |
| PWA | [manifest.json](../manifest.json)、[sw.js](../sw.js) | 安装元数据和应用文件缓存 |

## 数据流与回退

手工记录进入浏览器数据层。AI 估算可通过模型代理返回结构化信息，用户可先核对再录入。模型未配置或调用失败时，部分估算流程可返回标记来源的 Mock 结果。模型和搜索依赖网络，离线体验通过 Service Worker 缓存的应用文件提供。

## 部署

| 部署方式 | 代理入口 | 服务端绑定 |
| --- | --- | --- |
| Cloudflare Workers | [src/index.js](../src/index.js)，使用 [wrangler.toml](../wrangler.toml) | Worker 的 `DEEPSEEK_KEY` Secret。使用 Tavily 时另设 `TAVILY_KEY` |
| Cloudflare Pages | [functions/api/](../functions/api/) | Pages 项目的 `DEEPSEEK_KEY` Secret。使用 Tavily 时另设 `TAVILY_KEY` |

在 Cloudflare 控制台的 **Settings → Variables and Secrets** 添加 Secret，保存后部署最新代码。Pages 项目按实际使用的环境配置，通常先设 Production。浏览器设置中的模型 Base URL 使用 `/api`。Secret 值保存在服务端，无需填入浏览器。

使用 Worker 时，可在仓库根目录运行 `npx wrangler secret put DEEPSEEK_KEY`，在提示中输入新密钥，再运行 `npx wrangler deploy` 部署当前代码。当前代理未实现用户鉴权和配额，向多人开放前需要配置访问控制与调用限额。

## 密钥轮换

如果密钥曾进入 Git 提交，在 [DeepSeek API Keys](https://platform.deepseek.com/api_keys) 撤销旧密钥，再创建新密钥并写入对应的 Cloudflare Secret。更新代码不会使历史中的密钥失效。

## 验证

| 检查 | 操作 |
| --- | --- |
| 数据保存与迁移 | 添加饮食和训练记录，刷新核对；导出 JSON 后在干净浏览器中导入 |
| 缓存与安装 | 用 HTTPS 打开，确认 Service Worker 注册，断网刷新已缓存页面 |
| AI 功能与回退 | 分别试用已配置模型和本地 Mock，检查输出的来源标记 |
| Mock 样例 | 运行 `node test-ai-mock.mjs`，检查脚本中的输出断言 |
