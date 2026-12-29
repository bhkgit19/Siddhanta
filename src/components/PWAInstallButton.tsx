import { useState } from 'react';
import { Download, Share, X, Check } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  className?: string;
}

export function PWAInstallButton({ variant = 'card', className = '' }: PWAInstallButtonProps) {
  const { canInstall, hasNativePrompt, isIos, isInstalled, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div
        className={`flex items-center gap-2 rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-3 py-2 text-xs text-[var(--tone-positive)] ${className}`}
      >
        <Check className="h-3.5 w-3.5 shrink-0" />
        <span>Installed on this device</span>
      </div>
    );
  }

  if (!canInstall && variant === 'compact') return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await promptInstall();
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] ${className}`}
        >
          <Download className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Install App</span>
        </button>
      ) : (
        <div
          className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 ${className}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Add to Home Screen
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {hasNativePrompt
                  ? 'Install Siddhanta for one-tap full-screen access like a native app.'
                  : isIos
                    ? 'Pin Siddhanta to your iPhone or iPad Home Screen via Safari.'
                    : 'Open your browser menu and choose “Add to Home screen” or “Install app”.'}
              </p>
            </div>
            {canInstall && (
              <button
                type="button"
                onClick={handleClick}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-primary-hover)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install</span>
              </button>
            )}
          </div>
        </div>
      )}

      {showIosGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3
                id="ios-install-title"
                className="font-display text-xl font-semibold text-[var(--text-primary)]"
              >
                Install on iPhone or iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install guide"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-semibold text-[var(--accent-primary)]">
                  1
                </span>
                <span>
                  Tap the <Share className="inline h-3.5 w-3.5 text-[var(--accent-primary)]" />{' '}
                  <strong className="text-[var(--text-primary)]">Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-semibold text-[var(--accent-primary)]">
                  2
                </span>
                <span>
                  Scroll and tap{' '}
                  <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-semibold text-[var(--accent-primary)]">
                  3
                </span>
                <span>
                  Tap <strong className="text-[var(--text-primary)]">Add</strong> to launch
                  Siddhanta full screen anytime.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-5 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
