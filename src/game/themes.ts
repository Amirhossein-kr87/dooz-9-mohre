import { BoardThemeId, PiecePaletteId, PieceShapeId } from './types';

export interface BoardThemeDef {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  acoustic: 'wood' | 'tile' | 'felt';
  frameOuter: string;
  frameRim: string;
  frameHighlight: string;
  boardTop: string;
  boardBottom: string;
  inlayBorder: string;
  grooveShadow: string;
  grooveLight: string;
  lineStroke: string;
  nodeFill: string;
  nodeRim: string;
  coordFill: string;
  grainColor: string;
  millGlow: string;
  millStroke: string;
  accentDot: string;
}

export interface PieceSkinColors {
  faceLight: string;
  faceMid: string;
  faceDark: string;
  rimTop: string;
  rimBottom: string;
  ringOuter: string;
  ringInner: string;
  specular: string;
  centerDot: string;
}

export interface PiecePaletteDef {
  id: PiecePaletteId;
  name: string;
  whiteName: string;
  blackName: string;
  W: PieceSkinColors;
  B: PieceSkinColors;
}

export interface PieceShapeDef {
  id: PieceShapeId;
  name: string;
  hint: string;
}

export const BOARD_THEMES: readonly BoardThemeDef[] = [
  {
    id: 'walnut',
    name: 'چوب گردو',
    subtitle: 'گرم و کلاسیک',
    acoustic: 'wood',
    frameOuter: '#271A11',
    frameRim: '#412D1E',
    frameHighlight: 'rgba(255,235,205,0.14)',
    boardTop: '#5E412B',
    boardBottom: '#432B1A',
    inlayBorder: '#9A724B',
    grooveShadow: '#1F130B',
    grooveLight: '#856143',
    lineStroke: '#2B1B11',
    nodeFill: '#3B2719',
    nodeRim: '#997553',
    coordFill: 'rgba(238, 222, 198, 0.58)',
    grainColor: 'rgba(24, 13, 6, 0.16)',
    millGlow: '#F4B94B',
    millStroke: '#D99A3B',
    accentDot: '#C99034',
  },
  {
    id: 'oak',
    name: 'چوب بلوط',
    subtitle: 'روشن و آفتابی',
    acoustic: 'wood',
    frameOuter: '#84603E',
    frameRim: '#A88057',
    frameHighlight: 'rgba(255,250,240,0.52)',
    boardTop: '#E5CDA9',
    boardBottom: '#CCA97C',
    inlayBorder: '#946C45',
    grooveShadow: '#8B6642',
    grooveLight: '#F7E7CE',
    lineStroke: '#573D25',
    nodeFill: '#B68F64',
    nodeRim: '#624429',
    coordFill: 'rgba(62, 42, 24, 0.68)',
    grainColor: 'rgba(110, 74, 40, 0.12)',
    millGlow: '#E89B22',
    millStroke: '#C97D12',
    accentDot: '#C99034',
  },
  {
    id: 'turquoise',
    name: 'فیروزه‌ای کاشان',
    subtitle: 'کاشی ایرانی و برنج',
    acoustic: 'tile',
    frameOuter: '#0F252E',
    frameRim: '#1E4351',
    frameHighlight: 'rgba(176,232,238,0.22)',
    boardTop: '#165363',
    boardBottom: '#0E3642',
    inlayBorder: '#D4AF5A',
    grooveShadow: '#071E26',
    grooveLight: '#49A5B2',
    lineStroke: '#0A2730',
    nodeFill: '#113A46',
    nodeRim: '#DFBA63',
    coordFill: 'rgba(229, 212, 165, 0.72)',
    grainColor: 'rgba(128, 224, 228, 0.08)',
    millGlow: '#FFD166',
    millStroke: '#E4B14A',
    accentDot: '#269DA8',
  },
  {
    id: 'emerald',
    name: 'مخمل زمردی',
    subtitle: 'سبز مجلسی و ماهون',
    acoustic: 'felt',
    frameOuter: '#351D13',
    frameRim: '#583220',
    frameHighlight: 'rgba(255,214,170,0.22)',
    boardTop: '#1D5C43',
    boardBottom: '#123D2C',
    inlayBorder: '#C8A45D',
    grooveShadow: '#0B241A',
    grooveLight: '#3C8C6B',
    lineStroke: '#0E2D20',
    nodeFill: '#133F2D',
    nodeRim: '#C9A258',
    coordFill: 'rgba(232, 224, 200, 0.65)',
    grainColor: 'rgba(255, 255, 255, 0.04)',
    millGlow: '#F6C453',
    millStroke: '#D8A236',
    accentDot: '#1F7A54',
  },
  {
    id: 'marble',
    name: 'مرمر سرمه‌ای',
    subtitle: 'سنگی و مدرن',
    acoustic: 'tile',
    frameOuter: '#141B29',
    frameRim: '#28354E',
    frameHighlight: 'rgba(210,224,250,0.2)',
    boardTop: '#243147',
    boardBottom: '#182233',
    inlayBorder: '#9EB3D1',
    grooveShadow: '#0E141F',
    grooveLight: '#5C7396',
    lineStroke: '#101826',
    nodeFill: '#1A2436',
    nodeRim: '#B9CBE3',
    coordFill: 'rgba(208, 220, 240, 0.64)',
    grainColor: 'rgba(180, 200, 232, 0.09)',
    millGlow: '#F5C96B',
    millStroke: '#D9A741',
    accentDot: '#4E6E9E',
  },
];

