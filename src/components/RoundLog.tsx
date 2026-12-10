import React from 'react';
import { RoundLogEntry } from '../types/game';

interface RoundLogProps {
  entries: RoundLogEntry[];
}

export const RoundLog: React.FC<RoundLogProps> = ({ entries }) => {
  if (entries.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-slate-500 text-center px-4">
        尚未开始投入。点击「开始投入」后，每轮投放、怀表转盘、幸运彩蛋与消除过程将实时记录在此处。
      </div>
    );
  }

  return (
    <div className="h-72 overflow-y-auto pr-1 space-y-2">
      {entries.map((entry) => {
        const markerColor =
          entry.tone === 'special'
            ? 'text-amber-300'
            : entry.tone === 'lucky'
            ? 'text-emerald-300'
            : entry.tone === 'match'
            ? 'text-sky-300'
            : 'text-slate-300';

        return (
          <div
            key={entry.id}
            className="rounded-xl bg-[#0B1526]/85 border border-slate-800/90 px-3.5 py-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`font-semibold ${markerColor}`}>
                第 {entry.roundNumber} 轮
              </span>
              <span className="text-slate-400 truncate">{entry.message}</span>
            </div>
            {entry.highlights.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-slate-300">
                {entry.highlights.map((h, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    {i > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                    <span>{h}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
