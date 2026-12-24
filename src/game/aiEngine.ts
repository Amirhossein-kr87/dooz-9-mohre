import {
  CENTRAL_JUNCTIONS,
  DIAGONAL_JUNCTIONS,
  getAdjacency,
  getMills,
  getMillsByNode,
  ZOBRIST,
} from './board';
import { getLegalMoves, otherPlayer } from './gameEngine';
import {
  AISearchResult,
  BOARD_SIZE,
  BoardVariant,
  Difficulty,
  GameState,
  MoveAction,
  Player,
} from './types';

const INF = 1_000_000;
const WIN_SCORE = 100_000;

interface TTEntry {
  depth: number;
  score: number;
  flag: 0 | 1 | 2; // 0 = exact, 1 = lower bound (beta cutoff), 2 = upper bound (alpha)
  bestMoveKey: number;
}

interface SearchContext {
  board: Int8Array; // 0 = empty, 1 = W, -1 = B
  unplacedW: number;
  unplacedB: number;
  onBoardW: number;
  onBoardB: number;
  currentPlayer: 1 | -1;
  rootPlayer: 1 | -1;
  captureMode: boolean;
  flyingEnabled: boolean;
  variant: BoardVariant;
  adj: readonly (readonly number[])[];
  mills: readonly (readonly [number, number, number])[];
  millsByNode: readonly (readonly (readonly [number, number, number])[])[];
  hashLo: number;
  hashHi: number;
  tt: Map<string, TTEntry>;
  nodes: number;
  deadline: number;
  aborted: boolean;
  killers: number[][];
  history: Int32Array;
  useHistory: boolean;
  usePVS: boolean;
  evalMode: 'medium' | 'hard' | 'impossible';
}

interface InternalMove {
  type: 0 | 1 | 2; // 0 = PLACE, 1 = MOVE, 2 = CAPTURE
  from: number; // -1 if none
  to: number;
  orderScore: number;
}

function encodeMoveKey(m: InternalMove): number {
  return (m.type << 12) | ((m.from + 1) << 6) | m.to;
}

function toIntPlayer(p: Player): 1 | -1 {
  return p === 'W' ? 1 : -1;
}

function toStrPlayer(p: 1 | -1): Player {
  return p === 1 ? 'W' : 'B';
}

function createSearchContext(
  state: GameState,
  timeLimitMs: number
): SearchContext {
  const board = new Int8Array(BOARD_SIZE);
  let onBoardW = 0;
  let onBoardB = 0;
  let hashLo = 0;
  let hashHi = 0;

  for (let i = 0; i < BOARD_SIZE; i++) {
    const p = state.board[i];
    if (p === 'W') {
      board[i] = 1;
      onBoardW++;
      hashLo ^= ZOBRIST.whitePieceLo[i];
      hashHi ^= ZOBRIST.whitePieceHi[i];
    } else if (p === 'B') {
      board[i] = -1;
      onBoardB++;
      hashLo ^= ZOBRIST.blackPieceLo[i];
      hashHi ^= ZOBRIST.blackPieceHi[i];
    }
  }

  const currentPlayer = toIntPlayer(state.currentPlayer);
  if (currentPlayer === -1) {
    hashLo ^= ZOBRIST.sideLo;
    hashHi ^= ZOBRIST.sideHi;
  }
  if (state.captureMode) {
    hashLo ^= ZOBRIST.captureLo;
    hashHi ^= ZOBRIST.captureHi;
  }
  hashLo ^= ZOBRIST.unplacedWhiteLo[state.unplaced.W];
  hashHi ^= ZOBRIST.unplacedWhiteHi[state.unplaced.W];
  hashLo ^= ZOBRIST.unplacedBlackLo[state.unplaced.B];
  hashHi ^= ZOBRIST.unplacedBlackHi[state.unplaced.B];

  return {
    board,
    unplacedW: state.unplaced.W,
    unplacedB: state.unplaced.B,
    onBoardW,
    onBoardB,
    currentPlayer,
    rootPlayer: currentPlayer,
    captureMode: state.captureMode,
    flyingEnabled: state.flyingEnabled,
    variant: state.boardVariant,
    adj: getAdjacency(state.boardVariant),
    mills: getMills(state.boardVariant),
    millsByNode: getMillsByNode(state.boardVariant),
    hashLo: hashLo >>> 0,
    hashHi: hashHi >>> 0,
    tt: new Map(),
    nodes: 0,
    deadline: timeLimitMs > 0 ? performance.now() + timeLimitMs : Infinity,
    aborted: false,
    killers: Array.from({ length: 24 }, () => [-1, -1]),
    history: new Int32Array(24 * 25),
    useHistory: false,
    usePVS: false,
    evalMode: 'hard',
  };
}

function moveHistoryIdx(m: InternalMove): number {
  return (m.from + 1) * 24 + m.to;
}

function scoreToTT(score: number, ply: number): number {
  if (score >= WIN_SCORE - 100) return score + ply;
  if (score <= -WIN_SCORE + 100) return score - ply;
  return score;
}

function scoreFromTT(score: number, ply: number): number {
  if (score >= WIN_SCORE - 100) return score - ply;
  if (score <= -WIN_SCORE + 100) return score + ply;
  return score;
}

function formsMillAt(
  ctx: SearchContext,
  node: number,
  player: 1 | -1
): boolean {
  const b = ctx.board;
  const mills = ctx.millsByNode[node];
  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    if (b[m[0]] === player && b[m[1]] === player && b[m[2]] === player) {
      return true;
    }
  }
  return false;
}

function wouldFormMillIfPlaced(
  ctx: SearchContext,
  node: number,
  player: 1 | -1
): boolean {
  const b = ctx.board;
  const mills = ctx.millsByNode[node];
  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    const c =
      (m[0] === node ? 0 : b[m[0]] === player ? 1 : -10) +
      (m[1] === node ? 0 : b[m[1]] === player ? 1 : -10) +
      (m[2] === node ? 0 : b[m[2]] === player ? 1 : -10);
    if (c === 2) return true;
  }
  return false;
}

