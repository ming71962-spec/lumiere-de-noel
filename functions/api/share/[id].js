import { ID_RE } from '../../../lib/gift.js';

export async function onRequestGet({ params, env }) {
  const id = params && params.id;
  if (!id || !ID_RE.test(id)) {
    return Response.json({ error: '无效的礼盒编号' }, { status: 400 });
  }
  if (!env || !env.XMAS_GIFTS) {
    return Response.json({ error: '服务端未绑定 R2 存储桶' }, { status: 503 });
  }
  const obj = await env.XMAS_GIFTS.get(`shares/${id}.json`);
  if (!obj) {
    return Response.json({ error: '礼盒不存在或已超过 30 天有效期' }, { status: 404 });
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
