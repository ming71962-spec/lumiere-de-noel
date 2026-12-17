/**
 * 迪士尼童话级 GLSL 着色器全集（Lumière de Noël · Fairytale Edition v2.1）
 * 全部 atan / pow 均做安全零值防护，全部 HDR 叠加输出均做柔和上限钳位，杜绝 NaN 与过曝发白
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
uniform vec3 uStarGlow;
uniform vec3 uFireworkFlash;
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

float safePow(float x, float y) {
  return pow(max(x, 0.0001), y);
}

// 远景童话城堡尖塔剪影高度场
float castleProfile(float x) {
  float h = 0.0;
  float spireC = max(0.0, 0.112 - abs(x) * 3.8);
  float bodyC = smoothstep(0.056, 0.042, abs(x)) * 0.054;
  h = max(h, max(spireC, bodyC));

  float spireL1 = max(0.0, 0.082 - abs(x + 0.072) * 3.4);
  float spireL2 = max(0.0, 0.064 - abs(x + 0.132) * 3.2);
  float wallL = smoothstep(0.158, 0.132, abs(x + 0.07)) * 0.034;
  h = max(h, max(max(spireL1, spireL2), wallL));

  float spireR1 = max(0.0, 0.086 - abs(x - 0.068) * 3.5);
  float spireR2 = max(0.0, 0.060 - abs(x - 0.128) * 3.3);
  float wallR = smoothstep(0.152, 0.126, abs(x - 0.065)) * 0.034;
  h = max(h, max(max(spireR1, spireR2), wallR));
  return h;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  float horizonBand = safePow(1.0 - abs(dir.y), 3.4);

  // 1. 深邃丝绒皇家夜幕（纯正宝石午夜蓝/主题深空，高对比凸显金光与烟花）
  vec3 col = mix(uSkyHorizon * 0.42, uSkyZenith * 0.62, smoothstep(0.32, 0.94, h));
  col += uSkyHorizon * horizonBand * 0.18;

  // 烟花高空绽放时的柔和漫反射天光
  col += min(uFireworkFlash, vec3(1.2)) * smoothstep(-0.08, 0.52, dir.y) * (0.26 + 0.22 * horizonBand);

  float az = length(dir.xz) > 0.0001 ? atan(dir.z, dir.x) : 0.0;
  float el = asin(clamp(dir.y, -1.0, 1.0));

  // 2. 斜贯银河星尘微光带
  if (dir.y > -0.04) {
    float band = exp(-pow(dir.y * 1.35 - dir.x * 0.52 - 0.20, 2.0) * 6.4);
    float dust = fbm(vec2(az * 3.4, dir.y * 5.6) + vec2(0.4, -0.2));
    vec3 milkyCol = mix(uAuroraA, uStarGlow, 0.28);
    col += milkyCol * band * smoothstep(0.30, 0.84, dust) * 0.15 * (0.45 + 0.55 * uWake);
  }

  // 3. 双层丝绸北极光帷幕 + 垂直流光帘纹
  if (dir.y > -0.04) {
    vec2 uv = dir.xz / (dir.y + 0.40);
    float t = uTime * 0.082;
    float wave1 = fbm(vec2(uv.x * 0.85 + t, uv.y * 0.52 - t * 0.55));
    float wave2 = fbm(vec2(uv.x * 1.45 - t * 0.65 + wave1 * 1.35, uv.y * 0.78 + t * 0.38));

    float curtain1 = smoothstep(0.42, 0.88, wave2) * smoothstep(0.0, 0.26, dir.y) * smoothstep(0.90, 0.26, dir.y);
    float streaks = safePow(clamp(sin(uv.x * 4.6 + wave1 * 6.5 + t * 2.1) * 0.5 + 0.5, 0.0, 1.0), 2.5);
    float fineStreaks = safePow(clamp(cos(uv.x * 9.2 - wave2 * 5.0 + t * 1.4) * 0.5 + 0.5, 0.0, 1.0), 3.0);

    vec3 auroraCol = mix(uAuroraA, uAuroraB, smoothstep(0.20, 0.80, wave1));
    auroraCol = mix(auroraCol, uStarGlow * 0.78, fineStreaks * 0.16);
    float intensity = (0.44 + 0.56 * streaks) * (0.35 + 0.65 * uWake) * (1.0 + uBeat * 0.28);
    col += auroraCol * curtain1 * intensity * 0.58;
  }

  // 4. 银金弯月与童话柔和月晕（右上深空黄金位置，避开右上角按钮栏）
  vec3 moonDir = normalize(vec3(0.47, 0.23, -0.85));
  float moonCos = dot(dir, moonDir);
  if (moonCos > 0.72) {
    vec3 mUp = vec3(0.0, 1.0, 0.0);
    vec3 mRight = normalize(cross(mUp, moonDir));
    vec3 mOrthoUp = cross(moonDir, mRight);
    vec2 mp = vec2(dot(dir - moonDir, mRight), dot(dir - moonDir, mOrthoUp));
    float md = length(mp);

    float disc = smoothstep(0.043, 0.039, md);
    float cut = smoothstep(0.038, 0.034, length(mp - vec2(-0.015, 0.011)));
    float crescent = clamp(disc - cut, 0.0, 1.0);
    float earthshine = disc * (1.0 - crescent) * 0.05;

    float haloInner = exp(-md * md * 280.0) * 0.34;
    float haloOuter = exp(-md * 8.2) * 0.15;
    vec3 moonTint = mix(vec3(1.0, 0.96, 0.88), uStarGlow, 0.28);
    col += moonTint * (crescent * 1.45 + earthshine + haloInner + haloOuter) * (0.55 + 0.45 * uWake);
  }

  // 5. 深空璀璨双层星野
  vec2 starUV1 = vec2(az * 34.0, el * 68.0);
  vec2 cell1 = floor(starUV1);
  vec2 f1 = fract(starUV1) - 0.5;
  float rnd1 = hash(cell1);
  if (rnd1 > 0.955 && dir.y > -0.03) {
    vec2 sp = f1 - (vec2(hash(cell1 + 1.3), hash(cell1 + 5.7)) - 0.5) * 0.52;
    float d = length(sp);
    float twinkle = 0.52 + 0.48 * sin(uTime * (1.8 + rnd1 * 4.8) + rnd1 * 64.0);
    float core = smoothstep(0.16, 0.0, d);
    float crossGlint = (exp(-abs(sp.y) * 26.0) * exp(-abs(sp.x) * 6.0)
                      + exp(-abs(sp.x) * 26.0) * exp(-abs(sp.y) * 6.0)) * 0.38;
    float star = (core + crossGlint * step(0.982, rnd1)) * twinkle * smoothstep(-0.02, 0.14, dir.y);
    vec3 tint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.92, 0.78), hash(cell1 + 9.1));
    col += tint * star * 0.98;
  }

  vec2 starUV2 = vec2(az * 78.0, el * 140.0);
  vec2 cell2 = floor(starUV2);
  vec2 f2 = fract(starUV2) - 0.5;
  float rnd2 = hash(cell2 + 41.7);
  if (rnd2 > 0.974 && dir.y > 0.02) {
    float d2 = length(f2);
    float tw2 = 0.48 + 0.52 * sin(uTime * 3.1 + rnd2 * 90.0);
    col += vec3(0.86, 0.93, 1.0) * smoothstep(0.15, 0.0, d2) * tw2 * 0.52;
  }

  // 6. 远景丝绒雪峰与梦幻童话城堡剪影（自然延伸至下半球冰湖暗底，彻底消除地平线硬切线）
  if (dir.y < 0.24) {
    float ridgeFar = 0.032 + 0.040 * fbm(vec2(az * 3.8 + 1.2, 2.0)) + 0.016 * sin(az * 6.0 + 0.7);
    float ridgeNear = 0.015 + 0.024 * fbm(vec2(az * 7.2 - 3.4, 5.1));

    // 远景童话城堡剪影（左后方黄金构图位）
    float castleAngle = az + 1.98;
    castleAngle = mod(castleAngle + 3.14159265, 6.2831853) - 3.14159265;
    float castleH = castleProfile(castleAngle * 1.15) * 1.05 + 0.024;
    float inCastle = smoothstep(castleH + 0.004, castleH - 0.002, dir.y) * smoothstep(-0.02, 0.01, dir.y) * step(abs(castleAngle), 0.24);

    // 城堡背后微弱浪漫星辉柔晕
    float castleAura = exp(-pow(castleAngle * 6.5, 2.0)) * exp(-pow((dir.y - 0.065) * 14.0, 2.0)) * 0.14 * uWake;
    col += mix(uAuroraB, uStarGlow, 0.42) * castleAura;

    float farMask = smoothstep(ridgeFar + 0.006, ridgeFar - 0.004, dir.y);
    float nearMask = smoothstep(ridgeNear + 0.005, ridgeNear - 0.004, dir.y);

    vec3 mountainFarCol = mix(uSkyZenith * 0.52, uSkyHorizon * 0.46, 0.45);
    vec3 mountainNearCol = uSkyZenith * 0.30;

    col = mix(col, mountainFarCol, farMask * 0.80);

    if (inCastle > 0.01) {
      vec3 castleTint = mix(uSkyZenith * 0.34, uSkyHorizon * 0.44, 0.35);
      col = mix(col, castleTint, inCastle * 0.88);
      vec2 winGrid = floor(vec2(castleAngle * 180.0, dir.y * 220.0));
      vec2 winF = fract(vec2(castleAngle * 180.0, dir.y * 220.0)) - 0.5;
      float wRnd = hash(winGrid + 7.3);
      if (wRnd > 0.82 && dir.y > 0.028 && dir.y < castleH - 0.012) {
        float wGlow = smoothstep(0.28, 0.0, length(winF)) * (0.72 + 0.28 * sin(uTime * 2.2 + wRnd * 30.0));
        col += uStarGlow * wGlow * 0.92 * inCastle * uWake;
      }
    }

    col = mix(col, mountainNearCol, nearMask * 0.90);

    // 地平线柔和薄雾，自然融接远山与冰湖暗夜
    float mist = exp(-pow((dir.y + 0.015) * 16.0, 2.0)) * 0.16;
    col += mix(uSkyHorizon, uAuroraA, 0.35) * mist * (0.4 + 0.6 * uWake);
  }

  gl_FragColor = vec4(clamp(col, 0.0, 3.0), 1.0);
}
`;

export const FLOOR_VERTEX = /* glsl */ `
uniform mat4 uReflectMatrix;
varying vec2 vPos;
varying vec3 vWorldPos;
varying vec4 vReflectCoord;
varying vec3 vViewDir;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vPos = worldPos.xz;
  vWorldPos = worldPos.xyz;
  vReflectCoord = uReflectMatrix * worldPos;
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const FLOOR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vPos;
varying vec3 vWorldPos;
varying vec4 vReflectCoord;
varying vec3 vViewDir;

uniform float uTime;
uniform vec3 uFloorGlow;
uniform vec3 uAccent;
uniform vec3 uStarCore;
uniform vec3 uSkyHorizon;
uniform float uWake;
uniform float uScatter;
uniform float uRippleTime;
uniform float uBeat;
uniform sampler2D uReflectMap;
uniform float uHasReflection;
uniform vec4 uSplash0;
uniform vec4 uSplash1;
uniform vec4 uSplash2;
uniform vec4 uSplash3;
uniform vec4 uSkim0;
uniform vec4 uSkim1;
uniform vec4 uSkim2;
uniform vec4 uSkim3;
uniform vec3 uStarLightPos;
uniform float uStarLightPower;

// 解析轻盈色散毛细水波：缓出减速扩散（Ease-Out）+ 能量随周长自然守恒衰减 + 单峰丝绸波脊
void evalSplashWave(vec2 p, vec4 sp, inout vec2 gradOut, inout float crestOut, inout float shockOut) {
  float age = sp.z;
  float str = sp.w;
  if (age <= 0.0 || age >= 4.4 || str <= 0.001) return;

  vec2 diff = p - sp.xy;
  float d = length(diff);
  vec2 dir = d > 0.001 ? diff / d : vec2(0.0);
  float ang = d > 0.001 ? atan(diff.y, diff.x) : 0.0;

  // 能量随波圈周长 (2πr) 柔和散开，且初触有 0.07s 丝滑起势，尾段自然隐入黑曜石湖镜
  float birth = smoothstep(0.0, 0.07, age);
  float distDecay = 1.0 / sqrt(1.0 + d * 0.82);
  float env = birth * exp(-age * 0.88) * smoothstep(4.4, 3.2, age) * distDecay * str;

  // 1. 轻触瞬间的细腻珍珠接触微光（克制、清透，绝非刺眼爆炸光环）
  if (age < 0.42) {
    float kissR = 0.84 * (1.0 - exp(-age * 5.2));
    float kq = (d - kissR) / (0.068 + age * 0.075);
    float kissEnv = smoothstep(0.0, 0.04, age) * exp(-age * 6.8) * str;
    shockOut += exp(-(kq * kq)) * kissEnv * 0.34;
    shockOut += exp(-d * d * 9.0) * exp(-age * 7.4) * str * 0.22;
  }

  // 2. 三圈错落丝绸毛细涟漪（指数缓出减速：初展灵动，渐行渐缓，圈间留出澄澈暗湖负空间）
  float r1 = 4.55 * (1.0 - exp(-age * 0.66)) + age * 0.20;
  float w1Sig = 0.145 + age * 0.042;
  float q1 = (d - r1) / w1Sig;
  float e1 = exp(-(q1 * q1));
  float slope1 = (-2.0 * q1 * cos(q1 * 1.45) - 1.45 * sin(q1 * 1.45)) * e1 * env * 0.28;

  float a2 = max(0.0, age - 0.24);
  float r2 = 3.75 * (1.0 - exp(-a2 * 0.60)) + a2 * 0.15;
  float w2Sig = 0.115 + a2 * 0.034;
  float q2 = (d - r2) / w2Sig;
  float env2 = smoothstep(0.0, 0.08, a2) * exp(-a2 * 0.94) * smoothstep(4.1, 3.0, a2) * distDecay * str * 0.62;
  float e2 = exp(-(q2 * q2));
  float slope2 = (-2.0 * q2 * cos(q2 * 1.45) - 1.45 * sin(q2 * 1.45)) * e2 * env2 * 0.23;

  float a3 = max(0.0, age - 0.54);
  float r3 = 2.85 * (1.0 - exp(-a3 * 0.54)) + a3 * 0.11;
  float w3Sig = 0.092 + a3 * 0.026;
  float q3 = (d - r3) / w3Sig;
  float env3 = smoothstep(0.0, 0.09, a3) * exp(-a3 * 1.02) * smoothstep(3.8, 2.7, a3) * distDecay * str * 0.36;
  float e3 = exp(-(q3 * q3));
  float slope3 = (-2.0 * q3 * cos(q3 * 1.45) - 1.45 * sin(q3 * 1.45)) * e3 * env3 * 0.18;

  // 极其温润的周向有机呼吸感，避免机械圆规感与高频锯齿噪点
  float orgMod = 0.91 + 0.06 * cos(ang * 5.0 - age * 1.35) + 0.035 * sin(ang * 9.0 + age * 1.05);

  gradOut += dir * (slope1 + slope2 + slope3) * orgMod;

  // 细如发丝的波脊银金流光：迎向星光与弯月的一侧泛起柔润月华，背光一侧轻隐入幽暗黑镜
  vec2 toStarXZ = normalize(uStarLightPos.xz - p + vec2(0.0001));
  vec2 toMoonXZ = normalize(vec2(0.47, -0.85));
  float starArc = 0.5 + 0.5 * dot(dir, toStarXZ);
  float moonArc = 0.5 + 0.5 * dot(dir, toMoonXZ);
  float dirHighlight = 0.34 + 0.48 * pow(starArc, 1.65) + 0.30 * pow(moonArc, 1.85);
  float caustic = (0.80 + 0.20 * cos(ang * 11.0 - age * 2.4)) * dirHighlight;
  float fine1 = (exp(-(q1 * q1 * 5.6)) * 0.82 + exp(-(q1 * q1 * 1.9)) * 0.18) * env;
  float fine2 = (exp(-(q2 * q2 * 6.0)) * 0.82 + exp(-(q2 * q2 * 2.1)) * 0.18) * env2 * 0.82;
  float fine3 = (exp(-(q3 * q3 * 6.4)) * 0.82 + exp(-(q3 * q3 * 2.3)) * 0.18) * env3 * 0.64;
  crestOut += (fine1 + fine2 + fine3) * caustic;
}

// 计算单段贴水轻掠尾波（仅当星冠真正贴近湖面 0.52 单位内才化出纤细丝带尾纹，绝不凌空画线）
void evalSkimSegment(vec2 p, vec4 a, vec4 b, float fadeWeight, inout vec2 gradOut, inout float wakeOut) {
  float str = min(a.w, b.w) * fadeWeight;
  if (str <= 0.005) return;

  vec2 ab = b.xy - a.xy;
  float len2 = dot(ab, ab);
  if (len2 < 0.0004) return;

  float t = clamp(dot(p - a.xy, ab) / len2, 0.0, 1.0);
  vec2 closest = a.xy + ab * t;
  vec2 diff = p - closest;
  float d = length(diff);
  float h = mix(a.z, b.z, t);
  float heightFactor = smoothstep(0.52, 0.02, h);
  if (heightFactor <= 0.002) return;

  float wCore = exp(-d * d * 24.0) * str * heightFactor;
  float vWaveBand = exp(-d * d * 5.2) * smoothstep(0.03, 0.19, d) * str * heightFactor;
  float vSlope = sin(d * 20.0 - uTime * 7.5 - t * 4.5) * vWaveBand * 0.12;
  vec2 perp = d > 0.001 ? diff / d : vec2(0.0);

  gradOut += perp * vSlope;
  wakeOut += wCore * 0.42 + pow(max(cos(d * 20.0 - uTime * 7.5), 0.0001), 5.0) * vWaveBand * 0.18;
}

void main() {
  float r = length(vPos);
  float angle = r > 0.0001 ? atan(vPos.y, vPos.x) : 0.0;

  // 平滑冰湖径向融合遮罩（在圆盘半径 11.6 处彻底衰减归零，与夜空零接缝）
  float edgeFade = smoothstep(11.6, 3.4, r);
  float pondFade = exp(-r * r * 0.026) * edgeFade;

  // 1. 累加 4 组轻盈毛细水波梯度与高光 + 贴水纤细尾波 + 形态切换/加冕中心缓出细涟漪
  vec2 waveGrad = vec2(0.0);
  float splashCrest = 0.0;
  float impactShock = 0.0;
  evalSplashWave(vPos, uSplash0, waveGrad, splashCrest, impactShock);
  evalSplashWave(vPos, uSplash1, waveGrad, splashCrest, impactShock);
  evalSplashWave(vPos, uSplash2, waveGrad, splashCrest, impactShock);
  evalSplashWave(vPos, uSplash3, waveGrad, splashCrest, impactShock);

  float ripple = 0.0;
  if (uRippleTime > 0.0 && uRippleTime < 4.5) {
    float rt = uRippleTime;
    float rDistDecay = 1.0 / sqrt(1.0 + r * 0.55);
    float rr1 = 6.2 * (1.0 - exp(-rt * 0.62)) + rt * 0.28;
    float rq1 = (r - rr1) / (0.14 + rt * 0.042);
    float re1 = smoothstep(0.0, 0.08, rt) * exp(-rt * 0.78) * smoothstep(4.5, 3.3, rt) * rDistDecay;
    float rw1 = exp(-(rq1 * rq1 * 3.2)) * re1;

    float rt2 = max(0.0, rt - 0.30);
    float rr2 = 4.9 * (1.0 - exp(-rt2 * 0.56)) + rt2 * 0.20;
    float rq2 = (r - rr2) / (0.11 + rt2 * 0.032);
    float re2 = smoothstep(0.0, 0.09, rt2) * exp(-rt2 * 0.85) * smoothstep(4.1, 3.0, rt2) * rDistDecay * 0.56;
    float rw2 = exp(-(rq2 * rq2 * 3.6)) * re2;

    vec2 rDir = r > 0.001 ? vPos / r : vec2(0.0);
    float rSlope = (-rq1 * exp(-(rq1 * rq1)) * re1 * 0.22 - rq2 * exp(-(rq2 * rq2)) * re2 * 0.16);
    waveGrad += rDir * rSlope;
    ripple = (rw1 + rw2) * 0.46;
  }

  float skimWake = 0.0;
  evalSkimSegment(vPos, uSkim0, uSkim1, 1.00, waveGrad, skimWake);
  evalSkimSegment(vPos, uSkim1, uSkim2, 0.64, waveGrad, skimWake);
  evalSkimSegment(vPos, uSkim2, uSkim3, 0.32, waveGrad, skimWake);

  // 星冠临近水面时的清透倒映柔光斑（克制柔和，避免过曝糊成一团）
  float skimCore = 0.0;
  if (uSkim0.w > 0.005) {
    float h0 = max(uSkim0.z, 0.0);
    float dStar = length(vPos - uSkim0.xy);
    float spread = 0.55 + 2.4 / (0.38 + h0);
    skimCore = exp(-dStar * dStar * spread) * uSkim0.w * (0.18 + 0.34 / (0.48 + h0));
  }

  // 2. 丝缎般静谧的静水微澜法线（平静处如黑曜石澄镜，涟漪处仅生柔润丝滑折射）
  vec2 calmGrad = vec2(
    cos(vPos.x * 2.1 + vPos.y * 0.95 + uTime * 0.56) * 0.0085 + sin(r * 3.1 - uTime * 0.78) * 0.006,
    sin(vPos.y * 2.3 - vPos.x * 0.85 - uTime * 0.52) * 0.0085 + cos(r * 2.8 - uTime * 0.72) * 0.006
  );
  vec2 totalGrad = clamp(waveGrad * 0.42 + calmGrad, vec2(-0.34), vec2(0.34));
  vec3 N = normalize(vec3(-totalGrad.x, 1.0, -totalGrad.y));
  vec3 V = normalize(vViewDir);
  float ndotv = max(dot(N, V), 0.0001);
  float fresnel = 0.18 + 0.78 * pow(max(1.0 - ndotv, 0.0001), 3.4);

  // 轻柔珠光波面立体明暗（克制浮雕对比，呈现绸缎液面而非生硬金属波纹）
  float waveRelief = clamp(0.88 + 0.14 * N.y + dot(totalGrad, vec2(-0.14, 0.38)) * 0.38, 0.76, 1.16);

  // 3. 冰湖魔镜实时平面倒影（随丝绸微澜柔和荡漾，清晰剔透绝不撕裂）
  vec3 reflCol = vec3(0.0);
  float reflAlpha = 0.0;
  if (uHasReflection > 0.5 && vReflectCoord.w > 0.001 && pondFade > 0.004) {
    vec2 baseUV = (vReflectCoord.xy / vReflectCoord.w) * 0.5 + 0.5;
    if (baseUV.x >= 0.0 && baseUV.x <= 1.0 && baseUV.y >= 0.0 && baseUV.y <= 1.0) {
      vec2 refractUV = totalGrad * vec2(0.019, 0.025);
      vec2 uv = clamp(baseUV + refractUV, 0.004, 0.996);

      // 保持静水倒影如丝镜般清澈，波峰处仅有微不可察的光学柔焦
      float waveBlurScale = 1.0 + min(length(waveGrad) * 0.48, 0.48);
      vec2 blur = vec2(0.0020, 0.0030) * (0.52 + r * 0.042) * waveBlurScale;
      vec3 s0 = texture2D(uReflectMap, uv).rgb;
      vec3 s1 = texture2D(uReflectMap, clamp(uv + vec2(blur.x, 0.0), 0.003, 0.997)).rgb;
      vec3 s2 = texture2D(uReflectMap, clamp(uv - vec2(blur.x, 0.0), 0.003, 0.997)).rgb;
      vec3 s3 = texture2D(uReflectMap, clamp(uv + vec2(0.0, blur.y), 0.003, 0.997)).rgb;
      vec3 s4 = texture2D(uReflectMap, clamp(uv - vec2(0.0, blur.y), 0.003, 0.997)).rgb;
      vec3 sampled = clamp(s0 * 0.44 + (s1 + s2 + s3 + s4) * 0.14, 0.0, 3.0);

      sampled = max(sampled - uSkyHorizon * 0.18, vec3(0.0));
      sampled = sampled / (vec3(1.0) + sampled * 0.48);

      float mirrorBoost = max(0.58 + 0.46 * uWake, 0.90 + uSkim0.w * 0.16);
      float iceStrength = fresnel * pondFade * mirrorBoost * mix(0.86, 0.45, uScatter) * waveRelief;
      reflCol = sampled * iceStrength;
      reflAlpha = clamp(length(reflCol) * 0.86, 0.0, 0.78);
    }
  }

  // 4. 珠宝级细碎镜面星光（高指数锐利微芒，仅在涟漪细脊上点亮星月碎钻）
  vec3 toStar = uStarLightPos - vWorldPos;
  float starDist2 = max(dot(toStar, toStar), 0.42);
  vec3 LStar = toStar / sqrt(starDist2);
  vec3 HStar = normalize(LStar + V);
  float ndhStar = max(dot(N, HStar), 0.0001);
  float starAtt = uStarLightPower / (1.0 + 0.068 * starDist2);
  float starSpecTight = pow(ndhStar, 196.0) * 1.95 * starAtt;
  float starSpecBroad = pow(ndhStar, 36.0) * 0.24 * starAtt;

  float waveActivity = clamp(length(waveGrad) * 2.6, 0.0, 1.25);
  vec3 starSpecCol = mix(uAccent, uStarCore, 0.76) * (starSpecTight * (0.35 + 1.05 * waveActivity) + starSpecBroad * (0.28 + 0.48 * waveActivity));

  // 右上弯月在细涟漪背脊上洒下的冷银蓝星芒
  vec3 LMoon = normalize(vec3(0.47, 0.23, -0.85));
  vec3 HMoon = normalize(LMoon + V);
  float moonSpec = pow(max(dot(N, HMoon), 0.0001), 120.0) * (0.10 + 0.54 * waveActivity) * pondFade;
  vec3 moonSpecCol = vec3(0.72, 0.88, 1.0) * moonSpec;

  // 5. 深邃夜湖黑曜石液面基底（在 NormalBlending 下保留静谧暗部反差，边缘零接缝）
  vec3 waterDepthCol = (uSkyHorizon * 0.075 + vec3(0.006, 0.013, 0.032)) * (0.72 + 0.28 * waveRelief);
  float waterBaseAlpha = pondFade * (0.30 + 0.30 * fresnel);

  // 6. 湖心冰晶雪花魔法阵（第 0 秒完全隐去，直到星冠轻点湖心后由内向外优雅绽放）
  float stageWake = smoothstep(0.04, 0.52, uWake);
  float coreGlow = exp(-r * r * 0.11) * mix(0.16, 0.07, uScatter) * stageWake;
  float outerHalo = exp(-r * r * 0.048) * 0.07 * stageWake;
  float wakeReveal = smoothstep(0.0, 0.32, uWake * 1.45 - r * 0.06) * stageWake;

  float a1 = angle + uTime * 0.11;
  float a2 = angle - uTime * 0.08;
  float petalRadius = 3.6 + 0.28 * cos(a1 * 12.0);
  float mandala = smoothstep(0.052, 0.0, abs(r - petalRadius)) * 0.56;
  float innerStar = smoothstep(0.044, 0.0, abs(r - (2.42 + 0.18 * cos(a2 * 6.0)))) * 0.44;
  float innerHex = smoothstep(0.036, 0.0, abs(r - (1.42 + 0.10 * cos(a1 * 6.0)))) * 0.34;

  float ring1 = smoothstep(0.046, 0.0, abs(r - 4.05)) * (0.45 + 0.55 * sin(a1 * 24.0));
  float ring2 = smoothstep(0.038, 0.0, abs(r - 5.45)) * (0.35 + 0.65 * cos(a2 * 36.0));
  float ring3 = smoothstep(0.032, 0.0, abs(r - 7.35)) * (0.28 + 0.24 * sin(angle * 12.0 + uTime * 0.45));

  float spokes = pow(max(abs(cos(a1 * 6.0)), 0.0001), 44.0) * smoothstep(1.3, 2.5, r) * smoothstep(5.6, 3.8, r) * 0.30;
  // 非周期微扰冰晶星屑，且仅随魔法阵苏醒渐显，确保第一、二幕黑曜石湖镜澄澈无网格噪点
  float sx = vPos.x + sin(vPos.y * 1.7 + 0.6) * 0.42;
  float sy = vPos.y + cos(vPos.x * 1.9 - 0.4) * 0.42;
  float frostSparkle = pow(max(0.0001, sin(sx * 5.6 + uTime * 0.72) * cos(sy * 5.3 - uTime * 0.61)), 12.0)
                     * exp(-r * 0.16) * 0.46 * stageWake;
  float diamondGlint = pow(max(0.0001, cos((sx + sy) * 8.1 - uTime * 1.05) * sin((sx - sy) * 7.8 + uTime * 0.88)), 15.0)
                     * exp(-r * 0.18) * 0.50 * stageWake;

  float stageFade = 1.0 - uScatter * 0.48;
  float pattern = (mandala + innerStar + innerHex + ring1 * 0.46 + ring2 * 0.28 + ring3 * 0.85 + spokes) * stageFade * wakeReveal;

  vec3 stageCol = uFloorGlow * (coreGlow + outerHalo + pattern * 0.62);
  stageCol += mix(uFloorGlow, uAccent, 0.52) * (frostSparkle + mandala * 0.26 * stageFade * wakeReveal);
  stageCol += uStarCore * diamondGlint;
  stageCol *= (1.0 + uBeat * 0.24);

  // 7. 丝绸纤细波脊微光、轻触珍珠微芒与贴水银丝（以光学折射和迎光月华弧为主，绝不平涂厚重霓虹圈）
  float fresnelCrest = 0.52 + 0.48 * fresnel;
  vec3 waterMagicCol = mix(uFloorGlow, vec3(0.78, 0.94, 1.0), 0.56) * (splashCrest * 0.42 * fresnelCrest + ripple * 0.42);
  waterMagicCol += mix(uAccent, uStarCore, 0.74) * (splashCrest * 0.32 * fresnelCrest + skimWake * 0.52 + skimCore * 0.44 + ripple * 0.36);
  waterMagicCol += vec3(1.0, 0.97, 0.92) * impactShock * 0.62;
  waterMagicCol += starSpecCol + moonSpecCol;

  vec3 totalCol = clamp(waterDepthCol + reflCol + (stageCol + waterMagicCol) * edgeFade, 0.0, 1.95);
  float lightAlpha = (coreGlow + outerHalo + pattern * 0.55 + (ripple + splashCrest * 0.58) * 0.52 + impactShock * 0.50 + (skimWake + skimCore) * 0.46 + frostSparkle + length(starSpecCol + moonSpecCol) * 0.48) * edgeFade;
  float alpha = clamp(max(waterBaseAlpha, reflAlpha) + lightAlpha * 0.72, 0.0, 0.94) * edgeFade;
  gl_FragColor = vec4(totalCol, alpha);
}
`;

