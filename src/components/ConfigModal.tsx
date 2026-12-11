import React, { useEffect, useState } from 'react';
import { Github, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  formatWheelSliceLabels,
  WHEEL_SLICE_COLORS,
} from '../constants/gameData';
import { GameConfig, WheelSlice } from '../types/game';

interface ConfigModalProps {
  isOpen: boolean;
  config: GameConfig;
  disabled: boolean;
  onSave: (nextConfig: GameConfig) => void;
  onSaveAndSyncDefault?: (nextConfig: GameConfig) => void;
  onClose: () => void;
}

type NumericConfigKey =
  | 'pairBonus'
  | 'lineBonus'
  | 'fullClearBonus'
  | 'allNineBonus'
  | 'luckyEggBonus'
  | 'watchProbability'
  | 'luckyEggAssistRate'
  | 'lineAssistRate'
  | 'fullClearAssistRate'
  | 'allNineAssistRate';

interface BonusField {
  key: NumericConfigKey;
  label: string;
  description: string;
  min: number;
  max: number;
  unit: string;
}

const BONUS_FIELDS: BonusField[] = [
  {
    key: 'pairBonus',
    label: '相同（两消）额外次数',
    description: '任意位置出现 2 个相同彩蛋消除时获得，同时附带蓝色宝箱 ×1',
    min: 0,
    max: 20,
    unit: '次',
  },
  {
    key: 'lineBonus',
    label: '一线额外次数',
    description: '3 个相同彩蛋横/竖/斜连成一线时每条获得，同时附带紫色宝箱 ×1',
    min: 0,
    max: 20,
    unit: '次',
  },
  {
    key: 'fullClearBonus',
    label: '全消额外次数',
    description: '两消或一线结算后清空棋盘时额外获得，同时附带紫色宝箱 ×2',
    min: 0,
    max: 20,
    unit: '次',
  },
  {
    key: 'allNineBonus',
    label: '归位额外次数',
    description: '9 个格子出现 9 种不同彩蛋清空棋盘时获得，同时附带金色宝箱 ×1',
    min: 0,
    max: 20,
    unit: '次',
  },
  {
    key: 'luckyEggBonus',
    label: '幸运彩蛋额外次数',
    description: '每投入 1 个当前选定的幸运彩蛋时立即获得',
    min: 0,
    max: 10,
    unit: '次',
  },
];

const PROBABILITY_FIELDS: BonusField[] = [
  {
    key: 'watchProbability',
    label: '幸运怀表出现概率',
    description: '每次投入图案时出现幸运怀表的概率（其余概率均分给 9 种彩蛋）',
    min: 0,
    max: 25,
    unit: '%',
  },
  {
    key: 'luckyEggAssistRate',
    label: '幸运彩蛋出现辅助（潜规则）',
    description: '调整当前幸运彩蛋出率（0% 为均匀 1/9，正数提高、负数降低，-100% 为不主动产出）',
    min: -100,
    max: 80,
    unit: '%',
  },
  {
    key: 'lineAssistRate',
    label: '一线辅助概率（潜规则）',
    description: '本轮有可成线空位时，按该概率引导凑出 1 条三连一线（设为 0% 即纯随机）',
    min: 0,
    max: 80,
    unit: '%',
  },
  {
    key: 'fullClearAssistRate',
    label: '全消辅助概率（潜规则）',
    description: '棋盘具备成对/一线清盘条件时，按该概率引导配对出整盘全消',
    min: 0,
    max: 80,
    unit: '%',
  },
  {
    key: 'allNineAssistRate',
    label: '归位辅助概率（潜规则）',
    description: '本轮可将棋盘填满 9 个彩蛋且无重复时，按该概率引导凑齐 9 种不同彩蛋',
    min: 0,
    max: 80,
    unit: '%',
  },
];

interface PercentInputProps {
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  ariaLabel: string;
  onChange: (nextValue: number) => void;
}

