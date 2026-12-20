import {
  getAdjacency,
  getMills,
  getMillsByNode,
  getPositionSignature,
  NODES,
} from './board';
import {
  BOARD_SIZE,
  BoardVariant,
  GameSettings,
  GameState,
  MAX_PLIES_WITHOUT_CAPTURE,
  MoveAction,
  MoveRecord,
  Phase,
  PIECES_PER_PLAYER,
  Player,
  PlayerStats,
} from './types';

export function otherPlayer(player: Player): Player {
  return player === 'W' ? 'B' : 'W';
}

export function countPiecesOnBoard(
  board: readonly (Player | null)[],
  player: Player
): number {
  let count = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] === player) count++;
  }
  return count;
}

export function createInitialState(
  settings: Pick<
    GameSettings,
    'flyingEnabled' | 'boardVariant' | 'draw50Enabled' | 'repetitionDrawEnabled'
  >,
  now = Date.now()
): GameState {
  const board: (Player | null)[] = Array(BOARD_SIZE).fill(null);
  const pieceIds: (string | null)[] = Array(BOARD_SIZE).fill(null);
  const sig = getPositionSignature(board, 'W', false, PIECES_PER_PLAYER, PIECES_PER_PLAYER);

  return {
    board,
    pieceIds,
    currentPlayer: 'W',
    unplaced: { W: PIECES_PER_PLAYER, B: PIECES_PER_PLAYER },
    captured: { W: 0, B: 0 },
    millsFormed: { W: 0, B: 0 },
    phase: 'PLACING',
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
    startedAt: now,
    finishedAt: null,
    flyingEnabled: settings.flyingEnabled,
    boardVariant: settings.boardVariant,
    draw50Enabled: settings.draw50Enabled,
    repetitionDrawEnabled: settings.repetitionDrawEnabled,
  };
}

export function getPlayerPhase(
  board: readonly (Player | null)[],
  unplacedCount: number,
  player: Player,
  flyingEnabled: boolean
): Phase {
  if (unplacedCount > 0) return 'PLACING';
  if (flyingEnabled && countPiecesOnBoard(board, player) === 3) {
    return 'FLYING';
  }
  return 'MOVING';
}

export function getFormedMillsAt(
  board: readonly (Player | null)[],
  node: number,
  player: Player,
  variant: BoardVariant
): number[][] {
  const mills = getMillsByNode(variant)[node];
  const formed: number[][] = [];
  for (const mill of mills) {
    if (
      board[mill[0]] === player &&
      board[mill[1]] === player &&
      board[mill[2]] === player
    ) {
      formed.push([mill[0], mill[1], mill[2]]);
    }
  }
  return formed;
}

export function isPartOfMill(
  board: readonly (Player | null)[],
  node: number,
  player: Player,
  variant: BoardVariant
): boolean {
  const mills = getMillsByNode(variant)[node];
  for (const [a, b, c] of mills) {
    if (board[a] === player && board[b] === player && board[c] === player) {
      return true;
    }
  }
  return false;
}

export function getAllActiveMills(
  board: readonly (Player | null)[],
  variant: BoardVariant
): { nodes: [number, number, number]; player: Player }[] {
  const result: { nodes: [number, number, number]; player: Player }[] = [];
  const mills = getMills(variant);
  for (const mill of mills) {
    const p = board[mill[0]];
    if (p !== null && board[mill[1]] === p && board[mill[2]] === p) {
      result.push({ nodes: [mill[0], mill[1], mill[2]], player: p });
    }
  }
  return result;
}

/**
 * Returns opponent pieces that may legally be captured.
 * Pieces currently in a mill are protected UNLESS every opponent piece on the board is in a mill.
 */
export function getCapturableNodes(
  board: readonly (Player | null)[],
  opponent: Player,
  variant: BoardVariant
): number[] {
  const allOpponentNodes: number[] = [];
  const nonMillNodes: number[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] === opponent) {
      allOpponentNodes.push(i);
      if (!isPartOfMill(board, i, opponent, variant)) {
        nonMillNodes.push(i);
      }
    }
  }
  return nonMillNodes.length > 0 ? nonMillNodes : allOpponentNodes;
}

export function getLegalTargetsForNode(
  state: GameState,
  fromNode: number
): number[] {
  if (state.winner !== null || state.captureMode) return [];
  const player = state.currentPlayer;
  if (state.unplaced[player] > 0) return [];
  if (state.board[fromNode] !== player) return [];

  const phase = getPlayerPhase(
    state.board,
    state.unplaced[player],
    player,
    state.flyingEnabled
  );

  if (phase === 'FLYING') {
    const targets: number[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (state.board[i] === null) targets.push(i);
    }
    return targets;
  }

  const adj = getAdjacency(state.boardVariant)[fromNode];
  const targets: number[] = [];
  for (const n of adj) {
    if (state.board[n] === null) targets.push(n);
  }
  return targets;
}

