import React, { useState } from 'react';
import { Clock, Download, Github, RefreshCw, SlidersHorizontal } from 'lucide-react';
import {
  EqualSpendStrategyResult,
  GameConfig,
  ProbabilityModeResult,
  ProbabilityReport,
} from '../types/game';
import { ChestArtwork } from './EggArtwork';

interface ProbabilityViewProps {
  config: GameConfig;
  report: ProbabilityReport | null;
  isCalculating: boolean;
  onRecalculate: (trials: number) => void;
  onOpenConfig: () => void;
  onExportCsv: () => void;
  onOpenPresetSync: () => void;
}

function formatDuration(ms: number): string {
  const sec = ms / 1000;
  if (sec < 60) {
    return `${sec.toFixed(1)} 秒`;
  }
  const mins = Math.floor(sec / 60);
  const remSec = Math.round(sec % 60);
  return `${mins} 分 ${remSec.toString().padStart(2, '0')} 秒`;
}

export const ProbabilityView: React.FC<ProbabilityViewProps> = ({
  config,
  report,
  isCalculating,
  onRecalculate,
  onOpenConfig,
  onExportCsv,
  onOpenPresetSync,
}) => {
  const [boardMode, setBoardMode] = useState<'carryOver' | 'emptyStart'>('carryOver');
  const [selectedBudget, setSelectedBudget] = useState<10 | 30 | 50>(10);

  const rows: ProbabilityModeResult[] = report
    ? boardMode === 'carryOver'
      ? report.carryOverResults
      : report.emptyStartResults
    : [];

  const keyRows = rows.filter(
    (r) => r.multiplier === 'fill' || r.multiplier === 10 || r.multiplier === 50
  );
  const equalSpendRows: EqualSpendStrategyResult[] = (report?.equalSpendResults ?? []).filter(
    (r) => r.budget === selectedBudget
  );

  const formatPct = (val: number) => {
    if (val > 0 && val < 0.01) return '< 0.01%';
    return `${val.toFixed(2)}%`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Controls */}
      <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">
            各投入方式消除触发概率与期望分析
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            依据当前配置实时蒙特卡洛测算（{report ? `每档 ${report.trialsPerMode.toLocaleString()} 局` : '测算中'}）
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            包含普通模式预计耗时与同等投入策略对比
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Board Carryover Mode Switch */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1526] border border-slate-800">
            <button
              type="button"
              onClick={() => setBoardMode('carryOver')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                boardMode === 'carryOver'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              连续保留棋盘（稳态）
            </button>
            <button
              type="button"
              onClick={() => setBoardMode('emptyStart')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                boardMode === 'emptyStart'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              空棋盘起手（首局）
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            调整奖励配置
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            导出配置与期望
          </button>

          <button
            type="button"
            onClick={onOpenPresetSync}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 transition-colors whitespace-nowrap"
          >
            <Github className="w-3.5 h-3.5" />
            设为 GitHub 默认
          </button>

          <button
            type="button"
            disabled={isCalculating}
            onClick={() => onRecalculate(15000)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCalculating ? 'animate-spin' : ''}`} />
            {isCalculating ? '测算中…' : '高精度重算'}
          </button>
        </div>
      </div>

      {/* Main Probability & Duration Table */}
      <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-100">
            补全 / 十连 / 三十连 / 五十连触发概率与预计耗时
          </h2>
          <span className="text-xs text-slate-400">
            {boardMode === 'carryOver'
              ? '连续游玩口径：保留上局未消除彩蛋'
              : '独立首局口径：从完全空棋盘开始'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0F1B2E] text-xs text-slate-400">
                <th className="py-3.5 px-5 font-semibold whitespace-nowrap">投入方式</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">平均实际投入</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap text-sky-300">相同（两消）</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap text-purple-300">一线（三连）</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap text-amber-300">全消清空</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap text-amber-400">九色归位</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">场均宝箱产出</th>
                <th className="py-3.5 px-5 font-semibold whitespace-nowrap text-emerald-300">普通模式预计耗时</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {isCalculating && rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-400">
                    正在运行模拟测算…
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.multiplier}
                    className={`hover:bg-[#0B1526]/50 transition-colors ${
                      row.multiplier === 30 ? 'opacity-90' : ''
                    }`}
                  >
                    <td className="py-4 px-5 font-bold text-slate-100 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-4 px-4 font-mono-tabular text-slate-200 whitespace-nowrap">
                      <div>{row.avgTotalDrops.toFixed(2)} 次</div>
                      <div className="text-[11px] text-amber-300/90">
                        均幸运蛋 {row.luckyEggAvgCount.toFixed(1)} 个
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono-tabular whitespace-nowrap">
                      <div className="font-bold text-sky-300">{formatPct(row.pairTriggerRate)}</div>
                      <div className="text-[11px] text-slate-400">均 {row.pairAvgCount.toFixed(2)} 次</div>
                    </td>
                    <td className="py-4 px-4 font-mono-tabular whitespace-nowrap">
                      <div className="font-bold text-purple-300">{formatPct(row.lineTriggerRate)}</div>
                      <div className="text-[11px] text-slate-400">均 {row.lineAvgCount.toFixed(3)} 次</div>
                    </td>
                    <td className="py-4 px-4 font-mono-tabular whitespace-nowrap">
                      <div className="font-bold text-amber-300">{formatPct(row.fullClearTriggerRate)}</div>
                      <div className="text-[11px] text-slate-400">均 {row.fullClearAvgCount.toFixed(3)} 次</div>
                    </td>
                    <td className="py-4 px-4 font-mono-tabular whitespace-nowrap">
                      <div className="font-bold text-amber-400">{formatPct(row.allNineTriggerRate)}</div>
                      <div className="text-[11px] text-slate-400">均 {row.allNineAvgCount.toFixed(3)} 次</div>
                    </td>
                    <td className="py-4 px-4 font-mono-tabular whitespace-nowrap text-xs">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-blue-300">
                          <ChestArtwork tier="blue" className="w-4 h-4" />
                          {row.avgBlueChests.toFixed(2)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-purple-300">
                          <ChestArtwork tier="purple" className="w-4 h-4" />
                          {row.avgPurpleChests.toFixed(2)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <ChestArtwork tier="gold" className="w-4 h-4" />
                          {row.avgGoldChests.toFixed(2)}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-5 font-mono-tabular whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {formatDuration(row.avgDurationMs)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        含转盘 {row.watchAvgCount.toFixed(2)} 次
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Equal Base Spend Comparison Section */}
      <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              同等彩蛋币投入策略期望对比（连续游玩稳态）
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              对比相近预算下，连续「补全」与高倍率连抽在消除期望、宝箱产出和耗时上的差异
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1526] border border-slate-800 self-start sm:self-auto">
            {([10, 30, 50] as const).map((budget) => (
              <button
                key={budget}
                type="button"
                onClick={() => setSelectedBudget(budget)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono-tabular transition-colors whitespace-nowrap ${
                  selectedBudget === budget
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                同花 {budget} 币
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0F1B2E] text-xs text-slate-400">
                <th className="py-3 px-5 font-semibold whitespace-nowrap">抽取方式（均花 {selectedBudget} 币）</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">总投入期望</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap text-sky-300">两消期望次数</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap text-purple-300">一线期望（触发率）</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap text-amber-300">全消期望（触发率）</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap text-amber-400">归位期望（触发率）</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">宝箱总产出期望</th>
                <th className="py-3 px-5 font-semibold whitespace-nowrap text-emerald-300">普通模式总耗时</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {equalSpendRows.map((row) => (
                <tr key={row.strategyLabel} className="hover:bg-[#0B1526]/50 transition-colors">
                  <td className="py-3.5 px-5 font-bold text-slate-100 whitespace-nowrap">
                    <div>{row.strategyLabel}</div>
                    <div className="text-[11px] font-normal text-slate-400 font-mono-tabular">
                      实花 {row.avgBaseCost.toFixed(1)} 币
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-slate-200 whitespace-nowrap">
                    {row.avgTotalDrops.toFixed(2)} 次
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-sky-300 font-semibold whitespace-nowrap">
                    {row.pairAvgCount.toFixed(2)} 次
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap">
                    <span className="font-bold text-purple-300">{row.lineAvgCount.toFixed(3)} 次</span>
                    <span className="text-xs text-slate-400 ml-1.5">({formatPct(row.lineTriggerRate)})</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap">
                    <span className="font-bold text-amber-300">{row.fullClearAvgCount.toFixed(3)} 次</span>
                    <span className="text-xs text-slate-400 ml-1.5">({formatPct(row.fullClearTriggerRate)})</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap">
                    <span className="font-bold text-amber-400">{row.allNineAvgCount.toFixed(3)} 次</span>
                    <span className="text-xs text-slate-400 ml-1.5">({formatPct(row.allNineTriggerRate)})</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap text-xs">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-blue-300">
                        <ChestArtwork tier="blue" className="w-4 h-4" />
                        {row.avgBlueChests.toFixed(2)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-purple-300">
                        <ChestArtwork tier="purple" className="w-4 h-4" />
                        {row.avgPurpleChests.toFixed(2)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <ChestArtwork tier="gold" className="w-4 h-4" />
                        {row.avgGoldChests.toFixed(2)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5 font-mono-tabular font-semibold text-emerald-300 whitespace-nowrap">
                    {formatDuration(row.avgDurationMs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual Probability Breakdown for 单抽 / 十连 / 五十连 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            title: '相同（两消）触发率',
            subtitle: `每次消除次数 +${config.pairBonus} · 蓝宝箱 ×1`,
            colorClass: 'bg-sky-400',
            textClass: 'text-sky-300',
            getter: (r: ProbabilityModeResult) => r.pairTriggerRate,
          },
          {
            title: '一线（三连）触发率',
            subtitle: `每条连线次数 +${config.lineBonus} · 紫宝箱 ×1`,
            colorClass: 'bg-purple-400',
            textClass: 'text-purple-300',
            getter: (r: ProbabilityModeResult) => r.lineTriggerRate,
          },
          {
            title: '全消（消除清空）触发率',
            subtitle: `触发后额外次数 +${config.fullClearBonus} · 紫宝箱 ×2`,
            colorClass: 'bg-amber-300',
            textClass: 'text-amber-300',
            getter: (r: ProbabilityModeResult) => r.fullClearTriggerRate,
          },
          {
            title: '归位（9 种全不同）触发率',
            subtitle: `触发后清空棋盘次数 +${config.allNineBonus} · 金宝箱 ×1`,
            colorClass: 'bg-amber-500',
            textClass: 'text-amber-400',
            getter: (r: ProbabilityModeResult) => r.allNineTriggerRate,
          },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5 space-y-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-100">{card.title}</h3>
              <span className="text-xs text-slate-400 font-mono-tabular">{card.subtitle}</span>
            </div>

            <div className="space-y-3">
              {keyRows.map((row) => {
                const pct = card.getter(row);
                return (
                  <div key={row.multiplier} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">{row.label}</span>
                      <span className={`font-mono-tabular font-bold ${card.textClass}`}>
                        {formatPct(pct)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#0B1526] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${card.colorClass}`}
                        style={{ width: `${Math.min(100, Math.max(pct > 0 ? 1.5 : 0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Active Config Footnote */}
      <div className="rounded-2xl bg-[#132238]/80 border border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div>
          当前潜规则：幸运彩蛋 {config.luckyEggAssistRate}% · 一线 {config.lineAssistRate}% · 全消 {config.fullClearAssistRate}% · 归位 {config.allNineAssistRate}%
          <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
          普通模式预计耗时按当前演示节拍估算（含转盘与动画）
        </div>
        {report && (
          <div className="font-mono-tabular text-slate-500">
            测算耗时 {report.durationMs} ms
          </div>
        )}
      </div>
    </div>
  );
};