export const TREE_VERTEX = /* glsl */ `
attribute vec3 aBurstPos;
attribute vec3 aCastlePos;
attribute vec3 aCrownPos;
attribute vec4 aMeta;      // x: size, y: phase, z: kind, w: height01
attribute float aColorMix;

uniform float uTime;
uniform float uPixelRatio;
uniform float uWTree;
uniform float uWGalaxy;
uniform float uWCastle;
uniform float uWCrown;
uniform float uTransitionSwirl;
uniform float uWake;
uniform float uWakeFront;
uniform float uBeat;
uniform vec3 uTreeInner;
uniform vec3 uTreeOuter;
uniform vec3 uLight;
uniform vec3 uAccent;
uniform vec3 uStarCore;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vFlash;

mat2 rot2(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float size = aMeta.x;
  float phase = aMeta.y;
  float kind = aMeta.z;
  float h01 = aMeta.w;

  // 四形态平滑加权融合
  vec3 pos = position * uWTree
           + aBurstPos * uWGalaxy
           + aCastlePos * uWCastle
           + aCrownPos * uWCrown;

  // 形态变幻期间的星尘旋涡扭转
  float swirlAmt = uTransitionSwirl * (1.55 + h01 * 1.25 + fract(phase * 3.1) * 0.4);
  pos.xz = rot2(swirlAmt) * pos.xz;
  pos.xz *= 1.0 + uTransitionSwirl * 0.12 * sin(h01 * 3.14159 + phase * 6.283);

  // 微风呼吸（城堡态极致稳健锐利，树态轻摇，星河态漂浮）
  float floatScale = mix(0.018, 0.13, uWGalaxy) * (1.0 - uWCastle * 0.55) + uWCrown * 0.025;
  pos.x += sin(uTime * 1.15 + phase * 6.283 + h01 * 4.0) * floatScale;
  pos.y += cos(uTime * 0.95 + phase * 6.283) * (floatScale * 0.8);

  // 迪士尼开局自下而上螺旋织梦觉醒波（第 0 秒完全隐匿归零，随星冠掠过旋入绽放）
  float wakeWave = smoothstep(0.0, 0.22, uWakeFront - h01 * 1.02 + fract(phase * 5.1) * 0.05);
  float wfDelta = (uWakeFront - h01 * 1.02) * 9.0;
  float waveFlash = exp(-(wfDelta * wfDelta)) * step(0.01, uWakeFront) * step(uWakeFront, 1.32);

  // 粒子诞生瞬间沿星冠方向优雅旋入定格
  float birthSwirl = (1.0 - wakeWave) * 1.55 * step(0.002, wakeWave);
  pos.xz = rot2(birthSwirl) * pos.xz;
  float bloomExpand = mix(0.68, 1.0, wakeWave) + waveFlash * 0.085;
  pos.xz *= bloomExpand;
  pos.y -= (1.0 - wakeWave) * 0.46;

  // 音乐律动微膨胀
  float beatPush = uBeat * (0.036 + kind * 0.075) * wakeWave;
  pos.xz *= (1.0 + beatPush);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float twinkle = 0.54 + 0.46 * sin(uTime * (2.2 + fract(phase * 3.7) * 4.0) + phase * 31.4);
  float sharpGlint = pow(max(0.0001, sin(uTime * (4.4 + fract(phase * 7.1) * 4.8) + phase * 57.0)), 6.0);
  float bright = wakeWave;

  // 克制中心与顶部叠加密度，保留清晰树枝裙摆/城堡尖塔轮廓与浓醇珠宝色泽
  float topDensityAtten = mix(1.0, 0.48, smoothstep(0.38, 0.98, h01) * (1.0 - uWCastle * 0.35));

  vec3 baseCol = mix(uTreeInner, uTreeOuter, clamp(aColorMix * 0.86 + h01 * 0.18, 0.0, 1.0));
  if (kind > 0.72) {
    baseCol = mix(uLight, uAccent, step(0.52, fract(phase * 7.3)));
    if (uWCastle > 0.45 && kind > 0.94) {
      baseCol = mix(baseCol, uStarCore, 0.6);
    }
    baseCol *= (0.95 + sharpGlint * 0.42 + uBeat * 0.32) * mix(1.0, 0.72, h01 * uWTree);
  } else if (kind > 0.42) {
    baseCol = mix(baseCol, uLight, 0.18 * twinkle + uWCastle * 0.12) * 0.42 * topDensityAtten;
  } else {
    baseCol *= 0.28 * topDensityAtten;
  }

  baseCol = mix(baseCol, uStarCore * 1.25, waveFlash * 0.82);

  vColor = clamp(baseCol * (0.76 + 0.32 * twinkle) * bright, 0.0, 2.2);
  vSparkle = clamp(kind + waveFlash * 0.52, 0.0, 1.0);
  vFlash = waveFlash + sharpGlint * step(0.76, kind) * 0.42;

  float baseAlpha = kind > 0.72 ? 0.74 : (kind > 0.42 ? 0.21 : 0.14);
  // 城堡与圣冠形态架构偏空灵，提升清晰度勾勒璀璨尖塔与宫墙建筑轮廓
  float formBoost = 1.0 + uWGalaxy * 0.35 + uWCastle * 0.52 + uWCrown * 0.20;
  vAlpha = baseAlpha * wakeWave * formBoost * (1.0 + waveFlash * 0.52);

  float ptSize = size * uPixelRatio * (0.86 + uBeat * (0.08 + kind * 0.18) + waveFlash * 0.42) * (0.80 + 0.20 * twinkle);
  gl_PointSize = wakeWave > 0.002 ? clamp(ptSize * (11.2 / max(-mvPos.z, 1.8)), 1.15, 22.0) : 0.0;
}
`;

