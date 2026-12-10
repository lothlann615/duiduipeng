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
  floatingBurstText?: string | null;
  fastMode: boolean;
}

// Convert cell index (0..8) to SVG percentage center coordinates (viewBox 0 0 300 300)
function cellCenter(idx: number): { x: number; y: number } {
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: 46 + col * 104,
    y: 46 + row * 104,
  };
}

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  selectedLuckyEgg,
  phase,
  highlightedCells,
  highlightKind,
  activeLines,
  activeCallout,
  floatingBurstText,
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

  const burstColor =
    highlightKind === 'pair'
      ? '#38BDF8'
      : highlightKind === 'line'
      ? '#C084FC'
      : highlightKind === 'lucky-egg'
      ? '#34D399'
      : '#FBBF24';

  const burstCoreColor =
    highlightKind === 'pair'
      ? '#E0F2FE'
      : highlightKind === 'line'
      ? '#FAF5FF'
      : '#FFFBEB';

  // Compute centroid for floating reward popup
  const burstCentroid = (() => {
    if (highlightKind === 'full-clear' || highlightKind === 'all-nine') {
      return { x: 150, y: 150 };
    }
    if (highlightedCells.length === 0) return null;
    let sx = 0;
    let sy = 0;
    for (const idx of highlightedCells) {
      const c = cellCenter(idx);
      sx += c.x;
      sy += c.y;
    }
    return {
      x: sx / highlightedCells.length,
      y: sy / highlightedCells.length,
    };
  })();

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
            const dropStagger = cell?.isNewInRound ? Math.min(idx * 0.025, 0.16) : 0;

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
                        initial={{ scale: 0.45, y: -14, opacity: 0 }}
                        animate={{
                          scale: isHighlighted && (highlightKind === 'pair' || highlightKind === 'line' || highlightKind === 'all-nine') ? [1, 1.08, 1] : 1,
                          y: 0,
                          opacity: 1,
                        }}
                        exit={{ scale: 1.28, opacity: 0 }}
                        transition={{
                          duration: animDuration,
                          delay: cell.isNewInRound ? dropStagger : 0,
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

          {/* Overlay Visual FX Layer (zero layout impact) */}
          <svg
            viewBox="0 0 300 300"
            className="pointer-events-none absolute inset-0 w-full h-full z-20 overflow-visible"
            aria-hidden="true"
          >
            {/* Pair Match Connecting Beam */}
            {highlightKind === 'pair' && highlightedCells.length === 2 && (
              <>
                {(() => {
                  const p1 = cellCenter(highlightedCells[0]);
                  const p2 = cellCenter(highlightedCells[1]);
                  return (
                    <g>
                      <motion.line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#38BDF8"
                        strokeWidth="12"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 0.45 }}
                        transition={{ duration: fastMode ? 0.14 : 0.24 }}
                      />
                      <motion.line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#E0F2FE"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 0.95 }}
                        transition={{ duration: fastMode ? 0.14 : 0.24 }}
                      />
                    </g>
                  );
                })()}
              </>
            )}

            {/* Line Match Dual-Layer Laser Beam */}
            {activeLines.map((line, i) => {
              const start = cellCenter(line[0]);
              const end = cellCenter(line[2]);
              return (
                <g key={`${line.join('-')}-${i}`}>
                  <motion.line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#A855F7"
                    strokeWidth="16"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.45 }}
                    transition={{ duration: fastMode ? 0.14 : 0.24 }}
                  />
                  <motion.line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#FAF5FF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.98 }}
                    transition={{ duration: fastMode ? 0.14 : 0.24 }}
                  />
                </g>
              );
            })}

            {/* Shockwave Ring for Full Clear / All Nine */}
            {(highlightKind === 'full-clear' || highlightKind === 'all-nine') && (
              <g>
                <motion.circle
                  cx={150}
                  cy={150}
                  r={24}
                  fill="none"
                  stroke={highlightKind === 'all-nine' ? '#FBBF24' : '#C084FC'}
                  strokeWidth="8"
                  initial={{ scale: 0.2, opacity: 0.95 }}
                  animate={{ scale: 5.8, opacity: 0 }}
                  transition={{ duration: fastMode ? 0.22 : 0.48, ease: 'easeOut' }}
                  style={{ transformOrigin: '150px 150px' }}
                />
                <motion.circle
                  cx={150}
                  cy={150}
                  r={18}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="3"
                  initial={{ scale: 0.2, opacity: 0.9 }}
                  animate={{ scale: 4.8, opacity: 0 }}
                  transition={{ duration: fastMode ? 0.2 : 0.42, delay: 0.05, ease: 'easeOut' }}
                  style={{ transformOrigin: '150px 150px' }}
                />
              </g>
            )}

            {/* Burst Rings + Starburst Particles on Highlighted Cells */}
            {highlightKind !== 'none' &&
              highlightedCells.map((cellIdx) => {
                const c = cellCenter(cellIdx);
                return (
                  <g key={`fx-${highlightKind}-${cellIdx}`}>
                    <motion.circle
                      cx={c.x}
                      cy={c.y}
                      r={14}
                      fill="none"
                      stroke={burstColor}
                      strokeWidth="4"
                      initial={{ scale: 0.4, opacity: 0.95 }}
                      animate={{ scale: 2.8, opacity: 0 }}
                      transition={{ duration: fastMode ? 0.18 : 0.42, ease: 'easeOut' }}
                      style={{ transformOrigin: `${c.x}px ${c.y}px` }}
                    />
                    {SPARK_ANGLES.map((deg) => {
                      const rad = (deg * Math.PI) / 180;
                      const dx = Math.cos(rad) * 34;
                      const dy = Math.sin(rad) * 34;
                      return (
                        <motion.circle
                          key={deg}
                          cx={c.x}
                          cy={c.y}
                          r={3.2}
                          fill={deg % 90 === 0 ? burstCoreColor : burstColor}
                          initial={{ x: 0, y: 0, scale: 1.2, opacity: 1 }}
                          animate={{ x: dx, y: dy, scale: 0.1, opacity: 0 }}
                          transition={{ duration: fastMode ? 0.18 : 0.4, ease: 'easeOut' }}
                        />
                      );
                    })}
                  </g>
                );
              })}
          </svg>

          {/* Floating Reward Pop Callout at Centroid */}
          <AnimatePresence>
            {floatingBurstText && burstCentroid && (
              <motion.div
                key={floatingBurstText + '-' + highlightKind}
                initial={{ opacity: 0, y: 8, scale: 0.85 }}
                animate={{ opacity: 1, y: -14, scale: 1 }}
                exit={{ opacity: 0, y: -26 }}
                transition={{ duration: fastMode ? 0.16 : 0.28 }}
                style={{
                  left: `${(burstCentroid.x / 300) * 100}%`,
                  top: `${(burstCentroid.y / 300) * 100}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-amber-400/70 text-xs font-bold text-amber-300 shadow-lg whitespace-nowrap font-mono-tabular"
              >
                {floatingBurstText}
              </motion.div>
            )}
          </AnimatePresence>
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
