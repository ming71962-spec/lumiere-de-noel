/**
 * 自定义 GLSL 着色器合集（奢华精修版）
 * - 极光星穹与银河微尘 (SkyAurora)
 * - 冰镜星阵与旋转雪花星轨底座 (MirrorFloor)
 * - 多层云杉光雕树粒子 (TreeParticles)
 * - 双螺旋流光丝带 (RibbonParticles)
 * - 环绕上升流萤精灵光点 (FireflyParticles)
 * - 夜空划过流星 (ShootingStars)
 * - 前景散景与飘雪 (SnowParticles)
 * - 八芒星光学耀斑 (StarFlare)
 * - 星粉瀑布 (GoldDust)
 */

export const SKY_VERTEX = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const SKY_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vWorldDir;

uniform float uTime;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAuroraA;
uniform vec3 uAuroraB;
uniform float uWake;
uniform float uBeat;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  float horizonBand = pow(1.0 - abs(dir.y), 3.6);

  // 深邃天鹅绒夜幕，高对比衬托璀璨星光与珠宝挂饰
  vec3 col = mix(uSkyHorizon * 0.4, uSkyZenith * 0.62, smoothstep(0.32, 0.92, h));
  col += uSkyHorizon * horizonBand * 0.16;

  // 倾斜淡雅星河带
  if (dir.y > -0.05) {
    float band = exp(-pow(dir.y * 1.4 - dir.x * 0.55 - 0.18, 2.0) * 6.5);
    float dust = fbm(vec2(atan(dir.z, dir.x) * 3.2, dir.y * 5.2) + vec2(0.4, -0.2));
    col += mix(uAuroraA, uAuroraB, 0.45) * band * smoothstep(0.32, 0.82, dust) * 0.16;
  }

  // 双层丝绸极光帷幕
  if (dir.y > -0.05) {
    vec2 uv = dir.xz / (dir.y + 0.42);
    float t = uTime * 0.085;
    float wave1 = fbm(vec2(uv.x * 0.9 + t, uv.y * 0.55 - t * 0.6));
    float wave2 = fbm(vec2(uv.x * 1.4 - t * 0.7 + wave1 * 1.3, uv.y * 0.8 + t * 0.4));
    float curtain = smoothstep(0.42, 0.88, wave2) * smoothstep(0.0, 0.3, dir.y) * smoothstep(0.92, 0.28, dir.y);
    float streaks = pow(clamp(sin(uv.x * 4.2 + wave1 * 6.4 + t * 2.1) * 0.5 + 0.5, 0.0, 1.0), 2.5);
    vec3 auroraCol = mix(uAuroraA, uAuroraB, smoothstep(0.2, 0.8, wave1));
    float intensity = (0.45 + 0.55 * streaks) * (0.4 + 0.6 * uWake) * (1.0 + uBeat * 0.26);
    col += auroraCol * curtain * intensity * 0.54;
  }

  // 两层远景深空微星（稀疏亮星 + 细腻星尘）
  vec2 starUV1 = vec2(atan(dir.z, dir.x) * 34.0, asin(clamp(dir.y, -1.0, 1.0)) * 68.0);
  vec2 cell1 = floor(starUV1);
  vec2 f1 = fract(starUV1) - 0.5;
  float rnd1 = hash(cell1);
  if (rnd1 > 0.96 && dir.y > -0.1) {
    float d = length(f1 - (vec2(hash(cell1 + 1.3), hash(cell1 + 5.7)) - 0.5) * 0.55);
    float twinkle = 0.58 + 0.42 * sin(uTime * (1.8 + rnd1 * 4.5) + rnd1 * 60.0);
    float star = smoothstep(0.17, 0.0, d) * twinkle * smoothstep(-0.08, 0.14, dir.y);
    vec3 tint = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.92, 0.78), hash(cell1 + 9.1));
    col += tint * star * 0.95;
  }

  vec2 starUV2 = vec2(atan(dir.z, dir.x) * 72.0, asin(clamp(dir.y, -1.0, 1.0)) * 130.0);
  vec2 cell2 = floor(starUV2);
  vec2 f2 = fract(starUV2) - 0.5;
  float rnd2 = hash(cell2 + 41.7);
  if (rnd2 > 0.978 && dir.y > 0.0) {
    float d2 = length(f2);
    float tw2 = 0.5 + 0.5 * sin(uTime * 3.1 + rnd2 * 90.0);
    col += vec3(0.86, 0.92, 1.0) * smoothstep(0.15, 0.0, d2) * tw2 * 0.52;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export const FLOOR_VERTEX = /* glsl */ `
varying vec2 vPos;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vPos = worldPos.xz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const FLOOR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vPos;

uniform float uTime;
uniform vec3 uFloorGlow;
uniform vec3 uAccent;
uniform float uWake;
uniform float uScatter;
uniform float uRippleTime;
uniform float uBeat;

void main() {
  float r = length(vPos);
  float angle = atan(vPos.y, vPos.x);

  // 树底柔和冰面镜影光晕
  float coreGlow = exp(-r * r * 0.085) * mix(0.42, 0.14, uScatter);
  float outerHalo = exp(-r * r * 0.015) * 0.15;

  // 精致旋转冰晶魔法星阵（12瓣雪花纹 + 双层逆向星轨环）
  float a1 = angle + uTime * 0.12;
  float a2 = angle - uTime * 0.08;
  float petalRadius = 3.55 + 0.24 * cos(a1 * 12.0);
  float mandala = smoothstep(0.055, 0.0, abs(r - petalRadius)) * 0.55;
  float innerStar = smoothstep(0.045, 0.0, abs(r - (2.45 + 0.16 * cos(a2 * 6.0)))) * 0.42;

  float ring1 = smoothstep(0.05, 0.0, abs(r - 3.92)) * (0.45 + 0.55 * sin(a1 * 24.0));
  float ring2 = smoothstep(0.038, 0.0, abs(r - 5.25)) * (0.35 + 0.65 * cos(a2 * 36.0));
  float ring3 = smoothstep(0.032, 0.0, abs(r - 7.15)) * (0.28 + 0.22 * sin(angle * 12.0 + uTime * 0.4));

  // 细微放射刻度线（星盘感）
  float spokes = pow(abs(cos(a1 * 6.0)), 48.0) * smoothstep(2.2, 2.7, r) * smoothstep(5.3, 3.8, r) * 0.32;

  // 冰面微闪烁钻石星点
  float sparkle = pow(max(0.0, sin(vPos.x * 5.8 + uTime * 0.8) * cos(vPos.y * 5.8 - uTime * 0.7)), 10.0)
                * exp(-r * 0.16) * 0.46;

  // 点击树顶星触发的星辉涟漪
  float ripple = 0.0;
  if (uRippleTime > 0.0 && uRippleTime < 4.0) {
    float rippleR = uRippleTime * 3.8;
    float wave = smoothstep(0.45, 0.0, abs(r - rippleR)) * (1.0 - uRippleTime / 4.0);
    ripple = wave * 0.82;
  }

  float stageFade = 1.0 - uScatter * 0.52;
  float pattern = (mandala + innerStar + ring1 * 0.45 + ring2 * 0.28 + ring3 + spokes) * stageFade;
  vec3 col = uFloorGlow * (coreGlow + outerHalo + pattern * 0.65);
  col += mix(uFloorGlow, uAccent, 0.55) * (sparkle + ripple + mandala * 0.28 * stageFade);
  col *= (0.35 + 0.65 * uWake) * (1.0 + uBeat * 0.28);

  float alpha = clamp((coreGlow * 1.12 + outerHalo + pattern * 0.55 + ripple * 0.85 + sparkle) * smoothstep(14.5, 2.4, r), 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

export const TREE_VERTEX = /* glsl */ `
attribute vec3 aBurstPos;
attribute vec4 aMeta;      // x: size, y: phase, z: kind (0=inner, 0.5=needle, 1=sparkle), w: height01
attribute float aColorMix; // 0..1 颜色权重

uniform float uTime;
uniform float uPixelRatio;
uniform float uScatter;
uniform float uWake;
uniform float uBeat;
uniform vec3 uTreeInner;
uniform vec3 uTreeOuter;
uniform vec3 uLight;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

mat2 rot2(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float size = aMeta.x;
  float phase = aMeta.y;
  float kind = aMeta.z;
  float h01 = aMeta.w;

  // 个体错落缓动：高处与外侧略先展开，带来礼花层次感
  float localScatter = smoothstep(0.0, 1.0, clamp(uScatter * 1.25 - (1.0 - h01) * 0.18 - fract(phase) * 0.08, 0.0, 1.0));
  float ease = localScatter * localScatter * (3.0 - 2.0 * localScatter);

  // 聚合与散开过渡中的旋涡扭转
  float swirl = sin(ease * 3.14159265) * (1.45 + h01 * 1.25);
  vec3 pos = mix(position, aBurstPos, ease);
  pos.xz = rot2(swirl) * pos.xz;

  // 树态下轻微呼吸摆动，礼花态下优雅漂浮
  float sway = sin(uTime * 1.15 + phase * 6.283 + h01 * 4.0) * mix(0.022, 0.16, ease);
  pos.x += sway;
  pos.y += cos(uTime * 0.9 + phase * 6.283) * mix(0.014, 0.14, ease);

  // 片头自上而下波浪点亮
  float wakeWave = smoothstep(0.0, 0.35, uWake * 1.35 - (1.0 - h01));
  float introLift = (1.0 - wakeWave) * 0.45;
  pos.y -= introLift;

  // 音乐律动微膨胀
  float beatPush = uBeat * (0.042 + kind * 0.095) * wakeWave;
  pos.xz *= (1.0 + beatPush);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  // 呼吸闪烁（带错落星钻高频闪烁）
  float twinkle = 0.56 + 0.44 * sin(uTime * (2.1 + fract(phase * 3.7) * 3.8) + phase * 31.4);
  float bright = mix(0.22, 1.0, wakeWave);

  // 顶部粒子更密，按高度自适应控光防止树冠上部叠加过曝发白
  float topDensityAtten = mix(1.0, 0.52, smoothstep(0.42, 0.98, h01));

  // 层次色彩（浓郁珠宝色泽，克制叠加强度）
  vec3 baseCol = mix(uTreeInner, uTreeOuter, clamp(aColorMix * 0.86 + h01 * 0.2, 0.0, 1.0));
  if (kind > 0.72) {
    // 璀璨星钻灯珠（高对比晶莹高光）
    baseCol = mix(uLight, uAccent, step(0.55, fract(phase * 7.3)));
    baseCol *= (1.16 + uBeat * 0.46) * mix(1.0, 0.76, h01);
  } else if (kind > 0.42) {
    // 枝尖微霜星辉
    baseCol = mix(baseCol, uLight, 0.24 * twinkle) * 0.54 * topDensityAtten;
  } else {
    // 深邃温暖内核
    baseCol *= 0.38 * topDensityAtten;
  }

  vColor = baseCol * (0.76 + 0.34 * twinkle) * bright;
  vSparkle = kind;
  vAlpha = (kind > 0.72 ? 0.9 : (kind > 0.42 ? 0.31 : 0.24)) * mix(0.35, 1.0, wakeWave) * mix(1.0, 1.35, ease);

  float ptSize = size * uPixelRatio * (1.0 + uBeat * (0.1 + kind * 0.24)) * (0.78 + 0.22 * twinkle);
  gl_PointSize = clamp(ptSize * (12.5 / max(-mvPos.z, 1.5)), 1.25, 31.0);
}
`;

export const TREE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // 晶莹点状核心 + 星钻粒子纤细十字与对角钻石芒
  float soft = exp(-d * d * 18.0);
  float core = smoothstep(0.18, 0.0, d);
  float crossStar = 0.0;
  if (vSparkle > 0.72) {
    float ax = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 6.5);
    float ay = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 6.5);
    vec2 duv = mat2(0.7071, -0.7071, 0.7071, 0.7071) * uv;
    float diag = (exp(-abs(duv.y) * 36.0) * exp(-abs(duv.x) * 9.5)
                + exp(-abs(duv.x) * 36.0) * exp(-abs(duv.y) * 9.5)) * 0.35;
    crossStar = (ax + ay) * 0.5 + diag;
  }

  float lum = soft * 0.72 + core * 0.55 + crossStar;
  vec3 col = vColor * lum + vec3(1.0) * core * vSparkle * 0.26;
  float alpha = clamp(lum * vAlpha, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

export const RIBBON_VERTEX = /* glsl */ `
attribute vec3 aBurstPos;
attribute vec3 aRibbonMeta; // x: t (0..1 along spiral), y: size, z: phase

uniform float uTime;
uniform float uPixelRatio;
uniform float uScatter;
uniform float uWake;
uniform float uBeat;
uniform vec3 uRibbonA;
uniform vec3 uRibbonB;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float t = aRibbonMeta.x;
  float size = aRibbonMeta.y;
  float phase = aRibbonMeta.z;

  float ease = uScatter * uScatter * (3.0 - 2.0 * uScatter);
  vec3 pos = mix(position, aBurstPos, ease);

  // 流动光脉冲沿双螺旋缓缓游走
  float pulse = pow(0.5 + 0.5 * sin(t * 22.0 - uTime * 2.8 + phase), 3.0);
  float wakeWave = smoothstep(0.0, 0.35, uWake * 1.35 - (1.0 - t));

  pos.y += sin(uTime * 1.6 + t * 14.0 + phase) * 0.03;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  vec3 col = mix(uRibbonB, uRibbonA, pulse * 0.75 + 0.25);
  float topAtten = mix(1.0, 0.56, smoothstep(0.5, 1.0, t));
  vColor = col * (0.56 + pulse * 0.68 + uBeat * 0.35) * topAtten * mix(0.2, 1.0, wakeWave);
  vAlpha = (0.28 + 0.34 * pulse) * mix(0.22, 1.0, wakeWave) * mix(1.0, 1.25, ease);

  float pt = size * uPixelRatio * (0.72 + pulse * 0.42 + uBeat * 0.16);
  gl_PointSize = clamp(pt * (11.5 / max(-mvPos.z, 1.5)), 1.3, 28.0);
}
`;

export const RIBBON_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float glow = exp(-d * d * 13.0);
  float core = smoothstep(0.18, 0.0, d);
  gl_FragColor = vec4(vColor * (glow + core * 0.6), clamp((glow + core * 0.4) * vAlpha, 0.0, 1.0));
}
`;

