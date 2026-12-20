import { BOARD_SIZE, BoardVariant, NodeInfo, Player } from './types';

/**
 * 24-node Nine Men's Morris topology arranged in 3 concentric squares,
 * indexed clockwise from top-left on each ring:
 *   Outer ring:  0..7
 *   Middle ring: 8..15
 *   Inner ring:  16..23
 */
export const NODES: readonly NodeInfo[] = [
  // Outer ring (ring 0)
  { id: 0, label: 'a7', col: 0, row: 0, ring: 0, isMidpoint: false },
  { id: 1, label: 'd7', col: 3, row: 0, ring: 0, isMidpoint: true },
  { id: 2, label: 'g7', col: 6, row: 0, ring: 0, isMidpoint: false },
  { id: 3, label: 'g4', col: 6, row: 3, ring: 0, isMidpoint: true },
  { id: 4, label: 'g1', col: 6, row: 6, ring: 0, isMidpoint: false },
  { id: 5, label: 'd1', col: 3, row: 6, ring: 0, isMidpoint: true },
  { id: 6, label: 'a1', col: 0, row: 6, ring: 0, isMidpoint: false },
  { id: 7, label: 'a4', col: 0, row: 3, ring: 0, isMidpoint: true },
  // Middle ring (ring 1)
  { id: 8, label: 'b6', col: 1, row: 1, ring: 1, isMidpoint: false },
  { id: 9, label: 'd6', col: 3, row: 1, ring: 1, isMidpoint: true },
  { id: 10, label: 'f6', col: 5, row: 1, ring: 1, isMidpoint: false },
  { id: 11, label: 'f4', col: 5, row: 3, ring: 1, isMidpoint: true },
  { id: 12, label: 'f2', col: 5, row: 5, ring: 1, isMidpoint: false },
  { id: 13, label: 'd2', col: 3, row: 5, ring: 1, isMidpoint: true },
  { id: 14, label: 'b2', col: 1, row: 5, ring: 1, isMidpoint: false },
  { id: 15, label: 'b4', col: 1, row: 3, ring: 1, isMidpoint: true },
  // Inner ring (ring 2)
  { id: 16, label: 'c5', col: 2, row: 2, ring: 2, isMidpoint: false },
  { id: 17, label: 'd5', col: 3, row: 2, ring: 2, isMidpoint: true },
  { id: 18, label: 'e5', col: 4, row: 2, ring: 2, isMidpoint: false },
  { id: 19, label: 'e4', col: 4, row: 3, ring: 2, isMidpoint: true },
  { id: 20, label: 'e3', col: 4, row: 4, ring: 2, isMidpoint: false },
  { id: 21, label: 'd3', col: 3, row: 4, ring: 2, isMidpoint: true },
  { id: 22, label: 'c3', col: 2, row: 4, ring: 2, isMidpoint: false },
  { id: 23, label: 'c4', col: 2, row: 3, ring: 2, isMidpoint: true },
];

export const CLASSIC_MILLS: readonly (readonly [number, number, number])[] = [
  // Outer square (4)
  [0, 1, 2],
  [2, 3, 4],
  [4, 5, 6],
  [6, 7, 0],
  // Middle square (4)
  [8, 9, 10],
  [10, 11, 12],
  [12, 13, 14],
  [14, 15, 8],
  // Inner square (4)
  [16, 17, 18],
  [18, 19, 20],
  [20, 21, 22],
  [22, 23, 16],
  // Orthogonal mid-lines (4)
  [1, 9, 17],
  [3, 11, 19],
  [5, 13, 21],
  [7, 15, 23],
];

export const DIAGONAL_EXTRA_MILLS: readonly (readonly [number, number, number])[] = [
  [0, 8, 16],
  [2, 10, 18],
  [4, 12, 20],
  [6, 14, 22],
];

export const DIAGONAL_MILLS: readonly (readonly [number, number, number])[] = [
  ...CLASSIC_MILLS,
  ...DIAGONAL_EXTRA_MILLS,
];

function buildAdjacency(
  mills: readonly (readonly [number, number, number])[]
): number[][] {
  const adj: Set<number>[] = Array.from({ length: BOARD_SIZE }, () => new Set<number>());
  for (const [a, b, c] of mills) {
    adj[a].add(b);
    adj[b].add(a);
    adj[b].add(c);
    adj[c].add(b);
  }
  return adj.map((s) => Array.from(s).sort((x, y) => x - y));
}

function buildEdges(adj: readonly (readonly number[])[]): [number, number][] {
  const edges: [number, number][] = [];
  for (let i = 0; i < adj.length; i++) {
    for (const j of adj[i]) {
      if (i < j) edges.push([i, j]);
    }
  }
  return edges;
}

function buildMillsByNode(
  mills: readonly (readonly [number, number, number])[]
): (readonly [number, number, number])[][] {
  const map: (readonly [number, number, number])[][] = Array.from(
    { length: BOARD_SIZE },
    () => []
  );
  for (const mill of mills) {
    map[mill[0]].push(mill);
    map[mill[1]].push(mill);
    map[mill[2]].push(mill);
  }
  return map;
}

export const CLASSIC_ADJACENCY: readonly (readonly number[])[] = buildAdjacency(CLASSIC_MILLS);
export const DIAGONAL_ADJACENCY: readonly (readonly number[])[] = buildAdjacency(DIAGONAL_MILLS);