function wouldFormMillIfMoved(
  ctx: SearchContext,
  from: number,
  to: number,
  player: 1 | -1
): boolean {
  const b = ctx.board;
  b[from] = 0;
  b[to] = player;
  const formed = formsMillAt(ctx, to, player);
  b[to] = 0;
  b[from] = player;
  return formed;
}

/**
 * Checks whether `player` can actually complete a mill at empty `node` on their next turn
 * (accounting for Placing vs adjacent Moving vs Flying reachability).
 */
function isThreatenedByPlayer(
  ctx: SearchContext,
  node: number,
  player: 1 | -1
): boolean {
  const b = ctx.board;
  if (b[node] !== 0) return false;
  const unplaced = getUnplaced(ctx, player);
  const mills = ctx.millsByNode[node];
  const flying = isFlying(ctx, player);

  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    const pCount =
      (m[0] === node ? 0 : b[m[0]] === player ? 1 : -10) +
      (m[1] === node ? 0 : b[m[1]] === player ? 1 : -10) +
      (m[2] === node ? 0 : b[m[2]] === player ? 1 : -10);
    if (pCount !== 2) continue;

    if (unplaced > 0) return true;

    if (flying) {
      for (let j = 0; j < BOARD_SIZE; j++) {
        if (b[j] === player && j !== m[0] && j !== m[1] && j !== m[2]) {
          return true;
        }
      }
    } else {
      const nbrs = ctx.adj[node];
      for (let j = 0; j < nbrs.length; j++) {
        const n = nbrs[j];
        if (b[n] === player && n !== m[0] && n !== m[1] && n !== m[2]) {
          return true;
        }
      }
    }
  }
  return false;
}

function getUnplaced(ctx: SearchContext, player: 1 | -1): number {
  return player === 1 ? ctx.unplacedW : ctx.unplacedB;
}

function getOnBoard(ctx: SearchContext, player: 1 | -1): number {
  return player === 1 ? ctx.onBoardW : ctx.onBoardB;
}

function isFlying(ctx: SearchContext, player: 1 | -1): boolean {
  return (
    ctx.flyingEnabled &&
    getUnplaced(ctx, player) === 0 &&
    getOnBoard(ctx, player) === 3
  );
}

function hasLegalMove(ctx: SearchContext, player: 1 | -1): boolean {
  if (getUnplaced(ctx, player) > 0) return ctx.onBoardW + ctx.onBoardB < BOARD_SIZE;
  const onBoard = getOnBoard(ctx, player);
  if (onBoard < 3) return false;
  if (ctx.flyingEnabled && onBoard === 3) return ctx.onBoardW + ctx.onBoardB < BOARD_SIZE;

  const b = ctx.board;
  const adj = ctx.adj;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (b[i] !== player) continue;
    const nbrs = adj[i];
    for (let j = 0; j < nbrs.length; j++) {
      if (b[nbrs[j]] === 0) return true;
    }
  }
  return false;
}

function generateOrderedMoves(
  ctx: SearchContext,
  ply: number,
  ttMoveKey: number,
  useAdvancedOrdering: boolean
): InternalMove[] {
  const p = ctx.currentPlayer;
  const opp = (-p) as 1 | -1;
  const b = ctx.board;
  const moves: InternalMove[] = [];
  const killers = ctx.killers[ply] ?? [-1, -1];
  const junctions =
    ctx.variant === 'diagonal' ? DIAGONAL_JUNCTIONS : CENTRAL_JUNCTIONS;

  if (ctx.captureMode) {
    const allOpp: number[] = [];
    const freeOpp: number[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (b[i] === opp) {
        allOpp.push(i);
        if (!formsMillAt(ctx, i, opp)) {
          freeOpp.push(i);
        }
      }
    }
    const targets = freeOpp.length > 0 ? freeOpp : allOpp;
    for (let i = 0; i < targets.length; i++) {
      const to = targets[i];
      let score = 0;
      if (useAdvancedOrdering) {
        // Prioritize capturing pieces that are part of opponent's 2-piece threats or high-degree nodes
        if (wouldFormMillIfPlaced(ctx, to, opp)) score += 120;
        score += ctx.adj[to].length * 10;
        if (junctions.includes(to)) score += 20;
      }
      const m: InternalMove = { type: 2, from: -1, to, orderScore: score };
      if (encodeMoveKey(m) === ttMoveKey) m.orderScore += 10000;
      moves.push(m);
    }
  } else if (getUnplaced(ctx, p) > 0) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (b[i] !== 0) continue;
      let score = 0;
      if (useAdvancedOrdering) {
        if (wouldFormMillIfPlaced(ctx, i, p)) score += 600;
        if (wouldFormMillIfPlaced(ctx, i, opp)) score += 450;
        score += ctx.adj[i].length * 12;
        if (junctions.includes(i)) score += 25;
      }
      const m: InternalMove = { type: 0, from: -1, to: i, orderScore: score };
      const key = encodeMoveKey(m);
      if (key === ttMoveKey) m.orderScore += 10000;
      else if (key === killers[0]) m.orderScore += 300;
      else if (key === killers[1]) m.orderScore += 200;
      if (ctx.useHistory) m.orderScore += Math.min(180, ctx.history[moveHistoryIdx(m)] >> 3);
      moves.push(m);
    }
  } else if (isFlying(ctx, p)) {
    const empties: number[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (b[i] === 0) empties.push(i);
    }
    for (let from = 0; from < BOARD_SIZE; from++) {
      if (b[from] !== p) continue;
      const inMill = formsMillAt(ctx, from, p);
      for (let e = 0; e < empties.length; e++) {
        const to = empties[e];
        let score = 0;
        if (useAdvancedOrdering) {
          if (wouldFormMillIfMoved(ctx, from, to, p)) score += 650;
          if (isThreatenedByPlayer(ctx, to, opp)) score += 420;
          if (inMill) score += 20;
          score += ctx.adj[to].length * 5;
        }
        const m: InternalMove = { type: 1, from, to, orderScore: score };
        const key = encodeMoveKey(m);
        if (key === ttMoveKey) m.orderScore += 10000;
        else if (key === killers[0]) m.orderScore += 300;
        else if (key === killers[1]) m.orderScore += 200;
        moves.push(m);
      }
    }
  } else {
    const adj = ctx.adj;
    for (let from = 0; from < BOARD_SIZE; from++) {
      if (b[from] !== p) continue;
      const inMill = formsMillAt(ctx, from, p);
      const nbrs = adj[from];
      for (let j = 0; j < nbrs.length; j++) {
        const to = nbrs[j];
        if (b[to] !== 0) continue;
        let score = 0;
        if (useAdvancedOrdering) {
          if (wouldFormMillIfMoved(ctx, from, to, p)) score += 650;
          if (isThreatenedByPlayer(ctx, to, opp)) score += 360;
          // Opening and closing mills repeatedly (double-mill rhythm) is very strong
          if (inMill) score += 40;
          score += adj[to].length * 8;
        }
        const m: InternalMove = { type: 1, from, to, orderScore: score };
        const key = encodeMoveKey(m);
        if (key === ttMoveKey) m.orderScore += 10000;
        else if (key === killers[0]) m.orderScore += 300;
        else if (key === killers[1]) m.orderScore += 200;
        if (ctx.useHistory) m.orderScore += Math.min(180, ctx.history[moveHistoryIdx(m)] >> 3);
        moves.push(m);
      }
    }
  }

  if (useAdvancedOrdering) {
    moves.sort((a, bMove) => bMove.orderScore - a.orderScore);
  }
  return moves;
}

