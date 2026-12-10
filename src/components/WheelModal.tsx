import React, { useEffect, useRef, useState } from 'react';
import { WHEEL_SLICES } from '../constants/gameData';
import { WheelSlice } from '../types/game';
import { rollWheelSlice } from '../engine/simulation';
import { soundEngine } from '../utils/sound';
import { ChestArtwork, LuckyWatchArtwork } from './EggArtwork';

interface WheelModalProps {
  isOpen: boolean;
  totalSpins: number;
  slices: WheelSlice[];
  fastMode: boolean;
  onEachSpinReward: (slice: WheelSlice) => void;
  onCompleteAll: () => void;
  onSkipRun?: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export const WheelModal: React.FC<WheelModalProps> = ({
  isOpen,
  totalSpins,
  slices,
  fastMode,
  onEachSpinReward,
  onCompleteAll,
  onSkipRun,
}) => {
  const activeSlices = slices.length > 0 ? slices : WHEEL_SLICES;
  const [currentSpin, setCurrentSpin] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastWon, setLastWon] = useState<WheelSlice | null>(null);
  const [wonList, setWonList] = useState<WheelSlice[]>([]);
  const cancelledRef = useRef(false);
  const onEachRef = useRef(onEachSpinReward);
  const onCompleteRef = useRef(onCompleteAll);
  const slicesRef = useRef(activeSlices);
  const fastModeRef = useRef(fastMode);
  const tickTimersRef = useRef<number[]>([]);

  onEachRef.current = onEachSpinReward;
  onCompleteRef.current = onCompleteAll;
  slicesRef.current = activeSlices;
  fastModeRef.current = fastMode;

  const clearTickTimers = () => {
    for (const id of tickTimersRef.current) {
      window.clearTimeout(id);
    }
    tickTimersRef.current = [];
  };

  useEffect(() => {
    if (!isOpen || totalSpins <= 0) {
      clearTickTimers();
      setIsSpinning(false);
      setRotation(0);
      setLastWon(null);
      setWonList([]);
      setCurrentSpin(1);
      return;
    }

    cancelledRef.current = false;
    setCurrentSpin(1);
    setWonList([]);
    setLastWon(null);
    setIsSpinning(false);
    setRotation(0);

    let cumulativeRotation = 0;
    const currentSlices = slicesRef.current;
    const sliceCount = currentSlices.length;
    const sliceAngle = 360 / sliceCount;

    const nextPaint = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      });

    const runQueue = async () => {
      // Ensure the browser paints the 0deg initial state before starting transition
      await nextPaint();
      if (cancelledRef.current) return;

      for (let s = 1; s <= totalSpins; s++) {
        if (cancelledRef.current) return;
        const isFast = fastModeRef.current;
        setCurrentSpin(s);
        setLastWon(null);
        setIsSpinning(true);

        // Wait one paint so transition property is active before changing transform
        await nextPaint();
        if (cancelledRef.current) return;

        const { slice, index } = rollWheelSlice(currentSlices);
        const centerAngle = (index + 0.5) * sliceAngle;
        const desiredMod = (360 - centerAngle) % 360;
        const currentMod = ((cumulativeRotation % 360) + 360) % 360;
        const deltaMod = (desiredMod - currentMod + 360) % 360;
        const extraSpins = isFast ? 720 : 1440;
        cumulativeRotation += extraSpins + deltaMod;

        setRotation(cumulativeRotation);

        const spinDuration = isFast ? 650 : 1450;
        const tickCount = isFast ? 5 : 10;
        clearTickTimers();
        for (let t = 0; t < tickCount; t++) {
          const tickDelay = Math.round((spinDuration * 0.85 * t) / tickCount);
          const timerId = window.setTimeout(() => {
            if (!cancelledRef.current) {
              soundEngine.playWheelTick();
            }
          }, tickDelay);
          tickTimersRef.current.push(timerId);
        }
        await new Promise((res) => setTimeout(res, spinDuration));
        if (cancelledRef.current) return;

        setIsSpinning(false);
        setLastWon(slice);
        setWonList((prev) => [...prev, slice]);
        soundEngine.playWheelWin();
        onEachRef.current(slice);

        const pauseAfter = isFast ? 380 : 750;
        await new Promise((res) => setTimeout(res, pauseAfter));
      }

      if (!cancelledRef.current) {
        onCompleteRef.current();
      }
    };