export const FIREFLY_VERTEX = /* glsl */ `
attribute vec4 aFly; // x: baseAngle, y: radius, z: speed, w: phase

uniform float uTime;
uniform float uPixelRatio;
uniform float uScatter;
uniform float uWake;
uniform float uBeat;
uniform vec3 uLight;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float baseAngle = aFly.x;
  float radius = aFly.y;
  float speed = aFly.z;
  float phase = aFly.w;

  // 优雅盘旋上升的暖金精灵光点
  float progress = fract(phase + uTime * speed * 0.055);
  float y = -3.7 + progress * 8.6;
  float coneFit = mix(1.0, 0.25, progress);
  float r = mix(radius * (0.55 + 0.68 * coneFit), radius * 2.1, uScatter)
          + sin(uTime * 1.4 + phase * 18.0) * 0.26;
  float ang = baseAngle + uTime * (0.28 + speed * 0.22) + progress * 3.8;

  vec3 pos = vec3(cos(ang) * r, y + sin(uTime * 2.1 + phase * 12.0) * 0.14, sin(ang) * r);
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float lifeFade = smoothstep(0.0, 0.14, progress) * (1.0 - smoothstep(0.76, 1.0, progress));
  float twinkle = 0.45 + 0.55 * sin(uTime * (3.5 + speed * 2.5) + phase * 42.0);
  vColor = mix(uLight, uAccent, step(0.65, fract(phase * 11.3))) * (1.15 + uBeat * 0.45);
  vAlpha = lifeFade * twinkle * (0.35 + 0.65 * uWake) * 0.85;

  float pt = (3.4 + fract(phase * 5.7) * 3.8) * uPixelRatio * (0.85 + 0.35 * twinkle + uBeat * 0.2);
  gl_PointSize = clamp(pt * (13.0 / max(-mvPos.z, 1.5)), 1.5, 26.0);
}
`;