const PercentInput: React.FC<PercentInputProps> = ({
  value,
  min,
  max,
  disabled,
  ariaLabel,
  onChange,
}) => {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  return (
    <div className="w-20">
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        aria-label={ariaLabel}
        value={focused ? text : `${value}%`}
        onFocus={(e) => {
          setFocused(true);
          setText(String(value));
          requestAnimationFrame(() => e.target.select());
        }}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^0-9-]/g, '');
          setText(raw);
          if (raw === '' || raw === '-') return;
          const parsed = Number.parseInt(raw, 10);
          if (!Number.isNaN(parsed)) {
            onChange(Math.max(min, Math.min(max, parsed)));
          }
        }}
        onBlur={() => {
          setFocused(false);
          const parsed = Number.parseInt(text, 10);
          if (!Number.isNaN(parsed)) {
            const clamped = Math.max(min, Math.min(max, parsed));
            onChange(clamped);
            setText(String(clamped));
          } else {
            setText(String(value));
          }
        }}
        className={`w-full h-9 rounded-lg bg-[#0B1526] border border-slate-700 px-2 text-center font-mono-tabular text-sm font-bold focus:outline-none focus:border-amber-400 disabled:opacity-50 ${
          value < 0 ? 'text-rose-300' : 'text-amber-300'
        }`}
      />
    </div>
  );
};

