import { X } from 'lucide-react';
import { useEffect } from 'react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/10 text-right animate-modal-enter"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#261F18]/10 dark:border-[#FFF8EC]/8">
          <h2 id="rules-modal-title" className="text-xl font-bold tracking-tight">
            قوانین و آموزش بازی
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن قوانین"
            className="p-2 rounded-lg text-[#6B6257] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5 text-sm leading-relaxed text-[#4E453B] dark:text-[#C6BEB2]">
          {/* Mini visual diagrams */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-[#EFEBE2] dark:bg-[#262320] space-y-1.5">
              <svg viewBox="0 0 80 56" className="w-full h-11" aria-hidden="true">
                <line x1="12" y1="28" x2="68" y2="28" stroke="#8C6B4B" strokeWidth="3" strokeLinecap="round" />
                <line x1="12" y1="28" x2="68" y2="28" stroke="#D99A3B" strokeWidth="6" strokeOpacity="0.45" strokeLinecap="round" />
                <circle cx="16" cy="28" r="8" fill="#F8F3E8" stroke="#C5B9A2" strokeWidth="1.5" />
                <circle cx="40" cy="28" r="8" fill="#F8F3E8" stroke="#C5B9A2" strokeWidth="1.5" />
                <circle cx="64" cy="28" r="8" fill="#F8F3E8" stroke="#C5B9A2" strokeWidth="1.5" />
              </svg>
              <div className="text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7]">ساختن دوز</div>
            </div>

            <div className="p-3 rounded-xl bg-[#EFEBE2] dark:bg-[#262320] space-y-1.5">
              <svg viewBox="0 0 80 56" className="w-full h-11" aria-hidden="true">
                <line x1="16" y1="28" x2="64" y2="28" stroke="#8C6B4B" strokeWidth="3" strokeLinecap="round" />
                <circle cx="22" cy="28" r="8" fill="#F8F3E8" stroke="#C5B9A2" strokeWidth="1.5" />
                <path d="M35 28H48M48 28L43 23M48 28L43 33" stroke="#5FA67D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="60" cy="28" r="7" fill="none" stroke="#5FA67D" strokeWidth="2" strokeDasharray="3 3" />
              </svg>
              <div className="text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7]">لغزش روی خط</div>
            </div>

            <div className="p-3 rounded-xl bg-[#EFEBE2] dark:bg-[#262320] space-y-1.5">
              <svg viewBox="0 0 80 56" className="w-full h-11" aria-hidden="true">
                <circle cx="40" cy="28" r="14" fill="none" stroke="#E05245" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="40" cy="28" r="8.5" fill="#2E2723" stroke="#B5916D" strokeWidth="1.5" />
                <path d="M34 22L46 34M46 22L34 34" stroke="#E05245" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div className="text-xs font-medium text-[#1F1B17] dark:text-[#F3EFE7]">حذف مهره حریف</div>
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              ۱. مرحله چیدمان
            </h3>
            <p>
              هر بازیکن با ۹ مهره شروع می‌کند و مهره عاجی حرکت اول را انجام می‌دهد. بازیکنان به‌نوبت یک مهره روی یکی از تقاطع‌های خالی صفحه می‌گذارند تا هر ۱۸ مهره چیده شوند.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              ۲. مرحله حرکت
            </h3>
            <p>
              پس از قرار دادن همه مهره‌ها، هر بازیکن در نوبت خود یکی از مهره‌هایش را روی خط متصل به یک تقاطع خالی مجاور می‌لغزاند. خارج کردن یک مهره از دوز و بازگرداندن آن در نوبت بعدی، دوباره یک دوز جدید محسوب می‌شود.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              ۳. مرحله پرواز (قانون اختیاری پایانی)
            </h3>
            <p>
              هرگاه تعداد مهره‌های یک بازیکن به دقیقاً ۳ مهره کاهش یابد، می‌تواند با مهره‌هایش به هر تقاطع خالی روی صفحه بپرد («پرواز کند»). این قانون از بخش تنظیمات قابل فعال یا غیرفعال کردن است.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              ساختن دوز (قطار) و حذف مهره
            </h3>
            <p>
              با هم‌ردیف کردن سه مهره خود روی یک خط، یک «دوز» می‌سازید و بلافاصله باید یکی از مهره‌های حریف را حذف کنید. مهره‌هایی که داخل دوز حریف هستند تا زمانی که حریف مهره آزاد دیگری داشته باشد، قابل حذف نیستند.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              شرایط پیروزی و تساوی
            </h3>
            <p>
              اگر پس از پایان چیدمان مهره‌های حریف به ۲ مهره برسد یا حریف هیچ حرکت مجازی نداشته باشد، برنده می‌شوید. در صورت فعال بودن، ۵۰ حرکت پیاپی بدون حذف مهره یا تکرار سه‌باره یک وضعیت روی صفحه، بازی را مساوی می‌کند.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7]">
              انواع صفحه بازی
            </h3>
            <p>
              نسخه کلاسیک دارای ۳ مربع هم‌مرکز و ۴ خط عمود/افقی (۱۶ دوز) است. با انتخاب نسخه «مورب» در تنظیمات، ۴ خط مورب گوشه‌ها نیز اضافه می‌شود (۲۰ دوز).
            </p>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-sm font-medium transition-colors"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    </div>
  );
}