export const TREE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vFlash;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float soft = exp(-d * d * 20.0);
  float core = smoothstep(0.16, 0.0, d);
  float crossStar = 0.0;
  if (vSparkle > 0.72) {
    float ax = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 6.5);
    float ay = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 6.5);
    vec2 duv = mat2(0.7071, -0.7071, 0.7071, 0.7071) * uv;
    float diag = (exp(-abs(duv.y) * 38.0) * exp(-abs(duv.x) * 9.5)
                + exp(-abs(duv.x) * 38.0) * exp(-abs(duv.y) * 9.5)) * 0.34;
    crossStar = (ax + ay) * 0.48 + diag;
  }

  float lum = soft * 0.62 + core * 0.50 + crossStar;
  vec3 col = clamp(vColor * lum + vec3(1.0, 0.98, 0.92) * core * (vSparkle * 0.18 + vFlash * 0.24), 0.0, 2.2);
  float alpha = clamp(lum * vAlpha, 0.0, 0.95);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * 真 3D 立体丝绸流光魔法缎带着色器（安全 pow 防 NaN，通透薄纱金边质感）
 */
export const SILK_RIBBON_VERTEX = /* glsl */ `
varying vec2 vUv;
varying float vFresnel;

uniform float uTime;
uniform float uWTree;

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(uv.x * 24.0 - uTime * 2.4) * 0.03;
  pos += normal * wave;
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vec3 viewNormal = normalize(normalMatrix * normal);
  vec3 viewDir = normalize(-mvPos.xyz);
  float ndv = clamp(abs(dot(viewNormal, viewDir)), 0.0, 0.9999);
  vFresnel = pow(max(1.0 - ndv, 0.0001), 1.6);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const SILK_RIBBON_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying float vFresnel;

uniform float uTime;
uniform float uWakeFront;
uniform float uVisibility;
uniform float uBeat;
uniform vec3 uRibbonA;
uniform vec3 uRibbonB;
uniform vec3 uStarCore;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  if (uVisibility <= 0.01) discard;

  float edge = clamp(1.0 - abs(vUv.y - 0.5) * 2.0, 0.0, 1.0);
  float silkBody = pow(max(edge, 0.0001), 1.45);
  float goldTrim = smoothstep(0.16, 0.05, abs(abs(vUv.y - 0.5) - 0.39)) * 0.72;

  float flow1 = pow(max(0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * 3.0), 0.0001), 3.0);
  float flow2 = pow(max(0.5 + 0.5 * sin(vUv.x * 11.0 + uTime * 1.4), 0.0001), 2.0);
  vec2 gCell = floor(vec2(vUv.x * 160.0 - uTime * 4.2, vUv.y * 8.0));
  float glitter = step(0.93, hash2(gCell)) * (0.5 + 0.5 * sin(uTime * 11.0 + hash2(gCell + 3.1) * 40.0));

  float wakeReveal = smoothstep(0.0, 0.15, uWakeFront - vUv.x * 1.02);
  float hd = (uWakeFront - vUv.x * 1.02) * 14.0;
  float headGlow = exp(-(hd * hd)) * step(0.01, uWakeFront) * step(uWakeFront, 1.24);
  float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.92, vUv.x);

  vec3 col = mix(uRibbonB, uRibbonA, flow1 * 0.70 + vFresnel * 0.30);
  col += uStarCore * (goldTrim * (0.38 + 0.38 * flow2) + glitter * 0.95 + headGlow * 1.35);
  col *= (0.42 + flow1 * 0.36 + uBeat * 0.18 + headGlow * 0.55);

  float alpha = (silkBody * 0.15 + goldTrim * 0.28 + glitter * 0.42 + headGlow * 0.36) * endFade * wakeReveal * uVisibility;
  gl_FragColor = vec4(clamp(col, 0.0, 1.8), clamp(alpha, 0.0, 0.72));
}
`;

