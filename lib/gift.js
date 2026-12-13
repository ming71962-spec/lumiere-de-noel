/**
 * 圣诞礼盒分享校验与工具（Cloudflare Pages Functions 与 Node 自建服务共用）
 */

export const MAX_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_PHOTOS = 24;
export const EXPIRES_DAYS = 30;
export const ID_RE = /^[a-zA-Z0-9_-]{6,32}$/;

const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';

export function generateShareId(len = 10) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export function validateGiftPayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, status: 400, error: '请求体为空' };
  }
  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > MAX_BYTES) {
    return { ok: false, status: 413, error: '礼盒体积超过 30 MB 上限' };
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    return { ok: false, status: 400, error: '无效的 JSON 数据' };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, status: 400, error: '礼盒格式不正确' };
  }
  if (data.photos && (!Array.isArray(data.photos) || data.photos.length > MAX_PHOTOS)) {
    return { ok: false, status: 400, error: `拍立得数量不能超过 ${MAX_PHOTOS} 张` };
  }

  // 清洗关键字段防止异常超长文本
  const clean = {
    v: 1,
    title: String(data.title || 'Merry Christmas').slice(0, 32),
    greeting: String(data.greeting || '').slice(0, 60),
    theme: String(data.theme || 'champagne').slice(0, 24),
    customColors: data.customColors && typeof data.customColors === 'object' ? data.customColors : null,
    songId: String(data.songId || 'silentNight').slice(0, 24),
    musicOn: Boolean(data.musicOn),
    photos: Array.isArray(data.photos) ? data.photos.slice(0, MAX_PHOTOS) : [],
    music: data.music && typeof data.music === 'object' ? data.music : null,
  };

  return { ok: true, json: JSON.stringify(clean) };
}
