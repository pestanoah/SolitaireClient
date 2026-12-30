import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameThemeProvider, spacing } from '../theme';
import { styles } from './GameScreen.styles';
import { CardView } from '../components/CardView';
import { ConfirmModal } from '../components/ConfirmModal';
import { FoundationPile } from '../components/FoundationPile';
import { GameHeader } from '../components/GameHeader';
import { TableMetaStrip } from '../components/TableMetaStrip';
import { BottomBar } from '../components/BottomBar';
import { GameOverModal } from '../components/GameOverModal';
import { SaveStatusFeedback, SettingsModal } from '../components/SettingsModal';
import { StatsModal } from '../components/StatsModal';
import { StockWaste } from '../components/StockWaste';
import { TableauColumn, calculateTableauOffsets } from '../components/TableauColumn';
import { WinModal } from '../components/WinModal';
import { SeedModal } from '../components/SeedModal';
import { DailyChallengeModal } from '../components/DailyChallengeModal';
import { RewardsModal } from '../components/RewardsModal';
import {
  DealingOverlay,
  DEFAULT_DEAL_STAGGER_MS,
  DEFAULT_DEAL_DURATION_MS,
} from '../components/DealingOverlay';

export { calculateTableauOffsets, DEFAULT_DEAL_STAGGER_MS, DEFAULT_DEAL_DURATION_MS };
import {
  createEmptyGame,
  dealKlondike,
  DealStep,
  generateKlondikeDealSteps,
  getDailyChallengeSeed,
  isDateSeed,
  isSeedWinnable,
} from '../engine/deck';
import {
  clearSolutionCache,
  findAvailableHints,
  findOptimalHint,
  Hint,
  moveRecordToHint,
  setCachedSolution,
} from '../engine/hints';
import {
  autoCompleteStep,
  drawCards,
  findSmartMove,
  moveCards,
  replayGame,
  undo,
} from '../engine/klondike';
import {
  canAutoComplete,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  getVisibleWasteCount,
  hasAvailableMoves,
  hasLegalMoves,
  isGameWon,
} from '../engine/rules';
import { checkWinnable } from '../engine/solver';
import { Card, FOUNDATION_SUITS, GameState, PileLocation, PileType, PlayerStats, UserSettings } from '../engine/types';
import {
  calculateDailyStreak,
  DailyChallengeHistory,
  extractDailyDate,
} from '../engine/daily';
import {
  awardPoints,
  calculateWinPoints,
  DEFAULT_REWARDS_STATE,
  equipReward,
  getRewardById,
  redeemReward,
  resolveEquippedThemes,
  RewardsState,
  WinPointsBreakdown,
} from '../engine/rewards';
import {
  clearGameState,
  exportAllSaveData,
  formatSaveImportSummary,
  importAllSaveData,
  loadDailyChallenges,
  loadGameState,
  loadRewardsState,
  loadSettings,
  loadStats,
  parseSaveData,
  recordDailyChallengeWon,
  recordGameEnd,
  resetStats,
  saveGameState,
  saveRewardsState,
  saveSettings,
  serializeSaveData,
} from '../storage/storage';
import {
  playCardMoveSound,
  playDealSound,
  playGameOverSound,
  playResetSound,
  setSoundEnabled,
} from '../utils/sound';
import { cleanUrlParams, parseSeedFromUrl, shareGameDeck, ShareGameStats } from '../utils/share';
import { buildSaveFilename, exportSaveToFile, pickSaveFile } from '../utils/saveFile';
import { syncWebThemeChrome } from '../utils/webChrome';

interface AnimatingCardData {
  cards: Card[];
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  hiddenCardIds: string[];
  direction?: 'horizontal' | 'vertical';
  isReset?: boolean;
  isDraw?: boolean;
}

interface DragState {
  from: PileLocation;
  cards: Card[];
  cardIds: string[];
  startPos: { x: number; y: number };
}

const EMPTY_CARD_IDS: string[] = [];

// Auto-complete speed configuration (2x speed: 80ms delay, 100ms move animation)
export const AUTO_COMPLETE_DELAY_MS = 80;
export const AUTO_COMPLETE_ANIMATION_DURATION_MS = 100;

export interface PilePositionParams {
  boardWidth: number;
  cardWidth: number;
  cardHeight: number;
  gap: number;
  fanOffset: number;
  upOffset: number;
  downOffset: number;
  isRightHanded: boolean;
  drawCount: 1 | 3;
  wasteCount: number;
  visibleWasteCount?: number;
  topRowY?: number;
  tableauRowY?: number;
  maxColumnHeight?: number;
}

export function calculatePileBasePosition(
  pile: { type: PileType; index?: number },
  params: PilePositionParams
): { x: number; y: number } {
  const {
    boardWidth,
    cardWidth,
    cardHeight,
    gap,
    fanOffset,
    isRightHanded,
    drawCount,
    wasteCount,
    visibleWasteCount: propVisibleWasteCount,
    topRowY = 0,
    tableauRowY = cardHeight + spacing.xxl,
  } = params;

  if (pile.type === 'stock') {
    if (isRightHanded) {
      return {
        x: boardWidth - cardWidth,
        y: topRowY,
      };
    }
    return {
      x: 0,
      y: topRowY,
    };
  }

  if (pile.type === 'waste') {
    const visibleCount =
      propVisibleWasteCount !== undefined
        ? propVisibleWasteCount
        : drawCount === 3
        ? Math.min(3, wasteCount)
        : Math.min(1, wasteCount);
    const currentWasteWidth = cardWidth + Math.max(0, visibleCount - 1) * fanOffset;

    if (isRightHanded) {
      return {
        x: boardWidth - cardWidth - spacing.lg - currentWasteWidth,
        y: topRowY,
      };
    }
    return {
      x: cardWidth + spacing.lg,
      y: topRowY,
    };
  }

  if (pile.type === 'foundation') {
    const fIndex = pile.index ?? 0;
    if (isRightHanded) {
      return {
        x: fIndex * (cardWidth + gap),
        y: topRowY,
      };
    }
    const foundationsStartX = boardWidth - (4 * cardWidth + 3 * gap);
    return {
      x: foundationsStartX + fIndex * (cardWidth + gap),
      y: topRowY,
    };
  }

  // Tableau column
  const tIndex = pile.index ?? 0;
  const tableauGap = (boardWidth - 7 * cardWidth) / 6;
  const colX = isRightHanded
    ? (6 - tIndex) * (cardWidth + tableauGap)
    : tIndex * (cardWidth + tableauGap);

  return {
    x: colX,
    y: tableauRowY,
  };
}

export function calculatePileCardPosition(
  pile: { type: PileType; index?: number },
  cardIndexInPile: number,
  state: GameState,
  params: PilePositionParams
): { x: number; y: number } {
  const visibleWasteCount =
    params.visibleWasteCount !== undefined
      ? params.visibleWasteCount
      : getVisibleWasteCount(state);

  const basePos = calculatePileBasePosition(pile, {
    ...params,
    wasteCount: state.waste.length,
    visibleWasteCount,
    drawCount: state.drawCount,
  });

  if (pile.type === 'stock' || pile.type === 'foundation') {
    return basePos;
  }

  if (pile.type === 'waste') {
    const effectiveCount = Math.max(
      1,
      cardIndexInPile !== undefined && cardIndexInPile >= 0 ? cardIndexInPile + 1 : state.waste.length
    );
    const visibleCount = Math.min(visibleWasteCount, effectiveCount);
    const hOffset = Math.max(0, visibleCount - 1) * params.fanOffset;
    return {
      x: basePos.x + hOffset,
      y: basePos.y,
    };
  }

  // Tableau column
  const tIndex = pile.index ?? 0;
  const col = state.tableau[tIndex] ?? [];
  const { offsets } = calculateTableauOffsets(
    col,
    params.cardHeight,
    params.upOffset,
    params.downOffset,
    params.maxColumnHeight
  );

  let vertOffset = 0;
  if (cardIndexInPile < offsets.length) {
    vertOffset = offsets[cardIndexInPile];
  } else if (offsets.length > 0) {
    const lastCard = col[col.length - 1];
    vertOffset =
      offsets[offsets.length - 1] + (lastCard?.faceUp ? params.upOffset : params.downOffset);
  }

  return {
    x: basePos.x,
    y: basePos.y + vertOffset,
  };
}