/**
 * 星冠体积神光幕（安全 atan/pow 彻底杜绝 NaN，克制圣辉不遮挡树身）
 */
export const GODRAY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GODRAY_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform vec3 uStarCore;
uniform vec3 uStarGlow;
uniform vec3 uAuroraA;
uniform float uWake;
uniform float uPulse;
uniform float uBeat;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float a = r > 0.0005 ? atan(p.y, p.x) : 0.0;
  float rays1 = pow(max(0.5 + 0.5 * sin(a * 10.0 + uTime * 0.16), 0.0001), 4.0);
  float rays2 = pow(max(0.5 + 0.5 * cos(a * 16.0 - uTime * 0.12 + 1.2), 0.0001), 5.0);
  float rays3 = pow(max(0.5 + 0.5 * sin(a * 6.0 + uTime * 0.08), 0.0001), 3.0);

  float rayPattern = rays1 * 0.48 + rays2 * 0.32 + rays3 * 0.26;
  float radial = smoothstep(1.0, 0.12, r) * smoothstep(0.03, 0.26, r);
  float coreMist = exp(-r * r * 7.5) * 0.24;

  float energy = smoothstep(0.20, 1.0, uWake) * (1.0 + uPulse * 0.55 + uBeat * 0.18);
  vec3 col = mix(uAuroraA, uStarGlow, smoothstep(0.95, 0.20, r));
  col = mix(col, uStarCore, coreMist * 1.1);

  float alpha = clamp((rayPattern * radial * 0.17 + coreMist * 0.16) * energy, 0.0, 0.34);
  gl_FragColor = vec4(clamp(col * (0.68 + rayPattern * 0.38), 0.0, 1.5), alpha);
}
`;

export const RIBBON_VERTEX = /* glsl */ `
attribute vec3 aBurstPos;
attribute vec3 aCastlePos;
attribute vec3 aCrownPos;
attribute vec3 aRibbonMeta;

