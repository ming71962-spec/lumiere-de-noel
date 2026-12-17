import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  SKY_VERTEX,
  SKY_FRAGMENT,
  FLOOR_VERTEX,
  FLOOR_FRAGMENT,
  TREE_VERTEX,
  TREE_FRAGMENT,
  SILK_RIBBON_VERTEX,
  SILK_RIBBON_FRAGMENT,
  GODRAY_VERTEX,
  GODRAY_FRAGMENT,
  RIBBON_VERTEX,
  RIBBON_FRAGMENT,
  FIREFLY_VERTEX,
  FIREFLY_FRAGMENT,
  SNOW_VERTEX,
  SNOW_FRAGMENT,
  STAR_FLARE_VERTEX,
  STAR_FLARE_FRAGMENT,
  GOLD_DUST_VERTEX,
  GOLD_DUST_FRAGMENT,
  FIREWORK_VERTEX,
  FIREWORK_FRAGMENT,
  PIXIE_TRAIL_VERTEX,
  PIXIE_TRAIL_FRAGMENT,
  LANTERN_VERTEX,
  LANTERN_FRAGMENT,
  SPLASH_CROWN_VERTEX,
  SPLASH_CROWN_FRAGMENT,
  WATER_DROP_VERTEX,
  WATER_DROP_FRAGMENT,
  CINEMATIC_POST_SHADER,
} from './shaders.js';
import { PaletteAnimator } from './themes.js';

const TREE_BOTTOM = -3.75;
const TREE_HEIGHT = 8.0;
const TREE_TOP = TREE_BOTTOM + TREE_HEIGHT; // 4.25
const STAR_Y = TREE_TOP + 0.52;             // 4.77
const FLOOR_Y = -3.92;

export const FORMATIONS = [
  { id: 'tree', name: '皇家圣树', short: '圣树' },
  { id: 'castle', name: '童话城堡', short: '城堡' },
  { id: 'galaxy', name: '星河绽放', short: '星河' },
  { id: 'carousel', name: '星穹圣冠', short: '圣冠' },
];

function createRng(seed = 20261225) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 程序化生成柔和夜景摄影棚环境反射贴图，让金属/玻璃挂球、宝石与礼盒丝带呈现珠宝级高光
 */
function buildStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090d1a');

  const panelGeo = new THREE.PlaneGeometry(10, 10);
  const lights = [
    { pos: [12, 10, 8], color: '#fff3d6', intensity: 4.5 },
    { pos: [-12, 8, -6], color: '#b7d4ff', intensity: 3.1 },
    { pos: [0, 16, 0], color: '#ffe5b0', intensity: 3.8 },
    { pos: [6, -6, 10], color: '#f7b8cc', intensity: 2.3 },
    { pos: [-8, 3, 12], color: '#ffe8c2', intensity: 2.6 },
  ];
  for (const cfg of lights) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.color).multiplyScalar(cfg.intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(...cfg.pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  panelGeo.dispose();
  return rt.texture;
}

/**
 * 生成立体八芒星几何体
 */
function buildStarGeometry(outerR = 0.46, innerR = 0.17, depth = 0.14, points = 8) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.036,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * 构造真 3D 丝绸螺旋流光缎带几何体（沿树冠外缘优雅盘绕并随高度渐窄）
 */
function buildSilkRibbonGeometry(strand = 0, segments = 260) {
  const turns = 5.2;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const normals = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];

  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const norm = new THREE.Vector3();

  const sampleSpiral = (t, out) => {
    const a = t * Math.PI * 2 * turns + strand * Math.PI;
    const r = Math.pow(1 - t, 0.87) * 3.16 + 0.12;
    const y = TREE_BOTTOM + 0.22 + t * (TREE_HEIGHT - 0.35);
    out.set(Math.cos(a) * r, y, Math.sin(a) * r);
  };

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    sampleSpiral(t, pos);
    sampleSpiral(Math.min(1, t + 0.004), nextPos);
    tangent.subVectors(nextPos, pos).normalize();
    // 径向微倾斜让缎带斜展面向观众
    const radial = new THREE.Vector3(pos.x, 0, pos.z).normalize();
    side.crossVectors(tangent, radial).normalize();
    side.lerp(up, 0.38).normalize();
    norm.crossVectors(side, tangent).normalize();

    const halfW = (0.16 * (1 - t * 0.65) + 0.035) * Math.sin(Math.min(1, t * 8) * Math.PI * 0.5);

    const v0 = i * 2;
    const v1 = v0 + 1;

    positions[v0 * 3] = pos.x - side.x * halfW;
    positions[v0 * 3 + 1] = pos.y - side.y * halfW;
    positions[v0 * 3 + 2] = pos.z - side.z * halfW;

    positions[v1 * 3] = pos.x + side.x * halfW;
    positions[v1 * 3 + 1] = pos.y + side.y * halfW;
    positions[v1 * 3 + 2] = pos.z + side.z * halfW;

    normals[v0 * 3] = norm.x;
    normals[v0 * 3 + 1] = norm.y;
    normals[v0 * 3 + 2] = norm.z;
    normals[v1 * 3] = norm.x;
    normals[v1 * 3 + 1] = norm.y;
    normals[v1 * 3 + 2] = norm.z;

    uvs[v0 * 2] = t;
    uvs[v0 * 2 + 1] = 0;
    uvs[v1 * 2] = t;
    uvs[v1 * 2 + 1] = 1;

    if (i < segments) {
      const a = v0;
      const b = v1;
      const c = v0 + 2;
      const d = v1 + 2;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * 为第 i 颗粒子生成辨识度极高的「迪士尼梦幻水晶城堡」3D 目标坐标
 * （细高中央大主塔 + 明显分离的四翼尖顶塔楼 + 宽阔城堡宫墙垛口 + 正面哥特金光拱门）
 */
function sampleCastlePoint(rng, kind) {
  const part = rng();
  let x = 0;
  let y = 0;
  let z = 0;

  if (part < 0.24) {
    // 中央细高皇家主尖塔（直指树顶八芒星冠）
    const isSpire = rng() < 0.56;
    const a = rng() * Math.PI * 2;
    if (isSpire) {
      const t = Math.pow(rng(), 0.78);
      const r = (1 - t) * 0.66 + 0.025;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = 1.25 + t * 3.2;
    } else {
      const t = rng();
      const isBalcony = Math.abs(t - 0.96) < 0.04 || Math.abs(t - 0.55) < 0.03;
      const r = isBalcony ? 0.72 + rng() * 0.08 : 0.54 + (rng() - 0.5) * 0.06;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = -3.55 + t * 4.82;
    }
  } else if (part < 0.62) {
    // 6 座清晰分离、错落对称的迪士尼童话尖塔群（大幅拉宽横向剪影，与圆锥树彻底区分）
    const towers = [
      { cx: -1.78, cz: 0.25,  baseY: -3.55, bodyH: 3.35, spireH: 2.35, rad: 0.42 },
      { cx:  1.78, cz: 0.25,  baseY: -3.55, bodyH: 3.35, spireH: 2.35, rad: 0.42 },
      { cx: -1.18, cz: -1.25, baseY: -3.55, bodyH: 4.10, spireH: 2.45, rad: 0.44 },
      { cx:  1.18, cz: -1.25, baseY: -3.55, bodyH: 4.10, spireH: 2.45, rad: 0.44 },
      { cx: -3.05, cz: 0.55,  baseY: -3.60, bodyH: 2.35, spireH: 1.75, rad: 0.34 },
      { cx:  3.05, cz: 0.55,  baseY: -3.60, bodyH: 2.35, spireH: 1.75, rad: 0.34 },
    ];
    const tw = towers[Math.floor(rng() * towers.length)];
    const a = rng() * Math.PI * 2;
    if (rng() < 0.46) {
      const t = Math.pow(rng(), 0.78);
      const r = (1 - t) * (tw.rad * 1.24) + 0.02;
      x = tw.cx + Math.cos(a) * r;
      z = tw.cz + Math.sin(a) * r;
      y = tw.baseY + tw.bodyH + t * tw.spireH;
    } else {
      const t = rng();
      const r = tw.rad * (0.94 + rng() * 0.08);
      x = tw.cx + Math.cos(a) * r;
      z = tw.cz + Math.sin(a) * r;
      y = tw.baseY + t * tw.bodyH;
    }
  } else if (part < 0.88) {
    // 宽阔水平城堡宫墙、锯齿垛口、二层回廊与正面哥特发光拱门
    const wallPick = rng();
    if (wallPick < 0.26) {
      // 正面清晰璀璨的哥特式皇家拱门
      if (rng() < 0.58) {
        const archA = rng() * Math.PI;
        const archR = 0.78 + (rng() - 0.5) * 0.08;
        x = Math.cos(archA) * archR;
        y = -2.15 + Math.sin(archA) * 1.15;
        z = 1.28 + (rng() - 0.5) * 0.08;
      } else {
        x = (rng() < 0.5 ? -1 : 1) * (0.76 + (rng() - 0.5) * 0.07);
        y = -3.58 + rng() * 1.45;
        z = 1.28 + (rng() - 0.5) * 0.08;
      }
    } else if (wallPick < 0.65) {
      // 宽阔横向正面与背面城堡城墙 + 精致垛口
      const wx = (rng() - 0.5) * 5.7;
      const sideZ = rng() < 0.55 ? 0.72 : -0.95;
      const t = rng();
      const crenel = Math.sin(wx * 9.5) > 0.1 ? 0.22 : 0.0;
      const wallTop = Math.abs(wx) < 1.65 ? 2.55 : 1.95;
      x = wx;
      z = sideZ + (rng() - 0.5) * 0.14;
      y = -3.58 + t * (wallTop + crenel);
    } else {
      // 左右侧翼护墙
      const sideX = rng() < 0.5 ? -2.85 : 2.85;
      const wz = -0.95 + rng() * 1.65;
      const t = rng();
      x = sideX + (rng() - 0.5) * 0.12;
      z = wz;
      y = -3.58 + t * 1.95;
    }
  } else {
    // 城堡外围浪漫星尘护城光环
    const a = rng() * Math.PI * 2;
    const r = 3.65 + rng() * 0.65;
    x = Math.cos(a) * r;
    z = Math.sin(a) * r;
    y = -3.58 + Math.sin(a * 8.0) * 0.12 + (rng() - 0.5) * 0.12;
  }

  if (kind > 0.85 && rng() < 0.25) {
    y += 0.05;
  }
  return [x, Math.max(-3.6, y), z];
}

/**
 * 生成「星穹圣冠圆舞（旋转木马光廊 & 皇家水晶圣冠）」3D 目标坐标
 */
function sampleCrownPoint(rng) {
  const part = rng();
  let x = 0;
  let y = 0;
  let z = 0;
  const a = rng() * Math.PI * 2;

  if (part < 0.34) {
    // 顶部华丽波浪伞盖（12 瓣梦幻旋转木马穹顶）
    const t = Math.pow(rng(), 0.7);
    const scallops = 1 + 0.13 * Math.cos(a * 12.0);
    const r = (1 - t) * 3.15 * scallops + 0.08;
    const domeY = 1.45 + Math.pow(t, 0.78) * 2.85 - Math.abs(Math.sin(a * 6.0)) * 0.22 * (1 - t);
    x = Math.cos(a) * r;
    z = Math.sin(a) * r;
    y = domeY + (rng() - 0.5) * 0.12;
  } else if (part < 0.56) {
    // 12 根细长流光水晶廊柱
    const pillarIdx = Math.floor(rng() * 12);
    const pa = (pillarIdx / 12) * Math.PI * 2;
    const t = rng();
    const twist = t * 0.35;
    const pr = 2.55 + Math.sin(t * Math.PI * 2) * 0.08;
    x = Math.cos(pa + twist) * pr + (rng() - 0.5) * 0.11;
    z = Math.sin(pa + twist) * pr + (rng() - 0.5) * 0.11;
    y = -2.55 + t * 4.05;
  } else if (part < 0.78) {
    // 中央旋涡水晶柱 + 圣冠宝石光环
    const t = rng();
    const turns = 4.0;
    const sa = t * Math.PI * 2 * turns + (rng() < 0.5 ? 0 : Math.PI);
    const r = 0.45 + 0.95 * Math.sin(t * Math.PI) + (rng() - 0.5) * 0.18;
    x = Math.cos(sa) * r;
    z = Math.sin(sa) * r;
    y = -2.75 + t * 7.0;
  } else {
    // 底部璀璨旋转舞台圆盘与双层星轨
    const ringPick = rng();
    const r = ringPick < 0.55 ? 2.55 + (rng() - 0.5) * 0.42 : 0.7 + rng() * 2.4;
    x = Math.cos(a) * r;
    z = Math.sin(a) * r;
    y = -2.65 + Math.cos(a * 12.0) * 0.12 + (rng() - 0.5) * 0.16;
  }
  return [x, Math.max(-3.55, y), z];
}

export class XmasScene {
  constructor(canvas, initialPalette, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.rng = createRng(20261225);
    this.paletteAnim = new PaletteAnimator(initialPalette);

    // 交互与动画状态
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // 4 形态无缝变幻状态（向后兼容 scatter 属性）
    this.formation = 'tree';
    this.weights = { tree: 1, galaxy: 0, castle: 0, crown: 0 };
    this.targetWeights = { tree: 1, galaxy: 0, castle: 0, crown: 0 };
    this.transitionSwirl = 0;
    this.scatter = 0;
    this.targetScatter = 0;

    // 唤醒与迪士尼四幕式「坠星掠湖 · 螺旋织树 · 星冠加冕」开局序列状态
    this.wake = 0.0;
    this.targetWake = 0.0;
    this.wakeFront = -0.35;
    this.splashes = [
      { x: 0, z: 0, age: -1, strength: 0 },
      { x: 0, z: 0, age: -1, strength: 0 },
      { x: 0, z: 0, age: -1, strength: 0 },
      { x: 0, z: 0, age: -1, strength: 0 },
    ];
    this.splashNextIdx = 0;
    this.introStarActive = false;
    this.curtainIdle = false;
    this.introStarWorldPos = new THREE.Vector3(6.8, 6.4, -3.6);
    this.skimTrail = [
      new THREE.Vector4(6.8, -3.6, 10, 0),
      new THREE.Vector4(6.8, -3.6, 10, 0),
      new THREE.Vector4(6.8, -3.6, 10, 0),
      new THREE.Vector4(6.8, -3.6, 10, 0),
    ];
    this.skimTrailTimer = 0;
    this.introStarSkimStrength = 0;
    this.introStarScaleMul = 1;
    this.introHitStop = 0;
    this.introImpactSquash = 0;
    this.introStarTilt = new THREE.Vector2(0, 0);
    this.impactBloomSpike = 0;
    this.impactCamShake = 0;
    this.impactCamShakePhase = 0;
    this.introState = {
      active: false,
      time: 0,
      stage: 0,
      kiss1Fired: false,
      kiss2Fired: false,
      mandalaFired: false,
      spiralFired: false,
      crowned: false,
      wishingFired: false,
      fireworkFired: false,
      finished: false,
      onStage: null,
      onPlungeStart: null,
      onWaterRipple: null,
      onMandalaWake: null,
      onSpiralStart: null,
      onCrown: null,
      onComplete: null,
    };

    // 迪士尼童话盛典巡演模式
    this.showMode = false;
    this.showTimer = 0;
    this.showNextFirework = 1.2;
    this.showNextArc = 5.5;
    this.showNextMorph = 15.0;
    this.showFormationSeq = ['tree', 'castle', 'carousel', 'galaxy'];
    this.showFormationIdx = 0;

    // 画质档位（'ultra' 含冰镜实时倒影 / 'smooth' 节能流畅）
    this.qualityMode = 'ultra';
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this._lowFpsStreak = 0;

    // 音乐律动与魔法特效计时
    this.beat = 0;
    this.starPulse = 0;
    this.dustAge = -1;
    this.rippleTime = -1;
    this.autoOrbit = true;
    this.orbitSpeed = 0.22;
    this.gestureYawOffset = 0;
    this.gestureYawTarget = 0;
    this.lastDt = 1 / 60;
    this.fireworkFlash = new THREE.Color(0, 0, 0);
    this._pxMetaDirty = false;
    this._wdMetaDirty = false;
    this._tmpVec3 = new THREE.Vector3();
    this._tmpCamDir = new THREE.Vector3();
    this._coreLightHome = new THREE.Vector3(0, 0.5, 0);
    this._iceBright = new THREE.Color('#e2f7ff');
    this._iceCool = new THREE.Color('#9cdcff');
    this._mistTint = new THREE.Color('#d2eefc');
    this._introCamOffPos = new THREE.Vector3();
    this._introCamOffLook = new THREE.Vector3();

    // 相机聚焦与漫游控制
    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;
    this.focusDim = 0;
    this.targetFocusDim = 0;
    this._userDragging = false;

    // 指针拾取与魔杖星尘
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(99, 99);
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerDownTime = 0;
    this.hoveredPolaroidId = null;
    this._cursorDustAccum = 0;
    this._rayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this._rayHit = new THREE.Vector3();

    this._initRenderer();
    this._initScene();
    this._initPlanarReflection();
    this._initSkyAndFloor();
    this._initShootingStars();
    this._initSkyLanterns();
    this._initTreeParticles();
    this._initSilkRibbons();
    this._initRibbonParticles();
    this._initFireflies();
    this._initOrnaments();
    this._initCrystalGems();
    this._initGarlandSwags();
    this._initGiftBoxes();
    this._initStarCrown();
    this._initGodRays();
    this._initGoldDust();
    this._initFireworks();
    this._initPixieSystem();
    this._initWaterSplashSystem();
    this._initSnowParticles();
    this._initPostProcessing();
    this._bindEvents();
    this._warmUpShaders();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.paletteAnim.current.sky.getHex(), 0.0075);
    this.scene.environment = buildStudioEnvMap(this.renderer);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 1.35, 16.5);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 24.5;
    this.controls.minPolarAngle = 0.34;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.target.set(0, 0.45, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this._userDragging = true;
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
    });
    this.controls.addEventListener('end', () => {
      this._userDragging = false;
    });

    this.ambientLight = new THREE.AmbientLight('#b8c7ff', 0.48);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.PointLight('#fff0c8', 30, 30, 1.5);
    this.keyLight.position.set(3.8, 6.4, 5.6);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight('#8bb8ff', 17, 26, 1.55);
    this.rimLight.position.set(-5.2, 2.8, -5.2);
    this.scene.add(this.rimLight);

    this.treeCoreLight = new THREE.PointLight('#ffdca0', 22, 18, 1.7);
    this.treeCoreLight.position.set(0, 0.5, 0);
    this.scene.add(this.treeCoreLight);

    this.baseLight = new THREE.PointLight('#ffe2a8', 13, 13, 1.75);
    this.baseLight.position.set(0, -2.6, 3.3);
    this.scene.add(this.baseLight);

    this.treeRoot = new THREE.Group();
    this.scene.add(this.treeRoot);
  }

  /**
   * 冰湖魔镜实时平面倒影渲染管线（半分辨率离线目标，画质华丽且开销可控）
   */
  _initPlanarReflection() {
    const rw = Math.max(256, Math.floor(window.innerWidth * 0.38));
    const rh = Math.max(144, Math.floor(window.innerHeight * 0.38));
    this.reflectTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    this.reflectCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 180);
    this.reflectMatrix = new THREE.Matrix4();
  }

  _renderPlanarReflection() {
    if (this.qualityMode !== 'ultra' || !this.reflectTarget || !this.floorMesh) {
      if (this.floorUniforms) this.floorUniforms.uHasReflection.value = 0.0;
      return;
    }

    // 关于 y = FLOOR_Y 镜面对称构造虚拟倒影相机
    const camPos = this.camera.position;
    const tgt = this.controls.target;
    this.reflectCamera.fov = this.camera.fov;
    this.reflectCamera.aspect = this.camera.aspect;
    this.reflectCamera.near = this.camera.near;
    this.reflectCamera.far = this.camera.far;
    this.reflectCamera.updateProjectionMatrix();

    this.reflectCamera.position.set(camPos.x, 2 * FLOOR_Y - camPos.y, camPos.z);
    this.reflectCamera.up.set(0, 1, 0);
    this.reflectCamera.lookAt(tgt.x, 2 * FLOOR_Y - tgt.y, tgt.z);
    this.reflectCamera.updateMatrixWorld(true);

    this.reflectMatrix.multiplyMatrices(
      this.reflectCamera.projectionMatrix,
      this.reflectCamera.matrixWorldInverse
    );
    this.floorUniforms.uReflectMatrix.value.copy(this.reflectMatrix);
    this.floorUniforms.uHasReflection.value = 1.0;

    // 渲染倒影前隐藏冰面自身与高开销全屏雪花，避免递归自绘与重复光栅化
    this.floorMesh.visible = false;
    const prevSnowVis = this.snowPoints ? this.snowPoints.visible : false;
    if (this.snowPoints) this.snowPoints.visible = false;
    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.reflectTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.reflectCamera);
    this.renderer.setRenderTarget(prevTarget);
    if (this.snowPoints) this.snowPoints.visible = prevSnowVis;
    this.floorMesh.visible = true;
  }

  _initSkyAndFloor() {
    const p = this.paletteAnim.current;

    this.skyUniforms = {
      uTime: { value: 0 },
      uSkyZenith: { value: p.skyZenith.clone() },
      uSkyHorizon: { value: p.skyHorizon.clone() },
      uAuroraA: { value: p.auroraA.clone() },
      uAuroraB: { value: p.auroraB.clone() },
      uStarGlow: { value: p.starGlow.clone() },
      uFireworkFlash: { value: new THREE.Color(0, 0, 0) },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(84, 52, 36);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    this.floorUniforms = {
      uTime: { value: 0 },
      uFloorGlow: { value: p.floorGlow.clone() },
      uAccent: { value: p.accent.clone() },
      uStarCore: { value: p.starCore.clone() },
      uSkyHorizon: { value: p.skyHorizon.clone() },
      uWake: { value: this.wake },
      uScatter: { value: 0 },
      uRippleTime: { value: -1 },
      uBeat: { value: 0 },
      uReflectMap: { value: this.reflectTarget.texture },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uHasReflection: { value: 1.0 },
      uSplash0: { value: new THREE.Vector4(0, 0, -1, 0) },
      uSplash1: { value: new THREE.Vector4(0, 0, -1, 0) },
      uSplash2: { value: new THREE.Vector4(0, 0, -1, 0) },
      uSplash3: { value: new THREE.Vector4(0, 0, -1, 0) },
      uSkim0: { value: new THREE.Vector4(0, 0, 10, 0) },
      uSkim1: { value: new THREE.Vector4(0, 0, 10, 0) },
      uSkim2: { value: new THREE.Vector4(0, 0, 10, 0) },
      uSkim3: { value: new THREE.Vector4(0, 0, 10, 0) },
      uStarLightPos: { value: new THREE.Vector3(0, STAR_Y, 0) },
      uStarLightPower: { value: 0.85 },
    };
    const floorGeo = new THREE.CircleGeometry(15.2, 96);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      uniforms: this.floorUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.position.y = FLOOR_Y;
    this.scene.add(this.floorMesh);
  }

  /**
   * 远空 8 颗错落划过的精致彩色拖尾流星
   */
  _initShootingStars() {
    this.shootingStars = [];
    const rng = this.rng;
    const p = this.paletteAnim.current;

    for (let i = 0; i < 8; i++) {
      const len = 4.2 + rng() * 3.8;
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array([0, 0, 0, -len, len * 0.42, 0]);
      const cols = new Float32Array([1, 0.98, 0.9, 0.0, 0.0, 0.0]);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        color: p.starCore.clone(),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const line = new THREE.Line(geo, mat);
      this.scene.add(line);

      const angle = (i / 8) * Math.PI * 2 + 0.35;
      const dist = 36 + rng() * 16;
      const startPos = new THREE.Vector3(
        Math.cos(angle) * dist,
        14 + rng() * 12,
        Math.sin(angle) * dist
      );
      const dir = new THREE.Vector3(
        -Math.sin(angle) * 0.8 + (rng() - 0.5) * 0.3,
        -0.44 - rng() * 0.16,
        Math.cos(angle) * 0.8
      ).normalize();

      this.shootingStars.push({
        line,
        mat,
        startPos,
        dir,
        period: 6.2 + rng() * 7.5,
        offset: rng() * 11.0,
        duration: 1.0 + rng() * 0.5,
        speed: 20 + rng() * 10,
      });
    }
  }

  _updateShootingStars(time) {
    for (const s of this.shootingStars) {
      const cycle = (time + s.offset) % s.period;
      if (cycle < s.duration) {
        const u = cycle / s.duration;
        s.line.visible = true;
        s.line.position.copy(s.startPos).addScaledVector(s.dir, cycle * s.speed);
        s.line.lookAt(s.line.position.clone().add(s.dir));
        s.mat.opacity = Math.sin(u * Math.PI) * 0.88 * this.wake;
      } else {
        s.line.visible = false;
      }
    }
  }

  /**
   * 远景 52 盏漂浮上升的童话许愿天灯（《魔发奇缘》式温暖立体景深）
   */
  _initSkyLanterns() {
    const count = 52;
    const positions = new Float32Array(count * 3);
    const lanternAttr = new Float32Array(count * 4);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      lanternAttr[i * 4] = rng() * Math.PI * 2;
      lanternAttr[i * 4 + 1] = 11.5 + rng() * 18.0;
      lanternAttr[i * 4 + 2] = 0.65 + rng() * 0.9;
      lanternAttr[i * 4 + 3] = rng();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aLantern', new THREE.BufferAttribute(lanternAttr, 4));

    this.lanternUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uWake: { value: this.wake },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: LANTERN_VERTEX,
      fragmentShader: LANTERN_FRAGMENT,
      uniforms: this.lanternUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.lanternPoints = new THREE.Points(geo, mat);
    this.lanternPoints.frustumCulled = false;
    this.scene.add(this.lanternPoints);
  }

  /**
   * 34,000 颗四形态无缝变幻光雕主粒子（高锐度珠宝层次，不糊片发白）
   */
  _initTreeParticles() {
    const count = 34000;
    const positions = new Float32Array(count * 3);
    const burstPos = new Float32Array(count * 3);
    const castlePos = new Float32Array(count * 3);
    const crownPos = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);
    const colorMix = new Float32Array(count);

    const rng = this.rng;
    const tiers = 12;

    for (let i = 0; i < count; i++) {
      const u = rng();
      const h01 = 1 - Math.pow(u, 0.72);
      const yBase = TREE_BOTTOM + h01 * TREE_HEIGHT;

      // 12 层精致云杉裙摆轮廓
      const coneR = Math.pow(1 - h01, 0.88) * 3.04;
      const tierF = (h01 * tiers) % 1;
      const tierIdx = Math.floor(h01 * tiers);
      const skirt = 0.65 + 0.42 * Math.pow(1 - tierF, 0.72);

      const angle = rng() * Math.PI * 2;
      const lobes = 7 + (tierIdx % 4);
      const branchWave = 0.8 + 0.27 * Math.cos(angle * lobes + tierIdx * 1.15);

      const roleRoll = rng();
      let radialFactor;
      let kind;
      let size;
      if (roleRoll < 0.20) {
        radialFactor = Math.pow(rng(), 0.7) * 0.54;
        kind = 0.15;
        size = 2.4 + rng() * 2.2;
      } else if (roleRoll < 0.84) {
        radialFactor = 0.46 + Math.pow(rng(), 0.42) * 0.56;
        kind = 0.5;
        size = 2.0 + rng() * 2.7;
      } else {
        radialFactor = 0.84 + rng() * 0.24;
        kind = roleRoll > 0.96 ? 0.98 : 0.90;
        size = 4.6 + rng() * 4.6;
      }

      const r = Math.max(0.03, coneR * skirt * branchWave * radialFactor);
      const droop = -0.20 * Math.pow(radialFactor, 2) * (1 - h01 * 0.62);

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = Math.max(-3.65, yBase + droop + (rng() - 0.5) * 0.14);
      positions[i * 3 + 2] = Math.sin(angle) * r;

      // 形态 2：星河绽放（全部保持在冰面以上，冰湖倒影绝不穿模）
      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const shell = kind > 0.72 ? 5.6 + rng() * 4.8 : 3.4 + Math.pow(rng(), 0.65) * 6.5;
      const flatten = 0.72 + 0.24 * Math.sin(bPhi);
      burstPos[i * 3] = Math.sin(bPhi) * Math.cos(bTheta) * shell;
      burstPos[i * 3 + 1] = Math.max(-3.35, Math.cos(bPhi) * shell * flatten + 1.15);
      burstPos[i * 3 + 2] = Math.sin(bPhi) * Math.sin(bTheta) * shell;

      // 形态 3：迪士尼梦幻水晶城堡
      const cp = sampleCastlePoint(rng, kind);
      castlePos[i * 3] = cp[0];
      castlePos[i * 3 + 1] = cp[1];
      castlePos[i * 3 + 2] = cp[2];

      // 形态 4：星穹圣冠圆舞
      const crp = sampleCrownPoint(rng);
      crownPos[i * 3] = crp[0];
      crownPos[i * 3 + 1] = crp[1];
      crownPos[i * 3 + 2] = crp[2];

      meta[i * 4] = size;
      meta[i * 4 + 1] = rng();
      meta[i * 4 + 2] = kind;
      meta[i * 4 + 3] = h01;

      colorMix[i] = Math.min(1, radialFactor * 0.9 + rng() * 0.2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aBurstPos', new THREE.BufferAttribute(burstPos, 3));
    geo.setAttribute('aCastlePos', new THREE.BufferAttribute(castlePos, 3));
    geo.setAttribute('aCrownPos', new THREE.BufferAttribute(crownPos, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
    geo.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

    const p = this.paletteAnim.current;
    this.treeUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uWTree: { value: 1 },
      uWGalaxy: { value: 0 },
      uWCastle: { value: 0 },
      uWCrown: { value: 0 },
      uTransitionSwirl: { value: 0 },
      uWake: { value: this.wake },
      uWakeFront: { value: this.wakeFront },
      uBeat: { value: 0 },
      uTreeInner: { value: p.treeInner.clone() },
      uTreeOuter: { value: p.treeOuter.clone() },
      uLight: { value: p.light.clone() },
      uAccent: { value: p.accent.clone() },
      uStarCore: { value: p.starCore.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: TREE_VERTEX,
      fragmentShader: TREE_FRAGMENT,
      uniforms: this.treeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.treePoints = new THREE.Points(geo, mat);
    this.treePoints.frustumCulled = false;
    this.treeRoot.add(this.treePoints);
  }

  /**
   * 两条真 3D 丝绸流光魔法缎带（环绕树体柔美飘逸，非离散颗粒感）
   */
  _initSilkRibbons() {
    const p = this.paletteAnim.current;
    this.silkUniforms = {
      uTime: { value: 0 },
      uWTree: { value: 1 },
      uWakeFront: { value: this.wakeFront },
      uVisibility: { value: 1 },
      uBeat: { value: 0 },
      uRibbonA: { value: p.ribbonA.clone() },
      uRibbonB: { value: p.ribbonB.clone() },
      uStarCore: { value: p.starCore.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: SILK_RIBBON_VERTEX,
      fragmentShader: SILK_RIBBON_FRAGMENT,
      uniforms: this.silkUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.silkRibbons = [];
    for (let s = 0; s < 2; s++) {
      const geo = buildSilkRibbonGeometry(s, 240);
      const mesh = new THREE.Mesh(geo, mat);
      this.treeRoot.add(mesh);
      this.silkRibbons.push(mesh);
    }
  }

  _initRibbonParticles() {
    const count = 7200;
    const positions = new Float32Array(count * 3);
    const burstPos = new Float32Array(count * 3);
    const castlePos = new Float32Array(count * 3);
    const crownPos = new Float32Array(count * 3);
    const meta = new Float32Array(count * 3);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      const strand = i % 2;
      const t = rng();
      const turns = 5.6;
      const angle = t * Math.PI * 2 * turns + strand * Math.PI;
      const baseR = Math.pow(1 - t, 0.86) * 3.16 + 0.09;
      const spread = (rng() - 0.5) * 0.2;
      const r = baseR + spread;
      const y = TREE_BOTTOM + 0.14 + t * (TREE_HEIGHT - 0.16) + (rng() - 0.5) * 0.14;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      // 星河态：双斜星环
      const ringAngle = t * Math.PI * 2 * 2 + strand * Math.PI;
      const ringR = 5.4 + (strand === 0 ? 1.15 : -0.55) + (rng() - 0.5) * 0.8;
      const tilt = strand === 0 ? 0.42 : -0.38;
      burstPos[i * 3] = Math.cos(ringAngle) * ringR;
      burstPos[i * 3 + 1] = Math.max(-3.2, Math.sin(ringAngle) * ringR * Math.sin(tilt) + 0.9);
      burstPos[i * 3 + 2] = Math.sin(ringAngle) * ringR * Math.cos(tilt);

      // 城堡态：双股魔法护城星光弧环绕城堡主塔冲向星冠
      const ca = t * Math.PI * 2 * 3.2 + strand * Math.PI;
      const cr = 3.2 * (1 - t * 0.72) + 0.25 + (rng() - 0.5) * 0.16;
      castlePos[i * 3] = Math.cos(ca) * cr;
      castlePos[i * 3 + 1] = -3.45 + t * 8.0 + (rng() - 0.5) * 0.14;
      castlePos[i * 3 + 2] = Math.sin(ca) * cr;

      // 圣冠态：双层旋转光冠丝带环
      const ka = t * Math.PI * 2 * 3.0 + strand * Math.PI;
      const kr = strand === 0 ? 3.25 + Math.cos(ka * 6) * 0.25 : 2.15 + Math.sin(ka * 6) * 0.2;
      crownPos[i * 3] = Math.cos(ka) * kr;
      crownPos[i * 3 + 1] = (strand === 0 ? 1.45 : -2.55) + Math.sin(ka * 6) * 0.24 + (rng() - 0.5) * 0.12;
      crownPos[i * 3 + 2] = Math.sin(ka) * kr;

      meta[i * 3] = t;
      meta[i * 3 + 1] = 2.6 + rng() * 3.1;
      meta[i * 3 + 2] = strand * 3.14159 + rng() * 0.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aBurstPos', new THREE.BufferAttribute(burstPos, 3));
    geo.setAttribute('aCastlePos', new THREE.BufferAttribute(castlePos, 3));
    geo.setAttribute('aCrownPos', new THREE.BufferAttribute(crownPos, 3));
    geo.setAttribute('aRibbonMeta', new THREE.BufferAttribute(meta, 3));

    const p = this.paletteAnim.current;
    this.ribbonUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uWTree: { value: 1 },
      uWGalaxy: { value: 0 },
      uWCastle: { value: 0 },
      uWCrown: { value: 0 },
      uTransitionSwirl: { value: 0 },
      uWakeFront: { value: this.wakeFront },
      uBeat: { value: 0 },
      uRibbonA: { value: p.ribbonA.clone() },
      uRibbonB: { value: p.ribbonB.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERTEX,
      fragmentShader: RIBBON_FRAGMENT,
      uniforms: this.ribbonUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ribbonPoints = new THREE.Points(geo, mat);
    this.ribbonPoints.frustumCulled = false;
    this.treeRoot.add(this.ribbonPoints);
  }

  _initFireflies() {
    const count = 480;
    const positions = new Float32Array(count * 3);
    const flyAttr = new Float32Array(count * 4);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      flyAttr[i * 4] = rng() * Math.PI * 2;
      flyAttr[i * 4 + 1] = 2.6 + rng() * 2.2;
      flyAttr[i * 4 + 2] = 0.55 + rng() * 0.9;
      flyAttr[i * 4 + 3] = rng();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aFly', new THREE.BufferAttribute(flyAttr, 4));

    const p = this.paletteAnim.current;
    this.fireflyUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uScatter: { value: 0 },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
      uLight: { value: p.light.clone() },
      uAccent: { value: p.accent.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: FIREFLY_VERTEX,
      fragmentShader: FIREFLY_FRAGMENT,
      uniforms: this.fireflyUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.fireflyPoints = new THREE.Points(geo, mat);
    this.fireflyPoints.frustumCulled = false;
    this.treeRoot.add(this.fireflyPoints);
  }

  _initOrnaments() {
    const count = 240;
    const rng = this.rng;
    const geo = new THREE.SphereGeometry(1, 20, 20);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.92,
      roughness: 0.12,
      envMapIntensity: 1.7,
      emissive: '#332210',
      emissiveIntensity: 0.25,
    });

    this.ornamentMesh = new THREE.InstancedMesh(geo, mat, count);
    this.ornamentData = [];
    this._dummy = new THREE.Object3D();

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const h01 = 0.05 + (i / count) * 0.89;
      const y = TREE_BOTTOM + h01 * TREE_HEIGHT;
      const coneR = Math.pow(1 - h01, 0.88) * 2.94;
      const angle = i * goldenAngle + rng() * 0.35;
      const r = coneR * (0.86 + rng() * 0.18);

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const bR = 4.6 + rng() * 4.4;
      const burstPos = new THREE.Vector3(
        Math.sin(bPhi) * Math.cos(bTheta) * bR,
        Math.max(-3.1, Math.cos(bPhi) * bR * 0.78 + 1.0),
        Math.sin(bPhi) * Math.sin(bTheta) * bR
      );

      // 城堡态：化作城墙垛口灯珠、尖塔屋檐珠点与正面皇家拱门轮廓金珠（绝不遮挡城堡尖塔剪影！）
      let castlePos;
      if (i < 42) {
        // 正面哥特式发光拱门金珠轮廓
        const archT = i / 41;
        const archA = archT * Math.PI;
        castlePos = new THREE.Vector3(Math.cos(archA) * 0.82, -2.15 + Math.sin(archA) * 1.18, 1.32);
      } else if (i < 130) {
        // 横向宫墙垛口双排金灯
        const u = (i - 42) / 88;
        const row = i % 2;
        const wx = (u - 0.5) * 5.8;
        castlePos = new THREE.Vector3(wx, row === 0 ? -1.55 : -3.45, row === 0 ? 0.78 : 1.05);
      } else {
        // 6 座童话尖塔檐口环灯
        const spires = [
          { x: 0, z: 0, y: 1.25, r: 0.72 },
          { x: -1.78, z: 0.25, y: -0.20, r: 0.54 },
          { x: 1.78, z: 0.25, y: -0.20, r: 0.54 },
          { x: -1.18, z: -1.25, y: 0.55, r: 0.56 },
          { x: 1.18, z: -1.25, y: 0.55, r: 0.56 },
          { x: -3.05, z: 0.55, y: -1.25, r: 0.44 },
          { x: 3.05, z: 0.55, y: -1.25, r: 0.44 },
        ];
        const sp = spires[(i - 130) % spires.length];
        const a = Math.floor((i - 130) / spires.length) * 0.42;
        castlePos = new THREE.Vector3(sp.x + Math.cos(a) * sp.r, sp.y, sp.z + Math.sin(a) * sp.r);
      }

      // 圣冠态：点缀于旋转木马华盖边缘与双环
      const ka = (i / count) * Math.PI * 2;
      const kr = i % 2 === 0 ? 3.15 : 2.55;
      const crownPos = new THREE.Vector3(
        Math.cos(ka) * kr,
        i % 2 === 0 ? 1.42 + Math.cos(ka * 12) * 0.2 : -2.55,
        Math.sin(ka) * kr
      );

      const scale = (0.074 + rng() * 0.084) * (1.15 - h01 * 0.35);
      this.ornamentData.push({
        treePos,
        burstPos,
        castlePos,
        crownPos,
        h01,
        scale,
        phase: rng() * Math.PI * 2,
        colorSlot: i % 3,
      });
    }

    this._refreshOrnamentColors();
    this._updateOrnaments(0);
    this.treeRoot.add(this.ornamentMesh);
  }

  _initCrystalGems() {
    const count = 132;
    const rng = this.rng;
    const geo = new THREE.OctahedronGeometry(1, 0);
    geo.scale(0.60, 1.42, 0.60);

    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.76,
      roughness: 0.07,
      envMapIntensity: 2.2,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
    });

    this.gemMesh = new THREE.InstancedMesh(geo, mat, count);
    this.gemData = [];

    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const h01 = 0.08 + (i / count) * 0.84;
      const y = TREE_BOTTOM + h01 * TREE_HEIGHT;
      const coneR = Math.pow(1 - h01, 0.88) * 3.08;
      const angle = i * golden * 1.618 + 1.1;
      const r = coneR * (0.94 + rng() * 0.12);

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y - 0.06, Math.sin(angle) * r);
      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const bR = 5.2 + rng() * 4.4;
      const burstPos = new THREE.Vector3(
        Math.sin(bPhi) * Math.cos(bTheta) * bR,
        Math.max(-3.0, Math.cos(bPhi) * bR * 0.76 + 1.1),
        Math.sin(bPhi) * Math.sin(bTheta) * bR
      );

      const ca = (i / count) * Math.PI * 2 * 2;
      const castlePos = new THREE.Vector3(
        Math.cos(ca) * (2.65 + (i % 2) * 0.55),
        -2.2 + (i / count) * 5.6,
        Math.sin(ca) * (2.65 + (i % 2) * 0.55)
      );

      const ka = (i / count) * Math.PI * 2;
      const crownPos = new THREE.Vector3(
        Math.cos(ka) * 2.95,
        1.15 - (i % 3) * 0.35,
        Math.sin(ka) * 2.95
      );

      this.gemData.push({
        treePos,
        burstPos,
        castlePos,
        crownPos,
        h01,
        scale: (0.068 + rng() * 0.052) * (1.12 - h01 * 0.32),
        phase: rng() * Math.PI * 2,
        slot: i % 2,
      });
    }

    this._refreshGemColors();
    this._updateCrystalGems(0);
    this.treeRoot.add(this.gemMesh);
  }

  _refreshGemColors() {
    if (!this.gemMesh) return;
    const p = this.paletteAnim.current;
    const cols = [p.starCore, p.accent];
    for (let i = 0; i < this.gemData.length; i++) {
      this.gemMesh.setColorAt(i, cols[this.gemData[i].slot]);
    }
    this.gemMesh.instanceColor.needsUpdate = true;
    this.gemMesh.material.emissive.copy(p.starGlow).multiplyScalar(0.35);
  }

  _blendPos4(item, out) {
    const w = this.weights;
    out.set(
      item.treePos.x * w.tree + item.burstPos.x * w.galaxy + item.castlePos.x * w.castle + item.crownPos.x * w.crown,
      item.treePos.y * w.tree + item.burstPos.y * w.galaxy + item.castlePos.y * w.castle + item.crownPos.y * w.crown,
      item.treePos.z * w.tree + item.burstPos.z * w.galaxy + item.castlePos.z * w.castle + item.crownPos.z * w.crown
    );
  }

  _updateCrystalGems(time) {
    if (!this.gemMesh) return;
    const swirl = this.transitionSwirl * 1.65;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const beatScale = 1 + this.beat * 0.14;
    const tmp = this._tmpVec3;

    for (let i = 0; i < this.gemData.length; i++) {
      const g = this.gemData[i];
      this._blendPos4(g, tmp);
      const rx = tmp.x * cs - tmp.z * sn;
      const rz = tmp.x * sn + tmp.z * cs;
      const bob = Math.sin(time * 1.7 + g.phase) * (0.028 + this.weights.galaxy * 0.12);
      const localWake = THREE.MathUtils.smoothstep(this.wakeFront - g.h01 * 0.98, 0.0, 0.24);
      const pop = localWake > 0.001 && localWake < 0.999 ? 1 + Math.sin(localWake * Math.PI) * 0.24 : 1;

      this._dummy.position.set(rx, tmp.y + bob, rz);
      this._dummy.scale.setScalar(g.scale * beatScale * localWake * pop);
      this._dummy.rotation.set(Math.sin(time + g.phase) * 0.14, time * 1.2 + g.phase, 0);
      this._dummy.updateMatrix();
      this.gemMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.gemMesh.instanceMatrix.needsUpdate = true;
  }

  _initGarlandSwags() {
    const tiers = [
      { h01: 0.16, scallops: 8, beadsPerScallop: 16, droop: 0.34, radiusBoost: 1.03 },
      { h01: 0.32, scallops: 7, beadsPerScallop: 15, droop: 0.3, radiusBoost: 1.03 },
      { h01: 0.49, scallops: 6, beadsPerScallop: 14, droop: 0.26, radiusBoost: 1.04 },
      { h01: 0.65, scallops: 5, beadsPerScallop: 12, droop: 0.22, radiusBoost: 1.05 },
      { h01: 0.79, scallops: 4, beadsPerScallop: 11, droop: 0.17, radiusBoost: 1.06 },
    ];

    this.garlandData = [];
    const rng = this.rng;

    tiers.forEach((tier, tIdx) => {
      const baseY = TREE_BOTTOM + tier.h01 * TREE_HEIGHT;
      const baseR = Math.pow(1 - tier.h01, 0.88) * 3.02 * tier.radiusBoost;
      const totalInTier = tier.scallops * tier.beadsPerScallop;
      const phaseOffset = tIdx * 0.45;

      for (let i = 0; i < totalInTier; i++) {
        const u = i / totalInTier;
        const angle = u * Math.PI * 2 + phaseOffset;
        const localScallop = (i % tier.beadsPerScallop) / tier.beadsPerScallop;
        const sag = Math.sin(localScallop * Math.PI);
        const r = baseR * (0.98 + sag * 0.075);
        const y = baseY - sag * tier.droop;

        const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
        const bR = 4.8 + tIdx * 0.7 + (rng() - 0.5) * 0.9;
        const burstPos = new THREE.Vector3(
          Math.cos(angle * 1.5) * bR,
          Math.max(-3.0, (tIdx - 2) * 1.15 + Math.sin(angle * 3) * 0.6 + 0.9),
          Math.sin(angle * 1.5) * bR
        );

        // 城堡态：化作护城星光珍珠拱廊
        const cr = 2.05 + tIdx * 0.35;
        const castlePos = new THREE.Vector3(
          Math.cos(angle) * cr,
          -3.25 + tIdx * 0.95 - sag * 0.22,
          Math.sin(angle) * cr
        );

        // 圣冠态：华丽波浪珍珠流苏垂帘
        const kr = 3.12 - tIdx * 0.16;
        const crownPos = new THREE.Vector3(
          Math.cos(angle) * kr,
          1.45 - tIdx * 0.32 - sag * 0.26,
          Math.sin(angle) * kr
        );

        const isCenterPearl = Math.abs(localScallop - 0.5) < 0.08;
        this.garlandData.push({
          treePos,
          burstPos,
          castlePos,
          crownPos,
          h01: tier.h01,
          scale: isCenterPearl ? 0.054 : 0.03 + sag * 0.013,
          phase: u * Math.PI * 6 + tIdx,
          isGold: i % 2 === 0,
        });
      }
    });

    const geo = new THREE.SphereGeometry(1, 10, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.88,
      roughness: 0.13,
      envMapIntensity: 1.8,
      emissive: '#4d3a1a',
      emissiveIntensity: 0.36,
    });

    this.garlandMesh = new THREE.InstancedMesh(geo, mat, this.garlandData.length);
    this._refreshGarlandColors();
    this._updateGarlandSwags(0);
    this.treeRoot.add(this.garlandMesh);
  }

  _refreshGarlandColors() {
    if (!this.garlandMesh) return;
    const p = this.paletteAnim.current;
    for (let i = 0; i < this.garlandData.length; i++) {
      this.garlandMesh.setColorAt(i, this.garlandData[i].isGold ? p.ribbonA : p.ribbonB);
    }
    this.garlandMesh.instanceColor.needsUpdate = true;
    this.garlandMesh.material.emissive.copy(p.light).multiplyScalar(0.30);
  }

  _updateGarlandSwags(time) {
    if (!this.garlandMesh) return;
    const swirl = this.transitionSwirl * 1.4;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const tmp = this._tmpVec3;

    for (let i = 0; i < this.garlandData.length; i++) {
      const b = this.garlandData[i];
      this._blendPos4(b, tmp);
      const rx = tmp.x * cs - tmp.z * sn;
      const rz = tmp.x * sn + tmp.z * cs;
      const pulse = 1 + 0.14 * Math.sin(time * 2.4 + b.phase) + this.beat * 0.12;
      const localWake = THREE.MathUtils.smoothstep(this.wakeFront - b.h01 * 0.98, 0.0, 0.22);
      const pop = localWake > 0.001 && localWake < 0.999 ? 1 + Math.sin(localWake * Math.PI) * 0.18 : 1;

      this._dummy.position.set(rx, tmp.y, rz);
      this._dummy.scale.setScalar(b.scale * pulse * localWake * pop);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.garlandMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.garlandMesh.instanceMatrix.needsUpdate = true;
  }

  _initGiftBoxes() {
    this.giftGroup = new THREE.Group();
    this.giftBoxes = [];
    const rng = this.rng;
    const p = this.paletteAnim.current;

    const ribbonMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      metalness: 0.9,
      roughness: 0.16,
      emissive: p.starGlow.clone(),
      emissiveIntensity: 0.28,
      envMapIntensity: 1.6,
    });
    this.giftRibbonMat = ribbonMat;

    this.giftBoxMats = [
      new THREE.MeshStandardMaterial({ color: p.treeInner.clone(), roughness: 0.4, metalness: 0.25, envMapIntensity: 1.2 }),
      new THREE.MeshStandardMaterial({ color: p.accent.clone(), roughness: 0.34, metalness: 0.3, envMapIntensity: 1.3 }),
      new THREE.MeshStandardMaterial({ color: p.ornamentB.clone(), roughness: 0.32, metalness: 0.38, envMapIntensity: 1.4 }),
    ];

    const configs = [
      { r: 2.38, a: 0.2, w: 0.72, h: 0.56, d: 0.72, mat: 0 },
      { r: 2.88, a: 0.72, w: 0.56, h: 0.46, d: 0.58, mat: 1 },
      { r: 2.28, a: 1.28, w: 0.82, h: 0.44, d: 0.62, mat: 2 },
      { r: 2.78, a: 1.85, w: 0.62, h: 0.68, d: 0.62, mat: 0 },
      { r: 2.42, a: 2.45, w: 0.74, h: 0.5, d: 0.66, mat: 1 },
      { r: 3.08, a: 2.95, w: 0.5, h: 0.38, d: 0.5, mat: 2 },
      { r: 2.32, a: 3.55, w: 0.78, h: 0.58, d: 0.74, mat: 0 },
      { r: 2.92, a: 4.12, w: 0.6, h: 0.44, d: 0.64, mat: 1 },
      { r: 2.40, a: 4.72, w: 0.68, h: 0.62, d: 0.68, mat: 2 },
      { r: 2.98, a: 5.25, w: 0.54, h: 0.42, d: 0.56, mat: 1 },
      { r: 2.58, a: 5.82, w: 0.72, h: 0.48, d: 0.58, mat: 0 },
      { r: 1.78, a: 0.96, w: 0.52, h: 0.36, d: 0.52, mat: 2 },
    ];

    const bowGeo = new THREE.TorusGeometry(0.11, 0.026, 8, 20);

    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const boxWrap = new THREE.Group();

      const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), this.giftBoxMats[cfg.mat]);
      boxWrap.add(body);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.04, cfg.h * 0.22, cfg.d + 0.04), this.giftBoxMats[cfg.mat]);
      lid.position.y = cfg.h * 0.42;
      boxWrap.add(lid);

      const band1 = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.055, cfg.h + 0.05, 0.085), ribbonMat);
      const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, cfg.h + 0.05, cfg.d + 0.055), ribbonMat);
      boxWrap.add(band1, band2);

      const bowL = new THREE.Mesh(bowGeo, ribbonMat);
      bowL.position.set(-0.085, cfg.h * 0.56, 0);
      bowL.rotation.set(0.3, 0.2, 0.55);
      const bowR = new THREE.Mesh(bowGeo, ribbonMat);
      bowR.position.set(0.085, cfg.h * 0.56, 0);
      bowR.rotation.set(0.3, -0.2, -0.55);
      boxWrap.add(bowL, bowR);

      const treePos = new THREE.Vector3(Math.cos(cfg.a) * cfg.r, -3.9 + cfg.h * 0.5, Math.sin(cfg.a) * cfg.r);
      const baseRotY = cfg.a + (rng() - 0.5) * 0.8;

      const burstPos = new THREE.Vector3(
        Math.cos(cfg.a + 0.6) * (6.8 + rng() * 2.2),
        Math.max(-3.1, -1.2 + (rng() - 0.5) * 2.4),
        Math.sin(cfg.a + 0.6) * (6.8 + rng() * 2.2)
      );

      // 城堡态与圣冠态：礼盒优雅退至外圈冰湖广场环列守护
      const castlePos = new THREE.Vector3(Math.cos(cfg.a) * (cfg.r + 1.15), -3.9 + cfg.h * 0.5, Math.sin(cfg.a) * (cfg.r + 1.15));
      const crownPos = new THREE.Vector3(Math.cos(cfg.a) * (cfg.r + 0.9), -3.9 + cfg.h * 0.5, Math.sin(cfg.a) * (cfg.r + 0.9));

      boxWrap.position.copy(treePos);
      boxWrap.rotation.y = baseRotY;
      this.giftGroup.add(boxWrap);

      this.giftBoxes.push({
        group: boxWrap,
        treePos,
        burstPos,
        castlePos,
        crownPos,
        baseRotY,
        phase: rng() * Math.PI * 2,
      });
    }

    this.treeRoot.add(this.giftGroup);
  }

  _refreshGiftColors() {
    if (!this.giftBoxMats) return;
    const p = this.paletteAnim.current;
    this.giftBoxMats[0].color.copy(p.treeInner).lerp(p.treeOuter, 0.25);
    this.giftBoxMats[1].color.copy(p.accent).multiplyScalar(0.85);
    this.giftBoxMats[2].color.copy(p.ornamentB).multiplyScalar(0.75);
    this.giftRibbonMat.color.copy(p.starCore);
    this.giftRibbonMat.emissive.copy(p.starGlow);
  }

  _updateGiftBoxes(time) {
    if (!this.giftBoxes) return;
    const gW = this.weights.galaxy;
    const giftWake = THREE.MathUtils.smoothstep(this.wakeFront, 0.02, 0.34);
    const giftPop = giftWake > 0.001 && giftWake < 0.999 ? 1 + Math.sin(giftWake * Math.PI) * 0.18 : 1;
    const wakeScale = giftWake * giftPop;
    const tmp = this._tmpVec3;
    for (const g of this.giftBoxes) {
      g.group.visible = wakeScale > 0.002;
      if (!g.group.visible) continue;
      this._blendPos4(g, tmp);
      g.group.position.copy(tmp);
      g.group.position.y += Math.sin(time * 1.2 + g.phase) * gW * 0.22;
      g.group.rotation.set(
        gW * Math.sin(time * 0.7 + g.phase) * 0.45,
        g.baseRotY + gW * time * 0.45,
        gW * Math.cos(time * 0.6 + g.phase) * 0.35
      );
      g.group.scale.setScalar(wakeScale);
    }
  }

  _refreshOrnamentColors() {
    const p = this.paletteAnim.current;
    const cols = [p.ornamentA, p.ornamentB, p.ornamentC];
    for (let i = 0; i < this.ornamentData.length; i++) {
      this.ornamentMesh.setColorAt(i, cols[this.ornamentData[i].colorSlot]);
    }
    this.ornamentMesh.instanceColor.needsUpdate = true;
    this.ornamentMesh.material.emissive.copy(p.light).multiplyScalar(0.18);
  }

  _updateOrnaments(time) {
    const swirl = this.transitionSwirl * 1.45;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const beatScale = 1 + this.beat * 0.12;
    const castleSlim = 1 - this.weights.castle * 0.52;
    const tmp = this._tmpVec3;

    for (let i = 0; i < this.ornamentData.length; i++) {
      const o = this.ornamentData[i];
      this._blendPos4(o, tmp);
      const rx = tmp.x * cs - tmp.z * sn;
      const rz = tmp.x * sn + tmp.z * cs;
      const bob = Math.sin(time * 1.4 + o.phase) * (0.02 + this.weights.galaxy * 0.1) * (1 - this.weights.castle * 0.7);
      const localWake = THREE.MathUtils.smoothstep(this.wakeFront - o.h01 * 0.98, 0.0, 0.22);
      const pop = localWake > 0.001 && localWake < 0.999 ? 1 + Math.sin(localWake * Math.PI) * 0.22 : 1;

      this._dummy.position.set(rx, tmp.y + bob, rz);
      this._dummy.scale.setScalar(o.scale * beatScale * castleSlim * localWake * pop);
      this._dummy.rotation.set(0, time * 0.4 + o.phase, 0);
      this._dummy.updateMatrix();
      this.ornamentMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.ornamentMesh.instanceMatrix.needsUpdate = true;
  }

  _initStarCrown() {
    const p = this.paletteAnim.current;
    this.starGroup = new THREE.Group();
    this.starGroup.position.set(0, STAR_Y, 0);

    const starGeo = buildStarGeometry(0.48, 0.18, 0.13, 8);
    this.starMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      emissive: p.starGlow.clone(),
      emissiveIntensity: 0.78,
      metalness: 0.88,
      roughness: 0.12,
    });
    this.starMesh = new THREE.Mesh(starGeo, this.starMat);
    this.starGroup.add(this.starMesh);

    const innerGeo = buildStarGeometry(0.34, 0.1, 0.08, 4);
    this.innerStarMesh = new THREE.Mesh(innerGeo, this.starMat);
    this.innerStarMesh.rotation.z = Math.PI / 4;
    this.starGroup.add(this.innerStarMesh);

    // 双层逆向旋转镂空鎏金星环 + 12 颗环绕微型碎钻
    this.haloMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      emissive: p.starGlow.clone(),
      emissiveIntensity: 0.56,
      metalness: 0.94,
      roughness: 0.12,
    });
    this.starRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.015, 12, 64), this.haloMat);
    this.starRingOuter.rotation.set(0.38, 0.1, 0.22);
    this.starGroup.add(this.starRingOuter);

    this.starRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.012, 10, 56), this.haloMat);
    this.starRingInner.rotation.set(-0.42, 0.2, -0.28);
    this.starGroup.add(this.starRingInner);

    const miniGemGeo = new THREE.OctahedronGeometry(0.036, 0);
    this.starOrbitGems = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = new THREE.Mesh(miniGemGeo, this.haloMat);
      m.position.set(Math.cos(a) * 0.86, Math.sin(a * 2) * 0.14, Math.sin(a) * 0.86);
      this.starOrbitGems.add(m);
    }
    this.starGroup.add(this.starOrbitGems);

    // 光学衍射棱镜星芒耀斑
    this.starFlareUniforms = {
      uTime: { value: 0 },
      uStarCore: { value: p.starCore.clone() },
      uStarGlow: { value: p.starGlow.clone() },
      uPulse: { value: 0 },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
    };
    const flareGeo = new THREE.PlaneGeometry(2.35, 2.35);
    const flareMat = new THREE.ShaderMaterial({
      vertexShader: STAR_FLARE_VERTEX,
      fragmentShader: STAR_FLARE_FRAGMENT,
      uniforms: this.starFlareUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.starFlare = new THREE.Mesh(flareGeo, flareMat);
    this.starGroup.add(this.starFlare);

    const hitGeo = new THREE.SphereGeometry(0.95, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.starHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.starHitMesh.name = 'star-crown-hit';
    this.starGroup.add(this.starHitMesh);

    this.treeRoot.add(this.starGroup);
  }

  /**
   * 树冠后方体积神光幕（Volumetric God Rays，迪士尼电影海报级圣辉）
   */
  _initGodRays() {
    const p = this.paletteAnim.current;
    this.godRayUniforms = {
      uTime: { value: 0 },
      uStarCore: { value: p.starCore.clone() },
      uStarGlow: { value: p.starGlow.clone() },
      uAuroraA: { value: p.auroraA.clone() },
      uWake: { value: this.wake },
      uPulse: { value: 0 },
      uBeat: { value: 0 },
    };
    const geo = new THREE.PlaneGeometry(10.5, 10.5);
    const mat = new THREE.ShaderMaterial({
      vertexShader: GODRAY_VERTEX,
      fragmentShader: GODRAY_FRAGMENT,
      uniforms: this.godRayUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.godRayMesh = new THREE.Mesh(geo, mat);
    this.godRayMesh.position.set(0, 4.65, -1.6);
    this.scene.add(this.godRayMesh);
  }

  _initGoldDust() {
    const count = 3200;
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    const meta = new Float32Array(count * 3);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 0.28;
      positions[i * 3 + 1] = STAR_Y + (rng() - 0.5) * 0.25;
      positions[i * 3 + 2] = (rng() - 0.5) * 0.28;

      const a = rng() * Math.PI * 2;
      const spd = 0.65 + Math.pow(rng(), 0.7) * 3.3;
      vels[i * 3] = Math.cos(a) * spd;
      vels[i * 3 + 1] = 0.65 + rng() * 2.2;
      vels[i * 3 + 2] = Math.sin(a) * spd;

      meta[i * 3] = 2.6 + rng() * 4.6;
      meta[i * 3 + 1] = rng() * 0.75;
      meta[i * 3 + 2] = rng();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aVel', new THREE.BufferAttribute(vels, 3));
    geo.setAttribute('aDustMeta', new THREE.BufferAttribute(meta, 3));

    const p = this.paletteAnim.current;
    this.dustUniforms = {
      uBurstAge: { value: -1 },
      uPixelRatio: { value: this.pixelRatio },
      uStarCore: { value: p.starCore.clone() },
      uStarGlow: { value: p.starGlow.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: GOLD_DUST_VERTEX,
      fragmentShader: GOLD_DUST_FRAGMENT,
      uniforms: this.dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.goldDustPoints = new THREE.Points(geo, mat);
    this.goldDustPoints.frustumCulled = false;
    this.treeRoot.add(this.goldDustPoints);
  }

  /**
   * 3D 迪士尼童话烟花系统（10 发并发槽位 × 260 颗粒 + 升空彗星火箭，含金色垂柳/菊花/爱心/星环 4 风格）
   */
  _initFireworks() {
    this.fwShellCount = 10;
    this.fwPerShell = 260;
    const total = this.fwShellCount * this.fwPerShell;

    this.fwPos = new Float32Array(total * 3);
    this.fwVel = new Float32Array(total * 3);
    this.fwCol = new Float32Array(total * 3);
    this.fwSize = new Float32Array(total);
    this.fwAlpha = new Float32Array(total);
    this.fwSparkle = new Float32Array(total);
    this.fwLife = new Float32Array(total);
    this.fwMaxLife = new Float32Array(total);
    this.fwDrag = new Float32Array(total);
    this.fwGrav = new Float32Array(total);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.fwPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.fwCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.fwSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.fwAlpha, 1));
    geo.setAttribute('aSparkle', new THREE.BufferAttribute(this.fwSparkle, 1));

    this.fwUniforms = {
      uPixelRatio: { value: this.pixelRatio },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: FIREWORK_VERTEX,
      fragmentShader: FIREWORK_FRAGMENT,
      uniforms: this.fwUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.fireworkPoints = new THREE.Points(geo, mat);
    this.fireworkPoints.frustumCulled = false;
    this.scene.add(this.fireworkPoints);

    this.fwShells = [];
    this.fwCursor = 0;
    this.fwRockets = [];
  }

  /**
   * 发射一发 3D 迪士尼童话烟花（先升空拖尾，抵达爆点后华丽绽放）
   */
  launchFirework(opts = {}) {
    const p = this.paletteAnim.current;
    const styles = ['willow', 'peony', 'heart', 'ring'];
    const style = opts.style || styles[Math.floor(Math.random() * styles.length)];

    const targetPos = opts.targetPos
      ? opts.targetPos.clone()
      : new THREE.Vector3(
          (Math.random() - 0.5) * 14.0,
          4.8 + Math.random() * 4.8,
          -4.5 - Math.random() * 8.5
        );
    // 避开树冠正中央遮挡，让烟花优雅分布在树冠左右与上方
    if (!opts.targetPos && Math.abs(targetPos.x) < 2.2 && targetPos.y < 6.4) {
      targetPos.x += targetPos.x >= 0 ? 3.2 : -3.2;
    }

    const startPos = new THREE.Vector3(
      targetPos.x * 0.72,
      FLOOR_Y + 0.3,
      targetPos.z - 1.2
    );

    const cPalette = [
      p.starGlow.clone(),
      p.accent.clone(),
      p.ribbonB.clone(),
      new THREE.Color('#ffd98a'),
      new THREE.Color('#ff9cc8'),
      new THREE.Color('#9be3ff'),
      new THREE.Color('#d7a8ff'),
    ];
    const colorA = opts.colorA || cPalette[Math.floor(Math.random() * cPalette.length)];
    const colorB = opts.colorB || (Math.random() < 0.5 ? p.starCore.clone() : cPalette[Math.floor(Math.random() * cPalette.length)]);

    if (opts.instant) {
      this._detonateFirework(targetPos, style, colorA, colorB);
    } else {
      this.fwRockets.push({
        pos: startPos.clone(),
        startPos,
        targetPos,
        age: 0,
        dur: 0.44 + Math.random() * 0.16,
        style,
        colorA,
        colorB,
      });
    }
  }

  launchFireworkSalvo(count = 3) {
    const styles = ['willow', 'heart', 'peony', 'ring'];
    const fixedCols = [
      [new THREE.Color('#ffd87a'), new THREE.Color('#fff5d4')],
      [new THREE.Color('#ff8ec6'), new THREE.Color('#ffe0f0')],
      [new THREE.Color('#7cd8ff'), new THREE.Color('#e6f8ff')],
    ];
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const spreadX = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 11.2 + (Math.random() - 0.5) * 1.2;
        const y = 5.4 + (i % 2 === 1 ? 2.2 : 0.6) + Math.random() * 1.0;
        const z = -4.5 - Math.random() * 4.5;
        const pair = fixedCols[i % fixedCols.length];
        this.launchFirework({
          targetPos: new THREE.Vector3(spreadX, y, z),
          style: styles[(i + Math.floor(Math.random() * 2)) % styles.length],
          colorA: pair[0],
          colorB: pair[1],
        });
      }, i * 180);
    }
  }

  _detonateFirework(origin, style, colorA, colorB) {
    const slot = this.fwCursor % this.fwShellCount;
    this.fwCursor++;
    const base = slot * this.fwPerShell;

    // 天空漫反射微亮 & 通知音频播放远空烟花音效
    this.fireworkFlash.r = Math.min(1.6, this.fireworkFlash.r + colorA.r * 0.45);
    this.fireworkFlash.g = Math.min(1.6, this.fireworkFlash.g + colorA.g * 0.45);
    this.fireworkFlash.b = Math.min(1.6, this.fireworkFlash.b + colorA.b * 0.45);
    if (this.callbacks.onFireworkBurst) {
      this.callbacks.onFireworkBurst(style === 'willow' ? 1.0 : 0.85);
    }

    const tiltX = (Math.random() - 0.5) * 0.7;
    const tiltZ = (Math.random() - 0.5) * 0.7;
    const euler = new THREE.Euler(tiltX, (Math.random() - 0.5) * 0.6, tiltZ);
    const v = new THREE.Vector3();

    for (let i = 0; i < this.fwPerShell; i++) {
      const idx = base + i;
      const i3 = idx * 3;
      this.fwPos[i3] = origin.x;
      this.fwPos[i3 + 1] = origin.y;
      this.fwPos[i3 + 2] = origin.z;

      let drag = 1.45;
      let grav = 1.35;
      let maxLife = 1.9 + Math.random() * 0.9;
      let sz = 3.2 + Math.random() * 3.4;
      let mixT = Math.random();

      if (style === 'heart') {
        // 3D 童话浪漫爱心烟花
        const t = (i / this.fwPerShell) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const scale = 0.24 + (i % 4 === 0 ? -0.06 : 0.0) + (Math.random() - 0.5) * 0.03;
        v.set(hx * scale, hy * scale, (Math.random() - 0.5) * 0.55);
        v.applyEuler(new THREE.Euler(0, (Math.random() - 0.5) * 0.45, 0));
        drag = 1.55;
        grav = 0.85;
        maxLife = 2.25 + Math.random() * 0.6;
        sz = 3.6 + Math.random() * 2.8;
      } else if (style === 'ring') {
        if (i < this.fwPerShell * 0.68) {
          const a = (i / (this.fwPerShell * 0.68)) * Math.PI * 2;
          const spd = 4.6 + (Math.random() - 0.5) * 0.6;
          v.set(Math.cos(a) * spd, (Math.random() - 0.5) * 0.35, Math.sin(a) * spd);
          v.applyEuler(euler);
          mixT = 0.15;
        } else {
          const a = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const spd = 1.6 + Math.random() * 1.9;
          v.set(Math.sin(phi) * Math.cos(a) * spd, Math.cos(phi) * spd, Math.sin(phi) * Math.sin(a) * spd);
          mixT = 0.9;
        }
        drag = 1.38;
        grav = 1.05;
      } else if (style === 'willow') {
        // 迪士尼招牌金色垂柳瀑布
        const a = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const spd = 2.2 + Math.pow(Math.random(), 0.55) * 3.8;
        v.set(Math.sin(phi) * Math.cos(a) * spd, Math.cos(phi) * spd + 0.5, Math.sin(phi) * Math.sin(a) * spd);
        drag = 1.15;
        grav = 1.85;
        maxLife = 2.45 + Math.random() * 0.95;
        sz = 3.0 + Math.random() * 3.2;
      } else {
        // 绚丽双层童话菊花球
        const a = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const inner = i % 3 === 0;
        const spd = inner ? 2.1 + Math.random() * 1.2 : 4.2 + Math.random() * 1.2;
        v.set(Math.sin(phi) * Math.cos(a) * spd, Math.cos(phi) * spd, Math.sin(phi) * Math.sin(a) * spd);
        mixT = inner ? 0.92 : 0.12;
        drag = 1.52;
        grav = 1.25;
      }

      this.fwVel[i3] = v.x;
      this.fwVel[i3 + 1] = v.y;
      this.fwVel[i3 + 2] = v.z;

      const c = colorA.clone().lerp(colorB, mixT);
      this.fwCol[i3] = c.r * 1.45;
      this.fwCol[i3 + 1] = c.g * 1.45;
      this.fwCol[i3 + 2] = c.b * 1.45;

      this.fwSize[idx] = sz;
      this.fwAlpha[idx] = 1.0;
      this.fwSparkle[idx] = Math.random() > 0.45 ? 1.0 : 0.0;
      this.fwLife[idx] = 0.001;
      this.fwMaxLife[idx] = maxLife;
      this.fwDrag[idx] = drag;
      this.fwGrav[idx] = grav;
    }

    const g = this.fireworkPoints.geometry;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aSparkle.needsUpdate = true;
  }

  _updateFireworks(dt) {
    // 1. 更新升空火箭并拖出金色火花尾迹
    for (let i = this.fwRockets.length - 1; i >= 0; i--) {
      const r = this.fwRockets[i];
      r.age += dt;
      const u = Math.min(1, r.age / r.dur);
      const ease = 1 - Math.pow(1 - u, 2.2);
      r.pos.lerpVectors(r.startPos, r.targetPos, ease);
      r.pos.x += Math.sin(u * Math.PI) * 0.35;

      // 向精灵粒子池写入升空尾迹
      this._emitPixieDust(r.pos, r.colorA, 4.4, 0.42, 0.35);

      if (u >= 1) {
        this._detonateFirework(r.targetPos, r.style, r.colorA, r.colorB);
        this.fwRockets.splice(i, 1);
      }
    }

    // 2. 更新所有烟花爆炸粒子物理运动
    const total = this.fwShellCount * this.fwPerShell;
    let anyAlive = false;
    for (let i = 0; i < total; i++) {
      const life = this.fwLife[i];
      if (life <= 0) continue;

      const nextLife = life + dt;
      const maxL = this.fwMaxLife[i];
      if (nextLife >= maxL) {
        this.fwLife[i] = 0;
        this.fwAlpha[i] = 0;
        anyAlive = true;
        continue;
      }

      anyAlive = true;
      this.fwLife[i] = nextLife;
      const i3 = i * 3;
      const damp = Math.exp(-dt * this.fwDrag[i]);
      this.fwVel[i3] *= damp;
      this.fwVel[i3 + 1] = this.fwVel[i3 + 1] * damp - this.fwGrav[i] * dt;
      this.fwVel[i3 + 2] *= damp;

      this.fwPos[i3] += this.fwVel[i3] * dt;
      this.fwPos[i3 + 1] += this.fwVel[i3 + 1] * dt;
      this.fwPos[i3 + 2] += this.fwVel[i3 + 2] * dt;

      const u = nextLife / maxL;
      const strobe = u > 0.55 ? 0.5 + 0.5 * Math.sin(nextLife * 28.0 + i * 7.3) : 1.0;
      this.fwAlpha[i] = Math.pow(1 - u, 1.45) * strobe;
    }

    if (anyAlive) {
      const g = this.fireworkPoints.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
    }

    // 天空烟花辉光衰减
    this.fireworkFlash.multiplyScalar(Math.exp(-dt * 2.8));
    this.skyUniforms.uFireworkFlash.value.copy(this.fireworkFlash);
  }

  /**
   * 迪士尼精灵彗星池（3 只常驻童话仙灵 + 开局螺旋星灵 + 迪士尼弧形许愿流星 + 指针魔杖星尘）
   */
  _initPixieSystem() {
    this.pixieCap = 3000;
    this.pixieIdx = 0;
    this.pxPos = new Float32Array(this.pixieCap * 3);
    this.pxVel = new Float32Array(this.pixieCap * 3);
    this.pxCol = new Float32Array(this.pixieCap * 3);
    this.pxSize = new Float32Array(this.pixieCap);
    this.pxAlpha = new Float32Array(this.pixieCap);
    this.pxLife = new Float32Array(this.pixieCap);
    this.pxMaxLife = new Float32Array(this.pixieCap);
    this.pxGrav = new Float32Array(this.pixieCap);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pxPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pxCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pxSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pxAlpha, 1));

    this.pixieUniforms = {
      uPixelRatio: { value: this.pixelRatio },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: PIXIE_TRAIL_VERTEX,
      fragmentShader: PIXIE_TRAIL_FRAGMENT,
      uniforms: this.pixieUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pixiePoints = new THREE.Points(geo, mat);
    this.pixiePoints.frustumCulled = false;
    this.scene.add(this.pixiePoints);

    // 3 只环绕童话树/城堡飞舞的精灵光球
    this.fairyOrbs = [];
    const orbGeo = new THREE.SphereGeometry(0.065, 10, 10);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: '#fff6d8',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(orbGeo, m);
      this.scene.add(mesh);
      this.fairyOrbs.push({
        mesh,
        mat: m,
        phase: (i / 3) * Math.PI * 2,
        speed: 0.58 + i * 0.14,
        radiusBase: 2.85 + i * 0.52,
        slot: i,
        emitAccum: 0,
      });
    }

    // 迪士尼经典弧线许愿流星状态
    this.wishingArc = {
      active: false,
      age: 0,
      dur: 1.55,
      pos: new THREE.Vector3(),
      emitAccum: 0,
    };
    this.introCometPos = new THREE.Vector3();
  }

  _emitPixieDust(pos, color, size = 3.5, maxLife = 0.85, spread = 0.35) {
    const idx = this.pixieIdx % this.pixieCap;
    this.pixieIdx++;
    const i3 = idx * 3;
    this.pxPos[i3] = pos.x + (Math.random() - 0.5) * 0.08;
    this.pxPos[i3 + 1] = pos.y + (Math.random() - 0.5) * 0.08;
    this.pxPos[i3 + 2] = pos.z + (Math.random() - 0.5) * 0.08;

    this.pxVel[i3] = (Math.random() - 0.5) * spread;
    this.pxVel[i3 + 1] = (Math.random() - 0.3) * spread * 0.85;
    this.pxVel[i3 + 2] = (Math.random() - 0.5) * spread;

    this.pxCol[i3] = color.r * 1.35;
    this.pxCol[i3 + 1] = color.g * 1.35;
    this.pxCol[i3 + 2] = color.b * 1.35;

    this.pxSize[idx] = size * (0.75 + Math.random() * 0.55);
    this.pxAlpha[idx] = 1.0;
    this.pxLife[idx] = 0.001;
    this.pxMaxLife[idx] = maxLife * (0.75 + Math.random() * 0.45);
    this.pxGrav[idx] = 0.16;
    this._pxMetaDirty = true;
  }

  _emitPixieDustEx(x, y, z, vx, vy, vz, color, size = 4.2, maxLife = 1.0, grav = 0.16) {
    const idx = this.pixieIdx % this.pixieCap;
    this.pixieIdx++;
    const i3 = idx * 3;
    this.pxPos[i3] = x;
    this.pxPos[i3 + 1] = y;
    this.pxPos[i3 + 2] = z;

    this.pxVel[i3] = vx;
    this.pxVel[i3 + 1] = vy;
    this.pxVel[i3 + 2] = vz;

    this.pxCol[i3] = color.r * 1.42;
    this.pxCol[i3 + 1] = color.g * 1.42;
    this.pxCol[i3 + 2] = color.b * 1.42;

    this.pxSize[idx] = size * (0.75 + Math.random() * 0.55);
    this.pxAlpha[idx] = 1.0;
    this.pxLife[idx] = 0.001;
    this.pxMaxLife[idx] = maxLife * (0.75 + Math.random() * 0.45);
    this.pxGrav[idx] = grav;
    this._pxMetaDirty = true;
  }

  triggerLakeSplash(x, z, strength = 1.2) {
    const slot = this.splashes[this.splashNextIdx % this.splashes.length];
    this.splashNextIdx++;
    slot.x = x;
    slot.z = z;
    slot.age = 0.001;
    slot.strength = strength;
  }

  _emitWaterSplashDrops(x, z, count = 42, radialRing = false) {
    const p = this.paletteAnim.current;
    const iceTint = new THREE.Color('#bcecff');
    for (let i = 0; i < count; i++) {
      const ang = radialRing
        ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16
        : Math.random() * Math.PI * 2;
      const spd = (radialRing ? 1.55 : 0.95) + Math.random() * (radialRing ? 2.1 : 1.75);
      const vy = (radialRing ? 2.2 : 1.75) + Math.random() * 2.15;
      const col = i % 3 === 0 ? p.starCore : (i % 3 === 1 ? iceTint : p.starGlow);
      this._emitPixieDustEx(
        x + Math.cos(ang) * 0.12,
        FLOOR_Y + 0.08,
        z + Math.sin(ang) * 0.12,
        Math.cos(ang) * spd,
        vy,
        Math.sin(ang) * spd,
        col,
        radialRing ? 5.2 : 4.6,
        radialRing ? 1.35 : 1.08,
        3.1
      );
    }
  }

  /**
   * 触发迪士尼标志性弧线许愿流星（从左后高空划过树顶星冠优雅弧线，并在右上方化作星尘）
   */
  triggerWishingArc() {
    this.wishingArc.active = true;
    this.wishingArc.age = 0;
    this.wishingArc.emitAccum = 0;
    if (this.callbacks.onWishingStar) {
      this.callbacks.onWishingStar();
    }
  }

  _updatePixieSystem(dt, t) {
    const p = this.paletteAnim.current;
    const fairyCols = [p.starCore, p.accent, p.ribbonB];

    // 1. 3 只仙灵：常驻环绕飞舞；第三幕织树期间其中 2 只化作伴飞双星灵随星冠螺旋共舞
    const introSpiralFairies = this.introState.active && this.introState.stage === 3;
    const activeFairies = this.wake > 0.45 && !this.introState.active;
    for (let i = 0; i < this.fairyOrbs.length; i++) {
      const f = this.fairyOrbs[i];
      if (introSpiralFairies && i < 2) {
        f.mesh.visible = true;
        const u = THREE.MathUtils.clamp((this.introState.time - 4.70) / 3.20, 0, 1);
        const sEase = 0.72 * (u * u * (3 - 2 * u)) + 0.28 * u;
        const offsetAng = -Math.PI * 0.35 + sEase * Math.PI * 2 * 4.0 + (i === 0 ? 2.15 : -2.15);
        const lagU = Math.max(0, sEase - 0.07 * (i + 1));
        const r = Math.min(1, lagU * 5.2) * (Math.pow(1 - lagU, 0.84) * 3.35) + 0.28;
        const y = THREE.MathUtils.lerp(FLOOR_Y + 0.3, STAR_Y + 0.15, lagU);
        f.mesh.position.set(Math.cos(offsetAng) * r, y, Math.sin(offsetAng) * r);
        const col = i === 0 ? p.accent : p.ribbonB;
        f.mat.color.copy(col);
        f.mesh.scale.setScalar(1.05 + 0.35 * Math.sin(t * 9.0 + f.phase));
        f.emitAccum += dt;
        if (f.emitAccum > 0.016) {
          f.emitAccum = 0;
          this._emitPixieDust(f.mesh.position, col, 3.8, 0.95, 0.45);
        }
        continue;
      }

      f.mesh.visible = activeFairies;
      if (!activeFairies) continue;

      const ang = t * f.speed + f.phase;
      const hWave = Math.sin(t * 0.48 + f.phase * 1.7) * 0.5 + 0.5; // 0..1
      const coneScale = this.weights.galaxy > 0.5 ? 1.85 : (1.15 - hWave * 0.72);
      const r = f.radiusBase * coneScale + Math.sin(t * 1.9 + f.phase) * 0.35;
      const y = TREE_BOTTOM + 0.6 + hWave * (TREE_HEIGHT + 0.35);

      f.mesh.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      const col = fairyCols[f.slot];
      f.mat.color.copy(col);
      f.mesh.scale.setScalar(0.85 + 0.35 * Math.sin(t * 7.0 + f.phase) + this.beat * 0.3);

      f.emitAccum += dt;
      if (f.emitAccum > 0.022) {
        f.emitAccum = 0;
        this._emitPixieDust(f.mesh.position, col, 3.3, 0.92, 0.32);
      }
    }

    // 2. 迪士尼弧形许愿流星（经典拱桥弧线划过星冠上方）
    if (this.wishingArc.active) {
      this.wishingArc.age += dt;
      const u = Math.min(1, this.wishingArc.age / this.wishingArc.dur);
      // 二次贝塞尔弧线：左侧低起 -> 越过星冠正上方最高点 -> 右上优雅收尾
      const p0x = -6.8, p0y = 2.6, p0z = -2.2;
      const p1x = 0.0,  p1y = 8.4, p1z = 1.6;
      const p2x = 6.2,  p2y = 5.1, p2z = -2.8;
      const inv = 1 - u;
      this.wishingArc.pos.set(
        inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x,
        inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y,
        inv * inv * p0z + 2 * inv * u * p1z + u * u * p2z
      );

      for (let k = 0; k < 4; k++) {
        const col = k === 0 ? p.starCore : (k === 1 ? p.starGlow : p.accent);
        this._emitPixieDust(this.wishingArc.pos, col, 5.2 - k * 0.6, 1.15, 0.68);
      }

      if (u >= 1) {
        this.wishingArc.active = false;
        // 弧线终点绽放璀璨小星花
        for (let k = 0; k < 28; k++) {
          this._emitPixieDust(this.wishingArc.pos, k % 2 === 0 ? p.starCore : p.starGlow, 5.4, 1.35, 3.2);
        }
      }
    }

    // 3. 更新粒子池物理与闪烁衰减
    let dirty = false;
    for (let i = 0; i < this.pixieCap; i++) {
      const life = this.pxLife[i];
      if (life <= 0) continue;
      dirty = true;
      const nl = life + dt;
      const ml = this.pxMaxLife[i];
      if (nl >= ml) {
        this.pxLife[i] = 0;
        this.pxAlpha[i] = 0;
        continue;
      }
      this.pxLife[i] = nl;
      const i3 = i * 3;
      this.pxVel[i3] *= Math.exp(-dt * 1.4);
      this.pxVel[i3 + 1] = this.pxVel[i3 + 1] * Math.exp(-dt * 1.1) - (this.pxGrav[i] || 0.16) * dt;
      this.pxVel[i3 + 2] *= Math.exp(-dt * 1.4);
      this.pxPos[i3] += this.pxVel[i3] * dt;
      this.pxPos[i3 + 1] += this.pxVel[i3 + 1] * dt;
      this.pxPos[i3 + 2] += this.pxVel[i3 + 2] * dt;
      // 水花星沫落回冰湖表面时柔和消散，避免穿透湖底
      if (this.pxGrav[i] > 1.0 && this.pxPos[i3 + 1] < FLOOR_Y + 0.04) {
        this.pxPos[i3 + 1] = FLOOR_Y + 0.04;
        this.pxVel[i3 + 1] = Math.abs(this.pxVel[i3 + 1]) * 0.22;
      }

      const u = nl / ml;
      const twinkle = 0.65 + 0.35 * Math.sin(nl * 22.0 + i * 3.1);
      this.pxAlpha[i] = Math.pow(1 - u, 1.35) * twinkle;
    }

    if (dirty || this._pxMetaDirty) {
      const g = this.pixiePoints.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
      if (this._pxMetaDirty) {
        g.attributes.aColor.needsUpdate = true;
        g.attributes.aSize.needsUpdate = true;
        this._pxMetaDirty = false;
      }
    }
  }

  /**
   * 电影级 3D 液态水冠（外层郁金香冠壁 + 内层沃辛顿喷柱）与高速速度拉伸水滴/水雾系统
   * 直接加入主 scene，自动进入冰湖魔镜倒影通道，实现水上+水下对称立体水花雕塑
   */
  _initWaterSplashSystem() {
    const p = this.paletteAnim.current;
    const crownGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 72, 18, true);
    crownGeo.translate(0, 0.5, 0);

    this.splashCrowns = [];
    this.splashCrownNextIdx = 0;

    for (let i = 0; i < 3; i++) {
      const makeUniforms = (isInner) => ({
        uAge: { value: -1 },
        uDuration: { value: 1.18 },
        uScale: { value: 1.0 },
        uDirAngle: { value: 0.0 },
        uSymmetric: { value: 0.0 },
        uInnerJet: { value: isInner ? 1.0 : 0.0 },
        uSeed: { value: i * 3.71 + 1.2 },
        uColorIce: { value: new THREE.Color('#c8f2ff') },
        uColorGold: { value: p.starGlow.clone() },
        uStarCore: { value: p.starCore.clone() },
      });

      const outerUniforms = makeUniforms(false);
      const outerMat = new THREE.ShaderMaterial({
        vertexShader: SPLASH_CROWN_VERTEX,
        fragmentShader: SPLASH_CROWN_FRAGMENT,
        uniforms: outerUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const outerMesh = new THREE.Mesh(crownGeo, outerMat);
      outerMesh.visible = false;
      outerMesh.frustumCulled = false;
      this.scene.add(outerMesh);

      const innerUniforms = makeUniforms(true);
      const innerMat = new THREE.ShaderMaterial({
        vertexShader: SPLASH_CROWN_VERTEX,
        fragmentShader: SPLASH_CROWN_FRAGMENT,
        uniforms: innerUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const innerMesh = new THREE.Mesh(crownGeo, innerMat);
      innerMesh.visible = false;
      innerMesh.frustumCulled = false;
      this.scene.add(innerMesh);

      this.splashCrowns.push({
        active: false,
        age: 0,
        duration: 1.18,
        outerMesh,
        innerMesh,
        outerUniforms,
        innerUniforms,
      });
    }

    // 速度拉伸液态水滴、水丝与背光冰雾粒子池
    this.waterDropCap = 960;
    this.waterDropIdx = 0;
    this.wdPos = new Float32Array(this.waterDropCap * 3);
    this.wdVel = new Float32Array(this.waterDropCap * 3);
    this.wdCol = new Float32Array(this.waterDropCap * 3);
    this.wdSize = new Float32Array(this.waterDropCap);
    this.wdAlpha = new Float32Array(this.waterDropCap);
    this.wdKind = new Float32Array(this.waterDropCap);
    this.wdLife = new Float32Array(this.waterDropCap);
    this.wdMaxLife = new Float32Array(this.waterDropCap);
    this.wdGrav = new Float32Array(this.waterDropCap);
    this.wdDrag = new Float32Array(this.waterDropCap);
    this.wdBounces = new Uint8Array(this.waterDropCap);

    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(this.wdPos, 3));
    dropGeo.setAttribute('aVel', new THREE.BufferAttribute(this.wdVel, 3));
    dropGeo.setAttribute('aColor', new THREE.BufferAttribute(this.wdCol, 3));
    dropGeo.setAttribute('aSize', new THREE.BufferAttribute(this.wdSize, 1));
    dropGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.wdAlpha, 1));
    dropGeo.setAttribute('aKind', new THREE.BufferAttribute(this.wdKind, 1));

    this.waterDropUniforms = {
      uPixelRatio: { value: this.pixelRatio },
    };
    const dropMat = new THREE.ShaderMaterial({
      vertexShader: WATER_DROP_VERTEX,
      fragmentShader: WATER_DROP_FRAGMENT,
      uniforms: this.waterDropUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.waterDropPoints = new THREE.Points(dropGeo, dropMat);
    this.waterDropPoints.frustumCulled = false;
    this.scene.add(this.waterDropPoints);
  }

  triggerSplashCrown(x, z, dirAngle = 0, scale = 1.12, symmetric = false, duration = 1.18) {
    const slot = this.splashCrowns[this.splashCrownNextIdx % this.splashCrowns.length];
    this.splashCrownNextIdx++;
    slot.active = true;
    slot.age = 0.001;
    slot.duration = duration;
    const seed = Math.random() * 6.283;

    slot.outerMesh.position.set(x, FLOOR_Y + 0.015, z);
    slot.innerMesh.position.set(x, FLOOR_Y + 0.015, z);
    slot.outerMesh.visible = true;
    slot.innerMesh.visible = true;

    for (const u of [slot.outerUniforms, slot.innerUniforms]) {
      u.uAge.value = 0.001;
      u.uDuration.value = duration;
      u.uScale.value = scale;
      u.uDirAngle.value = dirAngle;
      u.uSymmetric.value = symmetric ? 1.0 : 0.0;
      u.uSeed.value = seed;
    }
  }

  _emitWaterDrop(x, y, z, vx, vy, vz, color, size, maxLife, grav = 5.8, kind = 0, drag = 0.55) {
    const idx = this.waterDropIdx % this.waterDropCap;
    this.waterDropIdx++;
    const i3 = idx * 3;
    this.wdPos[i3] = x;
    this.wdPos[i3 + 1] = y;
    this.wdPos[i3 + 2] = z;

    this.wdVel[i3] = vx;
    this.wdVel[i3 + 1] = vy;
    this.wdVel[i3 + 2] = vz;

    this.wdCol[i3] = color.r;
    this.wdCol[i3 + 1] = color.g;
    this.wdCol[i3 + 2] = color.b;

    this.wdSize[idx] = size;
    this.wdAlpha[idx] = 1.0;
    this.wdKind[idx] = kind;
    this.wdLife[idx] = 0.001;
    this.wdMaxLife[idx] = maxLife;
    this.wdGrav[idx] = grav;
    this.wdDrag[idx] = drag;
    this.wdBounces[idx] = 0;
    this._wdMetaDirty = true;
  }

  _emitCinemaWaterSplash(x, z, dirX = 1, dirZ = 0, count = 48, power = 0.72, symmetric = false) {
    const p = this.paletteAnim.current;
    const iceBright = this._iceBright;
    const iceCool = this._iceCool;
    const mistTint = this._mistTint;
    const baseAngle = Math.atan2(dirZ, dirX);

    for (let i = 0; i < count; i++) {
      const r01 = i / count;
      if (r01 < 0.60) {
        // 1. 轻盈前掠的晶莹微露扇面（精致低抛，如燕尾掠波带起一串银珠）
        const spread = symmetric
          ? (i / (count * 0.60)) * Math.PI * 2 + (Math.random() - 0.5) * 0.16
          : baseAngle + (Math.random() - 0.5) * 1.45;
        const alignBoost = symmetric ? 1.0 : (0.72 + 0.42 * Math.max(0, Math.cos(spread - baseAngle)));
        const hSpd = (0.78 + Math.random() * 1.38) * power * alignBoost;
        const vSpd = (0.95 + Math.random() * 1.25) * power * (0.82 + 0.26 * alignBoost);
        const col = i % 4 === 0 ? p.starCore : (i % 3 === 0 ? p.starGlow : (i % 2 === 0 ? iceBright : iceCool));
        const radOff = 0.06 + Math.random() * 0.14;
        this._emitWaterDrop(
          x + Math.cos(spread) * radOff,
          FLOOR_Y + 0.05 + Math.random() * 0.05,
          z + Math.sin(spread) * radOff,
          Math.cos(spread) * hSpd,
          vSpd,
          Math.sin(spread) * hSpd,
          col,
          (1.8 + Math.random() * 1.6) * (0.88 + 0.15 * power),
          0.68 + Math.random() * 0.42,
          3.4,
          0,
          0.78
        );
      } else if (r01 < 0.82) {
        // 2. 沿薄纱花冠缘轻轻跃起的高抛细露珠（滞空柔润，轻盈落下微弹）
        const ang = symmetric
          ? Math.floor(Math.random() * 12) * (Math.PI * 2 / 12) + (Math.random() - 0.5) * 0.12
          : baseAngle + (Math.random() - 0.5) * 2.6;
        const hSpd = (0.36 + Math.random() * 0.78) * power;
        const vSpd = (1.35 + Math.random() * 1.15) * power;
        const col = i % 3 === 0 ? p.starCore : iceBright;
        this._emitWaterDrop(
          x + Math.cos(ang) * 0.10,
          FLOOR_Y + 0.08,
          z + Math.sin(ang) * 0.10,
          Math.cos(ang) * hSpd,
          vSpd,
          Math.sin(ang) * hSpd,
          col,
          2.0 + Math.random() * 1.4,
          0.82 + Math.random() * 0.42,
          3.6,
          0,
          0.62
        );
      } else if (r01 < 0.90) {
        // 3. 湖面贴水游移的一缕极薄月光微雾
        const ang = symmetric ? Math.random() * Math.PI * 2 : baseAngle + (Math.random() - 0.5) * 2.0;
        const hSpd = (0.35 + Math.random() * 0.72) * power;
        const vSpd = (0.22 + Math.random() * 0.36) * power;
        const col = i % 2 === 0 ? mistTint : p.starGlow;
        this._emitWaterDrop(
          x + Math.cos(ang) * 0.14,
          FLOOR_Y + 0.08 + Math.random() * 0.08,
          z + Math.sin(ang) * 0.14,
          Math.cos(ang) * hSpd,
          vSpd,
          Math.sin(ang) * hSpd,
          col,
          5.8 + Math.random() * 3.6,
          0.72 + Math.random() * 0.36,
          0.18,
          1,
          2.6
        );
      } else {
        // 4. 点水瞬间如碎钻星辰般的零星微芒
        const ang = Math.random() * Math.PI * 2;
        const hSpd = (0.65 + Math.random() * 1.15) * power;
        const vSpd = (0.85 + Math.random() * 1.10) * power;
        this._emitWaterDrop(
          x + Math.cos(ang) * 0.08,
          FLOOR_Y + 0.06,
          z + Math.sin(ang) * 0.08,
          Math.cos(ang) * hSpd,
          vSpd,
          Math.sin(ang) * hSpd,
          p.starCore,
          2.4 + Math.random() * 1.4,
          0.48 + Math.random() * 0.28,
          2.6,
          2,
          1.05
        );
      }
    }
  }

  _updateWaterSplashSystem(dt) {
    // 1. 更新 3D 液态水冠与内层喷柱
    for (const slot of this.splashCrowns) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.duration + 0.08) {
        slot.active = false;
        slot.outerMesh.visible = false;
        slot.innerMesh.visible = false;
        continue;
      }
      slot.outerUniforms.uAge.value = slot.age;
      slot.innerUniforms.uAge.value = slot.age;
    }

    // 2. 更新高速液态水滴、水丝与背光冰雾物理轨迹
    let dirty = false;
    for (let i = 0; i < this.waterDropCap; i++) {
      const life = this.wdLife[i];
      if (life <= 0) continue;
      dirty = true;
      const nl = life + dt;
      const ml = this.wdMaxLife[i];
      if (nl >= ml) {
        this.wdLife[i] = 0;
        this.wdAlpha[i] = 0;
        continue;
      }
      this.wdLife[i] = nl;
      const i3 = i * 3;
      const dragExp = Math.exp(-dt * this.wdDrag[i]);
      this.wdVel[i3] *= dragExp;
      this.wdVel[i3 + 1] = this.wdVel[i3 + 1] * Math.exp(-dt * Math.min(this.wdDrag[i], 1.2)) - this.wdGrav[i] * dt;
      this.wdVel[i3 + 2] *= dragExp;

      this.wdPos[i3] += this.wdVel[i3] * dt;
      this.wdPos[i3 + 1] += this.wdVel[i3 + 1] * dt;
      this.wdPos[i3 + 2] += this.wdVel[i3 + 2] * dt;

      // 液滴落回冰湖时产生一次轻盈二次微弹再融入水面
      if (this.wdKind[i] < 0.5 && this.wdPos[i3 + 1] < FLOOR_Y + 0.03) {
        this.wdPos[i3 + 1] = FLOOR_Y + 0.03;
        if (this.wdBounces[i] === 0 && Math.abs(this.wdVel[i3 + 1]) > 0.65) {
          this.wdBounces[i] = 1;
          this.wdVel[i3 + 1] = Math.abs(this.wdVel[i3 + 1]) * 0.26;
          this.wdVel[i3] *= 0.55;
          this.wdVel[i3 + 2] *= 0.55;
        } else {
          this.wdVel[i3 + 1] = 0;
          this.wdLife[i] = Math.max(nl, ml * 0.84);
        }
      }

      const u = this.wdLife[i] / ml;
      if (this.wdKind[i] > 0.5 && this.wdKind[i] < 1.5) {
        // 冰雾柔缓展开再消散
        this.wdAlpha[i] = Math.sin(Math.min(u * 1.15, 1) * Math.PI) * (1 - u * 0.55);
      } else {
        this.wdAlpha[i] = Math.pow(Math.max(1 - u, 0), 1.18);
      }
    }

    if (dirty || this._wdMetaDirty) {
      const g = this.waterDropPoints.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.aVel.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
      if (this._wdMetaDirty) {
        g.attributes.aColor.needsUpdate = true;
        g.attributes.aSize.needsUpdate = true;
        g.attributes.aKind.needsUpdate = true;
        this._wdMetaDirty = false;
      }
    }
  }

  /**
   * 升级雪花系统（远景细雪晶 + 中景 6 瓣程序化水晶雪花 + 前景奶油焦外光学散景）
   */
  _initSnowParticles() {
    const count = 3400;
    const positions = new Float32Array(count * 3);
    const snowMeta = new Float32Array(count * 4);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      let kind = 0.0;
      if (i < 220) kind = 1.0;        // 奶油光学焦外散景
      else if (i < 1150) kind = 0.5;  // 精致旋转 6 瓣水晶雪花

      const radius = kind > 0.75 ? 4.2 + rng() * 10.5 : (kind > 0.25 ? 3.2 + rng() * 15.0 : 3.5 + rng() * 25.0);
      const a = rng() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * radius;
      positions[i * 3 + 1] = -4 + rng() * 22;
      positions[i * 3 + 2] = Math.sin(a) * radius;

      snowMeta[i * 4] = kind > 0.75 ? 4.8 + rng() * 5.2 : (kind > 0.25 ? 2.6 + rng() * 2.8 : 1.7 + rng() * 2.4);
      snowMeta[i * 4 + 1] = kind > 0.75 ? 0.32 + rng() * 0.42 : (kind > 0.25 ? 0.48 + rng() * 0.65 : 0.58 + rng() * 0.95);
      snowMeta[i * 4 + 2] = rng();
      snowMeta[i * 4 + 3] = kind;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSnow', new THREE.BufferAttribute(snowMeta, 4));

    const p = this.paletteAnim.current;
    this.snowUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uBeat: { value: 0 },
      uSnowColor: { value: p.snow.clone() },
      uAccent: { value: p.accent.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERTEX,
      fragmentShader: SNOW_FRAGMENT,
      uniforms: this.snowUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(geo, mat);
    this.scene.add(this.snowPoints);
  }

  _initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.pixelRatio);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const halfW = Math.max(1, Math.floor(window.innerWidth * 0.5));
    const halfH = Math.max(1, Math.floor(window.innerHeight * 0.5));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(halfW, halfH),
      0.28,
      0.34,
      0.86
    );
    this.composer.addPass(this.bloomPass);
    // addPass 会按全分辨率重置 pass，显式保持半分辨率辉光以大幅降载
    this.bloomPass.setSize(halfW, halfH);

    // 电影级童话调色与微镜头色散 + 防色带胶片微粒后期 Pass
    this.cinematicPass = new ShaderPass(CINEMATIC_POST_SHADER);
    this.composer.addPass(this.cinematicPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const maxDpr = this.qualityMode === 'ultra' ? 1.5 : 1.05;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(w, h);
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));

      if (this.reflectTarget) {
        const rw = Math.max(256, Math.floor(w * 0.38));
        const rh = Math.max(144, Math.floor(h * 0.38));
        this.reflectTarget.setSize(rw, rh);
      }

      this._syncPixelRatioUniforms();
    };
    window.addEventListener('resize', this._onResize);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pointerDownTime = performance.now();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.callbacks.onPointerMove) {
        this.callbacks.onPointerMove(this.pointer.x, this.pointer.y);
      }
      this._updateHoverCursor();

      // 魔杖指针星尘拖尾（非聚焦态且画面已唤醒时触发）
      if (this.targetFocusDim < 0.5 && this.wake > 0.4) {
        this._cursorDustAccum += 1;
        if (this._cursorDustAccum >= 2) {
          this._cursorDustAccum = 0;
          this.raycaster.setFromCamera(this.pointer, this.camera);
          const camDir = new THREE.Vector3();
          this.camera.getWorldDirection(camDir);
          this._rayPlane.setFromNormalAndCoplanarPoint(camDir, new THREE.Vector3(0, 0.6, 0));
          if (this.raycaster.ray.intersectPlane(this._rayPlane, this._rayHit)) {
            const p = this.paletteAnim.current;
            const c = Math.random() < 0.6 ? p.starCore : p.accent;
            this._emitPixieDust(this._rayHit, c, 2.9, 0.72, 0.45);
          }
        }
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredPolaroidId = null;
      if (this.callbacks.onPolaroidHover) this.callbacks.onPolaroidHover(null);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      const dt = performance.now() - this.pointerDownTime;
      if (dist > 7 || dt > 420) return;

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._handleClick();
    });
  }

  _syncPixelRatioUniforms() {
    this.treeUniforms.uPixelRatio.value = this.pixelRatio;
    this.ribbonUniforms.uPixelRatio.value = this.pixelRatio;
    this.fireflyUniforms.uPixelRatio.value = this.pixelRatio;
    this.snowUniforms.uPixelRatio.value = this.pixelRatio;
    this.dustUniforms.uPixelRatio.value = this.pixelRatio;
    this.lanternUniforms.uPixelRatio.value = this.pixelRatio;
    this.fwUniforms.uPixelRatio.value = this.pixelRatio;
    this.pixieUniforms.uPixelRatio.value = this.pixelRatio;
    if (this.waterDropUniforms) this.waterDropUniforms.uPixelRatio.value = this.pixelRatio;
  }

  _updateHoverCursor() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let hoverPolaroid = null;
    if (this.polaroidPickTargets && this.polaroidPickTargets.length > 0) {
      const pHits = this.raycaster.intersectObjects(this.polaroidPickTargets, false);
      if (pHits.length > 0) {
        hoverPolaroid = pHits[0].object.userData.polaroidId;
      }
    }
    if (hoverPolaroid !== this.hoveredPolaroidId) {
      this.hoveredPolaroidId = hoverPolaroid;
      if (this.callbacks.onPolaroidHover) {
        this.callbacks.onPolaroidHover(hoverPolaroid);
      }
    }
    if (hoverPolaroid) {
      this.canvas.style.cursor = 'pointer';
      return;
    }
    const starHits = this.raycaster.intersectObject(this.starHitMesh, false);
    this.canvas.style.cursor = starHits.length > 0 ? 'pointer' : 'grab';
  }

  _handleClick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.polaroidPickTargets && this.polaroidPickTargets.length > 0) {
      const pHits = this.raycaster.intersectObjects(this.polaroidPickTargets, false);
      if (pHits.length > 0 && this.callbacks.onPolaroidClick) {
        this.callbacks.onPolaroidClick(pHits[0].object.userData.polaroidId);
        return;
      }
    }

    const starHits = this.raycaster.intersectObject(this.starHitMesh, false);
    if (starHits.length > 0) {
      this.triggerStarShower();
      this.triggerWishingArc();
      if (this.callbacks.onStarClick) this.callbacks.onStarClick();
      return;
    }

    // 如果未聚焦拍立得且点在上方夜空区域，直接向点击方向放飞一发许愿烟花！
    if (this.targetFocusDim < 0.5 && !this.introState.active && this.pointer.y > 0.05) {
      const dir = this.raycaster.ray.direction.clone();
      const targetPos = this.camera.position.clone().addScaledVector(dir, 18.5);
      targetPos.y = Math.max(3.6, Math.min(10.5, targetPos.y));
      this.launchFirework({ targetPos });
    }

    if (this.callbacks.onBackgroundClick) {
      this.callbacks.onBackgroundClick();
    }
  }

  // ==================== 公共控制 API ====================

  setPolaroidPickTargets(meshes) {
    this.polaroidPickTargets = meshes;
  }

  setPalette(palette) {
    this.paletteAnim.setTarget(palette);
  }

  /**
   * 切换 4 种童话形态：'tree' | 'castle' | 'galaxy' | 'carousel'
   */
  setFormation(mode) {
    if (!['tree', 'castle', 'galaxy', 'carousel'].includes(mode)) mode = 'tree';
    const changed = this.formation !== mode;
    this.formation = mode;
    this.targetWeights.tree = mode === 'tree' ? 1 : 0;
    this.targetWeights.galaxy = mode === 'galaxy' ? 1 : 0;
    this.targetWeights.castle = mode === 'castle' ? 1 : 0;
    this.targetWeights.crown = mode === 'carousel' ? 1 : 0;
    this.targetScatter = mode === 'galaxy' ? 1 : 0;

    if (changed) {
      this.starPulse = Math.max(this.starPulse, 1.1);
      this.rippleTime = 0;
      if (mode === 'castle') {
        this.triggerWishingArc();
      }
    }
    return mode;
  }

  cycleFormation() {
    const order = ['tree', 'castle', 'galaxy', 'carousel'];
    const idx = order.indexOf(this.formation);
    return this.setFormation(order[(idx + 1) % order.length]);
  }

  setScatter(scattered) {
    this.setFormation(scattered ? 'galaxy' : 'tree');
  }

  toggleScatter() {
    const next = this.formation === 'galaxy' ? 'tree' : 'galaxy';
    this.setFormation(next);
    return next === 'galaxy';
  }

  setWake(value) {
    this.targetWake = value;
  }

  setAutoOrbit(enabled) {
    this.autoOrbit = enabled;
  }

  _warmUpShaders() {
    try {
      const crown = this.splashCrowns && this.splashCrowns[0];
      if (crown) {
        crown.outerMesh.visible = true;
        crown.innerMesh.visible = true;
      }
      this.renderer.compile(this.scene, this.camera);
      if (crown) {
        crown.outerMesh.visible = false;
        crown.innerMesh.visible = false;
      }
    } catch {
      // 部分软件渲染器跳过预编译，首次绘制时自动编译
    }
  }

  setQualityMode(mode) {
    this.qualityMode = mode === 'smooth' ? 'smooth' : 'ultra';
    const maxDpr = this.qualityMode === 'ultra' ? 1.5 : 1.05;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
    this._syncPixelRatioUniforms();
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this._lowFpsStreak = 0;
    if (this.qualityMode === 'smooth') {
      this.floorUniforms.uHasReflection.value = 0.0;
    }
  }

  setShowMode(enabled) {
    this.showMode = Boolean(enabled);
    if (this.showMode) {
      this.showTimer = 0;
      this.showNextFirework = 0.6;
      this.showNextArc = 3.2;
      this.showNextMorph = 11.0;
      this.showFormationIdx = this.showFormationSeq.indexOf(this.formation);
      if (this.showFormationIdx < 0) this.showFormationIdx = 0;
      this.launchFireworkSalvo(3);
      this.triggerWishingArc();
    }
  }

  /**
   * 启动电影级四幕式迪士尼开局序幕（9.65 秒，可随时轻触平滑跳过）：
   * 第一幕（0.00–2.15s）：天降星冠 · 自月穹斜掠坠落，倒影映镜湖
   * 第二幕（2.15–4.45s）：贴水掠影 · 双重点水涟漪生花、飞溅光沫、点醒湖心魔法阵
   * 第三幕（4.45–7.55s）：螺旋织梦 · 星冠携双星灵四圈盘升，凭空织出整棵圣诞树与满树饰品
   * 第四幕（7.55–9.65s）：星冠加冕 · 悬停蓄力落座树顶、体积神光、瀑布金粉、许愿流星与烟花盛典
   */
  /**
   * 启幕前静谧星夜湖面待机态（树体未唤醒，星冠化作高空明月旁的一枚微光启明星静待坠落）
   */
  prepareCurtainIdle() {
    this.setFormation('tree');
    this.curtainIdle = true;
    this.introState.active = false;
    this.introState.finished = false;
    this.treeRoot.rotation.y = 0;
    this.wake = 0.0;
    this.targetWake = 0.0;
    this.wakeFront = -0.35;
    this.dustAge = -1;
    this.rippleTime = -1;
    this.starPulse = 0.25;
    this.impactBloomSpike = 0;
    this.impactCamShake = 0;
    this.introHitStop = 0;
    this.introImpactSquash = 0;
    this.introStarTilt.set(0, 0);

    for (const sp of this.splashes) {
      sp.age = -1;
      sp.strength = 0;
    }
    for (const sc of this.splashCrowns) {
      sc.active = false;
      sc.outerMesh.visible = false;
      sc.innerMesh.visible = false;
    }
    this.pxLife.fill(0);
    this.pxAlpha.fill(0);
    this.wdLife.fill(0);
    this.wdAlpha.fill(0);
    this.pixiePoints.geometry.attributes.aAlpha.needsUpdate = true;
    this.waterDropPoints.geometry.attributes.aAlpha.needsUpdate = true;

    this.introStarActive = true;
    this.introStarWorldPos.set(6.8, 6.4, -3.6);
    for (const n of this.skimTrail) n.set(6.8, -3.6, 10, 0);
    this.introStarSkimStrength = 0.15;
    this.introStarScaleMul = 0.44;

    this.camera.position.set(-1.55, -1.35, 13.8);
    this.controls.target.set(1.2, 0.95, -0.8);
    this.controls.update();
  }

  /**
   * 迪士尼四幕式电影级「坠星打水漂 · 3D水冠涟漪 · 螺旋织树 · 星冠加冕」开局总导演
   */
  startDisneyIntro({ onStage, onPlungeStart, onWaterRipple, onMandalaWake, onSpiralStart, onCrown, onComplete } = {}) {
    const wasCurtainIdle = this.curtainIdle;
    this.curtainIdle = false;
    this.setFormation('tree');
    this.treeRoot.rotation.y = 0;
    this.wake = 0.0;
    this.targetWake = 0.0;
    this.wakeFront = -0.35;
    this.dustAge = -1;
    this.rippleTime = -1;
    this.starPulse = 0.55;
    this.impactBloomSpike = 0;
    this.impactCamShake = 0;
    this.impactCamShakePhase = 0;
    this.introHitStop = 0;
    this.introImpactSquash = 0;
    this.introStarTilt.set(0, 0);
    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;

    for (const sp of this.splashes) {
      sp.age = -1;
      sp.strength = 0;
    }
    for (const sc of this.splashCrowns) {
      sc.active = false;
      sc.outerMesh.visible = false;
      sc.innerMesh.visible = false;
    }
    this.pxLife.fill(0);
    this.pxAlpha.fill(0);
    this.wdLife.fill(0);
    this.wdAlpha.fill(0);
    this.pixiePoints.geometry.attributes.aAlpha.needsUpdate = true;
    this.waterDropPoints.geometry.attributes.aAlpha.needsUpdate = true;

    this.introStarActive = true;
    this.introStarWorldPos.set(6.8, 6.4, -3.6);
    for (const n of this.skimTrail) n.set(6.8, -3.6, 10.3, 0);
    this.skimTrailTimer = 0;
    this.introStarSkimStrength = 0.22;
    this.introStarScaleMul = 0.52;

    // 若从待机微呼吸平滑衔接，保留微小偏移并在前段指数衰减，避免首帧轻跳
    if (wasCurtainIdle) {
      this._introCamOffPos.set(
        this.camera.position.x - (-1.55),
        this.camera.position.y - (-1.35),
        this.camera.position.z - 13.80
      );
      this._introCamOffLook.set(
        this.controls.target.x - 1.20,
        this.controls.target.y - 0.95,
        this.controls.target.z - (-0.80)
      );
    } else {
      this._introCamOffPos.set(0, 0, 0);
      this._introCamOffLook.set(0, 0, 0);
      this.camera.position.set(-1.55, -1.35, 13.80);
      this.controls.target.set(1.20, 0.95, -0.80);
      this.camera.lookAt(this.controls.target);
    }

    this.introState = {
      active: true,
      time: 0,
      stage: 1,
      kiss1Fired: false,
      kiss2Fired: false,
      mandalaFired: false,
      spiralFired: false,
      crowned: false,
      wishingFired: false,
      fireworkFired: false,
      finished: false,
      pixieAccum: 0,
      dropAccum: 0,
      onStage: onStage || null,
      onPlungeStart: onPlungeStart || null,
      onWaterRipple: onWaterRipple || null,
      onMandalaWake: onMandalaWake || null,
      onSpiralStart: onSpiralStart || null,
      onCrown: onCrown || null,
      onComplete: onComplete || null,
    };
    if (this.introState.onStage) this.introState.onStage(1);
    if (this.introState.onPlungeStart) this.introState.onPlungeStart();
  }

  skipDisneyIntro() {
    this.curtainIdle = false;
    if (!this.introState.active) return;
    this.introState.active = false;
    this.introState.finished = true;
    this.introStarActive = false;
    this.introStarSkimStrength = 0;
    this.introStarScaleMul = 1;
    this.introHitStop = 0;
    this.introImpactSquash = 0;
    this.impactBloomSpike = 0;
    this.impactCamShake = 0;
    this.introStarTilt.set(0, 0);
    this.starGroup.rotation.set(0, 0, 0);
    this.starGroup.position.set(0, STAR_Y, 0);
    this.treeCoreLight.position.set(0, 0.5, 0);
    for (const n of this.skimTrail) n.set(0, 0, 10, 0);
    this.wake = 0.92;
    this.targetWake = 1.0;
    this.wakeFront = 1.45;
    this.triggerStarShower();
    this.triggerLakeSplash(0, 0, 0.62);
    this.triggerWishingArc();
    this.launchFireworkSalvo(2);
    this.flyCameraTo([0, 0.92, 14.2], [0, 0.35, 0]);
    this.controls.update();
  }

  /**
   * 非均匀 PCHIP 三次埃尔米特采样：保证四幕镜位在分界点位置与速度均 C1 连续且不产生过冲
   */
  _sampleIntroCamera(t, outPos, outLook) {
    const keys = XmasScene.INTRO_CAM_KEYS;
    const n = keys.length;
    if (t <= keys[0].t) {
      outPos.set(keys[0].pos[0], keys[0].pos[1], keys[0].pos[2]);
      outLook.set(keys[0].look[0], keys[0].look[1], keys[0].look[2]);
      return;
    }
    if (t >= keys[n - 1].t) {
      const last = keys[n - 1];
      outPos.set(last.pos[0], last.pos[1], last.pos[2]);
      outLook.set(last.look[0], last.look[1], last.look[2]);
      return;
    }
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    const h = keys[i + 1].t - keys[i].t;
    const u = (t - keys[i].t) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = (u3 - 2 * u2 + u) * h;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = (u3 - u2) * h;

    const evalCh = (field, axis) => {
      const slope = (idx) => {
        if (idx <= 0 || idx >= n - 1) return 0;
        const hp = keys[idx].t - keys[idx - 1].t;
        const hn = keys[idx + 1].t - keys[idx].t;
        const sp = (keys[idx][field][axis] - keys[idx - 1][field][axis]) / hp;
        const sn = (keys[idx + 1][field][axis] - keys[idx][field][axis]) / hn;
        if (sp * sn <= 0) return 0;
        const w1 = 2 * hn + hp;
        const w2 = hn + 2 * hp;
        return (w1 + w2) / (w1 / sp + w2 / sn);
      };
      return h00 * keys[i][field][axis]
        + h10 * slope(i)
        + h01 * keys[i + 1][field][axis]
        + h11 * slope(i + 1);
    };

    outPos.set(evalCh('pos', 0), evalCh('pos', 1), evalCh('pos', 2));
    outLook.set(evalCh('look', 0), evalCh('look', 1), evalCh('look', 2));
  }

  _pushSkimTrailNode(x, z, h, strength, dt) {
    this.skimTrail[0].set(x, z, h, strength);
    this.skimTrailTimer += dt;
    const dx = x - this.skimTrail[1].x;
    const dz = z - this.skimTrail[1].y;
    if (this.skimTrailTimer >= 0.085 || dx * dx + dz * dz > 0.36) {
      this.skimTrailTimer = 0;
      this.skimTrail[3].copy(this.skimTrail[2]);
      this.skimTrail[2].copy(this.skimTrail[1]);
      this.skimTrail[1].copy(this.skimTrail[0]);
    }
  }

  _updateDisneyIntro(dt) {
    if (this.curtainIdle) {
      // 启幕前：星夜冰湖轻柔微呼吸，等待点击释放坠星
      const b = Math.sin(this.elapsed * 0.42);
      const b2 = Math.cos(this.elapsed * 0.31);
      this.introStarWorldPos.set(6.8 + b2 * 0.08, 6.4 + b * 0.10, -3.6);
      this.introStarScaleMul = 0.44 + 0.04 * Math.sin(this.elapsed * 2.8);
      this.camera.position.set(-1.55 + b * 0.18, -1.35 + b2 * 0.08, 13.8);
      this.controls.target.set(1.2, 0.95, -0.8);
      this.camera.lookAt(this.controls.target);
      return;
    }

    const st = this.introState;
    if (!st.active) return;

    // 触水瞬间 55~70ms 电影微慢镜顿帧（只放缓星体位移，水冠与水花保持高速舒展）
    let introDt = dt;
    if (this.introHitStop > 0) {
      this.introHitStop = Math.max(0, this.introHitStop - dt);
      introDt = dt * 0.28;
    }

    st.time += introDt;
    const t = st.time;
    const p = this.paletteAnim.current;

    const prevX = this.introStarWorldPos.x;
    const prevY = this.introStarWorldPos.y;
    const prevZ = this.introStarWorldPos.z;
    const safeDt = Math.max(introDt, 0.006);
    const tiltK = 1 - Math.exp(-dt * 12.0);
    const takeCount = (accKey, ratePerSec, maxPerFrame) => {
      st[accKey] = (st[accKey] || 0) + introDt * ratePerSec;
      const n = Math.min(maxPerFrame, Math.floor(st[accKey]));
      st[accKey] -= n;
      if (st[accKey] > maxPerFrame) st[accKey] = 0;
      return n;
    };

    if (t < 1.95) {
      // ==================== 第一幕：丝滑弧线轻降 · 星芒如雪羽拂向冰湖 ====================
      const u = t / 1.95;
      // 柔和的优雅加速与临水收势，如蝶翼轻敛而非陨石重砸
      const ease = 0.24 * u + 0.76 * (u * u * (3 - 2 * u));
      const inv = 1 - ease;

      const x = inv * inv * 6.8 + 2 * inv * ease * 0.85 + ease * ease * -3.05;
      const y = inv * inv * 6.4 + 2 * inv * ease * 1.15 + ease * ease * (FLOOR_Y + 0.06);
      const z = inv * inv * -3.6 + 2 * inv * ease * 0.95 + ease * ease * 2.35;

      this.introStarWorldPos.set(x, y, z);
      this.introStarScaleMul = THREE.MathUtils.lerp(0.52, 0.94, ease);
      this.introStarSkimStrength = THREE.MathUtils.smoothstep(ease, 0.45, 1.0) * 0.85;
      this.targetWake = 0.0;
      this.wakeFront = -0.35;

      const vx = (x - prevX) / safeDt;
      const vy = (y - prevY) / safeDt;
      const vz = (z - prevZ) / safeDt;
      this.introStarTilt.x += (THREE.MathUtils.clamp(-vy * 0.036, -0.30, 0.30) - this.introStarTilt.x) * tiltK;
      this.introStarTilt.y += (THREE.MathUtils.clamp(-vx * 0.036, -0.32, 0.32) - this.introStarTilt.y) * tiltK;

      // 细腻流金彗尾星尘（按 dt 积分，60/120Hz 密度一致）
      const pxCount1 = takeCount('pixieAccum', 300, 12);
      for (let k = 0; k < pxCount1; k++) {
        const slot = k % 5;
        const col = slot < 2 ? p.starCore : (slot < 4 ? p.starGlow : p.accent);
        const jitter = 0.14 + slot * 0.05;
        this._emitPixieDustEx(
          x + (Math.random() - 0.5) * 0.10,
          y + (Math.random() - 0.5) * 0.10,
          z + (Math.random() - 0.5) * 0.10,
          -vx * 0.085 + (Math.random() - 0.5) * jitter,
          -vy * 0.085 + (Math.random() - 0.3) * jitter,
          -vz * 0.085 + (Math.random() - 0.5) * jitter,
          col,
          4.8 - slot * 0.42,
          0.95,
          0.12
        );
      }

      this._pushSkimTrailNode(x, z, Math.max(0, y - FLOOR_Y), this.introStarSkimStrength, dt);
    } else if (t < 4.70) {
      // ==================== 第二幕：蜻蜓点水般轻盈两掠 · 细涟漪与晶露薄纱漫开 ====================
      if (st.stage < 2) {
        st.stage = 2;
        if (st.onStage) st.onStage(2);
      }

      // ---- 第一次轻盈点水 (-3.05, 2.35) ----
      if (!st.kiss1Fired) {
        st.kiss1Fired = true;
        const dirX1 = 0.94;
        const dirZ1 = 0.34;
        const ang1 = Math.atan2(dirZ1, dirX1);
        this.triggerLakeSplash(-3.05, 2.35, 0.82);
        this.triggerSplashCrown(-3.05, 2.35, ang1, 0.48, false, 0.78);
        this._emitCinemaWaterSplash(-3.05, 2.35, dirX1, dirZ1, 48, 0.76, false);
        this.introImpactSquash = 0.16;
        this.starPulse = 0.88;
        this.impactBloomSpike = 0.14;
        if (st.onWaterRipple) st.onWaterRipple(1);
      }

      if (t < 3.38) {
        // 第一跳轻盈悬浮弹道（1.43s）：清巧跃起，顶峰略带失重滞空感，再优雅掠向第二点
        const u1 = (t - 1.95) / 1.43;
        const e1 = u1 * 0.38 + (u1 * u1 * (3 - 2 * u1)) * 0.62;
        const inv = 1 - e1;

        const x = inv * inv * -3.05 + 2 * inv * e1 * 0.20 + e1 * e1 * 2.75;
        const z = inv * inv * 2.35 + 2 * inv * e1 * 3.45 + e1 * e1 * 1.55;
        const bounceH = Math.max(Math.sin(u1 * Math.PI), 0.0) * 0.96;
        const y = FLOOR_Y + 0.06 + bounceH;

        this.introStarWorldPos.set(x, y, z);
        this.introStarScaleMul = 0.94 + Math.sin(u1 * Math.PI) * 0.06;
        this.introStarSkimStrength = 0.88;

        const vx = (x - prevX) / safeDt;
        const vy = (y - prevY) / safeDt;
        const vz = (z - prevZ) / safeDt;
        this.introStarTilt.x += (THREE.MathUtils.clamp(-vy * 0.042, -0.32, 0.32) - this.introStarTilt.x) * tiltK;
        this.introStarTilt.y += (THREE.MathUtils.clamp(-vx * 0.032, -0.30, 0.30) - this.introStarTilt.y) * tiltK;

        // 跃离水面初段零星甩落晶莹细露
        const iceBright = this._iceBright;
        if (u1 < 0.42) {
          const dropCount = takeCount('dropAccum', 33, 3);
          for (let d = 0; d < dropCount; d++) {
            this._emitWaterDrop(
              x + (Math.random() - 0.5) * 0.14,
              y - 0.05,
              z + (Math.random() - 0.5) * 0.14,
              vx * 0.18 + (Math.random() - 0.5) * 0.45,
              vy * 0.14 + Math.random() * 0.32,
              vz * 0.18 + (Math.random() - 0.5) * 0.45,
              Math.random() < 0.35 ? p.starCore : iceBright,
              1.9 + Math.random() * 1.2,
              0.62 + Math.random() * 0.28,
              3.5,
              0,
              0.68
            );
          }
        }
        const pxCount2a = takeCount('pixieAccum', 180, 9);
        for (let k = 0; k < pxCount2a; k++) {
          const slot = k % 3;
          this._emitPixieDustEx(
            x + (Math.random() - 0.5) * 0.12,
            y + (Math.random() - 0.5) * 0.10,
            z + (Math.random() - 0.5) * 0.12,
            -vx * 0.055 + (Math.random() - 0.5) * 0.32,
            -vy * 0.055 + 0.10,
            -vz * 0.055 + (Math.random() - 0.5) * 0.32,
            slot === 0 ? p.starCore : p.starGlow,
            4.0 - slot * 0.35,
            0.88,
            0.14
          );
        }

        this._pushSkimTrailNode(x, z, Math.max(0, y - FLOOR_Y), 0.88, dt);
      } else {
        // ---- 第二次纤巧点水 (2.75, 1.55) ----
        if (!st.kiss2Fired) {
          st.kiss2Fired = true;
          const dirX2 = -0.58;
          const dirZ2 = -0.81;
          const ang2 = Math.atan2(dirZ2, dirX2);
          this.triggerLakeSplash(2.75, 1.55, 0.72);
          this.triggerSplashCrown(2.75, 1.55, ang2, 0.40, false, 0.68);
          this._emitCinemaWaterSplash(2.75, 1.55, dirX2, dirZ2, 38, 0.66, false);
          this.introImpactSquash = 0.13;
          this.starPulse = 0.76;
          this.impactBloomSpike = 0.11;
          if (st.onWaterRipple) st.onWaterRipple(2);
        }

        // 第二跳（前 56% 轻巧低弧掠跃 0.56 单位 + 后 44% 贴水旋弧滑入湖心 (0,0) 织出纤细银丝尾波）
        const u2 = (t - 3.38) / 1.32;
        const e2 = u2 * 0.35 + (u2 * u2 * (3 - 2 * u2)) * 0.65;
        const inv = 1 - e2;

        const x = inv * inv * 2.75 + 2 * inv * e2 * 1.55 + e2 * e2 * 0.0;
        const z = inv * inv * 1.55 + 2 * inv * e2 * -1.15 + e2 * e2 * 0.0;
        let y;
        if (u2 < 0.56) {
          const uh = u2 / 0.56;
          y = FLOOR_Y + 0.06 + Math.max(Math.sin(uh * Math.PI), 0.0) * 0.56;
        } else {
          const us = (u2 - 0.56) / 0.44;
          y = FLOOR_Y + 0.06 + Math.sin(us * Math.PI) * 0.08 + us * 0.02;
        }

        this.introStarWorldPos.set(x, y, z);
        this.introStarScaleMul = THREE.MathUtils.lerp(0.94, 1.04, e2);
        this.introStarSkimStrength = 0.92;

        const vx = (x - prevX) / safeDt;
        const vy = (y - prevY) / safeDt;
        const vz = (z - prevZ) / safeDt;
        this.introStarTilt.x += (THREE.MathUtils.clamp(-vy * 0.04, -0.28, 0.28) - this.introStarTilt.x) * tiltK;
        this.introStarTilt.y += (THREE.MathUtils.clamp(-vx * 0.032, -0.28, 0.28) - this.introStarTilt.y) * tiltK;

        // 后段贴水旋切时零星带起晶莹微露丝点
        const iceBright = this._iceBright;
        if (u2 >= 0.56) {
          const dropCount = takeCount('dropAccum', 37, 3);
          for (let d = 0; d < dropCount; d++) {
            this._emitWaterDrop(
              x + (Math.random() - 0.5) * 0.12,
              FLOOR_Y + 0.06,
              z + (Math.random() - 0.5) * 0.12,
              -vx * 0.14 + (Math.random() - 0.5) * 0.65,
              0.55 + Math.random() * 0.65,
              -vz * 0.14 + (Math.random() - 0.5) * 0.65,
              Math.random() < 0.35 ? p.starCore : iceBright,
              1.8 + Math.random() * 1.2,
              0.58 + Math.random() * 0.26,
              3.4,
              0,
              0.72
            );
          }
        }
        const pxCount2b = takeCount('pixieAccum', 240, 10);
        for (let k = 0; k < pxCount2b; k++) {
          const slot = k % 4;
          this._emitPixieDust(this.introStarWorldPos, slot < 2 ? p.starCore : p.starGlow, 4.4 - slot * 0.35, 0.98, 0.52);
        }

        // 旋弧抵湖心 (0,0)：绽放 12 瓣对称晶露薄纱花冠，温柔点醒湖心冰晶魔法阵
        if (!st.mandalaFired && u2 >= 0.90) {
          st.mandalaFired = true;
          this.triggerLakeSplash(0, 0, 0.92);
          this.triggerSplashCrown(0, 0, 0, 0.56, true, 0.88);
          this._emitCinemaWaterSplash(0, 0, 0, 1, 62, 0.82, true);
          this.introImpactSquash = 0.18;
          this.targetWake = 0.58;
          this.starPulse = 1.08;
          this.impactBloomSpike = 0.18;
          if (st.onMandalaWake) st.onMandalaWake();
        }

        this._pushSkimTrailNode(x, z, Math.max(0, y - FLOOR_Y), 0.92, dt);
      }
    } else if (t < 7.90) {
      // ==================== 第三幕：星冠由湖心冲天螺旋盘升，四圈织就璀璨圣诞树 ====================
      if (st.stage < 3) {
        st.stage = 3;
        if (st.onStage) st.onStage(3);
      }
      if (!st.spiralFired) {
        st.spiralFired = true;
        if (!st.mandalaFired) {
          st.mandalaFired = true;
          this.triggerLakeSplash(0, 0, 0.88);
          this.triggerSplashCrown(0, 0, 0, 0.54, true, 0.86);
          this._emitCinemaWaterSplash(0, 0, 0, 1, 56, 0.80, true);
        }
        if (st.onSpiralStart) st.onSpiralStart();
      }

      const u = (t - 4.70) / 3.20;
      const smooth = u * u * (3 - 2 * u);
      const ease = smooth * 0.72 + u * 0.28;

      this.targetWake = THREE.MathUtils.lerp(0.58, 0.96, ease);
      this.wakeFront = THREE.MathUtils.lerp(-0.04, 1.06, ease);
      this.introStarSkimStrength = Math.max(0, 1 - u * 4.5);
      this.introStarTilt.multiplyScalar(Math.exp(-dt * 6.0));

      // 4 圈流畅圆锥螺旋轨迹（从 (0, FLOOR_Y+0.08, 0) 零跳变展开至树裙，盘旋收敛至树冠正上方）
      const flare = THREE.MathUtils.smoothstep(u, 0.0, 0.22);
      const spiralAngle = -Math.PI * 0.35 + ease * Math.PI * 2 * 4.0;
      const coneR = flare * (Math.pow(1 - ease, 0.84) * 3.35);
      const y = THREE.MathUtils.lerp(FLOOR_Y + 0.08, STAR_Y + 0.65, ease);
      const x = Math.cos(spiralAngle) * coneR;
      const z = Math.sin(spiralAngle) * coneR;

      this.introStarWorldPos.set(x, y, z);
      this.introStarScaleMul = THREE.MathUtils.lerp(1.04, 0.98, ease);
      this._pushSkimTrailNode(x, z, Math.max(0, y - FLOOR_Y), this.introStarSkimStrength, dt);

      const pxCount3 = takeCount('pixieAccum', 360, 12);
      for (let k = 0; k < pxCount3; k++) {
        const slot = k % 6;
        const col = slot < 2 ? p.starCore : (slot < 4 ? p.starGlow : p.accent);
        this._emitPixieDust(this.introStarWorldPos, col, 5.4 - slot * 0.45, 1.25, 0.78);
      }
    } else {
      // ==================== 第四幕：悬停蓄力 · 星冠加冕 · 许愿流星与烟花礼赞 ====================
      if (st.stage < 4) {
        st.stage = 4;
        if (st.onStage) st.onStage(4);
      }
      this.introStarSkimStrength = 0;
      this.introStarTilt.multiplyScalar(Math.exp(-dt * 8.0));

      if (t < 8.30) {
        // 0.40s 树顶悬停蓄力并优雅落座加冕
        const seatU = (t - 7.90) / 0.40;
        const seatEase = seatU * seatU * (3 - 2 * seatU);
        const y = THREE.MathUtils.lerp(STAR_Y + 0.65, STAR_Y, seatEase);
        this.introStarWorldPos.set(0, y, 0);
        this.introStarScaleMul = THREE.MathUtils.lerp(0.98, 1.18, Math.sin(seatU * Math.PI));
        this.wakeFront = THREE.MathUtils.lerp(1.06, 1.25, seatEase);

        const pxCount4 = takeCount('pixieAccum', 240, 10);
        for (let k = 0; k < pxCount4; k++) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.75 * (1 - seatU) + 0.15;
          this._emitPixieDustEx(
            Math.cos(a) * r,
            y + (Math.random() - 0.5) * 0.4,
            Math.sin(a) * r,
            -Math.cos(a) * 1.4,
            0.1,
            -Math.sin(a) * 1.4,
            k % 2 === 0 ? p.starCore : p.starGlow,
            4.5,
            0.55,
            0.05
          );
        }
      } else {
        this.introStarWorldPos.set(0, STAR_Y, 0);
        this.introStarScaleMul = 1.0;
        this.targetWake = 1.0;
        this.wakeFront = Math.min(1.5, this.wakeFront + dt * 1.6);

        if (!st.crowned) {
          st.crowned = true;
          this.triggerStarShower();
          this.starPulse = 1.65;
          this.impactBloomSpike = 0.24;
          if (st.onCrown) st.onCrown();
        }
        if (!st.wishingFired && t >= 8.50) {
          st.wishingFired = true;
          this.triggerWishingArc();
        }
        if (!st.fireworkFired && t >= 8.80) {
          st.fireworkFired = true;
          this.launchFireworkSalvo(4);
        }
      }

      if (t >= 10.10 && !st.finished) {
        st.finished = true;
        st.active = false;
        this.introStarActive = false;
        this.introStarSkimStrength = 0;
        this.introStarScaleMul = 1.0;
        this.starGroup.rotation.set(0, 0, 0);
        this.camera.position.set(0, 0.92, 14.20);
        this.controls.target.set(0, 0.35, 0);
        this.controls.update();
        if (st.onComplete) st.onComplete();
        return;
      }
    }

    // 全程 C1 连续非均匀样条运镜（消除 1.95s / 3.38s / 4.70s / 7.90s 的启停顿挫与跳变）
    this._sampleIntroCamera(t, this.camera.position, this.controls.target);
    if (t < 2.0) {
      const offDecay = Math.exp(-t * 4.5);
      this.camera.position.addScaledVector(this._introCamOffPos, offDecay);
      this.controls.target.addScaledVector(this._introCamOffLook, offDecay);
    }

    // 电影级低频克制触水镜头微震反馈（仅在触水后 0.25s 内轻柔回弹，绝不眩晕）
    if (this.impactCamShake > 0.002) {
      this.impactCamShakePhase += dt * 36.0;
      this.camera.position.x += Math.sin(this.impactCamShakePhase * 0.82) * this.impactCamShake * 0.65;
      this.camera.position.y += Math.cos(this.impactCamShakePhase) * this.impactCamShake;
      this.impactCamShake *= Math.exp(-dt * 9.2);
    }

    this.camera.lookAt(this.controls.target);
  }

  _updateShowChoreographer(dt) {
    if (!this.showMode || this.introState.active || this.targetFocusDim > 0.5) return;

    this.showTimer += dt;

    // 编排烟花连放
    if (this.showTimer >= this.showNextFirework) {
      this.showNextFirework = this.showTimer + 2.8 + Math.random() * 2.4;
      const salvo = Math.random() < 0.35 ? 2 : 1;
      this.launchFireworkSalvo(salvo);
    }

    // 编排迪士尼许愿星弧线与星瀑
    if (this.showTimer >= this.showNextArc) {
      this.showNextArc = this.showTimer + 8.5 + Math.random() * 4.5;
      this.triggerWishingArc();
      if (Math.random() < 0.55) this.triggerStarShower();
    }

    // 编排童话形态巡演（树 -> 城堡 -> 圣冠 -> 星河 -> 树）
    if (this.showTimer >= this.showNextMorph) {
      this.showNextMorph = this.showTimer + 14.5;
      this.showFormationIdx = (this.showFormationIdx + 1) % this.showFormationSeq.length;
      const nextForm = this.showFormationSeq[this.showFormationIdx];
      this.setFormation(nextForm);
      if (this.callbacks.onFormationAutoChange) {
        this.callbacks.onFormationAutoChange(nextForm);
      }
    }

    // 柔和电影升降漫游呼吸（绝不抢夺用户拖拽）
    if (!this._userDragging && !this.cameraGoalPos) {
      const targetY = 1.05 + Math.sin(this.showTimer * 0.24) * 0.95;
      this.camera.position.y += (targetY - this.camera.position.y) * Math.min(1, dt * 0.8);
    }
  }

  setBeat(energy, dt = 1 / 60) {
    this.beat += (energy - this.beat) * (1 - Math.exp(-dt * 11.9));
  }

  setGestureYaw(deltaYaw) {
    this.gestureYawTarget = THREE.MathUtils.clamp(deltaYaw, -5.0, 5.0);
  }

  flyCameraTo(pos, target) {
    this.cameraGoalPos = pos ? new THREE.Vector3(...pos) : null;
    this.cameraGoalTarget = target ? new THREE.Vector3(...target) : null;
  }

  setFocusDim(dimmed) {
    this.targetFocusDim = dimmed ? 1 : 0;
    this.controls.enabled = !dimmed;
  }

  triggerStarShower() {
    this.dustAge = 0;
    this.rippleTime = 0;
    this.starPulse = 1.85;
  }

  _syncColorsToShaders() {
    const p = this.paletteAnim.current;
    this.scene.fog.color.copy(p.sky);

    this.skyUniforms.uSkyZenith.value.copy(p.skyZenith);
    this.skyUniforms.uSkyHorizon.value.copy(p.skyHorizon);
    this.skyUniforms.uAuroraA.value.copy(p.auroraA);
    this.skyUniforms.uAuroraB.value.copy(p.auroraB);
    this.skyUniforms.uStarGlow.value.copy(p.starGlow);

    this.floorUniforms.uFloorGlow.value.copy(p.floorGlow);
    this.floorUniforms.uAccent.value.copy(p.accent);
    this.floorUniforms.uStarCore.value.copy(p.starCore);
    this.floorUniforms.uSkyHorizon.value.copy(p.skyHorizon);

    this.treeUniforms.uTreeInner.value.copy(p.treeInner);
    this.treeUniforms.uTreeOuter.value.copy(p.treeOuter);
    this.treeUniforms.uLight.value.copy(p.light);
    this.treeUniforms.uAccent.value.copy(p.accent);
    this.treeUniforms.uStarCore.value.copy(p.starCore);

    this.silkUniforms.uRibbonA.value.copy(p.ribbonA);
    this.silkUniforms.uRibbonB.value.copy(p.ribbonB);
    this.silkUniforms.uStarCore.value.copy(p.starCore);

    this.ribbonUniforms.uRibbonA.value.copy(p.ribbonA);
    this.ribbonUniforms.uRibbonB.value.copy(p.ribbonB);

    this.fireflyUniforms.uLight.value.copy(p.light);
    this.fireflyUniforms.uAccent.value.copy(p.accent);

    this.starMat.color.copy(p.starCore);
    this.starMat.emissive.copy(p.starGlow);
    this.haloMat.color.copy(p.starCore);
    this.haloMat.emissive.copy(p.starGlow);
    this.starFlareUniforms.uStarCore.value.copy(p.starCore);
    this.starFlareUniforms.uStarGlow.value.copy(p.starGlow);

    this.godRayUniforms.uStarCore.value.copy(p.starCore);
    this.godRayUniforms.uStarGlow.value.copy(p.starGlow);
    this.godRayUniforms.uAuroraA.value.copy(p.auroraA);

    this.dustUniforms.uStarCore.value.copy(p.starCore);
    this.dustUniforms.uStarGlow.value.copy(p.starGlow);

    if (this.splashCrowns) {
      for (const sc of this.splashCrowns) {
        sc.outerUniforms.uColorGold.value.copy(p.starGlow);
        sc.outerUniforms.uStarCore.value.copy(p.starCore);
        sc.innerUniforms.uColorGold.value.copy(p.starGlow);
        sc.innerUniforms.uStarCore.value.copy(p.starCore);
      }
    }

    this.snowUniforms.uSnowColor.value.copy(p.snow);
    this.snowUniforms.uAccent.value.copy(p.accent);

    this.keyLight.color.copy(p.light);
    this.treeCoreLight.color.copy(p.starGlow);
    this.baseLight.color.copy(p.light);

    for (const s of this.shootingStars) {
      s.mat.color.copy(p.starCore);
    }

    this._refreshOrnamentColors();
    this._refreshGemColors();
    this._refreshGarlandColors();
    this._refreshGiftColors();
  }

  _updateMorphWeights(dt) {
    const k = 1 - Math.exp(-dt * 3.8);
    const w = this.weights;
    const tw = this.targetWeights;
    w.tree += (tw.tree - w.tree) * k;
    w.galaxy += (tw.galaxy - w.galaxy) * k;
    w.castle += (tw.castle - w.castle) * k;
    w.crown += (tw.crown - w.crown) * k;

    const sum = w.tree + w.galaxy + w.castle + w.crown || 1;
    w.tree /= sum;
    w.galaxy /= sum;
    w.castle /= sum;
    w.crown /= sum;

    // 计算最大单态权重：当处于形态切换中途时，maxW < 1，触发优雅旋涡扭转
    const maxW = Math.max(w.tree, w.galaxy, w.castle, w.crown);
    const targetSwirl = Math.sin(Math.min(1, (1 - maxW) * 2.0) * Math.PI);
    this.transitionSwirl += (targetSwirl - this.transitionSwirl) * (1 - Math.exp(-dt * 5.0));

    // 向后兼容 polaroids.js 所读取的 scatter (0..1)
    this.scatter = w.galaxy;
  }

  _checkPerformanceWatchdog(rawDt) {
    if (this.qualityMode !== 'ultra') return;
    if (rawDt <= 0 || rawDt > 0.5 || (typeof document !== 'undefined' && document.hidden)) return;
    this._fpsAccum += rawDt;
    this._fpsFrames++;
    if (this._fpsAccum >= 1.0) {
      const fps = this._fpsFrames / this._fpsAccum;
      this._fpsAccum = 0;
      this._fpsFrames = 0;
      if (fps < 22) {
        this._lowFpsStreak++;
        if (this._lowFpsStreak >= 3) {
          this.setQualityMode('smooth');
          if (this.callbacks.onAutoQualityFallback) {
            this.callbacks.onAutoQualityFallback();
          }
        }
      } else {
        this._lowFpsStreak = 0;
      }
    }
  }

  renderFrame(onUpdate) {
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    this.lastDt = dt;
    this.elapsed += dt;

    this._checkPerformanceWatchdog(rawDt);

    if (this.paletteAnim.update(dt)) {
      this._syncColorsToShaders();
    }

    this._updateDisneyIntro(dt);
    this._updateShowChoreographer(dt);
    this._updateMorphWeights(dt);

    const wakeSpeed = 1 - Math.exp(-dt * 2.2);
    this.wake += (this.targetWake - this.wake) * wakeSpeed;
    if (!this.introState.active && !this.curtainIdle && this.wakeFront < 1.45) {
      this.wakeFront = Math.min(1.45, this.wakeFront + dt * 1.4);
    }

    this.focusDim += (this.targetFocusDim - this.focusDim) * (1 - Math.exp(-dt * 5.0));

    if (this.dustAge >= 0) {
      this.dustAge += dt;
      if (this.dustAge > 5.5) this.dustAge = -1;
    }
    if (this.rippleTime >= 0) {
      this.rippleTime += dt;
      if (this.rippleTime > 4.6) this.rippleTime = -1;
    }
    for (const sp of this.splashes) {
      if (sp.age >= 0) {
        sp.age += dt;
        if (sp.age > 4.4) {
          sp.age = -1;
          sp.strength = 0;
        }
      }
    }
    this.starPulse *= Math.exp(-dt * 2.2);
    this.impactBloomSpike *= Math.exp(-dt * 5.8);
    this.introImpactSquash *= Math.exp(-dt * 7.8);

    // 树体优雅自转（启幕前与第一、二幕保持静止确保镜面构图干净，第三幕起微旋，正常态优雅自转）
    const baseOrbit = this.formation === 'castle' ? this.orbitSpeed * 0.58 : this.orbitSpeed;
    const rotRate = this.autoOrbit && this.targetFocusDim < 0.5 && !this.introState.active && !this.curtainIdle
      ? (this.hoveredPolaroidId ? baseOrbit * 0.14 : baseOrbit)
      : (this.introState.active && this.introState.stage >= 3 ? 0.12 : 0);
    this.gestureYawOffset += (this.gestureYawTarget - this.gestureYawOffset) * (1 - Math.exp(-dt * 14.0));
    this.gestureYawTarget *= Math.exp(-dt * 8.0);
    this.treeRoot.rotation.y += (rotRate + this.gestureYawOffset) * dt;

    // 树顶星冠、双环与环绕碎钻微旋（触水瞬间叠加极速爆发自旋 + 弹性压扁回弹形变）
    const t = this.elapsed;
    const flightSpin = this.introStarActive && !this.introState.crowned && !this.curtainIdle
      ? (2.6 + this.introImpactSquash * 4.8)
      : 1.0;
    this.starMesh.rotation.y += 0.55 * flightSpin * dt;
    this.innerStarMesh.rotation.y -= 0.85 * flightSpin * dt;
    this.starRingOuter.rotation.z += 0.42 * flightSpin * dt;
    this.starRingOuter.rotation.x = 0.38 + Math.sin(t * 0.7) * 0.12;
    this.starRingInner.rotation.z -= 0.62 * flightSpin * dt;
    this.starRingInner.rotation.y += 0.35 * flightSpin * dt;
    this.starOrbitGems.rotation.y -= 0.9 * flightSpin * dt;
    this.starOrbitGems.rotation.z = Math.sin(t * 0.5) * 0.18;

    const starAwake = THREE.MathUtils.smoothstep(this.wakeFront, 0.82, 1.15);
    let starFlareWake = starAwake;
    let godRayWake = starAwake;

    if (this.introStarActive) {
      const wx = this.introStarWorldPos.x;
      const wy = this.introStarWorldPos.y;
      const wz = this.introStarWorldPos.z;
      const ry = -this.treeRoot.rotation.y;
      const cr = Math.cos(ry);
      const sr = Math.sin(ry);
      this.starGroup.position.set(wx * cr - wz * sr, wy, wx * sr + wz * cr);

      const introScale = this.introStarScaleMul * (1 + this.starPulse * 0.16 + this.beat * 0.08);
      const sq = this.introImpactSquash;
      const sy = introScale * (1 - 0.10 * sq + 0.06 * Math.sin(sq * Math.PI * 1.4));
      const sxz = introScale * (1 + 0.08 * sq);
      this.starGroup.scale.set(sxz, Math.max(0.84 * introScale, sy), sxz);
      this.starGroup.rotation.set(this.introStarTilt.x, 0, this.introStarTilt.y);
      starFlareWake = 1.0;
      godRayWake = this.introState.crowned ? 1.0 : 0.0;

      // 让核心星光随飞行中的星冠柔润照亮湖面与刚诞生的球饰
      this.treeCoreLight.position.set(wx, wy, wz);
      this.treeCoreLight.intensity = 26 + this.starPulse * 9 + this.impactBloomSpike * 10;
    } else {
      const starScale = (0.36 + 0.64 * starAwake) * (1 + this.starPulse * 0.28 + this.beat * 0.14);
      this.starGroup.scale.setScalar(starScale);
      this.starGroup.rotation.set(0, 0, 0);
      this.starGroup.position.set(
        0,
        STAR_Y + this.weights.galaxy * 1.15 + this.weights.castle * 0.18 + Math.sin(t * 1.8) * 0.05,
        0
      );
      this.treeCoreLight.position.lerp(this._coreLightHome, 1 - Math.exp(-dt * 4.0));
      this.treeCoreLight.intensity = 22;
    }

    this.starFlare.quaternion.copy(this.camera.quaternion);
    this.starFlare.scale.setScalar(1 + this.starPulse * 0.58 + this.beat * 0.22);

    // 体积神光始终正对镜头，温柔环抱星冠后方，在加冕瞬间璀璨绽放
    const camDir = this._tmpCamDir;
    this.camera.getWorldDirection(camDir);
    const starYNow = this.introStarActive ? STAR_Y : this.starGroup.position.y;
    this.godRayMesh.position.set(camDir.x * 2.2, starYNow - 0.15, camDir.z * 2.2);
    this.godRayMesh.quaternion.copy(this.camera.quaternion);

    // 同步着色器 Uniforms
    this.skyUniforms.uTime.value = t;
    this.skyUniforms.uWake.value = this.wake;
    this.skyUniforms.uBeat.value = this.beat;

    this.floorUniforms.uTime.value = t;
    this.floorUniforms.uWake.value = this.wake;
    this.floorUniforms.uScatter.value = this.scatter;
    this.floorUniforms.uRippleTime.value = this.rippleTime;
    this.floorUniforms.uBeat.value = this.beat;
    this.floorUniforms.uSplash0.value.set(this.splashes[0].x, this.splashes[0].z, this.splashes[0].age, this.splashes[0].strength);
    this.floorUniforms.uSplash1.value.set(this.splashes[1].x, this.splashes[1].z, this.splashes[1].age, this.splashes[1].strength);
    this.floorUniforms.uSplash2.value.set(this.splashes[2].x, this.splashes[2].z, this.splashes[2].age, this.splashes[2].strength);
    this.floorUniforms.uSplash3.value.set(this.splashes[3].x, this.splashes[3].z, this.splashes[3].age, this.splashes[3].strength);
    const skimActiveMul = this.introStarActive && !this.curtainIdle ? 1.0 : 0.0;
    this.floorUniforms.uSkim0.value.set(this.skimTrail[0].x, this.skimTrail[0].y, this.skimTrail[0].z, this.skimTrail[0].w * skimActiveMul);
    this.floorUniforms.uSkim1.value.set(this.skimTrail[1].x, this.skimTrail[1].y, this.skimTrail[1].z, this.skimTrail[1].w * skimActiveMul);
    this.floorUniforms.uSkim2.value.set(this.skimTrail[2].x, this.skimTrail[2].y, this.skimTrail[2].z, this.skimTrail[2].w * skimActiveMul);
    this.floorUniforms.uSkim3.value.set(this.skimTrail[3].x, this.skimTrail[3].y, this.skimTrail[3].z, this.skimTrail[3].w * skimActiveMul);
    if (this.introStarActive) {
      this.floorUniforms.uStarLightPos.value.copy(this.introStarWorldPos);
      this.floorUniforms.uStarLightPower.value = this.curtainIdle
        ? 0.55
        : (1.15 + this.starPulse * 0.55 + this.impactBloomSpike * 0.65);
    } else {
      this.floorUniforms.uStarLightPos.value.set(0, STAR_Y, 0);
      this.floorUniforms.uStarLightPower.value = 0.72 + this.starPulse * 0.35 + this.beat * 0.25;
    }

    this.treeUniforms.uTime.value = t;
    this.treeUniforms.uWTree.value = this.weights.tree;
    this.treeUniforms.uWGalaxy.value = this.weights.galaxy;
    this.treeUniforms.uWCastle.value = this.weights.castle;
    this.treeUniforms.uWCrown.value = this.weights.crown;
    this.treeUniforms.uTransitionSwirl.value = this.transitionSwirl;
    this.treeUniforms.uWake.value = this.wake;
    this.treeUniforms.uWakeFront.value = this.wakeFront;
    this.treeUniforms.uBeat.value = this.beat;

    this.silkUniforms.uTime.value = t;
    this.silkUniforms.uWTree.value = this.weights.tree;
    this.silkUniforms.uWakeFront.value = this.wakeFront;
    this.silkUniforms.uVisibility.value = Math.pow(this.weights.tree, 2.2) * (1 - this.focusDim * 0.6);
    this.silkUniforms.uBeat.value = this.beat;

    this.ribbonUniforms.uTime.value = t;
    this.ribbonUniforms.uWTree.value = this.weights.tree;
    this.ribbonUniforms.uWGalaxy.value = this.weights.galaxy;
    this.ribbonUniforms.uWCastle.value = this.weights.castle;
    this.ribbonUniforms.uWCrown.value = this.weights.crown;
    this.ribbonUniforms.uTransitionSwirl.value = this.transitionSwirl;
    this.ribbonUniforms.uWakeFront.value = this.wakeFront;
    this.ribbonUniforms.uBeat.value = this.beat;

    this.fireflyUniforms.uTime.value = t;
    this.fireflyUniforms.uScatter.value = this.scatter;
    this.fireflyUniforms.uWake.value = this.wake;
    this.fireflyUniforms.uBeat.value = this.beat;

    this.lanternUniforms.uTime.value = t;
    this.lanternUniforms.uWake.value = this.wake;

    this.snowUniforms.uTime.value = t;
    this.snowUniforms.uBeat.value = this.beat;

    this.starFlareUniforms.uTime.value = t;
    this.starFlareUniforms.uPulse.value = this.starPulse;
    this.starFlareUniforms.uWake.value = starFlareWake;
    this.starFlareUniforms.uBeat.value = this.beat;

    this.godRayUniforms.uTime.value = t;
    this.godRayUniforms.uWake.value = godRayWake;
    this.godRayUniforms.uPulse.value = this.starPulse;
    this.godRayUniforms.uBeat.value = this.beat;

    this.dustUniforms.uBurstAge.value = this.dustAge;
    this.cinematicPass.uniforms.uTime.value = t;

    const treeVisible = this.wakeFront > -0.06;
    if (this.treePoints) this.treePoints.visible = treeVisible;
    if (this.ribbonPoints) this.ribbonPoints.visible = treeVisible;
    if (this.silkRibbons) {
      for (let i = 0; i < this.silkRibbons.length; i++) this.silkRibbons[i].visible = treeVisible;
    }
    const decorVisible = this.wakeFront > -0.01;
    if (this.ornamentMesh) this.ornamentMesh.visible = decorVisible;
    if (this.gemMesh) this.gemMesh.visible = decorVisible;
    if (this.garlandMesh) this.garlandMesh.visible = decorVisible;
    const giftsVisible = this.wakeFront > 0.01;
    if (this.giftGroup) this.giftGroup.visible = giftsVisible;
    if (this.goldDustPoints) this.goldDustPoints.visible = this.dustAge >= 0;

    if (decorVisible) {
      this._updateOrnaments(t);
      this._updateCrystalGems(t);
      this._updateGarlandSwags(t);
    }
    if (giftsVisible) {
      this._updateGiftBoxes(t);
    }
    this._updateShootingStars(t);
    this._updateFireworks(dt);
    this._updatePixieSystem(dt, t);
    this._updateWaterSplashSystem(dt);

    const dynamicBloom = 0.26 + this.beat * 0.09 + this.starPulse * 0.05 + this.impactBloomSpike * 0.26;
    this.bloomPass.strength = THREE.MathUtils.lerp(Math.min(dynamicBloom, 0.62), 0.16, this.focusDim);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02 + this.impactBloomSpike * 0.06, 0.94, this.focusDim);

    if (this.cameraGoalPos && !this.introState.active) {
      const k = 1 - Math.exp(-dt * 2.4);
      this.camera.position.lerp(this.cameraGoalPos, k);
      if (this.cameraGoalTarget) {
        this.controls.target.lerp(this.cameraGoalTarget, k);
      }
      if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.06) {
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
    }

    if (!this.introState.active && !this.curtainIdle) {
      this.controls.update();
    }

    if (onUpdate) onUpdate(dt, t);

    // 先渲染冰湖魔镜倒影，再执行电影后处理主渲染
    this._renderPlanarReflection();
    this.composer.render();
  }
}

XmasScene.INTRO_CAM_KEYS = [
  { t: 0.00, pos: [-1.55, -1.35, 13.80], look: [ 1.20,  0.95, -0.80] },
  { t: 1.95, pos: [-1.75, -1.32, 11.45], look: [-1.65, -2.95,  1.85] },
  { t: 2.66, pos: [-0.18, -1.14, 11.20], look: [-0.10, -2.68,  1.60] },
  { t: 3.38, pos: [ 1.40, -1.24, 11.05], look: [ 1.45, -2.90,  1.35] },
  { t: 4.70, pos: [ 0.85, -0.95, 14.10], look: [ 0.00, -1.25,  0.00] },
  { t: 6.30, pos: [-0.14,  0.14, 14.90], look: [ 0.00, -0.36,  0.00] },
  { t: 7.90, pos: [-1.42,  1.22, 13.76], look: [ 0.00,  0.52,  0.00] },
  { t: 9.45, pos: [ 0.00,  0.92, 14.20], look: [ 0.00,  0.35,  0.00] },
  { t: 10.10, pos: [0.00,  0.92, 14.20], look: [ 0.00,  0.35,  0.00] },
];
