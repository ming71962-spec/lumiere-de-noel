import * as THREE from 'three';

/**
 * 6 套高定圣诞配色预设 + 4 主色（tree / light / accent / sky）智能推导系统
 */
export const THEME_PRESETS = {
  champagne: {
    id: 'champagne',
    name: '香槟星耀',
    en: 'Champagne Gold',
    swatches: ['#e0b96e', '#fff0c2', '#f4b8c8', '#040818'],
    base: {
      tree: '#cfa35c',
      light: '#fff0c4',
      accent: '#f5b8c8',
      sky: '#040818',
    },
    override: {
      skyZenith: '#020512',
      skyHorizon: '#0d1b3b',
      treeInner: '#6b471b',
      treeOuter: '#f2cf84',
      ribbonA: '#fff4cf',
      ribbonB: '#f2b86d',
      starCore: '#fff9e6',
      starGlow: '#ffd478',
      auroraA: '#1d56a2',
      auroraB: '#5c469c',
      snow: '#f4f8ff',
      uiAccent: '#f2d398',
    },
  },
  rosegold: {
    id: 'rosegold',
    name: '玫瑰流金',
    en: 'Rose Gold',
    swatches: ['#e598a8', '#ffe4d6', '#f7d58b', '#100712'],
    base: {
      tree: '#d87f95',
      light: '#ffe4d6',
      accent: '#f8d288',
      sky: '#0e0611',
    },
    override: {
      treeInner: '#6c2942',
      treeOuter: '#f7bac7',
      ribbonA: '#fff0e6',
      ribbonB: '#f6c982',
      starCore: '#fff5f7',
      starGlow: '#ffb7c8',
      auroraA: '#54214b',
      auroraB: '#a15a68',
      snow: '#fff3f6',
      uiAccent: '#f6b8c6',
    },
  },
  nordic: {
    id: 'nordic',
    name: '北境松林',
    en: 'Nordic Pine',
    swatches: ['#2e8b66', '#ffe399', '#e85d5d', '#040d0c'],
    base: {
      tree: '#287e5c',
      light: '#ffe299',
      accent: '#e8575a',
      sky: '#040d0c',
    },
    override: {
      treeInner: '#0c3b2c',
      treeOuter: '#6ee0a8',
      ribbonA: '#fff0bc',
      ribbonB: '#f2b150',
      starCore: '#fff8de',
      starGlow: '#ffd068',
      auroraA: '#135a4b',
      auroraB: '#339d82',
      snow: '#eefbf6',
      uiAccent: '#86e2b8',
    },
  },
  aurora: {
    id: 'aurora',
    name: '极光霜雪',
    en: 'Aurora Frost',
    swatches: ['#63b7e8', '#e2f7ff', '#a892ff', '#030816'],
    base: {
      tree: '#5aaee2',
      light: '#e4f7ff',
      accent: '#b49cff',
      sky: '#030816',
    },
    override: {
      treeInner: '#143c69',
      treeOuter: '#b4e8ff',
      ribbonA: '#f2fbff',
      ribbonB: '#86d6ff',
      starCore: '#ffffff',
      starGlow: '#9ce2ff',
      auroraA: '#125e7a',
      auroraB: '#493c9c',
      snow: '#f2f9ff',
      uiAccent: '#9fdcff',
    },
  },
  midnight: {
    id: 'midnight',
    name: '午夜星梦',
    en: 'Midnight Dream',
    swatches: ['#8c72e8', '#f5d6ff', '#62e0e8', '#060516'],
    base: {
      tree: '#846be2',
      light: '#f4d9ff',
      accent: '#63e3eb',
      sky: '#060516',
    },
    override: {
      treeInner: '#2c1e66',
      treeOuter: '#cbb8ff',
      ribbonA: '#ffecff',
      ribbonB: '#7be8f0',
      starCore: '#fff5ff',
      starGlow: '#d7a8ff',
      auroraA: '#3d227d',
      auroraB: '#1d6988',
      snow: '#f5f2ff',
      uiAccent: '#cbb6ff',
    },
  },
  velvet: {
    id: 'velvet',
    name: '绯红绒暖',
    en: 'Velvet Noel',
    swatches: ['#c93b4b', '#ffe6b0', '#f5c064', '#120508'],
    base: {
      tree: '#c43747',
      light: '#ffe4ad',
      accent: '#f5be5b',
      sky: '#110508',
    },
    override: {
      treeInner: '#59101c',
      treeOuter: '#f27882',
      ribbonA: '#fff1c9',
      ribbonB: '#f2b757',
      starCore: '#fff8e3',
      starGlow: '#ffcb6b',
      auroraA: '#5c1425',
      auroraB: '#8f472c',
      snow: '#fff5f2',
      uiAccent: '#f5b884',
    },
  },
  disneyRoyal: {
    id: 'disneyRoyal',
    name: '星梦蓝堡',
    en: 'Enchanted Blue',
    swatches: ['#63a8ff', '#fff0c8', '#ff9ec8', '#040a1f'],
    base: {
      tree: '#66a4f8',
      light: '#fff1c9',
      accent: '#ff9fc9',
      sky: '#040a1f',
    },
    override: {
      treeInner: '#17377d',
      treeOuter: '#b8ddff',
      ribbonA: '#fff6d8',
      ribbonB: '#90c7ff',
      starCore: '#fffdf2',
      starGlow: '#ffd87a',
      auroraA: '#1c57ab',
      auroraB: '#8b4ea8',
      snow: '#f4f8ff',
      uiAccent: '#f5d794',
    },
  },
  fairyPastel: {
    id: 'fairyPastel',
    name: '糖梅仙境',
    en: 'Sugar Plum Dream',
    swatches: ['#d69dff', '#fff1de', '#7ee8f2', '#0a071a'],
    base: {
      tree: '#c88cf5',
      light: '#ffeedc',
      accent: '#7ce5f2',
      sky: '#0a071a',
    },
    override: {
      treeInner: '#472578',
      treeOuter: '#f3cbff',
      ribbonA: '#fff5e6',
      ribbonB: '#8ee8f5',
      starCore: '#fff9fc',
      starGlow: '#f5b8ff',
      auroraA: '#5d2e99',
      auroraB: '#267a9e',
      snow: '#faf4ff',
      uiAccent: '#e6b8ff',
    },
  },
};