uniform float uTime;
uniform float uPixelRatio;
uniform float uWTree;
uniform float uWGalaxy;
uniform float uWCastle;
uniform float uWCrown;
uniform float uTransitionSwirl;
uniform float uWakeFront;
uniform float uBeat;
uniform vec3 uRibbonA;
uniform vec3 uRibbonB;

varying vec3 vColor;
varying float vAlpha;

mat2 rot2(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float t = aRibbonMeta.x;
  float size = aRibbonMeta.y;
  float phase = aRibbonMeta.z;

  vec3 pos = position * uWTree
           + aBurstPos * uWGalaxy
           + aCastlePos * uWCastle
           + aCrownPos * uWCrown;

  pos.xz = rot2(uTransitionSwirl * (1.7 + t * 1.1)) * pos.xz;

  float pulse = pow(max(0.5 + 0.5 * sin(t * 24.0 - uTime * 2.8 + phase), 0.0001), 3.0);
  float wakeWave = smoothstep(0.0, 0.20, uWakeFront - t * 1.02);
  float td = (uWakeFront - t * 1.02) * 11.0;
  float tipFlash = exp(-(td * td)) * step(0.01, uWakeFront) * step(uWakeFront, 1.25);

  pos.y += sin(uTime * 1.6 + t * 14.0 + phase) * 0.028;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  vec3 col = mix(uRibbonB, uRibbonA, pulse * 0.75 + 0.25);
  col = mix(col, vec3(1.0, 0.97, 0.86), tipFlash * 0.75);
  float topAtten = mix(1.0, 0.54, smoothstep(0.45, 1.0, t) * uWTree);
  vColor = clamp(col * (0.46 + pulse * 0.58 + uBeat * 0.26 + tipFlash * 0.8) * topAtten * wakeWave, 0.0, 1.9);
  vAlpha = (0.22 + 0.28 * pulse + tipFlash * 0.38) * wakeWave * (1.0 + uWGalaxy * 0.25);

  float pt = size * uPixelRatio * (0.66 + pulse * 0.38 + uBeat * 0.14 + tipFlash * 0.45);
  gl_PointSize = wakeWave > 0.002 ? clamp(pt * (10.5 / max(-mvPos.z, 1.6)), 1.2, 20.0) : 0.0;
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
  float glow = exp(-d * d * 15.0);
  float core = smoothstep(0.17, 0.0, d);
  gl_FragColor = vec4(clamp(vColor * (glow + core * 0.52), 0.0, 1.8), clamp((glow + core * 0.35) * vAlpha, 0.0, 0.92));
}
`;

export const FIREFLY_VERTEX = /* glsl */ `
attribute vec4 aFly;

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

  float progress = fract(phase + uTime * speed * 0.055);
  float y = -3.7 + progress * 8.9;
  float coneFit = mix(1.0, 0.26, progress);
  float r = mix(radius * (0.58 + 0.68 * coneFit), radius * 2.05, uScatter)
          + sin(uTime * 1.4 + phase * 18.0) * 0.28;
  float ang = baseAngle + uTime * (0.30 + speed * 0.22) + progress * 4.0;

  vec3 pos = vec3(cos(ang) * r, y + sin(uTime * 2.1 + phase * 12.0) * 0.15, sin(ang) * r);
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float lifeFade = smoothstep(0.0, 0.14, progress) * (1.0 - smoothstep(0.76, 1.0, progress));
  float twinkle = 0.45 + 0.55 * sin(uTime * (3.6 + speed * 2.6) + phase * 42.0);
  vColor = clamp(mix(uLight, uAccent, step(0.62, fract(phase * 11.3))) * (1.05 + uBeat * 0.35), 0.0, 1.8);
  vAlpha = lifeFade * twinkle * (0.28 + 0.72 * uWake) * 0.80;

  float pt = (3.2 + fract(phase * 5.7) * 3.4) * uPixelRatio * (0.85 + 0.32 * twinkle + uBeat * 0.18);
  gl_PointSize = clamp(pt * (12.0 / max(-mvPos.z, 1.6)), 1.4, 22.0);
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
  float halo = exp(-d * d * 12.0);
  float core = smoothstep(0.16, 0.0, d);
  gl_FragColor = vec4(vColor * (halo * 0.65 + core * 0.80), clamp((halo + core * 0.45) * vAlpha, 0.0, 0.95));
}
`;

/**
 * 精致六角冰晶雪花 + 奶油焦外光学散景
 */
export const SNOW_VERTEX = /* glsl */ `
attribute vec4 aSnow;

