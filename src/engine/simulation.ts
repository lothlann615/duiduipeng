import { EGG_DEFINITIONS, WHEEL_SLICES, WINNING_LINES } from '../constants/gameData';
import {
  BoardCell,
  CellPattern,
  EggId,
  EliminationStep,
  EqualSpendStrategyResult,
  GameConfig,
  MultiplierOption,
  ProbabilityModeResult,
  ProbabilityReport,
  RunStats,
  WheelSlice,
} from '../types/game';

let uidCounter = 0;
function nextUid(): string {
  uidCounter += 1;
  return `cell-${Date.now()}-${uidCounter}`;
}

export function createEmptyBoard(): BoardCell[] {
  return Array.from({ length: 9 }, () => null);
}

export function createInitialRunStats(baseDrops: number): RunStats {
  return {
    baseDrops,
    totalDrops: 0,
    extraDropsFromLuckyEgg: 0,
    extraDropsFromWatch: 0,
    extraDropsFromElimination: 0,
    roundsPlayed: 0,
    pairCount: 0,
    lineCount: 0,
    fullClearCount: 0,
    allNineCount: 0,
    luckyEggHits: 0,
    watchHits: 0,
    chests: { blue: 0, purple: 0, gold: 0 },
  };
}

export function rollRandomPattern(config: GameConfig): CellPattern {
  const watchRoll = Math.random() * 100;
  if (watchRoll < config.watchProbability) {
    return 'lucky-watch';
  }
  const idx = Math.floor(Math.random() * EGG_DEFINITIONS.length);
  return EGG_DEFINITIONS[idx].id;
}

export function rollWheelSlice(
  slices: WheelSlice[] = WHEEL_SLICES
): { slice: WheelSlice; index: number } {
  const activeSlices = slices.length > 0 ? slices : WHEEL_SLICES;
  const totalWeight = activeSlices.reduce((acc, s) => acc + Math.max(0, s.weight), 0);
  if (totalWeight <= 0) {
    const idx = Math.floor(Math.random() * activeSlices.length);
    return { slice: activeSlices[idx], index: idx };
  }
  let r = Math.random() * totalWeight;
  for (let i = 0; i < activeSlices.length; i++) {
    r -= Math.max(0, activeSlices[i].weight);
    if (r <= 0) {
      return { slice: activeSlices[i], index: i };
    }
  }
  return { slice: activeSlices[0], index: 0 };
}

/**
 * Drops patterns into empty slots on the board.
 * Drop count = min(remainingDrops, emptySlots.length).
 */
export function performRoundDrop(
  board: BoardCell[],
  remainingDrops: number,
  config: GameConfig
): {
  nextBoard: BoardCell[];
  droppedIndices: number[];
  droppedCount: number;
  watchIndices: number[];
} {
  const emptyIndices: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      emptyIndices.push(i);
    }
  }

  const dropCount = Math.min(remainingDrops, emptyIndices.length);
  // Shuffle empty indices so partial drops distribute naturally across the 3x3 grid
  const shuffled = [...emptyIndices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const chosenIndices = shuffled.slice(0, dropCount).sort((a, b) => a - b);

  const nextBoard = board.map((cell) =>
    cell ? { ...cell, isNewInRound: false } : null
  );
  const watchIndices: number[] = [];

  for (const idx of chosenIndices) {
    const pattern = rollRandomPattern(config);
    nextBoard[idx] = {
      uid: nextUid(),
      pattern,
      isNewInRound: true,
    };
    if (pattern === 'lucky-watch') {
      watchIndices.push(idx);
    }
  }

  return {
    nextBoard,
    droppedIndices: chosenIndices,
    droppedCount: dropCount,
    watchIndices,
  };
}

/**
 * Removes all lucky watches from the board without triggering full-clear.
 */
export function removeWatchesFromBoard(board: BoardCell[]): BoardCell[] {
  return board.map((cell) =>
    cell && cell.pattern === 'lucky-watch' ? null : cell
  );
}

