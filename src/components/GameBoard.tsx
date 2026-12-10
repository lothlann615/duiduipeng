import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { EGG_MAP } from '../constants/gameData';
import { BoardCell, EggId, GamePhase } from '../types/game';
import { ChestArtwork, EggCoinArtwork, PatternArtwork } from './EggArtwork';

export interface ActiveBannerInfo {
  kind: 'pair' | 'line' | 'full-clear' | 'all-nine';
  title: string;
  subtitle: string;
  bonusDrops: number;
  chestTier: 'blue' | 'purple' | 'gold';
  chestCount: number;
}

interface GameBoardProps {
  board: BoardCell[];
  selectedLuckyEgg: EggId;
  phase: GamePhase;
  highlightedCells: number[];
  highlightKind: 'none' | 'watch' | 'lucky-egg' | 'pair' | 'line' | 'full-clear' | 'all-nine';
  activeLines: [number, number, number][];
  activeCallout: string | null;
  activeBanner?: ActiveBannerInfo | null;
  luckyEggPerHitBonus?: number;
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

function makeOutlineShadow(strokeColor: string): string {
  return [
    `0 2px 0 ${strokeColor}`,
    `0 -2px 0 ${strokeColor}`,
    `2px 0 0 ${strokeColor}`,
    `-2px 0 0 ${strokeColor}`,
    `1.5px 1.5px 0 ${strokeColor}`,
    `-1.5px 1.5px 0 ${strokeColor}`,
    `1.5px -1.5px 0 ${strokeColor}`,
    `-1.5px -1.5px 0 ${strokeColor}`,
    `0 4px 10px rgba(0, 0, 0, 0.45)`,
  ].join(', ');
}

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  selectedLuckyEgg,
  phase,
  highlightedCells,
  highlightKind,
  activeLines,
  activeCallout,
  activeBanner = null,
  luckyEggPerHitBonus = 1,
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
        return 'ring-4 ring-inset ring-amber-400 bg-amber-50';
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

  const getPieceGlowStyle = (isHighlighted: boolean): React.CSSProperties | undefined => {
    if (!isHighlighted) return undefined;
    switch (highlightKind) {
      case 'pair':
        return {
          filter:
            'drop-shadow(0 0 10px rgba(56, 189, 248, 0.98)) drop-shadow(0 0 22px rgba(37, 99, 235, 0.85))',
        };
      case 'line':
        return {
          filter:
            'drop-shadow(0 0 10px rgba(192, 132, 252, 0.98)) drop-shadow(0 0 22px rgba(147, 51, 234, 0.85))',
        };
      case 'full-clear':
      case 'all-nine':
      case 'watch':
      case 'lucky-egg':
        return {
          filter:
            'drop-shadow(0 0 11px rgba(251, 191, 36, 0.98)) drop-shadow(0 0 24px rgba(245, 158, 11, 0.88))',
        };
      default:
        return undefined;
    }
  };

  const getCellRadialGlow = (isHighlighted: boolean): string | null => {
    if (!isHighlighted) return null;
    switch (highlightKind) {
      case 'pair':
        return 'radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(56,189,248,0.12) 55%, transparent 78%)';
      case 'line':
        return 'radial-gradient(circle, rgba(192,132,252,0.48) 0%, rgba(168,85,247,0.14) 55%, transparent 78%)';
      case 'full-clear':
      case 'all-nine':
      case 'watch':
      case 'lucky-egg':
        return 'radial-gradient(circle, rgba(253,224,71,0.58) 0%, rgba(251,191,36,0.18) 55%, transparent 80%)';
      default:
        return null;
    }
  };

  const burstColor =
    highlightKind === 'pair'
      ? '#38BDF8'
      : highlightKind === 'line'
      ? '#C084FC'
      : '#FBBF24';

  const burstCoreColor =
    highlightKind === 'pair'
      ? '#E0F2FE'
      : highlightKind === 'line'
      ? '#FAF5FF'
      : '#FFFBEB';

