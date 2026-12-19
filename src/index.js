// Cloudflare Worker: 静态资源 + AI 代理
// 路径:
//   /api/chat       -> DeepSeek 代理
//   /api/tavily     -> Tavily 搜索代理
//   其他路径        -> 静态资源 (index.html 等)

export default {
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);

      // 1) /api/chat -> DeepSeek
      if (url.pathname === "/api/chat" || url.pathname === "/api/vision") {
        return await handleChat(request, env);
      }

      // 2) /api/tavily -> Tavily 搜索代理
      if (url.pathname === "/api/tavily") {
        return await handleTavily(request, env);
      }

      // 3) 其它 -> 静态资源
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.log("[main] uncaught:", err.message, err.stack);
      return cors(json({ error: { message: "internal error: " + err.message } }, 500));
    }
  },
};

// ---------- DeepSeek ----------
async function handleChat(request, env) {
  if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (request.method !== "POST") return cors(json({ error: { message: "method not allowed" } }, 405));

  const apiKey = env.DEEPSEEK_KEY;
  if (!apiKey) return cors(json({ error: { message: "DeepSeek is not configured" } }, 503));

  let body;
  try { body = await request.json(); }
  catch (e) { return cors(json({ error: { message: "invalid json: " + e.message } }, 400)); }

  let r;
  try {
    r = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return cors(json({ error: { message: "upstream fetch failed: " + e.message } }, 502));
  }

  const text = await r.text();
  return cors(new Response(text, {
    status: r.status,
    headers: { "Content-Type": r.headers.get("Content-Type") || "application/json" },
  }));
}

// ---------- Tavily ----------
async function handleTavily(request, env) {
  if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (request.method !== "POST") return cors(json({ error: { message: "method not allowed" } }, 405));

  const apiKey = env.TAVILY_KEY;
  if (!apiKey) return cors(json({ error: { message: "Tavily is not configured" } }, 503));

  let body;
  try { body = await request.json(); }
  catch (e) { return cors(json({ error: { message: "invalid json: " + e.message } }, 400)); }

  let r;
  try {
    r = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return cors(json({ error: { message: "upstream fetch failed: " + e.message } }, 502));
  }

  const text = await r.text();
  return cors(new Response(text, {
    status: r.status,
    headers: { "Content-Type": r.headers.get("Content-Type") || "application/json" },
  }));
}

// ---------- helpers ----------
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const cors = (resp) => {
  const h = new Headers(resp.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  h.set("Access-Control-Allow-Headers", "Content-Type");
  return new Response(resp.body, { status: resp.status, headers: h });
};