export const FIREFLY_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float halo = exp(-d * d * 11.0);
  float core = smoothstep(0.17, 0.0, d);
  gl_FragColor = vec4(vColor * (halo * 0.7 + core * 0.85), clamp((halo + core * 0.5) * vAlpha, 0.0, 1.0));
}
`;

export const SNOW_VERTEX = /* glsl */ `
attribute vec4 aSnow; // x: size, y: speed, z: phase, w: bokehFlag (1 = 前景焦外大散景)

uniform float uTime;
uniform float uPixelRatio;
uniform float uBeat;
uniform vec3 uSnowColor;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;
varying float vBokeh;

void main() {
  float size = aSnow.x;
  float speed = aSnow.y;
  float phase = aSnow.z;
  float isBokeh = aSnow.w;

  vec3 pos = position;
  float spanY = 22.0;
  pos.y = mod(pos.y - uTime * speed - 4.0, spanY) - 4.0;
  pos.x += sin(uTime * 0.45 + phase * 6.283 + pos.y * 0.35) * (0.55 + isBokeh * 0.45);
  pos.z += cos(uTime * 0.38 + phase * 6.283 + pos.y * 0.28) * (0.55 + isBokeh * 0.45);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float depthFade = smoothstep(-32.0, -5.0, mvPos.z);
  float edgeFade = smoothstep(-4.0, -1.0, pos.y) * smoothstep(18.0, 13.0, pos.y);
  vColor = mix(uSnowColor, uAccent, isBokeh * 0.28);
  vBokeh = isBokeh;
  vAlpha = (isBokeh > 0.5 ? 0.13 : 0.48) * depthFade * edgeFade * (1.0 + uBeat * 0.16);

  float pt = size * uPixelRatio * (1.0 + isBokeh * 1.75);
  gl_PointSize = clamp(pt * (15.5 / max(-mvPos.z, 1.5)), 1.4, 54.0);
}
`;

export const SNOW_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vBokeh;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float shape;
  if (vBokeh > 0.5) {
    float disc = smoothstep(0.5, 0.36, d);
    float rim = smoothstep(0.28, 0.43, d) * smoothstep(0.5, 0.41, d);
    shape = disc * 0.58 + rim * 0.55;
  } else {
    shape = exp(-d * d * 12.0);
  }
  gl_FragColor = vec4(vColor, clamp(shape * vAlpha, 0.0, 1.0));
}
`;

