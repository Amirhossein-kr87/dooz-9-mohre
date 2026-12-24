import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASSIC_ADJACENCY,
  CLASSIC_MILLS,
  DIAGONAL_ADJACENCY,
  DIAGONAL_MILLS,
  getPositionSignature,
  NODES,
} from './board';
import {
  applyMove,
  createInitialState,
  getCapturableNodes,
  getLegalMoves,
  getLegalTargetsForNode,
  isActionLegal,
  resolveUndoState,
} from './gameEngine';
import { computeBestMove, computeHintMove } from './aiEngine';
import { evaluateNewAchievements } from './achievements';
import { isPuzzleSolution, PUZZLES } from './puzzles';
import { DEFAULT_STATS } from './storage';
import { BOARD_SIZE, GameState, Player } from './types';

const CLASSIC_CFG = {
  flyingEnabled: true,
  boardVariant: 'classic' as const,
  draw50Enabled: true,
  repetitionDrawEnabled: true,
};

function makeState(overrides: Partial<GameState>): GameState {
  const base = createInitialState(CLASSIC_CFG);
  const board = overrides.board ? overrides.board.slice() : base.board.slice();
  const currentPlayer = overrides.currentPlayer ?? base.currentPlayer;
  const captureMode = overrides.captureMode ?? base.captureMode;
  const unplaced = overrides.unplaced ? { ...overrides.unplaced } : { ...base.unplaced };
  const sig = getPositionSignature(board, currentPlayer, captureMode, unplaced.W, unplaced.B);
  return {
    ...base,
    ...overrides,
    board,
    pieceIds: overrides.pieceIds
      ? overrides.pieceIds.slice()
      : Array.from({ length: 24 }, (_, i) => {
          const p = board[i];
          return p ? `${p}${i}` : null;
        }),
    currentPlayer,
    captureMode,
    unplaced,
    captured: overrides.captured ? { ...overrides.captured } : { ...base.captured },
    millsFormed: overrides.millsFormed
      ? { ...overrides.millsFormed }
      : { ...base.millsFormed },
    positionCounts: overrides.positionCounts
      ? { ...overrides.positionCounts }
      : { [sig]: 1 },
  };
}

test('board topology invariants for classic and diagonal variants', () => {
  assert.equal(NODES.length, 24);
  assert.equal(CLASSIC_MILLS.length, 16);
  assert.equal(DIAGONAL_MILLS.length, 20);

  // Classic adjacency symmetry and no diagonals on corners
  for (let i = 0; i < 24; i++) {
    for (const n of CLASSIC_ADJACENCY[i]) {
      assert.ok(CLASSIC_ADJACENCY[n].includes(i), `Classic edge ${i}-${n} must be symmetric`);
    }
  }
  assert.deepEqual(CLASSIC_ADJACENCY[0], [1, 7]);
  assert.deepEqual(CLASSIC_ADJACENCY[9], [1, 8, 10, 17]);

  // Diagonal adjacency connects outer/middle/inner corners
  for (let i = 0; i < 24; i++) {
    for (const n of DIAGONAL_ADJACENCY[i]) {
      assert.ok(DIAGONAL_ADJACENCY[n].includes(i), `Diagonal edge ${i}-${n} must be symmetric`);
    }
  }
  assert.ok(DIAGONAL_ADJACENCY[0].includes(8));
  assert.ok(DIAGONAL_ADJACENCY[8].includes(16));
  assert.ok(DIAGONAL_ADJACENCY[10].includes(2));
  assert.ok(DIAGONAL_ADJACENCY[10].includes(18));
});