uniform float uTime;
uniform float uPixelRatio;
uniform float uBeat;
uniform vec3 uSnowColor;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vRot;

void main() {
  float size = aSnow.x;
  float speed = aSnow.y;
  float phase = aSnow.z;
  float kind = aSnow.w;

  vec3 pos = position;
  float spanY = 22.0;
  pos.y = mod(pos.y - uTime * speed - 4.0, spanY) - 4.0;
  pos.x += sin(uTime * 0.46 + phase * 6.283 + pos.y * 0.35) * (0.58 + kind * 0.45);
  pos.z += cos(uTime * 0.38 + phase * 6.283 + pos.y * 0.28) * (0.58 + kind * 0.45);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float depthFade = smoothstep(-34.0, -4.5, mvPos.z);
  float edgeFade = smoothstep(-4.0, -1.0, pos.y) * smoothstep(18.0, 13.0, pos.y);
  vColor = mix(uSnowColor, uAccent, step(0.75, kind) * 0.30);
  vKind = kind;
  vRot = uTime * (0.55 + fract(phase * 5.3) * 0.85) * (phase > 0.5 ? 1.0 : -1.0) + phase * 6.283;

  float baseA = kind > 0.75 ? 0.13 : (kind > 0.25 ? 0.64 : 0.45);
  vAlpha = baseA * depthFade * edgeFade * (1.0 + uBeat * 0.14);

  float boost = kind > 0.75 ? 2.55 : (kind > 0.25 ? 1.75 : 1.0);
  float pt = size * uPixelRatio * boost;
  gl_PointSize = clamp(pt * (14.5 / max(-mvPos.z, 1.6)), 1.4, 48.0);
}
`;

export const SNOW_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vRot;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float shape = 0.0;
  if (vKind > 0.75) {
    float disc = smoothstep(0.5, 0.34, d);
    float rim = smoothstep(0.27, 0.42, d) * smoothstep(0.5, 0.40, d);
    shape = disc * 0.52 + rim * 0.58;
  } else if (vKind > 0.25) {
    float s = sin(vRot), c = cos(vRot);
    vec2 p = mat2(c, -s, s, c) * uv;
    float a = d > 0.0005 ? atan(p.y, p.x) : 0.0;
    float sector = abs(mod(a + 0.5235987, 1.0471975) - 0.5235987);
    vec2 q = vec2(cos(sector), sin(sector)) * d;

    float arm = smoothstep(0.036, 0.008, q.y) * smoothstep(0.46, 0.06, q.x);
    float b1 = smoothstep(0.028, 0.007, abs(q.y - (q.x - 0.16) * 0.85)) * step(0.14, q.x) * step(q.x, 0.34);
    float b2 = smoothstep(0.024, 0.006, abs(q.y - (q.x - 0.27) * 0.85)) * step(0.25, q.x) * step(q.x, 0.41);
    float centerCrystal = smoothstep(0.11, 0.02, d);
    float softGlow = exp(-d * d * 18.0) * 0.24;
    shape = clamp(max(max(arm, max(b1, b2)), centerCrystal) + softGlow, 0.0, 1.0);
  } else {
    shape = exp(-d * d * 13.0);
  }

  gl_FragColor = vec4(vColor, clamp(shape * vAlpha, 0.0, 0.92));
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

  float rot = uTime * 0.15;
  float s = sin(rot), c = cos(rot);
  vec2 pr = mat2(c, -s, s, c) * p;
  vec2 pd = mat2(0.7071, -0.7071, 0.7071, 0.7071) * pr;

  float raysMain = exp(-abs(pr.y) * 30.0) * exp(-abs(pr.x) * 2.8)
                 + exp(-abs(pr.x) * 30.0) * exp(-abs(pr.y) * 2.8);
  float raysDiag = (exp(-abs(pd.y) * 36.0) * exp(-abs(pd.x) * 4.8)
                 +  exp(-abs(pd.x) * 36.0) * exp(-abs(pd.y) * 4.8)) * 0.42;
  float anamorphic = exp(-abs(p.y) * 36.0) * exp(-abs(p.x) * 1.45) * 0.52;

  float ring = exp(-pow((r - 0.34) * 18.0, 2.0)) * 0.16;
  vec3 prism = vec3(
    exp(-pow((r - 0.36) * 20.0, 2.0)),
    exp(-pow((r - 0.34) * 20.0, 2.0)),
    exp(-pow((r - 0.32) * 20.0, 2.0))
  ) * 0.12;

  float core = exp(-r * r * 26.0);
  float halo = exp(-r * r * 6.5) * 0.26;

  float boost = (0.32 + 0.68 * uWake) * (1.0 + uPulse * 0.55 + uBeat * 0.20);
  float lum = (core * 0.88 + halo + ring + (raysMain + raysDiag + anamorphic) * 0.54) * boost;

  vec3 col = mix(uStarGlow, uStarCore, clamp(core * 1.05 + raysMain * 0.32, 0.0, 1.0));
  col = clamp(col * min(lum, 1.25) + prism * min(boost, 1.4), 0.0, 1.8);
  float alpha = clamp(lum * smoothstep(1.0, 0.18, r), 0.0, 0.88);
  gl_FragColor = vec4(col, alpha);
}
`;

