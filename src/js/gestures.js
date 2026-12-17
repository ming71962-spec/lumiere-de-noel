/**
 * MediaPipe 摄像头手势识别引擎（按需从 CDN 加载，本地浏览器端推理，画面绝不上传）
 * 方案一：四形态 + 烟花 + 拍立得完整单手手势控制
 * - ✊ 握拳 (fist)      -> 1. 皇家圣树 (tree)
 * - ✌️ 剪刀手 (victory)  -> 2. 童话城堡 (castle)
 * - 🖐 五指张开 (open)   -> 3. 星河绽放 (galaxy)
 * - 🤘 摇滚/比角 (horns) -> 4. 星穹圣冠 (carousel)
 * - ☝️ 单指指天 (point)  -> 发射童话烟花
 * - 👌 捏合 (pinch)     -> 抓取瞄准的拍立得照片
 * - 👋 手掌水平滑动      -> 优雅带动场景旋转
 */

const VISION_CDNS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18',
  'https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18',
  'https://gcore.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18',
  'https://unpkg.com/@mediapipe/tasks-vision@0.10.18',
];
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const GESTURE_ACCENTS = {
  fist: '#f2d398',
  victory: '#c4b5fd',
  open: '#9be8ff',
  horns: '#f9a8d4',
  point: '#fde047',
  pinch: '#ffcf86',
  neutral: '#e2e8f0',
};

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isAbortError(err) {
  return Boolean(err && (err.name === 'AbortError' || err.code === 20 || err.__gestureCancelled));
}

function makeCancelError() {
  const err = new Error('已取消手势启动');
  err.name = 'AbortError';
  err.__gestureCancelled = true;
  return err;
}

function isScriptOrNetworkEvent(err) {
  if (!err) return false;
  if (typeof Event !== 'undefined' && err instanceof Event) return true;
  if (Object.prototype.toString.call(err) === '[object Event]') return true;
  const msg = String(err.message || err);
  return /Failed to fetch|NetworkError|Importing a module script failed|error loading dynamically imported module|Load failed|HTTP \d+|超时/i.test(msg);
}

function normalizeError(err, stage) {
  if (isAbortError(err)) return err;
  if (err && err.__gestureFriendly) return err;

  let text = '';
  if (typeof Event !== 'undefined' && err instanceof Event) {
    const src = err.target && (err.target.src || err.target.href);
    text = src ? `资源脚本加载失败（${src}）` : '外部脚本/WASM 资源加载失败';
  } else if (err && typeof err.message === 'string' && err.message.trim()) {
    text = err.message.trim();
  } else if (typeof err === 'string' && err.trim()) {
    text = err.trim();
  } else {
    text = '未知错误';
  }

  const out = new Error(stage ? `${stage}：${text}` : text);
  out.__gestureFriendly = true;
  out.cause = err;
  return out;
}

function withTimeout(promise, ms, label, signal) {
  if (signal && signal.aborted) return Promise.reject(makeCancelError());
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      fn(val);
    };
    const onAbort = () => finish(reject, makeCancelError());
    const timer = setTimeout(() => {
      const err = new Error(`${label}超时（>${Math.round(ms / 1000)}s）`);
      err.__gestureTimeout = true;
      finish(reject, err);
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(promise).then(
      (v) => finish(resolve, v),
      (e) => finish(reject, e)
    );
  });
}