export const STAR_FLARE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const STAR_FLARE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform vec3 uStarCore;
uniform vec3 uStarGlow;
uniform float uPulse;
uniform float uWake;
uniform float uBeat;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float rot = uTime * 0.16;
  float s = sin(rot), c = cos(rot);
  vec2 pr = mat2(c, -s, s, c) * p;
  vec2 pd = mat2(0.7071, -0.7071, 0.7071, 0.7071) * pr;

  // 纤细精致的电影十字星芒 + 对角星芒 + 柔和光核
  float raysMain = exp(-abs(pr.y) * 28.0) * exp(-abs(pr.x) * 3.0)
                 + exp(-abs(pr.x) * 28.0) * exp(-abs(pr.y) * 3.0);
  float raysDiag = (exp(-abs(pd.y) * 34.0) * exp(-abs(pd.x) * 4.8)
                 +  exp(-abs(pd.x) * 34.0) * exp(-abs(pd.y) * 4.8)) * 0.42;
  float anamorphic = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 1.55) * 0.52;

  float core = exp(-r * r * 26.0);
  float halo = exp(-r * r * 6.5) * 0.32;

  float boost = (0.38 + 0.62 * uWake) * (1.0 + uPulse * 0.72 + uBeat * 0.24);
  float lum = (core * 1.05 + halo + (raysMain + raysDiag + anamorphic) * 0.62) * boost;

  vec3 col = mix(uStarGlow, uStarCore, clamp(core * 1.15 + raysMain * 0.35, 0.0, 1.0));
  float alpha = clamp(lum * smoothstep(1.0, 0.2, r), 0.0, 0.95);
  gl_FragColor = vec4(col * min(lum, 1.45), alpha);
}
`;

export const GOLD_DUST_VERTEX = /* glsl */ `
attribute vec3 aVel;
attribute vec3 aDustMeta; // x: size, y: delay, z: seed

