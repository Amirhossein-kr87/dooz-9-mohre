import { useEffect, useRef } from 'react';
import { MoveRecord } from '../game/types';
import { toFaDigits } from '../utils/fa';

interface MoveHistoryProps {
  history: MoveRecord[];
}

export function MoveHistory({ history }: MoveHistoryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history.length]);

  return (
    <div className="flex flex-col min-h-0 flex-1 rounded-xl bg-[#EAE5DC]/60 dark:bg-[#1B1917] ring-1 ring-[#261F18]/8 dark:ring-[#FFF8EC]/7">
      <div className="px-3.5 py-2 border-b border-[#261F18]/8 dark:border-[#FFF8EC]/7 flex items-center justify-between">
        <span className="text-xs font-medium text-[#5A5045] dark:text-[#B3AA9E]">
          تاریخچه حرکات
        </span>
        <span className="text-[11px] tabular-nums text-[#6B6257] dark:text-[#9A9084]">
          {toFaDigits(history.length)}
        </span>
      </div>
      <div
        ref={scrollRef}
        className="overflow-y-auto px-3 py-2 flex-1 min-h-[100px] max-h-[210px] space-y-1 text-xs tabular-nums"
      >
        {history.length === 0 ? (
          <p className="text-[#786E62] dark:text-[#8E8479] text-xs py-3 text-center">
            برای قرار دادن اولین مهره، روی یکی از تقاطع‌ها بزنید.
          </p>
        ) : (
          history.map((m) => (
            <div
              key={m.index}
              className="flex items-center justify-between gap-2 px-1.5 py-1 rounded hover:bg-[#261F18]/5 dark:hover:bg-[#FFF8EC]/5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#807568] w-6 shrink-0 text-right">
                  {toFaDigits(m.index)}.
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    m.player === 'W'
                      ? 'bg-[#F5EFE2] ring-1 ring-[#B8AA90]'
                      : 'bg-[#362E29] ring-[1.5px] ring-[#B5916D]'
                  }`}
                  aria-label={m.player === 'W' ? 'عاجی' : 'تیره'}
                />
                {(() => {
                  const hasMillTag = m.notation.endsWith(' (دوز!)');
                  const coord = hasMillTag
                    ? m.notation.slice(0, -' (دوز!)'.length)
                    : m.notation;
                  const tone =
                    m.type === 'CAPTURE'
                      ? 'text-[#C23B2F] dark:text-[#EE7367]'
                      : m.formedMill
                        ? 'text-[#9A681C] dark:text-[#F0BA5A] font-medium'
                        : 'text-[#2B251F] dark:text-[#E2DCD2]';
                  return (
                    <span className={`inline-flex items-center gap-1.5 min-w-0 ${tone}`}>
                      <span dir="ltr" className="truncate inline-block">
                        {coord}
                      </span>
                      {hasMillTag && (
                        <span className="shrink-0">(دوز!)</span>
                      )}
                    </span>
                  );
                })()}
              </div>
              <span className="text-[10px] text-[#807568] shrink-0">
                {m.phase === 'PLACING'
                  ? 'چیدمان'
                  : m.phase === 'MOVING'
                    ? 'حرکت'
                    : 'پرواز'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