export const THEME_ORDER = [
  'champagne',
  'disneyRoyal',
  'rosegold',
  'fairyPastel',
  'nordic',
  'aurora',
  'midnight',
  'velvet',
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function shiftHSL(hex, dh = 0, ds = 0, dl = 0) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  hsl.h = (hsl.h + dh + 1) % 1;
  hsl.s = clamp01(hsl.s + ds);
  hsl.l = clamp01(hsl.l + dl);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return '#' + c.getHexString();
}

function mixHex(a, b, t) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, t);
  return '#' + ca.getHexString();
}

/**
 * 根据 4 个基础色（tree / light / accent / sky）推导整套和谐视觉色板
 */
export function derivePalette(base, override = null) {
  const tree = base.tree || '#cfa35c';
  const light = base.light || '#fff0c4';
  const accent = base.accent || '#f5b8c8';
  const sky = base.sky || '#060914';

  const derived = {
    tree,
    light,
    accent,
    sky,
    skyZenith: shiftHSL(sky, -0.02, 0.05, -0.02),
    skyHorizon: mixHex(sky, tree, 0.22),
    treeInner: shiftHSL(tree, -0.02, 0.08, -0.26),
    treeOuter: mixHex(shiftHSL(tree, 0.02, 0.04, 0.18), light, 0.28),
    ribbonA: mixHex(light, '#ffffff', 0.35),
    ribbonB: mixHex(light, accent, 0.35),
    ornamentA: accent,
    ornamentB: mixHex(light, tree, 0.32),
    ornamentC: shiftHSL(accent, 0.08, 0.06, 0.06),
    starCore: mixHex(light, '#ffffff', 0.65),
    starGlow: mixHex(light, accent, 0.22),
    auroraA: mixHex(sky, tree, 0.34),
    auroraB: mixHex(sky, accent, 0.32),
    floorGlow: mixHex(tree, light, 0.45),
    snow: mixHex('#ffffff', light, 0.14),
    uiAccent: mixHex(light, tree, 0.3),
  };

  if (override) {
    Object.assign(derived, override);
  }
  return derived;
}

export function getPresetPalette(themeId) {
  const preset = THEME_PRESETS[themeId] || THEME_PRESETS.champagne;
  return derivePalette(preset.base, preset.override);
}

/**
 * 将色板同步到 CSS 自定义变量（按钮强调色、标题渐变、微光阴影等）
 */
export function applyPaletteToCSS(palette) {
  const root = document.documentElement.style;
  root.setProperty('--accent', palette.uiAccent);
  root.setProperty('--accent-soft', palette.light);
  root.setProperty('--accent-secondary', palette.accent);
  root.setProperty('--sky-bg', palette.sky);
  root.setProperty('--tree-glow', palette.starGlow);
}

/**
 * 渲染器内颜色集合平滑插值器
 */
export class PaletteAnimator {
  constructor(initialPalette) {
    this.keys = [
      'sky',
      'skyZenith',
      'skyHorizon',
      'treeInner',
      'treeOuter',
      'light',
      'accent',
      'ribbonA',
      'ribbonB',
      'ornamentA',
      'ornamentB',
      'ornamentC',
      'starCore',
      'starGlow',
      'auroraA',
      'auroraB',
      'floorGlow',
      'snow',
    ];
    this.current = {};
    this.target = {};
    for (const k of this.keys) {
      this.current[k] = new THREE.Color(initialPalette[k]);
      this.target[k] = new THREE.Color(initialPalette[k]);
    }
  }

  setTarget(palette) {
    for (const k of this.keys) {
      if (palette[k]) {
        this.target[k].set(palette[k]);
      }
    }
  }

  update(dt) {
    const alpha = 1 - Math.exp(-dt * 2.8);
    let dirty = false;
    for (const k of this.keys) {
      const c = this.current[k];
      const t = this.target[k];
      if (Math.abs(c.r - t.r) + Math.abs(c.g - t.g) + Math.abs(c.b - t.b) > 0.0004) {
        c.lerp(t, alpha);
        dirty = true;
      }
    }
    return dirty;
  }
}
