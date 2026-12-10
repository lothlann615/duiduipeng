import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { EGG_MAP } from '../constants/gameData';
import { BoardCell, EggId, GamePhase } from '../types/game';
import { PatternArtwork } from './EggArtwork';

interface GameBoardProps {
  board: BoardCell[];
  selectedLuckyEgg: EggId;
  phase: GamePhase;
  highlightedCells: number[];
  highlightKind: 'none' | 'watch' | 'lucky-egg' | 'pair' | 'line' | 'full-clear' | 'all-nine';
  activeLines: [number, number, number][];
  activeCallout: string | null;
  fastMode: boolean;
}

// Convert cell index (0..8) to SVG percentage center coordinates (viewBox 0 0 300 300)
function cellCenter(idx: number): { x: number; y: number } {
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: 50 + col * 100,
    y: 50 + row * 100,
  };
}

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  selectedLuckyEgg,
  phase,
  highlightedCells,
  highlightKind,
  activeLines,
  activeCallout,
  fastMode,
}) => {
  const highlightSet = new Set(highlightedCells);
  const animDuration = fastMode ? 0.14 : 0.22;

  const getCellHighlightClasses = (idx: number, cell: BoardCell) => {
    if (!highlightSet.has(idx)) {
      if (cell?.pattern === 'lucky-watch') {
        return 'ring-2 ring-inset ring-amber-400/80 bg-amber-50/95';
      }
      if (cell && cell.pattern === selectedLuckyEgg) {
        return 'ring-2 ring-inset ring-amber-400/50 bg-[#F8FAFC]';
      }
      return 'bg-[#F8FAFC]';
    }

    switch (highlightKind) {
      case 'watch':
        return 'ring-4 ring-inset ring-amber-400 bg-amber-50';
      case 'lucky-egg':
        return 'ring-4 ring-inset ring-emerald-400 bg-emerald-50';
      case 'pair':
        return 'ring-4 ring-inset ring-sky-400 bg-sky-50';
      case 'line':
        return 'ring-4 ring-inset ring-purple-400 bg-purple-50';
      case 'all-nine':
      case 'full-clear':
        return 'ring-4 ring-inset ring-amber-400 bg-amber-50';
      default:
        return 'bg-[#F8FAFC]';
    }
  };

  return (
    <div className="relative w-full max-w-[460px] mx-auto select-none">
      {/* Outer tactile board frame */}
      <div className="relative rounded-2xl bg-[#132238] border border-slate-700/70 p-4 sm:p-5 shadow-2xl">
        {/* Strictly locked 3x3 equal-cell grid */}
        <div className="relative grid grid-cols-3 grid-rows-3 gap-3 sm:gap-4 w-full aspect-square">
          {board.map((cell, idx) => {
            const isLuckyEgg = cell !== null && cell.pattern === selectedLuckyEgg;
            const isHighlighted = highlightSet.has(idx);
            const eggMeta =
              cell && cell.pattern !== 'lucky-watch' ? EGG_MAP[cell.pattern] : null;

            return (
              <div
                key={idx}
                className={`relative w-full h-full min-w-0 min-h-0 rounded-xl border transition-colors duration-200 overflow-hidden ${
                  cell
                    ? `border-slate-200/80 shadow-sm ${getCellHighlightClasses(idx, cell)}`
                    : 'border-slate-700/60 bg-[#0B1526]/75 shadow-inner'
                }`}
              >
                {/* Empty slot subtle dot */}
                {!cell && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-700/60" aria-hidden="true" />
                  </div>
                )}

                {/* Piece container strictly pinned inside cell bounds */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <AnimatePresence initial={false}>
                    {cell && (
                      <motion.div
                        key={cell.uid}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={{
                          duration: animDuration,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="absolute inset-0 flex flex-col items-center justify-center p-1.5"
                      >
                        <PatternArtwork
                          pattern={cell.pattern}
                          className="w-12 h-12 sm:w-[66px] sm:h-[66px] shrink-0 drop-shadow-sm"
                        />
                        <span className="mt-0.5 text-[11px] sm:text-xs font-semibold text-slate-700 truncate max-w-full px-1 leading-tight">
                          {cell.pattern === 'lucky-watch'
                            ? '幸运怀表'
                            : eggMeta?.shortName}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Subtle corner marker for selected lucky egg */}
                {isLuckyEgg && (
                  <span className="absolute top-1.5 left-1.5 z-10 text-[10px] font-bold leading-none text-amber-700 bg-amber-200/90 px-1 py-0.5 rounded pointer-events-none">
                    幸运
                  </span>
                )}

                {/* Highlight floating delta indicator */}
                {isHighlighted && highlightKind === 'lucky-egg' && (
                  <motion.span
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute top-1.5 right-1.5 z-10 text-[11px] font-bold text-emerald-700 bg-emerald-200 px-1.5 py-0.5 rounded font-mono-tabular pointer-events-none"
                  >
                    +次数
                  </motion.span>
                )}
              </div>
            );
          })}

          {/* SVG Line Overlay for 一线 */}
          {activeLines.length > 0 && (
            <svg
              viewBox="0 0 300 300"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
              aria-hidden="true"
            >
              {activeLines.map((line, i) => {
                const start = cellCenter(line[0]);
                const end = cellCenter(line[2]);
                return (
                  <motion.line
                    key={`${line.join('-')}-${i}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#A855F7"
                    strokeWidth="8"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.9 }}
                    transition={{ duration: fastMode ? 0.16 : 0.28 }}
                  />
                );
              })}
            </svg>
          )}
        </div>

        {/* Fixed-height callout slot below grid so layout never shifts */}
        <div className="mt-3.5 h-9 flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            {activeCallout ? (
              <motion.div
                key={activeCallout}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="text-sm font-semibold text-amber-300 text-center truncate w-full px-3"
              >
                {activeCallout}
              </motion.div>
            ) : (
              <motion.div
                key="idle-hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-xs text-slate-400 text-center truncate w-full px-3"
              >
                {phase === 'IDLE'
                  ? '选定左侧幸运彩蛋与倍率后，点击「开始投入」'
                  : '本轮判定进行中…'}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