/**
 * Counts newly dropped lucky eggs matching player's selection.
 */
export function countNewLuckyEggs(
  board: BoardCell[],
  selectedLuckyEgg: EggId
): number[] {
  const indices: number[] = [];
  for (let i = 0; i < 9; i++) {
    const cell = board[i];
    if (cell && cell.isNewInRound && cell.pattern === selectedLuckyEgg) {
      indices.push(i);
    }
  }
  return indices;
}

/**
 * Evaluates the NEXT single elimination step according to strict priority:
 * 1. 归位 (All 9 cells occupied by 9 distinct eggs) -> clears all, NEVER triggers 全消
 * 2. 一线 (One or more 3-in-a-row lines; overlapping lines clear simultaneously & sum rewards)
 * 3. 两消 (Any 2 identical eggs; if 3 unaligned identical eggs exist, randomly eliminate 2 of them)
 * 4. 全消 (If at least one 一线/两消 occurred this round and board is now empty)
 */
export function evaluateNextElimination(
  board: BoardCell[],
  config: GameConfig,
  hasEliminatedInRound: boolean
): EliminationStep | null {
  // 1. Check 归位 (9 distinct eggs)
  const allOccupied = board.every(
    (cell) => cell !== null && cell.pattern !== 'lucky-watch'
  );
  if (allOccupied) {
    const uniquePatterns = new Set(board.map((c) => c!.pattern));
    if (uniquePatterns.size === 9) {
      return {
        type: 'all-nine',
        cells: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        lines: [],
        lineCount: 0,
        bonusDrops: config.allNineBonus,
        chests: { blue: 0, purple: 0, gold: 1 },
      };
    }
  }

  // 2. Check 一线 (Priority: 一线 > 两消)
  const matchedLines: [number, number, number][] = [];
  const lineCellSet = new Set<number>();

  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    const cellA = board[a];
    const cellB = board[b];
    const cellC = board[c];
    if (
      cellA &&
      cellB &&
      cellC &&
      cellA.pattern !== 'lucky-watch' &&
      cellA.pattern === cellB.pattern &&
      cellB.pattern === cellC.pattern
    ) {
      matchedLines.push(line);
      lineCellSet.add(a);
      lineCellSet.add(b);
      lineCellSet.add(c);
    }
  }

  if (matchedLines.length > 0) {
    const lineCount = matchedLines.length;
    return {
      type: 'line',
      cells: Array.from(lineCellSet).sort((x, y) => x - y),
      lines: matchedLines,
      lineCount,
      bonusDrops: lineCount * config.lineBonus,
      chests: { blue: 0, purple: lineCount, gold: 0 },
    };
  }

  // 3. Check 两消 (2 identical eggs anywhere; if 3 unaligned, pick 2 at random)
  const grouped = new Map<EggId, number[]>();
  for (let i = 0; i < 9; i++) {
    const cell = board[i];
    if (cell && cell.pattern !== 'lucky-watch') {
      const eggId = cell.pattern;
      const list = grouped.get(eggId) ?? [];
      list.push(i);
      grouped.set(eggId, list);
    }
  }

  for (const [eggId, indices] of grouped.entries()) {
    if (indices.length >= 2) {
      // Randomly select 2 indices (handles 2, 3 unaligned, or 4 unaligned cleanly)
      const shuffled = [...indices];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const chosenPair = shuffled.slice(0, 2).sort((a, b) => a - b);
      return {
        type: 'pair',
        cells: chosenPair,
        lines: [],
        lineCount: 0,
        pattern: eggId,
        bonusDrops: config.pairBonus,
        chests: { blue: 1, purple: 0, gold: 0 },
      };
    }
  }

  // 4. Check 全消 (Only if at least one 两消 or 一线 eliminated eggs this round and board is now empty)
  const isBoardEmpty = board.every((cell) => cell === null);
  if (isBoardEmpty && hasEliminatedInRound) {
    return {
      type: 'full-clear',
      cells: [],
      lines: [],
      lineCount: 0,
      bonusDrops: config.fullClearBonus,
      chests: { blue: 0, purple: 2, gold: 0 },
    };
  }

  return null;
}