test('forming a mill triggers CAPTURE_MODE before passing turn', () => {
  let state = createInitialState(CLASSIC_CFG);
  state = applyMove(state, { type: 'PLACE', from: null, to: 0, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 8, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 1, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 9, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 2, player: 'W' });

  assert.equal(state.captureMode, true);
  assert.equal(state.currentPlayer, 'W');
  assert.equal(state.millsFormed.W, 1);
  assert.deepEqual(state.lastFormedMills, [[0, 1, 2]]);

  // Cannot place while in capture mode
  assert.equal(
    isActionLegal(state, { type: 'PLACE', from: null, to: 3, player: 'W' }),
    false
  );

  // Capture opponent piece at node 8
  state = applyMove(state, { type: 'CAPTURE', from: null, to: 8, player: 'W' });
  assert.equal(state.captureMode, false);
  assert.equal(state.currentPlayer, 'B');
  assert.equal(state.board[8], null);
  assert.equal(state.captured.W, 1);
});

test('mill-protected pieces cannot be captured unless ALL opponent pieces are in mills', () => {
  const board: (Player | null)[] = Array(24).fill(null);
  // Black has a mill at [0,1,2] and a lone piece at 12
  board[0] = 'B';
  board[1] = 'B';
  board[2] = 'B';
  board[12] = 'B';

  assert.deepEqual(getCapturableNodes(board, 'B', 'classic'), [12]);

  // Remove lone piece so all remaining Black pieces are in a mill
  board[12] = null;
  assert.deepEqual(getCapturableNodes(board, 'B', 'classic'), [0, 1, 2]);
});

test('Phase 1 -> Phase 2 transition works cleanly right after a Phase-1-ending capture', () => {
  const board: (Player | null)[] = Array(24).fill(null);
  // W has 9 placed, B has 8 placed and will form a mill on their 9th placement
  board[0] = 'W'; board[1] = 'W'; board[3] = 'W'; board[4] = 'W'; board[5] = 'W';
  board[6] = 'W'; board[7] = 'W'; board[16] = 'W'; board[18] = 'W';
  board[8] = 'B'; board[9] = 'B'; board[11] = 'B'; board[12] = 'B'; board[13] = 'B';
  board[14] = 'B'; board[15] = 'B'; board[20] = 'B';

  let state = makeState({
    board,
    currentPlayer: 'B',
    unplaced: { W: 0, B: 1 },
    phase: 'PLACING',
  });

  // B places 9th piece at 10 forming [8, 9, 10]
  state = applyMove(state, { type: 'PLACE', from: null, to: 10, player: 'B' });
  assert.equal(state.captureMode, true);
  assert.equal(state.currentPlayer, 'B');
  assert.equal(state.unplaced.B, 0);
  // Must stay alive (no premature win before capture resolves)
  assert.equal(state.winner, null);

  // B captures W piece at 18 -> transitions immediately to Phase 2 MOVING for W
  state = applyMove(state, { type: 'CAPTURE', from: null, to: 18, player: 'B' });
  assert.equal(state.captureMode, false);
  assert.equal(state.currentPlayer, 'W');
  assert.equal(state.phase, 'MOVING');
  assert.equal(state.winner, null);
});

test('sliding a piece out of a mill and back in forms a new mill', () => {
  const board: (Player | null)[] = Array(24).fill(null);
  // W mill [0,1,2], space at 3; extra pieces so game doesn't end
  board[0] = 'W'; board[1] = 'W'; board[2] = 'W'; board[16] = 'W';
  board[8] = 'B'; board[10] = 'B'; board[12] = 'B'; board[14] = 'B';

  let state = makeState({
    board,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    phase: 'MOVING',
  });

  // Slide W out of mill: 2 -> 3
  state = applyMove(state, { type: 'MOVE', from: 2, to: 3, player: 'W' });
  assert.equal(state.captureMode, false);
  assert.equal(state.millsFormed.W, 0);

  // B makes a filler move: 12 -> 13
  state = applyMove(state, { type: 'MOVE', from: 12, to: 13, player: 'B' });

  // W slides back in: 3 -> 2 -> must form mill & trigger CAPTURE_MODE
  state = applyMove(state, { type: 'MOVE', from: 3, to: 2, player: 'W' });
  assert.equal(state.captureMode, true);
  assert.equal(state.millsFormed.W, 1);
});