export const GameScreen: React.FC = () => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = windowWidth > windowHeight;

  // Settings & Stats
  const [settings, setSettings] = useState<UserSettings>({
    drawCount: 1,
    autoMoveOnTap: true,
    rightHanded: false,
  });
  const isRightHanded = settings.rightHanded === true;
  const [stats, setStats] = useState<PlayerStats>({
    gamesPlayed: 0,
    gamesWon: 0,
    highScore: 0,
    bestTimeSeconds: null,
  });
  const [statsVisible, setStatsVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatusFeedback | null>(null);
  const [seedModalVisible, setSeedModalVisible] = useState(false);
  const [dailyModalVisible, setDailyModalVisible] = useState(false);
  const [rewardsModalVisible, setRewardsModalVisible] = useState(false);
  const [dailyHistory, setDailyHistory] = useState<DailyChallengeHistory>({});
  const dailyHistoryRef = useRef<DailyChallengeHistory>(dailyHistory);
  dailyHistoryRef.current = dailyHistory;

  const [rewardsState, setRewardsState] = useState<RewardsState>(() => ({
    ...DEFAULT_REWARDS_STATE,
  }));
  const rewardsStateRef = useRef<RewardsState>(rewardsState);
  rewardsStateRef.current = rewardsState;
  const [lastWinPoints, setLastWinPoints] = useState<WinPointsBreakdown | null>(null);

  const resolvedTheme = useMemo(() => resolveEquippedThemes(rewardsState), [rewardsState]);

  // Keep web/PWA document chrome (html, body, theme-color, iOS status bar anchor)
  // in sync with the active felt background so safe areas and overscroll match.
  useEffect(() => {
    syncWebThemeChrome(resolvedTheme.felt.background);
  }, [resolvedTheme.felt.background]);

  const dailyStreakInfo = useMemo(
    () => calculateDailyStreak(dailyHistory),
    [dailyHistory]
  );

  // Active Game State
  const [gameState, setGameState] = useState<GameState>(() => createEmptyGame(1));
  const latestGameStateRef = useRef<GameState>(gameState);
  latestGameStateRef.current = gameState;
  const [selectedCards, setSelectedCards] = useState<{
    from: PileLocation;
    cardIds: string[];
  } | null>(null);
  const [lossReason, setLossReason] = useState<'no_moves' | 'forfeit'>('no_moves');
  const [gameOverDismissed, setGameOverDismissed] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);
  const recordedWinsRef = useRef<Set<string>>(new Set());
  const recordedLossesRef = useRef<Set<string>>(new Set());

  // Animation State
  const animProgress = useRef(new Animated.Value(0)).current;
  const [animatingCard, setAnimatingCard] = useState<AnimatingCardData | null>(null);
  const [dealingState, setDealingState] = useState<{ game: GameState; steps: DealStep[] } | null>(null);
  const isDealing = dealingState !== null;

  // Drag State
  const [dragState, setDraggedCard] = useState<DragState | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const dragPan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const isAnimatingRef = useRef(false);
  const isAutoCompletingRef = useRef(false);
  const animTokenRef = useRef(0);
  const activeAnimWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelActiveAnimations = useCallback(() => {
    animTokenRef.current += 1;
    if (activeAnimWatchdogRef.current) {
      clearTimeout(activeAnimWatchdogRef.current);
      activeAnimWatchdogRef.current = null;
    }
    animProgress.stopAnimation();
    dragPan.stopAnimation();
  }, [animProgress, dragPan]);

  const runProgressAnimation = useCallback(
    (
      duration: number,
      easing: (value: number) => number,
      onComplete: () => void
    ) => {
      if (activeAnimWatchdogRef.current) {
        clearTimeout(activeAnimWatchdogRef.current);
        activeAnimWatchdogRef.current = null;
      }
      const token = ++animTokenRef.current;
      let settled = false;
      const finish = () => {
        if (settled || animTokenRef.current !== token) return;
        settled = true;
        if (activeAnimWatchdogRef.current) {
          clearTimeout(activeAnimWatchdogRef.current);
          activeAnimWatchdogRef.current = null;
        }
        onComplete();
      };

      activeAnimWatchdogRef.current = setTimeout(finish, Math.max(50, duration + 250));
      animProgress.setValue(0);
      Animated.timing(animProgress, {
        toValue: 1,
        duration,
        easing,
        useNativeDriver: Platform.OS !== 'web',
      }).start(finish);
    },
    [animProgress]
  );

  const commitGameState = useCallback((nextState: GameState) => {
    const current = latestGameStateRef.current;
    const mergedState =
      current.id === nextState.id && current.elapsedSeconds > nextState.elapsedSeconds
        ? { ...nextState, elapsedSeconds: current.elapsedSeconds }
        : nextState;
    latestGameStateRef.current = mergedState;
    setGameState(mergedState);
  }, []);

  useEffect(() => {
    return () => {
      if (activeAnimWatchdogRef.current) {
        clearTimeout(activeAnimWatchdogRef.current);
        activeAnimWatchdogRef.current = null;
      }
    };
  }, []);

  // Toast / Hint Banner
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Active Hint State (Highlighting)
  const [activeHint, setActiveHint] = useState<Hint | null>(null);
  const hintIndexRef = useRef<number>(0);
  const hintHighlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWinningPathRef = useRef<boolean>(false);

  const clearActiveHint = useCallback(() => {
    if (hintHighlightTimeoutRef.current) {
      clearTimeout(hintHighlightTimeoutRef.current);
      hintHighlightTimeoutRef.current = null;
    }
    setActiveHint(null);
    isWinningPathRef.current = false;
  }, []);

  const showHint = useCallback((msg: string, duration = 2800) => {
    if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
    setHintMessage(msg);
    hintTimeoutRef.current = setTimeout(() => {
      setHintMessage(null);
    }, duration);
  }, []);

  const [isCheckingHint, setIsCheckingHint] = useState(false);
  const isCheckingHintRef = useRef(false);

  const handleHint = useCallback(async () => {
    const current = latestGameStateRef.current;
    if (isAnimatingRef.current || isAutoCompletingRef.current || isCheckingHintRef.current) return;
    if (current.status !== 'playing') {
      if (current.status === 'lost') {
        setGameOverDismissed(false);
      }
      return;
    }

    // If an active hint is already showing and the player taps again:
    // If on a known winning path, re-display the winning path hint rather than cycling to losing heuristic moves.
    if (activeHint) {
      if (isWinningPathRef.current) {
        showHint(`💡 ${activeHint.message}`, 4000);
        return;
      }
      const hints = findAvailableHints(current);
      if (hints.length > 0) {
        const nextIndex = (hintIndexRef.current + 1) % hints.length;
        hintIndexRef.current = nextIndex;
        const hint = hints[nextIndex];
        setActiveHint(hint);
        showHint(`💡 ${hint.message}`, 4000);

        if (hintHighlightTimeoutRef.current) {
          clearTimeout(hintHighlightTimeoutRef.current);
        }
        hintHighlightTimeoutRef.current = setTimeout(() => {
          setActiveHint(null);
          isWinningPathRef.current = false;
        }, 4000);
        return;
      }
    }

    isCheckingHintRef.current = true;
    setIsCheckingHint(true);

    try {
      const result = await findOptimalHint(current, {
        timeoutMs: 2500,
        maxStates: 35000,
      });

      // Discard if state changed while finding hint
      if (
        latestGameStateRef.current.id !== current.id ||
        latestGameStateRef.current.moves !== current.moves
      ) {
        return;
      }

      if (!result) {
        clearActiveHint();
        if (!hasLegalMoves(current)) {
          showHint('No valid moves available.');
          playGameOverSound();
          setLossReason('no_moves');
          setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
          return;
        }

        // Legal moves exist, but no optimal or heuristic hint found within budget.
        // Query solver to verify if the game is mathematically unwinnable.
        const winCheck = await checkWinnable(current, { timeoutMs: 1500, maxStates: 20000 });
        if (
          latestGameStateRef.current.id === current.id &&
          latestGameStateRef.current.moves === current.moves &&
          latestGameStateRef.current.status === 'playing'
        ) {
          if (winCheck.status === 'unwinnable') {
            showHint('No valid moves available.');
            playGameOverSound();
            setLossReason('no_moves');
            setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
          } else if (
            winCheck.status === 'winnable' &&
            winCheck.solutionMoves &&
            winCheck.solutionMoves.length > 0
          ) {
            setCachedSolution(current, winCheck.solutionMoves);
            const fallbackHint = moveRecordToHint(current, winCheck.solutionMoves[0]);
            if (fallbackHint) {
              hintIndexRef.current = 0;
              isWinningPathRef.current = true;
              setActiveHint(fallbackHint);
              showHint(`💡 ${fallbackHint.message}`, 4000);
              if (hintHighlightTimeoutRef.current) {
                clearTimeout(hintHighlightTimeoutRef.current);
              }
              hintHighlightTimeoutRef.current = setTimeout(() => {
                setActiveHint(null);
                isWinningPathRef.current = false;
              }, 4000);
            } else {
              showHint('No strategic hint found. Try exploring other moves.');
            }
          } else {
            showHint('No strategic hint found. Try exploring other moves.');
          }
        }
        return;
      }

      hintIndexRef.current = 0;
      isWinningPathRef.current = result.isWinningPath;
      setActiveHint(result.hint);
      showHint(`💡 ${result.hint.message}`, 4000);

      if (hintHighlightTimeoutRef.current) {
        clearTimeout(hintHighlightTimeoutRef.current);
      }
      hintHighlightTimeoutRef.current = setTimeout(() => {
        setActiveHint(null);
        isWinningPathRef.current = false;
      }, 4000);
    } catch {
      // Fallback to synchronous hints on any unexpected error
      const hints = findAvailableHints(current);
      if (hints.length > 0) {
        const hint = hints[0];
        isWinningPathRef.current = false;
        setActiveHint(hint);
        showHint(`💡 ${hint.message}`, 4000);
      }
    } finally {
      setIsCheckingHint(false);
      isCheckingHintRef.current = false;
    }
  }, [activeHint, clearActiveHint, showHint]);

  // Winnability Solver State
  const [isCheckingWinnable, setIsCheckingWinnable] = useState(false);
  const isCheckingWinnableRef = useRef(false);

  const handleCheckWinnable = useCallback(async () => {
    const current = latestGameStateRef.current;
    if (isAnimatingRef.current || isAutoCompletingRef.current || isCheckingWinnableRef.current) return;
    if (current.status !== 'playing') return;

    setIsCheckingWinnable(true);
    isCheckingWinnableRef.current = true;

    try {
      const result = await checkWinnable(current, {
        maxStates: 150000,
        timeoutMs: 12000,
      });

      // Ensure the board hasn't changed or reset while the solver was computing
      if (
        latestGameStateRef.current.id !== current.id ||
        latestGameStateRef.current.moves !== current.moves
      ) {
        return;
      }

      if (result.status === 'winnable') {
        if (result.solutionMoves && result.solutionMoves.length > 0) {
          setCachedSolution(current, result.solutionMoves);
        }
        showHint('Game is still winnable.', 4000);
      } else if (result.status === 'unwinnable') {
        clearSolutionCache();
        showHint('No winning path from this position.', 4000);
      } else {
        showHint('Complex position — could not confirm a win.', 4000);
      }
    } catch {
      showHint('Unable to check winnability.', 3000);
    } finally {
      setIsCheckingWinnable(false);
      isCheckingWinnableRef.current = false;
    }
  }, [showHint]);

  // Measured Board Layout Positions (Relative to styles.board)
  const topRowLayoutRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const tableauRowLayoutRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const foundationsRowLayoutRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const stockLayoutRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const wasteLayoutRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const foundationLayoutsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const tableauLayoutsRef = useRef<Map<number, { x: number; y: number }>>(new Map());

  const [measuredBoardWidth, setMeasuredBoardWidth] = useState<number>(0);

  const handleStockLayout = useCallback((_x: number, _y: number) => {}, []);
  const handleWasteLayout = useCallback((_x: number, _y: number) => {}, []);

  // Calculate responsive dimensions
  const {
    maxBoardWidth,
    gap,
    cardWidth,
    cardHeight,
    downOffset,
    upOffset,
    fanOffset,
    rowGap,
    maxColumnHeight,
  } = useMemo(() => {
    // Header, meta strip, bottom bar & paddings based on orientation
    const headerHeight = isLandscape ? 38 : 58;
    const metaStripHeight = isLandscape ? 0 : 40;
    const bottomBarHeight = isLandscape ? 0 : 56;
    const boardPaddingVertical = isLandscape ? 6 : spacing.md;
    const tableauPaddingBottom = isLandscape ? 0 : spacing.bottomBarPadding;
    const rowGap = isLandscape
      ? Math.max(6, Math.min(12, Math.floor(windowHeight * 0.02)))
      : spacing.xxl;

    // Available width calculation
    const maxAvailableWidth = Math.min(windowWidth - (isLandscape ? 24 : 16), isLandscape ? 820 : 760);
    const preliminaryGap = Math.max(4, Math.floor(maxAvailableWidth * 0.015));
    const cardWidthFromWidth = Math.max(38, Math.floor((maxAvailableWidth - preliminaryGap * 6 - 16) / 7));
    const cardHeightFromWidth = Math.floor(cardWidthFromWidth * 1.4);

    // Available height calculation
    const availableBoardHeight = Math.max(
      200,
      windowHeight -
        headerHeight -
        metaStripHeight -
        bottomBarHeight -
        boardPaddingVertical * 2 -
        tableauPaddingBottom
    );
    const heightBudget = Math.max(160, availableBoardHeight - rowGap);

    // Height-constrained card sizing (guarantees top row + tableau fit within available height without scrolling)
    const cardHeightFromHeight = Math.floor(heightBudget / (isLandscape ? 3.4 : 4.0));

    // Card dimensions respect BOTH width and height constraints
    const cardHeight = Math.max(
      48,
      Math.min(cardHeightFromWidth, isLandscape ? cardHeightFromHeight : cardHeightFromWidth)
    );
    const cardWidth = Math.max(34, Math.floor(cardHeight / 1.4));

    // Inter-column gap sized proportionally to card width so columns sit comfortably close together
    const gap = isLandscape
      ? Math.max(6, Math.min(10, Math.floor(cardWidth * 0.12)))
      : preliminaryGap;

    // Precise board width (7 columns + 6 gaps) so tableau columns are never over-spaced
    const targetBoardWidth = cardWidth * 7 + gap * 6;
    const maxBoardWidth = Math.min(maxAvailableWidth, targetBoardWidth);

    // Dynamic vertical offsets
    const downOffset = isLandscape
      ? Math.max(6, Math.floor(cardHeight * 0.12))
      : Math.max(12, Math.floor(cardHeight * 0.16));
    const upOffset = isLandscape
      ? Math.max(14, Math.floor(cardHeight * 0.24))
      : Math.max(28, Math.floor(cardHeight * 0.32));
    const fanOffset = Math.max(10, Math.floor(cardWidth * 0.28));

    // Max allowed tableau column height to guarantee zero vertical scrolling
    const maxColumnHeight = Math.max(cardHeight + 20, availableBoardHeight - cardHeight - rowGap);

    return {
      maxBoardWidth,
      gap,
      cardWidth,
      cardHeight,
      downOffset,
      upOffset,
      fanOffset,
      rowGap,
      maxColumnHeight,
    };
  }, [windowWidth, windowHeight, isLandscape]);

  // Persistence and Hydration tracking
  const isHydratedRef = useRef(false);
  const lastSavedGameRef = useRef<GameState | null>(null);

  // Load initial saved game and stats
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const loadedSettings = await loadSettings();
      if (!isMounted) return;
      setSettings(loadedSettings);
      setSoundEnabled(loadedSettings.soundEnabled !== false);

      const loadedStats = await loadStats();
      if (!isMounted) return;
      setStats(loadedStats);

      const loadedDaily = await loadDailyChallenges();
      if (!isMounted) return;
      setDailyHistory(loadedDaily);

      const loadedRewards = await loadRewardsState();
      if (!isMounted) return;
      setRewardsState(loadedRewards);
      rewardsStateRef.current = loadedRewards;

      const urlSeedData = parseSeedFromUrl();
      if (urlSeedData?.seed) {
        const count = urlSeedData.drawCount ?? loadedSettings.drawCount;
        const seededGame = dealKlondike(count, urlSeedData.seed);
        lastSavedGameRef.current = null;
        setGameState(seededGame);
        cleanUrlParams();
        setTimeout(() => {
          animateInitialDealRef.current?.(seededGame);
        }, 60);
        if (isDateSeed(urlSeedData.seed)) {
          showHint(`Loaded Daily Challenge: ${urlSeedData.seed}`);
        } else {
          showHint(`Loaded seeded deck: "${urlSeedData.seed}"`);
        }
      } else {
        const savedGame = await loadGameState();
        if (!isMounted) return;
        if (savedGame) {
          lastSavedGameRef.current = savedGame;
          setGameState(savedGame);
        } else {
          // Do not start a game automatically on initial load!
          // Display an empty board until the user explicitly requests a deal.
          setGameState(createEmptyGame(loadedSettings.drawCount));
        }
      }
      isHydratedRef.current = true;
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  // Autosave game state only on discrete game actions (moves, draws, undos, deals, wins)
  useEffect(() => {
    if (!isHydratedRef.current) return;

    if (gameState.status === 'won' || gameState.status === 'lost') {
      clearGameState();
      lastSavedGameRef.current = null;
      return;
    }

    if (gameState.status === 'idle') {
      return;
    }

    // Do not save games where player has not made any moves yet (moves === 0).
    // If an unplayed deal is active, clear storage so reloading returns to the empty board.
    if (gameState.moves === 0) {
      clearGameState();
      lastSavedGameRef.current = null;
      return;
    }

    // Skip if this game action has already been persisted (e.g. initial load or timer ticks)
    if (
      lastSavedGameRef.current?.id === gameState.id &&
      lastSavedGameRef.current?.history === gameState.history
    ) {
      return;
    }

    lastSavedGameRef.current = gameState;
    saveGameState(gameState);
  }, [gameState.id, gameState.history, gameState.status, gameState.moves]);

  // Flush latest timer & score to storage on tab close, backgrounding, or unmount
  useEffect(() => {
    const handleFlush = () => {
      if (!isHydratedRef.current) return;
      const current = latestGameStateRef.current;
      if (current.status === 'playing' && current.moves > 0) {
        saveGameState(current);
      }
    };

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        handleFlush();
      }
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleFlush);
      window.addEventListener('pagehide', handleFlush);
    }

    return () => {
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleFlush);
        window.removeEventListener('pagehide', handleFlush);
      }
      handleFlush();
    };
  }, []);

  // Game timer loop - only runs while actively playing and player has made at least one move
  useEffect(() => {
    if (gameState.status !== 'playing' || gameState.moves === 0) return;

    const timer = setInterval(() => {
      setGameState((prev) => {
        if (prev.status !== 'playing' || prev.moves === 0) return prev;
        const nextSeconds = prev.elapsedSeconds + 1;
        const penalty = nextSeconds % 10 === 0 && prev.score > 0 ? 2 : 0;
        return {
          ...prev,
          elapsedSeconds: nextSeconds,
          score: Math.max(0, prev.score - penalty),
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState.status, gameState.moves > 0]);

  // Reset modal dismissal state when a game is in progress
  useEffect(() => {
    if (gameState.status === 'playing') {
      setGameOverDismissed(false);
      setWinDismissed(false);
    }
  }, [gameState.status]);

  // Handle victory and loss recording
  useEffect(() => {
    if (gameState.status === 'won') {
      if (!recordedWinsRef.current.has(gameState.id)) {
        recordedWinsRef.current.add(gameState.id);
        const wasPreviouslyRecordedLoss = recordedLossesRef.current.has(gameState.id);

        const dateKey =
          gameState.seed && isDateSeed(gameState.seed)
            ? extractDailyDate(gameState.seed)
            : null;

        const currentDaily = dailyHistoryRef.current;
        const isFirstDailyCompletion = Boolean(dateKey && !currentDaily[dateKey]?.completed);

        let nextDailyHistory = currentDaily;
        // Optimistically record daily challenge won in React state immediately
        if (dateKey) {
          const existing = currentDaily[dateKey];
          nextDailyHistory = {
            ...currentDaily,
            [dateKey]: {
              completed: true,
              score: existing ? Math.max(existing.score, gameState.score) : gameState.score,
              moves: existing ? Math.min(existing.moves, gameState.moves) : gameState.moves,
              elapsedSeconds: existing
                ? Math.min(existing.elapsedSeconds, gameState.elapsedSeconds)
                : gameState.elapsedSeconds,
              completedAt: existing?.completedAt || new Date().toISOString(),
            },
          };
          dailyHistoryRef.current = nextDailyHistory;
          setDailyHistory(nextDailyHistory);
        }

        const updatedStreakInfo = calculateDailyStreak(nextDailyHistory);
        const winPoints = calculateWinPoints({
          score: gameState.score,
          elapsedSeconds: gameState.elapsedSeconds,
          drawCount: gameState.drawCount,
          isDaily: Boolean(dateKey),
          isFirstDailyCompletion,
          dailyStreak: updatedStreakInfo.currentStreak,
        });
        setLastWinPoints(winPoints);

        const nextRewards = awardPoints(rewardsStateRef.current, winPoints.totalEarned);
        rewardsStateRef.current = nextRewards;
        setRewardsState(nextRewards);

        (async () => {
          try {
            const statsPromise = recordGameEnd(
              true,
              gameState.score,
              gameState.elapsedSeconds,
              wasPreviouslyRecordedLoss
            ).then((updated) => setStats(updated));

            const dailyPromise = dateKey
              ? recordDailyChallengeWon(
                  dateKey,
                  gameState.score,
                  gameState.moves,
                  gameState.elapsedSeconds
                ).then((updatedDaily) => setDailyHistory(updatedDaily))
              : Promise.resolve();

            const rewardsPromise = saveRewardsState(nextRewards);

            await Promise.all([statsPromise, dailyPromise, rewardsPromise]);
          } catch (e) {
            console.error('Failed to record victory end game', e);
          }
        })();
      }
    } else if (gameState.status === 'lost') {
      if (
        !recordedLossesRef.current.has(gameState.id) &&
        !recordedWinsRef.current.has(gameState.id)
      ) {
        recordedLossesRef.current.add(gameState.id);
        (async () => {
          try {
            const updated = await recordGameEnd(false, gameState.score, gameState.elapsedSeconds);
            setStats(updated);
          } catch (e) {
            console.error('Failed to record loss end game', e);
          }
        })();
      }
    }
  }, [
    gameState.status,
    gameState.id,
    gameState.score,
    gameState.moves,
    gameState.elapsedSeconds,
    gameState.seed,
  ]);

  // Check for game over (no legal moves left)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let isCancelled = false;

    const checkGameOver = () => {
      const activeState = latestGameStateRef.current;
      if (
        activeState.status !== 'playing' ||
        isGameWon(activeState.foundations) ||
        isCancelled
      ) {
        return;
      }

      if (
        isAnimatingRef.current ||
        dragStateRef.current ||
        isAutoCompletingRef.current
      ) {
        // Reschedule check while animations or drag gestures are in progress
        timer = setTimeout(checkGameOver, 150);
        return;
      }

      // 1. Literal physical deadlock: zero moves possible anywhere on the board
      if (!hasLegalMoves(activeState)) {
        playGameOverSound();
        setLossReason('no_moves');
        setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
        return;
      }

      // 2. Suspected strategic deadlock: fast heuristic indicates no advancing moves.
      // Query solver to verify if the position is mathematically unwinnable.
      if (!hasAvailableMoves(activeState)) {
        checkWinnable(activeState, { timeoutMs: 1500, maxStates: 15000 })
          .then((solverResult) => {
            if (isCancelled) return;
            const currentNow = latestGameStateRef.current;
            if (
              currentNow.id === activeState.id &&
              currentNow.moves === activeState.moves &&
              currentNow.status === 'playing'
            ) {
              if (solverResult.status === 'unwinnable') {
                playGameOverSound();
                setLossReason('no_moves');
                setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
              }
            }
          })
          .catch(() => {
            // Keep playing on any unexpected solver failure
          });
      }
    };

    timer = setTimeout(checkGameOver, 300);

    return () => {
      isCancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [gameState.id, gameState.history.length, gameState.status]);

  const boardWidth = measuredBoardWidth > 0 ? measuredBoardWidth : maxBoardWidth;

  const pilePositionParams = useMemo<PilePositionParams>(
    () => ({
      boardWidth,
      cardWidth,
      cardHeight,
      gap,
      fanOffset,
      upOffset,
      downOffset,
      isRightHanded,
      drawCount: gameState.drawCount,
      wasteCount: 0,
      topRowY: topRowLayoutRef.current.y,
      tableauRowY: tableauRowLayoutRef.current.y || (cardHeight + rowGap),
      maxColumnHeight,
    }),
    [
      boardWidth,
      cardWidth,
      cardHeight,
      gap,
      fanOffset,
      upOffset,
      downOffset,
      isRightHanded,
      gameState.drawCount,
      rowGap,
      maxColumnHeight,
    ]
  );

  const getPileBasePosition = useCallback(
    (
      pile: { type: PileType; index?: number },
      wasteCountOverride?: number,
      visibleWasteCountOverride?: number
    ): { x: number; y: number } => {
      const activeState = latestGameStateRef.current;
      const wasteCount =
        wasteCountOverride !== undefined
          ? wasteCountOverride
          : activeState.waste.length;
      const visibleWasteCount =
        visibleWasteCountOverride !== undefined
          ? visibleWasteCountOverride
          : getVisibleWasteCount(activeState);

      return calculatePileBasePosition(pile, {
        ...pilePositionParams,
        wasteCount,
        visibleWasteCount,
      });
    },
    [pilePositionParams]
  );

  const getPileCardPosition = useCallback(
    (
      pile: { type: PileType; index?: number },
      cardIndexInPile: number,
      state?: GameState,
      visibleWasteCountOverride?: number
    ): { x: number; y: number } => {
      const activeState = state ?? latestGameStateRef.current;
      return calculatePileCardPosition(pile, cardIndexInPile, activeState, {
        ...pilePositionParams,
        visibleWasteCount: visibleWasteCountOverride,
      });
    },
    [pilePositionParams]
  );

  useEffect(() => {
    stockLayoutRef.current = getPileBasePosition({ type: 'stock' });
    wasteLayoutRef.current = getPileBasePosition({ type: 'waste' });
    for (let f = 0; f < 4; f++) {
      foundationLayoutsRef.current.set(f, getPileBasePosition({ type: 'foundation', index: f }));
    }
    for (let t = 0; t < 7; t++) {
      tableauLayoutsRef.current.set(t, getPileBasePosition({ type: 'tableau', index: t }));
    }
  }, [getPileBasePosition]);

  // Animate dealing all cards from the stock deck to start a new game
  const animateInitialDeal = useCallback(
    (game: GameState) => {
      cancelActiveAnimations();
      clearActiveHint();
      clearSolutionCache();
      setSelectedCards(null);
      setAnimatingCard(null);
      dragStateRef.current = null;
      setDraggedCard(null);
      isAutoCompletingRef.current = false;

      const steps = generateKlondikeDealSteps(game);
      if (steps.length === 0) {
        isAnimatingRef.current = false;
        return;
      }

      isAnimatingRef.current = true;
      setDealingState({ game, steps });
    },
    [cancelActiveAnimations, clearActiveHint]
  );
  const animateInitialDealRef = useRef(animateInitialDeal);
  animateInitialDealRef.current = animateInitialDeal;

  const handleDealComplete = useCallback(() => {
    isAnimatingRef.current = false;
    setDealingState(null);
    const activeState = latestGameStateRef.current;
    if (
      activeState.status === 'playing' &&
      !isGameWon(activeState.foundations) &&
      !hasLegalMoves(activeState)
    ) {
      playGameOverSound();
      setLossReason('no_moves');
      setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
    }
  }, []);

  // Internal helper to deal a new game and reset animation/selection states
  const startNewGame = useCallback(
    (count?: 1 | 3) => {
      cancelActiveAnimations();
      clearActiveHint();
      setSelectedCards(null);
      setAnimatingCard(null);
      setDealingState(null);
      dragStateRef.current = null;
      setDraggedCard(null);
      isAutoCompletingRef.current = false;
      isAnimatingRef.current = false;
      setLossReason('no_moves');
      setGameOverDismissed(false);
      setWinDismissed(false);
      setIsCheckingWinnable(false);
      isCheckingWinnableRef.current = false;
      const newGame = dealKlondike(
        count ?? settings.drawCount,
        undefined,
        settings.winningDealsOnly !== false
      );
      latestGameStateRef.current = newGame;
      setGameState(newGame);
      animateInitialDeal(newGame);
    },
    [
      settings.drawCount,
      settings.winningDealsOnly,
      cancelActiveAnimations,
      clearActiveHint,
      animateInitialDeal,
    ]
  );

  // Animate and execute move
  const executeMoveWithAnimation = useCallback(
    (
      from: PileLocation,
      to: PileLocation,
      cardIds: string[],
      durationOverride?: number
    ): boolean => {
      if (isAnimatingRef.current) return false;
      const current = latestGameStateRef.current;

      // Handle stock draw
      if (from.type === 'stock' && to.type === 'waste') {
        if (current.stock.length === 0) return false;
        const count = Math.min(current.drawCount, current.stock.length);
        const drawnCards = current.stock.slice(-count).map((c) => ({ ...c, faceUp: true }));
        const nextState = drawCards(current);
        const nextVisibleCount = getVisibleWasteCount(nextState);

        const startPos = getPileBasePosition({ type: 'stock' });
        const endPos = getPileBasePosition({ type: 'waste' }, nextState.waste.length, nextVisibleCount);

        isAnimatingRef.current = true;
        playDealSound();
        setAnimatingCard({
          cards: drawnCards,
          startX: startPos.x,
          startY: startPos.y,
          endX: endPos.x,
          endY: endPos.y,
          hiddenCardIds: drawnCards.map((c) => c.id),
          direction: 'horizontal',
          isDraw: true,
        });

        runProgressAnimation(
          durationOverride !== undefined ? durationOverride : 180,
          Easing.out(Easing.cubic),
          () => {
            isAnimatingRef.current = false;
            setAnimatingCard(null);
            commitGameState(nextState);
          }
        );
        return true;
      }

      // Handle waste recycle to stock
      if (from.type === 'waste' && to.type === 'stock') {
        if (current.waste.length === 0) return false;
        const count = Math.min(current.drawCount === 3 ? 3 : 1, current.waste.length);
        const cardsToAnimate = current.waste.slice(-count);
        const allWasteIds = current.waste.map((c) => c.id);
        const nextState = drawCards(current);

        const startPos = getPileBasePosition({ type: 'waste' }, current.waste.length);
        const endPos = getPileBasePosition({ type: 'stock' });

        isAnimatingRef.current = true;
        playResetSound();
        setAnimatingCard({
          cards: cardsToAnimate,
          startX: startPos.x,
          startY: startPos.y,
          endX: endPos.x,
          endY: endPos.y,
          hiddenCardIds: allWasteIds,
          direction: 'horizontal',
          isReset: true,
        });

        runProgressAnimation(
          durationOverride !== undefined ? durationOverride : 200,
          Easing.out(Easing.cubic),
          () => {
            if (nextState.waste.length > 0) {
              const drawnCards = nextState.waste;
              const drawnIds = drawnCards.map((c) => c.id);
              const drawStartPos = getPileBasePosition({ type: 'stock' });
              const nextVisibleCount = getVisibleWasteCount(nextState);
              const drawEndPos = getPileBasePosition({ type: 'waste' }, nextState.waste.length, nextVisibleCount);

              commitGameState(nextState);
              playDealSound();
              setAnimatingCard({
                cards: drawnCards,
                startX: drawStartPos.x,
                startY: drawStartPos.y,
                endX: drawEndPos.x,
                endY: drawEndPos.y,
                hiddenCardIds: drawnIds,
                direction: 'horizontal',
                isDraw: true,
              });

              runProgressAnimation(
                durationOverride !== undefined ? durationOverride : 180,
                Easing.out(Easing.quad),
                () => {
                  isAnimatingRef.current = false;
                  setAnimatingCard(null);
                }
              );
            } else {
              isAnimatingRef.current = false;
              setAnimatingCard(null);
              commitGameState(nextState);
            }
          }
        );
        return true;
      }

      const nextState = moveCards(current, from, to, cardIds);
      if (!nextState) return false;

      playCardMoveSound();

      // Determine moving cards and initial index
      let movingCards: Card[] = [];
      let sourceCardIndex = 0;

      if (from.type === 'waste') {
        movingCards = [current.waste[current.waste.length - 1]];
        sourceCardIndex = current.waste.length - 1;
      } else if (from.type === 'tableau') {
        const col = current.tableau[from.index];
        sourceCardIndex = col.findIndex((c) => c.id === cardIds[0]);
        if (sourceCardIndex !== -1) {
          movingCards = col.slice(sourceCardIndex);
        }
      } else if (from.type === 'foundation') {
        const f = current.foundations[from.index];
        movingCards = [f[f.length - 1]];
        sourceCardIndex = f.length - 1;
      }

      if (movingCards.length === 0) {
        commitGameState(nextState);
        return true;
      }

      const startPos = getPileCardPosition(from, sourceCardIndex, current);

      let destCardIndex = 0;
      if (to.type === 'tableau') {
        destCardIndex = current.tableau[to.index].length;
      } else if (to.type === 'foundation') {
        destCardIndex = current.foundations[to.index].length;
      }
      const endPos = getPileCardPosition(to, destCardIndex, current);

      // Run animation
      isAnimatingRef.current = true;
      setAnimatingCard({
        cards: movingCards,
        startX: startPos.x,
        startY: startPos.y,
        endX: endPos.x,
        endY: endPos.y,
        hiddenCardIds: cardIds,
      });

      runProgressAnimation(
        durationOverride !== undefined ? durationOverride : 200,
        Easing.out(Easing.cubic),
        () => {
          isAnimatingRef.current = false;
          setAnimatingCard(null);
          commitGameState(nextState);
        }
      );

      return true;
    },
    [getPileBasePosition, getPileCardPosition, runProgressAnimation, commitGameState]
  );

  // Find valid drop target under drop point
  const findDropTarget = useCallback(
    (
      cards: Card[],
      from: PileLocation,
      dropX: number,
      dropY: number
    ): PileLocation | null => {
      const current = latestGameStateRef.current;
      const leadCard = cards[0];
      const dropCenterX = dropX + cardWidth / 2;
      const dropCenterY = dropY + cardHeight / 2;

      // 1. Check Foundations if dragging a single card
      if (cards.length === 1) {
        let bestFoundation: { index: number; dist: number } | null = null;
        for (let f = 0; f < current.foundations.length; f++) {
          if (from.type === 'foundation' && from.index === f) continue;
          const pos = getPileBasePosition({ type: 'foundation', index: f });
          const fx = pos.x;
          const fy = pos.y;

          const inBounds =
            dropCenterX >= fx - 15 &&
            dropCenterX <= fx + cardWidth + 15 &&
            dropCenterY >= fy - 15 &&
            dropCenterY <= fy + cardHeight + 40;

          if (inBounds && canPlaceOnFoundation(leadCard, current.foundations[f], f)) {
            const fCenterX = fx + cardWidth / 2;
            const dist = Math.abs(dropCenterX - fCenterX);
            if (!bestFoundation || dist < bestFoundation.dist) {
              bestFoundation = { index: f, dist };
            }
          }
        }

        if (bestFoundation) {
          return { type: 'foundation', index: bestFoundation.index };
        }
      }

      // 2. Check Tableau columns
      let bestTableau: { index: number; dist: number } | null = null;
      for (let t = 0; t < current.tableau.length; t++) {
        if (from.type === 'tableau' && from.index === t) continue;
        const pos = getPileBasePosition({ type: 'tableau', index: t });
        const tx = pos.x;
        const ty = pos.y;

        const col = current.tableau[t] ?? [];
        const { columnHeight } = calculateTableauOffsets(
          col,
          cardHeight,
          upOffset,
          downOffset,
          maxColumnHeight
        );

        const inBounds =
          dropCenterX >= tx - gap &&
          dropCenterX <= tx + cardWidth + gap &&
          dropCenterY >= ty - 30 &&
          dropCenterY <= ty + columnHeight + 80;

        if (inBounds && canPlaceOnTableau(leadCard, col, false)) {
          const colCenterX = tx + cardWidth / 2;
          const dist = Math.abs(dropCenterX - colCenterX);
          if (!bestTableau || dist < bestTableau.dist) {
            bestTableau = { index: t, dist };
          }
        }
      }

      if (bestTableau) {
        return { type: 'tableau', index: bestTableau.index };
      }

      return null;
    },
    [cardWidth, cardHeight, gap, upOffset, downOffset, maxColumnHeight, getPileBasePosition]
  );

  // Drag-and-drop handlers
  const handleDragStart = useCallback(
    (from: PileLocation, card: Card, cardIndex: number) => {
      const current = latestGameStateRef.current;
      if (isAnimatingRef.current || isAutoCompletingRef.current) return;
      clearActiveHint();
      setSelectedCards(null);

      let movingCards: Card[] = [];
      if (from.type === 'tableau') {
        const col = current.tableau[from.index] ?? [];
        movingCards = col.slice(cardIndex);
      } else if (from.type === 'waste') {
        const top = current.waste[current.waste.length - 1];
        if (top) movingCards = [top];
      } else if (from.type === 'foundation') {
        const pile = current.foundations[from.index] ?? [];
        const top = pile[pile.length - 1];
        if (top) movingCards = [top];
      }

      if (movingCards.length === 0) return;

      const startPos = getPileCardPosition(from, cardIndex, current);
      dragPan.setValue({ x: 0, y: 0 });

      const newDragState: DragState = {
        from,
        cards: movingCards,
        cardIds: movingCards.map((c) => c.id),
        startPos,
      };
      dragStateRef.current = newDragState;
      setDraggedCard(newDragState);
    },
    [getPileCardPosition, dragPan, clearActiveHint]
  );

  const handleDragMove = useCallback(
    (dx: number, dy: number) => {
      dragPan.setValue({ x: dx, y: dy });
    },
    [dragPan]
  );

  const handleDragEnd = useCallback(
    (dx: number, dy: number, isDrag: boolean) => {
      const activeDrag = dragStateRef.current;
      if (!activeDrag) return;

      if (!isDrag) {
        dragStateRef.current = null;
        setDraggedCard(null);
        return;
      }

      const dropX = activeDrag.startPos.x + dx;
      const dropY = activeDrag.startPos.y + dy;

      const target = findDropTarget(activeDrag.cards, activeDrag.from, dropX, dropY);

      if (target) {
        const current = latestGameStateRef.current;
        const nextState = moveCards(current, activeDrag.from, target, activeDrag.cardIds);
        if (nextState) {
          playCardMoveSound();
          let destCardIndex = 0;
          if (target.type === 'tableau') {
            destCardIndex = current.tableau[target.index].length;
          } else if (target.type === 'foundation') {
            destCardIndex = current.foundations[target.index].length;
          }
          const targetPos = getPileCardPosition(target, destCardIndex, current);

          isAnimatingRef.current = true;
          Animated.timing(dragPan, {
            toValue: {
              x: targetPos.x - activeDrag.startPos.x,
              y: targetPos.y - activeDrag.startPos.y,
            },
            duration: 120,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
          }).start(() => {
            isAnimatingRef.current = false;
            dragStateRef.current = null;
            setDraggedCard(null);
            setSelectedCards(null);
            commitGameState(nextState);
          });
          return;
        }
      }

      // Snap back if invalid drop
      isAnimatingRef.current = true;
      Animated.timing(dragPan, {
        toValue: { x: 0, y: 0 },
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => {
        isAnimatingRef.current = false;
        dragStateRef.current = null;
        setDraggedCard(null);
      });
    },
    [findDropTarget, getPileCardPosition, dragPan, commitGameState]
  );

  // Stock press with draw animation
  const handleStockPress = useCallback(() => {
    const current = latestGameStateRef.current;
    if (isAnimatingRef.current || isAutoCompletingRef.current) return;
    clearActiveHint();
    setSelectedCards(null);

    if (current.status === 'idle') {
      startNewGame();
      return;
    }

    if (current.stock.length === 0) {
      if (current.waste.length === 0) return;

      // Recycle waste to stock with animation
      const count = Math.min(current.drawCount === 3 ? 3 : 1, current.waste.length);
      const cardsToAnimate = current.waste.slice(-count);
      const allWasteIds = current.waste.map((c) => c.id);
      const nextState = drawCards(current);

      const startPos = getPileBasePosition({ type: 'waste' }, current.waste.length);
      const endPos = getPileBasePosition({ type: 'stock' });

      isAnimatingRef.current = true;
      playResetSound();
      setAnimatingCard({
        cards: cardsToAnimate,
        startX: startPos.x,
        startY: startPos.y,
        endX: endPos.x,
        endY: endPos.y,
        hiddenCardIds: allWasteIds,
        direction: 'horizontal',
        isReset: true,
      });

      runProgressAnimation(220, Easing.out(Easing.cubic), () => {
        if (nextState.waste.length > 0) {
          const drawnCards = nextState.waste;
          const drawnIds = drawnCards.map((c) => c.id);
          const drawStartPos = getPileBasePosition({ type: 'stock' });
          const nextVisibleCount = getVisibleWasteCount(nextState);
          const drawEndPos = getPileBasePosition({ type: 'waste' }, nextState.waste.length, nextVisibleCount);

          commitGameState(nextState);
          playDealSound();
          setAnimatingCard({
            cards: drawnCards,
            startX: drawStartPos.x,
            startY: drawStartPos.y,
            endX: drawEndPos.x,
            endY: drawEndPos.y,
            hiddenCardIds: drawnIds,
            direction: 'horizontal',
            isDraw: true,
          });

          runProgressAnimation(180, Easing.out(Easing.quad), () => {
            isAnimatingRef.current = false;
            setAnimatingCard(null);
          });
        } else {
          isAnimatingRef.current = false;
          setAnimatingCard(null);
          commitGameState(nextState);
        }
      });
      return;
    }

    const count = Math.min(current.drawCount, current.stock.length);
    const drawnCards = current.stock.slice(-count).map((c) => ({ ...c, faceUp: true }));
    const nextState = drawCards(current);
    const nextVisibleCount = getVisibleWasteCount(nextState);

    const startPos = getPileBasePosition({ type: 'stock' });
    const endPos = getPileBasePosition({ type: 'waste' }, nextState.waste.length, nextVisibleCount);

    isAnimatingRef.current = true;
    playDealSound();
    setAnimatingCard({
      cards: drawnCards,
      startX: startPos.x,
      startY: startPos.y,
      endX: endPos.x,
      endY: endPos.y,
      hiddenCardIds: drawnCards.map((c) => c.id),
      direction: 'horizontal',
      isDraw: true,
    });

    runProgressAnimation(180, Easing.out(Easing.quad), () => {
      isAnimatingRef.current = false;
      setAnimatingCard(null);
      commitGameState(nextState);
    });
  }, [clearActiveHint, getPileBasePosition, startNewGame, runProgressAnimation, commitGameState]);

  // Waste card press
  const handleWasteCardPress = useCallback(
    (card: Card) => {
      const current = latestGameStateRef.current;
      if (isAnimatingRef.current || isAutoCompletingRef.current) return;
      clearActiveHint();

      if (settings.autoMoveOnTap) {
        const smart = findSmartMove(current, card.id);
        if (smart) {
          const success = executeMoveWithAnimation(smart.from, smart.to, smart.cardIds);
          if (success) {
            setSelectedCards(null);
            return;
          }
        }
      }

      // Fallback to select
      if (selectedCards?.cardIds[0] === card.id) {
        setSelectedCards(null);
      } else {
        setSelectedCards({ from: { type: 'waste', index: 0 }, cardIds: [card.id] });
      }
    },
    [settings.autoMoveOnTap, selectedCards, clearActiveHint, executeMoveWithAnimation]
  );

  // Tableau card press
  const handleTableauCardPress = useCallback(
    (card: Card, colIndex: number) => {
      const current = latestGameStateRef.current;
      if (isAnimatingRef.current || isAutoCompletingRef.current) return;
      clearActiveHint();

      // If we already have selected cards, try to move onto this tableau column
      if (selectedCards) {
        const success = executeMoveWithAnimation(
          selectedCards.from,
          { type: 'tableau', index: colIndex },
          selectedCards.cardIds
        );
        if (success) {
          setSelectedCards(null);
          return;
        }
      }

      // Tap-to-move smart placement
      if (settings.autoMoveOnTap) {
        const smart = findSmartMove(current, card.id);
        if (smart) {
          const success = executeMoveWithAnimation(smart.from, smart.to, smart.cardIds);
          if (success) {
            setSelectedCards(null);
            return;
          }
        }
      }

      // Otherwise select card & its stack
      const col = current.tableau[colIndex];
      const cardIdx = col.findIndex((c) => c.id === card.id);
      const cardIds = col.slice(cardIdx).map((c) => c.id);

      if (selectedCards?.cardIds[0] === card.id) {
        setSelectedCards(null);
      } else {
        setSelectedCards({ from: { type: 'tableau', index: colIndex }, cardIds });
      }
    },
    [settings.autoMoveOnTap, selectedCards, clearActiveHint, executeMoveWithAnimation]
  );

  // Empty tableau column press (e.g. King target)
  const handleEmptyColumnPress = useCallback(
    (colIndex: number) => {
      const current = latestGameStateRef.current;
      if (isAnimatingRef.current || isAutoCompletingRef.current) return;
      clearActiveHint();

      if (selectedCards) {
        const success = executeMoveWithAnimation(
          selectedCards.from,
          { type: 'tableau', index: colIndex },
          selectedCards.cardIds
        );
        if (success) {
          setSelectedCards(null);
        } else {
          showHint('In Klondike, only Kings can be placed on empty tableau spaces.');
        }
      }
    },
    [selectedCards, clearActiveHint, showHint, executeMoveWithAnimation]
  );

  // Foundation pile press
  const handleFoundationPress = useCallback(
    (fIndex: number) => {
      const current = latestGameStateRef.current;
      if (isAnimatingRef.current || isAutoCompletingRef.current) return;
      clearActiveHint();

      const pile = current.foundations[fIndex];
      const topCard = pile.length > 0 ? pile[pile.length - 1] : null;

      // 1. If we already have a selection
      if (selectedCards) {
        // Tapping the same foundation card toggles/deselects it
        if (selectedCards.from.type === 'foundation' && selectedCards.from.index === fIndex) {
          setSelectedCards(null);
          return;
        }

        // Try to move the currently selected card(s) onto this foundation pile
        const success = executeMoveWithAnimation(
          selectedCards.from,
          { type: 'foundation', index: fIndex },
          selectedCards.cardIds
        );
        if (success) {
          setSelectedCards(null);
          return;
        }

        // If move was not valid:
        // If foundation is empty, display hint and clear selection
        if (!topCard) {
          const expectedSuit = FOUNDATION_SUITS[fIndex % FOUNDATION_SUITS.length];
          showHint(`This foundation is reserved for ${expectedSuit}.`);
          setSelectedCards(null);
          return;
        }
      }

      // 2. Either no card was selected or previous selection couldn't move here
      if (topCard) {
        // Tap-to-move smart placement down from foundation to tableau
        if (settings.autoMoveOnTap) {
          const smart = findSmartMove(current, topCard.id);
          if (smart) {
            const success = executeMoveWithAnimation(smart.from, smart.to, smart.cardIds);
            if (success) {
              setSelectedCards(null);
              return;
            }
          }
        }

        // Fallback to selecting the foundation card
        setSelectedCards({
          from: { type: 'foundation', index: fIndex },
          cardIds: [topCard.id],
        });
      }
    },
    [settings.autoMoveOnTap, selectedCards, clearActiveHint, showHint, executeMoveWithAnimation]
  );

  const handleFoundation0Press = useCallback(() => handleFoundationPress(0), [handleFoundationPress]);
  const handleFoundation1Press = useCallback(() => handleFoundationPress(1), [handleFoundationPress]);
  const handleFoundation2Press = useCallback(() => handleFoundationPress(2), [handleFoundationPress]);
  const handleFoundation3Press = useCallback(() => handleFoundationPress(3), [handleFoundationPress]);
  const foundationPressHandlers = useMemo(
    () => [handleFoundation0Press, handleFoundation1Press, handleFoundation2Press, handleFoundation3Press],
    [handleFoundation0Press, handleFoundation1Press, handleFoundation2Press, handleFoundation3Press]
  );

  // Auto-complete runner with animation (2x speed)
  useEffect(() => {
    const currentState = latestGameStateRef.current;
    const isBusy =
      isAnimatingRef.current ||
      animatingCard !== null ||
      dealingState !== null ||
      dragState !== null;

    if (currentState.status === 'playing' && canAutoComplete(currentState) && !isBusy) {
      clearActiveHint();
      setSelectedCards(null);
      const timer = setTimeout(() => {
        const activeState = latestGameStateRef.current;
        if (
          activeState.status !== 'playing' ||
          !canAutoComplete(activeState) ||
          isAnimatingRef.current
        ) {
          isAutoCompletingRef.current = false;
          return;
        }
        const next = autoCompleteStep(activeState);
        if (next && next.history.length > activeState.history.length) {
          isAutoCompletingRef.current = true;
          const lastMove = next.history[next.history.length - 1];
          const started = executeMoveWithAnimation(
            lastMove.from,
            lastMove.to,
            lastMove.cardIds,
            AUTO_COMPLETE_ANIMATION_DURATION_MS
          );
          if (!started) {
            isAutoCompletingRef.current = false;
          }
        } else {
          isAutoCompletingRef.current = false;
        }
      }, AUTO_COMPLETE_DELAY_MS);
      return () => clearTimeout(timer);
    } else if (!canAutoComplete(currentState) || currentState.status !== 'playing') {
      isAutoCompletingRef.current = false;
    }
  }, [
    gameState.id,
    gameState.history,
    gameState.status,
    animatingCard,
    dealingState,
    dragState,
    clearActiveHint,
    executeMoveWithAnimation,
  ]);

  // Replay the exact same starting deal
  const handleReplayDraw = useCallback(() => {
    const current = latestGameStateRef.current;
    cancelActiveAnimations();
    clearActiveHint();
    setSelectedCards(null);
    setAnimatingCard(null);
    setDealingState(null);
    dragStateRef.current = null;
    setDraggedCard(null);
    isAutoCompletingRef.current = false;
    isAnimatingRef.current = false;
    setLossReason('no_moves');
    setGameOverDismissed(false);
    setWinDismissed(false);
    const replayed = replayGame(current);
    latestGameStateRef.current = replayed;
    setGameState(replayed);
    animateInitialDeal(replayed);
  }, [cancelActiveAnimations, clearActiveHint, animateInitialDeal]);

  // Start new game (prompts if active game has moves)
  const handleNewGame = useCallback(() => {
    const current = latestGameStateRef.current;
    if (current.status === 'playing' && current.moves > 0) {
      setConfirmModal({
        visible: true,
        title: 'Abandon Game?',
        message: 'Starting a new game will record the current game as a loss in your stats.',
        confirmLabel: 'Abandon & Deal',
        onConfirm: async () => {
          setConfirmModal(null);
          if (!recordedLossesRef.current.has(current.id) && !recordedWinsRef.current.has(current.id)) {
            recordedLossesRef.current.add(current.id);
            const updated = await recordGameEnd(false, current.score, current.elapsedSeconds);
            setStats(updated);
          }
          startNewGame();
        },
      });
      return;
    }

    startNewGame();
  }, [startNewGame]);

  // Start seeded game (prompts if active game has moves)
  const startSeededGame = useCallback(
    (seed: string) => {
      const current = latestGameStateRef.current;
      const runStart = () => {
        cancelActiveAnimations();
        clearActiveHint();
        setSelectedCards(null);
        setAnimatingCard(null);
        setDealingState(null);
        dragStateRef.current = null;
        setDraggedCard(null);
        isAutoCompletingRef.current = false;
        isAnimatingRef.current = false;
        setLossReason('no_moves');
        setGameOverDismissed(false);
        setWinDismissed(false);
        const newGame = dealKlondike(settings.drawCount, seed);
        latestGameStateRef.current = newGame;
        setGameState(newGame);
        animateInitialDeal(newGame);
        if (isDateSeed(seed)) {
          showHint(`Playing Daily Challenge: ${seed}`);
        } else {
          showHint(`Playing seeded deal: "${seed}"`);
        }
      };

      if (current.status === 'playing' && current.moves > 0) {
        setConfirmModal({
          visible: true,
          title: 'Abandon Game?',
          message: 'Starting a seeded game will record the current game as a loss in your stats.',
          confirmLabel: 'Abandon & Deal',
          onConfirm: async () => {
            setConfirmModal(null);
            if (!recordedLossesRef.current.has(current.id) && !recordedWinsRef.current.has(current.id)) {
              recordedLossesRef.current.add(current.id);
              const updated = await recordGameEnd(false, current.score, current.elapsedSeconds);
              setStats(updated);
            }
            runStart();
          },
        });
        return;
      }

      runStart();
    },
    [settings.drawCount, cancelActiveAnimations, clearActiveHint, showHint, animateInitialDeal]
  );

  // Play today's daily challenge
  const handlePlayDailyChallenge = useCallback(() => {
    startSeededGame(getDailyChallengeSeed());
  }, [startSeededGame]);

  // Play selected daily challenge date
  const handlePlayDailyChallengeDate = useCallback(
    (dateStr: string, seed: string) => {
      startSeededGame(seed);
    },
    [startSeededGame]
  );

  // Share active game seed
  const handleShareDeck = useCallback(
    async (seedToShare?: string, stats?: ShareGameStats) => {
      const targetSeed = seedToShare || latestGameStateRef.current.seed;
      if (!targetSeed) return;
      const res = await shareGameDeck(targetSeed, settings.drawCount, stats);
      if (res.success) {
        showHint(res.message || 'Link copied to clipboard!');
      }
    },
    [settings.drawCount, showHint]
  );

  // Give up / forfeit game
  const handleGiveUp = useCallback(() => {
    const current = latestGameStateRef.current;
    if (current.status !== 'playing' || current.moves === 0) return;
    setConfirmModal({
      visible: true,
      title: 'Give Up Game?',
      message: 'Are you sure you want to end this game? It will be recorded as a loss in your stats.',
      confirmLabel: 'Give Up',
      onConfirm: () => {
        setConfirmModal(null);
        playGameOverSound();
        setLossReason('forfeit');
        setGameState((prev) => (prev.status === 'playing' ? { ...prev, status: 'lost' } : prev));
      },
    });
  }, []);

  // Change Draw Mode (Turn 1 vs Turn 3)
  const handleChangeDrawCount = useCallback(
    (newCount: 1 | 3) => {
      if (newCount === settings.drawCount) return;

      const current = latestGameStateRef.current;
      const nextSettings = { ...settings, drawCount: newCount };

      if (current.status === 'idle') {
        setSettings(nextSettings);
        saveSettings(nextSettings);
        setGameState((prev) => ({ ...prev, drawCount: newCount }));
        return;
      }

      const proceedWithChange = async () => {
        if (
          current.status === 'playing' &&
          current.moves > 0 &&
          !recordedLossesRef.current.has(current.id) &&
          !recordedWinsRef.current.has(current.id)
        ) {
          recordedLossesRef.current.add(current.id);
          const updated = await recordGameEnd(false, current.score, current.elapsedSeconds);
          setStats(updated);
        }
        setSettings(nextSettings);
        saveSettings(nextSettings);
        startNewGame(newCount);
      };

      if (current.status === 'playing' && current.moves > 0) {
        setSettingsVisible(false);
        setConfirmModal({
          visible: true,
          title: 'Change Draw Mode?',
          message: 'Changing draw mode will abandon the current game and record it as a loss.',
          confirmLabel: 'Change Mode',
          onConfirm: () => {
            setConfirmModal(null);
            proceedWithChange();
          },
        });
        return;
      }

      proceedWithChange();
    },
    [settings, startNewGame]
  );

  // Toggle Draw Mode (Turn 1 vs Turn 3)
  const handleToggleDrawCount = useCallback(() => {
    const nextCount = settings.drawCount === 1 ? 3 : 1;
    handleChangeDrawCount(nextCount as 1 | 3);
  }, [settings.drawCount, handleChangeDrawCount]);

  // Toggle Sound Effects (Mute / Unmute)
  const handleToggleSound = useCallback(
    (enabled?: boolean) => {
      const nextSound = typeof enabled === 'boolean' ? enabled : settings.soundEnabled === false;
      const nextSettings = { ...settings, soundEnabled: nextSound };
      setSettings(nextSettings);
      saveSettings(nextSettings);
      setSoundEnabled(nextSound);
      if (nextSound) {
        playCardMoveSound();
      }
    },
    [settings]
  );

  // Toggle Auto-Move on Tap
  const handleToggleAutoMove = useCallback(
    (enabled?: boolean) => {
      const nextAutoMove = typeof enabled === 'boolean' ? enabled : !settings.autoMoveOnTap;
      const nextSettings = { ...settings, autoMoveOnTap: nextAutoMove };
      setSettings(nextSettings);
      saveSettings(nextSettings);
    },
    [settings]
  );

  // Toggle Right-Handed Mode
  const handleToggleRightHanded = useCallback(
    (enabled?: boolean) => {
      const nextRightHanded = typeof enabled === 'boolean' ? enabled : !settings.rightHanded;
      const nextSettings = { ...settings, rightHanded: nextRightHanded };
      setSettings(nextSettings);
      saveSettings(nextSettings);
    },
    [settings]
  );

  // Toggle Winnable Deals Only
  const handleToggleWinningDeals = useCallback(
    (enabled?: boolean) => {
      const nextWinningDeals =
        typeof enabled === 'boolean' ? enabled : settings.winningDealsOnly === false;
      const nextSettings = { ...settings, winningDealsOnly: nextWinningDeals };
      setSettings(nextSettings);
      saveSettings(nextSettings);
    },
    [settings]
  );

  // Reset player statistics
  const handleResetStats = useCallback(async () => {
    const freshStats = await resetStats();
    setStats(freshStats);
    showHint('Statistics reset.');
  }, [showHint]);

  const handleRedeemReward = useCallback(
    (rewardId: string) => {
      const result = redeemReward(rewardsStateRef.current, rewardId);
      if (!result.success) {
        if (result.error) showHint(result.error);
        return;
      }
      rewardsStateRef.current = result.state;
      setRewardsState(result.state);
      saveRewardsState(result.state);
      const item = getRewardById(rewardId);
      if (item) {
        showHint(`Unlocked & equipped ${item.name}!`);
      }
    },
    [showHint]
  );

  const handleEquipReward = useCallback(
    (rewardId: string) => {
      const result = equipReward(rewardsStateRef.current, rewardId);
      if (!result.success) {
        if (result.error) showHint(result.error);
        return;
      }
      rewardsStateRef.current = result.state;
      setRewardsState(result.state);
      saveRewardsState(result.state);
      const item = getRewardById(rewardId);
      if (item) {
        showHint(`Equipped ${item.name}`);
      }
    },
    [showHint]
  );

  // Export all saved data to a downloadable JSON file
  const handleExportSave = useCallback(async () => {
    try {
      const current = latestGameStateRef.current;
      const liveActiveGame =
        current.status === 'playing' && current.moves > 0 ? current : null;
      const envelope = await exportAllSaveData({ activeGame: liveActiveGame });
      const serialized = serializeSaveData(envelope);
      const result = await exportSaveToFile(serialized, buildSaveFilename());
      if (result.success) {
        setSaveStatus({ type: 'success', message: result.message });
      } else if (!result.cancelled) {
        setSaveStatus({ type: 'error', message: result.message });
      }
    } catch {
      setSaveStatus({ type: 'error', message: 'Failed to export save data.' });
    }
  }, []);

  // Pick and import a JSON save file, asking for confirmation before replacing data
  const handleImportSave = useCallback(async () => {
    // Open file chooser immediately so browsers permit the gesture-initiated picker
    const picked = await pickSaveFile();
    if (picked.status === 'cancelled') {
      return;
    }
    if (picked.status === 'error') {
      setSaveStatus({ type: 'error', message: picked.error });
      return;
    }

    const parsed = parseSaveData(picked.content);
    if (!parsed.ok) {
      setSaveStatus({ type: 'error', message: parsed.error });
      return;
    }

    setSettingsVisible(false);
    setSaveStatus(null);
    setConfirmModal({
      visible: true,
      title: 'Import Save Data?',
      message: formatSaveImportSummary(parsed.save),
      confirmLabel: 'Import',
      onConfirm: async () => {
        setConfirmModal(null);
        try {
          const imported = await importAllSaveData(parsed.save);

          cancelActiveAnimations();
          isAnimatingRef.current = false;
          isAutoCompletingRef.current = false;
          setAnimatingCard(null);
          setDealingState(null);
          setDraggedCard(null);
          dragStateRef.current = null;
          setSelectedCards(null);
          clearActiveHint();
          clearSolutionCache();
          recordedWinsRef.current.clear();
          recordedLossesRef.current.clear();
          setLastWinPoints(null);
          setGameOverDismissed(false);
          setWinDismissed(false);

          setSettings(imported.settings);
          setSoundEnabled(imported.settings.soundEnabled !== false);
          setStats(imported.stats);
          setDailyHistory(imported.dailyChallenges);
          dailyHistoryRef.current = imported.dailyChallenges;
          setRewardsState(imported.rewards);
          rewardsStateRef.current = imported.rewards;

          if (imported.activeGame) {
            lastSavedGameRef.current = imported.activeGame;
            latestGameStateRef.current = imported.activeGame;
            setGameState(imported.activeGame);
          } else {
            const emptyGame = createEmptyGame(imported.settings.drawCount);
            lastSavedGameRef.current = null;
            latestGameStateRef.current = emptyGame;
            setGameState(emptyGame);
          }

          showHint('Save data imported successfully!', 3500);
        } catch {
          showHint('Failed to import save data.', 3500);
        }
      },
    });
  }, [cancelActiveAnimations, clearActiveHint, showHint]);

  // Undo move with animation
  const handleUndo = useCallback(() => {
    const current = latestGameStateRef.current;
    if (isAnimatingRef.current || isAutoCompletingRef.current) return;
    if (current.history.length === 0) return;

    clearActiveHint();
    clearSolutionCache();
    setSelectedCards(null);

    if (current.status === 'lost') {
      setGameOverDismissed(false);
      setLossReason('no_moves');
    }

    const lastMove = current.history[current.history.length - 1];
    const nextState = undo(current);

    // Case 1: Undo draw from stock to waste (return drawn cards to stock)
    if (lastMove.from.type === 'stock' && lastMove.to.type === 'waste') {
      const count = lastMove.cardIds.length;
      const cardsToAnimate = current.waste.slice(-count);
      const allUndoneWasteIds = cardsToAnimate.map((c) => c.id);
      const currentVisibleCount = getVisibleWasteCount(current);

      const startPos = getPileBasePosition({ type: 'waste' }, current.waste.length, currentVisibleCount);
      const endPos = getPileBasePosition({ type: 'stock' });

      isAnimatingRef.current = true;
      playDealSound();
      setAnimatingCard({
        cards: cardsToAnimate,
        startX: startPos.x,
        startY: startPos.y,
        endX: endPos.x,
        endY: endPos.y,
        hiddenCardIds: allUndoneWasteIds,
        direction: 'horizontal',
        isReset: true,
      });

      runProgressAnimation(200, Easing.out(Easing.cubic), () => {
        isAnimatingRef.current = false;
        setAnimatingCard(null);
        commitGameState(nextState);
      });
      return;
    }

    // Case 2: Undo stock recycle (waste -> stock)
    if (lastMove.from.type === 'waste' && lastMove.to.type === 'stock') {
      const count = Math.min(current.drawCount === 3 ? 3 : 1, current.stock.length);
      const cardsToAnimate = current.stock.slice(0, count).map((c) => ({ ...c, faceUp: true }));
      const nextVisibleCount = getVisibleWasteCount(nextState);

      const startPos = getPileBasePosition({ type: 'stock' });
      const endPos = getPileBasePosition({ type: 'waste' }, nextState.waste.length, nextVisibleCount);

      isAnimatingRef.current = true;
      playResetSound();
      setAnimatingCard({
        cards: cardsToAnimate,
        startX: startPos.x,
        startY: startPos.y,
        endX: endPos.x,
        endY: endPos.y,
        hiddenCardIds: [],
        direction: 'horizontal',
      });

      runProgressAnimation(220, Easing.out(Easing.cubic), () => {
        isAnimatingRef.current = false;
        setAnimatingCard(null);
        commitGameState(nextState);
      });
      return;
    }

    // Case 3: Undo move between piles (tableau, foundation, waste)
    let movingCards: Card[] = [];
    let sourceCardIndex = 0;

    if (lastMove.to.type === 'tableau') {
      const col = current.tableau[lastMove.to.index];
      const count = lastMove.cardIds.length;
      sourceCardIndex = Math.max(0, col.length - count);
      movingCards = col.slice(sourceCardIndex);
    } else if (lastMove.to.type === 'foundation') {
      const f = current.foundations[lastMove.to.index];
      sourceCardIndex = Math.max(0, f.length - 1);
      if (f.length > 0) {
        movingCards = [f[sourceCardIndex]];
      }
    } else if (lastMove.to.type === 'waste') {
      sourceCardIndex = Math.max(0, current.waste.length - 1);
      if (current.waste.length > 0) {
        movingCards = [current.waste[sourceCardIndex]];
      }
    }

    if (movingCards.length === 0) {
      playCardMoveSound();
      commitGameState(nextState);
      return;
    }

    let destCardIndex = 0;
    if (lastMove.from.type === 'tableau') {
      destCardIndex = current.tableau[lastMove.from.index].length;
    } else if (lastMove.from.type === 'foundation') {
      destCardIndex = current.foundations[lastMove.from.index].length;
    } else if (lastMove.from.type === 'waste') {
      destCardIndex = current.waste.length;
    }

    const startPos = getPileCardPosition(lastMove.to, sourceCardIndex, current);
    const endPos = getPileCardPosition(lastMove.from, destCardIndex, current);

    isAnimatingRef.current = true;
    playCardMoveSound();
    setAnimatingCard({
      cards: movingCards,
      startX: startPos.x,
      startY: startPos.y,
      endX: endPos.x,
      endY: endPos.y,
      hiddenCardIds: lastMove.cardIds,
    });

    runProgressAnimation(200, Easing.out(Easing.cubic), () => {
      isAnimatingRef.current = false;
      setAnimatingCard(null);
      commitGameState(nextState);
    });
  }, [clearActiveHint, commitGameState, getPileBasePosition, getPileCardPosition, runProgressAnimation]);

  // Memoize AnimatedInterpolation nodes for the active flying card overlay so
  // 1-second timer ticks do not recreate/detach native interpolation nodes mid-flight.
  const animatingOverlayTransforms = useMemo(() => {
    if (!animatingCard) return null;
    const isHorizontal = animatingCard.direction === 'horizontal';
    const isReset = animatingCard.isReset === true;
    return {
      containerTransform: [
        {
          translateX: animProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [animatingCard.startX, animatingCard.endX],
          }),
        },
        {
          translateY: animProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [animatingCard.startY, animatingCard.endY],
          }),
        },
        {
          scale: animProgress.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [1, 1.05, 1],
          }),
        },
      ],
      cardTranslateX: animatingCard.cards.map((_, i) =>
        isHorizontal
          ? animProgress.interpolate({
              inputRange: [0, 1],
              outputRange: isReset ? [i * fanOffset, 0] : [0, i * fanOffset],
            })
          : 0
      ),
      resetRotateY: isReset
        ? animProgress.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: ['0deg', '90deg', '0deg'],
          })
        : undefined,
      resetFrontOpacity: isReset
        ? animProgress.interpolate({
            inputRange: [0, 0.49, 0.5, 1],
            outputRange: [1, 1, 0, 0],
          })
        : undefined,
      resetBackOpacity: isReset
        ? animProgress.interpolate({
            inputRange: [0, 0.5, 0.51, 1],
            outputRange: [0, 0, 1, 1],
          })
        : undefined,
    };
  }, [animatingCard, animProgress, fanOffset]);

  const dealingHiddenIds = useMemo(() => {
    if (!dealingState) return EMPTY_CARD_IDS;
    return dealingState.steps.map((s) => s.card.id);
  }, [dealingState]);

  const hiddenIds = dealingState
    ? dealingHiddenIds
    : animatingCard
    ? animatingCard.hiddenCardIds
    : dragState
    ? dragState.cardIds
    : EMPTY_CARD_IDS;

  return (
    <GameThemeProvider value={resolvedTheme}>
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: resolvedTheme.felt.background }]}
        edges={isLandscape ? ['bottom', 'left', 'right'] : ['left', 'right']}
      >
        <GameHeader
          topInset={insets.top}
          score={gameState.score}
          moves={gameState.moves}
          elapsedSeconds={gameState.elapsedSeconds}
          drawCount={gameState.drawCount}
          canUndo={gameState.history.length > 0 && !isDealing}
          canHint={gameState.status === 'playing' && !isDealing && !isCheckingHint}
          canGiveUp={gameState.status === 'playing' && gameState.moves > 0 && !isDealing}
          canCheckWinnable={gameState.status === 'playing' && !isDealing && !isCheckingWinnable}
          isCheckingWinnable={isCheckingWinnable}
          soundEnabled={settings.soundEnabled !== false}
          isLandscape={isLandscape}
          seed={gameState.seed}
          dailyStreak={dailyStreakInfo.currentStreak}
          points={rewardsState.points}
          onUndo={handleUndo}
          onHint={handleHint}
          onCheckWinnable={handleCheckWinnable}
          onGiveUp={handleGiveUp}
          onNewGame={handleNewGame}
          onOpenStats={() => setStatsVisible(true)}
          onOpenSettings={() => {
            setSaveStatus(null);
            setSettingsVisible(true);
          }}
          onOpenSeed={() => setSeedModalVisible(true)}
          onOpenDailyChallenge={() => setDailyModalVisible(true)}
          onOpenRewards={() => setRewardsModalVisible(true)}
          onToggleDrawCount={handleToggleDrawCount}
          onToggleSound={handleToggleSound}
        />

        {hintMessage && (
          <View
            style={[
              styles.hintBanner,
              {
                backgroundColor: resolvedTheme.felt.banner,
                borderBottomColor: resolvedTheme.felt.bannerBorder,
                borderColor: resolvedTheme.felt.bannerBorder,
              },
              isLandscape && styles.hintBannerLandscape,
              isLandscape && insets.top > 0 && { top: insets.top + 42 },
            ]}
          >
            <Text style={styles.hintText}>{hintMessage}</Text>
          </View>
        )}

      <ScrollView
        style={styles.scrollView}
        scrollEnabled={!dragState && !isDealing && !isLandscape}
        contentContainerStyle={[
          styles.boardContent,
          isLandscape && styles.boardContentLandscape,
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        {!isLandscape && (
          <TableMetaStrip
            seed={gameState.seed}
            dailyStreak={dailyStreakInfo.currentStreak}
            points={rewardsState.points}
            maxWidth={maxBoardWidth}
            onOpenSeed={() => setSeedModalVisible(true)}
            onOpenDailyChallenge={() => setDailyModalVisible(true)}
            onOpenRewards={() => setRewardsModalVisible(true)}
          />
        )}

        <View
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && w !== measuredBoardWidth) {
              setMeasuredBoardWidth(w);
            }
          }}
          style={[
            styles.board,
            { maxWidth: maxBoardWidth },
            isLandscape && styles.boardLandscape,
            { gap: rowGap },
          ]}
        >
          {/* Top Row: Stock + Waste on Left (or Right if Right-Handed), 4 Foundations on Right (or Left if Right-Handed) */}
          <View
            key={`topRow_${isRightHanded ? 'rh' : 'lh'}`}
            onLayout={(e) => {
              topRowLayoutRef.current = {
                x: e.nativeEvent.layout.x,
                y: e.nativeEvent.layout.y,
              };
            }}
            style={[styles.topRow, { gap }, isRightHanded && styles.topRowRightHanded]}
          >
            <View>
              <StockWaste
                stock={gameState.stock}
                waste={gameState.waste}
                drawCount={gameState.drawCount}
                visibleWasteCount={
                  animatingCard?.isDraw
                    ? Math.min(1, gameState.waste.length)
                    : getVisibleWasteCount(gameState)
                }
                cardWidth={cardWidth}
                cardHeight={cardHeight}
                fanOffset={fanOffset}
                rightHanded={isRightHanded}
                onStockPress={handleStockPress}
                onWasteCardPress={handleWasteCardPress}
                selectedCardId={
                  selectedCards?.from.type === 'waste' ? selectedCards.cardIds[0] : null
                }
                hiddenCardIds={hiddenIds}
                hideStockBadge={isDealing}
                isIdle={gameState.status === 'idle'}
                isStockHintSource={activeHint?.type === 'draw' && activeHint.from.type === 'stock'}
                isStockHintTarget={activeHint?.type === 'recycle' && activeHint.to?.type === 'stock'}
                hintWasteCardId={
                  activeHint?.from.type === 'waste' ? activeHint.cardIds?.[0] ?? null : null
                }
                onDragStart={handleDragStart}
                onDragMove={handleDragMove}
                onDragEnd={handleDragEnd}
                onStockLayout={handleStockLayout}
                onWasteLayout={handleWasteLayout}
              />
            </View>

            <View style={styles.spacer} />

            <View
              onLayout={(e) => {
                foundationsRowLayoutRef.current = {
                  x: e.nativeEvent.layout.x,
                  y: e.nativeEvent.layout.y,
                };
              }}
              style={[styles.foundationsRow, { gap }]}
            >
              {gameState.foundations.map((pile, idx) => (
                <View
                  key={`found_${idx}`}
                  onLayout={(e) => {
                    foundationLayoutsRef.current.set(idx, {
                      x: e.nativeEvent.layout.x,
                      y: e.nativeEvent.layout.y,
                    });
                  }}
                >
                  <FoundationPile
                    index={idx}
                    cards={pile}
                    width={cardWidth}
                    height={cardHeight}
                    onPress={foundationPressHandlers[idx]}
                    selectedCardId={
                      selectedCards?.from.type === 'foundation' && selectedCards.from.index === idx
                        ? selectedCards.cardIds[0]
                        : null
                    }
                    hiddenCardIds={hiddenIds}
                    isHintSource={activeHint?.from.type === 'foundation' && activeHint.from.index === idx}
                    isHintTarget={activeHint?.to?.type === 'foundation' && activeHint.to.index === idx}
                    onDragStart={handleDragStart}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                  />
                </View>
              ))}
            </View>
          </View>

          {/* Tableau Row: 7 Cascading Columns */}
          <View
            key={`tableauRow_${isRightHanded ? 'rh' : 'lh'}`}
            onLayout={(e) => {
              tableauRowLayoutRef.current = {
                x: e.nativeEvent.layout.x,
                y: e.nativeEvent.layout.y,
              };
            }}
            style={[
              styles.tableauRow,
              { gap },
              isLandscape && styles.tableauRowLandscape,
              isRightHanded && styles.tableauRowRightHanded,
              {
                minHeight: isLandscape
                  ? maxColumnHeight
                  : Math.max(Math.floor(cardHeight * 2.2), cardHeight + spacing.lg + 54),
                position: 'relative',
              },
            ]}
          >
            {gameState.tableau.map((col, idx) => {
              const isSelectedCol =
                selectedCards?.from.type === 'tableau' && selectedCards.from.index === idx;
              return (
                <View
                  key={`tab_${idx}`}
                  onLayout={(e) => {
                    tableauLayoutsRef.current.set(idx, {
                      x: e.nativeEvent.layout.x,
                      y: e.nativeEvent.layout.y,
                    });
                  }}
                >
                  <TableauColumn
                    columnIndex={idx}
                    cards={col}
                    cardWidth={cardWidth}
                    cardHeight={cardHeight}
                    downOffset={downOffset}
                    upOffset={upOffset}
                    maxColumnHeight={maxColumnHeight}
                    selectedCardIds={isSelectedCol ? selectedCards.cardIds : EMPTY_CARD_IDS}
                    hiddenCardIds={hiddenIds}
                    hintSourceCardIds={
                      activeHint?.from.type === 'tableau' && activeHint.from.index === idx
                        ? activeHint.cardIds
                        : undefined
                    }
                    isHintTargetColumn={activeHint?.to?.type === 'tableau' && activeHint.to.index === idx}
                    onCardPress={handleTableauCardPress}
                    onEmptyColumnPress={handleEmptyColumnPress}
                    onDragStart={handleDragStart}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                  />
                </View>
              );
            })}

            {/* Deal Cards Action for Empty Board on Initial Load */}
            {gameState.status === 'idle' && !isDealing && (
              <View
                style={[
                  styles.dealOverlay,
                  { top: cardHeight + (isLandscape ? spacing.sm : spacing.lg) },
                ]}
                pointerEvents="box-none"
              >
                <Pressable
                  style={({ pressed }) => [
                    styles.dealButton,
                    {
                      backgroundColor: resolvedTheme.felt.surface,
                      borderColor: resolvedTheme.felt.accent,
                    },
                    isLandscape && styles.dealButtonLandscape,
                    pressed && styles.dealButtonPressed,
                  ]}
                  onPress={() => startNewGame()}
                  testID="deal-button"
                  accessibilityLabel="Deal cards"
                  accessibilityRole="button"
                >
                  <Text style={styles.dealButtonIcon}>🂠</Text>
                  <Text style={[styles.dealButtonText, isLandscape && styles.dealButtonTextLandscape]}>
                    Deal Cards
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Flying Animated Card Overlay */}
          {animatingCard && animatingOverlayTransforms && (
            <Animated.View
              style={[
                styles.floatingAnimatedContainer,
                {
                  transform: animatingOverlayTransforms.containerTransform,
                },
              ]}
            >
              {animatingCard.cards.map((c, i) => {
                const isHorizontal = animatingCard.direction === 'horizontal';
                const isReset = animatingCard.isReset === true;
                const animatedLeft = animatingOverlayTransforms.cardTranslateX[i] ?? 0;
                const animatedTop = isHorizontal ? 0 : i * upOffset;

                return (
                  <Animated.View
                    key={c.id}
                    style={{
                      position: 'absolute',
                      top: animatedTop,
                      left: 0,
                      transform: [{ translateX: animatedLeft }],
                      zIndex: i + 1,
                    }}
                  >
                    {isReset ? (
                      <Animated.View
                        style={{
                          width: cardWidth,
                          height: cardHeight,
                          transform: animatingOverlayTransforms.resetRotateY
                            ? [{ rotateY: animatingOverlayTransforms.resetRotateY }]
                            : undefined,
                        }}
                      >
                        <Animated.View
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            opacity: animatingOverlayTransforms.resetFrontOpacity,
                          }}
                        >
                          <CardView
                            card={c}
                            width={cardWidth}
                            height={cardHeight}
                            isDragging
                          />
                        </Animated.View>
                        <Animated.View
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            opacity: animatingOverlayTransforms.resetBackOpacity,
                          }}
                        >
                          <CardView
                            card={{ ...c, faceUp: false }}
                            width={cardWidth}
                            height={cardHeight}
                            isDragging
                          />
                        </Animated.View>
                      </Animated.View>
                    ) : (
                      <CardView
                        card={c}
                        width={cardWidth}
                        height={cardHeight}
                        isDragging
                        compactHeader={!isHorizontal && i < animatingCard.cards.length - 1}
                      />
                    )}
                  </Animated.View>
                );
              })}
            </Animated.View>
          )}

          {/* Floating Dragged Card Overlay */}
          {dragState && (
            <Animated.View
              style={[
                styles.floatingAnimatedContainer,
                {
                  left: 0,
                  top: 0,
                  zIndex: 10000,
                  transform: [
                    { translateX: Animated.add(dragState.startPos.x, dragPan.x) },
                    { translateY: Animated.add(dragState.startPos.y, dragPan.y) },
                    { scale: 1.05 },
                  ],
                },
              ]}
            >
              {dragState.cards.map((c, i) => (
                <View
                  key={c.id}
                  style={{
                    position: 'absolute',
                    top: i * upOffset,
                    left: 0,
                    zIndex: i + 1,
                  }}
                >
                  <CardView
                    card={c}
                    width={cardWidth}
                    height={cardHeight}
                    isDragging
                    compactHeader={i < dragState.cards.length - 1}
                  />
                </View>
              ))}
            </Animated.View>
          )}

          {/* Initial Game Dealing Animation Overlay */}
          {dealingState && (
            <DealingOverlay
              steps={dealingState.steps}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              getPileBasePosition={getPileBasePosition}
              getPileCardPosition={getPileCardPosition}
              gameState={dealingState.game}
              onComplete={handleDealComplete}
              soundEnabled={settings.soundEnabled !== false}
            />
          )}
        </View>
      </ScrollView>

      {/* Mobile Portrait Bottom Action Bar */}
      {!isLandscape && (
        <BottomBar
          bottomInset={insets.bottom}
          canUndo={gameState.history.length > 0 && !isDealing}
          canHint={gameState.status === 'playing' && !isDealing && !isCheckingHint}
          canCheckWinnable={gameState.status === 'playing' && !isDealing && !isCheckingWinnable}
          isCheckingWinnable={isCheckingWinnable}
          canGiveUp={gameState.status === 'playing' && gameState.moves > 0 && !isDealing}
          onUndo={handleUndo}
          onHint={handleHint}
          onCheckWinnable={handleCheckWinnable}
          onGiveUp={handleGiveUp}
        />
      )}

      {/* Modals */}
      <StatsModal
        visible={statsVisible}
        stats={stats}
        dailyStreak={dailyStreakInfo.currentStreak}
        longestDailyStreak={dailyStreakInfo.longestStreak}
        dailyWonCount={dailyStreakInfo.totalCompleted}
        points={rewardsState.points}
        unlockedRewardsCount={rewardsState.unlockedIds.length}
        onClose={() => setStatsVisible(false)}
        onResetStats={handleResetStats}
        onOpenDailyModal={() => setDailyModalVisible(true)}
        onOpenRewardsModal={() => setRewardsModalVisible(true)}
      />

      <SettingsModal
        visible={settingsVisible}
        settings={settings}
        currentSeed={gameState.seed}
        dailyStreak={dailyStreakInfo.currentStreak}
        points={rewardsState.points}
        saveStatus={saveStatus}
        onClose={() => {
          setSaveStatus(null);
          setSettingsVisible(false);
        }}
        onChangeDrawCount={handleChangeDrawCount}
        onToggleSound={handleToggleSound}
        onToggleAutoMove={handleToggleAutoMove}
        onToggleRightHanded={handleToggleRightHanded}
        onToggleWinningDeals={handleToggleWinningDeals}
        onOpenSeedModal={() => setSeedModalVisible(true)}
        onPlayDailyChallenge={handlePlayDailyChallenge}
        onOpenDailyModal={() => setDailyModalVisible(true)}
        onOpenRewardsModal={() => setRewardsModalVisible(true)}
        onNewGame={handleNewGame}
        onExportSave={handleExportSave}
        onImportSave={handleImportSave}
      />

      <WinModal
        visible={gameState.status === 'won' && !winDismissed}
        score={gameState.score}
        moves={gameState.moves}
        elapsedSeconds={gameState.elapsedSeconds}
        seed={gameState.seed}
        dailyStreak={dailyStreakInfo.currentStreak}
        pointsEarned={lastWinPoints}
        totalPoints={rewardsState.points}
        onReplaySeed={handleReplayDraw}
        onReplayDraw={handleReplayDraw}
        onNewGame={() => startNewGame()}
        onClose={() => setWinDismissed(true)}
        onOpenDailyModal={() => setDailyModalVisible(true)}
        onOpenRewards={() => setRewardsModalVisible(true)}
        onShare={(stats) =>
          handleShareDeck(gameState.seed, {
            score: stats?.score ?? gameState.score,
            elapsedSeconds: stats?.elapsedSeconds ?? gameState.elapsedSeconds,
            won: true,
          })
        }
      />

      <GameOverModal
        visible={gameState.status === 'lost' && !gameOverDismissed}
        score={gameState.score}
        moves={gameState.moves}
        elapsedSeconds={gameState.elapsedSeconds}
        seed={gameState.seed}
        reason={lossReason}
        isWinnableDeal={isSeedWinnable(gameState.seed, gameState.drawCount)}
        canUndo={gameState.history.length > 0}
        onUndo={handleUndo}
        onReplayDraw={handleReplayDraw}
        onNewGame={() => startNewGame()}
        onClose={() => setGameOverDismissed(true)}
        onShare={(stats) =>
          handleShareDeck(gameState.seed, {
            score: stats?.score ?? gameState.score,
            elapsedSeconds: stats?.elapsedSeconds ?? gameState.elapsedSeconds,
            won: false,
          })
        }
      />

      <SeedModal
        visible={seedModalVisible}
        currentSeed={gameState.seed}
        drawCount={gameState.drawCount}
        dailyStreak={dailyStreakInfo.currentStreak}
        onClose={() => setSeedModalVisible(false)}
        onPlaySeed={startSeededGame}
        onShareSeed={handleShareDeck}
        onOpenDailyModal={() => setDailyModalVisible(true)}
      />

      <DailyChallengeModal
        visible={dailyModalVisible}
        dailyHistory={dailyHistory}
        currentSeed={gameState.seed}
        onClose={() => setDailyModalVisible(false)}
        onPlayChallenge={handlePlayDailyChallengeDate}
      />

      <RewardsModal
        visible={rewardsModalVisible}
        rewardsState={rewardsState}
        onClose={() => setRewardsModalVisible(false)}
        onRedeemReward={handleRedeemReward}
        onEquipReward={handleEquipReward}
      />

      {confirmModal && (
        <ConfirmModal
          visible={confirmModal.visible}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.confirmLabel}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </SafeAreaView>
    </GameThemeProvider>
  );
};