export function applyEliminationToBoard(
  board: BoardCell[],
  step: EliminationStep
): BoardCell[] {
  if (step.type === 'full-clear') {
    return board;
  }
  const removeSet = new Set(step.cells);
  return board.map((cell, idx) => (removeSet.has(idx) ? null : cell));
}

const MODE_LABELS: Record<MultiplierOption, string> = {
  1: '单抽 (×1)',
  10: '十连 (×10)',
  30: '三十连 (×30)',
  50: '五十连 (×50)',
};

function benchmarkSingleMode(
  config: GameConfig,
  multiplier: MultiplierOption,
  trials: number,
  carryOver: boolean
): ProbabilityModeResult {
  const activeSlices =
    config.wheelSlices.length > 0 ? config.wheelSlices : WHEEL_SLICES;
  const cumulativeWeights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i < activeSlices.length; i++) {
    totalWeight += Math.max(0, activeSlices[i].weight);
    cumulativeWeights.push(totalWeight);
  }

  const board = new Int8Array(9).fill(-1);
  const emptyIdx = new Int8Array(9);
  const toClearLine = new Uint8Array(9);
  const pairPositions = new Int8Array(9);

  let sumDrops = 0;
  let sumDurationMs = 0;
  let pairTrig = 0;
  let lineTrig = 0;
  let fullClearTrig = 0;
  let allNineTrig = 0;

  let pairSum = 0;
  let lineSum = 0;
  let fullClearSum = 0;
  let allNineSum = 0;
  let luckySum = 0;
  let watchSum = 0;
  let blueSum = 0;
  let purpleSum = 0;
  let goldSum = 0;

  const MAX_ROUNDS = 1500;
  const watchProb = config.watchProbability;

  const runOneSession = (recordStats: boolean) => {
    let n = multiplier;
    let totalDrops = 0;
    let durationMs = 0;
    let tPair = 0;
    let tLine = 0;
    let tFullClear = 0;
    let tAllNine = 0;
    let tLucky = 0;
    let tWatch = 0;
    let tBlue = 0;
    let tPurple = 0;
    let tGold = 0;
    let rounds = 0;

    while (n > 0 && rounds < MAX_ROUNDS) {
      rounds += 1;
      let emptyCount = 0;
      for (let i = 0; i < 9; i++) {
        if (board[i] === -1) {
          emptyIdx[emptyCount++] = i;
        }
      }
      if (emptyCount === 0) break;

      const dropCount = n < emptyCount ? n : emptyCount;
      for (let i = 0; i < dropCount; i++) {
        const j = i + Math.floor(Math.random() * (emptyCount - i));
        const tmp = emptyIdx[i];
        emptyIdx[i] = emptyIdx[j];
        emptyIdx[j] = tmp;
      }

      let roundWatches = 0;
      let roundLucky = 0;

      for (let i = 0; i < dropCount; i++) {
        const pos = emptyIdx[i];
        if (Math.random() * 100 < watchProb) {
          board[pos] = 9;
          roundWatches += 1;
        } else {
          const egg = Math.floor(Math.random() * 9);
          board[pos] = egg;
          if (egg === 0) {
            roundLucky += 1;
          }
        }
      }

      n -= dropCount;
      totalDrops += dropCount;
      durationMs += 420; // normal-mode drop delay

      if (roundWatches > 0) {
        tWatch += roundWatches;
        durationMs += 480 + roundWatches * 2200 + 320;
        for (let w = 0; w < roundWatches; w++) {
          let chosenSlice = activeSlices[0];
          if (totalWeight > 0) {
            const r = Math.random() * totalWeight;
            for (let s = 0; s < cumulativeWeights.length; s++) {
              if (r <= cumulativeWeights[s]) {
                chosenSlice = activeSlices[s];
                break;
              }
            }
          } else {
            chosenSlice =
              activeSlices[Math.floor(Math.random() * activeSlices.length)];
          }
          n += chosenSlice.bonusDrops;
          tBlue += chosenSlice.chests.blue;
          tPurple += chosenSlice.chests.purple;
          tGold += chosenSlice.chests.gold;
        }
        for (let i = 0; i < 9; i++) {
          if (board[i] === 9) board[i] = -1;
        }
      }

      if (roundLucky > 0) {
        tLucky += roundLucky;
        n += roundLucky * config.luckyEggBonus;
        durationMs += 480;
      }

      let hasEliminated = false;
      while (true) {
        // 1. Check 归位
        let mask = 0;
        let occupied = 0;
        for (let i = 0; i < 9; i++) {
          const v = board[i];
          if (v >= 0 && v < 9) {
            occupied += 1;
            mask |= 1 << v;
          }
        }
        if (occupied === 9 && mask === 511) {
          board.fill(-1);
          n += config.allNineBonus;
          tGold += 1;
          tAllNine += 1;
          durationMs += 520;
          break;
        }

        // 2. Check 一线
        toClearLine.fill(0);
        let matchedLines = 0;
        for (let l = 0; l < 8; l++) {
          const [a, b, c] = WINNING_LINES[l];
          const va = board[a];
          if (va >= 0 && va < 9 && va === board[b] && va === board[c]) {
            matchedLines += 1;
            toClearLine[a] = 1;
            toClearLine[b] = 1;
            toClearLine[c] = 1;
          }
        }
        if (matchedLines > 0) {
          for (let i = 0; i < 9; i++) {
            if (toClearLine[i] === 1) board[i] = -1;
          }
          n += matchedLines * config.lineBonus;
          tPurple += matchedLines;
          tLine += matchedLines;
          hasEliminated = true;
          durationMs += 520 + 220;
          continue;
        }

        // 3. Check 两消
        let paired = false;
        for (let egg = 0; egg < 9; egg++) {
          let cnt = 0;
          for (let i = 0; i < 9; i++) {
            if (board[i] === egg) {
              pairPositions[cnt++] = i;
            }
          }
          if (cnt >= 2) {
            const i1 = Math.floor(Math.random() * cnt);
            let i2 = Math.floor(Math.random() * (cnt - 1));
            if (i2 >= i1) i2 += 1;
            board[pairPositions[i1]] = -1;
            board[pairPositions[i2]] = -1;
            n += config.pairBonus;
            tBlue += 1;
            tPair += 1;
            hasEliminated = true;
            paired = true;
            durationMs += 520 + 220;
            break;
          }
        }
        if (paired) continue;

        // 4. Check 全消
        if (hasEliminated) {
          let emptyAll = true;
          for (let i = 0; i < 9; i++) {
            if (board[i] !== -1) {
              emptyAll = false;
              break;
            }
          }
          if (emptyAll) {
            n += config.fullClearBonus;
            tPurple += 2;
            tFullClear += 1;
            durationMs += 520;
          }
        }
        break;
      }

      if (n > 0) {
        durationMs += 200;
      }
    }

    if (recordStats) {
      sumDrops += totalDrops;
      sumDurationMs += durationMs;
      if (tPair > 0) pairTrig += 1;
      if (tLine > 0) lineTrig += 1;
      if (tFullClear > 0) fullClearTrig += 1;
      if (tAllNine > 0) allNineTrig += 1;
      pairSum += tPair;
      lineSum += tLine;
      fullClearSum += tFullClear;
      allNineSum += tAllNine;
      luckySum += tLucky;
      watchSum += tWatch;
      blueSum += tBlue;
      purpleSum += tPurple;
      goldSum += tGold;
    }
  };

  if (carryOver) {
    for (let w = 0; w < 25; w++) {
      runOneSession(false);
    }
  }

  for (let t = 0; t < trials; t++) {
    if (!carryOver) {
      board.fill(-1);
    }
    runOneSession(true);
  }

  return {
    multiplier,
    label: MODE_LABELS[multiplier],
    trials,
    avgTotalDrops: sumDrops / trials,
    avgDurationMs: sumDurationMs / trials,
    pairTriggerRate: (pairTrig / trials) * 100,
    pairAvgCount: pairSum / trials,
    lineTriggerRate: (lineTrig / trials) * 100,
    lineAvgCount: lineSum / trials,
    fullClearTriggerRate: (fullClearTrig / trials) * 100,
    fullClearAvgCount: fullClearSum / trials,
    allNineTriggerRate: (allNineTrig / trials) * 100,
    allNineAvgCount: allNineSum / trials,
    luckyEggAvgCount: luckySum / trials,
    watchAvgCount: watchSum / trials,
    avgBlueChests: blueSum / trials,
    avgPurpleChests: purpleSum / trials,
    avgGoldChests: goldSum / trials,
  };
}