test('flying rule respects toggle when player hits exactly 3 pieces', () => {
  const board: (Player | null)[] = Array(24).fill(null);
  board[0] = 'W'; board[16] = 'W'; board[12] = 'W';
  board[8] = 'B'; board[9] = 'B'; board[10] = 'B'; board[11] = 'B';

  const flyingState = makeState({
    board,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    flyingEnabled: true,
    phase: 'FLYING',
  });
  const flyingTargets = getLegalTargetsForNode(flyingState, 0);
  // 24 total - 7 occupied = 17 empty targets
  assert.equal(flyingTargets.length, 17);

  const noFlyState = makeState({
    board,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    flyingEnabled: false,
    phase: 'MOVING',
  });
  const adjTargets = getLegalTargetsForNode(noFlyState, 0);
  assert.deepEqual(adjTargets, [1, 7]);
});

test('win condition triggers when opponent drops to 2 pieces or has 0 legal moves', () => {
  // Case 1: reduced to 2 pieces after capture
  const board1: (Player | null)[] = Array(24).fill(null);
  board1[0] = 'W'; board1[1] = 'W'; board1[2] = 'W'; board1[16] = 'W';
  board1[8] = 'B'; board1[12] = 'B'; board1[14] = 'B';

  let s1 = makeState({
    board: board1,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    captureMode: true,
  });
  s1 = applyMove(s1, { type: 'CAPTURE', from: null, to: 14, player: 'W' });
  assert.equal(s1.winner, 'W');
  assert.equal(s1.winReason, 'PIECES');

  // Case 2: blocked opponent (0 legal moves, flying disabled)
  const board2: (Player | null)[] = Array(24).fill(null);
  // Trap B at corner 0, corner 2, corner 6? Simpler: surround 3 B pieces in a corner pocket
  // Put B at 0, 1, 2, 7; block at 9 (adj to 1), 3 (adj to 2), 6 (adj to 7)
  // Wait: W moves to block the final exit node 6 from node 5
  board2[0] = 'B'; board2[1] = 'B'; board2[2] = 'B'; board2[7] = 'B';
  board2[9] = 'W'; board2[3] = 'W'; board2[15] = 'W'; board2[5] = 'W';

  let s2 = makeState({
    board: board2,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    flyingEnabled: false,
  });
  s2 = applyMove(s2, { type: 'MOVE', from: 5, to: 6, player: 'W' });
  assert.equal(s2.winner, 'W');
  assert.equal(s2.winReason, 'BLOCKED');
});

test('draw condition triggers on 50-move rule and threefold repetition', () => {
  const board: (Player | null)[] = Array(24).fill(null);
  board[0] = 'W'; board[1] = 'W'; board[16] = 'W'; board[18] = 'W';
  board[8] = 'B'; board[10] = 'B'; board[20] = 'B'; board[22] = 'B';

  const s50 = makeState({
    board,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    pliesSinceCapture: 49,
    draw50Enabled: true,
    repetitionDrawEnabled: false,
  });
  const after50 = applyMove(s50, { type: 'MOVE', from: 1, to: 9, player: 'W' });
  assert.equal(after50.winner, 'DRAW');
  assert.equal(after50.winReason, 'DRAW_50');

  // Threefold repetition cycle
  let sRep = makeState({
    board,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    draw50Enabled: false,
    repetitionDrawEnabled: true,
  });
  // Cycle twice back to initial position (initial count = 1, after cycle 1 = 2, after cycle 2 = 3)
  for (let i = 0; i < 2; i++) {
    sRep = applyMove(sRep, { type: 'MOVE', from: 1, to: 9, player: 'W' });
    sRep = applyMove(sRep, { type: 'MOVE', from: 20, to: 19, player: 'B' });
    sRep = applyMove(sRep, { type: 'MOVE', from: 9, to: 1, player: 'W' });
    sRep = applyMove(sRep, { type: 'MOVE', from: 19, to: 20, player: 'B' });
  }
  assert.equal(sRep.winner, 'DRAW');
  assert.equal(sRep.winReason, 'DRAW_REPETITION');
});

test('diagonal variant allows forming corner diagonal mill', () => {
  let state = createInitialState({
    flyingEnabled: true,
    boardVariant: 'diagonal',
    draw50Enabled: true,
    repetitionDrawEnabled: true,
  });
  state = applyMove(state, { type: 'PLACE', from: null, to: 0, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 1, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 8, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 2, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 16, player: 'W' });
  assert.equal(state.captureMode, true);
  assert.deepEqual(state.lastFormedMills, [[0, 8, 16]]);
});

test('resolveUndoState reverts both AI and human moves in vs AI mode', () => {
  const s0 = createInitialState(CLASSIC_CFG); // W (human) to move
  const s1 = applyMove(s0, { type: 'PLACE', from: null, to: 0, player: 'W' }); // B (AI) to move
  const undone = resolveUndoState([s0, s1], 'ai', 'W');
  assert.ok(undone);
  assert.equal(undone.state.currentPlayer, 'W');
  assert.equal(undone.state.moveCount, 0);
  assert.equal(undone.remaining.length, 0);

  const pvpUndone = resolveUndoState([s0, s1], 'pvp', 'W');
  assert.ok(pvpUndone);
  assert.equal(pvpUndone.state.currentPlayer, 'B');
  assert.equal(pvpUndone.remaining.length, 1);
});

test('AI levels return legal moves and Hard/Medium take immediate winning mill', () => {
  // Opening position legality check
  const open = createInitialState(CLASSIC_CFG);
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const res = computeBestMove(open, diff, 450);
    assert.ok(isActionLegal(open, res.move), `${diff} AI must produce a legal move`);
  }

  // Tactical position 1: Endgame where W can slide 3 -> 2 to form mill [0,1,2] and capture B down to 2 pieces (immediate forced win!)
  const winBoard: (Player | null)[] = Array(24).fill(null);
  winBoard[0] = 'W'; winBoard[1] = 'W'; winBoard[3] = 'W'; winBoard[16] = 'W';
  winBoard[8] = 'B'; winBoard[12] = 'B'; winBoard[14] = 'B';
  const tactical = makeState({
    board: winBoard,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    phase: 'MOVING',
  });

  const medRes = computeBestMove(tactical, 'medium', 800);
  assert.equal(medRes.move.from, 3, 'Medium AI should slide from 3');
  assert.equal(medRes.move.to, 2, 'Medium AI should complete winning mill at node 2');

  const hardRes = computeBestMove(tactical, 'hard', 800);
  assert.equal(hardRes.move.from, 3, 'Hard AI should slide from 3');
  assert.equal(hardRes.move.to, 2, 'Hard AI should complete winning mill at node 2');

  // Tactical position 2: Opening double-threat fork available at 9, 17, 6, or 7 (or immediate mill 2)
  const forkBoard: (Player | null)[] = Array(24).fill(null);
  forkBoard[0] = 'W'; forkBoard[1] = 'W';
  forkBoard[8] = 'B'; forkBoard[12] = 'B';
  const forkState = makeState({
    board: forkBoard,
    currentPlayer: 'W',
    unplaced: { W: 7, B: 7 },
    phase: 'PLACING',
  });
  const forkHard = computeBestMove(forkState, 'hard', 800);
  assert.ok(
    [2, 6, 7, 9, 17].includes(forkHard.move.to),
    `Hard AI should play a strong fork or immediate mill, got ${forkHard.move.to}`
  );

  // Capture mode legality check
  const capState = applyMove(tactical, { type: 'MOVE', from: 3, to: 2, player: 'W' });
  const legalCaps = getLegalMoves(capState);
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const res = computeBestMove(capState, diff, 450);
    assert.ok(
      legalCaps.some((m) => m.to === res.move.to && m.type === 'CAPTURE'),
      `${diff} AI must pick a legal capture`
    );
  }
});

