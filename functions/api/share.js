import { generateShareId, validateGiftPayload, EXPIRES_DAYS } from '../../lib/gift.js';

export async function onRequestPost({ request, env }) {
  if (!env || !env.XMAS_GIFTS) {
    return Response.json({ error: '服务端未绑定 R2 存储桶 (XMAS_GIFTS)' }, { status: 503 });
  }
  const raw = await request.text();
  const check = validateGiftPayload(raw);
  if (!check.ok) {
    return Response.json({ error: check.error }, { status: check.status });
  }

  const id = generateShareId(10);
  await env.XMAS_GIFTS.put(`shares/${id}.json`, check.json, {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });

  return Response.json({ id, expiresDays: EXPIRES_DAYS }, { status: 201 });
}
