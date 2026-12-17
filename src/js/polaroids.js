import * as THREE from 'three';

/**
 * 默认预置的 6 张唯美程序化冬季明信片（无需外部图床，开箱即满屏高定氛围感）
 */
export const DEFAULT_POLAROIDS = [
  {
    id: 'demo-aurora-cabin',
    kind: 'demo',
    demoStyle: 'aurora',
    caption: '极光下的雪屋来信',
    backNote: '愿今年冬天所有的温柔与星光，都悄悄落在你的窗台。\n\n无论这一年走了多远，今晚请只负责开心。',
    date: '2026.12.24',
  },
  {
    id: 'demo-star-wheel',
    kind: 'demo',
    demoStyle: 'ferris',
    caption: '午夜摩天轮与落雪',
    backNote: '听说雪落在最高点的时候许愿会特别灵。\n\n所以把这一整棵星辰圣诞树，先提前送给你。',
    date: '2026.12.25',
  },
  {
    id: 'demo-warm-hearth',
    kind: 'demo',
    demoStyle: 'hearth',
    caption: '肉桂热红酒与壁炉',
    backNote: '窗外是零下的初雪，屋里是刚温好的苹果热红酒。\n\n愿你被爱包围，岁岁常暖。',
    date: '2026.12.25',
  },
  {
    id: 'demo-pine-moon',
    kind: 'demo',
    demoStyle: 'moon',
    caption: '松林月影与初雪',
    backNote: '点击下方「拍立得」按钮，可以把这里换成属于你们的真实照片和短视频。\n\n翻到背面还能写下只给 TA 看的悄悄话。',
    date: '2026.12.25',
  },
  {
    id: 'demo-golden-sleigh',
    kind: 'demo',
    demoStyle: 'starfield',
    caption: '银河驶来的金粉列车',
    backNote: '试试点一下树顶的那颗八芒星，会洒下整片金色星瀑。\n\n也可以张开手掌，把圣诞树化作漫天烟花。',
    date: '2026.12.25',
  },
  {
    id: 'demo-gift-ribbon',
    kind: 'demo',
    demoStyle: 'ribbon',
    caption: '拆开一份不会过期的冬日',
    backNote: 'Merry Christmas & Happy New Year.\n\n愿新的一年，所求皆如愿，所行化坦途。',
    date: '2026.12.25',
  },
];