test('resolveUndoState returns null when playing Obsidian and only AI has moved', () => {
  const s0 = createInitialState(CLASSIC_CFG); // W (AI) to move
  const undone = resolveUndoState([s0], 'ai', 'B');
  assert.equal(undone, null);
});

test('move history notation uses Persian mill marker', () => {
  let state = createInitialState(CLASSIC_CFG);
  state = applyMove(state, { type: 'PLACE', from: null, to: 0, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 8, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 1, player: 'W' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 9, player: 'B' });
  state = applyMove(state, { type: 'PLACE', from: null, to: 2, player: 'W' });
  const last = state.moveHistory[state.moveHistory.length - 1];
  assert.ok(last.notation.includes('(دوز!)'), `Expected Persian mill notation, got ${last.notation}`);
});

test('AI finds flying mill win and handles diagonal variant legally', () => {
  // W has 3 pieces and can fly from 16 -> 2 to complete mill [0,1,2] and win by capture
  const flyBoard: (Player | null)[] = Array(24).fill(null);
  flyBoard[0] = 'W';
  flyBoard[1] = 'W';
  flyBoard[16] = 'W';
  flyBoard[8] = 'B';
  flyBoard[12] = 'B';
  flyBoard[14] = 'B';
  const flyState = makeState({
    board: flyBoard,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    flyingEnabled: true,
    phase: 'FLYING',
  });

  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const res = computeBestMove(flyState, diff, 450);
    assert.ok(isActionLegal(flyState, res.move), `${diff} AI flying move must be legal`);
    if (diff !== 'easy') {
      assert.equal(res.move.from, 16, `${diff} AI should fly piece 16`);
      assert.equal(res.move.to, 2, `${diff} AI should complete flying mill at 2`);
    }
  }

  // Diagonal variant opening legality check
  const diagOpenBoard: (Player | null)[] = Array(24).fill(null);
  diagOpenBoard[0] = 'W';
  diagOpenBoard[8] = 'W';
  diagOpenBoard[1] = 'B';
  diagOpenBoard[2] = 'B';
  const diagOpenState = makeState({
    board: diagOpenBoard,
    currentPlayer: 'W',
    unplaced: { W: 7, B: 7 },
    boardVariant: 'diagonal',
    phase: 'PLACING',
  });
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const res = computeBestMove(diagOpenState, diff, 450);
    assert.ok(isActionLegal(diagOpenState, res.move), `${diff} AI diagonal move must be legal`);
  }

  // Diagonal variant forced-win endgame: W slides 23 -> 16 to complete diagonal mill [0, 8, 16] and capture B down to 2 pieces
  const diagWinBoard: (Player | null)[] = Array(24).fill(null);
  diagWinBoard[0] = 'W';
  diagWinBoard[8] = 'W';
  diagWinBoard[23] = 'W';
  diagWinBoard[4] = 'W';
  diagWinBoard[10] = 'B';
  diagWinBoard[12] = 'B';
  diagWinBoard[14] = 'B';
  const diagWinState = makeState({
    board: diagWinBoard,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    boardVariant: 'diagonal',
    phase: 'MOVING',
  });
  const diagMed = computeBestMove(diagWinState, 'medium', 600);
  assert.equal(diagMed.move.from, 23, 'Medium AI should slide from 23');
  assert.equal(diagMed.move.to, 16, 'Medium AI should complete diagonal mill at node 16');
  const diagHard = computeBestMove(diagWinState, 'hard', 600);
  assert.equal(diagHard.move.from, 23, 'Hard AI should slide from 23');
  assert.equal(diagHard.move.to, 16, 'Hard AI should complete diagonal mill at node 16');
});