export const CLASSIC_EDGES: readonly [number, number][] = buildEdges(CLASSIC_ADJACENCY);
export const DIAGONAL_EXTRA_EDGES: readonly [number, number][] = [
  [0, 8],
  [8, 16],
  [2, 10],
  [10, 18],
  [4, 12],
  [12, 20],
  [6, 14],
  [14, 22],
];
export const DIAGONAL_EDGES: readonly [number, number][] = buildEdges(DIAGONAL_ADJACENCY);

export const CLASSIC_MILLS_BY_NODE = buildMillsByNode(CLASSIC_MILLS);
export const DIAGONAL_MILLS_BY_NODE = buildMillsByNode(DIAGONAL_MILLS);

/** 4 orthogonal cross-junctions (4 neighbors in Classic mode) */
export const CENTRAL_JUNCTIONS: readonly number[] = [9, 11, 13, 15];

/** High-value 4-neighbor junctions when diagonal connections are enabled */
export const DIAGONAL_JUNCTIONS: readonly number[] = [8, 9, 10, 11, 12, 13, 14, 15];

export function getAdjacency(variant: BoardVariant): readonly (readonly number[])[] {
  return variant === 'diagonal' ? DIAGONAL_ADJACENCY : CLASSIC_ADJACENCY;
}

export function getMills(variant: BoardVariant): readonly (readonly [number, number, number])[] {
  return variant === 'diagonal' ? DIAGONAL_MILLS : CLASSIC_MILLS;
}

export function getMillsByNode(
  variant: BoardVariant
): readonly (readonly (readonly [number, number, number])[])[] {
  return variant === 'diagonal' ? DIAGONAL_MILLS_BY_NODE : CLASSIC_MILLS_BY_NODE;
}

export function getEdges(variant: BoardVariant): readonly [number, number][] {
  return variant === 'diagonal' ? DIAGONAL_EDGES : CLASSIC_EDGES;
}

export function getNodeSVGCoords(
  nodeId: number,
  boardSize = 600,
  padding = 64
): { x: number; y: number } {
  const node = NODES[nodeId];
  const span = boardSize - padding * 2;
  const step = span / 6;
  return {
    x: padding + node.col * step,
    y: padding + node.row * step,
  };
}

/**
 * Deterministic 32-bit xorshift PRNG for Zobrist hashing keys.
 * Using a pair of 32-bit ints (hi, lo) gives fast, collision-free 64-bit hashes
 * without BigInt overhead inside tight alpha-beta search loops.
 */
function makePRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s >>> 0;
  };
}

const nextRand = makePRNG(0x9e3779b9);

export interface ZobristKeys {
  whitePieceLo: Uint32Array;
  whitePieceHi: Uint32Array;
  blackPieceLo: Uint32Array;
  blackPieceHi: Uint32Array;
  sideLo: number;
  sideHi: number;
  captureLo: number;
  captureHi: number;
  unplacedWhiteLo: Uint32Array;
  unplacedWhiteHi: Uint32Array;
  unplacedBlackLo: Uint32Array;
  unplacedBlackHi: Uint32Array;
}

function fillKeys(len: number): Uint32Array {
  const arr = new Uint32Array(len);
  for (let i = 0; i < len; i++) arr[i] = nextRand();
  return arr;
}

export const ZOBRIST: ZobristKeys = {
  whitePieceLo: fillKeys(BOARD_SIZE),
  whitePieceHi: fillKeys(BOARD_SIZE),
  blackPieceLo: fillKeys(BOARD_SIZE),
  blackPieceHi: fillKeys(BOARD_SIZE),
  sideLo: nextRand(),
  sideHi: nextRand(),
  captureLo: nextRand(),
  captureHi: nextRand(),
  unplacedWhiteLo: fillKeys(10),
  unplacedWhiteHi: fillKeys(10),
  unplacedBlackLo: fillKeys(10),
  unplacedBlackHi: fillKeys(10),
};

export function computeZobristKey(
  board: readonly (Player | null)[],
  currentPlayer: Player,
  captureMode: boolean,
  unplacedW: number,
  unplacedB: number
): string {
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    const p = board[i];
    if (p === 'W') {
      lo ^= ZOBRIST.whitePieceLo[i];
      hi ^= ZOBRIST.whitePieceHi[i];
    } else if (p === 'B') {
      lo ^= ZOBRIST.blackPieceLo[i];
      hi ^= ZOBRIST.blackPieceHi[i];
    }
  }
  if (currentPlayer === 'B') {
    lo ^= ZOBRIST.sideLo;
    hi ^= ZOBRIST.sideHi;
  }
  if (captureMode) {
    lo ^= ZOBRIST.captureLo;
    hi ^= ZOBRIST.captureHi;
  }
  lo ^= ZOBRIST.unplacedWhiteLo[unplacedW];
  hi ^= ZOBRIST.unplacedWhiteHi[unplacedW];
  lo ^= ZOBRIST.unplacedBlackLo[unplacedB];
  hi ^= ZOBRIST.unplacedBlackHi[unplacedB];
  return `${(hi >>> 0).toString(16)}_${(lo >>> 0).toString(16)}`;
}

export function getPositionSignature(
  board: readonly (Player | null)[],
  currentPlayer: Player,
  captureMode: boolean,
  unplacedW: number,
  unplacedB: number
): string {
  let s = '';
  for (let i = 0; i < BOARD_SIZE; i++) {
    s += board[i] ?? '.';
  }
  return `${s}|${currentPlayer}|${captureMode ? 1 : 0}|${unplacedW}|${unplacedB}`;
}
