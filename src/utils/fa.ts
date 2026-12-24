import { Difficulty, PiecePaletteId, Player } from '../game/types';
import { getPiecePalette } from '../game/themes';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatFaDuration(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${toFaDigits(m)}:${toFaDigits(s.toString().padStart(2, '0'))}`;
}

export function getPlayerColorName(
  player: Player,
  paletteId: PiecePaletteId = 'classic'
): string {
  const p = getPiecePalette(paletteId);
  return player === 'W' ? p.whiteName : p.blackName;
}

export function getDifficultyLabel(difficulty: Difficulty): string {
  if (difficulty === 'easy') return 'آسان';
  if (difficulty === 'medium') return 'متوسط';
  if (difficulty === 'hard') return 'سخت';
  return 'غیرممکن';
}

export function getDifficultyHint(difficulty: Difficulty): string {
  if (difficulty === 'easy') return 'مبتدی';
  if (difficulty === 'medium') return 'متعادل';
  if (difficulty === 'hard') return 'حرفه‌ای';
  return 'استاد بزرگ';
}
