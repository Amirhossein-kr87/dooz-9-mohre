import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Moon,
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
import { RulesModal } from './components/RulesModal';
import { SetupPanel } from './components/SetupPanel';
import { SettingsModal } from './components/SettingsModal';
import { computeBestMove } from './game/aiEngine';
import {
  applyMove,
  createInitialState,
  getCapturableNodes,
  getLegalTargetsForNode,
  getPlayerPhase,
  getPlayerStats,
  otherPlayer,
  resolveUndoState,
} from './game/gameEngine';
import { soundEngine } from './game/soundEngine';
import {
  clearStats,
  loadSettings,
  loadStats,
  recordMatchResult,
  saveSettings,
} from './game/storage';
import {
  AISearchResult,
  Difficulty,
  GameSettings,
  GameState,
  MatchStats,
  MoveAction,
  Player,
} from './game/types';
import { getPlayerColorName, toFaDigits } from './utils/fa';

type ScreenMode = 'title' | 'playing' | 'gameover';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function getPhaseLabel(phase: GameState['phase']): string {
  if (phase === 'PLACING') return 'چیدمان';
  if (phase === 'FLYING') return 'پرواز';
  return 'حرکت';
}

function getDifficultyLabel(difficulty: Difficulty): string {
  if (difficulty === 'easy') return 'آسان';
  if (difficulty === 'medium') return 'متوسط';
  return 'سخت';
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<MatchStats>(() => loadStats());
  const [screen, setScreen] = useState<ScreenMode>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialState(loadSettings())
  );
  const [historySnapshots, setHistorySnapshots] = useState<GameState[]>([]);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gameOverDismissed, setGameOverDismissed] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const workerReqIdRef = useRef(0);
  const pendingTimerRef = useRef<number | null>(null);
  const recordedMatchStartRef = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Keep DOM state attributes & theme synced
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = 'fa';
    document.documentElement.dir = 'rtl';
    soundEngine.setEnabled(settings.soundEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Cancel any in-flight AI work cleanly
  const cancelPendingAI = useCallback(() => {
    workerReqIdRef.current += 1;
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setIsAIThinking(false);
  }, []);

  // Initialize Web Worker for non-blocking offline AI search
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
      worker?.terminate();
      workerRef.current = null;
    };
  }, [cancelPendingAI]);

  const playMoveAudio = useCallback((action: MoveAction, next: GameState) => {
    if (next.winner !== null) {
      if (next.winner === 'DRAW') {
        soundEngine.playDraw();
      } else if (
        settingsRef.current.mode === 'ai' &&
        next.winner !== settingsRef.current.humanSide
      ) {
        soundEngine.playDefeat();
      } else {
        soundEngine.playWin();
      }
      return;
    }
    if (action.type === 'CAPTURE') {
      soundEngine.playCapture();
    } else if (next.captureMode) {
      soundEngine.playMill();
    } else if (action.type === 'PLACE') {
      soundEngine.playPlace();
    } else {
      soundEngine.playSlide();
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
      playMoveAudio(action, next);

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
          setStats((curr) =>
            recordMatchResult(curr, settingsRef.current.difficulty, outcome)
          );
        }
      }
    },
    [playMoveAudio]
  );

  const startNewGame = useCallback(
    (override?: Partial<GameSettings>) => {
      soundEngine.unlock();
      cancelPendingAI();
      const merged = override ? { ...settingsRef.current, ...override } : settingsRef.current;
      const fresh = createInitialState(merged);
      setGameState(fresh);
      setHistorySnapshots([]);
      setSelectedNode(null);
      setGameOverDismissed(false);
      recordedMatchStartRef.current = null;
      setScreen('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [cancelPendingAI]
  );

  // Title screen Enter/Space handshake
  useEffect(() => {
    if (screen !== 'title' || rulesOpen || settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, rulesOpen, settingsOpen, startNewGame]);

  const isAITurn =
    screen === 'playing' &&
    settings.mode === 'ai' &&
    gameState.winner === null &&
    gameState.currentPlayer !== settings.humanSide;

  // Trigger AI move automatically whenever it's the AI's turn
  useEffect(() => {
    if (!isAITurn) return;

    const reqId = ++workerReqIdRef.current;
    const snapshot = gameState;
    const difficulty = settings.difficulty;
    const minDelay =
      difficulty === 'easy' ? 380 : difficulty === 'medium' ? 460 : 520;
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
          const result = computeBestMove(snapshot, difficulty, 1300);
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
        state: snapshot,
        difficulty,
        timeLimitMs: difficulty === 'hard' ? 1400 : 1200,
      });

      return () => {
        worker.removeEventListener('message', onMessage);
      };
    } else {
      runFallback();
    }
  }, [isAITurn, gameState, settings.difficulty, commitMove]);

  const canUndo = useMemo(() => {
    if (historySnapshots.length === 0) return false;
    if (settings.mode === 'pvp') return true;
    return historySnapshots.some((s) => s.currentPlayer === settings.humanSide);
  }, [historySnapshots, settings.mode, settings.humanSide]);

  const handleUndo = useCallback(() => {
    if (screen === 'title' || !canUndo) return;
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
    setGameOverDismissed(false);
    setScreen('playing');
    soundEngine.playUndo();
  }, [screen, canUndo, historySnapshots, settings.mode, settings.humanSide, cancelPendingAI]);

  // Keyboard shortcuts during gameplay
  useEffect(() => {
    if (screen === 'title' || rulesOpen || settingsOpen) return;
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
  }, [screen, rulesOpen, settingsOpen, handleUndo, selectedNode]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>, restartRequired = false) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.soundEnabled !== undefined) {
          soundEngine.setEnabled(patch.soundEnabled);
        }
        if (restartRequired) {
          return next;
        }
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
        } else {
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
    if (screen !== 'playing' || isAITurn || !gameState.captureMode || gameState.winner !== null) {
      return [];
    }
    return getCapturableNodes(
      gameState.board,
      otherPlayer(gameState.currentPlayer),
      gameState.boardVariant
    );
  }, [screen, isAITurn, gameState]);

  const legalTargets = useMemo(() => {
    if (screen !== 'playing' || isAITurn || gameState.winner !== null || gameState.captureMode) {
      return [];
    }
    if (selectedNode === null) return [];
    return getLegalTargetsForNode(gameState, selectedNode);
  }, [screen, isAITurn, gameState, selectedNode]);

  const handleNodeClick = useCallback(
    (nodeId: number) => {
      if (screen !== 'playing' || isAITurn || gameState.winner !== null) return;
      soundEngine.unlock();

      const player = gameState.currentPlayer;

      if (gameState.captureMode) {
        if (capturableNodes.includes(nodeId)) {
          commitMove(
            gameState,
            { type: 'CAPTURE', from: null, to: nodeId, player },
            true
          );
        }
        return;
      }

      if (gameState.unplaced[player] > 0) {
        if (gameState.board[nodeId] === null) {
          commitMove(
            gameState,
            { type: 'PLACE', from: null, to: nodeId, player },
            true
          );
        }
        return;
      }

      if (gameState.board[nodeId] === player) {
        if (selectedNode === nodeId) {
          setSelectedNode(null);
        } else {
          setSelectedNode(nodeId);
          soundEngine.playSelect();
        }
        return;
      }

      if (selectedNode !== null && legalTargets.includes(nodeId)) {
        commitMove(
          gameState,
          { type: 'MOVE', from: selectedNode, to: nodeId, player },
          true
        );
      }
    },
    [screen, isAITurn, gameState, capturableNodes, selectedNode, legalTargets, commitMove]
  );

  // Player display metadata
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
    if (settings.mode === 'pvp') {
      return p === 'W'
        ? { name: 'عاجی', subtitle: 'بازیکن اول' }
        : { name: 'تیره', subtitle: 'بازیکن دوم' };
    }
    const isHuman = p === settings.humanSide;
    return {
      name: isHuman ? 'شما' : 'هوش مصنوعی',
      subtitle: `${getPlayerColorName(p)} · ${
        isHuman ? 'بازیکن' : getDifficultyLabel(settings.difficulty)
      }`,
    };
  };

  const bottomPlayer: Player =
    settings.mode === 'ai' ? settings.humanSide : 'W';
  const topPlayer: Player = otherPlayer(bottomPlayer);

  const renderPlayerCard = (p: Player, compact = false) => {
    const info = getPlayerLabel(p);
    const pStats = p === 'W' ? whiteStats : blackStats;
    const pPhase = p === 'W' ? whitePhase : blackPhase;
    const isActive = screen === 'playing' && gameState.currentPlayer === p && gameState.winner === null;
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
        compact={compact}
      />
    );
  };

  const promptMessage = useMemo(() => {
    if (gameState.winner !== null) {
      return gameState.winner === 'DRAW'
        ? 'بازی مساوی شد'
        : settings.mode === 'ai'
          ? gameState.winner === settings.humanSide
            ? 'شما برنده این بازی شدید'
            : 'هوش مصنوعی برنده شد'
          : `مهره ${getPlayerColorName(gameState.winner)} برنده شد`;
    }
    if (isAITurn) {
      return gameState.captureMode
        ? 'هوش مصنوعی دوز زد و در حال انتخاب یک مهره برای حذف است…'
        : 'هوش مصنوعی در حال بررسی حرکت بعدی است…';
    }
    if (gameState.captureMode) {
      return 'دوز ساختید! یکی از مهره‌های مشخص‌شده حریف را حذف کنید';
    }
    if (gameState.phase === 'PLACING') {
      return `یک مهره ${getPlayerColorName(gameState.currentPlayer)} روی یکی از تقاطع‌های خالی بگذارید`;
    }
    if (gameState.phase === 'FLYING') {
      return 'مرحله پرواز: یکی از مهره‌هایتان را به هر خانه خالی دلخواه ببرید';
    }
    if (selectedNode !== null) {
      return 'یکی از تقاطع‌های مجاور مشخص‌شده را برای حرکت انتخاب کنید';
    }
    return 'یکی از مهره‌های خود را برای جابه‌جایی انتخاب کنید';
  }, [gameState, isAITurn, settings.mode, settings.humanSide, selectedNode]);

  return (
    <main className="min-h-dvh w-full bg-[#F2EFE9] text-[#1F1B17] dark:bg-[#141312] dark:text-[#F3EFE7] flex items-center justify-center pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))] px-3 sm:p-5 lg:p-6 transition-colors duration-200">
      <div className="w-full max-w-[1140px] mx-auto">
        {screen === 'title' ? (
          /* Title / Pre-Match Centerpiece Layout */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 lg:gap-10 items-center">
            <div className="order-2 lg:order-1 w-full max-w-[540px] lg:max-w-[640px] mx-auto">
              <BoardSVG
                state={gameState}
                theme={settings.theme}
                showCoordinates={settings.showCoordinates}
                selectedNode={null}
                legalTargets={[]}
                capturableNodes={[]}
                interactive={false}
                isAITurn={false}
                onNodeClick={() => {}}
              />
            </div>
            <div className="order-1 lg:order-2 w-full max-w-[420px] mx-auto lg:mx-0 rounded-2xl bg-[#FAF8F4] dark:bg-[#1B1917] p-5 sm:p-7 ring-1 ring-[#261F18]/10 dark:ring-[#FFF8EC]/8 shadow-lg">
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
            </div>
          </div>
        ) : (
          /* Active Play Layout (Desktop Side-by-Side / Android Zero-Scroll Compact Stack) */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-2 sm:gap-5 lg:gap-8 items-center lg:items-stretch">
            {/* Mobile Top Bar */}
            <div className="lg:hidden space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="text-base sm:text-lg font-bold truncate tracking-tight">
                    دوز ۹ مهره‌ای
                  </h1>
                  <span className="text-xs text-[#6B6257] dark:text-[#9A9084] whitespace-nowrap">
                    · {getPhaseLabel(gameState.phase)}
                  </span>
                </div>
                <span className="text-xs tabular-nums text-[#6B6257] dark:text-[#9A9084] shrink-0">
                  حرکت {toFaDigits(gameState.moveCount)}
                </span>
              </div>
              {renderPlayerCard(topPlayer, true)}
              <div
                role="status"
                aria-live="polite"
                className={`px-3 py-1 rounded-lg text-xs text-center font-medium transition-colors ${
                  gameState.captureMode && !isAITurn
                    ? 'bg-[#D64B3E]/15 text-[#B42F24] dark:text-[#F48A80]'
                    : 'bg-[#EAE5DC]/75 dark:bg-[#1D1B18] text-[#52493F] dark:text-[#C6BEB2]'
                }`}
              >
                {promptMessage}
              </div>
            </div>

            {/* Primary Walnut/Oak Interactive Board */}
            <div className="w-full max-w-[min(100%,640px,calc(100dvh-268px))] sm:max-w-[min(100%,640px,calc(100dvh-250px))] lg:max-w-[min(100%,660px,calc(100dvh-48px))] mx-auto flex items-center justify-center">
              <BoardSVG
                state={gameState}
                theme={settings.theme}
                showCoordinates={settings.showCoordinates}
                selectedNode={selectedNode}
                legalTargets={legalTargets}
                capturableNodes={capturableNodes}
                interactive={screen === 'playing'}
                isAITurn={isAITurn}
                onNodeClick={handleNodeClick}
              />
            </div>

            {/* Mobile Bottom Player Card + Action Toolbar */}
            <div className="lg:hidden space-y-1.5">
              {renderPlayerCard(bottomPlayer, true)}
              <div className="grid grid-cols-6 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  aria-label="بازی جدید"
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  aria-label="واگرد حرکت"
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] disabled:opacity-40 transition-colors"
                >
                  <Undo2 className="w-4 h-4 scale-x-[-1]" />
                </button>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  aria-label="قوانین بازی"
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="تنظیمات"
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                >
                  <Settings2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateSettings({ soundEnabled: !settings.soundEnabled })
                  }
                  aria-label={settings.soundEnabled ? 'قطع صدا' : 'وصل صدا'}
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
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
                  className="flex items-center justify-center py-2.5 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#22201D] dark:hover:bg-[#2C2925] text-[#1F1B17] dark:text-[#F3EFE7] transition-colors"
                >
                  {settings.theme === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Desktop Unified Side HUD & Controls Dock */}
            <aside className="hidden lg:flex flex-col justify-between gap-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#191715] p-5 ring-1 ring-[#261F18]/10 dark:ring-[#FFF8EC]/8 shadow-lg max-h-[660px] text-right">
              <div className="space-y-4 flex flex-col min-h-0 flex-1">
                {/* Compact Header inside Dock */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight leading-tight text-[#1F1B17] dark:text-[#F3EFE7]">
                      دوز ۹ مهره‌ای
                    </h1>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B6257] dark:text-[#9A9084] tabular-nums">
                      <span>مرحله {getPhaseLabel(gameState.phase)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {gameState.boardVariant === 'diagonal' ? 'مورب' : 'کلاسیک'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>حرکت {toFaDigits(gameState.moveCount)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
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

                {/* Live Turn / Capture Prompt */}
                <div
                  role="status"
                  aria-live="polite"
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-medium leading-snug transition-colors ${
                    gameState.captureMode && !isAITurn
                      ? 'bg-[#D64B3E]/14 text-[#B42F24] ring-1 ring-[#D64B3E]/40 dark:bg-[#D64B3E]/18 dark:text-[#F48A80]'
                      : 'bg-[#EFEBE2] text-[#4E453B] dark:bg-[#24211E] dark:text-[#CFC7BB]'
                  }`}
                >
                  {promptMessage}
                </div>

                {/* Player Status Cards */}
                <div className="space-y-2.5">
                  {renderPlayerCard(topPlayer)}
                  {renderPlayerCard(bottomPlayer)}
                </div>

                {/* Quick Difficulty Selector when vs AI */}
                {settings.mode === 'ai' && (
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#22201D]">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => handleUpdateSettings({ difficulty: diff })}
                        className={`py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          settings.difficulty === diff
                            ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#332E29] dark:text-[#F3EFE7]'
                            : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                        }`}
                      >
                        {getDifficultyLabel(diff)}
                      </button>
                    ))}
                  </div>
                )}

                {/* Move History */}
                <MoveHistory history={gameState.moveHistory} />
              </div>

              {/* Action Controls Footer */}
              <div className="space-y-2 pt-2 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startNewGame()}
                    className="py-2.5 px-3 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>بازی جدید</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className="py-2.5 px-3 rounded-xl bg-[#EAE5DC] hover:bg-[#DFD9CE] dark:bg-[#25221E] dark:hover:bg-[#302B26] text-[#1F1B17] dark:text-[#F3EFE7] text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5 scale-x-[-1]" />
                    <span>واگرد</span>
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
        onResetStats={() => setStats(clearStats())}
        onClose={() => setSettingsOpen(false)}
      />
      <GameOverModal
        open={screen === 'gameover' && !gameOverDismissed}
        state={gameState}
        settings={settings}
        onPlayAgain={() => startNewGame()}
        onInspectBoard={() => setGameOverDismissed(true)}
      />
      <OfflineIndicator />
    </main>
  );
}