export function hasAnyLegalMove(
  board: readonly (Player | null)[],
  unplacedCount: number,
  player: Player,
  flyingEnabled: boolean,
  variant: BoardVariant
): boolean {
  if (unplacedCount > 0) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (board[i] === null) return true;
    }
    return false;
  }

  const onBoard = countPiecesOnBoard(board, player);
  if (onBoard < 3) return false;

  if (flyingEnabled && onBoard === 3) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (board[i] === null) return true;
    }
    return false;
  }

  const adj = getAdjacency(variant);
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] !== player) continue;
    const neighbors = adj[i];
    for (let j = 0; j < neighbors.length; j++) {
      if (board[neighbors[j]] === null) return true;
    }
  }
  return false;
}

export function getLegalMoves(state: GameState): MoveAction[] {
  if (state.winner !== null) return [];
  const player = state.currentPlayer;
  const moves: MoveAction[] = [];

  if (state.captureMode) {
    const targets = getCapturableNodes(
      state.board,
      otherPlayer(player),
      state.boardVariant
    );
    for (const to of targets) {
      moves.push({ type: 'CAPTURE', from: null, to, player });
    }
    return moves;
  }

  if (state.unplaced[player] > 0) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (state.board[i] === null) {
        moves.push({ type: 'PLACE', from: null, to: i, player });
      }
    }
    return moves;
  }

  const phase = getPlayerPhase(state.board, 0, player, state.flyingEnabled);
  if (phase === 'FLYING') {
    const empties: number[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (state.board[i] === null) empties.push(i);
    }
    for (let from = 0; from < BOARD_SIZE; from++) {
      if (state.board[from] !== player) continue;
      for (const to of empties) {
        moves.push({ type: 'MOVE', from, to, player });
      }
    }
    return moves;
  }

  const adj = getAdjacency(state.boardVariant);
  for (let from = 0; from < BOARD_SIZE; from++) {
    if (state.board[from] !== player) continue;
    for (const to of adj[from]) {
      if (state.board[to] === null) {
        moves.push({ type: 'MOVE', from, to, player });
      }
    }
  }
  return moves;
}

export function getPlayerStats(state: GameState, player: Player): PlayerStats {
  return {
    unplaced: state.unplaced[player],
    onBoard: countPiecesOnBoard(state.board, player),
    captured: state.captured[player],
    millsFormed: state.millsFormed[player],
  };
}

function buildMoveNotation(
  action: MoveAction,
  formedMill: boolean,
  phase: Phase
): string {
  const toLabel = NODES[action.to].label;
  if (action.type === 'PLACE') {
    return formedMill ? `${toLabel} (دوز!)` : toLabel;
  }
  if (action.type === 'CAPTURE') {
    return `×${toLabel}`;
  }
  const fromLabel = action.from !== null ? NODES[action.from].label : '?';
  const sep = phase === 'FLYING' ? '⇢' : '–';
  return formedMill ? `${fromLabel}${sep}${toLabel} (دوز!)` : `${fromLabel}${sep}${toLabel}`;
}

export function isActionLegal(state: GameState, action: MoveAction): boolean {
  if (state.winner !== null) return false;
  if (action.player !== state.currentPlayer) return false;
  const legal = getLegalMoves(state);
  return legal.some(
    (m) => m.type === action.type && m.from === action.from && m.to === action.to
  );
}

/**
 * Pure deterministic state transition. Returns the next immutable GameState.
 * Throws if an illegal action is passed.
 */
