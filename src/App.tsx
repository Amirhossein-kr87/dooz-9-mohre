import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Home,
  Lightbulb,
  Moon,
  Palette,
  Puzzle,
  RotateCcw,
  Settings2,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BoardSVG } from './components/BoardSVG';
import { GameOverModal } from './components/GameOverModal';
import { MoveHistory } from './components/MoveHistory';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerCard } from './components/PlayerCard';
import { PuzzlesView } from './components/PuzzlesView';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { SetupPanel } from './components/SetupPanel';
import { StatsView } from './components/StatsView';
import { ThemeModal } from './components/ThemeModal';
import { ThemeStudio } from './components/ThemeStudio';
import { getAchievementDef } from './game/achievements';
import { computeBestMove, computeHintMove } from './game/aiEngine';
import { getPositionSignature } from './game/board';
import {
  applyMove,
  countPiecesOnBoard,
  createInitialState,
  getCapturableNodes,
  getLegalMoves,
  getLegalTargetsForNode,
  getPlayerPhase,
  getPlayerStats,
  otherPlayer,
  resolveUndoState,
} from './game/gameEngine';
import { isPuzzleSolution, PuzzleDef, PUZZLES } from './game/puzzles';
import { soundEngine } from './game/soundEngine';
import {
  clearStats,
  loadSettings,
  loadStats,
  recordMatchResult,
  recordProgressEvent,
  recordPuzzleSolved,
  saveSettings,
} from './game/storage';
import { getBoardTheme } from './game/themes';
import {
  AchievementId,
  AISearchResult,
  BOARD_SIZE,
  Difficulty,
  GameSettings,
  GameState,
  HINTS_PER_MATCH,
  MatchStats,
  MoveAction,
  Player,
} from './game/types';
import {
  getDifficultyLabel,
  getPlayerColorName,
  toFaDigits,
} from './utils/fa';
import { haptics } from './utils/haptics';

type ScreenMode = 'title' | 'playing' | 'gameover' | 'puzzle';
type HomeTab = 'play' | 'puzzles' | 'themes' | 'stats';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function getPhaseLabel(phase: GameState['phase']): string {
  if (phase === 'PLACING') return 'چیدمان';
  if (phase === 'FLYING') return 'پرواز';
  return 'حرکت';
}

