import {
  CHEST_TIER_META,
  ECONOMY_ITEM_MAP,
  OLD_SLOT_BASELINES,
} from '../constants/economyData';
import {
  ChestDropEntry,
  EconomyConfig,
  GameConfig,
  MultiplierOption,
  OldSlotBaselineRow,
  ProbabilityReport,
  ShopPackTier,
} from '../types/game';

export type EvalScope = 'recommended' | MultiplierOption;

export interface ChestYieldPerCoin {
  blue: number;
  purple: number;
  gold: number;
  totalDrops: number;
}

export interface ChestEVSummary {
  probSum: number;
  ticketDirect: number;
  ticketBox: number;
  ticketTotal: number;
  mat: number;
  ur: number;
  res: number;
  eq: number;
  spd: number;
  stone: number;
}

export interface ModeYieldsSnapshot {
  perCoin: Record<MultiplierOption, ChestYieldPerCoin>;
  emptyNine: { blue: number; purple: number; gold: number; totalDrops: number };
}

export interface TierComparisonRow {
  base: OldSlotBaselineRow;
  mode: MultiplierOption;
  newSpend: number;
  newCoins: number;
  ticketDirect: number;
  ticketBox: number;
  ticketTotal: number;
  mat: number;
  ur: number;
  res: number;
  eq: number;
  spd: number;
  stone: number;
}

export function extractModeYields(report: ProbabilityReport | null): ModeYieldsSnapshot {
  const fallback: Record<MultiplierOption, ChestYieldPerCoin> = {
    fill: { blue: 1.176, purple: 0.193, gold: 0.0207, totalDrops: 2.88 },
    10: { blue: 1.132, purple: 0.217, gold: 0.0288, totalDrops: 2.92 },
    30: { blue: 1.106, purple: 0.231, gold: 0.034, totalDrops: 2.95 },
    50: { blue: 1.101, purple: 0.233, gold: 0.0348, totalDrops: 2.95 },
  };

  let emptyNine = { blue: 5.82, purple: 1.35, gold: 0.082, totalDrops: 19.15 };

  if (!report) {
    return { perCoin: fallback, emptyNine };
  }

  const eq = report.equalSpendResults;
  const pick = (budget: number, mult: MultiplierOption): ChestYieldPerCoin | null => {
    const found = eq.find((r) => r.budget === budget && r.multiplier === mult);
    if (!found || found.avgBaseCost <= 0) return null;
    return {
      blue: found.avgBlueChests / found.avgBaseCost,
      purple: found.avgPurpleChests / found.avgBaseCost,
      gold: found.avgGoldChests / found.avgBaseCost,
      totalDrops: found.avgTotalDrops / found.avgBaseCost,
    };
  };

  const fillRes = pick(50, 'fill') ?? pick(30, 'fill') ?? fallback.fill;
  const x10Res = pick(50, 10) ?? pick(10, 10) ?? fallback[10];
  const x30Res = pick(30, 30) ?? fallback[30];
  const x50Res = pick(50, 50) ?? fallback[50];

  const emptyFill = report.emptyStartResults.find((r) => r.multiplier === 'fill');
  if (emptyFill) {
    emptyNine = {
      blue: emptyFill.avgBlueChests,
      purple: emptyFill.avgPurpleChests,
      gold: emptyFill.avgGoldChests,
      totalDrops: emptyFill.avgTotalDrops,
    };
  }

  return {
    perCoin: {
      fill: fillRes,
      10: x10Res,
      30: x30Res,
      50: x50Res,
    },
    emptyNine,
  };
}

export function computeChestEV(entries: ChestDropEntry[], ticketBoxEV: number): ChestEVSummary {
  const out: ChestEVSummary = {
    probSum: 0,
    ticketDirect: 0,
    ticketBox: 0,
    ticketTotal: 0,
    mat: 0,
    ur: 0,
    res: 0,
    eq: 0,
    spd: 0,
    stone: 0,
  };
  for (const e of entries) {
    const prob = Math.max(0, e.probability);
    const qty = Math.max(0, e.qty);
    out.probSum += prob;
    const p = prob / 100;
    if (e.item === 'ticket') {
      out.ticketDirect += qty * p;
      out.ticketTotal += qty * p;
    } else if (e.item === 'ticketBox') {
      out.ticketBox += qty * p;
      out.ticketTotal += qty * p * ticketBoxEV;
    } else {
      out[e.item] += qty * p;
    }
  }
  return out;
}

