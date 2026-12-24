import { CheckCircle2, ChevronLeft, Puzzle } from 'lucide-react';
import { PuzzleDef, PUZZLES } from '../game/puzzles';
import { toFaDigits } from '../utils/fa';

interface PuzzlesViewProps {
  solvedIds: string[];
  onSelectPuzzle: (puzzle: PuzzleDef) => void;
}

export function PuzzlesView({ solvedIds, onSelectPuzzle }: PuzzlesViewProps) {
  const solvedSet = new Set(solvedIds);
  const solvedCount = PUZZLES.filter((p) => solvedSet.has(p.id)).length;
  const pct = Math.round((solvedCount / PUZZLES.length) * 100);

  return (
    <div className="space-y-4 text-right">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Puzzle className="w-4 h-4 text-[#B87C24] dark:text-[#E5B057]" />
            <h2 className="text-lg font-bold text-[#1F1B17] dark:text-[#F3EFE7]">
              چالش‌های معمایی
            </h2>
          </div>
          <span className="text-xs tabular-nums text-[#6B6257] dark:text-[#A79E92]">
            {toFaDigits(solvedCount)} از {toFaDigits(PUZZLES.length)} حل‌شده
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#EAE5DC] dark:bg-[#272420] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#B87C24] dark:bg-[#E5B057] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="space-y-2 lg:max-h-[52dvh] lg:overflow-y-auto pl-0.5">
        {PUZZLES.map((puzzle, idx) => {
          const isSolved = solvedSet.has(puzzle.id);
          return (
            <button
              key={puzzle.id}
              type="button"
              onClick={() => onSelectPuzzle(puzzle)}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[#EAE5DC]/75 hover:bg-[#E1DBD0] dark:bg-[#22201D] dark:hover:bg-[#2C2824] ring-1 ring-[#261F18]/8 dark:ring-[#FFF8EC]/6 text-right transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-sm font-bold tabular-nums ${
                    isSolved
                      ? 'bg-[#2D7A4F]/16 text-[#236B42] dark:bg-[#72C293]/18 dark:text-[#7ED9A4]'
                      : 'bg-[#FAF8F4] text-[#9A681C] dark:bg-[#2E2A25] dark:text-[#E5B057]'
                  }`}
                >
                  {isSolved ? (
                    <CheckCircle2 className="w-4.5 h-4.5" />
                  ) : (
                    toFaDigits(idx + 1)
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7] truncate">
                    <span className="truncate">{puzzle.title}</span>
                  </div>
                  <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084] flex items-center gap-1.5">
                    <span>{puzzle.difficultyLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{puzzle.variant === 'diagonal' ? 'مورب' : 'کلاسیک'}</span>
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#8C8275] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
