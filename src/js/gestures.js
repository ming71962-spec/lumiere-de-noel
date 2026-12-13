/**
 * MediaPipe 摄像头手势识别引擎（按需从 CDN 加载，本地浏览器端推理，画面绝不上传）
 * 支持：
 * - 握拳 (fist) -> 聚合圣诞树
 * - 张开手掌 (open) -> 绽放烟花
 * - 捏合 (pinch) -> 拿起镜头最近的拍立得卡片
 * - 手掌水平滑动 -> 优雅带动圣诞树旋转
 */

const MEDIAPIPE_BUNDLE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MEDIAPIPE_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 基于 21 个手部关键点比例判定手势（与镜头远近无关）
 */
function classifyHand(lm) {
  const wrist = lm[0];
  const palmSize = Math.max(0.05, dist2D(wrist, lm[9]));

  const tips = [8, 12, 16, 20];
  const pips = [6, 10, 14, 18];
  const extended = tips.map((tip, i) => dist2D(lm[tip], wrist) > dist2D(lm[pips[i]], wrist) * 1.12);
  const extCount = extended.filter(Boolean).length;

  const pinchDist = dist2D(lm[4], lm[8]) / palmSize;

  // 捏合：拇指与食指指尖紧贴，且至少有两根其他手指保持伸展（防止与握拳混淆）
  if (pinchDist < 0.34 && (extended[1] || extended[2] || extended[3])) {
    return 'pinch';
  }
  // 握拳：四指收拢
  if (extCount === 0) {
    return 'fist';
  }
  // 张开手掌：四指舒展且拇指外展
  const thumbOut = dist2D(lm[4], lm[17]) / palmSize > 0.72;
  if (extCount >= 4 && thumbOut) {
    return 'open';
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
    this.stream = null;
    this.rafId = 0;
    this.lastInfer = 0;

    // 防抖状态
    this.pendingGesture = 'neutral';
    this.pendingCount = 0;
    this.currentGesture = 'neutral';
    this.lastPalmX = null;
  }

  async start() {
    if (this.active || this.loading) return;
    this.loading = true;
    this._status('正在请求摄像头权限…');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: false,
      });
      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();

      if (!this.landmarker) {
        this._status('首次加载手势识别模型（约 8 MB）…');
        const visionMod = await import(/* @vite-ignore */ MEDIAPIPE_BUNDLE);
        const { FilesetResolver, HandLandmarker } = visionMod;
        const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
        this.landmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }

      this.active = true;
      this.loading = false;
      this._status('手势已就绪：握拳聚合 · 张开绽放 · 捏合看照片');
      this._loop();
    } catch (err) {
      this.loading = false;
      this.stop();
      throw err;
    }
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    this.currentGesture = 'neutral';
    this.lastPalmX = null;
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

    const accent = gesture === 'pinch' ? '#ffcf86' : gesture === 'open' ? '#9be8ff' : '#f2d398';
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
    // 约 16Hz 节流推理，保证主画面 60fps 零卡顿
    if (now - this.lastInfer < 60) return;
    if (!this.videoEl || this.videoEl.readyState < 2) return;
    this.lastInfer = now;

    let res;
    try {
      res = this.landmarker.detectForVideo(this.videoEl, now);
    } catch {
      return;
    }

    const lm = res && res.landmarks && res.landmarks[0];
    if (!lm) {
      this._clearCanvas();
      this.lastPalmX = null;
      this.pendingCount = 0;
      if (this.onAim) this.onAim(null, null);
      return;
    }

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

    // 4 帧连续确认防抖
    if (detected === this.pendingGesture) {
      this.pendingCount++;
    } else {
      this.pendingGesture = detected;
      this.pendingCount = 1;
    }

    if (this.pendingCount >= 4 && detected !== this.currentGesture) {
      this.currentGesture = detected;
      if (this.onGesture) this.onGesture(detected);
    }
  }
}