interface UndoRecord {
  prevPlayer: 1 | -1;
  prevCaptureMode: boolean;
  prevHashLo: number;
  prevHashHi: number;
}

function makeMove(ctx: SearchContext, m: InternalMove): UndoRecord {
  const prevPlayer = ctx.currentPlayer;
  const prevCaptureMode = ctx.captureMode;
  const prevHashLo = ctx.hashLo;
  const prevHashHi = ctx.hashHi;
  const opp = (-prevPlayer) as 1 | -1;

  if (prevCaptureMode) {
    ctx.hashLo ^= ZOBRIST.captureLo;
    ctx.hashHi ^= ZOBRIST.captureHi;
  }

  if (m.type === 0) {
    // PLACE
    ctx.board[m.to] = prevPlayer;
    if (prevPlayer === 1) {
      ctx.hashLo ^= ZOBRIST.whitePieceLo[m.to] ^ ZOBRIST.unplacedWhiteLo[ctx.unplacedW];
      ctx.hashHi ^= ZOBRIST.whitePieceHi[m.to] ^ ZOBRIST.unplacedWhiteHi[ctx.unplacedW];
      ctx.unplacedW--;
      ctx.onBoardW++;
      ctx.hashLo ^= ZOBRIST.unplacedWhiteLo[ctx.unplacedW];
      ctx.hashHi ^= ZOBRIST.unplacedWhiteHi[ctx.unplacedW];
    } else {
      ctx.hashLo ^= ZOBRIST.blackPieceLo[m.to] ^ ZOBRIST.unplacedBlackLo[ctx.unplacedB];
      ctx.hashHi ^= ZOBRIST.blackPieceHi[m.to] ^ ZOBRIST.unplacedBlackHi[ctx.unplacedB];
      ctx.unplacedB--;
      ctx.onBoardB++;
      ctx.hashLo ^= ZOBRIST.unplacedBlackLo[ctx.unplacedB];
      ctx.hashHi ^= ZOBRIST.unplacedBlackHi[ctx.unplacedB];
    }

    if (formsMillAt(ctx, m.to, prevPlayer)) {
      ctx.captureMode = true;
      ctx.currentPlayer = prevPlayer;
    } else {
      ctx.captureMode = false;
      ctx.currentPlayer = opp;
    }
  } else if (m.type === 1) {
    // MOVE
    ctx.board[m.from] = 0;
    ctx.board[m.to] = prevPlayer;
    if (prevPlayer === 1) {
      ctx.hashLo ^= ZOBRIST.whitePieceLo[m.from] ^ ZOBRIST.whitePieceLo[m.to];
      ctx.hashHi ^= ZOBRIST.whitePieceHi[m.from] ^ ZOBRIST.whitePieceHi[m.to];
    } else {
      ctx.hashLo ^= ZOBRIST.blackPieceLo[m.from] ^ ZOBRIST.blackPieceLo[m.to];
      ctx.hashHi ^= ZOBRIST.blackPieceHi[m.from] ^ ZOBRIST.blackPieceHi[m.to];
    }

    if (formsMillAt(ctx, m.to, prevPlayer)) {
      ctx.captureMode = true;
      ctx.currentPlayer = prevPlayer;
    } else {
      ctx.captureMode = false;
      ctx.currentPlayer = opp;
    }
  } else {
    // CAPTURE
    ctx.board[m.to] = 0;
    if (opp === 1) {
      ctx.onBoardW--;
      ctx.hashLo ^= ZOBRIST.whitePieceLo[m.to];
      ctx.hashHi ^= ZOBRIST.whitePieceHi[m.to];
    } else {
      ctx.onBoardB--;
      ctx.hashLo ^= ZOBRIST.blackPieceLo[m.to];
      ctx.hashHi ^= ZOBRIST.blackPieceHi[m.to];
    }
    ctx.captureMode = false;
    ctx.currentPlayer = opp;
  }

  if (ctx.currentPlayer !== prevPlayer) {
    ctx.hashLo ^= ZOBRIST.sideLo;
    ctx.hashHi ^= ZOBRIST.sideHi;
  }
  if (ctx.captureMode) {
    ctx.hashLo ^= ZOBRIST.captureLo;
    ctx.hashHi ^= ZOBRIST.captureHi;
  }

  ctx.hashLo >>>= 0;
  ctx.hashHi >>>= 0;

  return { prevPlayer, prevCaptureMode, prevHashLo, prevHashHi };
}

