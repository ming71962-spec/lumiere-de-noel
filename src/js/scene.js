import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  SKY_VERTEX,
  SKY_FRAGMENT,
  FLOOR_VERTEX,
  FLOOR_FRAGMENT,
  TREE_VERTEX,
  TREE_FRAGMENT,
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
} from './shaders.js';
import { PaletteAnimator } from './themes.js';

const TREE_BOTTOM = -3.75;
const TREE_HEIGHT = 8.0;
const TREE_TOP = TREE_BOTTOM + TREE_HEIGHT; // 4.25
const STAR_Y = TREE_TOP + 0.5;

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
    { pos: [12, 10, 8], color: '#fff3d6', intensity: 4.2 },
    { pos: [-12, 8, -6], color: '#b7d4ff', intensity: 2.8 },
    { pos: [0, 16, 0], color: '#ffe5b0', intensity: 3.4 },
    { pos: [6, -6, 10], color: '#f7b8cc', intensity: 2.0 },
    { pos: [-8, 3, 12], color: '#ffe8c2', intensity: 2.4 },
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
    bevelThickness: 0.05,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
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
    this.scatter = 0;
    this.targetScatter = 0;
    this.wake = 0.08;
    this.targetWake = 0.08;
    this.beat = 0;
    this.starPulse = 0;
    this.dustAge = -1;
    this.rippleTime = -1;
    this.autoOrbit = true;
    this.orbitSpeed = 0.22;
    this.gestureYawOffset = 0;

    // 相机聚焦控制
    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;
    this.focusDim = 0;
    this.targetFocusDim = 0;

    // 指针拾取
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(99, 99);
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerDownTime = 0;
    this.hoveredPolaroidId = null;

    this._initRenderer();
    this._initScene();
    this._initSkyAndFloor();
    this._initShootingStars();
    this._initTreeParticles();
    this._initRibbonParticles();
    this._initFireflies();
    this._initOrnaments();
    this._initCrystalGems();
    this._initGarlandSwags();
    this._initGiftBoxes();
    this._initStarCrown();
    this._initGoldDust();
    this._initSnowParticles();
    this._initPostProcessing();
    this._bindEvents();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.paletteAnim.current.sky.getHex(), 0.008);
    this.scene.environment = buildStudioEnvMap(this.renderer);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 160);
    this.camera.position.set(0, 1.35, 16.5);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 24.0;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.target.set(0, 0.45, 0);
    this.controls.update();

    this.ambientLight = new THREE.AmbientLight('#b8c7ff', 0.46);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.PointLight('#fff0c8', 28, 28, 1.55);
    this.keyLight.position.set(3.8, 6.4, 5.6);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight('#8bb8ff', 15, 25, 1.6);
    this.rimLight.position.set(-5.2, 2.8, -5.2);
    this.scene.add(this.rimLight);

    this.treeCoreLight = new THREE.PointLight('#ffdca0', 20, 17, 1.75);
    this.treeCoreLight.position.set(0, 0.4, 0);
    this.scene.add(this.treeCoreLight);

    // 底部微暖舞台补光，照亮礼盒丝带与树裙底缘
    this.baseLight = new THREE.PointLight('#ffe2a8', 12, 12, 1.8);
    this.baseLight.position.set(0, -2.7, 3.2);
    this.scene.add(this.baseLight);

    this.treeRoot = new THREE.Group();
    this.scene.add(this.treeRoot);
  }

  _initSkyAndFloor() {
    const p = this.paletteAnim.current;

    this.skyUniforms = {
      uTime: { value: 0 },
      uSkyZenith: { value: p.skyZenith.clone() },
      uSkyHorizon: { value: p.skyHorizon.clone() },
      uAuroraA: { value: p.auroraA.clone() },
      uAuroraB: { value: p.auroraB.clone() },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(76, 48, 32);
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
      uWake: { value: this.wake },
      uScatter: { value: 0 },
      uRippleTime: { value: -1 },
      uBeat: { value: 0 },
    };
    const floorGeo = new THREE.PlaneGeometry(36, 36);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      uniforms: this.floorUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.position.y = -3.92;
    this.scene.add(this.floorMesh);
  }

  /**
   * 远空 5 颗错落划过的精致流星
   */
  _initShootingStars() {
    this.shootingStars = [];
    const rng = this.rng;
    const p = this.paletteAnim.current;

    for (let i = 0; i < 5; i++) {
      const len = 3.8 + rng() * 3.2;
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array([0, 0, 0, -len, len * 0.42, 0]);
      const cols = new Float32Array([1, 0.96, 0.86, 0.0, 0.0, 0.0]);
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

      const angle = (i / 5) * Math.PI * 2 + 0.5;
      const dist = 36 + rng() * 14;
      const startPos = new THREE.Vector3(
        Math.cos(angle) * dist,
        14 + rng() * 10,
        Math.sin(angle) * dist
      );
      const dir = new THREE.Vector3(
        -Math.sin(angle) * 0.8 + (rng() - 0.5) * 0.3,
        -0.46 - rng() * 0.16,
        Math.cos(angle) * 0.8
      ).normalize();

      this.shootingStars.push({
        line,
        mat,
        startPos,
        dir,
        period: 7.5 + rng() * 7.0,
        offset: rng() * 12.0,
        duration: 1.05 + rng() * 0.45,
        speed: 19 + rng() * 9,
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
        // 平滑淡入淡出
        const alpha = Math.sin(u * Math.PI) * 0.85 * this.wake;
        s.mat.opacity = alpha;
      } else {
        s.line.visible = false;
      }
    }
  }

  _initTreeParticles() {
    const count = 36000;
    const positions = new Float32Array(count * 3);
    const burstPos = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);
    const colorMix = new Float32Array(count);

    const rng = this.rng;
    const tiers = 10;

    for (let i = 0; i < count; i++) {
      const u = rng();
      const h01 = 1 - Math.pow(u, 0.72);
      const yBase = TREE_BOTTOM + h01 * TREE_HEIGHT;

      // 10 层云杉分瓣裙摆轮廓
      const coneR = Math.pow(1 - h01, 0.88) * 2.98;
      const tierF = (h01 * tiers) % 1;
      const tierIdx = Math.floor(h01 * tiers);
      const skirt = 0.66 + 0.4 * Math.pow(1 - tierF, 0.72);

      const angle = rng() * Math.PI * 2;
      const lobes = 7 + (tierIdx % 3);
      const branchWave = 0.8 + 0.26 * Math.cos(angle * lobes + tierIdx * 1.15);

      const roleRoll = rng();
      let radialFactor;
      let kind;
      let size;
      if (roleRoll < 0.22) {
        radialFactor = Math.pow(rng(), 0.7) * 0.54;
        kind = 0.15;
        size = 2.5 + rng() * 2.3;
      } else if (roleRoll < 0.86) {
        radialFactor = 0.48 + Math.pow(rng(), 0.42) * 0.54;
        kind = 0.5;
        size = 2.0 + rng() * 2.8;
      } else {
        radialFactor = 0.84 + rng() * 0.24;
        kind = 0.92;
        size = 4.6 + rng() * 4.5;
      }

      const r = Math.max(0.03, coneR * skirt * branchWave * radialFactor);
      const droop = -0.19 * Math.pow(radialFactor, 2) * (1 - h01 * 0.62);

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = yBase + droop + (rng() - 0.5) * 0.15;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const shell = kind > 0.72 ? 5.6 + rng() * 4.8 : 3.4 + Math.pow(rng(), 0.65) * 6.5;
      const flatten = 0.78 + 0.28 * Math.sin(bPhi);
      burstPos[i * 3] = Math.sin(bPhi) * Math.cos(bTheta) * shell;
      burstPos[i * 3 + 1] = Math.cos(bPhi) * shell * flatten + 0.55;
      burstPos[i * 3 + 2] = Math.sin(bPhi) * Math.sin(bTheta) * shell;

      meta[i * 4] = size;
      meta[i * 4 + 1] = rng();
      meta[i * 4 + 2] = kind;
      meta[i * 4 + 3] = h01;

      colorMix[i] = Math.min(1, radialFactor * 0.9 + rng() * 0.2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aBurstPos', new THREE.BufferAttribute(burstPos, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
    geo.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

    const p = this.paletteAnim.current;
    this.treeUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uScatter: { value: 0 },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
      uTreeInner: { value: p.treeInner.clone() },
      uTreeOuter: { value: p.treeOuter.clone() },
      uLight: { value: p.light.clone() },
      uAccent: { value: p.accent.clone() },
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
    this.treeRoot.add(this.treePoints);
  }

  _initRibbonParticles() {
    const count = 8400;
    const positions = new Float32Array(count * 3);
    const burstPos = new Float32Array(count * 3);
    const meta = new Float32Array(count * 3);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      const strand = i % 2;
      const t = rng();
      const turns = 5.6;
      const angle = t * Math.PI * 2 * turns + strand * Math.PI;
      const baseR = Math.pow(1 - t, 0.86) * 3.12 + 0.08;
      const spread = (rng() - 0.5) * 0.2;
      const r = baseR + spread;
      const y = TREE_BOTTOM + 0.12 + t * (TREE_HEIGHT - 0.15) + (rng() - 0.5) * 0.15;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const ringAngle = t * Math.PI * 2 * 2 + strand * Math.PI;
      const ringR = 5.4 + (strand === 0 ? 1.15 : -0.55) + (rng() - 0.5) * 0.8;
      const tilt = strand === 0 ? 0.42 : -0.38;
      const rx = Math.cos(ringAngle) * ringR;
      const ry = Math.sin(ringAngle) * ringR * Math.sin(tilt) + 0.5;
      const rz = Math.sin(ringAngle) * ringR * Math.cos(tilt);

      burstPos[i * 3] = rx;
      burstPos[i * 3 + 1] = ry + (rng() - 0.5) * 0.45;
      burstPos[i * 3 + 2] = rz;

      meta[i * 3] = t;
      meta[i * 3 + 1] = 2.6 + rng() * 3.1;
      meta[i * 3 + 2] = strand * 3.14159 + rng() * 0.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aBurstPos', new THREE.BufferAttribute(burstPos, 3));
    geo.setAttribute('aRibbonMeta', new THREE.BufferAttribute(meta, 3));

    const p = this.paletteAnim.current;
    this.ribbonUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uScatter: { value: 0 },
      uWake: { value: this.wake },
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
    this.treeRoot.add(this.ribbonPoints);
  }

  /**
   * 环绕上升流萤精灵光点（420 颗，带来魔法呼吸灵动感）
   */
  _initFireflies() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const flyAttr = new Float32Array(count * 4);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;

      flyAttr[i * 4] = rng() * Math.PI * 2;
      flyAttr[i * 4 + 1] = 2.6 + rng() * 2.1;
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
    const count = 220;
    const rng = this.rng;
    const geo = new THREE.SphereGeometry(1, 20, 20);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.9,
      roughness: 0.14,
      envMapIntensity: 1.55,
      emissive: '#332210',
      emissiveIntensity: 0.24,
    });

    this.ornamentMesh = new THREE.InstancedMesh(geo, mat, count);
    this.ornamentData = [];
    this._dummy = new THREE.Object3D();

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const h01 = 0.05 + (i / count) * 0.89;
      const y = TREE_BOTTOM + h01 * TREE_HEIGHT;
      const coneR = Math.pow(1 - h01, 0.88) * 2.92;
      const angle = i * goldenAngle + rng() * 0.35;
      const r = coneR * (0.86 + rng() * 0.18);

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const bR = 4.5 + rng() * 4.5;
      const burstPos = new THREE.Vector3(
        Math.sin(bPhi) * Math.cos(bTheta) * bR,
        Math.cos(bPhi) * bR * 0.82 + 0.5,
        Math.sin(bPhi) * Math.sin(bTheta) * bR
      );

      const scale = (0.075 + rng() * 0.085) * (1.15 - h01 * 0.35);
      const colorSlot = i % 3;
      this.ornamentData.push({
        treePos,
        burstPos,
        scale,
        phase: rng() * Math.PI * 2,
        colorSlot,
      });
    }

    this._refreshOrnamentColors();
    this._updateOrnaments(0);
    this.treeRoot.add(this.ornamentMesh);
  }

  /**
   * 110 颗多面切割水晶菱形吊坠（棱柱宝石高光，提升近景精致珠宝感）
   */
  _initCrystalGems() {
    const count = 110;
    const rng = this.rng;
    const geo = new THREE.OctahedronGeometry(1, 0);
    geo.scale(0.62, 1.38, 0.62);

    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.72,
      roughness: 0.08,
      envMapIntensity: 2.0,
      emissive: '#ffffff',
      emissiveIntensity: 0.32,
    });

    this.gemMesh = new THREE.InstancedMesh(geo, mat, count);
    this.gemData = [];

    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const h01 = 0.08 + (i / count) * 0.84;
      const y = TREE_BOTTOM + h01 * TREE_HEIGHT;
      const coneR = Math.pow(1 - h01, 0.88) * 3.04;
      const angle = i * golden * 1.618 + 1.1;
      const r = coneR * (0.94 + rng() * 0.12);

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y - 0.06, Math.sin(angle) * r);
      const bTheta = rng() * Math.PI * 2;
      const bPhi = Math.acos(2 * rng() - 1);
      const bR = 5.2 + rng() * 4.4;
      const burstPos = new THREE.Vector3(
        Math.sin(bPhi) * Math.cos(bTheta) * bR,
        Math.cos(bPhi) * bR * 0.8 + 0.6,
        Math.sin(bPhi) * Math.sin(bTheta) * bR
      );

      this.gemData.push({
        treePos,
        burstPos,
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
    this.gemMesh.material.emissive.copy(p.starGlow).multiplyScalar(0.32);
  }

  _updateCrystalGems(time) {
    if (!this.gemMesh) return;
    const ease = this.scatter * this.scatter * (3 - 2 * this.scatter);
    const swirl = Math.sin(ease * Math.PI) * 1.45;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const beatScale = 1 + this.beat * 0.14;
    const wakeScale = 0.25 + 0.75 * this.wake;

    for (let i = 0; i < this.gemData.length; i++) {
      const g = this.gemData[i];
      const x0 = THREE.MathUtils.lerp(g.treePos.x, g.burstPos.x, ease);
      const y0 = THREE.MathUtils.lerp(g.treePos.y, g.burstPos.y, ease);
      const z0 = THREE.MathUtils.lerp(g.treePos.z, g.burstPos.z, ease);

      const rx = x0 * cs - z0 * sn;
      const rz = x0 * sn + z0 * cs;
      const bob = Math.sin(time * 1.7 + g.phase) * (0.025 + ease * 0.12);

      this._dummy.position.set(rx, y0 + bob, rz);
      this._dummy.scale.setScalar(g.scale * beatScale * wakeScale);
      this._dummy.rotation.set(Math.sin(time + g.phase) * 0.14, time * 1.15 + g.phase, 0);
      this._dummy.updateMatrix();
      this.gemMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.gemMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * 5 层高定珠光珍珠挂链（Catenary Garland Swags，约 540 颗微珍珠沿枝垂挂）
   */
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
      const baseR = Math.pow(1 - tier.h01, 0.88) * 2.98 * tier.radiusBoost;
      const totalInTier = tier.scallops * tier.beadsPerScallop;
      const phaseOffset = tIdx * 0.45;

      for (let i = 0; i < totalInTier; i++) {
        const u = i / totalInTier;
        const angle = u * Math.PI * 2 + phaseOffset;
        const localScallop = (i % tier.beadsPerScallop) / tier.beadsPerScallop;
        // 优雅悬链线弧度：两端高、中间柔和下垂
        const sag = Math.sin(localScallop * Math.PI);
        const r = baseR * (0.98 + sag * 0.075);
        const y = baseY - sag * tier.droop;

        const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
        const bR = 4.8 + tIdx * 0.7 + (rng() - 0.5) * 0.9;
        const burstPos = new THREE.Vector3(
          Math.cos(angle * 1.5) * bR,
          (tIdx - 2) * 1.15 + Math.sin(angle * 3) * 0.6 + 0.5,
          Math.sin(angle * 1.5) * bR
        );

        const isCenterPearl = Math.abs(localScallop - 0.5) < 0.08;
        this.garlandData.push({
          treePos,
          burstPos,
          scale: isCenterPearl ? 0.052 : 0.03 + sag * 0.012,
          phase: u * Math.PI * 6 + tIdx,
          isGold: i % 2 === 0,
        });
      }
    });

    const geo = new THREE.SphereGeometry(1, 10, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.86,
      roughness: 0.14,
      envMapIntensity: 1.7,
      emissive: '#4d3a1a',
      emissiveIntensity: 0.34,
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
    this.garlandMesh.material.emissive.copy(p.light).multiplyScalar(0.28);
  }

  _updateGarlandSwags(time) {
    if (!this.garlandMesh) return;
    const ease = this.scatter * this.scatter * (3 - 2 * this.scatter);
    const swirl = Math.sin(ease * Math.PI) * 1.25;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const wakeScale = 0.2 + 0.8 * this.wake;

    for (let i = 0; i < this.garlandData.length; i++) {
      const b = this.garlandData[i];
      const x0 = THREE.MathUtils.lerp(b.treePos.x, b.burstPos.x, ease);
      const y0 = THREE.MathUtils.lerp(b.treePos.y, b.burstPos.y, ease);
      const z0 = THREE.MathUtils.lerp(b.treePos.z, b.burstPos.z, ease);

      const rx = x0 * cs - z0 * sn;
      const rz = x0 * sn + z0 * cs;
      const pulse = 1 + 0.14 * Math.sin(time * 2.4 + b.phase) + this.beat * 0.12;

      this._dummy.position.set(rx, y0, rz);
      this._dummy.scale.setScalar(b.scale * pulse * wakeScale);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.garlandMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.garlandMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * 树底 12 个奢华圣诞礼盒群（天鹅绒盒身 + 金属缎面十字丝带 + 双环蝴蝶结）
   */
  _initGiftBoxes() {
    this.giftGroup = new THREE.Group();
    this.giftBoxes = [];
    const rng = this.rng;
    const p = this.paletteAnim.current;

    const ribbonMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      metalness: 0.88,
      roughness: 0.18,
      emissive: p.starGlow.clone(),
      emissiveIntensity: 0.26,
      envMapIntensity: 1.5,
    });
    this.giftRibbonMat = ribbonMat;

    this.giftBoxMats = [
      new THREE.MeshStandardMaterial({ color: p.treeInner.clone(), roughness: 0.42, metalness: 0.22, envMapIntensity: 1.1 }),
      new THREE.MeshStandardMaterial({ color: p.accent.clone(), roughness: 0.36, metalness: 0.28, envMapIntensity: 1.2 }),
      new THREE.MeshStandardMaterial({ color: p.ornamentB.clone(), roughness: 0.34, metalness: 0.36, envMapIntensity: 1.3 }),
    ];

    const configs = [
      { r: 2.35, a: 0.2, w: 0.72, h: 0.56, d: 0.72, mat: 0 },
      { r: 2.85, a: 0.72, w: 0.56, h: 0.46, d: 0.58, mat: 1 },
      { r: 2.25, a: 1.28, w: 0.82, h: 0.44, d: 0.62, mat: 2 },
      { r: 2.75, a: 1.85, w: 0.62, h: 0.68, d: 0.62, mat: 0 },
      { r: 2.4, a: 2.45, w: 0.74, h: 0.5, d: 0.66, mat: 1 },
      { r: 3.05, a: 2.95, w: 0.5, h: 0.38, d: 0.5, mat: 2 },
      { r: 2.3, a: 3.55, w: 0.78, h: 0.58, d: 0.74, mat: 0 },
      { r: 2.9, a: 4.12, w: 0.6, h: 0.44, d: 0.64, mat: 1 },
      { r: 2.38, a: 4.72, w: 0.68, h: 0.62, d: 0.68, mat: 2 },
      { r: 2.95, a: 5.25, w: 0.54, h: 0.42, d: 0.56, mat: 1 },
      { r: 2.55, a: 5.82, w: 0.72, h: 0.48, d: 0.58, mat: 0 },
      { r: 1.75, a: 0.96, w: 0.52, h: 0.36, d: 0.52, mat: 2 },
    ];

    const bowGeo = new THREE.TorusGeometry(0.11, 0.026, 8, 20);

    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const boxWrap = new THREE.Group();

      // 礼盒主体
      const bodyGeo = new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d);
      const body = new THREE.Mesh(bodyGeo, this.giftBoxMats[cfg.mat]);
      boxWrap.add(body);

      // 略宽的盒盖边缘
      const lidGeo = new THREE.BoxGeometry(cfg.w + 0.04, cfg.h * 0.22, cfg.d + 0.04);
      const lid = new THREE.Mesh(lidGeo, this.giftBoxMats[cfg.mat]);
      lid.position.y = cfg.h * 0.42;
      boxWrap.add(lid);

      // 十字丝带
      const band1 = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.055, cfg.h + 0.05, 0.085), ribbonMat);
      const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, cfg.h + 0.05, cfg.d + 0.055), ribbonMat);
      boxWrap.add(band1, band2);

      // 顶部双环立体蝴蝶结
      const bowL = new THREE.Mesh(bowGeo, ribbonMat);
      bowL.position.set(-0.085, cfg.h * 0.56, 0);
      bowL.rotation.set(0.3, 0.2, 0.55);
      const bowR = new THREE.Mesh(bowGeo, ribbonMat);
      bowR.position.set(0.085, cfg.h * 0.56, 0);
      bowR.rotation.set(0.3, -0.2, -0.55);
      boxWrap.add(bowL, bowR);

      const treePos = new THREE.Vector3(
        Math.cos(cfg.a) * cfg.r,
        -3.9 + cfg.h * 0.5,
        Math.sin(cfg.a) * cfg.r
      );
      const baseRotY = cfg.a + (rng() - 0.5) * 0.8;

      const burstPos = new THREE.Vector3(
        Math.cos(cfg.a + 0.6) * (6.8 + rng() * 2.2),
        -2.2 + (rng() - 0.5) * 2.8,
        Math.sin(cfg.a + 0.6) * (6.8 + rng() * 2.2)
      );

      boxWrap.position.copy(treePos);
      boxWrap.rotation.y = baseRotY;
      this.giftGroup.add(boxWrap);

      this.giftBoxes.push({
        group: boxWrap,
        treePos,
        burstPos,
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
    const ease = this.scatter * this.scatter * (3 - 2 * this.scatter);
    const wakeScale = 0.25 + 0.75 * this.wake;
    for (const g of this.giftBoxes) {
      g.group.position.lerpVectors(g.treePos, g.burstPos, ease);
      g.group.position.y += Math.sin(time * 1.2 + g.phase) * ease * 0.22;
      g.group.rotation.set(
        ease * Math.sin(time * 0.7 + g.phase) * 0.45,
        g.baseRotY + ease * time * 0.45,
        ease * Math.cos(time * 0.6 + g.phase) * 0.35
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
    const ease = this.scatter * this.scatter * (3 - 2 * this.scatter);
    const swirl = Math.sin(ease * Math.PI) * 1.3;
    const cs = Math.cos(swirl);
    const sn = Math.sin(swirl);
    const beatScale = 1 + this.beat * 0.12;
    const wakeScale = 0.25 + 0.75 * this.wake;

    for (let i = 0; i < this.ornamentData.length; i++) {
      const o = this.ornamentData[i];
      const x0 = THREE.MathUtils.lerp(o.treePos.x, o.burstPos.x, ease);
      const y0 = THREE.MathUtils.lerp(o.treePos.y, o.burstPos.y, ease);
      const z0 = THREE.MathUtils.lerp(o.treePos.z, o.burstPos.z, ease);

      const rx = x0 * cs - z0 * sn;
      const rz = x0 * sn + z0 * cs;
      const bob = Math.sin(time * 1.4 + o.phase) * (0.02 + ease * 0.1);

      this._dummy.position.set(rx, y0 + bob, rz);
      this._dummy.scale.setScalar(o.scale * beatScale * wakeScale);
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

    // 立体八芒星冠
    const starGeo = buildStarGeometry(0.46, 0.17, 0.12, 8);
    this.starMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      emissive: p.starGlow.clone(),
      emissiveIntensity: 1.05,
      metalness: 0.82,
      roughness: 0.12,
    });
    this.starMesh = new THREE.Mesh(starGeo, this.starMat);
    this.starGroup.add(this.starMesh);

    // 辅助四芒内星
    const innerGeo = buildStarGeometry(0.33, 0.1, 0.08, 4);
    this.innerStarMesh = new THREE.Mesh(innerGeo, this.starMat);
    this.innerStarMesh.rotation.z = Math.PI / 4;
    this.starGroup.add(this.innerStarMesh);

    // 双层逆向旋转镂空鎏金星环（珠宝感星冠光环）
    this.haloMat = new THREE.MeshStandardMaterial({
      color: p.starCore.clone(),
      emissive: p.starGlow.clone(),
      emissiveIntensity: 0.72,
      metalness: 0.92,
      roughness: 0.12,
    });
    this.starRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.014, 12, 64), this.haloMat);
    this.starRingOuter.rotation.set(0.38, 0.1, 0.22);
    this.starGroup.add(this.starRingOuter);

    this.starRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.011, 10, 56), this.haloMat);
    this.starRingInner.rotation.set(-0.42, 0.2, -0.28);
    this.starGroup.add(this.starRingInner);

    // 面向相机的光学衍射星芒耀斑
    this.starFlareUniforms = {
      uTime: { value: 0 },
      uStarCore: { value: p.starCore.clone() },
      uStarGlow: { value: p.starGlow.clone() },
      uPulse: { value: 0 },
      uWake: { value: this.wake },
      uBeat: { value: 0 },
    };
    const flareGeo = new THREE.PlaneGeometry(2.45, 2.45);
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

    // 点击碰撞球
    const hitGeo = new THREE.SphereGeometry(0.92, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.starHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.starHitMesh.name = 'star-crown-hit';
    this.starGroup.add(this.starHitMesh);

    this.treeRoot.add(this.starGroup);
  }

  _initGoldDust() {
    const count = 2800;
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    const meta = new Float32Array(count * 3);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 0.28;
      positions[i * 3 + 1] = STAR_Y + (rng() - 0.5) * 0.25;
      positions[i * 3 + 2] = (rng() - 0.5) * 0.28;

      const a = rng() * Math.PI * 2;
      const spd = 0.65 + Math.pow(rng(), 0.7) * 3.1;
      vels[i * 3] = Math.cos(a) * spd;
      vels[i * 3 + 1] = 0.6 + rng() * 2.1;
      vels[i * 3 + 2] = Math.sin(a) * spd;

      meta[i * 3] = 2.6 + rng() * 4.4;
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

  _initSnowParticles() {
    const count = 3600;
    const positions = new Float32Array(count * 3);
    const snowMeta = new Float32Array(count * 4);
    const rng = this.rng;

    for (let i = 0; i < count; i++) {
      const isBokeh = i < 200 ? 1.0 : 0.0;
      const radius = isBokeh ? 4.5 + rng() * 10.5 : 3.0 + rng() * 24.0;
      const a = rng() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * radius;
      positions[i * 3 + 1] = -4 + rng() * 22;
      positions[i * 3 + 2] = Math.sin(a) * radius;

      snowMeta[i * 4] = isBokeh ? 5.2 + rng() * 6.0 : 1.8 + rng() * 2.6;
      snowMeta[i * 4 + 1] = isBokeh ? 0.35 + rng() * 0.45 : 0.55 + rng() * 0.95;
      snowMeta[i * 4 + 2] = rng();
      snowMeta[i * 4 + 3] = isBokeh;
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
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.38,
      0.78
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);

      this.treeUniforms.uPixelRatio.value = this.pixelRatio;
      this.ribbonUniforms.uPixelRatio.value = this.pixelRatio;
      this.fireflyUniforms.uPixelRatio.value = this.pixelRatio;
      this.snowUniforms.uPixelRatio.value = this.pixelRatio;
      this.dustUniforms.uPixelRatio.value = this.pixelRatio;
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
      if (this.callbacks.onStarClick) this.callbacks.onStarClick();
      return;
    }

    if (this.callbacks.onBackgroundClick) {
      this.callbacks.onBackgroundClick();
    }
  }

  setPolaroidPickTargets(meshes) {
    this.polaroidPickTargets = meshes;
  }

  setPalette(palette) {
    this.paletteAnim.setTarget(palette);
  }

  setScatter(scattered) {
    this.targetScatter = scattered ? 1 : 0;
  }

  toggleScatter() {
    this.targetScatter = this.targetScatter > 0.5 ? 0 : 1;
    return this.targetScatter > 0.5;
  }

  setWake(value) {
    this.targetWake = value;
  }

  setAutoOrbit(enabled) {
    this.autoOrbit = enabled;
  }

  setBeat(energy) {
    this.beat += (energy - this.beat) * 0.18;
  }

  setGestureYaw(deltaYaw) {
    this.gestureYawOffset = deltaYaw;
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
    this.starPulse = 1.65;
  }

  _syncColorsToShaders() {
    const p = this.paletteAnim.current;
    this.scene.fog.color.copy(p.sky);

    this.skyUniforms.uSkyZenith.value.copy(p.skyZenith);
    this.skyUniforms.uSkyHorizon.value.copy(p.skyHorizon);
    this.skyUniforms.uAuroraA.value.copy(p.auroraA);
    this.skyUniforms.uAuroraB.value.copy(p.auroraB);

    this.floorUniforms.uFloorGlow.value.copy(p.floorGlow);
    this.floorUniforms.uAccent.value.copy(p.accent);

    this.treeUniforms.uTreeInner.value.copy(p.treeInner);
    this.treeUniforms.uTreeOuter.value.copy(p.treeOuter);
    this.treeUniforms.uLight.value.copy(p.light);
    this.treeUniforms.uAccent.value.copy(p.accent);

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

    this.dustUniforms.uStarCore.value.copy(p.starCore);
    this.dustUniforms.uStarGlow.value.copy(p.starGlow);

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

  renderFrame(onUpdate) {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (this.paletteAnim.update(dt)) {
      this._syncColorsToShaders();
    }

    const scatterSpeed = 1 - Math.exp(-dt * 2.6);
    this.scatter += (this.targetScatter - this.scatter) * scatterSpeed;

    const wakeSpeed = 1 - Math.exp(-dt * 1.65);
    this.wake += (this.targetWake - this.wake) * wakeSpeed;

    this.focusDim += (this.targetFocusDim - this.focusDim) * (1 - Math.exp(-dt * 5.0));

    if (this.dustAge >= 0) {
      this.dustAge += dt;
      if (this.dustAge > 5.5) this.dustAge = -1;
    }
    if (this.rippleTime >= 0) {
      this.rippleTime += dt;
      if (this.rippleTime > 4.2) this.rippleTime = -1;
    }
    this.starPulse *= Math.exp(-dt * 2.4);

    // 树体优雅自转（聚焦拍立得或绽放态悬停某张照片时自动放慢/停住）
    const rotRate = this.autoOrbit && this.targetFocusDim < 0.5
      ? (this.hoveredPolaroidId ? this.orbitSpeed * 0.15 : this.orbitSpeed)
      : 0;
    this.treeRoot.rotation.y += (rotRate + this.gestureYawOffset) * dt;
    this.gestureYawOffset *= Math.exp(-dt * 6.0);

    // 树顶星冠与双层光环微旋
    this.starMesh.rotation.y = this.elapsed * 0.55;
    this.innerStarMesh.rotation.y = -this.elapsed * 0.85;
    this.starRingOuter.rotation.z = this.elapsed * 0.42;
    this.starRingOuter.rotation.x = 0.38 + Math.sin(this.elapsed * 0.7) * 0.12;
    this.starRingInner.rotation.z = -this.elapsed * 0.62;
    this.starRingInner.rotation.y = this.elapsed * 0.35;

    const starScale = (0.45 + 0.55 * this.wake) * (1 + this.starPulse * 0.25 + this.beat * 0.14);
    this.starGroup.scale.setScalar(starScale);
    this.starGroup.position.y = STAR_Y + this.scatter * 1.15 + Math.sin(this.elapsed * 1.8) * 0.05;
    this.starFlare.quaternion.copy(this.camera.quaternion);
    this.starFlare.scale.setScalar(1 + this.starPulse * 0.55 + this.beat * 0.2);

    const t = this.elapsed;
    this.skyUniforms.uTime.value = t;
    this.skyUniforms.uWake.value = this.wake;
    this.skyUniforms.uBeat.value = this.beat;

    this.floorUniforms.uTime.value = t;
    this.floorUniforms.uWake.value = this.wake;
    this.floorUniforms.uScatter.value = this.scatter;
    this.floorUniforms.uRippleTime.value = this.rippleTime;
    this.floorUniforms.uBeat.value = this.beat;

    this.treeUniforms.uTime.value = t;
    this.treeUniforms.uScatter.value = this.scatter;
    this.treeUniforms.uWake.value = this.wake;
    this.treeUniforms.uBeat.value = this.beat;

    this.ribbonUniforms.uTime.value = t;
    this.ribbonUniforms.uScatter.value = this.scatter;
    this.ribbonUniforms.uWake.value = this.wake;
    this.ribbonUniforms.uBeat.value = this.beat;

    this.fireflyUniforms.uTime.value = t;
    this.fireflyUniforms.uScatter.value = this.scatter;
    this.fireflyUniforms.uWake.value = this.wake;
    this.fireflyUniforms.uBeat.value = this.beat;

    this.snowUniforms.uTime.value = t;
    this.snowUniforms.uBeat.value = this.beat;

    this.starFlareUniforms.uTime.value = t;
    this.starFlareUniforms.uPulse.value = this.starPulse;
    this.starFlareUniforms.uWake.value = this.wake;
    this.starFlareUniforms.uBeat.value = this.beat;

    this.dustUniforms.uBurstAge.value = this.dustAge;

    this._updateOrnaments(t);
    this._updateCrystalGems(t);
    this._updateGarlandSwags(t);
    this._updateGiftBoxes(t);
    this._updateShootingStars(t);

    this.bloomPass.strength = THREE.MathUtils.lerp(0.42 + this.beat * 0.14, 0.2, this.focusDim);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 0.94, this.focusDim);

    if (this.cameraGoalPos) {
      const k = 1 - Math.exp(-dt * 2.2);
      this.camera.position.lerp(this.cameraGoalPos, k);
      if (this.cameraGoalTarget) {
        this.controls.target.lerp(this.cameraGoalTarget, k);
      }
      if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.06) {
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
    }

    this.controls.update();

    if (onUpdate) onUpdate(dt, t);

    this.composer.render();
  }
}
