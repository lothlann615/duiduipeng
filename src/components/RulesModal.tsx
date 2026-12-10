import React from 'react';
import { X } from 'lucide-react';
import { GameConfig } from '../types/game';

interface RulesModalProps {
  isOpen: boolean;
  config: GameConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, config, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#132238] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/70">
          <h2 id="rules-modal-title" className="text-lg font-bold text-slate-100">
            彩蛋对对碰规则说明
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭规则弹窗"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-300 leading-relaxed">
          <section>
            <h3 className="text-base font-bold text-amber-300 mb-1.5">01. 投入与幸运彩蛋</h3>
            <ul className="space-y-1.5 list-disc pl-5 text-slate-300">
              <li>棋盘为 3×3 九宫格，投入图案包含 9 种彩蛋与 1 种幸运怀表（出现概率 {config.watchProbability}%）。</li>
              <li>每次开始前需选定 1 种幸运彩蛋（投入过程中不可更换）。支持「补全」（补齐棋盘上所有空位至 9 格，消耗对应空位数彩蛋币）及 ×10、×30、×50 倍率投入；可在「奖励配置」中自由调整潜规则辅助概率。</li>
              <li>每轮投入数量取「当前剩余次数 n」与「棋盘空位数」的较小值，投入后 n 减少对应次数。</li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-amber-300 mb-1.5">02. 幸运怀表与幸运彩蛋判定</h3>
            <ul className="space-y-1.5 list-disc pl-5 text-slate-300">
              <li>本轮投入完成后，优先判定新出现的幸运怀表：弹出转盘并自动转动对应次数，获得额外次数与宝箱，随后移除怀表。</li>
              <li>幸运怀表不参与消除判定，多个怀表不会触发两消/一线，移除怀表后也不会因此触发全消。</li>
              <li>接着统计本轮新投入的幸运彩蛋数量，每出现 1 个获得额外投入次数 +{config.luckyEggBonus}。</li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-amber-300 mb-1.5">03. 棋盘消除与优先级</h3>
            <ul className="space-y-1.5 list-disc pl-5 text-slate-300">
              <li><strong className="text-slate-100">归位</strong>：9 格彩蛋均不相同，清空棋盘并获得次数 +{config.allNineBonus}、金色宝箱 ×1（不再触发全消）。</li>
              <li><strong className="text-slate-100">一线（优先于两消）</strong>：3 个相同彩蛋横/竖/斜连成一线，每条获得次数 +{config.lineBonus}、紫色宝箱 ×1；多条一线共用彩蛋时同时消除并汇总发奖。</li>
              <li><strong className="text-slate-100">两消（相同）</strong>：任意位置存在 2 个相同彩蛋，获得次数 +{config.pairBonus}、蓝色宝箱 ×1；若存在 3 个未排成一线的相同彩蛋，则随机消除其中 2 个。</li>
              <li><strong className="text-slate-100">全消</strong>：通过两消或一线结算后清空棋盘，额外获得次数 +{config.fullClearBonus}、紫色宝箱 ×2。</li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-amber-300 mb-1.5">04. 结算与棋盘继承</h3>
            <p className="text-slate-300">
              若本轮判定结束后剩余次数 n &gt; 0，将继续向空位投入图案；当 n = 0 时弹出本局结算面板。本局结束时，棋盘上未消除的彩蛋将保留至下一次投入使用。
            </p>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-slate-700/70 bg-[#0F1B2E] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
};