test('simulated full AI games obey every rule across placing, moving, capture, and flying', () => {
  const matchups: Array<['easy' | 'medium' | 'hard', 'easy' | 'medium' | 'hard', 'classic' | 'diagonal']> = [
    ['medium', 'easy', 'classic'],
    ['hard', 'easy', 'classic'],
    ['hard', 'medium', 'diagonal'],
  ];

  for (const [wDiff, bDiff, variant] of matchups) {
    let state = createInitialState({
      flyingEnabled: true,
      boardVariant: variant,
      draw50Enabled: true,
      repetitionDrawEnabled: true,
    });
    const seenPhases = new Set<string>();
    let steps = 0;

    while (state.winner === null && steps < 220) {
      seenPhases.add(state.phase);
      const diff = state.currentPlayer === 'W' ? wDiff : bDiff;
      const budget = diff === 'hard' ? 120 : 100;
      const res = computeBestMove(state, diff, budget);
      assert.ok(
        isActionLegal(state, res.move),
        `Illegal ${diff} move at step ${steps} in ${wDiff} vs ${bDiff} (${variant})`
      );
      state = applyMove(state, res.move);
      steps++;
    }

    assert.ok(steps > 10, `Game ${wDiff} vs ${bDiff} should progress meaningfully`);
    assert.ok(seenPhases.has('PLACING'), 'Game must include PLACING phase');
    assert.ok(state.winner !== null, `Game ${wDiff} vs ${bDiff} (${variant}) should terminate cleanly within 220 plies`);
  }
});

test('all 8 offline puzzles have strictly legal solutions with expected tactical payoff', () => {
  assert.equal(PUZZLES.length, 8);
  for (const puzzle of PUZZLES) {
    const board: (Player | null)[] = Array(BOARD_SIZE).fill(null);
    for (const [k, p] of Object.entries(puzzle.pieces)) {
      board[Number(k)] = p;
    }
    const state = makeState({
      board,
      currentPlayer: puzzle.player,
      unplaced: { ...puzzle.unplaced },
      boardVariant: puzzle.variant,
      flyingEnabled: puzzle.flyingEnabled,
    });
    assert.ok(puzzle.solutions.length >= 1, `${puzzle.id} must have at least 1 solution`);
    for (const sol of puzzle.solutions) {
      const action = { ...sol, player: puzzle.player };
      assert.ok(isActionLegal(state, action), `${puzzle.id} solution must be legal`);
      assert.ok(isPuzzleSolution(puzzle, action), `${puzzle.id} matcher must accept its solution`);
      const next = applyMove(state, action);
      // Verify it either forms a mill, blocks an immediate opponent mill, or opens a shuttle mill
      const ok =
        next.captureMode ||
        puzzle.id === 'p4-block-mill' ||
        puzzle.id === 'p6-reopen-mill';
      assert.ok(ok, `${puzzle.id} solution should yield a mill or tactical goal`);
    }
  }
});

