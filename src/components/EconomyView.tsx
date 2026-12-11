import React, { useMemo, useState } from 'react';
import { Download, FileJson, Github, Plus, RotateCcw, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import {
  CHEST_TIER_META,
  DEFAULT_ECONOMY_CONFIG,
  ECONOMY_ITEMS,
  ECONOMY_ITEM_MAP,
} from '../constants/economyData';
import {
  ChestDropEntry,
  ChestTier,
  EconomyConfig,
  EconomyItemKey,
  GameConfig,
  ProbabilityReport,
  ShopPackTier,
} from '../types/game';
import {
  computeChestEV,
  computeFreeCoinTotals,
  computeNineEggExperience,
  computeTierComparisons,
  EvalScope,
  exportAllConfigsCsv,
  exportAllConfigsJson,
  extractModeYields,
} from '../utils/exportReport';
import { ChestArtwork } from './EggArtwork';

interface EconomyViewProps {
  gameConfig: GameConfig;
  economy: EconomyConfig;
  report: ProbabilityReport | null;
  hasLocalDiff: boolean;
  onChange: (next: EconomyConfig) => void;
  onReset: () => void;
  onOpenGameConfig: () => void;
  onOpenPresetSync: () => void;
}

function formatRatioPct(actual: number, target: number): string {
  if (target <= 0) return '—';
  return `${((actual / target) * 100).toFixed(1)}%`;
}

function ratioColorClass(actual: number, target: number): string {
  if (target <= 0) return 'text-slate-400';
  const pct = (actual / target) * 100;
  if (pct >= 95 && pct <= 105) return 'text-emerald-300';
  if (pct >= 88 && pct <= 112) return 'text-amber-300';
  return 'text-rose-300';
}

export const EconomyView: React.FC<EconomyViewProps> = ({
  gameConfig,
  economy,
  report,
  hasLocalDiff,
  onChange,
  onReset,
  onOpenGameConfig,
  onOpenPresetSync,
}) => {
  const [activeChestTier, setActiveChestTier] = useState<ChestTier>('blue');
  const [evalScope, setEvalScope] = useState<EvalScope>('recommended');

  const yieldsByMode = useMemo(() => extractModeYields(report), [report]);

  const chestEVs = useMemo(
    () => ({
      blue: computeChestEV(economy.chests.blue, economy.ticketBoxEV),
      purple: computeChestEV(economy.chests.purple, economy.ticketBoxEV),
      gold: computeChestEV(economy.chests.gold, economy.ticketBoxEV),
    }),
    [economy.chests, economy.ticketBoxEV]
  );

  const nineEggExperience = useMemo(
    () => computeNineEggExperience(economy, chestEVs, yieldsByMode),
    [economy, chestEVs, yieldsByMode]
  );

  const { signInSum, freeDailyPackTotal, totalFreeCoins } = useMemo(
    () => computeFreeCoinTotals(economy),
    [economy]
  );

  const comparisonRows = useMemo(
    () => computeTierComparisons(economy, evalScope, yieldsByMode, chestEVs),
    [economy, evalScope, yieldsByMode, chestEVs]
  );

  // Handlers for updating config cleanly
  const updateSignInDay = (dayIdx: number, val: number) => {
    const next = [...economy.signInDaily];
    next[dayIdx] = Math.max(0, Math.round(val) || 0);
    onChange({ ...economy, signInDaily: next });
  };

  const updatePack = (idx: number, patch: Partial<ShopPackTier>) => {
    const nextPacks = economy.packs.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ ...economy, packs: nextPacks });
  };

  const addPack = () => {
    const newPack: ShopPackTier = {
      id: `pack-${Date.now()}`,
      name: '新增档位',
      price: 9.99,
      dailyLimit: 1,
      diamonds: 1000,
      eggCoins: 27,
    };
    onChange({ ...economy, packs: [...economy.packs, newPack] });
  };

  const removePack = (idx: number) => {
    if (economy.packs.length <= 2) return;
    onChange({
      ...economy,
      packs: economy.packs.filter((_, i) => i !== idx),
    });
  };

  const updateChestEntry = (tier: ChestTier, idx: number, patch: Partial<ChestDropEntry>) => {
    const nextList = economy.chests[tier].map((entry, i) =>
      i === idx ? { ...entry, ...patch } : entry
    );
    onChange({
      ...economy,
      chests: {
        ...economy.chests,
        [tier]: nextList,
      },
    });
  };

  const addChestEntry = (tier: ChestTier) => {
    const newEntry: ChestDropEntry = {
      id: `${tier}-${Date.now()}`,
      item: 'ticket',
      qty: 1,
      probability: 0,
    };
    onChange({
      ...economy,
      chests: {
        ...economy.chests,
        [tier]: [...economy.chests[tier], newEntry],
      },
    });
  };

  const removeChestEntry = (tier: ChestTier, idx: number) => {
    if (economy.chests[tier].length <= 1) return;
    onChange({
      ...economy,
      chests: {
        ...economy.chests,
        [tier]: economy.chests[tier].filter((_, i) => i !== idx),
      },
    });
  };

  const normalizeChestProbabilities = (tier: ChestTier) => {
    const list = economy.chests[tier];
    const sum = list.reduce((acc, e) => acc + Math.max(0, e.probability), 0);
    if (sum <= 0) return;
    let running = 0;
    const normalized = list.map((e, idx) => {
      if (idx === list.length - 1) {
        const rem = Math.max(0, Math.round((100 - running) * 10) / 10);
        return { ...e, probability: rem };
      }
      const scaled = Math.round(((Math.max(0, e.probability) / sum) * 100) * 10) / 10;
      running += scaled;
      return { ...e, probability: scaled };
    });
    onChange({
      ...economy,
      chests: {
        ...economy.chests,
        [tier]: normalized,
      },
    });
  };

  const activeEntries = economy.chests[activeChestTier];
  const activeProbSum = chestEVs[activeChestTier].probSum;
  const probInvalid = Math.abs(activeProbSum - 100) > 0.05;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">
            礼包定价与宝箱奖励配置台
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            手动调整签到、礼包与蓝/紫/金宝箱掉落池（支持普通固定兑换券 + 兑换券宝箱混搭），实时对照图1产出期望
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenGameConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            调整消除/潜规则配置
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认配置
          </button>

          <button
            type="button"
            onClick={() => exportAllConfigsJson(gameConfig, report, economy, evalScope)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" />
            导出 JSON
          </button>

          <button
            type="button"
            onClick={() => exportAllConfigsCsv(gameConfig, report, economy, evalScope)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            一键导出配置与期望 (CSV)
          </button>

          <button
            type="button"
            onClick={onOpenPresetSync}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              hasLocalDiff
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-[#0B1526] border-slate-700 text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200'
            }`}
          >
            <Github className="w-3.5 h-3.5" />
            {hasLocalDiff ? '保存为 GitHub 默认（有新修改）' : '保存为 GitHub 默认 / 分享'}
          </button>
        </div>
      </div>

      {/* 4-Column Live KPI Row: 1盘消耗9蛋体感 & 免费总投放 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-4 space-y-1.5">
          <div className="text-xs text-slate-400">稳态每消耗 9 个蛋（连续补全）</div>
          <div className="text-xl font-bold font-mono-tabular text-amber-300">
            {nineEggExperience.steady.ticketTotal.toFixed(2)} 张兑换券
          </div>
          <div className="text-xs text-slate-400 font-mono-tabular">
            直给 {nineEggExperience.steady.ticketDirect.toFixed(2)} + 宝箱折算{' '}
            {(nineEggExperience.steady.ticketBox * economy.ticketBoxEV).toFixed(2)} · 约合旧版{' '}
            <span className="text-emerald-300 font-semibold">
              {nineEggExperience.steady.equivOldDraws.toFixed(1)} 抽
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-4 space-y-1.5">
          <div className="text-xs text-slate-400">空棋盘首盘 9 个蛋（初体验）</div>
          <div className="text-xl font-bold font-mono-tabular text-sky-300">
            {nineEggExperience.empty.ticketTotal.toFixed(2)} 张兑换券
          </div>
          <div className="text-xs text-slate-400 font-mono-tabular">
            投蛋 {nineEggExperience.empty.drops.toFixed(1)} 次 · 蓝{' '}
            {nineEggExperience.empty.chests.blue.toFixed(1)} / 紫{' '}
            {nineEggExperience.empty.chests.purple.toFixed(2)} / 金{' '}
            {nineEggExperience.empty.chests.gold.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-4 space-y-1.5">
          <div className="text-xs text-slate-400">{economy.eventDays} 日免费彩蛋币总计</div>
          <div className="text-xl font-bold font-mono-tabular text-emerald-300">
            {totalFreeCoins} 个
          </div>
          <div className="text-xs text-slate-400 font-mono-tabular">
            签到 {signInSum} + 日领 {freeDailyPackTotal} + 任务 {economy.questFreeCoins}（约{' '}
            {(totalFreeCoins / 9).toFixed(1)} 盘）
          </div>
        </div>

        <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>单个兑换券宝箱期望</span>
            <span>图6基准 1.5679</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step={0.01}
              min={0}
              max={50}
              value={economy.ticketBoxEV}
              onChange={(e) =>
                onChange({
                  ...economy,
                  ticketBoxEV: Math.max(0, Number(e.target.value) || 0),
                })
              }
              aria-label="兑换券宝箱单箱期望"
              className="w-28 h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2.5 text-sm font-bold font-mono-tabular text-amber-300 focus:outline-none focus:border-amber-400"
            />
            <span className="text-xs text-slate-300">张/箱</span>
          </div>
          <div className="text-[11px] text-slate-400">
            1(95.79%) / 10(4.1%) / 100(0.1%) / 1000(0.01%)
          </div>
        </div>
      </div>

      {/* Main 2-Column Configuration Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Sign-in, Base Freebies & Shop Packs */}
        <section className="lg:col-span-5 space-y-6">
          {/* 7-Day Sign-in & Base Params */}
          <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-100">签到赠送与基础投放</h2>
              <span className="text-xs text-slate-400 font-mono-tabular">
                签到合计 {signInSum} 个
              </span>
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-2">7 日签到每日赠送彩蛋币（图2）</div>
              <div className="grid grid-cols-7 gap-1.5">
                {economy.signInDaily.map((val, idx) => (
                  <label key={idx} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] text-slate-400 font-mono-tabular">
                      D{idx + 1}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={val}
                      onChange={(e) => updateSignInDay(idx, Number(e.target.value))}
                      aria-label={`第 ${idx + 1} 天签到赠送彩蛋币`}
                      className="w-full h-8 rounded-lg bg-[#0B1526] border border-slate-700 text-center text-xs font-bold font-mono-tabular text-amber-300 focus:outline-none focus:border-amber-400"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-slate-400">活动周期天数</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={economy.eventDays}
                  onChange={(e) =>
                    onChange({
                      ...economy,
                      eventDays: Math.max(1, Math.min(30, Math.round(Number(e.target.value) || 1))),
                    })
                  }
                  className="h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2.5 text-slate-100 font-mono-tabular font-semibold focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">任务/活跃免费总币</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={economy.questFreeCoins}
                  onChange={(e) =>
                    onChange({
                      ...economy,
                      questFreeCoins: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2.5 text-slate-100 font-mono-tabular font-semibold focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">战令 2 档价格</span>
                <input
                  type="number"
                  step={0.01}
                  min={0}
                  max={9999}
                  value={economy.battlePassPrice}
                  onChange={(e) =>
                    onChange({
                      ...economy,
                      battlePassPrice: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2.5 text-slate-100 font-mono-tabular font-semibold focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">战令 2 档赠送币</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={economy.battlePassCoins}
                  onChange={(e) =>
                    onChange({
                      ...economy,
                      battlePassCoins: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2.5 text-slate-100 font-mono-tabular font-semibold focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>
          </div>

          {/* Shop Packs Editor (Image 3) */}
          <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-100">直购礼包配置（图3）</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  可直接修改每日限购、定价、钻石与彩蛋币数量
                </p>
              </div>
              <button
                type="button"
                onClick={addPack}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-amber-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                加一档
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F1B2E] text-slate-400">
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">定价</th>
                    <th className="py-2.5 px-2 font-semibold whitespace-nowrap">限购/日</th>
                    <th className="py-2.5 px-2 font-semibold whitespace-nowrap">钻石</th>
                    <th className="py-2.5 px-2 font-semibold whitespace-nowrap text-amber-300">彩蛋币</th>
                    <th className="py-2.5 px-2 font-semibold whitespace-nowrap text-right">单币价</th>
                    <th className="py-2.5 px-2 font-semibold text-right" aria-label="操作" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {economy.packs.map((pack, idx) => {
                    const unitCost =
                      pack.price > 0 && pack.eggCoins > 0
                        ? (pack.price / pack.eggCoins).toFixed(3)
                        : '免费';
                    return (
                      <tr key={pack.id} className="hover:bg-[#0B1526]/40">
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step={0.01}
                            min={0}
                            value={pack.price}
                            onChange={(e) =>
                              updatePack(idx, { price: Math.max(0, Number(e.target.value) || 0) })
                            }
                            aria-label={`${pack.name} 定价`}
                            className="w-16 h-7 rounded bg-[#0B1526] border border-slate-700 px-1.5 font-mono-tabular text-slate-100 focus:outline-none focus:border-amber-400"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={pack.dailyLimit}
                            onChange={(e) =>
                              updatePack(idx, {
                                dailyLimit: Math.max(0, Math.round(Number(e.target.value) || 0)),
                              })
                            }
                            aria-label={`${pack.name} 每日限购`}
                            className="w-12 h-7 rounded bg-[#0B1526] border border-slate-700 px-1.5 font-mono-tabular text-slate-200 focus:outline-none focus:border-amber-400"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            step={100}
                            value={pack.diamonds}
                            onChange={(e) =>
                              updatePack(idx, {
                                diamonds: Math.max(0, Math.round(Number(e.target.value) || 0)),
                              })
                            }
                            aria-label={`${pack.name} 钻石数量`}
                            className="w-16 h-7 rounded bg-[#0B1526] border border-slate-700 px-1.5 font-mono-tabular text-sky-300 focus:outline-none focus:border-amber-400"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={pack.eggCoins}
                            onChange={(e) =>
                              updatePack(idx, {
                                eggCoins: Math.max(0, Math.round(Number(e.target.value) || 0)),
                              })
                            }
                            aria-label={`${pack.name} 彩蛋币数量`}
                            className="w-14 h-7 rounded bg-[#0B1526] border border-slate-700 px-1.5 font-mono-tabular font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                          />
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-400 whitespace-nowrap">
                          {unitCost}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            disabled={economy.packs.length <= 2}
                            onClick={() => removePack(idx)}
                            aria-label={`删除 ${pack.name}`}
                            className="p-1 rounded text-slate-500 hover:text-rose-300 disabled:opacity-25 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Right Column: Chest Reward Pool Editor */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 overflow-hidden">
            {/* Chest Tier Tabs */}
            <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1526] border border-slate-800">
                {CHEST_TIER_META.map((m) => {
                  const active = activeChestTier === m.tier;
                  const pSum = chestEVs[m.tier].probSum;
                  return (
                    <button
                      key={m.tier}
                      type="button"
                      onClick={() => setActiveChestTier(m.tier)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <ChestArtwork tier={m.tier} className="w-4 h-4" />
                      <span>{m.label}</span>
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          active
                            ? 'text-slate-900'
                            : Math.abs(pSum - 100) > 0.05
                              ? 'text-rose-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {pSum.toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {probInvalid && (
                  <button
                    type="button"
                    onClick={() => normalizeChestProbabilities(activeChestTier)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-400/50 text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    归一化至 100%
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => addChestEntry(activeChestTier)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-amber-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加奖励
                </button>
              </div>
            </div>

            {probInvalid && (
              <div className="mx-5 mt-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-200 flex items-center justify-between gap-2">
                <span>
                  当前{CHEST_TIER_META.find((m) => m.tier === activeChestTier)?.label}概率总和为{' '}
                  <strong className="font-mono-tabular">{activeProbSum.toFixed(2)}%</strong>（建议调整或点击归一化为 100%）。
                </span>
              </div>
            )}

            {/* Chest Drop Entries Table */}
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F1B2E] text-slate-400">
                    <th className="py-2.5 px-4 font-semibold whitespace-nowrap">奖励物品</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">单次数量</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">掉落概率 (%)</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap text-right">单箱期望贡献</th>
                    <th className="py-2.5 px-3 font-semibold text-right" aria-label="删除" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeEntries.map((entry, idx) => {
                    const meta = ECONOMY_ITEM_MAP[entry.item];
                    const rawEv = (Math.max(0, entry.qty) * Math.max(0, entry.probability)) / 100;
                    const ticketEquiv =
                      entry.item === 'ticketBox' ? rawEv * economy.ticketBoxEV : null;
                    return (
                      <tr key={entry.id} className="hover:bg-[#0B1526]/40">
                        <td className="py-2 px-4">
                          <select
                            value={entry.item}
                            onChange={(e) =>
                              updateChestEntry(activeChestTier, idx, {
                                item: e.target.value as EconomyItemKey,
                              })
                            }
                            aria-label="选择奖励物品"
                            className="h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                          >
                            {ECONOMY_ITEMS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step={entry.item === 'stone' ? 10 : 1}
                              value={entry.qty}
                              onChange={(e) =>
                                updateChestEntry(activeChestTier, idx, {
                                  qty: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`${meta.shortLabel} 数量`}
                              className="w-20 h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2 font-mono-tabular font-bold text-slate-100 focus:outline-none focus:border-amber-400"
                            />
                            <span className="text-slate-400">{meta.unit}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.1}
                              value={entry.probability}
                              onChange={(e) =>
                                updateChestEntry(activeChestTier, idx, {
                                  probability: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                })
                              }
                              aria-label={`${meta.shortLabel} 概率`}
                              className="w-20 h-8 rounded-lg bg-[#0B1526] border border-slate-700 px-2 font-mono-tabular font-semibold text-amber-300 focus:outline-none focus:border-amber-400"
                            />
                            <span className="text-slate-400">%</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular whitespace-nowrap">
                          <div className="text-slate-200 font-semibold">
                            {rawEv.toFixed(meta.decimals)} {meta.unit}
                          </div>
                          {ticketEquiv !== null && (
                            <div className="text-[11px] text-amber-300/90">
                              ≈ {ticketEquiv.toFixed(3)} 兑换券
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            disabled={activeEntries.length <= 1}
                            onClick={() => removeChestEntry(activeChestTier, idx)}
                            aria-label={`删除 ${meta.shortLabel}`}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-300 disabled:opacity-25 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 3-Tier Chest EV Comparison Matrix */}
            <div className="p-5 border-t border-slate-800 bg-[#0F1B2E]/60">
              <div className="text-xs font-semibold text-slate-300 mb-3">
                蓝 / 紫 / 金单箱期望总览（检查梯度：金 &gt; 紫 &gt; 蓝）
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-sans font-medium">宝箱</th>
                      <th className="py-2 px-2 text-amber-300">折合总券</th>
                      <th className="py-2 px-2">直接券 / 箱</th>
                      <th className="py-2 px-2">提交材料</th>
                      <th className="py-2 px-2">UR碎片</th>
                      <th className="py-2 px-2">紫资源</th>
                      <th className="py-2 px-2">晶石</th>
                      <th className="py-2 px-2">5m加速</th>
                      <th className="py-2 pl-2">强化石</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {CHEST_TIER_META.map((m) => {
                      const ev = chestEVs[m.tier];
                      return (
                        <tr key={m.tier}>
                          <td className={`py-2 pr-3 font-sans font-semibold ${m.accentClass} whitespace-nowrap`}>
                            {m.label}
                          </td>
                          <td className="py-2 px-2 font-bold text-amber-300">
                            {ev.ticketTotal.toFixed(3)}
                          </td>
                          <td className="py-2 px-2 text-slate-300 whitespace-nowrap">
                            {ev.ticketDirect.toFixed(2)} + {ev.ticketBox.toFixed(2)}箱
                          </td>
                          <td className="py-2 px-2 text-slate-200">{ev.mat.toFixed(2)}</td>
                          <td className="py-2 px-2 text-purple-300">{ev.ur.toFixed(3)}</td>
                          <td className="py-2 px-2 text-slate-200">{ev.res.toFixed(2)}</td>
                          <td className="py-2 px-2 text-slate-200">{ev.eq.toFixed(2)}</td>
                          <td className="py-2 px-2 text-slate-200">{ev.spd.toFixed(2)}</td>
                          <td className="py-2 pl-2 text-slate-200">{ev.stone.toFixed(1)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Full 14-Tier Comparison Table vs Image 1 */}
      <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              全付费档位期望产出对比（实时对照图1）
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              百分比为「新版彩蛋对对碰期望 ÷ 图1旧版抽奖产出」，95%～105% 为绿色高精度对齐
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1526] border border-slate-800 self-start lg:self-auto">
            {(
              [
                { id: 'recommended', label: '分档习惯（推荐）' },
                { id: 'fill', label: '全按补全' },
                { id: 10, label: '全按 ×10' },
                { id: 30, label: '全按 ×30' },
                { id: 50, label: '全按 ×50' },
              ] as { id: EvalScope; label: string }[]
            ).map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => setEvalScope(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  evalScope === opt.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0F1B2E] text-slate-400">
                <th className="py-3 px-4 font-semibold whitespace-nowrap">档位</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">新/旧氪金</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">新蛋币 / 旧代币</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap text-amber-300">
                  总兑换券（直接+宝箱）
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">提交材料</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap text-purple-300">UR碎片</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">紫资源箱</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">传说晶石</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">5m加速</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">强化石</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono-tabular">
              {comparisonRows.map((row) => (
                <tr key={row.base.id} className="hover:bg-[#0B1526]/50 transition-colors">
                  <td className="py-3 px-4 font-sans font-bold text-slate-100 whitespace-nowrap">
                    <div>{row.base.name}</div>
                    <div className="text-[11px] font-normal text-slate-400">
                      按{row.mode === 'fill' ? '补全' : `×${row.mode}`}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-slate-200">
                    <div>{row.newSpend.toFixed(2)}</div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldSpend}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-slate-200">
                    <div>{Math.round(row.newCoins)}</div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldTokens}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-bold text-amber-300">
                      {row.ticketTotal.toFixed(1)}{' '}
                      <span className={ratioColorClass(row.ticketTotal, row.base.oldTicket)}>
                        ({formatRatioPct(row.ticketTotal, row.base.oldTicket)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      直{row.ticketDirect.toFixed(0)} + 箱{(row.ticketBox * economy.ticketBoxEV).toFixed(0)} · 旧{row.base.oldTicket.toFixed(0)}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-slate-100">
                      {row.mat.toFixed(0)}{' '}
                      <span className={ratioColorClass(row.mat, row.base.oldMat)}>
                        ({formatRatioPct(row.mat, row.base.oldMat)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldMat.toFixed(0)}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-purple-300">
                      {row.ur.toFixed(1)}{' '}
                      <span className={ratioColorClass(row.ur, row.base.oldUr)}>
                        ({formatRatioPct(row.ur, row.base.oldUr)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldUr.toFixed(1)}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-slate-100">
                      {row.res.toFixed(1)}{' '}
                      <span className={ratioColorClass(row.res, row.base.oldRes)}>
                        ({formatRatioPct(row.res, row.base.oldRes)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldRes.toFixed(1)}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-slate-100">
                      {row.eq.toFixed(0)}{' '}
                      <span className={ratioColorClass(row.eq, row.base.oldEq)}>
                        ({formatRatioPct(row.eq, row.base.oldEq)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldEq.toFixed(0)}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="text-slate-100">
                      {row.spd.toFixed(0)}{' '}
                      <span className={ratioColorClass(row.spd, row.base.oldSpd)}>
                        ({formatRatioPct(row.spd, row.base.oldSpd)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">旧 {row.base.oldSpd.toFixed(0)}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="text-slate-100">
                      {Math.round(row.stone).toLocaleString()}{' '}
                      <span className={ratioColorClass(row.stone, row.base.oldStone)}>
                        ({formatRatioPct(row.stone, row.base.oldStone)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      旧 {Math.round(row.base.oldStone).toLocaleString()}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export { DEFAULT_ECONOMY_CONFIG };