export function computeFreeCoinTotals(economy: EconomyConfig) {
  const signInSum = economy.signInDaily.reduce((acc, v) => acc + Math.max(0, v), 0);
  const freePacks = economy.packs.filter((p) => p.price === 0);
  const freeDailyPackTotal = freePacks.reduce(
    (acc, p) => acc + Math.max(0, p.eggCoins) * Math.max(0, p.dailyLimit) * economy.eventDays,
    0
  );
  const totalFreeCoins = signInSum + Math.max(0, economy.questFreeCoins) + freeDailyPackTotal;
  return { signInSum, freeDailyPackTotal, totalFreeCoins };
}

export function computeNineEggExperience(
  economy: EconomyConfig,
  chestEVs: { blue: ChestEVSummary; purple: ChestEVSummary; gold: ChestEVSummary },
  yieldsByMode: ModeYieldsSnapshot
) {
  const evalChests = (b: number, p: number, g: number) => ({
    ticketDirect:
      b * chestEVs.blue.ticketDirect +
      p * chestEVs.purple.ticketDirect +
      g * chestEVs.gold.ticketDirect,
    ticketBox:
      b * chestEVs.blue.ticketBox +
      p * chestEVs.purple.ticketBox +
      g * chestEVs.gold.ticketBox,
    ticketTotal:
      b * chestEVs.blue.ticketTotal +
      p * chestEVs.purple.ticketTotal +
      g * chestEVs.gold.ticketTotal,
    mat: b * chestEVs.blue.mat + p * chestEVs.purple.mat + g * chestEVs.gold.mat,
    ur: b * chestEVs.blue.ur + p * chestEVs.purple.ur + g * chestEVs.gold.ur,
    res: b * chestEVs.blue.res + p * chestEVs.purple.res + g * chestEVs.gold.res,
    eq: b * chestEVs.blue.eq + p * chestEVs.purple.eq + g * chestEVs.gold.eq,
    spd: b * chestEVs.blue.spd + p * chestEVs.purple.spd + g * chestEVs.gold.spd,
    stone: b * chestEVs.blue.stone + p * chestEVs.purple.stone + g * chestEVs.gold.stone,
  });

  const empty = evalChests(
    yieldsByMode.emptyNine.blue,
    yieldsByMode.emptyNine.purple,
    yieldsByMode.emptyNine.gold
  );
  const fy = yieldsByMode.perCoin.fill;
  const steady = evalChests(fy.blue * 9, fy.purple * 9, fy.gold * 9);

  return {
    empty: {
      ...empty,
      drops: yieldsByMode.emptyNine.totalDrops,
      chests: yieldsByMode.emptyNine,
      equivOldDraws: empty.ticketTotal / 1.58,
    },
    steady: {
      ...steady,
      drops: fy.totalDrops * 9,
      blue: fy.blue * 9,
      purple: fy.purple * 9,
      gold: fy.gold * 9,
      equivOldDraws: steady.ticketTotal / 1.58,
    },
  };
}

