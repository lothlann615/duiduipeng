import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DEFAULT_CONFIG,
  DEFAULT_PRESET_VERSION,
  EGG_DEFINITIONS,
  EGG_MAP,
  INITIAL_COINS,
  MULTIPLIER_OPTIONS,
} from './constants/gameData';
import {
  applyEliminationToBoard,
  countNewLuckyEggs,
  createEmptyBoard,
  createInitialRunStats,
  evaluateNextElimination,
  performRoundDrop,
  removeWatchesFromBoard,
  rollWheelSlice,
  runProbabilityBenchmarkAsync,
} from './engine/simulation';
import {
  BoardCell,
  ChestCounts,
  EconomyConfig,
  EggId,
  GameConfig,
  GamePhase,
  MultiplierOption,
  ProbabilityReport,
  RoundLogEntry,
  RunStats,
  WheelSlice,
} from './types/game';
import { DEFAULT_ECONOMY_CONFIG } from './constants/economyData';
import { soundEngine } from './utils/sound';
import { ChestArtwork, EggArtwork } from './components/EggArtwork';
import { ActiveBannerInfo, GameBoard } from './components/GameBoard';
import { WheelModal } from './components/WheelModal';
import { ConfigModal } from './components/ConfigModal';
import { SummaryModal } from './components/SummaryModal';
import { RulesModal } from './components/RulesModal';
import { RoundLog } from './components/RoundLog';
import { ProbabilityView } from './components/ProbabilityView';
import { EconomyView } from './components/EconomyView';
import { PresetSyncModal } from './components/PresetSyncModal';
import {
  createEmptyOpenedRewards,
  exportAllConfigsCsv,
  OpenedChestRewards,
  rollChestBatch,
} from './utils/exportReport';
import {
  decodeSharePresetFromLocation,
  hasUnsavedPresetChanges,
  normalizeEconomyConfig,
  normalizeGameConfig,
} from './utils/presetSync';
import velvetBgUrl from './assets/images/velvet_table_surface_1796900076613.jpg';

const STORAGE_KEYS = {
  coins: 'egg_match_coins_v1',
  board: 'egg_match_board_v1',
  luckyEgg: 'egg_match_lucky_egg_v1',
  config: 'egg_match_config_v1',
  lifetimeChests: 'egg_match_lifetime_chests_v1',
  economy: 'egg_match_economy_v1',
  presetVersion: 'egg_match_preset_version_v1',
  localDirty: 'egg_match_local_dirty_v1',
};