export function applyMove(state: GameState, action: MoveAction, now = Date.now()): GameState {
  if (!isActionLegal(state, action)) {
    throw new Error(
      `Illegal move: ${action.player} ${action.type} ${action.from ?? ''}->${action.to}`
    );
  }

  const board = state.board.slice();
  const pieceIds = state.pieceIds.slice();
  const unplaced: Record<Player, number> = { ...state.unplaced };
  const captured: Record<Player, number> = { ...state.captured };
  const millsFormed: Record<Player, number> = { ...state.millsFormed };
  const positionCounts: Record<string, number> = { ...state.positionCounts };

  const player = action.player;
  const opponent = otherPlayer(player);
  const currentPhase = getPlayerPhase(
    state.board,
    state.unplaced[player],
    player,
    state.flyingEnabled
  );

  let nextPlayer = player;
  let captureMode = false;
  let formedMills: number[][] = [];
  let winner: Player | 'DRAW' | null = null;
  let winReason: GameState['winReason'] = null;
  let pliesSinceCapture = state.pliesSinceCapture;
  let lastActionMove = state.lastActionMove;

  if (action.type === 'PLACE') {
    const placedIdx = PIECES_PER_PLAYER - unplaced[player];
    board[action.to] = player;
    pieceIds[action.to] = `${player}${placedIdx}`;
    unplaced[player] -= 1;
    lastActionMove = { type: 'PLACE', from: null, to: action.to, player };

    formedMills = getFormedMillsAt(board, action.to, player, state.boardVariant);
    if (formedMills.length > 0) {
      millsFormed[player] += 1;
      captureMode = true;
      // Same player remains active to perform the capture before turn passes
      nextPlayer = player;
    } else {
      nextPlayer = opponent;
    }
    pliesSinceCapture = 0;
  } else if (action.type === 'MOVE' && action.from !== null) {
    const movingId = pieceIds[action.from];
    board[action.from] = null;
    pieceIds[action.from] = null;
    board[action.to] = player;
    pieceIds[action.to] = movingId;
    lastActionMove = { type: 'MOVE', from: action.from, to: action.to, player };

    formedMills = getFormedMillsAt(board, action.to, player, state.boardVariant);
    if (formedMills.length > 0) {
      millsFormed[player] += 1;
      captureMode = true;
      nextPlayer = player;
    } else {
      nextPlayer = opponent;
    }
    pliesSinceCapture += 1;
  } else if (action.type === 'CAPTURE') {
    board[action.to] = null;
    pieceIds[action.to] = null;
    captured[player] += 1;
    captureMode = false;
    nextPlayer = opponent;
    pliesSinceCapture = 0;
    formedMills = [];
  }

  const record: MoveRecord = {
    index: state.moveHistory.length + 1,
    player,
    type: action.type,
    fromLabel: action.from !== null ? NODES[action.from].label : null,
    toLabel: NODES[action.to].label,
    formedMill: formedMills.length > 0,
    phase: currentPhase,
    notation: buildMoveNotation(action, formedMills.length > 0, currentPhase),
  };

  // Evaluate terminal win/draw conditions only once the turn completes (not mid-capture)
  if (!captureMode) {
    const nextUnplaced = unplaced[nextPlayer];
    const bothPlaced = unplaced.W === 0 && unplaced.B === 0;
    const nextOnBoard = countPiecesOnBoard(board, nextPlayer);

    if (bothPlaced && nextOnBoard < 3) {
      winner = player;
      winReason = 'PIECES';
    } else if (
      nextUnplaced === 0 &&
      !hasAnyLegalMove(
        board,
        0,
        nextPlayer,
        state.flyingEnabled,
        state.boardVariant
      )
    ) {
      winner = player;
      winReason = 'BLOCKED';
    } else if (bothPlaced && state.draw50Enabled && pliesSinceCapture >= MAX_PLIES_WITHOUT_CAPTURE) {
      winner = 'DRAW';
      winReason = 'DRAW_50';
    } else {
      const sig = getPositionSignature(
        board,
        nextPlayer,
        false,
        unplaced.W,
        unplaced.B
      );
      positionCounts[sig] = (positionCounts[sig] ?? 0) + 1;
      if (bothPlaced && state.repetitionDrawEnabled && positionCounts[sig] >= 3) {
        winner = 'DRAW';
        winReason = 'DRAW_REPETITION';
      }
    }
  }

  const nextPhase = getPlayerPhase(
    board,
    unplaced[nextPlayer],
    nextPlayer,
    state.flyingEnabled
  );

  return {
    ...state,
    board,
    pieceIds,
    currentPlayer: nextPlayer,
    unplaced,
    captured,
    millsFormed,
    phase: nextPhase,
    captureMode,
    winner,
    winReason,
    moveCount: action.type === 'CAPTURE' ? state.moveCount : state.moveCount + 1,
    pliesSinceCapture,
    positionCounts,
    lastMove: {
      type: action.type,
      from: action.from,
      to: action.to,
      player,
    },
    lastActionMove,
    lastFormedMills: formedMills,
    moveHistory: [...state.moveHistory, record],
    finishedAt: winner !== null ? now : null,
  };
}

/**
 * Given a history stack of snapshots before each human-committed state,
 * calculates how many snapshots to pop so undo returns to a human-turn state
 * (reverting both the AI's response and the player's previous move in vs AI mode).
 */
export function resolveUndoState(
  snapshots: GameState[],
  mode: 'ai' | 'pvp',
  humanSide: Player
): { state: GameState; remaining: GameState[] } | null {
  if (snapshots.length === 0) return null;

  if (mode === 'pvp') {
    const prev = snapshots[snapshots.length - 1];
    return { state: prev, remaining: snapshots.slice(0, -1) };
  }

  // In vs AI mode, rewind to the most recent snapshot where it is the human's turn.
  // If the human has not moved yet (e.g., playing Obsidian and only AI opened), disallow undo.
  let idx = snapshots.length - 1;
  while (idx >= 0 && snapshots[idx].currentPlayer !== humanSide) {
    idx--;
  }
  if (idx < 0) return null;

  return {
    state: snapshots[idx],
    remaining: snapshots.slice(0, idx),
  };
}