function benchmarkEqualSpendStrategy(
  config: GameConfig,
  budget: number,
  multiplier: MultiplierOption,
  repeatCount: number,
  strategyLabel: string,
  trials: number
): EqualSpendStrategyResult {
  const activeSlices =
    config.wheelSlices.length > 0 ? config.wheelSlices : WHEEL_SLICES;
  const cumulativeWeights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i < activeSlices.length; i++) {
    totalWeight += Math.max(0, activeSlices[i].weight);
    cumulativeWeights.push(totalWeight);
  }

  const board = new Int8Array(9).fill(-1);
  const emptyIdx = new Int8Array(9);
  const toClearLine = new Uint8Array(9);
  const pairPositions = new Int8Array(9);
  const MAX_ROUNDS = 1500;
  const watchProb = config.watchProbability;

  const runSinglePull = () => {
    let n = multiplier;
    let drops = 0;
    let durationMs = 0;
    let pair = 0;
    let line = 0;
    let fullClear = 0;
    let allNine = 0;
    let blue = 0;
    let purple = 0;
    let gold = 0;
    let rounds = 0;

    while (n > 0 && rounds < MAX_ROUNDS) {
      rounds += 1;
      let emptyCount = 0;
      for (let i = 0; i < 9; i++) {
        if (board[i] === -1) emptyIdx[emptyCount++] = i;
      }
      if (emptyCount === 0) break;

      const dropCount = n < emptyCount ? n : emptyCount;
      for (let i = 0; i < dropCount; i++) {
        const j = i + Math.floor(Math.random() * (emptyCount - i));
        const tmp = emptyIdx[i];
        emptyIdx[i] = emptyIdx[j];
        emptyIdx[j] = tmp;
      }

      let rw = 0;
      let rl = 0;
      for (let i = 0; i < dropCount; i++) {
        const pos = emptyIdx[i];
        if (Math.random() * 100 < watchProb) {
          board[pos] = 9;
          rw += 1;
        } else {
          const egg = Math.floor(Math.random() * 9);
          board[pos] = egg;
          if (egg === 0) rl += 1;
        }
      }

      n -= dropCount;
      drops += dropCount;
      durationMs += 420;

      if (rw > 0) {
        durationMs += 480 + rw * 2200 + 320;
        for (let w = 0; w < rw; w++) {
          let chosenSlice = activeSlices[0];
          if (totalWeight > 0) {
            const r = Math.random() * totalWeight;
            for (let s = 0; s < cumulativeWeights.length; s++) {
              if (r <= cumulativeWeights[s]) {
                chosenSlice = activeSlices[s];
                break;
              }
            }
          } else {
            chosenSlice = activeSlices[Math.floor(Math.random() * activeSlices.length)];
          }
          n += chosenSlice.bonusDrops;
          blue += chosenSlice.chests.blue;
          purple += chosenSlice.chests.purple;
          gold += chosenSlice.chests.gold;
        }
        for (let i = 0; i < 9; i++) {
          if (board[i] === 9) board[i] = -1;
        }
      }

      if (rl > 0) {
        n += rl * config.luckyEggBonus;
        durationMs += 480;
      }

      let hasEliminated = false;
      while (true) {
        let mask = 0;
        let occupied = 0;
        for (let i = 0; i < 9; i++) {
          const v = board[i];
          if (v >= 0 && v < 9) {
            occupied += 1;
            mask |= 1 << v;
          }
        }
        if (occupied === 9 && mask === 511) {
          board.fill(-1);
          n += config.allNineBonus;
          gold += 1;
          allNine += 1;
          durationMs += 520;
          break;
        }

        toClearLine.fill(0);
        let matchedLines = 0;
        for (let l = 0; l < 8; l++) {
          const [a, b, c] = WINNING_LINES[l];
          const va = board[a];
          if (va >= 0 && va < 9 && va === board[b] && va === board[c]) {
            matchedLines += 1;
            toClearLine[a] = 1;
            toClearLine[b] = 1;
            toClearLine[c] = 1;
          }
        }
        if (matchedLines > 0) {
          for (let i = 0; i < 9; i++) {
            if (toClearLine[i] === 1) board[i] = -1;
          }
          n += matchedLines * config.lineBonus;
          purple += matchedLines;
          line += matchedLines;
          hasEliminated = true;
          durationMs += 520 + 220;
          continue;
        }

        let paired = false;
        for (let egg = 0; egg < 9; egg++) {
          let cnt = 0;
          for (let i = 0; i < 9; i++) {
            if (board[i] === egg) pairPositions[cnt++] = i;
          }
          if (cnt >= 2) {
            const i1 = Math.floor(Math.random() * cnt);
            let i2 = Math.floor(Math.random() * (cnt - 1));
            if (i2 >= i1) i2 += 1;
            board[pairPositions[i1]] = -1;
            board[pairPositions[i2]] = -1;
            n += config.pairBonus;
            blue += 1;
            pair += 1;
            hasEliminated = true;
            paired = true;
            durationMs += 520 + 220;
            break;
          }
        }
        if (paired) continue;

        if (hasEliminated) {
          let emptyAll = true;
          for (let i = 0; i < 9; i++) {
            if (board[i] !== -1) {
              emptyAll = false;
              break;
            }
          }
          if (emptyAll) {
            n += config.fullClearBonus;
            purple += 2;
            fullClear += 1;
            durationMs += 520;
          }
        }
        break;
      }

      if (n > 0) durationMs += 200;
    }

    return { drops, durationMs, pair, line, fullClear, allNine, blue, purple, gold };
  };

  for (let w = 0; w < 25; w++) {
    runSinglePull();
  }

  let sDrops = 0;
  let sMs = 0;
  let sPair = 0;
  let sLine = 0;
  let sFull = 0;
  let sNine = 0;
  let sBlue = 0;
  let sPurple = 0;
  let sGold = 0;
  let trigLine = 0;
  let trigFull = 0;
  let trigNine = 0;

  for (let t = 0; t < trials; t++) {
    let bDrops = 0;
    let bMs = 0;
    let bPair = 0;
    let bLine = 0;
    let bFull = 0;
    let bNine = 0;
    let bBlue = 0;
    let bPurple = 0;
    let bGold = 0;

    for (let r = 0; r < repeatCount; r++) {
      const res = runSinglePull();
      bDrops += res.drops;
      bMs += res.durationMs;
      bPair += res.pair;
      bLine += res.line;
      bFull += res.fullClear;
      bNine += res.allNine;
      bBlue += res.blue;
      bPurple += res.purple;
      bGold += res.gold;
    }

    sDrops += bDrops;
    sMs += bMs;
    sPair += bPair;
    sLine += bLine;
    sFull += bFull;
    sNine += bNine;
    sBlue += bBlue;
    sPurple += bPurple;
    sGold += bGold;
    if (bLine > 0) trigLine += 1;
    if (bFull > 0) trigFull += 1;
    if (bNine > 0) trigNine += 1;
  }

  return {
    budget,
    strategyLabel,
    multiplier,
    repeatCount,
    avgTotalDrops: sDrops / trials,
    avgDurationMs: sMs / trials,
    pairAvgCount: sPair / trials,
    lineTriggerRate: (trigLine / trials) * 100,
    lineAvgCount: sLine / trials,
    fullClearTriggerRate: (trigFull / trials) * 100,
    fullClearAvgCount: sFull / trials,
    allNineTriggerRate: (trigNine / trials) * 100,
    allNineAvgCount: sNine / trials,
    avgBlueChests: sBlue / trials,
    avgPurpleChests: sPurple / trials,
    avgGoldChests: sGold / trials,
  };
}

