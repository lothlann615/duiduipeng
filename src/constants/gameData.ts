import { EggDefinition, GameConfig, MultiplierOption, WheelSlice } from '../types/game';

export const EGG_DEFINITIONS: EggDefinition[] = [
  {
    id: 'golden-crown',
    name: '鎏金皇冠蛋',
    shortName: '皇冠蛋',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF3C7',
    accentColor: '#B45309',
    bgTint: 'rgba(245, 158, 11, 0.14)',
  },
  {
    id: 'sakura-blossom',
    name: '樱花粉韵蛋',
    shortName: '樱花蛋',
    primaryColor: '#EC4899',
    secondaryColor: '#FCE7F3',
    accentColor: '#9D174D',
    bgTint: 'rgba(236, 72, 153, 0.14)',
  },
  {
    id: 'ocean-wave',
    name: '碧海波纹蛋',
    shortName: '碧海蛋',
    primaryColor: '#06B6D4',
    secondaryColor: '#CFFAFE',
    accentColor: '#0E7490',
    bgTint: 'rgba(6, 182, 212, 0.14)',
  },
  {
    id: 'emerald-clover',
    name: '翡翠幸运草蛋',
    shortName: '四叶草蛋',
    primaryColor: '#10B981',
    secondaryColor: '#D1FAE5',
    accentColor: '#047857',
    bgTint: 'rgba(16, 185, 129, 0.14)',
  },
  {
    id: 'crimson-flame',
    name: '赤焰菱纹蛋',
    shortName: '赤焰蛋',
    primaryColor: '#EF4444',
    secondaryColor: '#FEE2E2',
    accentColor: '#991B1B',
    bgTint: 'rgba(239, 68, 68, 0.14)',
  },
  {
    id: 'indigo-moon',
    name: '星月夜空蛋',
    shortName: '星月蛋',
    primaryColor: '#6366F1',
    secondaryColor: '#E0E7FF',
    accentColor: '#3730A3',
    bgTint: 'rgba(99, 102, 241, 0.14)',
  },
  {
    id: 'amber-sun',
    name: '琥珀骄阳蛋',
    shortName: '骄阳蛋',
    primaryColor: '#F97316',
    secondaryColor: '#FFEDD5',
    accentColor: '#9A3412',
    bgTint: 'rgba(249, 115, 22, 0.14)',
  },
  {
    id: 'violet-gem',
    name: '紫晶棱镜蛋',
    shortName: '紫晶蛋',
    primaryColor: '#A855F7',
    secondaryColor: '#F3E8FF',
    accentColor: '#6B21A8',
    bgTint: 'rgba(168, 85, 247, 0.14)',
  },
  {
    id: 'pearl-bamboo',
    name: '青瓷竹韵蛋',
    shortName: '青瓷蛋',
    primaryColor: '#14B8A6',
    secondaryColor: '#CCFBF1',
    accentColor: '#115E59',
    bgTint: 'rgba(20, 184, 166, 0.14)',
  },
];

export const EGG_MAP = Object.fromEntries(
  EGG_DEFINITIONS.map((egg) => [egg.id, egg])
) as Record<EggDefinition['id'], EggDefinition>;

export const MULTIPLIER_OPTIONS: MultiplierOption[] = ['fill', 10, 30, 50];

