// Cloudflare Pages Function: DeepSeek 代理
// POST /api/chat 转发到 /v1/chat/completions。
// 在 Cloudflare Pages 项目的 Variables and Secrets 中配置 DEEPSEEK_KEY。
export async function onRequestPost({ request, env }) {
  const apiKey = env.DEEPSEEK_KEY;
  if (!apiKey) return json({ error: { message: 'DeepSeek is not configured' } }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: { message: 'invalid json' } }, 400); }

  // 仅放行 chat/completions
  const r = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  return new Response(text, {
    status: r.status,
    headers: {
      'Content-Type': r.headers.get('Content-Type') || 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });
