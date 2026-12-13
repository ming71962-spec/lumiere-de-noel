#!/usr/bin/env python3
"""
构建脚本：
1. 生成 public/ 网页部署版（首屏快速加载，本地化 Three.js 零外链依赖）
2. 生成 public/offline.html 全离线自包含单文件（所有 CSS、JS、Three.js 内联，双击直接打开）
"""

import base64
import json
import pathlib
import posixpath
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
VENDOR = ROOT / 'vendor'
PUBLIC = ROOT / 'public'

IMPORT_RE = re.compile(r"""(\bfrom\s+)(['"])(\.\.?/[^'"]+)(['"])""")


def rewrite_relative_imports(code: str, virtual_path: str, prefix: str) -> str:
    """将模块内的相对路径导入改写为裸模块名，以便 importmap 映射到 data: URL"""
    cur_dir = posixpath.dirname(virtual_path)

    def repl(match):
        kw, q1, rel, q2 = match.groups()
        resolved = posixpath.normpath(posixpath.join(cur_dir, rel))
        return f"{kw}{q1}{prefix}{resolved}{q2}"

    return IMPORT_RE.sub(repl, code)


def to_data_url(js_text: str) -> str:
    b64 = base64.b64encode(js_text.encode('utf-8')).decode('ascii')
    return f"data:text/javascript;base64,{b64}"


def build_web():
    if PUBLIC.exists():
        shutil.rmtree(PUBLIC)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    # 复制静态资源
    shutil.copytree(SRC / 'styles', PUBLIC / 'styles')
    shutil.copytree(SRC / 'js', PUBLIC / 'js')
    if (SRC / 'audio').exists():
        shutil.copytree(SRC / 'audio', PUBLIC / 'audio')
    shutil.copytree(VENDOR / 'three', PUBLIC / 'vendor' / 'three')

    # 调整 public/index.html 中的 importmap 路径（相对于 public/）
    index_html = (SRC / 'index.html').read_text(encoding='utf-8')
    index_html = index_html.replace('../vendor/three/', './vendor/three/')
    (PUBLIC / 'index.html').write_text(index_html, encoding='utf-8')


def build_offline():
    html = (SRC / 'index.html').read_text(encoding='utf-8')
    css = (SRC / 'styles' / 'main.css').read_text(encoding='utf-8')

    imports = {}

    # 1. 内联 Three.js 核心与全部后处理插件
    three_root = VENDOR / 'three'
    three_core = (three_root / 'three.module.min.js').read_text(encoding='utf-8')
    imports['three'] = to_data_url(three_core)

    for p in sorted(three_root.rglob('*.js')):
        if p.name == 'three.module.min.js':
            continue
        rel = p.relative_to(three_root).as_posix()
        code = p.read_text(encoding='utf-8')
        rewritten = rewrite_relative_imports(code, rel, 'three/addons/')
        imports[f'three/addons/{rel}'] = to_data_url(rewritten)

    # 2. 内联应用自身全部 JS 模块
    js_root = SRC / 'js'
    app_code = ''
    for p in sorted(js_root.glob('*.js')):
        rel = p.name
        code = p.read_text(encoding='utf-8')
        rewritten = rewrite_relative_imports(code, rel, 'xmas/')
        if rel == 'app.js':
            app_code = rewritten
        else:
            imports[f'xmas/{rel}'] = to_data_url(rewritten)

    # 3. 拼装离线单文件 HTML
    # 去掉外部 Google Fonts 外链以避免断网环境阻塞（保留优雅系统衬线字体回退）
    html = re.sub(r'<link[^>]+fonts\.google[^>]+>\s*', '', html)
    html = re.sub(r'<link[^>]+fonts\.gstatic[^>]+>\s*', '', html)

    # 内联样式
    html = html.replace(
        '<link rel="stylesheet" href="./styles/main.css" />',
        f'<style>\n{css}\n</style>',
    )

    # 替换 importmap
    importmap_json = json.dumps({'imports': imports}, ensure_ascii=False)
    html = re.sub(
        r'<script type="importmap">[\s\S]*?</script>',
        lambda _: f'<script type="importmap">{importmap_json}</script>',
        html,
    )

    # 内联入口脚本（转义 </script> 以防意外截断）
    safe_app = app_code.replace('</script>', '<\\/script>')
    html = html.replace(
        '<script type="module" src="./js/app.js"></script>',
        f'<script type="module">\n{safe_app}\n</script>',
    )

    # 4. 内联 5 首经典圣诞 MP3 音频库到 offline.html，保证断网双击也能播放真音频
    audio_map = {
        'silentNight': 'silent-night.mp3',
        'jingleBells': 'jingle-bells.mp3',
        'merryXmas': 'we-wish-you.mp3',
        'sugarPlum': 'sugar-plum-fairy.mp3',
        'deckTheHalls': 'deck-the-halls.mp3',
    }
    audio_bank = {}
    audio_dir = SRC / 'audio'
    for song_id, fname in audio_map.items():
        p = audio_dir / fname
        if p.exists():
            b64 = base64.b64encode(p.read_bytes()).decode('ascii')
            audio_bank[song_id] = f'data:audio/mpeg;base64,{b64}'
    if audio_bank:
        bank_json = json.dumps(audio_bank, ensure_ascii=False)
        bank_tag = f'<script id="xmas-audio-bank" type="application/json">{bank_json}</script>\n'
        html = html.replace('</body>', bank_tag + '</body>')

    out_path = PUBLIC / 'offline.html'
    out_path.write_text(html, encoding='utf-8')
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f'[build] public/index.html + public/offline.html ({size_mb:.2f} MB) generated.')


if __name__ == '__main__':
    build_web()
    build_offline()