    runQueue();

    return () => {
      cancelledRef.current = true;
      clearTickTimers();
    };
  }, [isOpen, totalSpins]);

  const handleSkipRemaining = () => {
    if (!isOpen) return;
    cancelledRef.current = true;
    clearTickTimers();
    const alreadyDone = wonList.length;
    const remaining = totalSpins - alreadyDone;
    for (let i = 0; i < remaining; i++) {
      const { slice } = rollWheelSlice(slicesRef.current);
      onEachRef.current(slice);
    }
    soundEngine.playWheelWin();
    onCompleteRef.current();
  };

  const handleSkipFullRun = () => {
    if (!isOpen || !onSkipRun) return;
    cancelledRef.current = true;
    clearTickTimers();
    const alreadyDone = wonList.length;
    const remaining = totalSpins - alreadyDone;
    for (let i = 0; i < remaining; i++) {
      const { slice } = rollWheelSlice(slicesRef.current);
      onEachRef.current(slice);
    }
    onSkipRun();
    onCompleteRef.current();
  };

  if (!isOpen) return null;

  const sliceAngle = 360 / activeSlices.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wheel-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#132238] border border-amber-500/40 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <LuckyWatchArtwork className="w-8 h-8 shrink-0" />
            <div>
              <h2 id="wheel-modal-title" className="text-lg font-bold text-slate-100">
                幸运怀表转盘
              </h2>
              <p className="text-xs text-slate-400 font-mono-tabular">
                第 {currentSpin} / {totalSpins} 次自动转动
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSkipRemaining}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors whitespace-nowrap"
            >
              跳过转盘
            </button>
            {onSkipRun && (
              <button
                type="button"
                onClick={handleSkipFullRun}
                className="px-3 py-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 bg-amber-500/20 hover:bg-amber-500/30 rounded-lg border border-amber-400/50 transition-colors whitespace-nowrap"
              >
                跳过过程
              </button>
            )}
          </div>
        </div>

        {/* Wheel Canvas */}
        <div className="relative mt-6 mb-5 flex items-center justify-center">
          {/* Top Pointer */}
          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 21L4 5H20L12 21Z"
                fill="#F59E0B"
                stroke="#78350F"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div
            className="w-64 h-64 sm:w-72 sm:h-72 rounded-full border-4 border-amber-500/70 shadow-xl overflow-hidden bg-slate-900 will-change-transform"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? `transform ${fastMode ? 600 : 1400}ms cubic-bezier(0.16, 1, 0.3, 1)`
                : 'none',
            }}
          >
            <svg viewBox="0 0 240 240" className="w-full h-full">
              {activeSlices.map((slice, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = (idx + 1) * sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const labelPos = polarToCartesian(120, 120, 78, midAngle);

                return (
                  <g key={slice.id}>
                    <path
                      d={describeSlice(120, 120, 118, startAngle, endAngle)}
                      fill={slice.color}
                      stroke="#0F172A"
                      strokeWidth="1.5"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill={slice.textColor}
                      fontSize={activeSlices.length > 8 ? '9' : '10.5'}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle} ${labelPos.x} ${labelPos.y})`}
                    >
                      {slice.shortLabel}
                    </text>
                  </g>
                );
              })}
              <circle cx="120" cy="120" r="18" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
              <circle cx="120" cy="120" r="6" fill="#F59E0B" />
            </svg>
          </div>
        </div>

        {/* Result readout */}
        <div className="min-h-[60px] rounded-xl bg-[#0B1526] border border-slate-700/70 px-4 py-3 flex items-center justify-between">
          {lastWon ? (
            <div className="flex items-center justify-between w-full gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {lastWon.chests.gold > 0 && <ChestArtwork tier="gold" className="w-7 h-7 shrink-0" />}
                {lastWon.chests.purple > 0 && <ChestArtwork tier="purple" className="w-7 h-7 shrink-0" />}
                {lastWon.chests.blue > 0 && <ChestArtwork tier="blue" className="w-7 h-7 shrink-0" />}
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">本次转动获得</div>
                  <div className="text-sm font-bold text-amber-300 truncate">{lastWon.label}</div>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-400 shrink-0">已计入本局</span>
            </div>
          ) : (
            <div className="w-full text-center text-sm text-slate-400">
              转盘转动中，正在抽取幸运奖励…
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