const EQUAL_SPEND_SPECS: {
  budget: number;
  multiplier: MultiplierOption;
  repeatCount: number;
  label: string;
}[] = [
  { budget: 10, multiplier: 1, repeatCount: 10, label: '10 次单抽 (×1)' },
  { budget: 10, multiplier: 10, repeatCount: 1, label: '1 次十连 (×10)' },
  { budget: 30, multiplier: 1, repeatCount: 30, label: '30 次单抽 (×1)' },
  { budget: 30, multiplier: 10, repeatCount: 3, label: '3 次十连 (×10)' },
  { budget: 30, multiplier: 30, repeatCount: 1, label: '1 次三十连 (×30)' },
  { budget: 50, multiplier: 1, repeatCount: 50, label: '50 次单抽 (×1)' },
  { budget: 50, multiplier: 10, repeatCount: 5, label: '5 次十连 (×10)' },
  { budget: 50, multiplier: 50, repeatCount: 1, label: '1 次五十连 (×50)' },
];

export function runProbabilityBenchmark(
  config: GameConfig,
  trialsPerMode = 10000
): ProbabilityReport {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const multipliers: MultiplierOption[] = [1, 10, 30, 50];

  const carryOverResults = multipliers.map((m) =>
    benchmarkSingleMode(config, m, trialsPerMode, true)
  );
  const emptyStartResults = multipliers.map((m) =>
    benchmarkSingleMode(config, m, trialsPerMode, false)
  );
  const equalTrials = Math.max(1500, Math.round(trialsPerMode / 3));
  const equalSpendResults = EQUAL_SPEND_SPECS.map((spec) =>
    benchmarkEqualSpendStrategy(
      config,
      spec.budget,
      spec.multiplier,
      spec.repeatCount,
      spec.label,
      equalTrials
    )
  );

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    trialsPerMode,
    durationMs: Math.round(end - start),
    carryOverResults,
    emptyStartResults,
    equalSpendResults,
  };
}