function unmakeMove(ctx: SearchContext, m: InternalMove, u: UndoRecord): void {
  const prevPlayer = u.prevPlayer;
  const opp = (-prevPlayer) as 1 | -1;

  if (m.type === 0) {
    ctx.board[m.to] = 0;
    if (prevPlayer === 1) {
      ctx.unplacedW++;
      ctx.onBoardW--;
    } else {
      ctx.unplacedB++;
      ctx.onBoardB--;
    }
  } else if (m.type === 1) {
    ctx.board[m.to] = 0;
    ctx.board[m.from] = prevPlayer;
  } else {
    ctx.board[m.to] = opp;
    if (opp === 1) ctx.onBoardW++;
    else ctx.onBoardB++;
  }

  ctx.currentPlayer = prevPlayer;
  ctx.captureMode = u.prevCaptureMode;
  ctx.hashLo = u.prevHashLo;
  ctx.hashHi = u.prevHashHi;
}

/**
 * Medium heuristic: material difference, formed mills, and 2-in-a-row potential mills.
 */
function evaluateMedium(ctx: SearchContext): number {
  const me = ctx.rootPlayer;
  const opp = (-me) as 1 | -1;
  const b = ctx.board;

  const myTotal = getOnBoard(ctx, me) + getUnplaced(ctx, me);
  const oppTotal = getOnBoard(ctx, opp) + getUnplaced(ctx, opp);
  const pieceDiff = myTotal - oppTotal;

  let myMills = 0;
  let oppMills = 0;
  let myTwos = 0;
  let oppTwos = 0;

  const mills = ctx.mills;
  for (let i = 0; i < mills.length; i++) {
    const [a, c, d] = mills[i];
    const sum = b[a] + b[c] + b[d];
    const absSum = (b[a] !== 0 ? 1 : 0) + (b[c] !== 0 ? 1 : 0) + (b[d] !== 0 ? 1 : 0);
    if (sum === 3 * me) myMills++;
    else if (sum === 3 * opp) oppMills++;
    else if (absSum === 2 && sum === 2 * me) myTwos++;
    else if (absSum === 2 && sum === 2 * opp) oppTwos++;
  }

  return pieceDiff * 160 + (myMills - oppMills) * 85 + (myTwos - oppTwos) * 32;
}

/**
 * Hard heuristic:
 * 1. Material advantage (pieces + reserves).
 * 2. Closed mills & Double-mill (toggle) configurations.
 * 3. Mobility (available adjacent moves & penalty for trapped pieces).
 * 4. High-connectivity central junction control.
 * 5. Potential 2-in-a-row threats & unblocked winning patterns.
 */
function evaluateHard(ctx: SearchContext): number {
  const me = ctx.rootPlayer;
  const opp = (-me) as 1 | -1;
  const b = ctx.board;
  const adj = ctx.adj;
  const mills = ctx.mills;

  const myUnplaced = getUnplaced(ctx, me);
  const oppUnplaced = getUnplaced(ctx, opp);
  const myOnBoard = getOnBoard(ctx, me);
  const oppOnBoard = getOnBoard(ctx, opp);
  const myTotal = myOnBoard + myUnplaced;
  const oppTotal = oppOnBoard + oppUnplaced;
  const isPlacing = myUnplaced > 0 || oppUnplaced > 0;

  let score = (myTotal - oppTotal) * 260;

  // Pending capture advantage if evaluating mid-capture horizon
  if (ctx.captureMode) {
    score += ctx.currentPlayer === me ? 220 : -220;
  }

  let myClosedMills = 0;
  let oppClosedMills = 0;
  let my2Pieces = 0;
  let opp2Pieces = 0;
  let myActionable2 = 0;
  let oppActionable2 = 0;
  const myMillNodes = new Uint8Array(BOARD_SIZE);
  const oppMillNodes = new Uint8Array(BOARD_SIZE);
  const my2Counts = new Uint8Array(BOARD_SIZE);
  const opp2Counts = new Uint8Array(BOARD_SIZE);

  for (let i = 0; i < mills.length; i++) {
    const [m0, m1, m2] = mills[i];
    const v0 = b[m0];
    const v1 = b[m1];
    const v2 = b[m2];
    const sum = v0 + v1 + v2;
    const occ = (v0 !== 0 ? 1 : 0) + (v1 !== 0 ? 1 : 0) + (v2 !== 0 ? 1 : 0);

    if (occ === 3) {
      if (sum === 3 * me) {
        myClosedMills++;
        myMillNodes[m0]++;
        myMillNodes[m1]++;
        myMillNodes[m2]++;
      } else if (sum === 3 * opp) {
        oppClosedMills++;
        oppMillNodes[m0]++;
        oppMillNodes[m1]++;
        oppMillNodes[m2]++;
      }
    } else if (occ === 2) {
      const empty = v0 === 0 ? m0 : v1 === 0 ? m1 : m2;
      if (sum === 2 * me) {
        my2Pieces++;
        my2Counts[empty]++;
        if (!isPlacing) {
          const nbrs = adj[empty];
          for (let j = 0; j < nbrs.length; j++) {
            const n = nbrs[j];
            if (b[n] === me && n !== m0 && n !== m1 && n !== m2) {
              myActionable2++;
              break;
            }
          }
        }
      } else if (sum === 2 * opp) {
        opp2Pieces++;
        opp2Counts[empty]++;
        if (!isPlacing) {
          const nbrs = adj[empty];
          for (let j = 0; j < nbrs.length; j++) {
            const n = nbrs[j];
            if (b[n] === opp && n !== m0 && n !== m1 && n !== m2) {
              oppActionable2++;
              break;
            }
          }
        }
      }
    }
  }

  // Double-config (intersection completing 2 separate mills at once)
  let myDoubleThreats = 0;
  let oppDoubleThreats = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (my2Counts[i] >= 2) myDoubleThreats++;
    if (opp2Counts[i] >= 2) oppDoubleThreats++;
  }

  // Active sliding double-mill (openable closed mill that immediately fills an actionable 2-piece line)
  let myToggleMills = 0;
  let oppToggleMills = 0;
  if (!isPlacing) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (b[i] === me && myMillNodes[i] > 0) {
        const nbrs = adj[i];
        for (let j = 0; j < nbrs.length; j++) {
          const n = nbrs[j];
          if (b[n] === 0 && my2Counts[n] > 0) {
            // Confirm n completes a DIFFERENT mill than the one containing i
            const mlist = ctx.millsByNode[n];
            for (let k = 0; k < mlist.length; k++) {
              const [a, c, d] = mlist[k];
              if (a === i || c === i || d === i) continue;
              const sum = b[a] + b[c] + b[d];
              if (sum === 2 * me) {
                myToggleMills++;
                break;
              }
            }
          }
        }
      } else if (b[i] === opp && oppMillNodes[i] > 0) {
        const nbrs = adj[i];
        for (let j = 0; j < nbrs.length; j++) {
          const n = nbrs[j];
          if (b[n] === 0 && opp2Counts[n] > 0) {
            const mlist = ctx.millsByNode[n];
            for (let k = 0; k < mlist.length; k++) {
              const [a, c, d] = mlist[k];
              if (a === i || c === i || d === i) continue;
              const sum = b[a] + b[c] + b[d];
              if (sum === 2 * opp) {
                oppToggleMills++;
                break;
              }
            }
          }
        }
      }
    }
  }

  // Mobility, trapped pieces, and junction control
  let myMobility = 0;
  let oppMobility = 0;
  let myBlocked = 0;
  let oppBlocked = 0;
  let myJunctions = 0;
  let oppJunctions = 0;
  const junctions =
    ctx.variant === 'diagonal' ? DIAGONAL_JUNCTIONS : CENTRAL_JUNCTIONS;

  const myCanFly = !isPlacing && ctx.flyingEnabled && myOnBoard === 3;
  const oppCanFly = !isPlacing && ctx.flyingEnabled && oppOnBoard === 3;

  for (let i = 0; i < BOARD_SIZE; i++) {
    const piece = b[i];
    if (piece === 0) continue;
    const nbrs = adj[i];
    let free = 0;
    for (let j = 0; j < nbrs.length; j++) {
      if (b[nbrs[j]] === 0) free++;
    }
    if (piece === me) {
      myMobility += free;
      if (free === 0 && !myCanFly) myBlocked++;
    } else {
      oppMobility += free;
      if (free === 0 && !oppCanFly) oppBlocked++;
    }
  }

  for (let i = 0; i < junctions.length; i++) {
    const j = junctions[i];
    if (b[j] === me) myJunctions++;
    else if (b[j] === opp) oppJunctions++;
  }

  // Double-mill node overlap bonus (a piece anchored in 2 intersecting mills)
  let myCrossMills = 0;
  let oppCrossMills = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (myMillNodes[i] >= 2) myCrossMills++;
    if (oppMillNodes[i] >= 2) oppCrossMills++;
  }

  if (isPlacing) {
    score += (myClosedMills - oppClosedMills) * 95;
    score += (my2Pieces - opp2Pieces) * 48;
    score += (myDoubleThreats - oppDoubleThreats) * 140;
    score += (myCrossMills - oppCrossMills) * 45;
    score += (myMobility - oppMobility) * 10;
    score += (oppBlocked - myBlocked) * 28;
    score += (myJunctions - oppJunctions) * 28;
  } else {
    score += (myClosedMills - oppClosedMills) * 110;
    score += (my2Pieces - opp2Pieces) * 24;
    score += (myActionable2 - oppActionable2) * 75;
    score += (myDoubleThreats - oppDoubleThreats) * 120;
    score += (myToggleMills - oppToggleMills) * 195;
    score += (myCrossMills - oppCrossMills) * 35;
    score += (myMobility - oppMobility) * 18;
    score += (oppBlocked - myBlocked) * 65;
    score += (myJunctions - oppJunctions) * 18;
  }

  return score;
}

