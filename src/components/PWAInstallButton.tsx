import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
          compact
            ? 'px-2.5 py-1.5 text-xs text-[#9A681C] hover:bg-[#D99A3B]/12 dark:text-[#E5B057]'
            : 'w-full px-4 py-2.5 text-xs bg-[#EAE5DC] hover:bg-[#DFD9CE] text-[#1F1B17] dark:bg-[#25221E] dark:hover:bg-[#302B26] dark:text-[#F3EFE7]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>نصب بازی روی گوشی</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
            compact
              ? 'px-2.5 py-1.5 text-xs text-[#9A681C] hover:bg-[#D99A3B]/12 dark:text-[#E5B057]'
              : 'w-full px-4 py-2.5 text-xs bg-[#EAE5DC] hover:bg-[#DFD9CE] text-[#1F1B17] dark:bg-[#25221E] dark:hover:bg-[#302B26] dark:text-[#F3EFE7]'
          }`}
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>افزودن به صفحه اصلی</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/10 p-6 space-y-4 text-right animate-modal-enter"
            >
              <div className="flex items-center justify-between">
                <h2 id="ios-install-title" className="text-lg font-semibold">
                  نصب روی آیفون یا آیپد
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="بستن راهنمای نصب"
                  className="p-1.5 rounded-lg text-[#6B6257] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:bg-[#FFF8EC]/8"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#4E453B] dark:text-[#C6BEB2] list-decimal list-inside leading-relaxed">
                <li>
                  دکمه <strong>Share</strong> (اشتراک‌گذاری) در نوار پایین سافاری را بزنید.
                </li>
                <li>
                  گزینه <strong>Add to Home Screen</strong> را انتخاب کنید.
                </li>
                <li>
                  روی <strong>Add</strong> بزنید تا بازی به‌صورت آفلاین روی صفحه اصلی نصب شود.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-sm font-medium transition-colors"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