function createPuzzleState(puzzle: PuzzleDef): GameState {
  const board: (Player | null)[] = Array(BOARD_SIZE).fill(null);
  const pieceIds: (string | null)[] = Array(BOARD_SIZE).fill(null);
  let wIdx = 0;
  let bIdx = 0;
  for (const [k, p] of Object.entries(puzzle.pieces)) {
    const idx = Number(k);
    board[idx] = p;
    pieceIds[idx] = p === 'W' ? `W${wIdx++}` : `B${bIdx++}`;
  }
  const sig = getPositionSignature(
    board,
    puzzle.player,
    false,
    puzzle.unplaced.W,
    puzzle.unplaced.B
  );
  return {
    board,
    pieceIds,
    currentPlayer: puzzle.player,
    unplaced: { ...puzzle.unplaced },
    captured: { W: 0, B: 0 },
    millsFormed: { W: 0, B: 0 },
    phase: getPlayerPhase(board, puzzle.unplaced[puzzle.player], puzzle.player, puzzle.flyingEnabled),
    captureMode: false,
    winner: null,
    winReason: null,
    moveCount: 0,
    pliesSinceCapture: 0,
    positionCounts: { [sig]: 1 },
    lastMove: null,
    lastActionMove: null,
    lastFormedMills: [],
    moveHistory: [],
    startedAt: Date.now(),
    finishedAt: null,
    flyingEnabled: puzzle.flyingEnabled,
    boardVariant: puzzle.variant,
    draw50Enabled: true,
    repetitionDrawEnabled: true,
  };
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<MatchStats>(() => loadStats());
  const [screen, setScreen] = useState<ScreenMode>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [homeTab, setHomeTab] = useState<HomeTab>('play');
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialState(loadSettings())
  );
  const [historySnapshots, setHistorySnapshots] = useState<GameState[]>([]);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [isHintLoading, setIsHintLoading] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(HINTS_PER_MATCH);
  const [hintMove, setHintMove] = useState<MoveAction | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [gameOverDismissed, setGameOverDismissed] = useState(false);

  // Puzzle state
  const [activePuzzle, setActivePuzzle] = useState<PuzzleDef | null>(null);
  const [puzzleStatus, setPuzzleStatus] = useState<'active' | 'solved' | 'wrong'>('active');

  // Turn timer
  const [turnRemaining, setTurnRemaining] = useState<number | null>(null);
  const lastTickSecRef = useRef<number | null>(null);

  // Achievement / feedback toast
  const [toast, setToast] = useState<{ title: string; subtitle?: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const workerReqIdRef = useRef(0);
  const hintReqIdRef = useRef(0);
  const pendingTimerRef = useRef<number | null>(null);
  const recordedMatchStartRef = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToast = useCallback((title: string, subtitle?: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ title, subtitle });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const announceUnlocked = useCallback(
    (ids: AchievementId[]) => {
      if (ids.length === 0) return;
      const first = getAchievementDef(ids[0]);
      soundEngine.playAchievement();
      haptics.win();
      showToast(`نشان جدید: ${first.title}`, first.description);
    },
    [showToast]
  );

  // Keep DOM state, theme, acoustic surface, haptics & storage synced
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = 'fa';
    document.documentElement.dir = 'rtl';
    soundEngine.setEnabled(settings.soundEnabled);
    soundEngine.setSurface(getBoardTheme(settings.boardTheme).acoustic);
    haptics.setEnabled(settings.hapticsEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    document.body.dataset.state = screen === 'puzzle' ? 'playing' : screen;
  }, [screen]);

  // Cancel any in-flight AI work cleanly
  const cancelPendingAI = useCallback(() => {
    workerReqIdRef.current += 1;
    hintReqIdRef.current += 1;
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setIsAIThinking(false);
    setIsHintLoading(false);
  }, []);

  // Initialize Web Worker for non-blocking offline AI & hint computation
  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./game/aiWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      cancelPendingAI();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      worker?.terminate();
      workerRef.current = null;
    };
  }, [cancelPendingAI]);

  // Android hardware Back button handling via History API
  useEffect(() => {
    const onPopState = () => {
      if (themesOpen) {
        setThemesOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (rulesOpen) {
        setRulesOpen(false);
      } else if (screen === 'gameover' && !gameOverDismissed) {
        setGameOverDismissed(true);
      } else if (screen !== 'title') {
        cancelPendingAI();
        setScreen('title');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [themesOpen, settingsOpen, rulesOpen, screen, gameOverDismissed, cancelPendingAI]);

  const playMoveAudioAndHaptics = useCallback((action: MoveAction, prev: GameState, next: GameState) => {
    if (next.winner !== null) {
      if (next.winner === 'DRAW') {
        soundEngine.playDraw();
        haptics.draw();
      } else if (
        settingsRef.current.mode === 'ai' &&
        next.winner !== settingsRef.current.humanSide
      ) {
        soundEngine.playDefeat();
        haptics.defeat();
      } else {
        soundEngine.playWin();
        haptics.win();
      }
      return;
    }
    if (action.type === 'CAPTURE') {
      soundEngine.playCapture();
      haptics.capture();
    } else if (next.captureMode) {
      soundEngine.playMill(next.lastFormedMills.length >= 2);
      haptics.mill();
    } else if (action.type === 'PLACE') {
      soundEngine.playPlace();
      haptics.place();
    } else {
      const wasFlying =
        prev.flyingEnabled &&
        prev.unplaced[action.player] === 0 &&
        countPiecesOnBoard(prev.board, action.player) === 3;
      if (wasFlying) {
        soundEngine.playFly();
      } else {
        soundEngine.playSlide();
      }
      haptics.slide();
    }
  }, []);

  const commitMove = useCallback(
    (prev: GameState, action: MoveAction, saveSnapshot: boolean) => {
      const next = applyMove(prev, action);
      if (saveSnapshot) {
        setHistorySnapshots((snaps) => [...snaps, prev]);
      }
      setGameState(next);
      setSelectedNode(null);
      setHintMove(null);
      playMoveAudioAndHaptics(action, prev, next);

      // Track human mills / captures & double-mill achievement
      const isHumanAction =
        settingsRef.current.mode === 'pvp' ||
        action.player === settingsRef.current.humanSide;
      if (isHumanAction && (next.captureMode || action.type === 'CAPTURE')) {
        setStats((curr) => {
          const { stats: updated, newlyUnlocked } = recordProgressEvent(curr, {
            millsAdded: next.captureMode ? 1 : 0,
            capturesAdded: action.type === 'CAPTURE' ? 1 : 0,
            formedDoubleMill: next.lastFormedMills.length >= 2,
          });
          if (newlyUnlocked.length > 0) {
            setTimeout(() => announceUnlocked(newlyUnlocked), 260);
          }
          return updated;
        });
      }

      if (next.winner !== null) {
        setScreen('gameover');
        setGameOverDismissed(false);
        if (
          settingsRef.current.mode === 'ai' &&
          recordedMatchStartRef.current !== next.startedAt
        ) {
          recordedMatchStartRef.current = next.startedAt;
          const outcome =
            next.winner === 'DRAW'
              ? 'draw'
              : next.winner === settingsRef.current.humanSide
                ? 'win'
                : 'loss';
          const humanPiecesLeft = countPiecesOnBoard(
            next.board,
            settingsRef.current.humanSide
          );
          const cleanSweepWin = outcome === 'win' && humanPiecesLeft >= 7;
          setStats((curr) => {
            const { stats: updated, newlyUnlocked } = recordMatchResult(
              curr,
              settingsRef.current.difficulty,
              outcome,
              cleanSweepWin
            );
            if (newlyUnlocked.length > 0) {
              setTimeout(() => announceUnlocked(newlyUnlocked), 420);
            }
            return updated;
          });
        }
      }
    },
    [playMoveAudioAndHaptics, announceUnlocked]
  );

  const startNewGame = useCallback(
    (override?: Partial<GameSettings>) => {
      soundEngine.unlock();
      cancelPendingAI();
      const merged = override ? { ...settingsRef.current, ...override } : settingsRef.current;
      const fresh = createInitialState(merged);
      setActivePuzzle(null);
      setGameState(fresh);
      setHistorySnapshots([]);
      setSelectedNode(null);
      setHintMove(null);
      setHintsLeft(HINTS_PER_MATCH);
      setGameOverDismissed(false);
      recordedMatchStartRef.current = null;
      setScreen('playing');
      try {
        window.history.pushState({ view: 'playing' }, '');
      } catch {
        // Ignore history restrictions
      }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [cancelPendingAI]
  );

  const startPuzzle = useCallback(
    (puzzle: PuzzleDef) => {
      soundEngine.unlock();
      cancelPendingAI();
      setActivePuzzle(puzzle);
      setPuzzleStatus('active');
      setGameState(createPuzzleState(puzzle));
      setHistorySnapshots([]);
      setSelectedNode(null);
      setHintMove(null);
      setScreen('puzzle');
      try {
        window.history.pushState({ view: 'puzzle' }, '');
      } catch {
        // Ignore
      }
    },
    [cancelPendingAI]
  );

  const goHome = useCallback(() => {
    cancelPendingAI();
    setActivePuzzle(null);
    setHintMove(null);
    setSelectedNode(null);
    setGameOverDismissed(false);
    setGameState(createInitialState(settingsRef.current));
    setScreen('title');
  }, [cancelPendingAI]);

  // Title screen Enter/Space handshake
  useEffect(() => {
    if (screen !== 'title' || rulesOpen || settingsOpen || themesOpen || homeTab !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, rulesOpen, settingsOpen, themesOpen, homeTab, startNewGame]);

  const isAITurn =
    screen === 'playing' &&
    settings.mode === 'ai' &&
    gameState.winner === null &&
    gameState.currentPlayer !== settings.humanSide;

  // Trigger AI move automatically
  useEffect(() => {
    if (!isAITurn) return;

    const reqId = ++workerReqIdRef.current;
    const snapshot = gameState;
    const difficulty = settings.difficulty;
    const minDelay =
      difficulty === 'easy'
        ? 360
        : difficulty === 'medium'
          ? 440
          : difficulty === 'hard'
            ? 500
            : 620;
    const timeBudget =
      difficulty === 'impossible'
        ? 2300
        : difficulty === 'hard'
          ? 1250
          : 950;
    const startTs = performance.now();

    setIsAIThinking(true);

    const finishWithResult = (result: AISearchResult) => {
      if (reqId !== workerReqIdRef.current) return;
      const elapsed = performance.now() - startTs;
      const waitMs = Math.max(0, minDelay - elapsed);
      pendingTimerRef.current = window.setTimeout(() => {
        if (reqId !== workerReqIdRef.current) return;
        pendingTimerRef.current = null;
        setIsAIThinking(false);
        commitMove(snapshot, result.move, true);
      }, waitMs);
    };

    const runFallback = () => {
      pendingTimerRef.current = window.setTimeout(() => {
        if (reqId !== workerReqIdRef.current) return;
        try {
          const result = computeBestMove(snapshot, difficulty, timeBudget);
          finishWithResult(result);
        } catch {
          setIsAIThinking(false);
        }
      }, 24);
    };

    const worker = workerRef.current;
    if (worker) {
      const onMessage = (
        ev: MessageEvent<{
          requestId: number;
          ok: boolean;
          result?: AISearchResult;
        }>
      ) => {
        if (ev.data.requestId !== reqId) return;
        worker.removeEventListener('message', onMessage);
        if (ev.data.ok && ev.data.result) {
          finishWithResult(ev.data.result);
        } else {
          runFallback();
        }
      };
      worker.addEventListener('message', onMessage);
      worker.postMessage({
        requestId: reqId,
        kind: 'move',
        state: snapshot,
        difficulty,
        timeLimitMs: timeBudget,
      });

      return () => {
        worker.removeEventListener('message', onMessage);
      };
    } else {
      runFallback();
    }
  }, [isAITurn, gameState, settings.difficulty, commitMove]);

  // Turn countdown timer for exciting blitz play (only during human turn in active match)
  const timerActive =
    screen === 'playing' &&
    settings.turnTimerSec > 0 &&
    gameState.winner === null &&
    !isAITurn &&
    !rulesOpen &&
    !settingsOpen &&
    !themesOpen;

  useEffect(() => {
    if (!timerActive) {
      setTurnRemaining(null);
      lastTickSecRef.current = null;
      return;
    }

    const total = settings.turnTimerSec;
    const deadline = Date.now() + total * 1000;
    setTurnRemaining(total);
    lastTickSecRef.current = total;

    const id = window.setInterval(() => {
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      setTurnRemaining(left);
      const ceilSec = Math.ceil(left);
      if (ceilSec <= 5 && ceilSec >= 1 && lastTickSecRef.current !== ceilSec) {
        lastTickSecRef.current = ceilSec;
        soundEngine.playTick();
        haptics.tick();
      }
      if (left <= 0) {
        window.clearInterval(id);
        const legal = getLegalMoves(gameState);
        if (legal.length > 0) {
          const fallbackMove = legal[Math.floor(Math.random() * legal.length)];
          showToast('زمان تمام شد!', 'یک حرکت خودکار انجام شد.');
          commitMove(gameState, fallbackMove, true);
        }
      }
    }, 200);

    return () => window.clearInterval(id);
  }, [
    timerActive,
    settings.turnTimerSec,
    gameState,
    commitMove,
    showToast,
  ]);

  // Hint handler (uses Grandmaster engine inside Web Worker)
  const handleHint = useCallback(() => {
    soundEngine.unlock();
    if (screen === 'puzzle' && activePuzzle) {
      const sol = activePuzzle.solutions[0];
      if (sol) {
        setHintMove({ ...sol, player: activePuzzle.player });
        soundEngine.playHint();
        haptics.hint();
        showToast('راهنما', activePuzzle.hintText);
      }
      return;
    }

    if (
      screen !== 'playing' ||
      isAITurn ||
      isHintLoading ||
      gameState.winner !== null ||
      hintsLeft <= 0
    ) {
      return;
    }

    const reqId = ++hintReqIdRef.current;
    const snapshot = gameState;
    setIsHintLoading(true);

    const applyHint = (result: AISearchResult) => {
      if (reqId !== hintReqIdRef.current) return;
      setIsHintLoading(false);
      setHintMove(result.move);
      setHintsLeft((h) => Math.max(0, h - 1));
      if (result.move.from !== null) {
        setSelectedNode(result.move.from);
      }
      soundEngine.playHint();
      haptics.hint();
    };

    const worker = workerRef.current;
    if (worker) {
      const onMsg = (
        ev: MessageEvent<{ requestId: number; ok: boolean; result?: AISearchResult }>
      ) => {
        if (ev.data.requestId !== reqId) return;
        worker.removeEventListener('message', onMsg);
        if (ev.data.ok && ev.data.result) {
          applyHint(ev.data.result);
        } else {
          setIsHintLoading(false);
        }
      };
      worker.addEventListener('message', onMsg);
      worker.postMessage({
        requestId: reqId,
        kind: 'hint',
        state: snapshot,
        difficulty: 'impossible',
        timeLimitMs: 850,
      });
    } else {
      window.setTimeout(() => {
        try {
          applyHint(computeHintMove(snapshot, 750));
        } catch {
          setIsHintLoading(false);
        }
      }, 20);
    }
  }, [screen, activePuzzle, isAITurn, isHintLoading, gameState, hintsLeft, showToast]);

  const canUndo = useMemo(() => {
    if (screen === 'puzzle' || historySnapshots.length === 0) return false;
    if (settings.mode === 'pvp') return true;
    return historySnapshots.some((s) => s.currentPlayer === settings.humanSide);
  }, [screen, historySnapshots, settings.mode, settings.humanSide]);

  const handleUndo = useCallback(() => {
    if (screen === 'title' || screen === 'puzzle' || !canUndo) return;
    soundEngine.unlock();
    cancelPendingAI();

    const resolved = resolveUndoState(
      historySnapshots,
      settings.mode,
      settings.humanSide
    );
    if (!resolved) return;

    setGameState(resolved.state);
    setHistorySnapshots(resolved.remaining);
    setSelectedNode(null);
    setHintMove(null);
    setGameOverDismissed(false);
    setScreen('playing');
    soundEngine.playUndo();
    haptics.select();
  }, [screen, canUndo, historySnapshots, settings.mode, settings.humanSide, cancelPendingAI]);

  // Keyboard shortcuts
  useEffect(() => {
    if (screen === 'title' || rulesOpen || settingsOpen || themesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Escape' && selectedNode !== null) {
        setSelectedNode(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, rulesOpen, settingsOpen, themesOpen, handleUndo, selectedNode]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>, restartRequired = false) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.soundEnabled !== undefined) {
          soundEngine.setEnabled(patch.soundEnabled);
        }
        if (patch.hapticsEnabled !== undefined) {
          haptics.setEnabled(patch.hapticsEnabled);
        }
        if (patch.boardTheme !== undefined) {
          soundEngine.setSurface(getBoardTheme(patch.boardTheme).acoustic);
        }
        if (restartRequired) return next;
        if (
          patch.flyingEnabled !== undefined ||
          patch.draw50Enabled !== undefined ||
          patch.repetitionDrawEnabled !== undefined
        ) {
          setGameState((curr) => {
            const flyingEnabled = patch.flyingEnabled ?? curr.flyingEnabled;
            return {
              ...curr,
              flyingEnabled,
              draw50Enabled: patch.draw50Enabled ?? curr.draw50Enabled,
              repetitionDrawEnabled:
                patch.repetitionDrawEnabled ?? curr.repetitionDrawEnabled,
              phase: getPlayerPhase(
                curr.board,
                curr.unplaced[curr.currentPlayer],
                curr.currentPlayer,
                flyingEnabled
              ),
            };
          });
        }
        return next;
      });

      if (restartRequired) {
        if (screen === 'title') {
          const merged = { ...settingsRef.current, ...patch };
          setGameState(createInitialState(merged));
          setHistorySnapshots([]);
          setSelectedNode(null);
          setHintMove(null);
        } else if (screen === 'playing' || screen === 'gameover') {
          startNewGame(patch);
        }
      } else if (patch.boardVariant !== undefined && screen === 'title') {
        const merged = { ...settingsRef.current, ...patch };
        setGameState(createInitialState(merged));
      }
    },
    [screen, startNewGame]
  );

  // Derived board interaction sets
  const capturableNodes = useMemo(() => {
    if (
      (screen !== 'playing' && screen !== 'puzzle') ||
      isAITurn ||
      !gameState.captureMode ||
      gameState.winner !== null
    ) {
      return [];
    }
    return getCapturableNodes(
      gameState.board,
      otherPlayer(gameState.currentPlayer),
      gameState.boardVariant
    );
  }, [screen, isAITurn, gameState]);

  const legalTargets = useMemo(() => {
    if (
      (screen !== 'playing' && screen !== 'puzzle') ||
      isAITurn ||
      gameState.winner !== null ||
      gameState.captureMode
    ) {
      return [];
    }
    if (selectedNode === null) return [];
    return getLegalTargetsForNode(gameState, selectedNode);
  }, [screen, isAITurn, gameState, selectedNode]);

  const handleAttemptMove = useCallback(
    (action: MoveAction) => {
      if (screen === 'puzzle' && activePuzzle) {
        if (puzzleStatus === 'solved') return;
        if (isPuzzleSolution(activePuzzle, action)) {
          const next = applyMove(gameState, action);
          setGameState(next);
          setSelectedNode(null);
          setHintMove(null);
          setPuzzleStatus('solved');
          soundEngine.playPuzzleSolved();
          haptics.win();
          setStats((curr) => {
            const { stats: updated, newlyUnlocked } = recordPuzzleSolved(
              curr,
              activePuzzle.id
            );
            if (newlyUnlocked.length > 0) {
              setTimeout(() => announceUnlocked(newlyUnlocked), 450);
            }
            return updated;
          });
        } else {
          setPuzzleStatus('wrong');
          setSelectedNode(null);
          soundEngine.playDefeat();
          haptics.defeat();
          showToast('حرکت درست نیست', 'دوباره تلاش کنید یا از دکمه راهنما کمک بگیرید.');
          window.setTimeout(() => setPuzzleStatus('active'), 1100);
        }
        return;
      }

      commitMove(gameState, action, true);
    },
    [screen, activePuzzle, puzzleStatus, gameState, commitMove, announceUnlocked, showToast]
  );

  const handleNodeClick = useCallback(
    (nodeId: number) => {
      if ((screen !== 'playing' && screen !== 'puzzle') || isAITurn || gameState.winner !== null) {
        return;
      }
      soundEngine.unlock();

      const player = gameState.currentPlayer;

      if (gameState.captureMode) {
        if (capturableNodes.includes(nodeId)) {
          handleAttemptMove({ type: 'CAPTURE', from: null, to: nodeId, player });
        }
        return;
      }

      if (gameState.unplaced[player] > 0) {
        if (gameState.board[nodeId] === null) {
          handleAttemptMove({ type: 'PLACE', from: null, to: nodeId, player });
        }
        return;
      }

      if (gameState.board[nodeId] === player) {
        if (selectedNode === nodeId) {
          setSelectedNode(null);
        } else {
          setSelectedNode(nodeId);
          soundEngine.playSelect();
          haptics.select();
        }
        return;
      }

      if (selectedNode !== null && legalTargets.includes(nodeId)) {
        handleAttemptMove({ type: 'MOVE', from: selectedNode, to: nodeId, player });
      }
    },
    [
      screen,
      isAITurn,
      gameState,
      capturableNodes,
      selectedNode,
      legalTargets,
      handleAttemptMove,
    ]
  );

  // Player metadata
  const whiteStats = getPlayerStats(gameState, 'W');
  const blackStats = getPlayerStats(gameState, 'B');
  const whitePhase = getPlayerPhase(
    gameState.board,
    gameState.unplaced.W,
    'W',
    gameState.flyingEnabled
  );
  const blackPhase = getPlayerPhase(
    gameState.board,
    gameState.unplaced.B,
    'B',
    gameState.flyingEnabled
  );

  const getPlayerLabel = (p: Player): { name: string; subtitle: string } => {
    const colorName = getPlayerColorName(p, settings.piecePalette);
    if (settings.mode === 'pvp') {
      return {
        name: settings.playerNames[p] || (p === 'W' ? 'بازیکن اول' : 'بازیکن دوم'),
        subtitle: colorName,
      };
    }
    const isHuman = p === settings.humanSide;
    return {
      name: isHuman ? 'شما' : 'هوش مصنوعی',
      subtitle: `${colorName} · ${
        isHuman ? 'بازیکن' : getDifficultyLabel(settings.difficulty)
      }`,
    };
  };

  const bottomPlayer: Player = settings.mode === 'ai' ? settings.humanSide : 'W';
  const topPlayer: Player = otherPlayer(bottomPlayer);

  const renderPlayerCard = (p: Player, compact = false) => {
    const info = getPlayerLabel(p);
    const pStats = p === 'W' ? whiteStats : blackStats;
    const pPhase = p === 'W' ? whitePhase : blackPhase;
    const isActive =
      screen === 'playing' && gameState.currentPlayer === p && gameState.winner === null;
    const thinking = isActive && isAIThinking;

    return (
      <PlayerCard
        player={p}
        name={info.name}
        subtitle={info.subtitle}
        unplaced={pStats.unplaced}
        onBoard={pStats.onBoard}
        captured={pStats.captured}
        isActive={isActive}
        isThinking={thinking}
        isCaptureMode={isActive && gameState.captureMode}
        isFlying={isActive && pPhase === 'FLYING'}
        paletteId={settings.piecePalette}
        shapeId={settings.pieceShape}
        timerRemainingSec={isActive && !thinking ? turnRemaining : null}
        timerTotalSec={settings.turnTimerSec}
        compact={compact}
      />
    );
  };

  const promptMessage = useMemo(() => {
    if (screen === 'puzzle' && activePuzzle) {
      if (puzzleStatus === 'solved') return 'آفرین! چالش با موفقیت حل شد.';
      return activePuzzle.description;
    }
    if (gameState.winner !== null) {
      return gameState.winner === 'DRAW'
        ? 'بازی مساوی شد'
        : settings.mode === 'ai'
          ? gameState.winner === settings.humanSide
            ? 'شما برنده این بازی شدید'
            : 'هوش مصنوعی برنده شد'
          : `${settings.playerNames[gameState.winner]} برنده شد`;
    }
    if (isAITurn) {
      return gameState.captureMode
        ? 'هوش مصنوعی دوز زد و در حال حذف مهره است…'
        : 'هوش مصنوعی در حال بررسی بهترین حرکت…';
    }
    if (gameState.captureMode) {
      return 'دوز ساختید! یکی از مهره‌های مشخص‌شده را حذف کنید';
    }
    if (gameState.phase === 'PLACING') {
      return `یک مهره ${getPlayerColorName(gameState.currentPlayer, settings.piecePalette)} روی تقاطع خالی بگذارید`;
    }
    if (gameState.phase === 'FLYING') {
      return 'مرحله پرواز: مهره‌تان را به هر خانه خالی دلخواه ببرید';
    }
    if (selectedNode !== null) {
      return 'یکی از تقاطع‌های سبز را برای حرکت انتخاب کنید';
    }
    return 'یکی از مهره‌های خود را برای حرکت انتخاب کنید';
  }, [
    screen,
    activePuzzle,
    puzzleStatus,
    gameState,
    isAITurn,
    settings.mode,
    settings.humanSide,
    settings.piecePalette,
    settings.playerNames,
    selectedNode,
  ]);

  const nextPuzzle = useMemo(() => {
    if (!activePuzzle) return null;
    const idx = PUZZLES.findIndex((p) => p.id === activePuzzle.id);
    if (idx < 0 || idx >= PUZZLES.length - 1) return null;
    return PUZZLES[idx + 1];
  }, [activePuzzle]);

  const homeTabs: { id: HomeTab; label: string; icon: React.ReactNode }[] = [
    { id: 'play', label: 'بازی', icon: <Home className="w-5 h-5" /> },
    { id: 'puzzles', label: 'چالش‌ها', icon: <Puzzle className="w-5 h-5" /> },
    { id: 'themes', label: 'تم‌ها', icon: <Palette className="w-5 h-5" /> },
    { id: 'stats', label: 'آمار', icon: <BarChart3 className="w-5 h-5" /> },
  ];

  const renderHomeContent = () => {
    if (homeTab === 'puzzles') {
      return (
        <PuzzlesView
          solvedIds={stats.solvedPuzzleIds}
          onSelectPuzzle={startPuzzle}
        />
      );
    }
    if (homeTab === 'themes') {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1F1B17] dark:text-[#F3EFE7]">
              تم و شخصی‌سازی
            </h2>
            <span className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">
              پیش‌نمایش زنده
            </span>
          </div>
          <div className="lg:max-h-[58dvh] lg:overflow-y-auto pl-0.5">
            <ThemeStudio
              boardTheme={settings.boardTheme}
              piecePalette={settings.piecePalette}
              pieceShape={settings.pieceShape}
              onChangeBoardTheme={(boardTheme) => handleUpdateSettings({ boardTheme })}
              onChangePiecePalette={(piecePalette) => handleUpdateSettings({ piecePalette })}
              onChangePieceShape={(pieceShape) => handleUpdateSettings({ pieceShape })}
              compact
            />
          </div>
        </div>
      );
    }
    if (homeTab === 'stats') {
      return (
        <StatsView
          stats={stats}
          onResetStats={() => setStats(clearStats())}
        />
      );
    }
    return (
      <SetupPanel
        settings={settings}
        stats={stats}
        onUpdateSettings={(patch) => {
          const needsRefresh = patch.boardVariant !== undefined;
          handleUpdateSettings(patch, needsRefresh);
        }}
        onStart={() => startNewGame()}
        onOpenRules={() => setRulesOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />
    );
  };

  return (
    <main className="min-h-dvh w-full bg-[#F2EFE9] text-[#1F1B17] dark:bg-[#141312] dark:text-[#F3EFE7] flex flex-col justify-center pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))] px-3 sm:p-5 lg:p-6 transition-colors duration-200">
      {/* Achievement / Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(0.85rem,env(safe-area-inset-top))] left-1/2 z-[60] max-w-[92vw] sm:max-w-sm w-auto px-4 py-2.5 rounded-2xl bg-[#1E1C1A] text-[#F3EFE7] dark:bg-[#26221D] dark:text-[#F6F1E8] shadow-2xl ring-1 ring-[#D99A3B]/55 flex items-center gap-2.5 animate-toast-enter"
        >
          <Award className="w-4.5 h-4.5 text-[#E5B057] shrink-0" />
          <div className="min-w-0 text-right">
            <div className="text-xs font-bold truncate">{toast.title}</div>
            {toast.subtitle && (
              <div className="text-[11px] opacity-80 truncate">{toast.subtitle}</div>
            )}
          </div>
        </div>
      )}

      <div className="w-full max-w-[1140px] mx-auto flex-1 flex flex-col justify-center">
        {screen === 'title' ? (
          /* Home / Hub — Mobile-First with Live Themed Board Preview + 4 Bottom Tabs */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-4 lg:gap-10 items-center pb-[76px] lg:pb-0">
            {/* Live Board Preview (hidden on mobile Puzzles/Stats tabs so content scrolls cleanly) */}
            <div
              className={`${
                homeTab === 'puzzles' || homeTab === 'stats' ? 'hidden lg:block' : 'block'
              } order-2 lg:order-1 w-full max-w-[330px] sm:max-w-[440px] lg:max-w-[620px] mx-auto`}
            >
              <BoardSVG
                state={gameState}
                boardTheme={settings.boardTheme}
                piecePalette={settings.piecePalette}
                pieceShape={settings.pieceShape}
                showCoordinates={settings.showCoordinates}
                selectedNode={null}
                legalTargets={[]}
                capturableNodes={[]}
                interactive={false}
                isAITurn={false}
                onNodeClick={() => {}}
              />
            </div>

            {/* Right Panel / Mobile Main Card */}
            <div className="order-1 lg:order-2 w-full max-w-[440px] mx-auto lg:mx-0 rounded-2xl bg-[#FAF8F4] dark:bg-[#1B1917] p-4 sm:p-6 ring-1 ring-[#261F18]/10 dark:ring-[#FFF8EC]/8 shadow-lg space-y-4">
              {/* Desktop Tab Bar */}
              <div className="hidden lg:grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#23201D]">
                {homeTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHomeTab(t.id)}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      homeTab === t.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#332E29] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {renderHomeContent()}
            </div>

            {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Navigation) */}
            <nav
              aria-label="منوی اصلی"
              className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F4]/95 dark:bg-[#181614]/95 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/10 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
            >
              <div className="grid grid-cols-4 h-16 max-w-md mx-auto">
                {homeTabs.map((t) => {
                  const active = homeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setHomeTab(t.id);
                        haptics.select();
                      }}
                      className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors min-h-[48px] ${
                        active
                          ? 'text-[#B87C24] dark:text-[#E5B057]'
                          : 'text-[#6B6257] dark:text-[#9A9084]'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        ) : (
          /* Active Play & Puzzle Mode (Zero-Scroll Mobile Stack / Side-by-Side Desktop) */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] gap-2 sm:gap-4 lg:gap-8 items-center lg:items-stretch">
            {/* Mobile Top Header + Opponent Card + Status Prompt */}
            <div className="lg:hidden space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={goHome}
                    aria-label="بازگشت به خانه"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-[#EAE5DC] dark:bg-[#22201D] text-[#1F1B17] dark:text-[#F3EFE7] shrink-0"
                  >
                    <ChevronRight className="w-4.5 h-4.5" />
                  </button>
                  <div className="min-w-0">
                    <h1 className="text-sm sm:text-base font-bold truncate tracking-tight leading-tight">
                      {screen === 'puzzle' && activePuzzle
                        ? activePuzzle.title
                        : 'سه به سه قطار'}
                    </h1>
                  </div>
                </div>
                <span className="text-[11px] tabular-nums text-[#6B6257] dark:text-[#9A9084] shrink-0 whitespace-nowrap">
                  {screen === 'puzzle' && activePuzzle
                    ? `${activePuzzle.difficultyLabel} · ${activePuzzle.variant === 'diagonal' ? 'مورب' : 'کلاسیک'}`
                    : `${getPhaseLabel(gameState.phase)} · حرکت ${toFaDigits(gameState.moveCount)}`}
                </span>
              </div>

              {screen === 'playing' || screen === 'gameover'
                ? renderPlayerCard(topPlayer, true)
                : null}

              <div
                role="status"
                aria-live="polite"
                className={`px-3 py-1.5 rounded-xl text-xs text-center font-medium transition-colors ${
                  screen === 'puzzle' && puzzleStatus === 'solved'
                    ? 'bg-[#2D7A4F]/16 text-[#236B42] dark:bg-[#72C293]/18 dark:text-[#7ED9A4]'
                    : gameState.captureMode && !isAITurn
                      ? 'bg-[#D64B3E]/15 text-[#B42F24] dark:text-[#F48A80]'
                      : 'bg-[#EAE5DC]/80 dark:bg-[#1D1B18] text-[#52493F] dark:text-[#C6BEB2]'
                }`}
              >
                {promptMessage}
              </div>
            </div>

            {/* Primary Interactive Themed Board */}
            <div className="w-full max-w-[min(100%,640px,calc(100dvh-268px))] sm:max-w-[min(100%,640px,calc(100dvh-250px))] lg:max-w-[min(100%,660px,calc(100dvh-48px))] mx-auto flex items-center justify-center">
              <BoardSVG
                state={gameState}
                boardTheme={settings.boardTheme}
                piecePalette={settings.piecePalette}
                pieceShape={settings.pieceShape}
                showCoordinates={settings.showCoordinates}
                selectedNode={selectedNode}
                legalTargets={legalTargets}
                capturableNodes={capturableNodes}
                hintMove={hintMove}
                interactive={screen === 'playing' || screen === 'puzzle'}
                isAITurn={isAITurn}
                onNodeClick={handleNodeClick}
              />
            </div>

            {/* Mobile Bottom Card + Thumb-Zone Action Toolbar */}
            <div className="lg:hidden space-y-1.5">
              {screen === 'playing' || screen === 'gameover'
                ? renderPlayerCard(bottomPlayer, true)
                : null}

              {screen === 'puzzle' && activePuzzle ? (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {puzzleStatus === 'solved' && nextPuzzle ? (
                    <button
                      type="button"
                      onClick={() => startPuzzle(nextPuzzle)}
                      className="col-span-2 py-3 rounded-xl bg-[#2D7A4F] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>چالش بعدی</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleHint}
                      className="col-span-2 py-3 rounded-xl bg-[#B87C24] text-[#FFFBF4] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Lightbulb className="w-4 h-4" />
                      <span>راهنما</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      goHome();
                      setHomeTab('puzzles');
                    }}
                    className="py-3 rounded-xl bg-[#EAE5DC] dark:bg-[#22201D] text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7]"
                  >
                    فهرست
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-6 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => startNewGame()}
                    aria-label="بازی جدید"
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                  >
                    <RotateCcw className="w-4.5 h-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    aria-label="واگرد حرکت"
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] disabled:opacity-40 transition-colors"
                  >
                    <Undo2 className="w-4.5 h-4.5 scale-x-[-1]" />
                  </button>
                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={isAITurn || isHintLoading || hintsLeft <= 0 || gameState.winner !== null}
                    aria-label={`راهنما (${toFaDigits(hintsLeft)} باقی‌مانده)`}
                    className="relative min-h-[44px] flex items-center justify-center rounded-xl bg-[#D99A3B]/18 hover:bg-[#D99A3B]/28 text-[#9A681C] dark:text-[#F0BA5A] disabled:opacity-40 transition-colors"
                  >
                    <Lightbulb className={`w-4.5 h-4.5 ${isHintLoading ? 'animate-pulse' : ''}`} />
                    <span className="absolute top-1 left-1.5 text-[9px] font-bold tabular-nums leading-none">
                      {toFaDigits(hintsLeft)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemesOpen(true)}
                    aria-label="تم و ظاهر"
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                  >
                    <Palette className="w-4.5 h-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    aria-label="قوانین بازی"
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                  >
                    <BookOpen className="w-4.5 h-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="تنظیمات"
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                  >
                    <Settings2 className="w-4.5 h-4.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Unified Side HUD & Controls Dock */}
            <aside className="hidden lg:flex flex-col justify-between gap-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#191715] p-5 ring-1 ring-[#261F18]/10 dark:ring-[#FFF8EC]/8 shadow-lg max-h-[660px] text-right">
              <div className="space-y-4 flex flex-col min-h-0 flex-1">
                {/* Dock Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={goHome}
                      aria-label="بازگشت به خانه"
                      className="mt-0.5 p-2 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#24211E] dark:hover:bg-[#2F2B27] text-[#1F1B17] dark:text-[#F3EFE7] shrink-0 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h1 className="text-xl font-bold tracking-tight leading-tight text-[#1F1B17] dark:text-[#F3EFE7] truncate">
                        {screen === 'puzzle' && activePuzzle
                          ? activePuzzle.title
                          : 'سه به سه قطار'}
                      </h1>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B6257] dark:text-[#9A9084] tabular-nums">
                        <span>
                          {screen === 'puzzle' && activePuzzle
                            ? activePuzzle.difficultyLabel
                            : `مرحله ${getPhaseLabel(gameState.phase)}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {gameState.boardVariant === 'diagonal' ? 'مورب' : 'کلاسیک'}
                        </span>
                        {screen !== 'puzzle' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>حرکت {toFaDigits(gameState.moveCount)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setThemesOpen(true)}
                      aria-label="تم و ظاهر"
                      className="p-2 rounded-lg text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
                    >
                      <Palette className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSettings({ soundEnabled: !settings.soundEnabled })
                      }
                      aria-label={settings.soundEnabled ? 'قطع صدا' : 'وصل صدا'}
                      className="p-2 rounded-lg text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
                    >
                      {settings.soundEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSettings({
                          theme: settings.theme === 'dark' ? 'light' : 'dark',
                        })
                      }
                      aria-label={
                        settings.theme === 'dark'
                          ? 'تغییر به پوسته روشن'
                          : 'تغییر به پوسته تیره'
                      }
                      className="p-2 rounded-lg text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
                    >
                      {settings.theme === 'dark' ? (
                        <Sun className="w-4 h-4" />
                      ) : (
                        <Moon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Prompt */}
                <div
                  role="status"
                  aria-live="polite"
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-medium leading-snug transition-colors ${
                    screen === 'puzzle' && puzzleStatus === 'solved'
                      ? 'bg-[#2D7A4F]/16 text-[#236B42] dark:text-[#7ED9A4]'
                      : gameState.captureMode && !isAITurn
                        ? 'bg-[#D64B3E]/14 text-[#B42F24] ring-1 ring-[#D64B3E]/40 dark:bg-[#D64B3E]/18 dark:text-[#F48A80]'
                        : 'bg-[#EFEBE2] text-[#4E453B] dark:bg-[#24211E] dark:text-[#CFC7BB]'
                  }`}
                >
                  {promptMessage}
                </div>

                {screen !== 'puzzle' && (
                  <>
                    <div className="space-y-2.5">
                      {renderPlayerCard(topPlayer)}
                      {renderPlayerCard(bottomPlayer)}
                    </div>

                    {settings.mode === 'ai' && (
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#22201D]">
                        {(['easy', 'medium', 'hard', 'impossible'] as Difficulty[]).map(
                          (diff) => (
                            <button
                              key={diff}
                              type="button"
                              onClick={() => handleUpdateSettings({ difficulty: diff })}
                              className={`py-1.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                                settings.difficulty === diff
                                  ? diff === 'impossible'
                                    ? 'bg-[#9E2E24] text-[#FFF8F6] shadow-sm'
                                    : 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#332E29] dark:text-[#F3EFE7]'
                                  : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                              }`}
                            >
                              {getDifficultyLabel(diff)}
                            </button>
                          )
                        )}
                      </div>
                    )}

                    <MoveHistory history={gameState.moveHistory} />
                  </>
                )}

                {screen === 'puzzle' && activePuzzle && (
                  <div className="space-y-3 pt-2">
                    <p className="text-xs text-[#6B6257] dark:text-[#A79E92] leading-relaxed">
                      نکته: {activePuzzle.hintText}
                    </p>
                    {puzzleStatus === 'solved' && nextPuzzle && (
                      <button
                        type="button"
                        onClick={() => startPuzzle(nextPuzzle)}
                        className="w-full py-3 rounded-xl bg-[#2D7A4F] hover:bg-[#236B42] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>چالش بعدی</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Action Controls Footer */}
              <div className="space-y-2 pt-2 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8">
                {screen === 'puzzle' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleHint}
                      className="py-2.5 px-3 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>راهنما</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        goHome();
                        setHomeTab('puzzles');
                      }}
                      className="py-2.5 px-3 rounded-xl bg-[#EAE5DC] dark:bg-[#25221E] text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7]"
                    >
                      فهرست چالش‌ها
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => startNewGame()}
                        className="py-2.5 px-2.5 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>جدید</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={!canUndo}
                        className="py-2.5 px-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#25221E] dark:hover:bg-[#302B26] text-[#1F1B17] dark:text-[#F3EFE7] text-xs font-medium flex items-center justify-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        <Undo2 className="w-3.5 h-3.5 scale-x-[-1]" />
                        <span>واگرد</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleHint}
                        disabled={isAITurn || isHintLoading || hintsLeft <= 0 || gameState.winner !== null}
                        className="py-2.5 px-2.5 rounded-xl bg-[#D99A3B]/18 hover:bg-[#D99A3B]/28 text-[#9A681C] dark:text-[#F0BA5A] text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>راهنما ({toFaDigits(hintsLeft)})</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRulesOpen(true)}
                        className="py-2 px-3 rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/7 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/7 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>قوانین</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="py-2 px-3 rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/7 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/7 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span>تنظیمات</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Modals */}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        stats={stats}
        onUpdateSettings={handleUpdateSettings}
        onOpenThemes={() => setThemesOpen(true)}
        onResetStats={() => setStats(clearStats())}
        onClose={() => setSettingsOpen(false)}
      />
      <ThemeModal
        open={themesOpen}
        boardTheme={settings.boardTheme}
        piecePalette={settings.piecePalette}
        pieceShape={settings.pieceShape}
        onChangeBoardTheme={(boardTheme) => handleUpdateSettings({ boardTheme })}
        onChangePiecePalette={(piecePalette) => handleUpdateSettings({ piecePalette })}
        onChangePieceShape={(pieceShape) => handleUpdateSettings({ pieceShape })}
        onClose={() => setThemesOpen(false)}
      />
      <GameOverModal
        open={screen === 'gameover' && !gameOverDismissed}
        state={gameState}
        settings={settings}
        streak={stats.currentStreak}
        onPlayAgain={() => startNewGame()}
        onInspectBoard={() => setGameOverDismissed(true)}
        onGoHome={goHome}
      />
      <OfflineIndicator />
    </main>
  );
}
