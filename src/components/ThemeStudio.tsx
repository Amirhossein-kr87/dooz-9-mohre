import { Check, Palette, Shapes, Sparkles } from 'lucide-react';
import {
  BOARD_THEMES,
  getDiamondPoints,
  getOctagonPoints,
  getPiecePalette,
  getStarPoints,
  PIECE_PALETTES,
  PIECE_SHAPES,
} from '../game/themes';
import { BoardThemeId, PiecePaletteId, PieceShapeId } from '../game/types';
import { PieceTokenIcon } from './PieceTokenIcon';

interface ThemeStudioProps {
  boardTheme: BoardThemeId;
  piecePalette: PiecePaletteId;
  pieceShape: PieceShapeId;
  onChangeBoardTheme: (id: BoardThemeId) => void;
  onChangePiecePalette: (id: PiecePaletteId) => void;
  onChangePieceShape: (id: PieceShapeId) => void;
  compact?: boolean;
}

export function ThemeStudio({
  boardTheme,
  piecePalette,
  pieceShape,
  onChangeBoardTheme,
  onChangePiecePalette,
  onChangePieceShape,
  compact = false,
}: ThemeStudioProps) {
  const paletteDef = getPiecePalette(piecePalette);

  return (
    <div className={`text-right ${compact ? 'space-y-4' : 'space-y-5'}`}>
      {/* Board Themes */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A5045] dark:text-[#C5BCB0]">
          <Palette className="w-3.5 h-3.5 text-[#B87C24] dark:text-[#E5B057]" />
          <span>جنس و رنگ صفحه</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {BOARD_THEMES.map((t, idx) => {
            const selected = t.id === boardTheme;
            const isLastOdd = idx === BOARD_THEMES.length - 1 && BOARD_THEMES.length % 2 === 1;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeBoardTheme(t.id)}
                className={`${isLastOdd ? 'col-span-2' : ''} relative flex items-center gap-2 px-2.5 py-2 rounded-xl text-right transition-all ${
                  selected
                    ? 'bg-[#FAF8F4] dark:bg-[#2C2722] ring-2 ring-[#B87C24] dark:ring-[#E5B057] shadow-sm'
                    : 'bg-[#EAE5DC]/75 dark:bg-[#22201D] hover:bg-[#E1DBD0] dark:hover:bg-[#2A2723] ring-1 ring-[#261F18]/8 dark:ring-[#FFF8EC]/6'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {/* Live mini board swatch */}
                  <span
                    className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center shadow-inner relative overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${t.boardTop}, ${t.boardBottom})`,
                      border: `2px solid ${t.frameOuter}`,
                    }}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 36 36" className="w-5.5 h-5.5">
                      <rect
                        x="4"
                        y="4"
                        width="28"
                        height="28"
                        fill="none"
                        stroke={t.lineStroke}
                        strokeWidth="2.4"
                      />
                      <rect
                        x="11"
                        y="11"
                        width="14"
                        height="14"
                        fill="none"
                        stroke={t.inlayBorder}
                        strokeWidth="1.6"
                      />
                      <line
                        x1="4"
                        y1="4"
                        x2="32"
                        y2="4"
                        stroke={t.millGlow}
                        strokeWidth="2.2"
                        opacity="0.85"
                      />
                      <circle cx="4" cy="4" r="3" fill={paletteDef.W.faceMid} />
                      <circle cx="18" cy="4" r="3" fill={paletteDef.W.faceMid} />
                      <circle cx="32" cy="4" r="3" fill={paletteDef.W.faceMid} />
                      <circle cx="11" cy="25" r="3" fill={paletteDef.B.faceMid} stroke={paletteDef.B.rimTop} strokeWidth="0.9" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-[#1F1B17] dark:text-[#F3EFE7] leading-tight whitespace-nowrap">
                      {t.name}
                    </div>
                    <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] truncate">
                      {t.subtitle}
                    </div>
                  </div>
                </div>
                {selected && (
                  <span className="absolute -top-1.5 -left-1.5 w-4.5 h-4.5 rounded-full bg-[#B87C24] text-[#FFFBF4] flex items-center justify-center shadow-sm">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Piece Color Palettes */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A5045] dark:text-[#C5BCB0]">
          <Sparkles className="w-3.5 h-3.5 text-[#B87C24] dark:text-[#E5B057]" />
          <span>رنگ مهره‌ها</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {PIECE_PALETTES.map((p) => {
            const selected = p.id === piecePalette;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangePiecePalette(p.id)}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl transition-all ${
                  selected
                    ? 'bg-[#FAF8F4] dark:bg-[#2C2722] ring-2 ring-[#B87C24] dark:ring-[#E5B057] shadow-sm'
                    : 'bg-[#EAE5DC]/75 dark:bg-[#22201D] hover:bg-[#E1DBD0] dark:hover:bg-[#2A2723] ring-1 ring-[#261F18]/8 dark:ring-[#FFF8EC]/6'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <PieceTokenIcon player="W" size={26} paletteId={p.id} shapeId={pieceShape} />
                  <PieceTokenIcon player="B" size={26} paletteId={p.id} shapeId={pieceShape} />
                </div>
                <span className="text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7] whitespace-nowrap">
                  {p.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Piece Shapes */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A5045] dark:text-[#C5BCB0]">
          <Shapes className="w-3.5 h-3.5 text-[#B87C24] dark:text-[#E5B057]" />
          <span>شکل مهره‌ها</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {PIECE_SHAPES.map((s) => {
            const selected = s.id === pieceShape;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangePieceShape(s.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all text-right ${
                  selected
                    ? 'bg-[#FAF8F4] dark:bg-[#2C2722] ring-2 ring-[#B87C24] dark:ring-[#E5B057] shadow-sm'
                    : 'bg-[#EAE5DC]/75 dark:bg-[#22201D] hover:bg-[#E1DBD0] dark:hover:bg-[#2A2723] ring-1 ring-[#261F18]/8 dark:ring-[#FFF8EC]/6'
                }`}
              >
                <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                  {s.id === 'octagon' ? (
                    <polygon
                      points={getOctagonPoints(12)}
                      transform="translate(16,16)"
                      fill={paletteDef.B.faceMid}
                      stroke={paletteDef.B.rimTop}
                      strokeWidth="1.8"
                    />
                  ) : s.id === 'diamond' ? (
                    <polygon
                      points={getDiamondPoints(13)}
                      transform="translate(16,16)"
                      fill={paletteDef.B.faceMid}
                      stroke={paletteDef.B.rimTop}
                      strokeWidth="1.8"
                    />
                  ) : s.id === 'star' ? (
                    <polygon
                      points={getStarPoints(13, 9.2)}
                      transform="translate(16,16)"
                      fill={paletteDef.B.faceMid}
                      stroke={paletteDef.B.rimTop}
                      strokeWidth="1.5"
                    />
                  ) : (
                    <circle
                      cx="16"
                      cy="16"
                      r="11.5"
                      fill={paletteDef.B.faceMid}
                      stroke={paletteDef.B.rimTop}
                      strokeWidth="1.8"
                    />
                  )}
                </svg>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1F1B17] dark:text-[#F3EFE7] truncate">
                    {s.name}
                  </div>
                  <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] truncate">
                    {s.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
