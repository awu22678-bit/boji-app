# 薄肌｜技术实现与部署

## 项目描述

移动端单页应用，组合日常记录、本地数据持久化与可选的模型服务。静态版可体验基础流程，启用 AI 服务时可使用 Cloudflare Pages Functions。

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

1. 将仓库连接到 Cloudflare Pages，部署静态文件，输出目录指向项目根目录。
2. 在 Pages 环境变量中设置 `DEEPSEEK_KEY`，启用 Tavily 时设置 `TAVILY_KEY`。
3. 前端的模型 Base URL 配置为 `/api`，对应 `functions/api/` 下的 Pages Functions。
4. 对外开放前配置访问控制和请求限额。上游密钥通过托管服务的环境变量维护。

## 验证

| 检查 | 操作 |
| --- | --- |
| 数据保存与迁移 | 添加饮食和训练记录，刷新核对；导出 JSON 后在干净浏览器中导入 |
| 缓存与安装 | 用 HTTPS 打开，确认 Service Worker 注册，断网刷新已缓存页面 |
| AI 功能与回退 | 分别试用已配置模型和本地 Mock，检查输出的来源标记 |
| Mock 样例 | 运行 `node test-ai-mock.mjs`，检查脚本中的输出断言 |