// 3x3 board winning lines: 3 rows, 3 cols, 2 diagonals
export const WINNING_LINES: [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const WHEEL_SLICE_COLORS: { color: string; textColor: string }[] = [
  { color: '#1E293B', textColor: '#F8FAFC' },
  { color: '#1D4ED8', textColor: '#EFF6FF' },
  { color: '#0F766E', textColor: '#F0FDFA' },
  { color: '#7E22CE', textColor: '#FAF5FF' },
  { color: '#047857', textColor: '#ECFDF5' },
  { color: '#334155', textColor: '#F8FAFC' },
  { color: '#D97706', textColor: '#FFFBEB' },
  { color: '#BE123C', textColor: '#FFF1F2' },
  { color: '#4338CA', textColor: '#EEF2FF' },
  { color: '#0369A1', textColor: '#F0F9FF' },
];

export function formatWheelSliceLabels(
  bonusDrops: number,
  chests: { blue: number; purple: number; gold: number }
): { label: string; shortLabel: string } {
  const parts: string[] = [];
  const shortParts: string[] = [];

  if (bonusDrops > 0) {
    parts.push(`投入次数 +${bonusDrops}`);
    shortParts.push(`+${bonusDrops}次`);
  }
  if (chests.blue > 0) {
    parts.push(`蓝色宝箱 ×${chests.blue}`);
    shortParts.push(`蓝×${chests.blue}`);
  }
  if (chests.purple > 0) {
    parts.push(`紫色宝箱 ×${chests.purple}`);
    shortParts.push(`紫×${chests.purple}`);
  }
  if (chests.gold > 0) {
    parts.push(`金色宝箱 ×${chests.gold}`);
    shortParts.push(`金×${chests.gold}`);
  }

  if (parts.length === 0) {
    return { label: '空奖（无奖励）', shortLabel: '无奖励' };
  }

  if (parts.length === 1) {
    if (bonusDrops > 0) return { label: `投入次数 +${bonusDrops}`, shortLabel: `次数 +${bonusDrops}` };
    if (chests.blue > 0) return { label: `蓝色宝箱 ×${chests.blue}`, shortLabel: `蓝宝箱 ×${chests.blue}` };
    if (chests.purple > 0) return { label: `紫色宝箱 ×${chests.purple}`, shortLabel: `紫宝箱 ×${chests.purple}` };
    if (chests.gold > 0) return { label: `金色宝箱 ×${chests.gold}`, shortLabel: `金宝箱 ×${chests.gold}` };
  }

  return {
    label: parts.join(' · '),
    shortLabel: shortParts.join('·'),
  };
}

export const WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'drops-1',
    label: '投入次数 +1',
    shortLabel: '次数 +1',
    bonusDrops: 1,
    chests: { blue: 0, purple: 0, gold: 0 },
    weight: 26,
    color: '#1E293B',
    textColor: '#F8FAFC',
  },
  {
    id: 'blue-chest',
    label: '蓝色宝箱 ×1',
    shortLabel: '蓝宝箱 ×1',
    bonusDrops: 0,
    chests: { blue: 1, purple: 0, gold: 0 },
    weight: 24,
    color: '#1D4ED8',
    textColor: '#EFF6FF',
  },
  {
    id: 'drops-2',
    label: '投入次数 +2',
    shortLabel: '次数 +2',
    bonusDrops: 2,
    chests: { blue: 0, purple: 0, gold: 0 },
    weight: 18,
    color: '#0F766E',
    textColor: '#F0FDFA',
  },
  {
    id: 'purple-chest',
    label: '紫色宝箱 ×1',
    shortLabel: '紫宝箱 ×1',
    bonusDrops: 0,
    chests: { blue: 0, purple: 1, gold: 0 },
    weight: 14,
    color: '#7E22CE',
    textColor: '#FAF5FF',
  },
  {
    id: 'drops-3',
    label: '投入次数 +3',
    shortLabel: '次数 +3',
    bonusDrops: 3,
    chests: { blue: 0, purple: 0, gold: 0 },
    weight: 9,
    color: '#047857',
    textColor: '#ECFDF5',
  },
  {
    id: 'combo-2-blue',
    label: '投入次数 +2 · 蓝色宝箱 ×1',
    shortLabel: '+2次·蓝×1',
    bonusDrops: 2,
    chests: { blue: 1, purple: 0, gold: 0 },
    weight: 6,
    color: '#334155',
    textColor: '#F8FAFC',
  },
  {
    id: 'gold-chest',
    label: '金色宝箱 ×1',
    shortLabel: '金宝箱 ×1',
    bonusDrops: 0,
    chests: { blue: 0, purple: 0, gold: 1 },
    weight: 3,
    color: '#D97706',
    textColor: '#FFFBEB',
  },
];

export const DEFAULT_CONFIG: GameConfig = {
  pairBonus: 1,
  lineBonus: 2,
  fullClearBonus: 3,
  allNineBonus: 5,
  luckyEggBonus: 1,
  watchProbability: 6,
  luckyEggAssistRate: 5,
  lineAssistRate: 18,
  fullClearAssistRate: 15,
  allNineAssistRate: 6,
  wheelSlices: WHEEL_SLICES,
};

export const INITIAL_COINS = 1000;
