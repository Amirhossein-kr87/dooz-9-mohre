import { X } from 'lucide-react';
import { useEffect } from 'react';
import { BoardThemeId, PiecePaletteId, PieceShapeId } from '../game/types';
import { ThemeStudio } from './ThemeStudio';

interface ThemeModalProps {
  open: boolean;
  boardTheme: BoardThemeId;
  piecePalette: PiecePaletteId;
  pieceShape: PieceShapeId;
  onChangeBoardTheme: (id: BoardThemeId) => void;
  onChangePiecePalette: (id: PiecePaletteId) => void;
  onChangePieceShape: (id: PieceShapeId) => void;
  onClose: () => void;
}

export function ThemeModal({
  open,
  boardTheme,
  piecePalette,
  pieceShape,
  onChangeBoardTheme,
  onChangePiecePalette,
  onChangePieceShape,
  onClose,
}: ThemeModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/10 text-right animate-sheet-enter sm:animate-modal-enter"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#CFC8BC] dark:bg-[#3A3530] mx-auto mt-2.5" />
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#261F18]/10 dark:border-[#FFF8EC]/8">
          <h2 id="theme-modal-title" className="text-lg font-bold tracking-tight">
            تم و ظاهر بازی
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تم‌ها"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B6257] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4">
          <ThemeStudio
            boardTheme={boardTheme}
            piecePalette={piecePalette}
            pieceShape={pieceShape}
            onChangeBoardTheme={onChangeBoardTheme}
            onChangePiecePalette={onChangePiecePalette}
            onChangePieceShape={onChangePieceShape}
            compact
          />
        </div>

        <div className="px-5 py-3.5 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-sm font-semibold transition-colors"
          >
            اعمال و بازگشت به بازی
          </button>
        </div>
      </div>
    </div>
  );
}