export const GOLD_DUST_VERTEX = /* glsl */ `
attribute vec3 aVel;
attribute vec3 aDustMeta;

uniform float uBurstAge;
uniform float uPixelRatio;
uniform vec3 uStarCore;
uniform vec3 uStarGlow;

varying vec3 vColor;
varying float vAlpha;
varying float vSeed;

void main() {
  float age = uBurstAge - aDustMeta.y;
  if (uBurstAge < 0.0 || age < 0.0 || age > 4.8) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    vSeed = 0.0;
    return;
  }

  float life = age / 4.8;
  vec3 pos = position;
  float swirl = age * (1.25 + aDustMeta.z * 1.65);
  float cs = cos(swirl), sn = sin(swirl);
  vec2 horiz = aVel.xz * (1.0 - exp(-age * 1.35)) * 1.5;
  pos.x += horiz.x * cs - horiz.y * sn;
  pos.z += horiz.x * sn + horiz.y * cs;
  pos.y += aVel.y * age - 0.82 * age * age;

  if (pos.y < -3.85) {
    float over = -3.85 - pos.y;
    pos.y = -3.85 + over * 0.18;
    pos.xz *= 1.0 + over * 0.18;
  }

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float twinkle = 0.52 + 0.48 * sin(age * 15.0 + aDustMeta.z * 40.0);
  vColor = clamp(mix(uStarGlow, uStarCore, 0.45 + 0.40 * twinkle) * 1.25, 0.0, 2.0);
  vAlpha = smoothstep(0.0, 0.07, life) * (1.0 - smoothstep(0.62, 1.0, life)) * twinkle;
  vSeed = aDustMeta.z;

  gl_PointSize = clamp(aDustMeta.x * uPixelRatio * (1.0 - life * 0.32) * (14.0 / max(-mvPos.z, 1.6)), 1.4, 28.0);
}
`;

export const GOLD_DUST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSeed;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float g = exp(-d * d * 15.0);
  float star = 0.0;
  if (vSeed > 0.65) {
    star = (exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 6.5)
          + exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 6.5)) * 0.42;
  }
  float lum = g + star;
  gl_FragColor = vec4(clamp(vColor * lum, 0.0, 2.0), clamp(lum * vAlpha, 0.0, 0.95));
}
`;

export const FIREWORK_VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
attribute float aSparkle;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

void main() {
  if (aAlpha <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    vSparkle = 0.0;
    return;
  }
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vColor = clamp(aColor, 0.0, 2.4);
  vAlpha = clamp(aAlpha, 0.0, 1.0);
  vSparkle = aSparkle;
  gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / max(-mvPos.z, 2.2)), 1.5, 36.0);
}
`;

export const FIREWORK_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float halo = exp(-d * d * 12.0);
  float core = smoothstep(0.18, 0.0, d);
  float glint = 0.0;
  if (vSparkle > 0.5) {
    glint = (exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 5.5)
           + exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 5.5)) * 0.48;
  }

  vec3 col = clamp(vColor * (halo * 0.85 + glint) + vec3(1.0, 0.98, 0.92) * core * 0.78, 0.0, 2.5);
  float alpha = clamp((halo + core * 0.5 + glint * 0.65) * vAlpha, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

export const PIXIE_TRAIL_VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  if (aAlpha <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    return;
  }
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vColor = clamp(aColor, 0.0, 2.2);
  vAlpha = clamp(aAlpha, 0.0, 1.0);
  gl_PointSize = clamp(aSize * uPixelRatio * (14.5 / max(-mvPos.z, 1.6)), 1.4, 34.0);
}
`;

export const PIXIE_TRAIL_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float glow = exp(-d * d * 15.0);
  float core = smoothstep(0.18, 0.0, d);
  float crossStar = (exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 6.5)
                   + exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 6.5)) * 0.32;
  vec3 col = clamp(vColor * (glow + crossStar) + vec3(1.0, 0.99, 0.94) * core * 0.65, 0.0, 2.2);
  gl_FragColor = vec4(col, clamp((glow + core * 0.45 + crossStar * 0.45) * vAlpha, 0.0, 0.95));
}
`;

export const LANTERN_VERTEX = /* glsl */ `
attribute vec4 aLantern;

uniform float uTime;
uniform float uPixelRatio;
uniform float uWake;

varying float vAlpha;
varying float vFlicker;

void main() {
  float ang = aLantern.x + uTime * (0.018 + aLantern.z * 0.012);
  float rad = aLantern.y;
  float prog = fract(aLantern.w + uTime * aLantern.z * 0.014);
  float y = -2.8 + prog * 18.5;
  float swayX = sin(uTime * 0.65 + aLantern.w * 20.0) * 0.45;
  float swayZ = cos(uTime * 0.52 + aLantern.w * 17.0) * 0.45;

  vec3 pos = vec3(cos(ang) * rad + swayX, y, sin(ang) * rad + swayZ);
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float life = smoothstep(0.0, 0.14, prog) * (1.0 - smoothstep(0.75, 1.0, prog));
  vFlicker = 0.84 + 0.16 * sin(uTime * (4.2 + aLantern.z * 3.0) + aLantern.w * 50.0);
  vAlpha = life * smoothstep(0.25, 1.0, uWake) * 0.70;

  float baseSz = 10.5 + fract(aLantern.w * 9.3) * 8.5;
  gl_PointSize = clamp(baseSz * uPixelRatio * (18.0 / max(-mvPos.z, 3.0)), 3.0, 30.0);
}
`;

export const LANTERN_FRAGMENT = /* glsl */ `
precision highp float;
varying float vAlpha;
varying float vFlicker;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  vec2 p = vec2(uv.x * 1.45, uv.y * 1.15);
  float d = length(p);
  if (d > 0.55) discard;

  float body = smoothstep(0.26, 0.12, length(vec2(p.x * 1.1, p.y - 0.02)));
  float flame = smoothstep(0.14, 0.0, length(p - vec2(0.0, 0.08)));
  float halo = exp(-d * d * 8.5) * 0.44;

  vec3 outerCol = vec3(1.0, 0.62, 0.24);
  vec3 innerCol = vec3(1.0, 0.92, 0.68);
  vec3 col = clamp((outerCol * (halo + body * 0.66) + innerCol * (flame * 1.05 + body * 0.22)) * vFlicker, 0.0, 2.0);

  float alpha = clamp((halo + body * 0.82 + flame * 0.55) * vAlpha, 0.0, 0.90);
  gl_FragColor = vec4(col, alpha);
}
`;

