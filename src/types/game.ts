export type EggId =
  | 'golden-crown'
  | 'sakura-blossom'
  | 'ocean-wave'
  | 'emerald-clover'
  | 'crimson-flame'
  | 'indigo-moon'
  | 'amber-sun'
  | 'violet-gem'
  | 'pearl-bamboo';

export type CellPattern = EggId | 'lucky-watch';

export interface EggDefinition {
  id: EggId;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgTint: string;
}

export type BoardCell = {
  uid: string;
  pattern: CellPattern;
  isNewInRound: boolean;
} | null;

export interface GameConfig {
  pairBonus: number;        // 两消 (相同) 额外获得投入次数
  lineBonus: number;        // 一线 额外获得投入次数
  fullClearBonus: number;   // 全消 额外获得投入次数
  allNineBonus: number;     // 归位 额外获得投入次数
  luckyEggBonus: number;    // 幸运彩蛋 额外获得投入次数
  watchProbability: number; // 幸运怀表出现概率 (%) 0 - 25
  luckyEggAssistRate: number; // 潜规则：幸运彩蛋偏斜辅助概率 (%) -100 - 80（正数提升、负数降低）
  lineAssistRate: number;   // 潜规则：一线辅助概率 (%) 0 - 80
  fullClearAssistRate: number; // 潜规则：全消辅助概率 (%) 0 - 80
  allNineAssistRate: number;   // 潜规则：归位辅助概率 (%) 0 - 80
  wheelSlices: WheelSlice[]; // 幸运怀表转盘奖项与权重配置
}

export interface ChestCounts {
  blue: number;
  purple: number;
  gold: number;
}

export interface WheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  bonusDrops: number;
  chests: ChestCounts;
  weight: number;
  color: string;
  textColor: string;
}

export type GamePhase =
  | 'IDLE'
  | 'DROPPING'
  | 'WATCH_WHEEL'
  | 'LUCKY_EGG'
  | 'ELIMINATING'
  | 'ROUND_SUMMARY';

export type MultiplierOption = 'fill' | 10 | 30 | 50;

export type EliminationType = 'pair' | 'line' | 'full-clear' | 'all-nine';

export interface EliminationStep {
  type: EliminationType;
  cells: number[];
  lines: [number, number, number][];
  lineCount: number;
  pattern?: EggId;
  bonusDrops: number;
  chests: ChestCounts;
}

export interface RunStats {
  baseDrops: number;
  totalDrops: number;
  extraDropsFromLuckyEgg: number;
  extraDropsFromWatch: number;
  extraDropsFromElimination: number;
  roundsPlayed: number;
  pairCount: number;
  lineCount: number;
  fullClearCount: number;
  allNineCount: number;
  luckyEggHits: number;
  watchHits: number;
  chests: ChestCounts;
}

export interface RoundLogEntry {
  id: string;
  roundNumber: number;
  message: string;
  highlights: string[];
  tone: 'neutral' | 'lucky' | 'match' | 'special';
}

export interface ProbabilityModeResult {
  multiplier: MultiplierOption;
  label: string;
  trials: number;
  avgTotalDrops: number;
  avgDurationMs: number;
  pairTriggerRate: number;
  pairAvgCount: number;
  lineTriggerRate: number;
  lineAvgCount: number;
  fullClearTriggerRate: number;
  fullClearAvgCount: number;
  allNineTriggerRate: number;
  allNineAvgCount: number;
  luckyEggAvgCount: number;
  watchAvgCount: number;
  avgBlueChests: number;
  avgPurpleChests: number;
  avgGoldChests: number;
}

export interface EqualSpendStrategyResult {
  budget: number;
  strategyLabel: string;
  multiplier: MultiplierOption;
  repeatCount: number;
  avgBaseCost: number;
  avgTotalDrops: number;
  avgDurationMs: number;
  pairAvgCount: number;
  lineTriggerRate: number;
  lineAvgCount: number;
  fullClearTriggerRate: number;
  fullClearAvgCount: number;
  allNineTriggerRate: number;
  allNineAvgCount: number;
  avgBlueChests: number;
  avgPurpleChests: number;
  avgGoldChests: number;
}

export interface ProbabilityReport {
  trialsPerMode: number;
  durationMs: number;
  carryOverResults: ProbabilityModeResult[];
  emptyStartResults: ProbabilityModeResult[];
  equalSpendResults: EqualSpendStrategyResult[];
}

export type ChestTier = 'blue' | 'purple' | 'gold';

export type EconomyItemKey =
  | 'ticket'
  | 'ticketBox'
  | 'mat'
  | 'ur'
  | 'res'
  | 'eq'
  | 'spd'
  | 'stone';

export interface ChestDropEntry {
  id: string;
  item: EconomyItemKey;
  qty: number;
  probability: number; // percentage 0 - 100
}

export interface ShopPackTier {
  id: string;
  name: string;
  price: number;
  dailyLimit: number;
  diamonds: number;
  eggCoins: number;
}

export interface EconomyConfig {
  eventDays: number;
  signInDaily: number[]; // length 7
  questFreeCoins: number;
  battlePassPrice: number;
  battlePassCoins: number;
  ticketBoxEV: number;
  packs: ShopPackTier[];
  chests: Record<ChestTier, ChestDropEntry[]>;
}

export interface OldSlotBaselineRow {
  id: string;
  name: string;
  oldSpend: number;
  oldTokens: number;
  oldTicket: number;
  oldMat: number;
  oldUr: number;
  oldRes: number;
  oldEq: number;
  oldSpd: number;
  oldStone: number;
  recommendedMode: MultiplierOption;
}

