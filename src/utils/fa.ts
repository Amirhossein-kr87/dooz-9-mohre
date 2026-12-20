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

export function getPlayerColorName(player: 'W' | 'B'): string {
  return player === 'W' ? 'عاجی' : 'تیره';
}
