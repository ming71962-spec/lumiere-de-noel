# Lumière de Noël · 极致光影 3D 粒子圣诞树

基于 Three.js + 自定义 GLSL 着色器 + ACESFilmic 色调映射 + UnrealBloom 电影辉光打造的 3D 粒子圣诞树互动网页，支持绽放瞄准抓取 3D 拍立得照片、5 首经典圣诞原声背景音乐、摄像头手势互动与全离线单文件打包。

## 核心亮点

- **华丽多层光雕树体与星夜场景**
  - **粒子与挂饰体系**：36,000 颗 10 层云杉垂枝粒子 + 8,400 颗双螺旋脉冲流光金丝缎带 + 220 颗高光金属/玻璃挂球 + 110 颗多面体晶体宝石 + 5 层悬链珍珠挂饰（约 540 颗珠粒），结合程序化摄影棚 PMREM 环境反射与微光星芒。
  - **树底礼盒与顶星冠冕**：12 个主题配色奢华礼盒配金属丝带与立体蝴蝶结（绽放时平滑散开为下层星环）；树顶八芒+四芒复合星冠外环绕双层反向旋转金色光环与光学衍射十字耀斑。
  - **动态冰雪星夜**：丝绒夜空与银河星尘带、双层流动极光、5 条夜空划过流星、420 颗螺旋上升萤火虫微光、3,600 颗飘雪与 200 颗前景大光圈焦外散景，以及 12 瓣旋转冰晶星芒曼陀罗冰镜底座（带点击星辉涟漪）。
- **绽放照片 3D 精准瞄准与锁定抓取**
  - 支持聚合 ↔ 礼花星云平滑旋涡切换；散开后可通过鼠标悬停、视角中心自动锁定、顶部/底部 `‹` `›` 切换或摄像头手势准星实时瞄准具体某张照片。
  - 被锁定照片会高亮 **3D 金色四角取景框**、3D 实时跟随的 `#编号 · 标题` 悬浮标签及底部缩略图锁定胶囊，真正做到「所见即所抓」。
  - 内置 6 张程序绘制冬日插画明信片，支持上传最多 24 张本地照片/短视频，卡片可 180° 翻转查看与编辑背面私密悄悄话。
- **5 首经典圣诞原声 + 音乐律动 + 自定义音频**
  - 内置 5 首经典圣诞曲目真实录制 MP3，支持一键切歌、上传本地 MP3/WAV，并通过 Web Audio API `AnalyserNode` FFT 频谱驱动整棵树灯光与星辉律动（播放异常时自动回退至 Web Audio 八音盒合成器），配套星铃/散开/翻卡同调音效。
- **6 套高定主题 + 4 主色智能派生**
  - 香槟星耀、玫瑰流金、北境松林、极光霜雪、午夜星梦、绯红绒暖，亦支持自定义树身/灯光/点缀/夜空 4 色实时平滑过渡。
- **摄像头手势互动与快捷键**
  - 按需加载 MediaPipe Hand Landmarker（本地推理不上传画面），支持握拳聚合、张开绽放、手部瞄准并捏合抓取锁定照片、手掌左右微移旋转。
  - 常用快捷键：`Space` 聚合/绽放、`←`/`→` 切换锁定照片、`Enter` 抓取锁定照片、`S` 触发星粉瀑布、`H` 纯净录屏模式、`Esc` 退出聚焦。
- **网页版 & 全离线单文件双形态**
  - 本地运行 `python scripts/build.py` 即可生成网页版 `public/index.html` 与约 `5.9 MB` 的全离线自包含单文件 `public/offline.html`（内联 Three.js、样式脚本与 5 首 MP3，断网双击即可打开）。

## 本地构建与运行

### 1. 构建网页版与离线单文件（仅需 Python 3.7+，零第三方依赖）

```bash
python scripts/build.py
```

构建产物位于 `public/`（已加入 `.gitignore`，按需本地生成）：
- `public/index.html`：网页部署版（已本地化 Three.js 与音频资源）
- `public/offline.html`：全离线自包含单文件（约 5.9 MB，可直接发给朋友双击打开）

### 2. 启动本地预览与在线分享服务

Python 零依赖版：

```bash
python server/server.py
```

打开浏览器访问 `http://127.0.0.1:8788`。

Node.js 自建服务版：

```bash
node server/server.mjs
```

### 3. 部署到 Cloudflare Pages + R2（可选，启用在线短链分享）

1. 在 Cloudflare 创建名为 `xmas-gifts` 的 R2 存储桶，并添加 `shares/` 前缀的 30 天生命周期过期规则。
2. 运行 `python scripts/build.py` 生成 `public/`。
3. 使用 Wrangler 部署：`npx wrangler pages deploy public`（已包含 `wrangler.toml` 与 `functions/api/share*.js`）。

## 版权声明与致谢

- **代码许可**：本项目代码采用 [MIT License](./LICENSE) 开源。项目创意灵感参考 [Octy-10/xmas](https://github.com/Octy-10/xmas)（MIT License），视觉着色器、场景结构、交互系统与离线打包工具链均为全新重构实现。
- **依赖库**：`vendor/three/` 包含 [Three.js](https://threejs.org/) `r170`（MIT License）。
- **内置圣诞背景音乐（CC BY 4.0）**：`src/audio/` 中的 5 首圣诞曲目均由 Kevin MacLeod 创作并依据 [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) 授权使用（经统一响度裁剪、淡入淡出与 64 kbps 体积优化处理）：
  1. *Silent Night* — Kevin MacLeod ([incompetech.com](https://incompetech.com/))
  2. *Jingle Bells Calm* — Kevin MacLeod ([incompetech.com](https://incompetech.com/))
  3. *We Wish You a Merry Christmas* (`ISRC USUAN1100369`) — Kevin MacLeod ([incompetech.com](https://incompetech.com/) / [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3))
  4. *Dance of the Sugar Plum Fairy* — Kevin MacLeod ([incompetech.com](https://incompetech.com/))
  5. *Deck the Halls B* — Kevin MacLeod ([incompetech.com](https://incompetech.com/))