uniform float uBurstAge;
uniform float uPixelRatio;
uniform vec3 uStarCore;
uniform vec3 uStarGlow;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float age = uBurstAge - aDustMeta.y;
  if (uBurstAge < 0.0 || age < 0.0 || age > 4.6) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    return;
  }

  float life = age / 4.6;
  vec3 pos = position;
  float swirl = age * (1.2 + aDustMeta.z * 1.6);
  float cs = cos(swirl), sn = sin(swirl);
  vec2 horiz = aVel.xz * (1.0 - exp(-age * 1.35)) * 1.45;
  pos.x += horiz.x * cs - horiz.y * sn;
  pos.z += horiz.x * sn + horiz.y * cs;
  pos.y += aVel.y * age - 0.85 * age * age;

  if (pos.y < -3.85) {
    float over = -3.85 - pos.y;
    pos.y = -3.85 + over * 0.18;
    pos.xz *= 1.0 + over * 0.18;
  }

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float twinkle = 0.55 + 0.45 * sin(age * 14.0 + aDustMeta.z * 40.0);
  vColor = mix(uStarGlow, uStarCore, 0.45 + 0.4 * twinkle) * 1.45;
  vAlpha = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.62, 1.0, life)) * twinkle;

  gl_PointSize = clamp(aDustMeta.x * uPixelRatio * (1.0 - life * 0.35) * (15.0 / max(-mvPos.z, 1.5)), 1.5, 34.0);
}
`;

export const GOLD_DUST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float g = exp(-d * d * 14.0);
  gl_FragColor = vec4(vColor * g, clamp(g * vAlpha, 0.0, 1.0));
}
`;