function drawDemoArtwork(ctx, x, y, w, h, style) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (style === 'aurora') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#07142b');
    g.addColorStop(0.55, '#123a54');
    g.addColorStop(1, '#1e2c44');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    for (let i = 0; i < 3; i++) {
      const ag = ctx.createLinearGradient(x, y + 60, x + w, y + h * 0.55);
      ag.addColorStop(0, 'rgba(90,235,195,0)');
      ag.addColorStop(0.45, i === 1 ? 'rgba(130,175,255,0.45)' : 'rgba(92,240,198,0.5)');
      ag.addColorStop(1, 'rgba(165,120,255,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(x, y + h * (0.28 + i * 0.08));
      ctx.bezierCurveTo(x + w * 0.35, y + h * (0.08 + i * 0.06), x + w * 0.65, y + h * (0.45 - i * 0.05), x + w, y + h * 0.22);
      ctx.lineTo(x + w, y + h * 0.56);
      ctx.lineTo(x, y + h * 0.56);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#dce8f6';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.78);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.68, x + w, y + h * 0.8);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.fill();

    const cx = x + w * 0.52;
    const cy = y + h * 0.72;
    ctx.fillStyle = '#2b2430';
    ctx.fillRect(cx - 46, cy - 36, 92, 56);
    ctx.beginPath();
    ctx.moveTo(cx - 60, cy - 34);
    ctx.lineTo(cx, cy - 78);
    ctx.lineTo(cx + 60, cy - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd98c';
    ctx.shadowColor = '#ffbe55';
    ctx.shadowBlur = 24;
    ctx.fillRect(cx - 24, cy - 18, 22, 22);
    ctx.fillRect(cx + 8, cy - 18, 20, 22);
    ctx.shadowBlur = 0;
  } else if (style === 'ferris') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#0a0c24');
    g.addColorStop(0.65, '#291b42');
    g.addColorStop(1, '#4f2c48');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    const cx = x + w * 0.5;
    const cy = y + h * 0.48;
    const R = w * 0.31;
    ctx.strokeStyle = 'rgba(255,224,166,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? '#ffe5a8' : '#ffb3c6';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.45, y + h);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + R * 0.45, y + h);
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (style === 'hearth') {
    const g = ctx.createRadialGradient(x + w * 0.5, y + h * 0.62, 18, x + w * 0.5, y + h * 0.5, w * 0.72);
    g.addColorStop(0, '#ffba66');
    g.addColorStop(0.35, '#a8442a');
    g.addColorStop(0.75, '#3b171b');
    g.addColorStop(1, '#18090c');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    for (let i = 0; i < 26; i++) {
      const bx = x + ((i * 89) % w);
      const by = y + ((i * 137) % h);
      const br = 12 + (i % 5) * 9;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,226,158,0.22)' : 'rgba(255,154,108,0.16)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,235,205,0.88)';
    ctx.beginPath();
    ctx.roundRect(x + w * 0.36, y + h * 0.54, w * 0.28, h * 0.28, 16);
    ctx.fill();
    ctx.fillStyle = '#99242f';
    ctx.fillRect(x + w * 0.39, y + h * 0.59, w * 0.22, h * 0.17);
  } else if (style === 'moon') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#07131e');
    g.addColorStop(0.6, '#143340');
    g.addColorStop(1, '#1e4648');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#fff5da';
    ctx.shadowColor = '#ffe4a8';
    ctx.shadowBlur = 42;
    ctx.beginPath();
    ctx.arc(x + w * 0.52, y + h * 0.34, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#091a1c';
    for (let i = 0; i < 7; i++) {
      const tx = x + (i / 6) * w;
      const th = h * (0.28 + (i % 3) * 0.09);
      ctx.beginPath();
      ctx.moveTo(tx, y + h - th);
      ctx.lineTo(tx - 58, y + h);
      ctx.lineTo(tx + 58, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'starfield') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#080a1c');
    g.addColorStop(0.5, '#191d42');
    g.addColorStop(1, '#312142');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    const mg = ctx.createLinearGradient(x, y + h * 0.78, x + w, y + h * 0.22);
    mg.addColorStop(0, 'rgba(255,216,136,0.0)');
    mg.addColorStop(0.5, 'rgba(255,224,158,0.52)');
    mg.addColorStop(1, 'rgba(244,184,210,0.0)');
    ctx.strokeStyle = mg;
    ctx.lineWidth = 48;
    ctx.beginPath();
    ctx.moveTo(x - 20, y + h * 0.8);
    ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.45, x + w + 20, y + h * 0.2);
    ctx.stroke();

    ctx.fillStyle = '#fff5d6';
    for (let i = 0; i < 36; i++) {
      const sx = x + ((i * 73 + 21) % w);
      const sy = y + ((i * 119 + 33) % h);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#2a0f1c');
    g.addColorStop(0.55, '#591e32');
    g.addColorStop(1, '#26111c');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    const rg = ctx.createLinearGradient(x, y, x + w, y + h);
    rg.addColorStop(0, '#f7dd9c');
    rg.addColorStop(0.5, '#fff3cf');
    rg.addColorStop(1, '#d8a454');
    ctx.fillStyle = rg;
    ctx.fillRect(x + w * 0.45, y, w * 0.1, h);
    ctx.fillRect(x, y + h * 0.45, w, h * 0.1);

    ctx.strokeStyle = '#fff2cc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.37, y + h * 0.41, 44, 24, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.63, y + h * 0.41, 44, 24, 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,252,244,0.75)';
  for (let i = 0; i < 40; i++) {
    const sx = x + ((i * 97 + 13) % w);
    const sy = y + ((i * 61 + 29) % h);
    const r = 1.2 + (i % 3) * 0.9;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const vig = ctx.createRadialGradient(x + w / 2, y + h / 2, w * 0.25, x + w / 2, y + h / 2, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,8,16,0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

function drawCoverMedia(ctx, media, x, y, w, h) {
  const mw = media.videoWidth || media.naturalWidth || media.width || w;
  const mh = media.videoHeight || media.naturalHeight || media.height || h;
  if (!mw || !mh) return;
  const mediaRatio = mw / mh;
  const boxRatio = w / h;
  let sx = 0, sy = 0, sw = mw, sh = mh;
  if (mediaRatio > boxRatio) {
    sw = mh * boxRatio;
    sx = (mw - sw) / 2;
  } else {
    sh = mw / boxRatio;
    sy = (mh - sh) / 2;
  }
  ctx.drawImage(media, sx, sy, sw, sh, x, y, w, h);
}

function renderFrontCanvas(canvas, item, mediaEl) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  const paperGrad = ctx.createLinearGradient(0, 0, W, H);
  paperGrad.addColorStop(0, '#fcfaf4');
  paperGrad.addColorStop(1, '#f1eadc');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(120,104,84,0.035)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 79) % W, (i * 113) % H, 2, 2);
  }

  const pad = Math.round(W * 0.068);
  const imgW = W - pad * 2;
  const imgH = Math.round(imgW * 1.02);

  ctx.fillStyle = '#151822';
  ctx.fillRect(pad, pad, imgW, imgH);

  if (mediaEl) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, imgW, imgH);
    ctx.clip();
    drawCoverMedia(ctx, mediaEl, pad, pad, imgW, imgH);
    ctx.restore();
  } else {
    drawDemoArtwork(ctx, pad, pad, imgW, imgH, item.demoStyle || 'aurora');
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, imgW, imgH);

  const caption = (item.caption || '').trim();
  ctx.fillStyle = '#332d28';
  ctx.font = '500 28px "LXGW WenKai", "STKaiti", "Kaiti SC", "PingFang SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textY = pad + imgH + (H - pad - imgH) * 0.46;
  ctx.fillText(caption || 'Merry Christmas', W / 2, textY, imgW - 12);

  ctx.fillStyle = 'rgba(130,112,92,0.52)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(item.date || 'Noel 2026', W - pad, H - 18);

  ctx.fillStyle = 'rgba(180,155,112,0.45)';
  ctx.beginPath();
  ctx.arc(W / 2, pad * 0.46, 5, 0, Math.PI * 2);
  ctx.fill();
}