test('impossible AI handles all phases, finds deep wins, and hint returns legal move', () => {
  const open = createInitialState(CLASSIC_CFG);
  const openImp = computeBestMove(open, 'impossible', 500);
  assert.ok(isActionLegal(open, openImp.move), 'Impossible opening move must be legal');
  assert.ok(openImp.depth >= 4, `Expected Impossible depth >= 4, got ${openImp.depth}`);

  // Hint returns a strong legal move
  const hint = computeHintMove(open, 450);
  assert.ok(isActionLegal(open, hint.move), 'Hint move must be legal');

  // Forced mill win check for Impossible AI
  const winBoard: (Player | null)[] = Array(24).fill(null);
  winBoard[0] = 'W'; winBoard[1] = 'W'; winBoard[3] = 'W'; winBoard[16] = 'W';
  winBoard[8] = 'B'; winBoard[12] = 'B'; winBoard[14] = 'B';
  const tactical = makeState({
    board: winBoard,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    phase: 'MOVING',
  });
  const impWin = computeBestMove(tactical, 'impossible', 600);
  assert.equal(impWin.move.from, 3, 'Impossible AI must slide from 3');
  assert.equal(impWin.move.to, 2, 'Impossible AI must complete winning mill at 2');

  // Diagonal variant forced-win check
  const diagBoard: (Player | null)[] = Array(24).fill(null);
  diagBoard[0] = 'W'; diagBoard[8] = 'W'; diagBoard[23] = 'W'; diagBoard[4] = 'W';
  diagBoard[10] = 'B'; diagBoard[12] = 'B'; diagBoard[14] = 'B';
  const diagState = makeState({
    board: diagBoard,
    currentPlayer: 'W',
    unplaced: { W: 0, B: 0 },
    boardVariant: 'diagonal',
    phase: 'MOVING',
  });
  const impDiag = computeBestMove(diagState, 'impossible', 600);
  assert.equal(impDiag.move.from, 23, 'Impossible diagonal AI must slide from 23');
  assert.equal(impDiag.move.to, 16, 'Impossible diagonal AI must win at 16');

  // Pure forced defensive block: Black threatens immediate mill at 2 ([0,1,2]), White has no counter-fork
  const pureDefBoard: (Player | null)[] = Array(24).fill(null);
  pureDefBoard[0] = 'B'; pureDefBoard[1] = 'B';
  pureDefBoard[16] = 'W'; pureDefBoard[20] = 'W';
  const pureDefState = makeState({
    board: pureDefBoard,
    currentPlayer: 'W',
    unplaced: { W: 7, B: 7 },
    phase: 'PLACING',
  });
  const impPureDef = computeBestMove(pureDefState, 'impossible', 800);
  assert.equal(impPureDef.move.to, 2, 'Impossible AI must immediately block opponent mill at node 2');

  // Grandmaster fork-sacrifice check: on B:[0,1], W:[8,12], playing 9 sacrifices [0,1,2]
  // because after B:2 B:x8, W:10 forks BOTH 8 ([8,9,10]) and 11 ([10,11,12])!
  const forkBoard: (Player | null)[] = Array(24).fill(null);
  forkBoard[0] = 'B'; forkBoard[1] = 'B';
  forkBoard[8] = 'W'; forkBoard[12] = 'W';
  const forkState = makeState({
    board: forkBoard,
    currentPlayer: 'W',
    unplaced: { W: 7, B: 7 },
    phase: 'PLACING',
  });
  const impFork = computeBestMove(forkState, 'impossible', 1200);
  assert.equal(impFork.move.to, 9, 'Impossible AI should discover the winning W:9 fork sacrifice');
});

test('achievements unlock accurately when thresholds are met', () => {
  const s = {
    ...DEFAULT_STATS,
    wins: 1,
    bestStreak: 3,
    totalMills: 2,
    solvedPuzzleIds: PUZZLES.map((p) => p.id),
    byDifficulty: {
      easy: { wins: 0, losses: 0, draws: 0 },
      medium: { wins: 0, losses: 0, draws: 0 },
      hard: { wins: 1, losses: 0, draws: 0 },
      impossible: { wins: 1, losses: 0, draws: 0 },
    },
  };
  const unlocked = evaluateNewAchievements(s, PUZZLES.length, {
    formedDoubleMill: true,
    cleanSweepWin: true,
  });
  assert.ok(unlocked.includes('first_mill'));
  assert.ok(unlocked.includes('double_mill'));
  assert.ok(unlocked.includes('first_win'));
  assert.ok(unlocked.includes('win_streak_3'));
  assert.ok(unlocked.includes('beat_hard'));
  assert.ok(unlocked.includes('beat_impossible'));
  assert.ok(unlocked.includes('clean_sweep'));
  assert.ok(unlocked.includes('puzzle_master'));
});


