export type Player = 'W' | 'B';

export type Phase = 'PLACING' | 'MOVING' | 'FLYING';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'ai' | 'pvp';

export type BoardVariant = 'classic' | 'diagonal';

export type ThemeMode = 'dark' | 'light';

export type WinReason =
  | 'PIECES'
  | 'BLOCKED'
  | 'DRAW_50'
  | 'DRAW_REPETITION';

export interface GameSettings {
  mode: GameMode;
  difficulty: Difficulty;
  humanSide: Player;
  flyingEnabled: boolean;
  boardVariant: BoardVariant;
  draw50Enabled: boolean;
  repetitionDrawEnabled: boolean;
  showCoordinates: boolean;
  soundEnabled: boolean;
  theme: ThemeMode;
}

export interface NodeInfo {
  id: number;
  label: string;
  col: number;
  row: number;
  ring: 0 | 1 | 2;
  isMidpoint: boolean;
}

export interface MoveAction {
  type: 'PLACE' | 'MOVE' | 'CAPTURE';
  from: number | null;
  to: number;
  player: Player;
}

export interface MoveRecord {
  index: number;
  player: Player;
  type: 'PLACE' | 'MOVE' | 'CAPTURE';
  fromLabel: string | null;
  toLabel: string;
  formedMill: boolean;
  phase: Phase;
  notation: string;
}

export interface LastMoveTrail {
  type: 'PLACE' | 'MOVE' | 'CAPTURE';
  from: number | null;
  to: number;
  player: Player;
}

export interface PlayerStats {
  unplaced: number;
  onBoard: number;
  captured: number;
  millsFormed: number;
}

export interface GameState {
  board: (Player | null)[];
  pieceIds: (string | null)[];
  currentPlayer: Player;
  unplaced: Record<Player, number>;
  captured: Record<Player, number>;
  millsFormed: Record<Player, number>;
  phase: Phase;
  captureMode: boolean;
  winner: Player | 'DRAW' | null;
  winReason: WinReason | null;
  moveCount: number;
  pliesSinceCapture: number;
  positionCounts: Record<string, number>;
  lastMove: LastMoveTrail | null;
  lastActionMove: LastMoveTrail | null;
  lastFormedMills: number[][];
  moveHistory: MoveRecord[];
  startedAt: number;
  finishedAt: number | null;
  flyingEnabled: boolean;
  boardVariant: BoardVariant;
  draw50Enabled: boolean;
  repetitionDrawEnabled: boolean;
}

export interface MatchStats {
  wins: number;
  losses: number;
  draws: number;
  byDifficulty: Record<Difficulty, { wins: number; losses: number; draws: number }>;
}

export interface AISearchResult {
  move: MoveAction;
  depth: number;
  score: number;
  nodesSearched: number;
}

export const PIECES_PER_PLAYER = 9;
export const BOARD_SIZE = 24;
export const MAX_PLIES_WITHOUT_CAPTURE = 50;