  const bannerTheme =
    activeBanner?.kind === 'pair'
      ? {
          ribbon:
            'bg-gradient-to-r from-blue-700/95 via-sky-500/95 to-blue-600/95 border-y-2 border-sky-200/90 shadow-[0_10px_30px_rgba(37,99,235,0.65)]',
          stroke: '#1E3A8A',
          shardLight: 'bg-sky-300/30',
          shardAccent: 'bg-blue-400/35',
          tagBg: 'bg-blue-950/60 text-sky-100 border-sky-300/50',
        }
      : activeBanner?.kind === 'line'
      ? {
          ribbon:
            'bg-gradient-to-r from-purple-800/95 via-fuchsia-500/95 to-violet-700/95 border-y-2 border-purple-200/90 shadow-[0_10px_30px_rgba(147,51,234,0.65)]',
          stroke: '#581C87',
          shardLight: 'bg-fuchsia-300/30',
          shardAccent: 'bg-purple-400/35',
          tagBg: 'bg-purple-950/60 text-purple-100 border-purple-300/50',
        }
      : {
          ribbon:
            'bg-gradient-to-r from-amber-600/95 via-yellow-400/95 to-orange-500/95 border-y-2 border-yellow-100/95 shadow-[0_10px_32px_rgba(245,158,11,0.7)]',
          stroke: '#78350F',
          shardLight: 'bg-yellow-100/35',
          shardAccent: 'bg-amber-300/40',
          tagBg: 'bg-amber-950/60 text-yellow-100 border-yellow-200/60',
        };

  // Compute centroid for floating reward popup (fallback when no banner)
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
            const radialGlow = getCellRadialGlow(isHighlighted);
            const pieceGlowStyle = getPieceGlowStyle(isHighlighted);

            const shouldScaleUp =
              isHighlighted &&
              (highlightKind === 'pair' ||
                highlightKind === 'line' ||
                highlightKind === 'all-nine' ||
                highlightKind === 'full-clear' ||
                highlightKind === 'watch' ||
                highlightKind === 'lucky-egg');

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