export function computeTierComparisons(
  economy: EconomyConfig,
  evalScope: EvalScope,
  yieldsByMode: ModeYieldsSnapshot,
  chestEVs: { blue: ChestEVSummary; purple: ChestEVSummary; gold: ChestEVSummary }
): TierComparisonRow[] {
  const { totalFreeCoins } = computeFreeCoinTotals(economy);
  const days = Math.max(1, economy.eventDays);
  const paidPacks = economy.packs.filter((p) => p.price > 0);
  const getPack = (idx: number): ShopPackTier =>
    paidPacks[idx] ?? {
      id: `empty-${idx}`,
      name: '',
      price: 0,
      dailyLimit: 0,
      diamonds: 0,
      eggCoins: 0,
    };

  const p099 = getPack(0);
  const p199 = getPack(1);
  const p499 = getPack(2);
  const p999 = getPack(3);
  const p1999 = getPack(4);
  const p4999 = getPack(5);
  const p9999 = getPack(6);

  const packTotalCoins = (p: ShopPackTier) =>
    Math.max(0, p.eggCoins) * Math.max(0, p.dailyLimit) * days;
  const packTotalSpend = (p: ShopPackTier) =>
    Math.max(0, p.price) * Math.max(0, p.dailyLimit) * days;

  const cFree = totalFreeCoins;
  const sFree = 0;

  const cBp = cFree + Math.max(0, economy.battlePassCoins);
  const sBp = sFree + Math.max(0, economy.battlePassPrice);

  const c099 = cBp + packTotalCoins(p099);
  const s099 = sBp + packTotalSpend(p099);

  const c199 = c099 + packTotalCoins(p199);
  const s199 = s099 + packTotalSpend(p199);

  const c499 = c199 + packTotalCoins(p499);
  const s499 = s199 + packTotalSpend(p499);

  const c999 = c499 + packTotalCoins(p999);
  const s999 = s499 + packTotalSpend(p999);

  const c1999 = c999 + packTotalCoins(p1999);
  const s1999 = s999 + packTotalSpend(p1999);

  const c1999_2d49 = c1999 + Math.min(2, p4999.dailyLimit * days) * p4999.eggCoins;
  const s1999_2d49 = s1999 + Math.min(2, p4999.dailyLimit * days) * p4999.price;

  const c4999 = c1999 + packTotalCoins(p4999);
  const s4999 = s1999 + packTotalSpend(p4999);

  const needFor1000 = Math.max(0, 1000 - s4999);
  const c1000 = p9999.price > 0 ? c4999 + (needFor1000 / p9999.price) * p9999.eggCoins : c4999;
  const s1000 = p9999.price > 0 ? 1000 : s4999;

  const topTierCoins = (repeats: number) => {
    const capped = Math.min(repeats, Math.max(0, p9999.dailyLimit));
    return {
      coins: c4999 + capped * days * Math.max(0, p9999.eggCoins),
      spend: s4999 + capped * days * Math.max(0, p9999.price),
    };
  };

  const tierConfigs: Record<string, { spend: number; coins: number }> = {
    free: { spend: sFree, coins: cFree },
    'bp-099': { spend: s099, coins: c099 },
    'bp-199': { spend: s199, coins: c199 },
    'bp-499': { spend: s499, coins: c499 },
    'bp-999': { spend: s999, coins: c999 },
    'bp-1999': { spend: s1999, coins: c1999 },
    'bp-1999-2d4999': { spend: s1999_2d49, coins: c1999_2d49 },
    'bp-4999': { spend: s4999, coins: c4999 },
    'tier-1000': { spend: s1000, coins: c1000 },
    'bp-9999-1': topTierCoins(1),
    'bp-9999-2': topTierCoins(2),
    'bp-9999-3': topTierCoins(3),
    'bp-9999-4': topTierCoins(4),
    'bp-max': topTierCoins(Math.max(0, p9999.dailyLimit)),
  };

  return OLD_SLOT_BASELINES.map((base) => {
    const tc = tierConfigs[base.id] ?? { spend: base.oldSpend, coins: base.oldTokens * 2 };
    const mode: MultiplierOption = evalScope === 'recommended' ? base.recommendedMode : evalScope;
    const y = yieldsByMode.perCoin[mode];
    const B = tc.coins * y.blue;
    const P = tc.coins * y.purple;
    const G = tc.coins * y.gold;

    const ticketDirect =
      B * chestEVs.blue.ticketDirect +
      P * chestEVs.purple.ticketDirect +
      G * chestEVs.gold.ticketDirect;
    const ticketBox =
      B * chestEVs.blue.ticketBox +
      P * chestEVs.purple.ticketBox +
      G * chestEVs.gold.ticketBox;
    const ticketTotal = ticketDirect + ticketBox * economy.ticketBoxEV;
    const mat = B * chestEVs.blue.mat + P * chestEVs.purple.mat + G * chestEVs.gold.mat;
    const ur = B * chestEVs.blue.ur + P * chestEVs.purple.ur + G * chestEVs.gold.ur;
    const res = B * chestEVs.blue.res + P * chestEVs.purple.res + G * chestEVs.gold.res;
    const eq = B * chestEVs.blue.eq + P * chestEVs.purple.eq + G * chestEVs.gold.eq;
    const spd = B * chestEVs.blue.spd + P * chestEVs.purple.spd + G * chestEVs.gold.spd;
    const stone = B * chestEVs.blue.stone + P * chestEVs.purple.stone + G * chestEVs.gold.stone;

    return {
      base,
      mode,
      newSpend: tc.spend,
      newCoins: tc.coins,
      ticketDirect,
      ticketBox,
      ticketTotal,
      mat,
      ur,
      res,
      eq,
      spd,
      stone,
    };
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDateTag(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAllConfigsCsv(
  gameConfig: GameConfig,
  probReport: ProbabilityReport | null,
  economyConfig: EconomyConfig,
  evalScope: EvalScope = 'recommended'
): void {
  const rows: (string | number)[][] = [];
  const push = (...cols: (string | number)[]) => rows.push(cols);
  const blank = () => rows.push([]);

  const yieldsByMode = extractModeYields(probReport);
  const chestEVs = {
    blue: computeChestEV(economyConfig.chests.blue, economyConfig.ticketBoxEV),
    purple: computeChestEV(economyConfig.chests.purple, economyConfig.ticketBoxEV),
    gold: computeChestEV(economyConfig.chests.gold, economyConfig.ticketBoxEV),
  };
  const nineEgg = computeNineEggExperience(economyConfig, chestEVs, yieldsByMode);
  const freeTotals = computeFreeCoinTotals(economyConfig);
  const tierRows = computeTierComparisons(economyConfig, evalScope, yieldsByMode, chestEVs);

  push('彩蛋对对碰模拟器 - 完整配置与数值期望导出', `导出时间: ${new Date().toLocaleString()}`);
  blank();

  // Section 1: Game Rules & Assist Config
  push('【一、玩法规则与潜规则配置】');
  push('配置项', '当前数值', '说明');
  push('相同（两消）额外次数', gameConfig.pairBonus, '每次附带蓝色宝箱×1');
  push('一线（三连）额外次数', gameConfig.lineBonus, '每条连线附带紫色宝箱×1');
  push('全消额外次数', gameConfig.fullClearBonus, '清盘时附带紫色宝箱×2');
  push('归位额外次数', gameConfig.allNineBonus, '9种全不同清盘附带金色宝箱×1');
  push('幸运彩蛋额外次数', gameConfig.luckyEggBonus, '每次命中选定幸运彩蛋获得');
  push('幸运怀表出现概率(%)', gameConfig.watchProbability, '触发转盘概率');
  push('幸运彩蛋出现辅助(%)', gameConfig.luckyEggAssistRate, '正数提升、负数降低、0为纯随机');
  push('一线辅助概率(%)', gameConfig.lineAssistRate, '潜规则三连引导');
  push('全消辅助概率(%)', gameConfig.fullClearAssistRate, '潜规则清盘引导');
  push('归位辅助概率(%)', gameConfig.allNineAssistRate, '潜规则九色归位引导');
  blank();

  // Section 2: Wheel Config
  const totalWheelWeight = gameConfig.wheelSlices.reduce((acc, s) => acc + Math.max(0, s.weight), 0);
  push('【二、怀表转盘奖项配置】');
  push('序号', '奖项名称', '权重', '概率(%)', '额外次数', '蓝宝箱', '紫宝箱', '金宝箱');
  gameConfig.wheelSlices.forEach((s, i) => {
    const pct = totalWheelWeight > 0 ? ((Math.max(0, s.weight) / totalWheelWeight) * 100).toFixed(2) : '0.00';
    push(i + 1, s.label, s.weight, pct, s.bonusDrops, s.chests.blue, s.chests.purple, s.chests.gold);
  });
  blank();

  // Section 3: Probability Benchmark Results
  if (probReport) {
    push(`【三、各投入方式概率与期望（每档 ${probReport.trialsPerMode} 局模拟）】`);
    push(
      '口径',
      '投入方式',
      '平均实际投入',
      '场均幸运蛋',
      '两消触发率(%)',
      '两消均次',
      '一线触发率(%)',
      '一线均次',
      '全消触发率(%)',
      '全消均次',
      '归位触发率(%)',
      '归位均次',
      '蓝箱均次',
      '紫箱均次',
      '金箱均次',
      '普通模式预计耗时(秒)'
    );
    const writeModeRows = (scopeLabel: string, list: typeof probReport.carryOverResults) => {
      for (const r of list) {
        push(
          scopeLabel,
          r.label,
          r.avgTotalDrops.toFixed(2),
          r.luckyEggAvgCount.toFixed(2),
          r.pairTriggerRate.toFixed(2),
          r.pairAvgCount.toFixed(3),
          r.lineTriggerRate.toFixed(2),
          r.lineAvgCount.toFixed(3),
          r.fullClearTriggerRate.toFixed(2),
          r.fullClearAvgCount.toFixed(3),
          r.allNineTriggerRate.toFixed(2),
          r.allNineAvgCount.toFixed(3),
          r.avgBlueChests.toFixed(3),
          r.avgPurpleChests.toFixed(3),
          r.avgGoldChests.toFixed(3),
          (r.avgDurationMs / 1000).toFixed(1)
        );
      }
    };
    writeModeRows('连续保留棋盘(稳态)', probReport.carryOverResults);
    writeModeRows('空棋盘起手(首局)', probReport.emptyStartResults);
    blank();
  }

  // Section 4: Sign-in, Freebies & Shop Packs
  push('【四、签到、活动免费投放与直购礼包配置】');
  push('活动周期天数', economyConfig.eventDays, '7日签到(D1~D7)', economyConfig.signInDaily.join('/'), '签到合计', freeTotals.signInSum);
  push('任务/活跃免费总币', economyConfig.questFreeCoins, '0元日领周期合计', freeTotals.freeDailyPackTotal, '免费总彩蛋币', freeTotals.totalFreeCoins);
  push('战令2档价格', economyConfig.battlePassPrice, '战令2档赠送币', economyConfig.battlePassCoins, '单个兑换券宝箱期望', economyConfig.ticketBoxEV);
  push('档位名称', '定价', '每日限购', '钻石', '单包彩蛋币', '活动周期买满总量', '单币价格');
  for (const p of economyConfig.packs) {
    const cycleTotal = p.eggCoins * p.dailyLimit * economyConfig.eventDays;
    const unitPrice = p.price > 0 && p.eggCoins > 0 ? (p.price / p.eggCoins).toFixed(4) : '免费';
    push(p.name, p.price, p.dailyLimit, p.diamonds, p.eggCoins, cycleTotal, unitPrice);
  }
  blank();

  // Section 5: Chest Drop Pools & Single-Chest EVs
  push('【五、蓝/紫/金宝箱奖励池配置】');
  push('宝箱档位', '奖励物品', '单次数量', '掉落概率(%)', '单箱期望数量', '折合兑换券期望');
  for (const m of CHEST_TIER_META) {
    for (const entry of economyConfig.chests[m.tier]) {
      const meta = ECONOMY_ITEM_MAP[entry.item];
      const ev = (entry.qty * entry.probability) / 100;
      const ticketEquiv =
        entry.item === 'ticket'
          ? ev
          : entry.item === 'ticketBox'
            ? ev * economyConfig.ticketBoxEV
            : 0;
      push(m.label, meta.shortLabel, entry.qty, entry.probability, ev.toFixed(4), ticketEquiv > 0 ? ticketEquiv.toFixed(4) : '-');
    }
  }
  blank();

  push('【六、蓝/紫/金单箱综合期望汇总】');
  push('宝箱', '概率合计(%)', '折合总兑换券', '直接兑换券', '兑换券宝箱', '提交材料', 'UR碎片', '紫资源箱', '传说晶石', '5m加速', '强化石');
  for (const m of CHEST_TIER_META) {
    const ev = chestEVs[m.tier];
    push(
      m.label,
      ev.probSum.toFixed(1),
      ev.ticketTotal.toFixed(4),
      ev.ticketDirect.toFixed(4),
      ev.ticketBox.toFixed(4),
      ev.mat.toFixed(4),
      ev.ur.toFixed(4),
      ev.res.toFixed(4),
      ev.eq.toFixed(4),
      ev.spd.toFixed(4),
      ev.stone.toFixed(2)
    );
  }
  blank();

  // Section 7: 9-Egg Single Play Experience
  push('【七、一盘消耗 9 个蛋体验期望】');
  push('场景', '平均投蛋次数', '折合总兑换券', '直接兑换券', '宝箱折算兑换券', '等效旧版抽奖次数', '提交材料', 'UR碎片', '紫资源箱', '传说晶石', '5m加速', '强化石');
  push(
    '稳态每消耗9个蛋(连续补全)',
    nineEgg.steady.drops.toFixed(2),
    nineEgg.steady.ticketTotal.toFixed(2),
    nineEgg.steady.ticketDirect.toFixed(2),
    (nineEgg.steady.ticketBox * economyConfig.ticketBoxEV).toFixed(2),
    nineEgg.steady.equivOldDraws.toFixed(2),
    nineEgg.steady.mat.toFixed(2),
    nineEgg.steady.ur.toFixed(3),
    nineEgg.steady.res.toFixed(2),
    nineEgg.steady.eq.toFixed(2),
    nineEgg.steady.spd.toFixed(2),
    nineEgg.steady.stone.toFixed(1)
  );
  push(
    '空棋盘首盘9个蛋(初体验)',
    nineEgg.empty.drops.toFixed(2),
    nineEgg.empty.ticketTotal.toFixed(2),
    nineEgg.empty.ticketDirect.toFixed(2),
    (nineEgg.empty.ticketBox * economyConfig.ticketBoxEV).toFixed(2),
    nineEgg.empty.equivOldDraws.toFixed(2),
    nineEgg.empty.mat.toFixed(2),
    nineEgg.empty.ur.toFixed(3),
    nineEgg.empty.res.toFixed(2),
    nineEgg.empty.eq.toFixed(2),
    nineEgg.empty.spd.toFixed(2),
    nineEgg.empty.stone.toFixed(1)
  );
  blank();

  // Section 8: Full 14-Tier Comparison Table vs Image 1
  push(`【八、全 14 档付费期望产出对比（测算口径: ${evalScope === 'recommended' ? '分档习惯' : evalScope === 'fill' ? '全按补全' : `全按×${evalScope}`}）】`);
  push(
    '档位',
    '测算模式',
    '新氪金',
    '旧氪金(图1)',
    '新彩蛋币',
    '旧代币(图1)',
    '总兑换券期望',
    '直接兑换券',
    '宝箱折算券',
    '旧兑换券(图1)',
    '兑换券占比(%)',
    '提交材料期望',
    '提交材料占比(%)',
    'UR碎片期望',
    'UR碎片占比(%)',
    '紫资源箱期望',
    '紫资源占比(%)',
    '传说晶石期望',
    '传说晶石占比(%)',
    '5m加速期望',
    '5m加速占比(%)',
    '强化石期望',
    '强化石占比(%)'
  );
  const pct = (a: number, b: number) => (b > 0 ? ((a / b) * 100).toFixed(1) : '0.0');
  for (const r of tierRows) {
    push(
      r.base.name,
      r.mode === 'fill' ? '补全' : `×${r.mode}`,
      r.newSpend.toFixed(2),
      r.base.oldSpend,
      Math.round(r.newCoins),
      r.base.oldTokens,
      r.ticketTotal.toFixed(2),
      r.ticketDirect.toFixed(2),
      (r.ticketBox * economyConfig.ticketBoxEV).toFixed(2),
      r.base.oldTicket.toFixed(2),
      pct(r.ticketTotal, r.base.oldTicket),
      r.mat.toFixed(2),
      pct(r.mat, r.base.oldMat),
      r.ur.toFixed(2),
      pct(r.ur, r.base.oldUr),
      r.res.toFixed(2),
      pct(r.res, r.base.oldRes),
      r.eq.toFixed(2),
      pct(r.eq, r.base.oldEq),
      r.spd.toFixed(2),
      pct(r.spd, r.base.oldSpd),
      Math.round(r.stone),
      pct(r.stone, r.base.oldStone)
    );
  }

  const csvBody = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  triggerDownload(`彩蛋对对碰_配置与期望_${formatDateTag()}.csv`, csvBody, 'text/csv;charset=utf-8;');
}

export function exportAllConfigsJson(
  gameConfig: GameConfig,
  probReport: ProbabilityReport | null,
  economyConfig: EconomyConfig,
  evalScope: EvalScope = 'recommended'
): void {
  const yieldsByMode = extractModeYields(probReport);
  const chestEVs = {
    blue: computeChestEV(economyConfig.chests.blue, economyConfig.ticketBoxEV),
    purple: computeChestEV(economyConfig.chests.purple, economyConfig.ticketBoxEV),
    gold: computeChestEV(economyConfig.chests.gold, economyConfig.ticketBoxEV),
  };
  const payload = {
    exportedAt: new Date().toISOString(),
    gameConfig,
    economyConfig,
    chestExpectedValues: chestEVs,
    nineEggExperience: computeNineEggExperience(economyConfig, chestEVs, yieldsByMode),
    probabilityBenchmark: probReport,
    tierComparison: computeTierComparisons(economyConfig, evalScope, yieldsByMode, chestEVs),
  };

  triggerDownload(
    `彩蛋对对碰_配置与期望_${formatDateTag()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;'
  );
}

export interface OpenedChestRewards {
  totalChestsOpened: number;
  ticketDirect: number;
  ticketBoxesOpened: number;
  ticketFromBox: number;
  ticketBoxJackpots: number;
  mat: number;
  ur: number;
  res: number;
  eq: number;
  spd: number;
  stone: number;
}

export function createEmptyOpenedRewards(): OpenedChestRewards {
  return {
    totalChestsOpened: 0,
    ticketDirect: 0,
    ticketBoxesOpened: 0,
    ticketFromBox: 0,
    ticketBoxJackpots: 0,
    mat: 0,
    ur: 0,
    res: 0,
    eq: 0,
    spd: 0,
    stone: 0,
  };
}

function rollSingleChestEntry(entries: ChestDropEntry[]): ChestDropEntry | null {
  if (entries.length === 0) return null;
  const totalProb = entries.reduce((acc, e) => acc + Math.max(0, e.probability), 0);
  if (totalProb <= 0) {
    return entries[Math.floor(Math.random() * entries.length)];
  }
  let r = Math.random() * totalProb;
  for (const e of entries) {
    r -= Math.max(0, e.probability);
    if (r <= 0) return e;
  }
  return entries[0];
}

function rollTicketBoxOnce(ticketBoxEV: number): { tickets: number; isJackpot: boolean } {
  // Image 6 probabilities: 1 (95.79%), 10 (4.10%), 100 (0.10%), 1000 (0.01%), baseline EV = 1.5679
  const roll = Math.random() * 100;
  let baseTickets = 1;
  let isJackpot = false;
  if (roll < 0.01) {
    baseTickets = 1000;
    isJackpot = true;
  } else if (roll < 0.11) {
    baseTickets = 100;
    isJackpot = true;
  } else if (roll < 4.21) {
    baseTickets = 10;
    isJackpot = true;
  }
  if (Math.abs(ticketBoxEV - 1.5679) > 0.001) {
    return {
      tickets: Math.max(0, Math.round(baseTickets * (ticketBoxEV / 1.5679))),
      isJackpot,
    };
  }
  return { tickets: baseTickets, isJackpot };
}

export function rollChestBatch(
  blueCount: number,
  purpleCount: number,
  goldCount: number,
  economy: EconomyConfig,
  base: OpenedChestRewards = createEmptyOpenedRewards()
): OpenedChestRewards {
  const out: OpenedChestRewards = { ...base };
  const batches: [ChestDropEntry[], number][] = [
    [economy.chests.blue, Math.max(0, blueCount)],
    [economy.chests.purple, Math.max(0, purpleCount)],
    [economy.chests.gold, Math.max(0, goldCount)],
  ];

  for (const [entries, count] of batches) {
    for (let i = 0; i < count; i++) {
      out.totalChestsOpened += 1;
      const dropped = rollSingleChestEntry(entries);
      if (!dropped) continue;
      const qty = Math.max(0, Math.round(dropped.qty));
      if (dropped.item === 'ticket') {
        out.ticketDirect += qty;
      } else if (dropped.item === 'ticketBox') {
        out.ticketBoxesOpened += qty;
        for (let k = 0; k < qty; k++) {
          const boxRes = rollTicketBoxOnce(economy.ticketBoxEV);
          out.ticketFromBox += boxRes.tickets;
          if (boxRes.isJackpot) out.ticketBoxJackpots += 1;
        }
      } else {
        out[dropped.item] += qty;
      }
    }
  }
  return out;
}

