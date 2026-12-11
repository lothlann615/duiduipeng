import React from 'react';
import { RunStats } from '../types/game';
import { OpenedChestRewards } from '../utils/exportReport';
import { ChestArtwork } from './EggArtwork';

interface SummaryModalProps {
  isOpen: boolean;
  stats: RunStats;
  remainingBoardCount: number;
  openedRewards?: OpenedChestRewards;
  onClose: () => void;
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  isOpen,
  stats,
  remainingBoardCount,
  openedRewards,
  onClose,
}) => {
  if (!isOpen) return null;

  const extraDrops = stats.totalDrops - stats.baseDrops;
  const totalTickets =
    (openedRewards?.ticketDirect ?? 0) + (openedRewards?.ticketFromBox ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#132238] border border-amber-500/40 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-700/70">
          <h2 id="summary-modal-title" className="text-xl font-bold text-slate-100">
            本局投入结算
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            共经历 {stats.roundsPlayed} 轮判定 · 剩余次数已归零
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Base vs Total Drops */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#0B1526] border border-slate-800 p-3.5">
              <div className="text-xs text-slate-400">基础投入次数</div>
              <div className="mt-1 text-2xl font-bold text-slate-100 font-mono-tabular">
                {stats.baseDrops}
              </div>
            </div>
            <div className="rounded-xl bg-[#0B1526] border border-slate-800 p-3.5">
              <div className="text-xs text-slate-400">额外获得次数</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400 font-mono-tabular">
                +{extraDrops}
              </div>
            </div>
            <div className="rounded-xl bg-[#0B1526] border border-amber-500/30 p-3.5">
              <div className="text-xs text-amber-300/90">实际总投入次数</div>
              <div className="mt-1 text-2xl font-bold text-amber-400 font-mono-tabular">
                {stats.totalDrops}
              </div>
            </div>
          </div>

          {/* Elimination breakdown */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2.5">
              消除与特殊触发汇总
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-sm">
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">相同（两消）</span>
                <span className="font-mono-tabular font-bold text-sky-300">{stats.pairCount}</span>
              </div>
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">一线</span>
                <span className="font-mono-tabular font-bold text-purple-300">{stats.lineCount}</span>
              </div>
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">全消</span>
                <span className="font-mono-tabular font-bold text-amber-300">{stats.fullClearCount}</span>
              </div>
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">归位</span>
                <span className="font-mono-tabular font-bold text-amber-400">{stats.allNineCount}</span>
              </div>
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">幸运彩蛋</span>
                <span className="font-mono-tabular font-bold text-emerald-300">{stats.luckyEggHits}</span>
              </div>
              <div className="rounded-lg bg-[#0B1526] px-3 py-2.5 flex items-center justify-between">
                <span className="text-slate-400 text-xs">幸运怀表</span>
                <span className="font-mono-tabular font-bold text-amber-200">{stats.watchHits}</span>
              </div>
            </div>
          </div>

          {/* Chest rewards */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2.5">
              本局累积宝箱奖励
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#0B1526] border border-blue-500/30 p-3 flex items-center gap-3">
                <ChestArtwork tier="blue" className="w-9 h-9 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">蓝色宝箱</div>
                  <div className="text-lg font-bold text-blue-300 font-mono-tabular">
                    ×{stats.chests.blue}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1526] border border-purple-500/30 p-3 flex items-center gap-3">
                <ChestArtwork tier="purple" className="w-9 h-9 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">紫色宝箱</div>
                  <div className="text-lg font-bold text-purple-300 font-mono-tabular">
                    ×{stats.chests.purple}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1526] border border-amber-500/30 p-3 flex items-center gap-3">
                <ChestArtwork tier="gold" className="w-9 h-9 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">金色宝箱</div>
                  <div className="text-lg font-bold text-amber-300 font-mono-tabular">
                    ×{stats.chests.gold}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Chest opened rewards */}
          {openedRewards && openedRewards.totalChestsOpened > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-semibold text-slate-300">
                  全部宝箱开启奖励（共 {openedRewards.totalChestsOpened} 箱）
                </span>
                {openedRewards.ticketBoxesOpened > 0 && (
                  <span className="text-slate-400 font-mono-tabular">
                    含兑换券宝箱 ×{openedRewards.ticketBoxesOpened}
                    {openedRewards.ticketBoxJackpots > 0
                      ? `（暴击 ${openedRewards.ticketBoxJackpots} 次）`
                      : ''}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
                <div className="rounded-lg bg-[#0B1526] border border-amber-500/30 px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-amber-300">兑换券</span>
                  <span className="font-bold text-amber-300">{totalTickets}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-slate-400">提交材料</span>
                  <span className="font-semibold text-slate-100">{openedRewards.mat}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-purple-300">UR碎片</span>
                  <span className="font-semibold text-purple-300">{openedRewards.ur}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-slate-400">紫资源箱</span>
                  <span className="font-semibold text-slate-100">{openedRewards.res}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-slate-400">传说晶石</span>
                  <span className="font-semibold text-slate-100">{openedRewards.eq}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-sans text-slate-400">5m加速</span>
                  <span className="font-semibold text-slate-100">{openedRewards.spd}</span>
                </div>
                <div className="rounded-lg bg-[#0B1526] px-2.5 py-2 flex items-center justify-between gap-1 col-span-2">
                  <span className="font-sans text-slate-400">强化石</span>
                  <span className="font-semibold text-slate-100">
                    {openedRewards.stone.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          <p className="text-xs text-slate-400">
            棋盘当前保留 <span className="font-mono-tabular font-semibold text-slate-200">{remainingBoardCount}</span> 个未消除彩蛋，将在下次投入时继续参与消除。
          </p>
        </div>

        <div className="px-6 py-4 border-t border-slate-700/70 bg-[#0F1B2E] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg text-sm font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            确认并继续
          </button>
        </div>
      </div>
    </div>
  );
};