async function fetchBytesWithProgress(url, { signal, idleTimeoutMs = 25000, onProgress }) {
  const reqCtrl = new AbortController();
  let timedOut = false;
  let idleTimer = null;
  const resetTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      timedOut = true;
      reqCtrl.abort();
    }, idleTimeoutMs);
  };
  const onOuterAbort = () => reqCtrl.abort();
  if (signal) {
    if (signal.aborted) throw makeCancelError();
    signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  resetTimer();

  try {
    const resp = await fetch(url, { mode: 'cors', credentials: 'omit', signal: reqCtrl.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const total = Number(resp.headers.get('content-length') || 0);
    if (!resp.body || typeof resp.body.getReader !== 'function') {
      const buf = new Uint8Array(await resp.arrayBuffer());
      if (onProgress) onProgress(buf.byteLength, total || buf.byteLength);
      return buf;
    }

    const reader = resp.body.getReader();
    const chunks = [];
    let received = 0;
    let lastReport = 0;
    while (true) {
      resetTimer();
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      const now = performance.now();
      if (onProgress && (now - lastReport > 140 || (total && received >= total))) {
        lastReport = now;
        onProgress(received, total);
      }
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged;
  } catch (err) {
    if (signal && signal.aborted) throw makeCancelError();
    if (timedOut) throw new Error(`下载超时（>${Math.round(idleTimeoutMs / 1000)}s 无响应）`);
    throw err;
  } finally {
    clearTimeout(idleTimer);
    if (signal) signal.removeEventListener('abort', onOuterAbort);
  }
}

/**
 * 基于 21 个手部关键点比例判定手势（与镜头远近无关，加入伸直/卷曲死区防止过渡帧误触）
 */
export function classifyHand(lm) {
  const wrist = lm[0];
  const palmSize = Math.max(0.05, dist2D(wrist, lm[9]));

  const tips = [8, 12, 16, 20];
  const pips = [6, 10, 14, 18];
  const mcps = [5, 9, 13, 17];
  // 小指较短，伸展系数略微放宽以提升 🤘/🤟 摇滚手势识别舒适度
  const extRatios = [1.12, 1.12, 1.12, 1.08];

  const extended = tips.map((tip, i) => {
    const tipDist = dist2D(lm[tip], wrist);
    const pipDist = dist2D(lm[pips[i]], wrist);
    const mcpDist = dist2D(lm[mcps[i]], wrist);
    return tipDist > pipDist * extRatios[i] && tipDist > mcpDist * 1.18;
  });

  const curled = tips.map((tip, i) => {
    const tipDist = dist2D(lm[tip], wrist);
    const pipDist = dist2D(lm[pips[i]], wrist);
    return tipDist < pipDist * 1.06;
  });

  const extCount = extended.filter(Boolean).length;
  const pinchDist = dist2D(lm[4], lm[8]) / palmSize;

  // 1. 捏合：拇指与食指指尖紧贴，且中/无名/小指至少有一指保持伸展（防止与握拳混淆）
  if (pinchDist < 0.34 && (extended[1] || extended[2] || extended[3])) {
    return 'pinch';
  }

  // 2. 握拳：四指全部收拢
  if (extCount === 0 && curled[0] && curled[1] && curled[2] && curled[3]) {
    return 'fist';
  }

  // 3. 张开手掌：四指舒展且拇指外展
  const thumbOut = dist2D(lm[4], lm[17]) / palmSize > 0.72;
  if (extCount === 4 && thumbOut) {
    return 'open';
  }

  // 4. 剪刀手 ✌️：仅食指 + 中指伸展，无名指 + 小指明确收拢
  if (extended[0] && extended[1] && !extended[2] && !extended[3] && curled[2] && curled[3]) {
    return 'victory';
  }

  // 5. 摇滚 / 爱意手势 🤘/🤟：食指 + 小指伸展，中指 + 无名指明确收拢（拇指张合皆兼容）
  if (extended[0] && !extended[1] && !extended[2] && extended[3] && curled[1] && curled[2]) {
    return 'horns';
  }

  // 6. 单指指天 ☝️：仅食指伸展，其余三指明确收拢且非捏合
  if (extended[0] && !extended[1] && !extended[2] && !extended[3] && curled[1] && curled[2] && curled[3] && pinchDist > 0.42) {
    return 'point';
  }

  return 'neutral';
}

export class GestureController {
  constructor({ videoEl, canvasEl, onGesture, onPan, onAim, onStatus }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.onGesture = onGesture;
    this.onPan = onPan;
    this.onAim = onAim;
    this.onStatus = onStatus;

    this.active = false;
    this.loading = false;
    this.landmarker = null;
    this.delegate = 'GPU';
    this.stream = null;
    this.rafId = 0;
    this.lastInfer = 0;
    this._lastInferTs = 0;
    this._lastVideoTime = -1;
    this._startSeq = 0;
    this._abortCtrl = null;
    this._modelBytes = null;

    // 防抖状态
    this.pendingGesture = 'neutral';
    this.pendingCount = 0;
    this.currentGesture = 'neutral';
    this.absentCount = 0;
    this.lastPalmX = null;
  }

  _assertEnvironment() {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      return;
    }
    const proto = typeof window !== 'undefined' && window.location ? window.location.protocol : '';
    let msg;
    if (proto === 'file:') {
      msg = '当前以本地文件（file://）打开，浏览器限制调用摄像头；请运行本地服务（http://127.0.0.1:8788）或通过 HTTPS 打开';
    } else if (typeof window !== 'undefined' && window.isSecureContext === false) {
      msg = '当前为非安全 HTTP 环境，浏览器禁止调用摄像头；请改用 HTTPS 或 http://localhost 打开';
    } else {
      msg = '当前浏览器不支持摄像头接口（mediaDevices.getUserMedia），请使用最新版 Chrome / Edge';
    }
    const err = new Error(msg);
    err.__gestureFriendly = true;
    throw err;
  }

  async _acquireCamera(signal) {
    const mapCamErr = (err) => {
      if (isAbortError(err)) return err;
      const name = err && err.name;
      let msg;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        msg = '摄像头权限被拒绝，请在浏览器地址栏允许访问后重试';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        msg = '未检测到可用摄像头设备';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        msg = '摄像头正被其他程序占用，请关闭会议/聊天软件的镜头后重试';
      } else if (name === 'SecurityError') {
        msg = '浏览器安全策略拦截了摄像头，请确认通过 HTTPS 或 http://localhost 打开（而非 file://）';
      } else if (name === 'OverconstrainedError') {
        msg = '摄像头不支持请求的分辨率参数';
      } else if (err && err.__gestureTimeout) {
        msg = '等待摄像头权限响应超时，请确认浏览器权限弹窗';
      } else {
        msg = (err && err.message) ? `打开摄像头失败：${err.message}` : '打开摄像头失败';
      }
      const out = new Error(msg);
      out.__gestureFriendly = true;
      return out;
    };

    try {
      return await withTimeout(
        navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' },
          audio: false,
        }),
        20000,
        '请求摄像头',
        signal
      );
    } catch (err) {
      if (isAbortError(err)) throw err;
      // 部分外接桌面摄像头拒绝 facingMode: 'user' 或指定分辨率，降级重试
      if (err && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
        try {
          return await withTimeout(
            navigator.mediaDevices.getUserMedia({ video: true, audio: false }),
            20000,
            '请求摄像头',
            signal
          );
        } catch (err2) {
          throw mapCamErr(err2);
        }
      }
      throw mapCamErr(err);
    }
  }

  async _ensureLandmarker(isCancelled, signal) {
    if (this.landmarker) return;

    // 1. 先单独拉取手势模型（~7.8 MB），支持进度显示、取消与 GPU->CPU 复用
    if (!this._modelBytes) {
      this._status('首次加载需约 17 MB：正在下载手势模型（0 / 7.8 MB）…');
      try {
        this._modelBytes = await fetchBytesWithProgress(HAND_MODEL_URL, {
          signal,
          idleTimeoutMs: 25000,
          onProgress: (received, total) => {
            if (isCancelled()) return;
            const recMb = (received / (1024 * 1024)).toFixed(1);
            const totMb = total ? (total / (1024 * 1024)).toFixed(1) : '7.8';
            this._status(`正在下载手势模型（${recMb} / ${totMb} MB）…`);
          },
        });
      } catch (err) {
        if (isCancelled() || isAbortError(err)) throw makeCancelError();
        const detail = (err && err.message) ? `（${err.message}）` : '';
        const out = new Error(`手势模型下载失败${detail}；请确认网络可访问 storage.googleapis.com（或检查代理）后重试`);
        out.__gestureFriendly = true;
        throw out;
      }
    }

    if (isCancelled()) throw makeCancelError();

    // 2. 轮询官方 NPM CDN 加载 MediaPipe 引擎与 WASM（~9.5 MB），并支持 GPU -> CPU 自动回退
    const errors = [];
    for (let i = 0; i < VISION_CDNS.length; i++) {
      if (isCancelled()) throw makeCancelError();
      const base = VISION_CDNS[i];
      const host = new URL(base).host;
      this._status(`正在加载识别引擎与 WASM（约 9.5 MB，节点 ${i + 1}/${VISION_CDNS.length}）…`);

      let visionMod;
      try {
        visionMod = await withTimeout(
          import(/* @vite-ignore */ `${base}/vision_bundle.mjs`),
          18000,
          `加载引擎脚本（${host}）`,
          signal
        );
      } catch (err) {
        if (isCancelled() || isAbortError(err)) throw makeCancelError();
        errors.push(`${host} 引擎脚本失败：${normalizeError(err).message}`);
        continue;
      }

      if (isCancelled()) throw makeCancelError();
      const { FilesetResolver, HandLandmarker } = visionMod || {};
      if (!FilesetResolver || !HandLandmarker) {
        errors.push(`${host} 模块导出不完整`);
        continue;
      }

      let fileset;
      try {
        fileset = await withTimeout(
          FilesetResolver.forVisionTasks(`${base}/wasm`),
          12000,
          `解析 WASM 路径（${host}）`,
          signal
        );
      } catch (err) {
        if (isCancelled() || isAbortError(err)) throw makeCancelError();
        errors.push(`${host} WASM 解析失败：${normalizeError(err).message}`);
        continue;
      }

      const delegates = ['GPU', 'CPU'];
      for (const delegate of delegates) {
        if (isCancelled()) throw makeCancelError();
        if (delegate === 'CPU') {
          this._status('GPU 初始化失败，正在切换 CPU 推理模式…');
        }
        try {
          // 拷贝副本防止 WASM 内部 transfer 导致下次重试 buffer 被 detach
          const modelCopy = new Uint8Array(this._modelBytes);
          const lm = await withTimeout(
            HandLandmarker.createFromOptions(fileset, {
              baseOptions: {
                modelAssetBuffer: modelCopy,
                delegate,
              },
              runningMode: 'VIDEO',
              numHands: 1,
              minHandDetectionConfidence: 0.55,
              minHandPresenceConfidence: 0.55,
              minTrackingConfidence: 0.5,
            }),
            26000,
            `初始化${delegate}推理（${host}）`,
            signal
          );
          if (isCancelled()) {
            try { lm.close(); } catch {}
            throw makeCancelError();
          }
          this.landmarker = lm;
          this.delegate = delegate;
          this._modelBytes = null;
          return;
        } catch (err) {
          if (isCancelled() || isAbortError(err)) throw makeCancelError();
          const msg = normalizeError(err).message;
          errors.push(`${host}[${delegate}]：${msg}`);
          // 若是脚本/WASM 网络加载失败，直接切下一个 CDN，不必在坏节点上再试 CPU
          if (delegate === 'GPU' && isScriptOrNetworkEvent(err)) {
            break;
          }
        }
      }
    }

    const last = errors.length ? errors[errors.length - 1] : '请检查网络与 WebGL 支持';
    const out = new Error(`所有识别引擎节点均初始化失败（${last}）；再点“手势”可取消或重试`);
    out.__gestureFriendly = true;
    throw out;
  }

  async start() {
    if (this.active) return true;
    if (this.loading) return false;

    const seq = ++this._startSeq;
    const ctrl = new AbortController();
    this._abortCtrl = ctrl;
    const signal = ctrl.signal;
    const isCancelled = () => seq !== this._startSeq || signal.aborted;

    this.loading = true;
    this._status('正在检查浏览器摄像头环境…');

    let acquiredStream = null;
    try {
      this._assertEnvironment();
      this._status('正在请求摄像头权限…（再次点击“手势”可取消）');

      acquiredStream = await this._acquireCamera(signal);
      if (isCancelled()) {
        acquiredStream.getTracks().forEach((t) => t.stop());
        return false;
      }

      this.stream = acquiredStream;
      if (this.videoEl) {
        this.videoEl.srcObject = this.stream;
        await withTimeout(this.videoEl.play(), 8000, '启动视频预览', signal);
      }
      if (isCancelled()) {
        this._releaseStream();
        return false;
      }

      await this._ensureLandmarker(isCancelled, signal);
      if (isCancelled()) {
        this._releaseStream();
        return false;
      }

      this.active = true;
      this.loading = false;
      this._abortCtrl = null;
      this._lastVideoTime = -1;
      const modeTag = this.delegate === 'CPU' ? 'CPU 兼容模式' : 'GPU 加速';
      this._status(`手势就绪（${modeTag}）· 左右移手可旋转视角`);
      this._loop();
      return true;
    } catch (err) {
      if (acquiredStream && acquiredStream !== this.stream) {
        acquiredStream.getTracks().forEach((t) => t.stop());
      }
      if (isCancelled() || isAbortError(err)) {
        if (seq === this._startSeq) {
          this.loading = false;
          this.active = false;
          this._abortCtrl = null;
          this._releaseStream();
        }
        return false;
      }
      this.loading = false;
      this.active = false;
      this._abortCtrl = null;
      this._releaseStream();
      throw normalizeError(err);
    }
  }

  _releaseStream() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
  }

  stop() {
    this._startSeq++;
    if (this._abortCtrl) {
      try { this._abortCtrl.abort(); } catch {}
      this._abortCtrl = null;
    }
    this.loading = false;
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this._releaseStream();
    this.currentGesture = 'neutral';
    this.pendingGesture = 'neutral';
    this.pendingCount = 0;
    this.absentCount = 0;
    this.lastPalmX = null;
    this._lastVideoTime = -1;
    this._clearCanvas();
  }

  _status(msg) {
    if (this.onStatus) this.onStatus(msg);
  }

  _clearCanvas() {
    if (this.ctx && this.canvasEl) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
  }

  _drawSkeleton(landmarks, gesture) {
    if (!this.ctx || !this.canvasEl) return;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    if (!landmarks) return;

    const accent = GESTURE_ACCENTS[gesture] || '#f2d398';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      // 镜像绘制以匹配前置镜头直觉
      ctx.moveTo((1 - pa.x) * w, pa.y * h);
      ctx.lineTo((1 - pb.x) * w, pb.y * h);
    }
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    for (const p of landmarks) {
      ctx.beginPath();
      ctx.arc((1 - p.x) * w, p.y * h, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _loop() {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    const now = performance.now();
    // 约 16Hz 节流推理，保证主画面流畅
    if (now - this.lastInfer < 60) return;
    if (!this.landmarker || !this.videoEl || this.videoEl.readyState < 2) return;
    if (this.videoEl.videoWidth === 0 || this.videoEl.videoHeight === 0) return;

    const vt = this.videoEl.currentTime;
    if (vt === this._lastVideoTime) return;
    this._lastVideoTime = vt;

    this.lastInfer = now;
    const ts = now > this._lastInferTs ? now : this._lastInferTs + 1;
    this._lastInferTs = ts;

    let res;
    try {
      res = this.landmarker.detectForVideo(this.videoEl, ts);
    } catch {
      return;
    }

    const lm = res && res.landmarks && res.landmarks[0];
    if (!lm) {
      this._clearCanvas();
      this.lastPalmX = null;
      this.pendingCount = 0;
      this.absentCount++;
      if (this.absentCount >= 5 && this.currentGesture !== 'neutral') {
        this.currentGesture = 'neutral';
        this.pendingGesture = 'neutral';
        if (this.onGesture) this.onGesture('neutral');
      }
      if (this.onAim) this.onAim(null, null);
      return;
    }
    this.absentCount = 0;

    const detected = classifyHand(lm);
    this._drawSkeleton(lm, detected);

    // 实时传递手部瞄准位置（镜像映射到 NDC -1..1，辅助绽放态明确锁定目标照片）
    if (this.onAim) {
      const aimX = ((1 - (lm[4].x + lm[8].x) * 0.5) * 2 - 1) * 0.85;
      const aimY = -(((lm[4].y + lm[8].y) * 0.5) * 2 - 1) * 0.75;
      this.onAim(aimX, aimY);
    }

    // 水平手掌微移旋转树体
    const palmX = 1 - lm[9].x;
    if (this.lastPalmX !== null && this.onPan) {
      const dx = palmX - this.lastPalmX;
      if (Math.abs(dx) > 0.004 && Math.abs(dx) < 0.25) {
        this.onPan(dx * 16.0);
      }
    }
    this.lastPalmX = palmX;

    // 5 帧连续确认防抖（约 0.3s 稳定保持，过滤张合过渡帧误触）
    if (detected === this.pendingGesture) {
      this.pendingCount++;
    } else {
      this.pendingGesture = detected;
      this.pendingCount = 1;
    }

    if (this.pendingCount >= 5 && detected !== this.currentGesture) {
      this.currentGesture = detected;
      if (this.onGesture) this.onGesture(detected);
    }
  }
}