export const ConfigModal: React.FC<ConfigModalProps> = ({
  isOpen,
  config,
  disabled,
  onSave,
  onSaveAndSyncDefault,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'basic' | 'assist' | 'wheel'>('basic');
  const [draft, setDraft] = useState<GameConfig>(config);

  useEffect(() => {
    if (isOpen) {
      setDraft({
        ...config,
        wheelSlices: config.wheelSlices.map((s) => ({
          ...s,
          chests: { ...s.chests },
        })),
      });
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const updateBasicValue = (
    key: NumericConfigKey,
    value: number,
    min: number,
    max: number
  ) => {
    const clamped = Math.max(min, Math.min(max, Math.round(value)));
    setDraft((prev) => ({ ...prev, [key]: clamped }));
  };

  const updateSlice = (
    idx: number,
    updater: (slice: WheelSlice) => WheelSlice
  ) => {
    setDraft((prev) => {
      const nextSlices = prev.wheelSlices.map((s, i) => {
        if (i !== idx) return s;
        const updated = updater(s);
        const { label, shortLabel } = formatWheelSliceLabels(
          updated.bonusDrops,
          updated.chests
        );
        return { ...updated, label, shortLabel };
      });
      return { ...prev, wheelSlices: nextSlices };
    });
  };

  const handleAddSlice = () => {
    if (disabled || draft.wheelSlices.length >= 10) return;
    const palette =
      WHEEL_SLICE_COLORS[draft.wheelSlices.length % WHEEL_SLICE_COLORS.length];
    const bonusDrops = 1;
    const chests = { blue: 0, purple: 0, gold: 0 };
    const { label, shortLabel } = formatWheelSliceLabels(bonusDrops, chests);
    const newSlice: WheelSlice = {
      id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label,
      shortLabel,
      bonusDrops,
      chests,
      weight: 10,
      color: palette.color,
      textColor: palette.textColor,
    };
    setDraft((prev) => ({
      ...prev,
      wheelSlices: [...prev.wheelSlices, newSlice],
    }));
  };

  const handleRemoveSlice = (idx: number) => {
    if (disabled || draft.wheelSlices.length <= 2) return;
    setDraft((prev) => ({
      ...prev,
      wheelSlices: prev.wheelSlices.filter((_, i) => i !== idx),
    }));
  };

  const handleReset = () => {
    setDraft({
      ...DEFAULT_CONFIG,
      wheelSlices: DEFAULT_CONFIG.wheelSlices.map((s) => ({
        ...s,
        chests: { ...s.chests },
      })),
    });
  };

  const totalWheelWeight = draft.wheelSlices.reduce(
    (acc, s) => acc + Math.max(0, s.weight),
    0
  );
  const invalidWeights = totalWheelWeight <= 0;

  const handleApply = () => {
    if (invalidWeights) return;
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="config-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#132238] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/70">
          <div>
            <h2 id="config-modal-title" className="text-lg font-bold text-slate-100">
              奖励与概率配置
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              自定义消除额外次数、怀表出现率以及转盘各奖项的内容、数量与权重
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配置弹窗"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tab Control */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B1526] border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('basic')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'basic'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              基础消除次数
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assist')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'assist'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              潜规则与怀表率
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wheel')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'wheel'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              怀表转盘（{draft.wheelSlices.length} 项）
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {disabled && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200">
              当前正在进行投入，请等待本局结束后再修改配置。
            </div>
          )}

          {activeTab === 'basic' ? (
            <div className="divide-y divide-slate-800/80">
              {BONUS_FIELDS.map((field) => {
                const val = draft[field.key];
                return (
                  <div
                    key={field.key}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-100">
                        {field.label}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {field.description}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={disabled || val <= field.min}
                        onClick={() =>
                          updateBasicValue(field.key, val - 1, field.min, field.max)
                        }
                        className="w-9 h-9 rounded-lg bg-[#0B1526] border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 font-semibold transition-colors"
                        aria-label={`减少${field.label}`}
                      >
                        −
                      </button>
                      <div className="w-16 text-center font-mono-tabular text-sm font-bold text-amber-300">
                        {field.unit === '%' ? `${val}%` : `+${val} ${field.unit}`}
                      </div>
                      <button
                        type="button"
                        disabled={disabled || val >= field.max}
                        onClick={() =>
                          updateBasicValue(field.key, val + 1, field.min, field.max)
                        }
                        className="w-9 h-9 rounded-lg bg-[#0B1526] border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 font-semibold transition-colors"
                        aria-label={`增加${field.label}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : activeTab === 'assist' ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0B1526]/80 border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-400">
                  辅助优先级：归位 → 全消 → 一线；关闭全部辅助即回归纯粹均匀随机。
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      luckyEggAssistRate: 0,
                      lineAssistRate: 0,
                      fullClearAssistRate: 0,
                      allNineAssistRate: 0,
                    }))
                  }
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  全部设为 0%（纯随机）
                </button>
              </div>

              <div className="divide-y divide-slate-800/80">
                {PROBABILITY_FIELDS.map((field) => {
                  const val = draft[field.key];
                  const luckyCondProb =
                    draft.luckyEggAssistRate >= 0
                      ? 1 / 9 + (8 / 9) * (draft.luckyEggAssistRate / 100)
                      : (1 / 9) * Math.max(0, 1 + draft.luckyEggAssistRate / 100);
                  const effectiveLuckyPct = (
                    (100 - draft.watchProbability) *
                    luckyCondProb
                  ).toFixed(1);
                  return (
                    <div
                      key={field.key}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">
                          {field.label}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {field.key === 'luckyEggAssistRate'
                            ? `${field.description}；当前单格综合出率约 ${effectiveLuckyPct}%`
                            : field.description}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={disabled || val <= field.min}
                          onClick={() =>
                            updateBasicValue(field.key, val - 1, field.min, field.max)
                          }
                          className="w-9 h-9 rounded-lg bg-[#0B1526] border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 font-semibold transition-colors"
                          aria-label={`减少${field.label}`}
                        >
                          −
                        </button>
                        <PercentInput
                          value={val}
                          min={field.min}
                          max={field.max}
                          disabled={disabled}
                          ariaLabel={`${field.label}数值`}
                          onChange={(nextVal) =>
                            updateBasicValue(field.key, nextVal, field.min, field.max)
                          }
                        />
                        <button
                          type="button"
                          disabled={disabled || val >= field.max}
                          onClick={() =>
                            updateBasicValue(field.key, val + 1, field.min, field.max)
                          }
                          className="w-9 h-9 rounded-lg bg-[#0B1526] border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 font-semibold transition-colors"
                          aria-label={`增加${field.label}`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  总权重：<span className="font-mono-tabular font-semibold text-slate-200">{totalWheelWeight}</span>
                  <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                  <span>单项概率 = 权重 ÷ 总权重</span>
                </div>
                <button
                  type="button"
                  disabled={disabled || draft.wheelSlices.length >= 10}
                  onClick={handleAddSlice}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-amber-300 hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加奖项
                </button>
              </div>

              {invalidWeights && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200">
                  至少需要一项转盘奖励的权重大于 0，才能保存配置。
                </div>
              )}

              <div className="space-y-3">
                {draft.wheelSlices.map((slice, idx) => {
                  const pct =
                    totalWheelWeight > 0
                      ? ((Math.max(0, slice.weight) / totalWheelWeight) * 100).toFixed(1)
                      : '0.0';

                  return (
                    <div
                      key={slice.id}
                      className="rounded-xl bg-[#0B1526]/90 border border-slate-800 p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                            style={{ backgroundColor: slice.color }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {idx + 1}. {slice.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-mono-tabular text-amber-300 font-semibold">
                            概率 {pct}%
                          </span>
                          <button
                            type="button"
                            disabled={disabled || draft.wheelSlices.length <= 2}
                            onClick={() => handleRemoveSlice(idx)}
                            aria-label={`删除奖项 ${idx + 1}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 disabled:opacity-30 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-400">权重</span>
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            disabled={disabled}
                            value={slice.weight}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(1000, Number(e.target.value) || 0));
                              updateSlice(idx, (s) => ({ ...s, weight: nextVal }));
                            }}
                            className="w-full rounded-lg bg-[#132238] border border-slate-700 px-2.5 py-1.5 text-slate-100 font-mono-tabular focus:outline-none focus:border-amber-400 disabled:opacity-50"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-emerald-300/90">额外次数</span>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            disabled={disabled}
                            value={slice.bonusDrops}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(50, Math.round(Number(e.target.value) || 0)));
                              updateSlice(idx, (s) => ({ ...s, bonusDrops: nextVal }));
                            }}
                            className="w-full rounded-lg bg-[#132238] border border-slate-700 px-2.5 py-1.5 text-slate-100 font-mono-tabular focus:outline-none focus:border-amber-400 disabled:opacity-50"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-blue-300/90">蓝宝箱数</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={disabled}
                            value={slice.chests.blue}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0)));
                              updateSlice(idx, (s) => ({
                                ...s,
                                chests: { ...s.chests, blue: nextVal },
                              }));
                            }}
                            className="w-full rounded-lg bg-[#132238] border border-slate-700 px-2.5 py-1.5 text-slate-100 font-mono-tabular focus:outline-none focus:border-amber-400 disabled:opacity-50"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-purple-300/90">紫宝箱数</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={disabled}
                            value={slice.chests.purple}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0)));
                              updateSlice(idx, (s) => ({
                                ...s,
                                chests: { ...s.chests, purple: nextVal },
                              }));
                            }}
                            className="w-full rounded-lg bg-[#132238] border border-slate-700 px-2.5 py-1.5 text-slate-100 font-mono-tabular focus:outline-none focus:border-amber-400 disabled:opacity-50"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-amber-300/90">金宝箱数</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={disabled}
                            value={slice.chests.gold}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0)));
                              updateSlice(idx, (s) => ({
                                ...s,
                                chests: { ...s.chests, gold: nextVal },
                              }));
                            }}
                            className="w-full rounded-lg bg-[#132238] border border-slate-700 px-2.5 py-1.5 text-slate-100 font-mono-tabular focus:outline-none focus:border-amber-400 disabled:opacity-50"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-700/70 bg-[#0F1B2E] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {onSaveAndSyncDefault && (
              <button
                type="button"
                disabled={disabled || invalidWeights}
                onClick={() => {
                  if (invalidWeights) return;
                  onSaveAndSyncDefault(draft);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Github className="w-3.5 h-3.5" />
                保存并设为 GitHub 默认
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              取消
            </button>
            <button
              type="button"
              disabled={disabled || invalidWeights}
              onClick={handleApply}
              className="px-5 py-2 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
