// Cloudflare Pages Function: /api/tavily 代理 Tavily 搜索
// 环境变量 TAVILY_KEY 在 Cloudflare Dashboard 设置
export async function onRequestPost({ request, env }) {
  const { query } = await request.json().catch(() => ({}));
  if (!query) return json({ error: { message: 'query required' } }, 400);
  const r = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: env.TAVILY_KEY,
      query,
      max_results: 5,
      search_depth: 'basic',
      include_answer: true,
    }),
  });
  const data = await r.json().catch(() => ({}));
  // 转换为统一格式: { results, answer }
  const results = (data.results || []).map(x => ({
    title: x.title, url: x.url, content: x.content,
  }));
  return json({
    results,
    answer: data.answer || '',
    summary: results.map(x => `- ${x.title}\n  ${x.url}`).join('\n'),
  }, r.ok ? 200 : 500);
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