/**
 * Grandmaster ("Impossible") heuristic:
 * Combines material dominance, double/shuttle-mill traps, open fork intersections,
 * protected closed mills, true legal mobility & zugzwang/trapping pressure,
 * opponent piece starvation, and opening junction theory.
 */
function evaluateImpossible(ctx: SearchContext): number {
  const base = evaluateHard(ctx);
  const me = ctx.rootPlayer;
  const opp = (-me) as 1 | -1;
  const b = ctx.board;
  const adj = ctx.adj;
  const mills = ctx.mills;

  const myUnplaced = getUnplaced(ctx, me);
  const oppUnplaced = getUnplaced(ctx, opp);
  const myOnBoard = getOnBoard(ctx, me);
  const oppOnBoard = getOnBoard(ctx, opp);
  const isPlacing = myUnplaced > 0 || oppUnplaced > 0;

  let bonus = 0;

  // Extra material sensitivity in endgame (every piece matters exponentially closer to 3)
  if (!isPlacing) {
    if (oppOnBoard === 3 && !ctx.flyingEnabled) bonus += 260;
    if (myOnBoard === 3 && !ctx.flyingEnabled) bonus -= 260;
    if (oppOnBoard === 4 && myOnBoard >= 5) bonus += 95;
    if (myOnBoard === 4 && oppOnBoard >= 5) bonus -= 95;
  }

  // Opening control: reward pieces with high unblocked line flexibility
  let myOpenLines = 0;
  let oppOpenLines = 0;
  let myFork2Nodes = new Uint8Array(BOARD_SIZE);
  let oppFork2Nodes = new Uint8Array(BOARD_SIZE);
  let myProtectedPieces = 0;
  let oppProtectedPieces = 0;
  const myInMill = new Uint8Array(BOARD_SIZE);
  const oppInMill = new Uint8Array(BOARD_SIZE);

  for (let i = 0; i < mills.length; i++) {
    const [m0, m1, m2] = mills[i];
    const v0 = b[m0];
    const v1 = b[m1];
    const v2 = b[m2];
    const hasMe = v0 === me || v1 === me || v2 === me;
    const hasOpp = v0 === opp || v1 === opp || v2 === opp;

    if (hasMe && !hasOpp) {
      const cnt = (v0 === me ? 1 : 0) + (v1 === me ? 1 : 0) + (v2 === me ? 1 : 0);
      myOpenLines += cnt;
      if (cnt === 3) {
        myInMill[m0] = 1;
        myInMill[m1] = 1;
        myInMill[m2] = 1;
      } else if (cnt === 1 && isPlacing) {
        if (v0 === 0) myFork2Nodes[m0]++;
        if (v1 === 0) myFork2Nodes[m1]++;
        if (v2 === 0) myFork2Nodes[m2]++;
      } else if (cnt === 2) {
        // Double-threat empty intersection bonus
        const empty = v0 === 0 ? m0 : v1 === 0 ? m1 : m2;
        if (v0 === 0 || v1 === 0 || v2 === 0) {
          myFork2Nodes[empty] += 2;
        }
      }
    } else if (hasOpp && !hasMe) {
      const cnt = (v0 === opp ? 1 : 0) + (v1 === opp ? 1 : 0) + (v2 === opp ? 1 : 0);
      oppOpenLines += cnt;
      if (cnt === 3) {
        oppInMill[m0] = 1;
        oppInMill[m1] = 1;
        oppInMill[m2] = 1;
      } else if (cnt === 1 && isPlacing) {
        if (v0 === 0) oppFork2Nodes[m0]++;
        if (v1 === 0) oppFork2Nodes[m1]++;
        if (v2 === 0) oppFork2Nodes[m2]++;
      } else if (cnt === 2) {
        const empty = v0 === 0 ? m0 : v1 === 0 ? m1 : m2;
        if (v0 === 0 || v1 === 0 || v2 === 0) {
          oppFork2Nodes[empty] += 2;
        }
      }
    }
  }

  for (let i = 0; i < BOARD_SIZE; i++) {
    if (myInMill[i]) myProtectedPieces++;
    if (oppInMill[i]) oppProtectedPieces++;
    if (b[i] === 0) {
      if (myFork2Nodes[i] >= 3) bonus += isPlacing ? 68 : 42;
      if (oppFork2Nodes[i] >= 3) bonus -= isPlacing ? 68 : 42;
    }
  }

  bonus += (myOpenLines - oppOpenLines) * (isPlacing ? 16 : 9);
  bonus += (myProtectedPieces - oppProtectedPieces) * (isPlacing ? 14 : 26);

  // Check if opponent's non-mill pieces are mostly pinned (severe tactical threat)
  let myUnprotectedMobile = 0;
  let oppUnprotectedMobile = 0;
  if (!isPlacing) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      const p = b[i];
      if (p === 0) continue;
      const nbrs = adj[i];
      let free = 0;
      for (let j = 0; j < nbrs.length; j++) {
        if (b[nbrs[j]] === 0) free++;
      }
      if (p === me && !myInMill[i] && free > 0) myUnprotectedMobile++;
      if (p === opp && !oppInMill[i] && free > 0) oppUnprotectedMobile++;
    }
    bonus += (myUnprotectedMobile - oppUnprotectedMobile) * 28;
  }

  // Slight tempo preference when side to move is in a sharp position
  bonus += ctx.currentPlayer === me ? 14 : -14;

  return base + bonus;
}