                {/* Radial Outer Halo Backdrop behind highlighted piece */}
                {cell && radialGlow && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1.05 }}
                    className="pointer-events-none absolute inset-0"
                    style={{ background: radialGlow }}
                  />
                )}

                {/* Piece container strictly pinned inside cell bounds */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <AnimatePresence initial={false}>
                    {cell && (
                      <motion.div
                        key={cell.uid}
                        initial={{ scale: 0.45, y: -14, opacity: 0 }}
                        animate={{
                          scale: shouldScaleUp ? 1.1 : 1,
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
                        <div style={pieceGlowStyle} className="flex items-center justify-center">
                          <PatternArtwork
                            pattern={cell.pattern}
                            className="w-12 h-12 sm:w-[66px] sm:h-[66px] shrink-0 drop-shadow-sm"
                          />
                        </div>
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

            {/* Shockwave Ring for Full Clear / All Nine (Gold) */}
            {(highlightKind === 'full-clear' || highlightKind === 'all-nine') && (
              <g>
                <motion.circle
                  cx={150}
                  cy={150}
                  r={24}
                  fill="none"
                  stroke="#FBBF24"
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

          {/* Figure-2 Style Lucky Egg Callout & Sunburst Overlay per triggered cell */}
          <AnimatePresence>
            {highlightKind === 'lucky-egg' &&
              highlightedCells.map((cellIdx) => {
                const c = cellCenter(cellIdx);
                return (
                  <motion.div
                    key={`lucky-callout-${cellIdx}`}
                    initial={{ opacity: 0, scale: 0.72, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -12 }}
                    transition={{ duration: fastMode ? 0.15 : 0.25, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      left: `${(c.x / 300) * 100}%`,
                      top: `${(c.y / 300) * 100}%`,
                    }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[34%] flex flex-col items-center"
                  >
                    {/* Warm sunburst backdrop */}
                    <div
                      className="pointer-events-none absolute -inset-4 rounded-full opacity-90 blur-[2px]"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(254,240,138,0.82) 0%, rgba(250,204,21,0.4) 45%, transparent 72%)',
                      }}
                    />

                    {/* Sparkle stars */}
                    <span
                      className="absolute -top-2 -left-1 text-yellow-100 text-xs sm:text-sm drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]"
                      aria-hidden="true"
                    >
                      ✦
                    </span>
                    <span
                      className="absolute -top-1 -right-1 text-yellow-100 text-xs sm:text-sm drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]"
                      aria-hidden="true"
                    >
                      ✦
                    </span>

                    {/* Floating coin + bonus delta */}
                    <motion.div
                      initial={{ y: 4 }}
                      animate={{ y: -2 }}
                      transition={{ duration: fastMode ? 0.16 : 0.3 }}
                      className="relative z-10 flex items-center gap-0.5 mb-0.5"
                    >
                      <EggCoinArtwork className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
                      <span
                        className="text-sm sm:text-base font-black text-white font-mono-tabular leading-none"
                        style={{ textShadow: makeOutlineShadow('#78350F') }}
                      >
                        +{luckyEggPerHitBonus}
                      </span>
                    </motion.div>

                    {/* Golden horizontal ribbon labeled 幸运彩蛋 */}
                    <div
                      className="relative z-10 w-full py-0.5 px-2 text-center"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(245,158,11,0) 0%, rgba(250,204,21,0.95) 16%, rgba(253,224,71,0.98) 50%, rgba(250,204,21,0.95) 84%, rgba(245,158,11,0) 100%)',
                      }}
                    >
                      <span
                        className="text-[11px] sm:text-xs font-black text-white tracking-wide whitespace-nowrap"
                        style={{ textShadow: makeOutlineShadow('#78350F') }}
                      >
                        幸运彩蛋
                      </span>
                    </div>
                  </motion.div>
                );
              })}
          </AnimatePresence>

          {/* Figure-1 Style Tilted Center Elimination Banner */}
          <AnimatePresence>
            {activeBanner && (
              <motion.div
                key={`${activeBanner.kind}-${activeBanner.title}-${activeBanner.bonusDrops}-${activeBanner.chestCount}`}
                initial={{ opacity: 0, scale: 0.72, rotate: -4.5 }}
                animate={{ opacity: 1, scale: 1, rotate: -2.5 }}
                exit={{ opacity: 0, scale: 1.08, rotate: -1.5 }}
                transition={{ duration: fastMode ? 0.15 : 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute -inset-x-3 sm:-inset-x-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
              >
                {/* Protruding bold uppercase title across upper ribbon edge */}
                <div
                  className="relative z-20 -mb-2.5 sm:-mb-3 px-2 text-center text-2xl sm:text-[30px] font-black italic uppercase tracking-wider text-white leading-none whitespace-nowrap"
                  style={{ textShadow: makeOutlineShadow(bannerTheme.stroke) }}
                >
                  {activeBanner.title}
                </div>

                {/* Full-width colored ribbon */}
                <div
                  className={`relative w-full py-2 sm:py-2.5 px-4 flex flex-col items-center justify-center overflow-hidden rounded-sm ${bannerTheme.ribbon}`}
                >
                  {/* Decorative geometric shards on left & right */}
                  <div
                    className={`pointer-events-none absolute -left-3 top-0 bottom-0 w-14 skew-x-[-22deg] ${bannerTheme.shardLight}`}
                    aria-hidden="true"
                  />
                  <div
                    className={`pointer-events-none absolute right-2 top-0 bottom-0 w-10 skew-x-[-22deg] ${bannerTheme.shardAccent}`}
                    aria-hidden="true"
                  />
                  <div
                    className={`pointer-events-none absolute -right-4 top-0 bottom-0 w-12 skew-x-[18deg] ${bannerTheme.shardLight}`}
                    aria-hidden="true"
                  />

                  {/* Reward icons row: [EggCoin] + [Chest] */}
                  <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-4 pt-1">
                    <div className="relative flex items-center">
                      <EggCoinArtwork className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" />
                      <span
                        className="-ml-1.5 mt-3 text-lg sm:text-xl font-black text-white font-mono-tabular leading-none"
                        style={{ textShadow: makeOutlineShadow(bannerTheme.stroke) }}
                      >
                        {activeBanner.bonusDrops}
                      </span>
                    </div>

                    <span
                      className="text-xl sm:text-2xl font-black text-white leading-none"
                      style={{ textShadow: makeOutlineShadow(bannerTheme.stroke) }}
                    >
                      +
                    </span>

                    <div className="relative flex items-center">
                      <ChestArtwork
                        tier={activeBanner.chestTier}
                        className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
                      />
                      <span
                        className="-ml-1 mt-3 text-lg sm:text-xl font-black text-white font-mono-tabular leading-none"
                        style={{ textShadow: makeOutlineShadow(bannerTheme.stroke) }}
                      >
                        {activeBanner.chestCount}
                      </span>
                    </div>
                  </div>

                  {/* Subtle Chinese subtitle */}
                  <div
                    className={`relative z-10 mt-1 px-2 py-0.5 rounded border text-[10px] sm:text-[11px] font-bold tracking-wide leading-none ${bannerTheme.tagBg}`}
                  >
                    {activeBanner.subtitle}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Reward Pop Callout at Centroid (fallback when no banner) */}
          <AnimatePresence>
            {!activeBanner &&
              highlightKind !== 'lucky-egg' &&
              floatingBurstText &&
              burstCentroid && (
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

