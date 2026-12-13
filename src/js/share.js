/**
 * 礼物打包、离线单文件 HTML 导出与在线分享链接加载
 */

const SHARE_LIMIT_BYTES = 30 * 1024 * 1024; // 30 MB
const GIFT_SCRIPT_ID = 'xmas-gift-data';

// 在离线单文件打开时，提前捕获干净的初始文档快照，供二次导出使用
const INITIAL_OFFLINE_HTML =
  typeof location !== 'undefined' && location.protocol === 'file:'
    ? '<!DOCTYPE html>\n' + document.documentElement.outerHTML
    : null;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      resolve({
        type: blob.type || 'application/octet-stream',
        data: str.slice(str.indexOf(',') + 1),
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function base64ToBlob(type, base64) {
  const res = await fetch(`data:${type || 'application/octet-stream'};base64,${base64}`);
  return res.blob();
}

/**
 * 将当前整棵圣诞树（照片/视频/文字/主题/音乐）序列化为可传输的礼盒 JSON
 */
export async function serializeGift({ settings, items, customTrack, musicOn }) {
  const photos = [];
  for (const it of items.slice(0, 24)) {
    const entry = {
      id: it.id,
      kind: it.kind || 'media',
      demoStyle: it.demoStyle || undefined,
      caption: (it.caption || '').slice(0, 40),
      backNote: (it.backNote || '').slice(0, 260),
      date: (it.date || '').slice(0, 24),
    };
    if (it.blob) {
      const encoded = await blobToBase64(it.blob);
      entry.mime = it.mime || encoded.type;
      entry.data = encoded.data;
    }
    photos.push(entry);
  }

  let music = null;
  if (customTrack && customTrack.blob) {
    const encoded = await blobToBase64(customTrack.blob);
    music = {
      name: (customTrack.name || '自定义音乐').slice(0, 60),
      mime: encoded.type,
      data: encoded.data,
    };
  }

  const payload = {
    v: 1,
    title: (settings.title || 'Merry Christmas').slice(0, 32),
    greeting: (settings.greeting || '').slice(0, 60),
    theme: settings.theme || 'champagne',
    customColors: settings.customColors || null,
    songId: settings.songId || 'silentNight',
    musicOn: Boolean(musicOn),
    photos,
    music,
  };

  const json = JSON.stringify(payload);
  if (json.length > SHARE_LIMIT_BYTES) {
    throw new Error('礼盒体积超过 30 MB 上限，请减少视频体积或照片数量后再试');
  }
  return { payload, json };
}

/**
 * 反序列化礼盒 JSON，还原为可渲染的 Blob 对象数组
 */
export async function deserializeGift(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const photos = [];
  if (Array.isArray(payload.photos)) {
    for (let i = 0; i < Math.min(payload.photos.length, 24); i++) {
      const raw = payload.photos[i];
      const item = {
        id: raw.id || `gift-${i}`,
        kind: raw.kind || (raw.data ? 'media' : 'demo'),
        demoStyle: raw.demoStyle,
        caption: raw.caption || '',
        backNote: raw.backNote || '',
        date: raw.date || '2026.12.25',
        order: i,
      };
      if (raw.data) {
        item.mime = raw.mime || 'image/jpeg';
        item.blob = await base64ToBlob(item.mime, raw.data);
      }
      photos.push(item);
    }
  }

  let customTrack = null;
  if (payload.music && payload.music.data) {
    customTrack = {
      name: payload.music.name || '专属音乐',
      blob: await base64ToBlob(payload.music.mime || 'audio/mpeg', payload.music.data),
    };
  }

  return {
    settings: {
      title: payload.title || 'Merry Christmas',
      greeting: payload.greeting || '',
      theme: payload.theme || 'champagne',
      customColors: payload.customColors || null,
      songId: payload.songId || 'silentNight',
    },
    musicOn: Boolean(payload.musicOn),
    photos,
    customTrack,
  };
}

/**
 * 启动时检测当前页面是否通过在线链接 (?g=xxx) 或离线单文件内嵌数据打开
 */
export async function loadIncomingGift() {
  // 1) 在线分享链接 ?g=<id>
  const params = new URLSearchParams(location.search);
  const shareId = params.get('g');
  if (shareId && /^[a-zA-Z0-9_-]{4,32}$/.test(shareId)) {
    const res = await fetch(`/api/share/${encodeURIComponent(shareId)}`);
    if (!res.ok) {
      throw new Error('这份在线圣诞礼盒已过期或不存在');
    }
    const payload = await res.json();
    return { source: 'link', gift: await deserializeGift(payload) };
  }

  // 2) 离线单文件内嵌 JSON
  const embedded = document.getElementById(GIFT_SCRIPT_ID);
  if (embedded && embedded.textContent && embedded.textContent.trim().length > 2) {
    try {
      const payload = JSON.parse(embedded.textContent);
      return { source: 'offline', gift: await deserializeGift(payload) };
    } catch {}
  }

  return null;
}

/**
 * 导出全离线自包含 HTML 文件（双击即可在任意电脑/手机浏览器打开）
 */
export async function exportOfflineHTML(giftBundle) {
  const { json } = await serializeGift(giftBundle);
  let templateHtml = INITIAL_OFFLINE_HTML;

  if (!templateHtml) {
    const res = await fetch('/offline.html');
    if (!res.ok) {
      throw new Error('未能获取离线单文件模板 (/offline.html)，请先执行构建脚本');
    }
    templateHtml = await res.text();
  }

  // 安全转义 </script> 防止破坏 HTML 结构
  const safeJson = json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const tag = `<script id="${GIFT_SCRIPT_ID}" type="application/json">${safeJson}</script>`;

  // 移除旧的内嵌礼物数据并写入新数据
  const existingRe = new RegExp(`<script id="${GIFT_SCRIPT_ID}"[^>]*>[\\s\\S]*?<\\/script>`, 'i');
  let outputHtml;
  if (existingRe.test(templateHtml)) {
    outputHtml = templateHtml.replace(existingRe, tag);
  } else {
    outputHtml = templateHtml.replace('</body>', `${tag}\n</body>`);
  }

  const blob = new Blob([outputHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Merry-Christmas-Gift.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob.size;
}

/**
 * 上传到在线分享接口（支持自建服务器或 Cloudflare R2），返回完整分享 URL
 */
export async function createShareLink(giftBundle) {
  if (location.protocol === 'file:') {
    throw new Error('本地离线打开模式下无法生成在线链接，请使用「导出离线礼盒」或部署至网页服务器');
  }
  const { json } = await serializeGift(giftBundle);
  const res = await fetch('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: json,
  });
  if (!res.ok) {
    let msg = `分享服务返回错误 (${res.status})`;
    try {
      const err = await res.json();
      if (err && err.error) msg = err.error;
    } catch {}
    throw new Error(msg);
  }
  const data = await res.json();
  const shareUrl = `${location.origin}${location.pathname}?g=${encodeURIComponent(data.id)}`;
  return { id: data.id, url: shareUrl, expiresDays: data.expiresDays || 30 };
}