function evaluatePosition(ctx: SearchContext): number {
  if (ctx.evalMode === 'impossible') return evaluateImpossible(ctx);
  if (ctx.evalMode === 'hard') return evaluateHard(ctx);
  return evaluateMedium(ctx);
}

function alphaBeta(
  ctx: SearchContext,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  useTT: boolean
): number {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const p = ctx.currentPlayer;
  const bothPlaced = ctx.unplacedW === 0 && ctx.unplacedB === 0;

  if (!ctx.captureMode) {
    if (bothPlaced) {
      if (ctx.onBoardW < 3) {
        return ctx.rootPlayer === 1 ? -WIN_SCORE + ply : WIN_SCORE - ply;
      }
      if (ctx.onBoardB < 3) {
        return ctx.rootPlayer === -1 ? -WIN_SCORE + ply : WIN_SCORE - ply;
      }
    }
    if (getUnplaced(ctx, p) === 0 && !hasLegalMove(ctx, p)) {
      return p === ctx.rootPlayer ? -WIN_SCORE + ply : WIN_SCORE - ply;
    }
  }

  if (depth <= 0 && !ctx.captureMode) {
    return evaluatePosition(ctx);
  }

  // Cap capture extension to keep deep searches responsive on phones
  if (depth <= -2) {
    return evaluatePosition(ctx);
  }

  const isMax = p === ctx.rootPlayer;
  const ttKey = useTT ? `${ctx.hashHi.toString(16)}_${ctx.hashLo.toString(16)}` : '';
  let ttMoveKey = -1;

  if (useTT) {
    const entry = ctx.tt.get(ttKey);
    if (entry) {
      ttMoveKey = entry.bestMoveKey;
      if (entry.depth >= depth) {
        const s = scoreFromTT(entry.score, ply);
        if (entry.flag === 0) return s;
        if (entry.flag === 1 && s >= beta) return s;
        if (entry.flag === 2 && s <= alpha) return s;
      }
    }
  }

  const moves = generateOrderedMoves(ctx, ply, ttMoveKey, useTT);
  if (moves.length === 0) {
    return isMax ? -WIN_SCORE + ply : WIN_SCORE - ply;
  }

  const origAlpha = alpha;
  const origBeta = beta;
  let bestScore = isMax ? -INF : INF;
  let bestMoveKey = encodeMoveKey(moves[0]);

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const undo = makeMove(ctx, m);
    // Keep search depth for mandatory capture resolution so mills are never truncated at horizon
    const nextDepth = ctx.captureMode ? depth : depth - 1;

    let score: number;
    if (ctx.usePVS && i > 0 && nextDepth >= 1 && !ctx.captureMode) {
      // Zero-window scout search (PVS / NegaScout)
      if (isMax) {
        score = alphaBeta(ctx, nextDepth, ply + 1, alpha, alpha + 1, useTT);
        if (!ctx.aborted && score > alpha && score < beta) {
          score = alphaBeta(ctx, nextDepth, ply + 1, alpha, beta, useTT);
        }
      } else {
        score = alphaBeta(ctx, nextDepth, ply + 1, beta - 1, beta, useTT);
        if (!ctx.aborted && score < beta && score > alpha) {
          score = alphaBeta(ctx, nextDepth, ply + 1, alpha, beta, useTT);
        }
      }
    } else {
      score = alphaBeta(ctx, nextDepth, ply + 1, alpha, beta, useTT);
    }

    unmakeMove(ctx, m, undo);

    if (ctx.aborted) return 0;

    if (isMax) {
      if (score > bestScore) {
        bestScore = score;
        bestMoveKey = encodeMoveKey(m);
      }
      if (score > alpha) alpha = score;
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMoveKey = encodeMoveKey(m);
      }
      if (score < beta) beta = score;
    }

    if (alpha >= beta) {
      if (useTT && ply < ctx.killers.length && m.type !== 2) {
        const key = encodeMoveKey(m);
        if (ctx.killers[ply][0] !== key) {
          ctx.killers[ply][1] = ctx.killers[ply][0];
          ctx.killers[ply][0] = key;
        }
        if (ctx.useHistory && depth > 0) {
          const hIdx = moveHistoryIdx(m);
          ctx.history[hIdx] = Math.min(2000, ctx.history[hIdx] + depth * depth);
        }
      }
      break;
    }
  }

  if (useTT && ctx.tt.size < 350_000) {
    let flag: 0 | 1 | 2 = 0;
    if (bestScore <= origAlpha) flag = 2;
    else if (bestScore >= origBeta) flag = 1;
    ctx.tt.set(ttKey, {
      depth,
      score: scoreToTT(bestScore, ply),
      flag,
      bestMoveKey,
    });
  }

  return bestScore;
}