export async function runProbabilityBenchmarkAsync(
  config: GameConfig,
  trialsPerMode = 10000,
  isCancelled?: () => boolean
): Promise<ProbabilityReport | null> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const multipliers: MultiplierOption[] = [1, 10, 30, 50];
  const yieldFrame = () => new Promise<void>((res) => setTimeout(res, 0));

  const carryOverResults: ProbabilityModeResult[] = [];
  for (const m of multipliers) {
    await yieldFrame();
    if (isCancelled?.()) return null;
    carryOverResults.push(benchmarkSingleMode(config, m, trialsPerMode, true));
  }

  const emptyStartResults: ProbabilityModeResult[] = [];
  for (const m of multipliers) {
    await yieldFrame();
    if (isCancelled?.()) return null;
    emptyStartResults.push(benchmarkSingleMode(config, m, trialsPerMode, false));
  }

  const equalTrials = Math.max(1500, Math.round(trialsPerMode / 3));
  const equalSpendResults: EqualSpendStrategyResult[] = [];
  for (const spec of EQUAL_SPEND_SPECS) {
    await yieldFrame();
    if (isCancelled?.()) return null;
    equalSpendResults.push(
      benchmarkEqualSpendStrategy(
        config,
        spec.budget,
        spec.multiplier,
        spec.repeatCount,
        spec.label,
        equalTrials
      )
    );
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    trialsPerMode,
    durationMs: Math.round(end - start),
    carryOverResults,
    emptyStartResults,
    equalSpendResults,
  };
}