export const CINEMATIC_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDreaminess: { value: 0.22 },
    uVignette: { value: 0.34 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDreaminess;
    uniform float uVignette;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist2 = dot(centered, centered);

      vec2 caOffset = centered * dist2 * 0.0036;
      float r = texture2D(tDiffuse, clamp(vUv + caOffset, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - caOffset, 0.001, 0.999)).b;
      vec3 col = clamp(vec3(r, g, b), 0.0, 4.0);

      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 velvetShadow = vec3(0.006, 0.012, 0.032) * smoothstep(0.20, 0.0, lum);
      vec3 pearlLift = col * (1.0 + uDreaminess * 0.10 * smoothstep(0.50, 1.35, lum));
      col = pearlLift + velvetShadow;

      float vig = 1.0 - dist2 * uVignette * 1.12;
      col *= clamp(vig, 0.64, 1.0);

      float grain = (rand(vUv * 1200.0 + fract(uTime * 13.7)) - 0.5) * 0.010;
      col += vec3(grain);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

// ==================== 轻盈薄纱露珠水花微冠 & 纤细回弹露柱着色器（克制通透的玻璃微雕） ====================
export const SPLASH_CROWN_VERTEX = /* glsl */ `
uniform float uAge;
uniform float uDuration;
uniform float uScale;
uniform float uDirAngle;
uniform float uSymmetric;
uniform float uInnerJet;
uniform float uSeed;

varying vec2 vUv;
varying float vProg;
varying float vProng;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  float y = clamp(uv.y, 0.0, 1.0);
  float theta = uv.x * 6.2831853;

  float effAge = uInnerJet > 0.5 ? max(uAge - 0.055, 0.0) : max(uAge, 0.0);
  float prog = clamp(effAge / max(uDuration, 0.01), 0.0, 1.0);
  vProg = prog;

  float dirAlign = cos(theta - uDirAngle);
  float forwardFactor = mix(0.72 + 0.40 * max(dirAlign, -0.35), 1.0, uSymmetric);

  // 柔和优美的花瓣波浪缘（轻盈如铃兰与莲露薄纱，避免生硬尖刺锯齿）
  float symProng = 0.42 * cos(theta * 12.0 + uSeed * 0.5) + 0.16 * sin(theta * 24.0 - prog * 2.0);
  float asymProng = 0.36 * sin(theta * 9.0 + uSeed)
                  + 0.18 * sin(theta * 15.0 - uSeed * 1.4 + prog * 1.8);
  float prong = mix(asymProng, symProng, uSymmetric);
  vProng = prong;

  vec3 displaced;
  vec3 localN;

  if (uInnerJet > 0.5) {
    // 内层纤细回弹露珠微柱（克制如高帧率摄影中一滴晨露轻吻湖面后的细丝回弹）
    float jRise = pow(max(sin(min(prog * 1.08, 1.0) * 3.14159265), 0.0001), 0.72);
    float waist = 1.0 - 0.56 * sin(y * 3.14159265);
    float bud = 1.0 + 0.48 * pow(max(y, 0.0001), 2.8) * (0.4 + 0.6 * prog);
    float rad = (0.045 + prog * 0.065) * uScale * waist * bud;
    float h = y * (0.86 * uScale) * jRise * (1.0 + 0.08 * prong * y);
    float lean = (1.0 - uSymmetric) * 0.14 * y * prog * uScale;

    displaced = vec3(
      cos(theta) * rad + cos(uDirAngle) * lean,
      max(h, 0.0),
      sin(theta) * rad + sin(uDirAngle) * lean
    );
    localN = normalize(vec3(cos(theta), 0.28 - y * 0.32, sin(theta)));
  } else {
    // 外层低矮优雅的透明水花薄纱花冠（缓出轻展 -> 柔润外卷 -> 化作微雾消融）
    float risePhase = clamp(prog * 1.10, 0.0, 1.0);
    float rise = pow(max(sin(risePhase * 3.14159265), 0.0001), 0.72);
    float easeRad = 1.0 - exp(-prog * 3.0);

    float rBase = (0.14 + easeRad * 0.66) * uScale;
    float flare = (0.14 + 0.52 * easeRad) * pow(max(y, 0.0001), 1.48) * uScale;
    float dirRadius = mix(0.84 + 0.28 * dirAlign, 1.0, uSymmetric);
    float rad = rBase + flare * dirRadius + prong * 0.06 * y * y * uScale;

    float prongTall = 1.0 + prong * 0.22 * pow(max(y, 0.0001), 1.4);
    float h = y * (0.70 * uScale) * rise * prongTall * forwardFactor;
    h -= pow(max(y, 0.0001), 2.8) * prog * prog * 0.20 * uScale;

    float sweep = (1.0 - uSymmetric) * max(dirAlign, 0.0) * y * easeRad * 0.34 * uScale;
    displaced = vec3(
      cos(theta) * rad + cos(uDirAngle) * sweep,
      max(h, 0.0),
      sin(theta) * rad + sin(uDirAngle) * sweep
    );
    localN = normalize(vec3(cos(theta), 0.44 - y * 0.52, sin(theta)));
  }

  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * localN);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const SPLASH_CROWN_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uAge;
uniform float uInnerJet;
uniform float uSeed;
uniform vec3 uColorIce;
uniform vec3 uColorGold;
uniform vec3 uStarCore;

varying vec2 vUv;
varying float vProg;
varying float vProng;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  if (vProg <= 0.001 || vProg >= 0.995) discard;

  float theta = vUv.x * 6.2831853;
  float y = vUv.y;

  // 极细的丝纱水纹与自然蕾丝化消融
  float stretch = 0.55 + 0.45 * sin(theta * 22.0 + uSeed * 2.1 + sin(y * 8.0 - uAge * 6.0) * 0.85);
  float droplets = 0.5 + 0.5 * cos(theta * 32.0 - uSeed * 1.3) * sin(y * 18.0 - uAge * 9.0);
  float breakLine = smoothstep(0.24, 0.94, vProg) * (0.45 + 0.55 * y);
  float sheetMask = smoothstep(breakLine - 0.18, breakLine + 0.24, stretch * 0.66 + droplets * 0.44);
  if (sheetMask <= 0.015) discard;

  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.6);

  // 底部如无形般融入湖面，仅在冠缘勾勒一缕极纤细的月白香槟高光线
  float baseSoft = smoothstep(0.0, 0.18, y);
  float topSoft = smoothstep(1.0, 0.84, y);
  float dyTop = 1.0 - y;
  float rimSpark = exp(-(dyTop * dyTop) * 38.0) * (0.55 + 0.45 * max(vProng, 0.0));
  float baseGold = exp(-y * 4.2) * (1.0 - vProg * 0.72);

  float envFade = smoothstep(0.0, 0.10, vProg) * pow(max(1.0 - vProg, 0.0001), 1.85);

  vec3 liquidCol = mix(uColorIce, vec3(0.95, 0.98, 1.0), fresnel * 0.76 + stretch * 0.16);
  liquidCol = mix(liquidCol, uColorGold, baseGold * 0.52);
  liquidCol += uStarCore * (rimSpark * 0.58 + fresnel * droplets * 0.22);

  float density = (0.08 + 0.48 * fresnel) * (0.52 + 0.48 * stretch) * baseSoft * topSoft;
  float jetBoost = uInnerJet > 0.5 ? 1.12 : 1.0;
  float alpha = clamp((density + rimSpark * 0.34) * sheetMask * envFade * jetBoost, 0.0, 0.40);
  gl_FragColor = vec4(clamp(liquidCol * (0.62 + rimSpark * 0.38 + baseGold * 0.20), 0.0, 1.25), alpha);
}
`;

// ==================== 轻盈晶莹晨露水珠、纤细水丝与薄纱微雾粒子着色器 ====================
export const WATER_DROP_VERTEX = /* glsl */ `
attribute vec3 aVel;
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
attribute float aKind;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying vec2 vDir;
varying float vStretch;

void main() {
  if (aAlpha <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    vKind = 0.0;
    vDir = vec2(0.0, 1.0);
    vStretch = 1.0;
    return;
  }

  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;

  // 将世界空间飞行速度投影到屏幕 2D，让微水珠呈现修长灵动的细露形态
  vec2 screenVel = (viewMatrix * vec4(aVel, 0.0)).xy;
  float svLen = length(screenVel);
  vDir = svLen > 0.001 ? screenVel / svLen : vec2(0.0, 1.0);
  float spd = length(aVel);
  vStretch = aKind < 0.5 ? clamp(1.0 + spd * 0.22, 1.0, 2.15) : 1.0;

  vColor = clamp(aColor, 0.0, 1.8);
  vAlpha = clamp(aAlpha, 0.0, 1.0);
  vKind = aKind;

  float depthScale = 14.5 / max(-mvPos.z, 1.5);
  float maxPx = aKind > 0.5 && aKind < 1.5 ? 24.0 : 12.0;
  gl_PointSize = clamp(aSize * uPixelRatio * depthScale, 1.4, maxPx);
}
`;

export const WATER_DROP_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying vec2 vDir;
varying float vStretch;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  uv.y = -uv.y;

  if (vKind < 0.5) {
    // 0: 剔透晶莹的微露水珠（细腻玻璃反光点 + 轻盈冷月缘光）
    vec2 perp = vec2(-vDir.y, vDir.x);
    float along = dot(uv, vDir);
    float across = dot(uv, perp) * vStretch;
    float d2 = along * along + across * across;
    if (d2 > 0.24) discard;

    float body = exp(-d2 * 18.5);
    float spec = exp(-((along - 0.08) * (along - 0.08) * 110.0 + (across + 0.05) * (across + 0.05) * 110.0));
    float rim = smoothstep(0.24, 0.08, d2) * smoothstep(0.02, 0.14, d2);
    vec3 col = clamp(vColor * (body * 0.80 + rim * 0.42) + vec3(1.0, 0.99, 0.96) * spec * 1.15, 0.0, 1.68);
    gl_FragColor = vec4(col, clamp((body * 0.68 + spec * 0.62 + rim * 0.26) * vAlpha, 0.0, 0.78));
  } else if (vKind < 1.5) {
    // 1: 极轻薄的冷月湖面微雾（若隐若现，绝不成团遮挡倒影）
    float d = length(uv);
    if (d > 0.5) discard;
    float cloud = exp(-d * d * 8.0) * smoothstep(0.5, 0.14, d);
    gl_FragColor = vec4(clamp(vColor * 0.78, 0.0, 1.15), clamp(cloud * 0.14 * vAlpha, 0.0, 0.22));
  } else {
    // 2: 细腻珠宝星芒微闪
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 28.0);
    float cross = (exp(-abs(uv.y) * 38.0) * exp(-abs(uv.x) * 7.5)
                 + exp(-abs(uv.x) * 38.0) * exp(-abs(uv.y) * 7.5)) * 0.42;
    vec3 col = clamp(vColor * (core + cross) + vec3(1.0, 0.98, 0.94) * core * 0.65, 0.0, 1.75);
    gl_FragColor = vec4(col, clamp((core + cross * 0.52) * vAlpha, 0.0, 0.80));
  }
}
`;