export const PIECE_PALETTES: readonly PiecePaletteDef[] = [
  {
    id: 'classic',
    name: 'عاجی و آبنوس',
    whiteName: 'عاجی',
    blackName: 'آبنوس',
    W: {
      faceLight: '#FFFDF8',
      faceMid: '#F1E9D7',
      faceDark: '#D2C5AA',
      rimTop: '#EDE3CE',
      rimBottom: '#B0A084',
      ringOuter: '#C9B99F',
      ringInner: '#D8CEB8',
      specular: 'rgba(255,255,255,0.88)',
      centerDot: '#8C6E52',
    },
    B: {
      faceLight: '#49413B',
      faceMid: '#241F1C',
      faceDark: '#120F0D',
      rimTop: '#B5936E',
      rimBottom: '#5E4834',
      ringOuter: '#78614B',
      ringInner: '#564536',
      specular: 'rgba(242,211,173,0.52)',
      centerDot: '#E8C59A',
    },
  },
  {
    id: 'ruby',
    name: 'صدف و یاقوت',
    whiteName: 'صدفی',
    blackName: 'یاقوتی',
    W: {
      faceLight: '#FFF9F5',
      faceMid: '#F6E8E0',
      faceDark: '#DCC2B6',
      rimTop: '#F0DFD6',
      rimBottom: '#B9988A',
      ringOuter: '#CEADA0',
      ringInner: '#DFC5BA',
      specular: 'rgba(255,255,255,0.9)',
      centerDot: '#9B3F46',
    },
    B: {
      faceLight: '#B83446',
      faceMid: '#7D1927',
      faceDark: '#470B14',
      rimTop: '#E59A8B',
      rimBottom: '#6E1824',
      ringOuter: '#D96F7B',
      ringInner: '#A13A47',
      specular: 'rgba(255,215,210,0.62)',
      centerDot: '#FFE1D6',
    },
  },
  {
    id: 'lapis',
    name: 'کهربا و لاجورد',
    whiteName: 'کهربایی',
    blackName: 'لاجوردی',
    W: {
      faceLight: '#FFF4CE',
      faceMid: '#E9B955',
      faceDark: '#B37A1E',
      rimTop: '#F5D37F',
      rimBottom: '#8C5B12',
      ringOuter: '#C68D2C',
      ringInner: '#DEAA45',
      specular: 'rgba(255,250,224,0.85)',
      centerDot: '#5C3A08',
    },
    B: {
      faceLight: '#2E62A8',
      faceMid: '#193C72',
      faceDark: '#0D2144',
      rimTop: '#D9C082',
      rimBottom: '#163564',
      ringOuter: '#7EA8E0',
      ringInner: '#4F7CB8',
      specular: 'rgba(218,236,255,0.6)',
      centerDot: '#F6DF9C',
    },
  },
  {
    id: 'jade',
    name: 'نقره و یشم',
    whiteName: 'نقره‌ای',
    blackName: 'یشمی',
    W: {
      faceLight: '#FFFFFF',
      faceMid: '#E1E6ED',
      faceDark: '#B1BAC7',
      rimTop: '#ECEFF4',
      rimBottom: '#7E8A9B',
      ringOuter: '#A4B0C0',
      ringInner: '#C3CCD8',
      specular: 'rgba(255,255,255,0.92)',
      centerDot: '#335E52',
    },
    B: {
      faceLight: '#2C8C71',
      faceMid: '#175B48',
      faceDark: '#0B3228',
      rimTop: '#9CD9C1',
      rimBottom: '#134A3B',
      ringOuter: '#5BC2A3',
      ringInner: '#368C72',
      specular: 'rgba(215,255,240,0.58)',
      centerDot: '#DCFFF0',
    },
  },
];

export const PIECE_SHAPES: readonly PieceShapeDef[] = [
  { id: 'lathe', name: 'خراطی‌شده', hint: 'گرد کلاسیک' },
  { id: 'octagon', name: 'هشت‌ضلعی', hint: 'تراش‌خورده' },
  { id: 'diamond', name: 'لوزی', hint: 'تاج‌دار' },
  { id: 'star', name: 'شمسه', hint: 'هندسی ایرانی' },
];

export function getBoardTheme(id: BoardThemeId): BoardThemeDef {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}

export function getPiecePalette(id: PiecePaletteId): PiecePaletteDef {
  return PIECE_PALETTES.find((p) => p.id === id) ?? PIECE_PALETTES[0];
}

export function getPieceShape(id: PieceShapeId): PieceShapeDef {
  return PIECE_SHAPES.find((s) => s.id === id) ?? PIECE_SHAPES[0];
}

/** Regular octagon polygon points centered at (0, 0) */
export function getOctagonPoints(radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 8) + i * (Math.PI / 4);
    pts.push(`${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** 8-point Persian geometric Shamsa star polygon centered at (0, 0) */
export function getStarPoints(outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + i * (Math.PI / 8);
    pts.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** Faceted rounded-feel diamond polygon centered at (0, 0) */
export function getDiamondPoints(radius: number): string {
  const r = radius;
  const side = r * 0.96;
  return `0,${(-r).toFixed(2)} ${side.toFixed(2)},0 0,${r.toFixed(2)} ${(-side).toFixed(2)},0`;
}
