#!/usr/bin/env python3
"""
零依赖 Python 本地与自建生产服务器（兼容 Python 3.7+）：
- 静态托管 public/ 目录（正确设置 ES Module JS MIME 类型）
- POST /api/share       保存圣诞礼盒 JSON 到本地磁盘（上限 30 MB / 24 张）
- GET  /api/share/<id>  读取礼盒 JSON（自动清理超过 30 天的过期文件）
"""

import json
import os
import pathlib
import re
import secrets
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / 'public'
DATA_DIR = pathlib.Path(os.environ.get('SHARE_DATA_DIR', str(ROOT / 'data' / 'shares')))
HOST = os.environ.get('HOST', '127.0.0.1')
PORT = int(os.environ.get('PORT', '8788'))

MAX_BYTES = 30 * 1024 * 1024
MAX_PHOTOS = 24
EXPIRES_DAYS = 30
EXPIRES_SECONDS = EXPIRES_DAYS * 86400
ID_RE = re.compile(r'^[a-zA-Z0-9_-]{6,32}$')
ALPHABET = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ'


def gen_id(length=10):
    return ''.join(secrets.choice(ALPHABET) for _ in range(length))


def cleanup_expired():
    if not DATA_DIR.exists():
        return
    now = time.time()
    for p in DATA_DIR.glob('*.json'):
        try:
            if now - p.stat().st_mtime > EXPIRES_SECONDS:
                p.unlink()
        except OSError:
            pass


class XmasHandler(SimpleHTTPRequestHandler):
    # 显式修正 Windows 上 .js/.mjs 被识别为 text/plain 导致 ESM 失败的问题
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.wasm': 'application/wasm',
        '.mp3': 'audio/mpeg',
    })

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def _send_json(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith('/api/share/'):
            share_id = parsed.path[len('/api/share/'):].strip('/')
            if not ID_RE.match(share_id):
                self._send_json(400, {'error': '无效的礼盒编号'})
                return
            fp = DATA_DIR / (share_id + '.json')
            if not fp.exists():
                self._send_json(404, {'error': '礼盒不存在或已过期'})
                return
            if time.time() - fp.stat().st_mtime > EXPIRES_SECONDS:
                try:
                    fp.unlink()
                except OSError:
                    pass
                self._send_json(404, {'error': '礼盒已超过 30 天有效期'})
                return
            data = fp.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'public, max-age=3600')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != '/api/share':
            self._send_json(404, {'error': 'Not Found'})
            return

        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            self._send_json(400, {'error': '无效的内容长度'})
            return

        if length <= 0:
            self._send_json(400, {'error': '请求体为空'})
            return
        if length > MAX_BYTES:
            self._send_json(413, {'error': '礼盒体积超过 30 MB 上限'})
            return

        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode('utf-8'))
        except Exception:
            self._send_json(400, {'error': '无效的 JSON 数据'})
            return

        if not isinstance(payload, dict):
            self._send_json(400, {'error': '礼盒格式不正确'})
            return

        photos = payload.get('photos') or []
        if not isinstance(photos, list) or len(photos) > MAX_PHOTOS:
            self._send_json(400, {'error': '拍立得数量不能超过 24 张'})
            return

        clean = {
            'v': 1,
            'title': str(payload.get('title') or 'Merry Christmas')[:32],
            'greeting': str(payload.get('greeting') or '')[:60],
            'theme': str(payload.get('theme') or 'champagne')[:24],
            'customColors': payload.get('customColors') if isinstance(payload.get('customColors'), dict) else None,
            'songId': str(payload.get('songId') or 'silentNight')[:24],
            'musicOn': bool(payload.get('musicOn')),
            'photos': photos[:MAX_PHOTOS],
            'music': payload.get('music') if isinstance(payload.get('music'), dict) else None,
        }

        DATA_DIR.mkdir(parents=True, exist_ok=True)
        cleanup_expired()

        share_id = gen_id(10)
        fp = DATA_DIR / (share_id + '.json')
        fp.write_text(json.dumps(clean, ensure_ascii=False), encoding='utf-8')
        self._send_json(201, {'id': share_id, 'expiresDays': EXPIRES_DAYS})


def main():
    if not PUBLIC_DIR.exists():
        print('[server] public/ 目录不存在，请先运行 python scripts/build.py', file=sys.stderr)
        sys.exit(1)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((HOST, PORT), XmasHandler)
    print(f'[server] Lumiere de Noel running at http://{HOST}:{PORT}')
    print(f'[server] Share storage: {DATA_DIR}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n[server] Stopped.')


if __name__ == '__main__':
    main()