function renderBackCanvas(canvas, item) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#faf5ea');
  bg.addColorStop(1, '#efe4d0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const m = 24;
  ctx.strokeStyle = 'rgba(176,140,86,0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);
  ctx.strokeStyle = 'rgba(176,140,86,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m + 8, m + 8, W - (m + 8) * 2, H - (m + 8) * 2);

  ctx.save();
  ctx.translate(W - 92, 86);
  ctx.rotate(-0.14);
  ctx.strokeStyle = 'rgba(176,102,88,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(176,102,88,0.6)';
  ctx.font = '600 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('NORTH POLE', 0, -6);
  ctx.font = '10px Georgia, serif';
  ctx.fillText('DEC 25', 0, 10);
  ctx.restore();

  ctx.fillStyle = 'rgba(130,104,72,0.72)';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Secret Note · 背面悄悄话', 46, 72);

  ctx.strokeStyle = 'rgba(160,136,102,0.16)';
  ctx.lineWidth = 1;
  for (let ly = 148; ly <= H - 110; ly += 44) {
    ctx.beginPath();
    ctx.moveTo(46, ly);
    ctx.lineTo(W - 46, ly);
    ctx.stroke();
  }

  const note = (item.backNote || '点击下方「编辑文字」，写下只想给 TA 看的背面悄悄话。').trim();
  ctx.fillStyle = '#3c3128';
  ctx.font = '24px "LXGW WenKai", "STKaiti", "Kaiti SC", "PingFang SC", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const maxW = W - 92;
  let y = 140;
  const paragraphs = note.split('\n');
  for (const para of paragraphs) {
    if (!para) {
      y += 28;
      continue;
    }
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, 46, y);
        line = ch;
        y += 44;
        if (y > H - 110) break;
      } else {
        line = test;
      }
    }
    if (line && y <= H - 110) {
      ctx.fillText(line, 46, y);
      y += 44;
    }
  }

  ctx.fillStyle = 'rgba(130,104,72,0.75)';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`— ${item.date || '2026.12.25'}`, W - 46, H - 54);
}

/**
 * 构建 3D 鎏金目标锁定框（围绕当前将被抓取的照片发光脉冲）
 */
function buildTargetHaloTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 310;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // 柔和外框光晕
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.92)';
  ctx.lineWidth = 5;
  ctx.shadowColor = '#ffd57a';
  ctx.shadowBlur = 20;
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28);

  // 四角高亮瞄准折角
  ctx.strokeStyle = '#fff6d8';
  ctx.lineWidth = 7;
  ctx.shadowBlur = 12;
  const m = 8;
  const L = 34;
  const corners = [
    [[m, m + L], [m, m], [m + L, m]],
    [[c.width - m - L, m], [c.width - m, m], [c.width - m, m + L]],
    [[m, c.height - m - L], [m, c.height - m], [m + L, c.height - m]],
    [[c.width - m - L, c.height - m], [c.width - m, c.height - m], [c.width - m, c.height - m - L]],
  ];
  for (const pts of corners) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PolaroidManager {
  constructor(xmasScene) {
    this.xmasScene = xmasScene;
    this.group = new THREE.Group();
    this.xmasScene.treeRoot.add(this.group);

    this.items = [];
    this.cards = [];
    this.focusedId = null;
    this.hoveredId = null;
    this.targetedId = null;
    this.manualTargetId = null;
    this.manualTargetUntil = 0;
    this.gestureActive = false;
    this.gestureAimNDC = null; // { x, y } in [-1, 1]

    this.flipped = false;
    this.flipAngle = 0;
    this.pointerTilt = { x: 0, y: 0 };

    this.cardW = 1.06;
    this.cardH = 1.28;
    this.cardGeo = new THREE.BoxGeometry(this.cardW, this.cardH, 0.022);
    this.edgeMat = new THREE.MeshStandardMaterial({
      color: '#e8dfd0',
      roughness: 0.72,
      metalness: 0.05,
    });

    this.haloTex = buildTargetHaloTexture();
    this.haloGeo = new THREE.PlaneGeometry(this.cardW * 1.18, this.cardH * 1.16);

    // 复用临时对象消除每帧 GC 抖动
    this._tmpWorldPos = new THREE.Vector3();
    this._tmpProj = new THREE.Vector3();
    this._tmpForward = new THREE.Vector3();
    this._tmpFocusWorldPos = new THREE.Vector3();
    this._tmpFocusLocalPos = new THREE.Vector3();
    this._tmpCamLocalPos = new THREE.Vector3();
    this._tmpPos = new THREE.Vector3();
    this._tmpToCamDir = new THREE.Vector3();
    this._tmpTopWorld = new THREE.Vector3();
    this._tmpInvRootMat = new THREE.Matrix4();
    this._tmpInvRootQuat = new THREE.Quaternion();
    this._tmpTiltEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._tmpTiltQuat = new THREE.Quaternion();
    this._tmpFocusWorldQuat = new THREE.Quaternion();
    this._tmpFocusLocalQuat = new THREE.Quaternion();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpLookDummy = new THREE.Object3D();

    // 供 UI 消费的最新锁定态
    this.targetHudState = {
      visible: false,
      id: null,
      index: 0,
      total: 0,
      caption: '',
      thumbUrl: '',
      isHovered: false,
      screenX: 0,
      screenY: 0,
      inViewport: false,
    };
  }

  setPointerTilt(nx, ny) {
    this.pointerTilt.x = nx;
    this.pointerTilt.y = ny;
  }

  setHoveredId(id) {
    this.hoveredId = id;
    if (id) {
      this.manualTargetId = null;
    }
  }

  setGestureActive(active) {
    this.gestureActive = Boolean(active);
    if (!active) this.gestureAimNDC = null;
  }

  setGestureAim(nx, ny) {
    if (typeof nx === 'number' && typeof ny === 'number') {
      this.gestureAimNDC = { x: nx, y: ny };
    } else {
      this.gestureAimNDC = null;
    }
  }

  getItems() {
    return this.items;
  }

  getFocusedItem() {
    return this.items.find((it) => it.id === this.focusedId) || null;
  }

  getTargetedItem() {
    return this.items.find((it) => it.id === this.targetedId) || null;
  }

  getTargetHudState() {
    return this.targetHudState;
  }

  /**
   * 绽放态手动切换锁定下一张 / 上一张照片（并轻柔转到视野前方）
   */
  cycleTarget(step = 1) {
    if (this.cards.length === 0) return null;
    const curIdx = this.cards.findIndex((c) => c.id === this.targetedId);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + step + this.cards.length) % this.cards.length;
    const nextCard = this.cards[nextIdx];
    this.manualTargetId = nextCard.id;
    this.manualTargetUntil = performance.now() + 4500;
    this.targetedId = nextCard.id;
    return nextCard.item;
  }

  async loadItems(items) {
    this._disposeCards();
    this.items = items.slice(0, 24);
    const total = this.items.length;

    for (let i = 0; i < total; i++) {
      const card = await this._createCard(this.items[i], i, total);
      this.cards.push(card);
      this.group.add(card.mesh);
    }

    this._layoutCards();
    this.xmasScene.setPolaroidPickTargets(this.cards.map((c) => c.mesh));
  }

  async addItem(item) {
    if (this.items.length >= 24) {
      throw new Error('最多可挂 24 张照片或视频');
    }
    this.items.push(item);
    const card = await this._createCard(item, this.items.length - 1, this.items.length);
    this.cards.push(card);
    this.group.add(card.mesh);
    this._layoutCards();
    this.xmasScene.setPolaroidPickTargets(this.cards.map((c) => c.mesh));
    return card;
  }

  removeItem(id) {
    if (this.focusedId === id) this.unfocus();
    if (this.targetedId === id) this.targetedId = null;
    if (this.hoveredId === id) this.hoveredId = null;
    const idx = this.cards.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const [card] = this.cards.splice(idx, 1);
    this.items.splice(idx, 1);
    this._disposeSingleCard(card);
    this._layoutCards();
    this.xmasScene.setPolaroidPickTargets(this.cards.map((c) => c.mesh));
  }

  updateItemText(id, caption, backNote) {
    const item = this.items.find((it) => it.id === id);
    const card = this.cards.find((c) => c.id === id);
    if (!item || !card) return;
    item.caption = caption;
    item.backNote = backNote;
    renderFrontCanvas(card.frontCanvas, item, card.mediaEl);
    card.frontTex.needsUpdate = true;
    card.thumbUrl = this._makeThumb(card.frontCanvas);
    renderBackCanvas(card.backCanvas, item);
    card.backTex.needsUpdate = true;
  }

  _makeThumb(srcCanvas) {
    const t = document.createElement('canvas');
    t.width = 84;
    t.height = 100;
    t.getContext('2d').drawImage(srcCanvas, 0, 0, t.width, t.height);
    return t.toDataURL('image/jpeg', 0.78);
  }

  async _createCard(item, index) {
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 512;
    frontCanvas.height = 616;
    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 616;

    let mediaEl = null;
    let isVideo = false;
    let objectUrl = null;

    if (item.blob) {
      objectUrl = URL.createObjectURL(item.blob);
      if (item.mime && item.mime.startsWith('video/')) {
        isVideo = true;
        mediaEl = document.createElement('video');
        mediaEl.src = objectUrl;
        mediaEl.muted = true;
        mediaEl.loop = true;
        mediaEl.playsInline = true;
        mediaEl.crossOrigin = 'anonymous';
        try {
          await new Promise((resolve) => {
            mediaEl.onloadeddata = resolve;
            mediaEl.onerror = resolve;
            setTimeout(resolve, 1800);
          });
          mediaEl.play().catch(() => {});
        } catch {}
      } else {
        mediaEl = new Image();
        mediaEl.src = objectUrl;
        await new Promise((resolve) => {
          mediaEl.onload = resolve;
          mediaEl.onerror = resolve;
        });
      }
    }

    renderFrontCanvas(frontCanvas, item, mediaEl);
    renderBackCanvas(backCanvas, item);
    const thumbUrl = this._makeThumb(frontCanvas);

    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = 4;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = 4;

    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.56,
      metalness: 0.04,
      emissive: '#ffffff',
      emissiveMap: frontTex,
      emissiveIntensity: 0.34,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.64,
      metalness: 0.03,
      emissive: '#ffffff',
      emissiveMap: backTex,
      emissiveIntensity: 0.3,
    });

    const materials = [this.edgeMat, this.edgeMat, this.edgeMat, this.edgeMat, frontMat, backMat];
    const mesh = new THREE.Mesh(this.cardGeo, materials);
    mesh.userData.polaroidId = item.id;

    // 3D 鎏金目标锁定框（正反双面可见，绽放/悬停锁定时脉冲发光）
    const haloMat = new THREE.MeshBasicMaterial({
      map: this.haloTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloMesh = new THREE.Mesh(this.haloGeo, haloMat);
    haloMesh.position.z = 0.018;
    mesh.add(haloMesh);

    return {
      id: item.id,
      item,
      mesh,
      haloMesh,
      haloMat,
      frontCanvas,
      backCanvas,
      thumbUrl,
      frontTex,
      backTex,
      frontMat,
      backMat,
      mediaEl,
      isVideo,
      objectUrl,
      videoTick: 0,
      treePos: new THREE.Vector3(),
      treeQuat: new THREE.Quaternion(),
      burstPos: new THREE.Vector3(),
      burstQuat: new THREE.Quaternion(),
      phase: index * 1.17 + 0.4,
      focusMix: 0,
      targetMix: 0,
    };
  }

  _layoutCards() {
    const n = this.cards.length;
    if (n === 0) return;

    const dummy = new THREE.Object3D();
    const golden = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < n; i++) {
      const card = this.cards[i];
      const t = n === 1 ? 0.5 : i / (n - 1);
      const h01 = 0.14 + t * 0.66;
      const y = -3.75 + h01 * 8.0;
      const r = Math.pow(1 - h01, 0.88) * 2.98 + 0.58;
      const angle = i * golden * 2.1 + 0.5;

      card.treePos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.position.copy(card.treePos);
      dummy.lookAt(Math.cos(angle) * (r + 3), y + 0.25, Math.sin(angle) * (r + 3));
      dummy.rotateZ((i % 2 === 0 ? 1 : -1) * (0.06 + (i % 3) * 0.03));
      card.treeQuat.copy(dummy.quaternion);

      // 烟花绽放态：优雅环绕观众的星河画廊（正面朝外面对镜头，层次清晰不遮挡）
      const bAngle = (i / n) * Math.PI * 2;
      const bR = 5.8 + (i % 2) * 0.85;
      const bY = 0.38 + Math.sin(i * 1.75) * 1.35;
      card.burstPos.set(Math.cos(bAngle) * bR, bY, Math.sin(bAngle) * bR);
      dummy.position.copy(card.burstPos);
      dummy.lookAt(0, bY * 0.6, 0);
      dummy.rotateY(Math.PI);
      card.burstQuat.copy(dummy.quaternion);
    }
  }

  focus(id) {
    if (!this.cards.some((c) => c.id === id)) return null;
    this.focusedId = id;
    this.flipped = false;
    this.xmasScene.setFocusDim(true);
    return this.getFocusedItem();
  }

  /**
   * 优先抓取当前已明确锁定高亮的那张照片（所见即所抓）；若无锁定则取最近卡片
   */
  focusTargeted() {
    if (this.targetedId && this.cards.some((c) => c.id === this.targetedId)) {
      return this.focus(this.targetedId);
    }
    return this.focusNearestToCamera();
  }

  focusNearestToCamera() {
    if (this.cards.length === 0) return null;
    const camPos = this.xmasScene.camera.position;
    const tmp = new THREE.Vector3();
    let best = null;
    let bestDist = Infinity;
    for (const c of this.cards) {
      c.mesh.getWorldPosition(tmp);
      const d = tmp.distanceTo(camPos);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best ? this.focus(best.id) : null;
  }

  toggleFlip() {
    if (!this.focusedId) return false;
    this.flipped = !this.flipped;
    return this.flipped;
  }

  unfocus() {
    this.focusedId = null;
    this.flipped = false;
    this.xmasScene.setFocusDim(false);
  }

  /**
   * 实时计算当前“即将被抓取”的锁定照片（悬停优先，其次绽放态/手势态按视野中心+距离综合锁定）
   */
  _resolveTarget(cam) {
    const scatterActive = this.xmasScene.scatter > 0.25;
    if (this.focusedId || this.cards.length === 0) {
      this.targetedId = null;
      return;
    }

    // 1. 鼠标直接悬停某张照片 → 立即精准锁定
    if (this.hoveredId && this.cards.some((c) => c.id === this.hoveredId)) {
      this.targetedId = this.hoveredId;
      return;
    }

    // 2. 手动按“上一张/下一张”后的短时锁定
    if (this.manualTargetId && performance.now() < this.manualTargetUntil && scatterActive) {
      if (this.cards.some((c) => c.id === this.manualTargetId)) {
        this.targetedId = this.manualTargetId;
        return;
      }
    }

    // 3. 绽放态 或 手势开启态：自动锁定最靠近瞄准中心且在视野前方的那张照片
    if (scatterActive || this.gestureActive) {
      const aimX = this.gestureAimNDC ? this.gestureAimNDC.x : 0;
      const aimY = this.gestureAimNDC ? this.gestureAimNDC.y : 0;
      const camPos = cam.position;
      const worldPos = this._tmpWorldPos;
      const proj = this._tmpProj;

      let bestId = null;
      let bestScore = Infinity;

      for (const c of this.cards) {
        c.mesh.getWorldPosition(worldPos);
        proj.copy(worldPos).project(cam);
        if (proj.z < -1 || proj.z > 1) continue; // 在相机背后则跳过
        const screenDist = Math.hypot(proj.x - aimX, proj.y - aimY);
        const worldDist = worldPos.distanceTo(camPos);
        const score = screenDist * 1.5 + (worldDist / 16.0) * 0.55;
        if (score < bestScore) {
          bestScore = score;
          bestId = c.id;
        }
      }
      this.targetedId = bestId;
      return;
    }

    this.targetedId = null;
  }

  update(dt, elapsed) {
    const scatter = this.xmasScene.scatter;
    const ease = scatter * scatter * (3 - 2 * scatter);
    const wake = this.xmasScene.wake;
    const cam = this.xmasScene.camera;

    const targetFlip = this.flipped ? Math.PI : 0;
    this.flipAngle += (targetFlip - this.flipAngle) * (1 - Math.exp(-dt * 8.0));

    // 先解析当前锁定目标
    this._resolveTarget(cam);

    const forward = this._tmpForward.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const focusWorldPos = this._tmpFocusWorldPos.copy(cam.position).addScaledVector(forward, 3.65);
    const invRootMat = this._tmpInvRootMat.copy(this.xmasScene.treeRoot.matrixWorld).invert();
    const invRootQuat = this._tmpInvRootQuat;
    this.xmasScene.treeRoot.getWorldQuaternion(invRootQuat).invert();

    const focusLocalPos = this._tmpFocusLocalPos.copy(focusWorldPos).applyMatrix4(invRootMat);

    const tiltEuler = this._tmpTiltEuler.set(
      this.pointerTilt.y * 0.14,
      this.pointerTilt.x * 0.18 + this.flipAngle,
      0,
      'YXZ'
    );
    const tiltQuat = this._tmpTiltQuat.setFromEuler(tiltEuler);
    const focusWorldQuat = this._tmpFocusWorldQuat.copy(cam.quaternion).multiply(tiltQuat);
    const focusLocalQuat = this._tmpFocusLocalQuat.copy(invRootQuat).multiply(focusWorldQuat);

    // 相机在 treeRoot 局部空间的朝向（供被锁定卡片优雅微转向观众）
    const camLocalPos = this._tmpCamLocalPos.copy(cam.position).applyMatrix4(invRootMat);
    const tmpPos = this._tmpPos;
    const tmpQuat = this._tmpQuat;
    const toCamDir = this._tmpToCamDir;
    const lookDummy = this._tmpLookDummy;

    const hasTarget = Boolean(this.targetedId) && !this.focusedId;
    const scatterActive = scatter > 0.25;

    for (const card of this.cards) {
      if (card.isVideo && card.mediaEl && card.mediaEl.readyState >= 2) {
        card.videoTick += dt;
        if (card.videoTick > 0.04) {
          card.videoTick = 0;
          renderFrontCanvas(card.frontCanvas, card.item, card.mediaEl);
          card.frontTex.needsUpdate = true;
        }
      }

      const isFocused = card.id === this.focusedId;
      const isTargeted = !this.focusedId && card.id === this.targetedId;

      card.focusMix += ((isFocused ? 1 : 0) - card.focusMix) * (1 - Math.exp(-dt * 6.5));
      card.targetMix += ((isTargeted ? 1 : 0) - card.targetMix) * (1 - Math.exp(-dt * 9.0));

      // 基础挂载位姿（树态 ↔ 烟花星河态）
      tmpPos.lerpVectors(card.treePos, card.burstPos, ease);
      tmpPos.y += Math.sin(elapsed * 1.3 + card.phase) * (0.045 + ease * 0.08);
      tmpQuat.slerpQuaternions(card.treeQuat, card.burstQuat, ease);

      // 被锁定时：向观众前探 + 微微转向镜头正面，视觉层次立显
      if (card.targetMix > 0.005) {
        toCamDir.subVectors(camLocalPos, tmpPos).normalize();
        tmpPos.addScaledVector(toCamDir, card.targetMix * (0.28 + ease * 0.42));
        lookDummy.position.copy(tmpPos);
        lookDummy.lookAt(camLocalPos);
        tmpQuat.slerp(lookDummy.quaternion, card.targetMix * 0.65);
      }

      const f = card.focusMix;
      card.mesh.position.lerpVectors(tmpPos, focusLocalPos, f);
      card.mesh.quaternion.slerpQuaternions(tmpQuat, focusLocalQuat, f);

      const wf = typeof this.xmasScene.wakeFront === 'number' ? this.xmasScene.wakeFront : 1.45;
      const cardH01 = THREE.MathUtils.clamp((card.treePos.y + 3.75) / 8.0, 0, 1);
      const cardWake = THREE.MathUtils.smoothstep(wf - cardH01 * 0.98, 0.04, 0.30);
      const pop = cardWake > 0.01 && cardWake < 0.99 ? 1 + Math.sin(cardWake * Math.PI) * 0.16 : 1;
      const baseScale = THREE.MathUtils.lerp(0.66, 0.9, ease) * cardWake * pop;
      const targetScale = baseScale * (1 + card.targetMix * 0.22);
      const scale = THREE.MathUtils.lerp(targetScale, 1.48, f);
      card.mesh.visible = scale > 0.004;
      card.mesh.scale.setScalar(Math.max(0.001, scale));

      // 3D 鎏金锁定框脉冲显现
      if (card.haloMat) {
        const pulse = 0.78 + 0.22 * Math.sin(elapsed * 5.2);
        card.haloMat.opacity = card.targetMix * (1 - f) * pulse;
        const haloScale = 1 + (1 - card.targetMix) * 0.08 + Math.sin(elapsed * 4.0) * 0.015;
        card.haloMesh.scale.setScalar(haloScale);
      }

      // 聚光层次：聚焦最亮 > 当前锁定照片高亮 > 绽放时未锁定卡片柔退
      const nonTargetDim = scatterActive && hasTarget && !isTargeted ? 0.22 : 0.34;
      const idleFrontEmissive = THREE.MathUtils.lerp(nonTargetDim, 0.56, card.targetMix);
      card.frontMat.emissiveIntensity = THREE.MathUtils.lerp(idleFrontEmissive, 0.62, f);
      card.backMat.emissiveIntensity = THREE.MathUtils.lerp(0.3, 0.58, f);
    }

    // 投影当前锁定卡片的 2D 屏幕坐标供浮标 HUD 使用
    if (hasTarget) {
      const idx = this.cards.findIndex((c) => c.id === this.targetedId);
      const card = this.cards[idx];
      if (card) {
        const worldPos = this._tmpWorldPos;
        card.mesh.getWorldPosition(worldPos);
        // 锚定到卡片顶部略上方一点
        const topWorld = this._tmpTopWorld.copy(worldPos);
        topWorld.y += 0.82 * card.mesh.scale.y;
        topWorld.project(cam);
        const inViewport = topWorld.z >= -1 && topWorld.z <= 1 && Math.abs(topWorld.x) <= 0.98 && Math.abs(topWorld.y) <= 0.98;
        this.targetHudState = {
          visible: true,
          id: card.id,
          index: idx + 1,
          total: this.cards.length,
          caption: card.item.caption || `第 ${idx + 1} 张回忆`,
          thumbUrl: card.thumbUrl,
          isHovered: card.id === this.hoveredId,
          scatterActive,
          screenX: (topWorld.x * 0.5 + 0.5) * window.innerWidth,
          screenY: (-topWorld.y * 0.5 + 0.5) * window.innerHeight,
          inViewport,
        };
      }
    } else {
      this.targetHudState.visible = false;
      this.targetHudState.id = null;
    }
  }

  _disposeSingleCard(card) {
    this.group.remove(card.mesh);
    card.frontTex.dispose();
    card.backTex.dispose();
    card.frontMat.dispose();
    card.backMat.dispose();
    if (card.haloMat) card.haloMat.dispose();
    if (card.mediaEl && card.isVideo) {
      card.mediaEl.pause();
      card.mediaEl.src = '';
    }
    if (card.objectUrl) {
      URL.revokeObjectURL(card.objectUrl);
    }
  }

  _disposeCards() {
    for (const c of this.cards) {
      this._disposeSingleCard(c);
    }
    this.cards = [];
  }
}
