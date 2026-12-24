import { BoardVariant, MoveAction, Player } from './types';

export interface PuzzleDef {
  id: string;
  title: string;
  description: string;
  difficultyLabel: 'ساده' | 'متوسط' | 'پیشرفته';
  variant: BoardVariant;
  flyingEnabled: boolean;
  player: Player;
  unplaced: Record<Player, number>;
  /** Sparse placement map: nodeIndex -> 'W' | 'B' */
  pieces: Record<number, Player>;
  /** All accepted winning / mill-completing first moves */
  solutions: Array<{ type: 'PLACE' | 'MOVE'; from: number | null; to: number }>;
  hintText: string;
}

export const PUZZLES: readonly PuzzleDef[] = [
  {
    id: 'p1-first-mill',
    title: 'اولین دوز',
    description: 'با یک مهره در ضلع بالایی، دوز بسازید و مهره حریف را تهدید کنید.',
    difficultyLabel: 'ساده',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 7, B: 7 },
    pieces: { 0: 'W', 1: 'W', 8: 'B', 12: 'B' },
    solutions: [{ type: 'PLACE', from: null, to: 2 }],
    hintText: 'کناره‌های بالایی را کامل کنید (g7).',
  },
  {
    id: 'p2-cross-mill',
    title: 'ستون مرکزی',
    description: 'در مرحله چیدمان، ستون عمودی وسط را به دوز تبدیل کنید.',
    difficultyLabel: 'ساده',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 6, B: 6 },
    pieces: { 1: 'W', 9: 'W', 14: 'W', 0: 'B', 4: 'B', 12: 'B' },
    solutions: [{ type: 'PLACE', from: null, to: 17 }],
    hintText: 'دومین ردیف عمودی را با d5 ببندید.',
  },
  {
    id: 'p3-diagonal-strike',
    title: 'ضربه مورب',
    description: 'در صفحه مورب (۲۰ دوز)، یک خط اریب طلایی کامل کنید.',
    difficultyLabel: 'ساده',
    variant: 'diagonal',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 7, B: 7 },
    pieces: { 0: 'W', 8: 'W', 1: 'B', 3: 'B' },
    solutions: [{ type: 'PLACE', from: null, to: 16 }],
    hintText: 'به گوشه داخلی بالا-چپ (c5) توجه کنید.',
  },
  {
    id: 'p4-block-mill',
    title: 'دفاع طلایی',
    description: 'حریف یک قدم با دوز فاصله دارد؛ دقیقاً خانه درست را ببندید!',
    difficultyLabel: 'متوسط',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 6, B: 6 },
    pieces: { 0: 'B', 1: 'B', 14: 'B', 8: 'W', 10: 'W', 12: 'W' },
    solutions: [{ type: 'PLACE', from: null, to: 2 }],
    hintText: 'دوز بالا (a7-d7-g7) را روی g7 متوقف کنید.',
  },
  {
    id: 'p5-slide-win',
    title: 'لغزش پایانی',
    description: 'با سر دادن یکی از مهره‌ها دوز بسازید و حریف را به ۲ مهره برسانید!',
    difficultyLabel: 'متوسط',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 0, B: 0 },
    pieces: { 0: 'W', 1: 'W', 3: 'W', 16: 'W', 8: 'B', 12: 'B', 14: 'B' },
    solutions: [{ type: 'MOVE', from: 3, to: 2 }],
    hintText: 'مهره g4 را یک خانه بالا بلغزانید.',
  },
  {
    id: 'p6-reopen-mill',
    title: 'دوز بازشونده',
    description: 'یک دوز کامل دارید؛ مهره‌ای را که مسیر را باز می‌کند به دوز دوم ببرید.',
    difficultyLabel: 'متوسط',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 0, B: 0 },
    pieces: { 0: 'W', 1: 'W', 2: 'W', 17: 'W', 8: 'B', 12: 'B', 14: 'B', 20: 'B' },
    solutions: [{ type: 'MOVE', from: 1, to: 9 }],
    hintText: 'از d7 به d6 بروید تا ستون وسط در حرکت بعدی آماده شود.',
  },
  {
    id: 'p7-flying-rescue',
    title: 'پرواز نجات‌بخش',
    description: 'فقط ۳ مهره برایتان مانده؛ با پرواز مستقیم روی هدف، بازی را ببرید!',
    difficultyLabel: 'پیشرفته',
    variant: 'classic',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 0, B: 0 },
    pieces: { 0: 'W', 1: 'W', 16: 'W', 8: 'B', 12: 'B', 14: 'B' },
    solutions: [{ type: 'MOVE', from: 16, to: 2 }],
    hintText: 'مهره تنها در c5 را به g7 پرواز دهید.',
  },
  {
    id: 'p8-diagonal-checkmate',
    title: 'تکمیل قطر',
    description: 'در صفحه مورب، مهره عاجی را سر بدهید و پیروزی قطعی بگیرید.',
    difficultyLabel: 'پیشرفته',
    variant: 'diagonal',
    flyingEnabled: true,
    player: 'W',
    unplaced: { W: 0, B: 0 },
    pieces: { 0: 'W', 8: 'W', 23: 'W', 4: 'W', 10: 'B', 12: 'B', 14: 'B' },
    solutions: [{ type: 'MOVE', from: 23, to: 16 }],
    hintText: 'مهره c4 را به گوشه داخلی c5 بلغزانید.',
  },
];

export function isPuzzleSolution(puzzle: PuzzleDef, action: MoveAction): boolean {
  return puzzle.solutions.some(
    (s) => s.type === action.type && s.from === action.from && s.to === action.to
  );
}