function chooseEasyMove(state: GameState): AISearchResult {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    throw new Error('No legal moves available for AI');
  }

  const ctx = createSearchContext(state, 0);
  const me = ctx.currentPlayer;
  const opp = (-me) as 1 | -1;

  if (state.captureMode) {
    if (Math.random() < 0.3) {
      const threatening = legal.filter((m) => wouldFormMillIfPlaced(ctx, m.to, opp));
      if (threatening.length > 0) {
        const pick = threatening[Math.floor(Math.random() * threatening.length)];
        return { move: pick, depth: 1, score: 0, nodesSearched: legal.length };
      }
    }
    const pick = legal[Math.floor(Math.random() * legal.length)];
    return { move: pick, depth: 1, score: 0, nodesSearched: legal.length };
  }

  // 35% chance to notice an immediate Mill
  const immediateMills = legal.filter((m) =>
    m.type === 'PLACE'
      ? wouldFormMillIfPlaced(ctx, m.to, me)
      : m.from !== null && wouldFormMillIfMoved(ctx, m.from, m.to, me)
  );
  if (immediateMills.length > 0 && Math.random() < 0.35) {
    const pick = immediateMills[Math.floor(Math.random() * immediateMills.length)];
    return { move: pick, depth: 1, score: 50, nodesSearched: legal.length };
  }

  // 20% chance to block an immediate opponent Mill
  const blocks = legal.filter((m) => isThreatenedByPlayer(ctx, m.to, opp));
  if (blocks.length > 0 && Math.random() < 0.2) {
    const pick = blocks[Math.floor(Math.random() * blocks.length)];
    return { move: pick, depth: 1, score: 20, nodesSearched: legal.length };
  }

  const pick = legal[Math.floor(Math.random() * legal.length)];
  return { move: pick, depth: 1, score: 0, nodesSearched: legal.length };
}

function chooseMediumMove(state: GameState, timeLimitMs = 1000): AISearchResult {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    throw new Error('No legal moves available for AI');
  }
  if (legal.length === 1) {
    return { move: legal[0], depth: 1, score: 0, nodesSearched: 1 };
  }

  const ctx = createSearchContext(state, timeLimitMs);
  ctx.evalMode = 'medium';
  const targetDepth = 3;
  const moves = generateOrderedMoves(ctx, 0, -1, true);
  let bestMoves: InternalMove[] = [moves[0]];
  let bestScore = -INF;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const undo = makeMove(ctx, m);
    const nextDepth = ctx.captureMode ? targetDepth : targetDepth - 1;
    const score = alphaBeta(ctx, nextDepth, 1, -INF, INF, false);
    unmakeMove(ctx, m, undo);

    if (ctx.aborted) break;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }

  // Tiny club-player variety: among near-equal top moves keep natural play
  const pick = bestMoves[Math.floor(Math.random() * bestMoves.length)];
  return {
    move: {
      type: pick.type === 0 ? 'PLACE' : pick.type === 1 ? 'MOVE' : 'CAPTURE',
      from: pick.from === -1 ? null : pick.from,
      to: pick.to,
      player: toStrPlayer(ctx.rootPlayer),
    },
    depth: targetDepth,
    score: bestScore,
    nodesSearched: ctx.nodes,
  };
}

