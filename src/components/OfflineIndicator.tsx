import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1.5 rounded-lg bg-[#2B251F] text-[#F3EFE7] px-3 py-1.5 text-xs font-medium shadow-lg ring-1 ring-[#D99A3B]/45 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E5B057]" />
      <span>حالت آفلاین — آماده بازی</span>
    </div>
  );
}
