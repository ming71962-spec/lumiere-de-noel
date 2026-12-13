import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateShareId, validateGiftPayload, ID_RE, MAX_BYTES, EXPIRES_DAYS } from '../lib/gift.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.SHARE_DATA_DIR || path.join(ROOT, 'data', 'shares');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const EXPIRES_MS = EXPIRES_DAYS * 86400 * 1000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BYTES) {
      const err = new Error('礼盒体积超过 30 MB 上限');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function cleanupExpired() {
  try {
    const files = await fs.readdir(DATA_DIR);
    const now = Date.now();
    for (const f of files) {
      if (!f.endsWith('.json')) continue;
      const fp = path.join(DATA_DIR, f);
      const st = await fs.stat(fp);
      if (now - st.mtimeMs > EXPIRES_MS) {
        await fs.unlink(fp).catch(() => {});
      }
    }
  } catch {}
}

await fs.mkdir(DATA_DIR, { recursive: true });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'POST' && pathname === '/api/share') {
      const raw = await readBody(req);
      const check = validateGiftPayload(raw);
      if (!check.ok) return sendJson(res, check.status, { error: check.error });
      const id = generateShareId(10);
      await fs.writeFile(path.join(DATA_DIR, `${id}.json`), check.json, 'utf8');
      cleanupExpired();
      return sendJson(res, 201, { id, expiresDays: EXPIRES_DAYS });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/share/')) {
      const id = pathname.slice('/api/share/'.length);
      if (!ID_RE.test(id)) return sendJson(res, 400, { error: '无效的礼盒编号' });
      const fp = path.join(DATA_DIR, `${id}.json`);
      try {
        const st = await fs.stat(fp);
        if (Date.now() - st.mtimeMs > EXPIRES_MS) {
          await fs.unlink(fp).catch(() => {});
          return sendJson(res, 404, { error: '礼盒已超过 30 天有效期' });
        }
        const content = await fs.readFile(fp);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        });
        return res.end(content);
      } catch {
        return sendJson(res, 404, { error: '礼盒不存在或已过期' });
      }
    }

    // 静态文件托管（可选，生产环境建议交由 Nginx）
    if (req.method === 'GET' || req.method === 'HEAD') {
      const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
      const fp = path.join(PUBLIC_DIR, safePath);
      if (!fp.startsWith(PUBLIC_DIR)) return sendJson(res, 403, { error: 'Forbidden' });
      try {
        const data = await fs.readFile(fp);
        const ext = path.extname(fp).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        return res.end(req.method === 'HEAD' ? undefined : data);
      } catch {
        return sendJson(res, 404, { error: 'Not Found' });
      }
    }

    sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    sendJson(res, err.status || 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[node-server] Lumiere de Noel listening on http://${HOST}:${PORT}`);
});