function shouldAutoUpgradeRepoDefault(): boolean {
  try {
    const savedVer = localStorage.getItem(STORAGE_KEYS.presetVersion);
    const localDirty = localStorage.getItem(STORAGE_KEYS.localDirty);
    return Boolean(savedVer && savedVer !== DEFAULT_PRESET_VERSION && localDirty !== 'true');
  } catch {
    return false;
  }
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [coins, setCoins] = useState<number>(() =>
    loadFromStorage(STORAGE_KEYS.coins, INITIAL_COINS)
  );
  const [board, setBoard] = useState<BoardCell[]>(() => {
    const saved = loadFromStorage<BoardCell[] | null>(STORAGE_KEYS.board, null);
    return Array.isArray(saved) && saved.length === 9 ? saved : createEmptyBoard();
  });
  const [selectedLuckyEgg, setSelectedLuckyEgg] = useState<EggId>(() =>
    loadFromStorage<EggId>(STORAGE_KEYS.luckyEgg, 'golden-crown')
  );
  const [config, setConfig] = useState<GameConfig>(() => {
    if (shouldAutoUpgradeRepoDefault()) {
      return DEFAULT_CONFIG;
    }
    const saved = loadFromStorage<Partial<GameConfig> | null>(STORAGE_KEYS.config, null);
    return normalizeGameConfig(saved);
  });
  const [lifetimeChests, setLifetimeChests] = useState<ChestCounts>(() =>
    loadFromStorage<ChestCounts>(STORAGE_KEYS.lifetimeChests, {
      blue: 0,
      purple: 0,
      gold: 0,
    })
  );
  const [economyConfig, setEconomyConfig] = useState<EconomyConfig>(() => {
    if (shouldAutoUpgradeRepoDefault()) {
      return DEFAULT_ECONOMY_CONFIG;
    }
    const saved = loadFromStorage<Partial<EconomyConfig> | null>(STORAGE_KEYS.economy, null);
    return normalizeEconomyConfig(saved);
  });

  const [multiplier, setMultiplier] = useState<MultiplierOption>(10);
  const [fastMode, setFastMode] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  const [phase, setPhase] = useState<GamePhase>('IDLE');
  const [remainingDrops, setRemainingDrops] = useState<number>(0);
  const [runStats, setRunStats] = useState<RunStats>(() => createInitialRunStats(0));
  const [logs, setLogs] = useState<RoundLogEntry[]>([]);

  const [highlightedCells, setHighlightedCells] = useState<number[]>([]);
  const [highlightKind, setHighlightKind] = useState<
    'none' | 'watch' | 'lucky-egg' | 'pair' | 'line' | 'full-clear' | 'all-nine'
  >('none');
  const [activeLines, setActiveLines] = useState<[number, number, number][]>([]);
  const [activeCallout, setActiveCallout] = useState<string | null>(null);
  const [activeBanner, setActiveBanner] = useState<ActiveBannerInfo | null>(null);
  const [floatingBurstText, setFloatingBurstText] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'board' | 'probability' | 'economy'>('board');
  const [probReport, setProbReport] = useState<ProbabilityReport | null>(null);
  const [isCalculatingProb, setIsCalculatingProb] = useState<boolean>(false);

  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelSpins, setWheelSpins] = useState(0);
  const [configOpen, setConfigOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [presetSyncOpen, setPresetSyncOpen] = useState(false);
  const [shareLoadedNotice, setShareLoadedNotice] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [dropGainNotice, setDropGainNotice] = useState<{ key: number; amount: number } | null>(null);
  const [openedRewards, setOpenedRewards] = useState<OpenedChestRewards>(() =>
    createEmptyOpenedRewards()
  );

  const hasLocalDiff = hasUnsavedPresetChanges(config, economyConfig);

  // Refs for clean async loop orchestration
  const isMountedRef = useRef(true);
  const remainingDropsRef = useRef(0);
  const runStatsRef = useRef<RunStats>(createInitialRunStats(0));
  const openedChestsRef = useRef<ChestCounts>({ blue: 0, purple: 0, gold: 0 });
  const openedRewardsRef = useRef<OpenedChestRewards>(createEmptyOpenedRewards());
  const wheelResolverRef = useRef<(() => void) | null>(null);
  const currentRoundWatchNotesRef = useRef<string[]>([]);
  const dropGainTimerRef = useRef<number | null>(null);
  const dropGainSeqRef = useRef(0);
  const skipRunRef = useRef(false);
  const sleepTimerRef = useRef<number | null>(null);
  const sleepResolveRef = useRef<(() => void) | null>(null);

  const notifyDropGain = useCallback((amount: number) => {
    if (amount <= 0) return;
    dropGainSeqRef.current += 1;
    setDropGainNotice({ key: dropGainSeqRef.current, amount });
    if (dropGainTimerRef.current !== null) {
      window.clearTimeout(dropGainTimerRef.current);
    }
    dropGainTimerRef.current = window.setTimeout(() => {
      setDropGainNotice(null);
    }, 900);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (sleepTimerRef.current !== null) {
        window.clearTimeout(sleepTimerRef.current);
      }
      if (dropGainTimerRef.current !== null) {
        window.clearTimeout(dropGainTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const probTaskIdRef = useRef(0);

  const triggerProbabilityCalc = useCallback(
    async (targetConfig: GameConfig, trials: number) => {
      const taskId = ++probTaskIdRef.current;
      setIsCalculatingProb(true);
      const result = await runProbabilityBenchmarkAsync(
        targetConfig,
        trials,
        () => !isMountedRef.current || probTaskIdRef.current !== taskId
      );
      if (result && isMountedRef.current && probTaskIdRef.current === taskId) {
        setProbReport(result);
        setIsCalculatingProb(false);
      }
    },
    []
  );

  useEffect(() => {
    triggerProbabilityCalc(config, 8000);
  }, [config, triggerProbabilityCalc]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.coins, JSON.stringify(coins));
    } catch {}
  }, [coins]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.board, JSON.stringify(board));
    } catch {}
  }, [board]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.luckyEgg, JSON.stringify(selectedLuckyEgg));
    } catch {}
  }, [selectedLuckyEgg]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {}
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.lifetimeChests, JSON.stringify(lifetimeChests));
    } catch {}
  }, [lifetimeChests]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.economy, JSON.stringify(economyConfig));
    } catch {}
  }, [economyConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.presetVersion, DEFAULT_PRESET_VERSION);
      localStorage.setItem(STORAGE_KEYS.localDirty, hasLocalDiff ? 'true' : 'false');
    } catch {}
  }, [hasLocalDiff]);

  useEffect(() => {
    let active = true;
    decodeSharePresetFromLocation().then((shared) => {
      if (!active || !shared) return;
      if (shared.gameConfig) setConfig(shared.gameConfig);
      if (shared.economyConfig) setEconomyConfig(shared.economyConfig);
      setShareLoadedNotice(true);
      if (window.location.hash.includes('preset=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Incrementally open newly gained chests in the current session using active EconomyConfig drop pools
  useEffect(() => {
    const { blue, purple, gold } = runStats.chests;
    if (blue === 0 && purple === 0 && gold === 0) {
      if (
        openedChestsRef.current.blue !== 0 ||
        openedChestsRef.current.purple !== 0 ||
        openedChestsRef.current.gold !== 0
      ) {
        openedChestsRef.current = { blue: 0, purple: 0, gold: 0 };
        const empty = createEmptyOpenedRewards();
        openedRewardsRef.current = empty;
        setOpenedRewards(empty);
      }
      return;
    }

    const dBlue = Math.max(0, blue - openedChestsRef.current.blue);
    const dPurple = Math.max(0, purple - openedChestsRef.current.purple);
    const dGold = Math.max(0, gold - openedChestsRef.current.gold);

    if (dBlue > 0 || dPurple > 0 || dGold > 0) {
      const next = rollChestBatch(
        dBlue,
        dPurple,
        dGold,
        economyConfig,
        openedRewardsRef.current
      );
      openedChestsRef.current = { blue, purple, gold };
      openedRewardsRef.current = next;
      setOpenedRewards(next);
    }
  }, [runStats.chests.blue, runStats.chests.purple, runStats.chests.gold, economyConfig]);

  const handleRerollOpenedChests = useCallback(() => {
    const { blue, purple, gold } = runStats.chests;
    const next = rollChestBatch(blue, purple, gold, economyConfig);
    openedChestsRef.current = { blue, purple, gold };
    openedRewardsRef.current = next;
    setOpenedRewards(next);
  }, [runStats.chests, economyConfig]);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (skipRunRef.current) {
        resolve();
        return;
      }
      sleepResolveRef.current = resolve;
      sleepTimerRef.current = window.setTimeout(() => {
        sleepTimerRef.current = null;
        sleepResolveRef.current = null;
        resolve();
      }, ms);
    });

  const wakeSleepImmediately = useCallback(() => {
    if (sleepTimerRef.current !== null) {
      window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    const res = sleepResolveRef.current;
    sleepResolveRef.current = null;
    if (res) res();
  }, []);

  const waitForWheel = (spinCount: number): Promise<void> => {
    return new Promise((resolve) => {
      wheelResolverRef.current = resolve;
      setWheelSpins(spinCount);
      setWheelOpen(true);
    });
  };

  const handleEachWheelReward = useCallback((slice: WheelSlice) => {
    if (slice.bonusDrops > 0) {
      remainingDropsRef.current += slice.bonusDrops;
      runStatsRef.current.extraDropsFromWatch += slice.bonusDrops;
      setRemainingDrops(remainingDropsRef.current);
      notifyDropGain(slice.bonusDrops);
    }
    runStatsRef.current.chests.blue += slice.chests.blue;
    runStatsRef.current.chests.purple += slice.chests.purple;
    runStatsRef.current.chests.gold += slice.chests.gold;
    currentRoundWatchNotesRef.current.push(slice.shortLabel);
    setRunStats({
      ...runStatsRef.current,
      chests: { ...runStatsRef.current.chests },
    });
  }, [notifyDropGain]);

  const handleCompleteWheel = useCallback(() => {
    setWheelOpen(false);
    const resolver = wheelResolverRef.current;
    wheelResolverRef.current = null;
    if (resolver) resolver();
  }, []);

  const isRunning = phase !== 'IDLE' && phase !== 'ROUND_SUMMARY';

  const handleSkipAnimation = useCallback(() => {
    skipRunRef.current = true;
    setHighlightedCells([]);
    setActiveLines([]);
    setHighlightKind('none');
    setActiveBanner(null);
    setFloatingBurstText(null);
    wakeSleepImmediately();
  }, [wakeSleepImmediately]);

  const startSimulation = async () => {
    if (phase !== 'IDLE') return;
    const occupiedCount = board.filter((c) => c !== null).length;
    const startDrops =
      multiplier === 'fill' ? Math.max(0, 9 - occupiedCount) : multiplier;
    if (startDrops <= 0 || coins < startDrops) return;

    skipRunRef.current = false;
    setCoins((prev) => prev - startDrops);
    remainingDropsRef.current = startDrops;
    runStatsRef.current = createInitialRunStats(startDrops);
    setRemainingDrops(startDrops);
    setRunStats(createInitialRunStats(startDrops));
    setLogs([]);
    setActiveBanner(null);

    let currentBoard: BoardCell[] = board.map((c) =>
      c ? { ...c, isNewInRound: false } : null
    );
    let roundNum = 0;
    const skippedLogs: RoundLogEntry[] = [];

    const applyWheelSliceSync = (slice: WheelSlice) => {
      if (slice.bonusDrops > 0) {
        remainingDropsRef.current += slice.bonusDrops;
        runStatsRef.current.extraDropsFromWatch += slice.bonusDrops;
      }
      runStatsRef.current.chests.blue += slice.chests.blue;
      runStatsRef.current.chests.purple += slice.chests.purple;
      runStatsRef.current.chests.gold += slice.chests.gold;
      currentRoundWatchNotesRef.current.push(slice.shortLabel);
    };

    while (remainingDropsRef.current > 0 && isMountedRef.current && roundNum < 2000) {
      roundNum += 1;
      runStatsRef.current.roundsPlayed = roundNum;
      const roundHighlights: string[] = [];
      let roundTone: RoundLogEntry['tone'] = 'neutral';

      // 1. 投入彩蛋
      if (!skipRunRef.current) setPhase('DROPPING');
      const { nextBoard, droppedCount, watchIndices } = performRoundDrop(
        currentBoard,
        remainingDropsRef.current,
        config,
        selectedLuckyEgg
      );

      if (droppedCount === 0) {
        break;
      }

      currentBoard = nextBoard;
      remainingDropsRef.current -= droppedCount;
      runStatsRef.current.totalDrops += droppedCount;

      if (!skipRunRef.current) {
        setBoard([...currentBoard]);
        setRemainingDrops(remainingDropsRef.current);
        setRunStats({
          ...runStatsRef.current,
          chests: { ...runStatsRef.current.chests },
        });
        setActiveCallout(`第 ${roundNum} 轮：向棋盘空位投入 ${droppedCount} 个图案`);
        soundEngine.playDrop(droppedCount);
        await sleep(fastMode ? 170 : 420);
        if (!isMountedRef.current) return;
      }

      // 2. 幸运怀表判定：先放大1.1倍+外发光并消除怀表，再弹出转盘
      if (watchIndices.length > 0) {
        runStatsRef.current.watchHits += watchIndices.length;
        currentRoundWatchNotesRef.current = [];

        if (!skipRunRef.current) {
          setPhase('WATCH_WHEEL');
          setHighlightedCells(watchIndices);
          setHighlightKind('watch');
          setFloatingBurstText(null);
          setActiveCallout(`发现 ${watchIndices.length} 个幸运怀表，正在消除并启动转盘`);
          soundEngine.playWatchAppear();
          setRunStats({
            ...runStatsRef.current,
            chests: { ...runStatsRef.current.chests },
          });

          await sleep(fastMode ? 240 : 520);
          if (!isMountedRef.current) return;
        }

        // Remove watches from the board BEFORE popping open the wheel (never triggers 全消)
        currentBoard = removeWatchesFromBoard(currentBoard);

        if (!skipRunRef.current) {
          setBoard([...currentBoard]);
          setHighlightedCells([]);
          setHighlightKind('none');

          await sleep(fastMode ? 180 : 340);
          if (!isMountedRef.current) return;
        }

        if (skipRunRef.current) {
          for (let w = 0; w < watchIndices.length; w++) {
            const { slice } = rollWheelSlice(config.wheelSlices);
            applyWheelSliceSync(slice);
          }
        } else {
          await waitForWheel(watchIndices.length);
          if (!isMountedRef.current) return;
        }

        roundHighlights.push(
          `怀表×${watchIndices.length} (${currentRoundWatchNotesRef.current.join('、')})`
        );
        roundTone = 'special';
        if (!skipRunRef.current) {
          await sleep(fastMode ? 100 : 200);
          if (!isMountedRef.current) return;
        }
      }

      // 3. 幸运彩蛋判定
      const luckyIndices = countNewLuckyEggs(currentBoard, selectedLuckyEgg);
      if (luckyIndices.length > 0) {
        const luckyBonus = luckyIndices.length * config.luckyEggBonus;
        remainingDropsRef.current += luckyBonus;
        runStatsRef.current.luckyEggHits += luckyIndices.length;
        runStatsRef.current.extraDropsFromLuckyEgg += luckyBonus;
        roundHighlights.push(
          `幸运彩蛋×${luckyIndices.length}${luckyBonus > 0 ? ` (+${luckyBonus}次)` : ''}`
        );
        if (roundTone === 'neutral') roundTone = 'lucky';

        if (!skipRunRef.current) {
          setPhase('LUCKY_EGG');
          setRemainingDrops(remainingDropsRef.current);
          notifyDropGain(luckyBonus);
          setRunStats({
            ...runStatsRef.current,
            chests: { ...runStatsRef.current.chests },
          });
          setHighlightedCells(luckyIndices);
          setHighlightKind('lucky-egg');
          setFloatingBurstText(
            luckyBonus > 0 ? `幸运 +${luckyBonus}次` : `幸运彩蛋 ×${luckyIndices.length}`
          );
          setActiveCallout(
            `命中 ${luckyIndices.length} 个幸运彩蛋（${EGG_MAP[selectedLuckyEgg].shortName}），额外次数 +${luckyBonus}`
          );
          soundEngine.playLuckyEgg();

          await sleep(fastMode ? 200 : 480);
          if (!isMountedRef.current) return;
          setHighlightedCells([]);
          setHighlightKind('none');
          setFloatingBurstText(null);
        }
      }

      // 4. 棋盘消除判定
      if (!skipRunRef.current) setPhase('ELIMINATING');
      let hasEliminatedInRound = false;
      let comboStep = 0;

      while (isMountedRef.current) {
        const step = evaluateNextElimination(
          currentBoard,
          config,
          hasEliminatedInRound
        );
        if (!step) break;

        if (!skipRunRef.current) {
          setHighlightedCells(step.cells);
          setActiveLines(step.lines);
          setHighlightKind(step.type);

          if (step.type === 'all-nine') {
            setActiveBanner({
              kind: 'all-nine',
              title: 'ALL NINE',
              subtitle: '九色归位',
              bonusDrops: step.bonusDrops,
              chestTier: 'gold',
              chestCount: step.chests.gold,
            });
            setFloatingBurstText(null);
            setActiveCallout(
              `归位达成！9 种彩蛋集齐 · 次数 +${step.bonusDrops} · 金色宝箱 ×1`
            );
            soundEngine.playSpecialClear();
          } else if (step.type === 'line') {
            setActiveBanner({
              kind: 'line',
              title: 'TRIPLE MATCH',
              subtitle: `一线消除 ×${step.lineCount}`,
              bonusDrops: step.bonusDrops,
              chestTier: 'purple',
              chestCount: step.chests.purple,
            });
            setFloatingBurstText(null);
            setActiveCallout(
              `一线消除 ×${step.lineCount} · 次数 +${step.bonusDrops} · 紫色宝箱 ×${step.chests.purple}`
            );
            soundEngine.playLineClear(comboStep);
            comboStep += 1;
          } else if (step.type === 'pair') {
            const eggName = step.pattern ? EGG_MAP[step.pattern].shortName : '彩蛋';
            setActiveBanner({
              kind: 'pair',
              title: 'DOUBLE MATCH',
              subtitle: `${eggName} · 相同两消`,
              bonusDrops: step.bonusDrops,
              chestTier: 'blue',
              chestCount: step.chests.blue,
            });
            setFloatingBurstText(null);
            setActiveCallout(
              `相同两消（${eggName}）· 次数 +${step.bonusDrops} · 蓝色宝箱 ×1`
            );
            soundEngine.playPairClear(comboStep);
            comboStep += 1;
          } else if (step.type === 'full-clear') {
            setActiveBanner({
              kind: 'full-clear',
              title: 'FULL CLEAR',
              subtitle: '全盘清空',
              bonusDrops: step.bonusDrops,
              chestTier: 'purple',
              chestCount: step.chests.purple,
            });
            setFloatingBurstText(null);
            setActiveCallout(
              `全消达成！棋盘清空 · 次数 +${step.bonusDrops} · 紫色宝箱 ×2`
            );
            soundEngine.playSpecialClear();
          }

          await sleep(fastMode ? 240 : 620);
          if (!isMountedRef.current) return;
        }

        currentBoard = applyEliminationToBoard(currentBoard, step);
        remainingDropsRef.current += step.bonusDrops;
        runStatsRef.current.extraDropsFromElimination += step.bonusDrops;
        runStatsRef.current.chests.blue += step.chests.blue;
        runStatsRef.current.chests.purple += step.chests.purple;
        runStatsRef.current.chests.gold += step.chests.gold;

        if (step.type === 'pair') {
          runStatsRef.current.pairCount += 1;
          roundHighlights.push(`两消 (+${step.bonusDrops}次·蓝箱×1)`);
          if (roundTone === 'neutral') roundTone = 'match';
        } else if (step.type === 'line') {
          runStatsRef.current.lineCount += step.lineCount;
          roundHighlights.push(
            `一线×${step.lineCount} (+${step.bonusDrops}次·紫箱×${step.chests.purple})`
          );
          if (roundTone === 'neutral') roundTone = 'match';
        } else if (step.type === 'full-clear') {
          runStatsRef.current.fullClearCount += 1;
          roundHighlights.push(`全消 (+${step.bonusDrops}次·紫箱×2)`);
          roundTone = 'special';
        } else if (step.type === 'all-nine') {
          runStatsRef.current.allNineCount += 1;
          roundHighlights.push(`归位 (+${step.bonusDrops}次·金箱×1)`);
          roundTone = 'special';
        }

        if (!skipRunRef.current) {
          notifyDropGain(step.bonusDrops);
          setBoard([...currentBoard]);
          setRemainingDrops(remainingDropsRef.current);
          setRunStats({
            ...runStatsRef.current,
            chests: { ...runStatsRef.current.chests },
          });
          setHighlightedCells([]);
          setActiveLines([]);
          setHighlightKind('none');
          setActiveBanner(null);
          setFloatingBurstText(null);
        }

        if (step.type === 'all-nine' || step.type === 'full-clear') {
          break;
        }

        hasEliminatedInRound = true;
        if (!skipRunRef.current) {
          await sleep(fastMode ? 100 : 220);
        }
      }

      // End of round: clear isNewInRound flag on leftover cells
      currentBoard = currentBoard.map((c) =>
        c ? { ...c, isNewInRound: false } : null
      );

      const entry: RoundLogEntry = {
        id: `round-${Date.now()}-${roundNum}`,
        roundNumber: roundNum,
        message: `投入 ${droppedCount} 个 · 剩余 ${remainingDropsRef.current} 次`,
        highlights:
          roundHighlights.length > 0 ? roundHighlights : ['未触发消除，图案保留'],
        tone: roundTone,
      };

      if (skipRunRef.current) {
        skippedLogs.push(entry);
      } else {
        setBoard([...currentBoard]);
        setLogs((prev) => [entry, ...prev]);

        if (remainingDropsRef.current > 0) {
          await sleep(fastMode ? 90 : 200);
        }
      }
    }

    if (!isMountedRef.current) return;

    // Sync final board, logs, and stats (especially important when skipped)
    setHighlightedCells([]);
    setActiveLines([]);
    setHighlightKind('none');
    setActiveBanner(null);
    setFloatingBurstText(null);
    setBoard([...currentBoard]);
    setRemainingDrops(remainingDropsRef.current);
    setRunStats({
      ...runStatsRef.current,
      chests: { ...runStatsRef.current.chests },
    });
    if (skippedLogs.length > 0) {
      setLogs((prev) => [...skippedLogs.slice().reverse(), ...prev]);
    }

    setLifetimeChests((prev) => ({
      blue: prev.blue + runStatsRef.current.chests.blue,
      purple: prev.purple + runStatsRef.current.chests.purple,
      gold: prev.gold + runStatsRef.current.chests.gold,
    }));

    setActiveCallout(null);
    setPhase('ROUND_SUMMARY');
    soundEngine.playSummary();
  };

  const handleCloseSummary = () => {
    setPhase('IDLE');
  };

  const handleClearBoard = () => {
    if (isRunning) return;
    setBoard(createEmptyBoard());
    setActiveCallout('已手动清空棋盘');
    setTimeout(() => {
      setActiveCallout((prev) => (prev === '已手动清空棋盘' ? null : prev));
    }, 1500);
  };

  const handleAddCoins = () => {
    setCoins((prev) => prev + 1000);
  };

  const phaseLabelMap: Record<GamePhase, string> = {
    IDLE: '待命中',
    DROPPING: '投入彩蛋中',
    WATCH_WHEEL: '幸运怀表转盘',
    LUCKY_EGG: '幸运彩蛋判定',
    ELIMINATING: '棋盘消除判定',
    ROUND_SUMMARY: '本局结算',
  };

  const remainingBoardCount = board.filter((c) => c !== null).length;
  const fillNeededDrops = Math.max(0, 9 - remainingBoardCount);
  const effectiveCost = multiplier === 'fill' ? fillNeededDrops : multiplier;
  const insufficientCoins = coins < effectiveCost;

  return (
    <div className="relative min-h-screen bg-[#0B1526] text-slate-100 flex flex-col">
      {/* Subtle Velvet Backdrop Texture with Fallback */}
      {!bgError && (
        <img
          src={velvetBgUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-35"
        />
      )}

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="relative z-10 border-b border-slate-800/90 bg-[#0B1526]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            彩蛋对对碰模拟器
          </span>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'board'
                  ? 'border-amber-400 text-amber-300 font-semibold'
                  : 'border-transparent hover:text-amber-300'
              }`}
            >
              模拟棋盘
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('probability')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'probability'
                  ? 'border-amber-400 text-amber-300 font-semibold'
                  : 'border-transparent hover:text-amber-300'
              }`}
            >
              概率分析
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('economy')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'economy'
                  ? 'border-amber-400 text-amber-300 font-semibold'
                  : 'border-transparent hover:text-amber-300'
              }`}
            >
              礼包数值
            </button>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="py-1 border-b-2 border-transparent hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              玩法规则
            </button>
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="py-1 border-b-2 border-transparent hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              奖励配置
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="py-1 border-b-2 border-transparent hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              {muted ? '音效：关' : '音效：开'}
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleAddCoins}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              补充 +1000 彩蛋币
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Arena */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {/* Mobile quick toolbar */}
        <div className="flex md:hidden items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-800 text-xs overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            className={`whitespace-nowrap font-medium ${
              activeTab === 'board' ? 'text-amber-300 font-bold' : 'text-slate-300'
            }`}
          >
            模拟棋盘
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('probability')}
            className={`whitespace-nowrap font-medium ${
              activeTab === 'probability' ? 'text-amber-300 font-bold' : 'text-slate-300'
            }`}
          >
            概率分析
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('economy')}
            className={`whitespace-nowrap font-medium ${
              activeTab === 'economy' ? 'text-amber-300 font-bold' : 'text-slate-300'
            }`}
          >
            礼包数值
          </button>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="text-slate-300 hover:text-amber-300 whitespace-nowrap"
          >
            玩法规则
          </button>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="text-slate-300 hover:text-amber-300 whitespace-nowrap"
          >
            奖励配置
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="text-slate-300 hover:text-amber-300 whitespace-nowrap"
          >
            {muted ? '音效：关' : '音效：开'}
          </button>
        </div>

        {shareLoadedNotice && (
          <div className="mb-5 rounded-xl bg-sky-500/15 border border-sky-400/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-100">
            <span>已自动载入分享链接中的最新配置并保存至本地。</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfig(DEFAULT_CONFIG);
                  setEconomyConfig(DEFAULT_ECONOMY_CONFIG);
                  setShareLoadedNotice(false);
                }}
                className="font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2"
              >
                改回仓库默认
              </button>
              <button
                type="button"
                onClick={() => setShareLoadedNotice(false)}
                className="text-slate-300 hover:text-white"
              >
                知道了
              </button>
            </div>
          </div>
        )}

        {activeTab === 'probability' && (
          <ProbabilityView
            config={config}
            report={probReport}
            isCalculating={isCalculatingProb}
            onRecalculate={(trials) => triggerProbabilityCalc(config, trials)}
            onOpenConfig={() => setConfigOpen(true)}
            onExportCsv={() => exportAllConfigsCsv(config, probReport, economyConfig)}
            onOpenPresetSync={() => setPresetSyncOpen(true)}
          />
        )}

        {activeTab === 'economy' && (
          <EconomyView
            gameConfig={config}
            economy={economyConfig}
            report={probReport}
            hasLocalDiff={hasLocalDiff}
            onChange={setEconomyConfig}
            onReset={() => setEconomyConfig(DEFAULT_ECONOMY_CONFIG)}
            onOpenGameConfig={() => setConfigOpen(true)}
            onOpenPresetSync={() => setPresetSyncOpen(true)}
          />
        )}

        <div
          className={
            activeTab === 'board'
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
              : 'hidden'
          }
        >
          {/* Left Column: Lucky Egg Picker & Multiplier Controls */}
          <section className="lg:col-span-4 space-y-5">
            {/* Lucky Egg Selector */}
            <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-slate-100">选定幸运彩蛋</h2>
                <span className="text-xs text-slate-400">
                  {isRunning ? '投入中不可更换' : `命中次数 +${config.luckyEggBonus}`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {EGG_DEFINITIONS.map((egg) => {
                  const active = selectedLuckyEgg === egg.id;
                  return (
                    <button
                      key={egg.id}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setSelectedLuckyEgg(egg.id)}
                      className={`group relative rounded-xl p-2.5 border transition-all flex flex-col items-center justify-center text-center ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-sm'
                          : 'bg-[#0B1526]/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:bg-[#0B1526]'
                      } disabled:cursor-not-allowed disabled:opacity-75`}
                    >
                      <EggArtwork eggId={egg.id} className="w-10 h-10" />
                      <span className="mt-1 text-[11px] font-medium truncate w-full">
                        {egg.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multiplier & Start Control */}
            <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-slate-400">当前彩蛋币</span>
                <span className="text-2xl font-bold text-amber-400 font-mono-tabular">
                  {coins.toLocaleString()}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>选择投入方式</span>
                  <span className="font-mono-tabular">
                    {multiplier === 'fill'
                      ? `补齐 9 格 · 消耗 ${fillNeededDrops} 彩蛋币`
                      : `消耗 ${multiplier} 彩蛋币`}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#0B1526] border border-slate-800">
                  {MULTIPLIER_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setMultiplier(opt)}
                      className={`py-2 rounded-lg text-sm font-bold font-mono-tabular transition-colors whitespace-nowrap ${
                        multiplier === opt
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      } disabled:opacity-50`}
                    >
                      {opt === 'fill' ? '补全' : `×${opt}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-400">演示速度</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1526] border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFastMode(false)}
                    className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      !fastMode
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    标准
                  </button>
                  <button
                    type="button"
                    onClick={() => setFastMode(true)}
                    className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      fastMode
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    极速
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRunning || insufficientCoins || effectiveCost <= 0}
                  onClick={startSimulation}
                  className="flex-1 py-3.5 px-4 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:bg-slate-700 disabled:text-slate-400 transition-colors shadow-lg whitespace-nowrap"
                >
                  {isRunning
                    ? `投入进行中 · 剩余 ${remainingDrops} 次`
                    : effectiveCost <= 0
                    ? '棋盘已满'
                    : insufficientCoins
                    ? `彩蛋币不足（需 ${effectiveCost}）`
                    : multiplier === 'fill'
                    ? `补全开局（补 ${effectiveCost} 格 · 耗 ${effectiveCost} 币）`
                    : `开始投入 ×${multiplier}（消耗 ${multiplier} 币）`}
                </button>
                {isRunning ? (
                  <button
                    type="button"
                    onClick={handleSkipAnimation}
                    className="py-3.5 px-3.5 rounded-xl text-xs font-semibold bg-amber-500/15 border border-amber-400/60 text-amber-200 hover:bg-amber-500/25 hover:text-amber-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    跳过过程
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isRunning || remainingBoardCount === 0}
                    onClick={handleClearBoard}
                    className="py-3.5 px-3.5 rounded-xl text-xs font-semibold bg-[#0B1526] border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    清空棋盘
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Center Column: Dominant Focal Anchor (3x3 Board + Live Telemetry) */}
          <section className="lg:col-span-5 flex flex-col items-center">
            {/* Unboxed Metadata Status Line with locked height */}
            <div className="w-full max-w-[460px] h-7 mb-3 flex items-center justify-between gap-3 text-xs text-slate-300 px-1 whitespace-nowrap">
              <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                <span className="text-slate-400 shrink-0">状态</span>
                <span className="font-semibold text-amber-300 truncate">{phaseLabelMap[phase]}</span>
                <span className="text-slate-600 shrink-0" aria-hidden="true">·</span>
                <span className="text-slate-400 shrink-0">幸运彩蛋</span>
                <span className="font-semibold text-slate-100 truncate">
                  {EGG_MAP[selectedLuckyEgg].shortName}
                </span>
              </div>
              <div className="relative font-mono-tabular shrink-0 flex items-baseline gap-1.5">
                <span className="text-slate-400">剩余次数</span>
                <motion.span
                  key={dropGainNotice ? `gain-${dropGainNotice.key}` : `val-${remainingDrops}`}
                  initial={dropGainNotice ? { scale: 1.45, color: '#34D399' } : false}
                  animate={{ scale: 1, color: '#FBBF24' }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-block text-base font-bold text-amber-400 origin-center"
                >
                  {remainingDrops}
                </motion.span>
                <AnimatePresence>
                  {dropGainNotice && (
                    <motion.span
                      key={dropGainNotice.key}
                      initial={{ opacity: 0, y: 4, scale: 0.8 }}
                      animate={{ opacity: 1, y: -16, scale: 1.05 }}
                      exit={{ opacity: 0, y: -26 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="pointer-events-none absolute right-0 top-0 text-xs font-extrabold text-emerald-300 drop-shadow-[0_1px_6px_rgba(16,185,129,0.75)]"
                    >
                      +{dropGainNotice.amount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <GameBoard
              board={board}
              selectedLuckyEgg={selectedLuckyEgg}
              phase={phase}
              highlightedCells={highlightedCells}
              highlightKind={highlightKind}
              activeLines={activeLines}
              activeCallout={activeCallout}
              activeBanner={activeBanner}
              luckyEggPerHitBonus={config.luckyEggBonus}
              floatingBurstText={floatingBurstText}
              fastMode={fastMode}
            />

            {/* Current Session Chest & Match Strip */}
            <div className="w-full max-w-[460px] mt-4 rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-slate-800">
                <span>本局累计进度</span>
                <span className="font-mono-tabular text-slate-200">
                  总投入 {runStats.totalDrops} 次 · 保留图案 {remainingBoardCount}/9
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <ChestArtwork tier="blue" className="w-7 h-7 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-400">蓝色宝箱</div>
                    <div className="text-sm font-bold text-blue-300 font-mono-tabular">
                      ×{runStats.chests.blue}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <ChestArtwork tier="purple" className="w-7 h-7 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-400">紫色宝箱</div>
                    <div className="text-sm font-bold text-purple-300 font-mono-tabular">
                      ×{runStats.chests.purple}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <ChestArtwork tier="gold" className="w-7 h-7 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-400">金色宝箱</div>
                    <div className="text-sm font-bold text-amber-300 font-mono-tabular">
                      ×{runStats.chests.gold}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 grid grid-cols-3 gap-x-3 gap-y-2 text-xs text-slate-400 font-mono-tabular">
                <div className="flex items-center justify-between">
                  <span>两消</span>
                  <span className="text-slate-200 font-semibold">{runStats.pairCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>一线</span>
                  <span className="text-slate-200 font-semibold">{runStats.lineCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>全消</span>
                  <span className="text-slate-200 font-semibold">{runStats.fullClearCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>归位</span>
                  <span className="text-slate-200 font-semibold">{runStats.allNineCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-emerald-300/90">幸运彩蛋</span>
                  <span className="text-emerald-300 font-semibold">{runStats.luckyEggHits}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-amber-300/90">幸运怀表</span>
                  <span className="text-amber-300 font-semibold">{runStats.watchHits}</span>
                </div>
              </div>

              {/* Opened Rewards Summary directly below progress */}
              <div className="mt-3 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="text-slate-300 font-semibold">
                    宝箱开出奖励
                    {openedRewards.totalChestsOpened > 0 && (
                      <span className="ml-1.5 text-slate-400 font-normal font-mono-tabular">
                        （已开 {openedRewards.totalChestsOpened} 箱）
                      </span>
                    )}
                  </span>
                  {openedRewards.totalChestsOpened > 0 && (
                    <button
                      type="button"
                      onClick={handleRerollOpenedChests}
                      className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
                    >
                      重开试抽
                    </button>
                  )}
                </div>

                {openedRewards.totalChestsOpened === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    投入获得宝箱后，将按「礼包数值」配置的概率池自动全部开启并汇总奖励。
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="rounded-lg bg-[#0B1526]/90 border border-amber-500/25 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="text-amber-300 font-semibold">兑换券总计</span>
                      <div className="text-right font-mono-tabular">
                        <span className="text-sm font-bold text-amber-300">
                          {openedRewards.ticketDirect + openedRewards.ticketFromBox} 张
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          直接 {openedRewards.ticketDirect} + 宝箱({openedRewards.ticketBoxesOpened}个)开 {openedRewards.ticketFromBox}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-x-3 gap-y-1.5 text-xs font-mono-tabular">
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-slate-400">提交材料</span>
                        <span className="text-slate-100 font-semibold">{openedRewards.mat}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-purple-300/90">UR碎片</span>
                        <span className="text-purple-300 font-semibold">{openedRewards.ur}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-slate-400">紫资源箱</span>
                        <span className="text-slate-100 font-semibold">{openedRewards.res}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-slate-400">传说晶石</span>
                        <span className="text-slate-100 font-semibold">{openedRewards.eq}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-slate-400">5m加速</span>
                        <span className="text-slate-100 font-semibold">{openedRewards.spd}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-slate-400">强化石</span>
                        <span className="text-slate-100 font-semibold">
                          {openedRewards.stone.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Right Column: Live Log & Configurable Rewards Overview */}
          <section className="lg:col-span-3 space-y-5">
            {/* Configurable Rewards Summary Card */}
            <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-slate-100">奖励次数配置</h2>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPresetSyncOpen(true)}
                    className={`text-xs font-semibold transition-colors whitespace-nowrap ${
                      hasLocalDiff
                        ? 'text-emerald-300 hover:text-emerald-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {hasLocalDiff ? '设为 GitHub 默认*' : '保存/分享默认'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigOpen(true)}
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
                  >
                    修改配置
                  </button>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">相同（两消）</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    +{config.pairBonus} 次 · 蓝箱×1
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">一线（三连）</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    +{config.lineBonus} 次 · 紫箱×1
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">全消清空</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    +{config.fullClearBonus} 次 · 紫箱×2
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">九色归位</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    +{config.allNineBonus} 次 · 金箱×1
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">幸运彩蛋</span>
                  <span className="font-mono-tabular font-semibold text-emerald-300">
                    +{config.luckyEggBonus} 次
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">幸运怀表概率</span>
                  <span className="font-mono-tabular font-semibold text-amber-300">
                    {config.watchProbability}%
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">潜规则辅助率</span>
                  <span className="font-mono-tabular font-semibold text-purple-300">
                    蛋{config.luckyEggAssistRate}% · 线{config.lineAssistRate}% · 全{config.fullClearAssistRate}% · 归{config.allNineAssistRate}%
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-400">怀表转盘奖项</span>
                  <span className="font-mono-tabular font-semibold text-slate-200">
                    {config.wheelSlices.length} 项可配
                  </span>
                </div>
              </div>
            </div>

            {/* Live Round Feed */}
            <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 p-5">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-slate-100">投入过程记录</h2>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  {logs.length} 轮
                </span>
              </div>
              <RoundLog entries={logs} />
            </div>

            {/* Lifetime Chests */}
            <div className="rounded-2xl bg-[#132238]/95 border border-slate-700/70 px-5 py-4 flex items-center justify-between text-xs">
              <span className="text-slate-400">历史累计宝箱</span>
              <span className="font-mono-tabular text-slate-200">
                蓝 {lifetimeChests.blue} · 紫 {lifetimeChests.purple} · 金 {lifetimeChests.gold}
              </span>
            </div>
          </section>
        </div>
      </main>

      {/* Modals */}
      <WheelModal
        isOpen={wheelOpen}
        totalSpins={wheelSpins}
        slices={config.wheelSlices}
        fastMode={fastMode}
        onEachSpinReward={handleEachWheelReward}
        onCompleteAll={handleCompleteWheel}
        onSkipRun={isRunning ? handleSkipAnimation : undefined}
      />

      <ConfigModal
        isOpen={configOpen}
        config={config}
        disabled={isRunning}
        onSave={setConfig}
        onSaveAndSyncDefault={(next) => {
          setConfig(next);
          setConfigOpen(false);
          setPresetSyncOpen(true);
        }}
        onClose={() => setConfigOpen(false)}
      />

      <PresetSyncModal
        isOpen={presetSyncOpen}
        gameConfig={config}
        economyConfig={economyConfig}
        hasLocalDiff={hasLocalDiff}
        onImportPreset={(next) => {
          if (next.gameConfig) setConfig(next.gameConfig);
          if (next.economyConfig) setEconomyConfig(next.economyConfig);
        }}
        onResetToRepoDefault={() => {
          setConfig(DEFAULT_CONFIG);
          setEconomyConfig(DEFAULT_ECONOMY_CONFIG);
          setShareLoadedNotice(false);
        }}
        onClose={() => setPresetSyncOpen(false)}
      />

      <SummaryModal
        isOpen={phase === 'ROUND_SUMMARY'}
        stats={runStats}
        remainingBoardCount={remainingBoardCount}
        openedRewards={openedRewards}
        onClose={handleCloseSummary}
      />

      <RulesModal
        isOpen={rulesOpen}
        config={config}
        onClose={() => setRulesOpen(false)}
      />
    </div>
  );
}
