import { WifiOff } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall.ts';

export function OfflineIndicator() {
  const { isOnline } = usePWAInstall();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 right-3 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-[var(--tone-warning-border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--tone-warning)] shadow-xl md:bottom-5"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        You’re offline. Saved views remain readable; live chart calculations resume when you reconnect.
      </span>
    </div>
  );
}