function chooseHardMove(state: GameState, timeLimitMs = 1200): AISearchResult {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    throw new Error('No legal moves available for AI');
  }
  if (legal.length === 1) {
    return { move: legal[0], depth: 1, score: 0, nodesSearched: 1 };
  }

  const ctx = createSearchContext(state, timeLimitMs);
  ctx.evalMode = 'hard';
  const branching = legal.length;
  const bothPlaced = state.unplaced.W === 0 && state.unplaced.B === 0;

  // Hard searches depth 4–6 (clearly stronger than Medium depth 3, leaves room for Impossible)
  let maxDepth = 4;
  if (bothPlaced && branching <= 20) {
    maxDepth = 5;
  }
  if (bothPlaced && branching <= 10) {
    maxDepth = 6;
  }

  let bestMove: InternalMove = generateOrderedMoves(ctx, 0, -1, true)[0];
  let bestScore = -INF;
  let completedDepth = 0;

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ttKey = `${ctx.hashHi.toString(16)}_${ctx.hashLo.toString(16)}`;
    const rootTT = ctx.tt.get(ttKey);
    const moves = generateOrderedMoves(ctx, 0, rootTT?.bestMoveKey ?? -1, true);

    let iterBestMoves: InternalMove[] = [];
    let iterBestScore = -INF;
    let alpha = -INF;
    const beta = INF;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const undo = makeMove(ctx, m);
      const nextDepth = ctx.captureMode ? depth : depth - 1;
      const score = alphaBeta(ctx, nextDepth, 1, alpha, beta, true);
      unmakeMove(ctx, m, undo);

      if (ctx.aborted) break;

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMoves = [m];
      } else if (score === iterBestScore) {
        iterBestMoves.push(m);
      }

      if (score > alpha) alpha = score;
    }

    if (ctx.aborted) break;

    if (iterBestMoves.length > 0) {
      bestMove = iterBestMoves[Math.floor(Math.random() * iterBestMoves.length)];
      bestScore = iterBestScore;
      completedDepth = depth;

      ctx.tt.set(ttKey, {
        depth,
        score: scoreToTT(bestScore, 0),
        flag: 0,
        bestMoveKey: encodeMoveKey(bestMove),
      });

      if (bestScore >= WIN_SCORE - 40) break;
    }
  }

  return {
    move: {
      type:
        bestMove.type === 0 ? 'PLACE' : bestMove.type === 1 ? 'MOVE' : 'CAPTURE',
      from: bestMove.from === -1 ? null : bestMove.from,
      to: bestMove.to,
      player: toStrPlayer(ctx.rootPlayer),
    },
    depth: Math.max(1, completedDepth),
    score: bestScore,
    nodesSearched: ctx.nodes,
  };
}

/**
 * Grandmaster "Impossible" tier:
 * Iterative deepening + Aspiration windows + PVS (NegaScout) + History heuristic +
 * Killer moves + TT mate-score normalization + enhanced tactical/trap evaluation.
 */
function chooseImpossibleMove(state: GameState, timeLimitMs = 2600): AISearchResult {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    throw new Error('No legal moves available for AI');
  }
  if (legal.length === 1) {
    return { move: legal[0], depth: 1, score: 0, nodesSearched: 1 };
  }

  const ctx = createSearchContext(state, timeLimitMs);
  ctx.evalMode = 'impossible';
  ctx.useHistory = true;
  ctx.usePVS = true;

  const branching = legal.length;
  const bothPlaced = state.unplaced.W === 0 && state.unplaced.B === 0;

  let maxDepth = 7;
  if (bothPlaced && branching <= 22) maxDepth = 8;
  if (bothPlaced && branching <= 14) maxDepth = 9;
  if (bothPlaced && branching <= 8) maxDepth = 11;

  let bestMove: InternalMove = generateOrderedMoves(ctx, 0, -1, true)[0];
  let bestScore = 0;
  let completedDepth = 0;

  const searchRoot = (depth: number, alphaInit: number, betaInit: number) => {
    const ttKey = `${ctx.hashHi.toString(16)}_${ctx.hashLo.toString(16)}`;
    const rootTT = ctx.tt.get(ttKey);
    const moves = generateOrderedMoves(ctx, 0, rootTT?.bestMoveKey ?? -1, true);

    let iterBestMove = moves[0];
    let iterBestScore = -INF;
    let alpha = alphaInit;
    const beta = betaInit;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const undo = makeMove(ctx, m);
      const nextDepth = ctx.captureMode ? depth : depth - 1;
      let score: number;
      if (i > 0 && nextDepth >= 1 && !ctx.captureMode) {
        score = alphaBeta(ctx, nextDepth, 1, alpha, alpha + 1, true);
        if (!ctx.aborted && score > alpha && score < beta) {
          score = alphaBeta(ctx, nextDepth, 1, alpha, beta, true);
        }
      } else {
        score = alphaBeta(ctx, nextDepth, 1, alpha, beta, true);
      }
      unmakeMove(ctx, m, undo);

      if (ctx.aborted) return null;

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }

    return { move: iterBestMove, score: iterBestScore };
  };

  for (let depth = 1; depth <= maxDepth; depth++) {
    let result: { move: InternalMove; score: number } | null = null;
    if (depth >= 4 && Math.abs(bestScore) < WIN_SCORE - 200) {
      const window = 90;
      const aspAlpha = bestScore - window;
      const aspBeta = bestScore + window;
      result = searchRoot(depth, aspAlpha, aspBeta);
      if (result && (result.score <= aspAlpha || result.score >= aspBeta)) {
        // Re-search with full window when aspiration misses
        result = searchRoot(depth, -INF, INF);
      }
    } else {
      result = searchRoot(depth, -INF, INF);
    }

    if (!result || ctx.aborted) break;

    bestMove = result.move;
    bestScore = result.score;
    completedDepth = depth;

    const ttKey = `${ctx.hashHi.toString(16)}_${ctx.hashLo.toString(16)}`;
    ctx.tt.set(ttKey, {
      depth,
      score: scoreToTT(bestScore, 0),
      flag: 0,
      bestMoveKey: encodeMoveKey(bestMove),
    });

    if (bestScore >= WIN_SCORE - 40) break;
  }

  return {
    move: {
      type:
        bestMove.type === 0 ? 'PLACE' : bestMove.type === 1 ? 'MOVE' : 'CAPTURE',
      from: bestMove.from === -1 ? null : bestMove.from,
      to: bestMove.to,
      player: toStrPlayer(ctx.rootPlayer),
    },
    depth: Math.max(1, completedDepth),
    score: bestScore,
    nodesSearched: ctx.nodes,
  };
}

export function computeBestMove(
  state: GameState,
  difficulty: Difficulty,
  timeLimitMs?: number
): AISearchResult {
  if (difficulty === 'easy') return chooseEasyMove(state);
  if (difficulty === 'medium') return chooseMediumMove(state, timeLimitMs ?? 1000);
  if (difficulty === 'hard') return chooseHardMove(state, timeLimitMs ?? 1200);
  return chooseImpossibleMove(state, timeLimitMs ?? 2400);
}

/** Suggests a strong tactical move for the Hint button */
export function computeHintMove(state: GameState, timeLimitMs = 950): AISearchResult {
  return chooseImpossibleMove(state, timeLimitMs);
}

/** Utility exposed for tests/diagnostics */
export function getOpponent(player: Player): Player {
  return otherPlayer(player);
}
