import React, { useState } from 'react';
import { X, Lock, Unlock, Download, LogOut, Cloud, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { generateRecoveryKey } from '../crypto/vault';
import { useModalA11y } from '../utils/useModalA11y';
import { useI18n } from '../i18n/I18nContext';

interface VaultDrawerProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  hasCloudVaultMeta: boolean;
  vaultUnlocked: boolean;
  pendingWriteCount?: number;
  clearLocalOnLock?: boolean;
  onToggleClearLocalOnLock?: (next: boolean) => void;
  onClearLocalCache?: () => void;
  onRetryPendingWrites?: () => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateVault: (passphrase: string) => Promise<void>;
  onUnlockVault: (passphrase: string) => Promise<void>;
  onLockVault: () => void;
}

export const VaultDrawer: React.FC<VaultDrawerProps> = ({
  open,
  onClose,
  user,
  hasCloudVaultMeta,
  vaultUnlocked,
  pendingWriteCount = 0,
  clearLocalOnLock = false,
  onToggleClearLocalOnLock,
  onClearLocalCache,
  onRetryPendingWrites,
  onGoogleSignIn,
  onSignOut,
  onCreateVault,
  onUnlockVault,
  onLockVault,
}) => {
  const drawerRef = useModalA11y(open, onClose);
  const { t } = useI18n();
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handleVaultSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (passphrase.length < 8) {
      setError('Passphrase must be at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      if (hasCloudVaultMeta) {
        await onUnlockVault(passphrase);
        setPassphrase('');
      } else {
        if (passphrase !== confirmPassphrase) {
          setError('Passphrases do not match.');
          setBusy(false);
          return;
        }
        await onCreateVault(passphrase);
        setRecoveryCode(generateRecoveryKey());
        setPassphrase('');
        setConfirmPassphrase('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vault operation failed.');
    } finally {
      setBusy(false);
    }
  }

  function downloadRecoverySheet() {
    if (!recoveryCode) return;
    const text = [
      'SIDDHANTA ENCRYPTED VAULT RECOVERY REFERENCE',
      `Account: ${user?.email ?? 'Unknown'}`,
      `Created: ${new Date().toISOString()}`,
      `Vault Reference Token: ${recoveryCode}`,
      '',
      'Important: Birth records in Firestore are encrypted client-side with AES-256-GCM.',
      'Store your chosen vault passphrase securely offline; Siddhanta servers never receive it.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'siddhanta-vault-notice.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] w-full max-w-md h-full overflow-y-auto p-6 flex flex-col justify-between"
      >
        <div className="space-y-6">
          <div className="flex items-start justify-between pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 id="vault-drawer-title" className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Encrypted Cloud Vault
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                AES-256-GCM client-side encryption · Firebase Firestore sync
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close vault drawer"
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {error && (
            <div role="alert" className="text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-3 py-2.5">
              {error}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                Sign in with Google to sync encrypted birth charts, consent records, and
                timestamped journal entries across devices. While signed out, Siddhanta works
                locally in this browser session with reference charts.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setError(null);
                  setBusy(true);
                  try {
                    await onGoogleSignIn();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Google sign-in failed.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors"
              >
                <Cloud className="w-4 h-4" aria-hidden="true" />
                Sign in with Google
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 text-xs space-y-1">
                <div className="text-[var(--text-muted)]">Signed in account</div>
                <div className="font-medium text-[var(--text-primary)]">{user.email}</div>
                <div className="font-mono text-[11px] text-[var(--text-muted)]">
                  Vault state: {vaultUnlocked ? 'Unlocked in memory' : 'Locked'}
                </div>
              </div>

              {vaultUnlocked ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm text-[var(--tone-positive)] font-medium">
                    <Unlock className="w-4 h-4" aria-hidden="true" />
                    Client-side encryption active
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    New charts and prediction statements are encrypted in your browser before
                    syncing to Firestore. Your encryption key remains strictly in memory and clears
                    when locked or closed.
                  </p>
                  {recoveryCode && (
                    <div className="bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-3.5 space-y-2">
                      <div className="text-xs font-semibold text-[var(--tone-warning)]">
                        Vault Initialized — Save Your Passphrase Notice
                      </div>
                      <div className="font-mono text-xs text-[var(--text-primary)] break-all">
                        Ref: {recoveryCode}
                      </div>
                      <button
                        type="button"
                        onClick={downloadRecoverySheet}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--tone-danger)]"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Download vault notice (.txt)
                      </button>
                    </div>
                  )}
                  {pendingWriteCount > 0 && onRetryPendingWrites && (
                    <div className="rounded-xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-3.5 space-y-2 text-xs">
                      <div className="font-semibold text-[var(--tone-warning)]">
                        {pendingWriteCount} local change{pendingWriteCount === 1 ? '' : 's'} queued
                        for cloud sync
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        Your edits were safely saved locally when cloud sync was interrupted.
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          setError(null);
                          try {
                            await onRetryPendingWrites();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Retry sync failed.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Retry Pending Sync
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onLockVault}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Lock Vault Now
                  </button>
                </div>
              ) : (
                <form onSubmit={handleVaultSubmit} className="space-y-4">
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {hasCloudVaultMeta
                      ? 'Enter your vault passphrase to decrypt your cloud-synced charts and prediction journal.'
                      : 'Create a strong vault passphrase (min 8 characters) to derive your local AES-256-GCM encryption key.'}
                  </p>
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-primary)]">Vault Passphrase</span>
                    <input
                      type="password"
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      autoComplete={hasCloudVaultMeta ? 'current-password' : 'new-password'}
                      className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </label>

                  {!hasCloudVaultMeta && (
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Confirm Vault Passphrase
                      </span>
                      <input
                        type="password"
                        value={confirmPassphrase}
                        onChange={(e) => setConfirmPassphrase(e.target.value)}
                        autoComplete="new-password"
                        className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full px-4 py-2.5 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    {busy
                      ? 'Deriving Key...'
                      : hasCloudVaultMeta
                        ? 'Unlock Encrypted Vault'
                        : 'Initialize Encrypted Vault'}
                  </button>
                </form>
              )}
            </div>
          )}
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              Cloud vs. Local Browser Storage
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Firestore stores your charts and journal entries encrypted with AES-256-GCM.
              For offline access, this browser also keeps a plaintext copy in localStorage.
            </p>
            {onToggleClearLocalOnLock && (
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={clearLocalOnLock}
                  onChange={(e) => onToggleClearLocalOnLock(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent-primary)]"
                />
                <span className="text-[var(--text-secondary)] leading-snug">
                  {t.common.clearLocalCacheOnLock}
                </span>
              </label>
            )}
            {onClearLocalCache && (
              <div className="pt-1">
                {confirmClearLocal ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[var(--tone-warning)] font-medium">
                      {pendingWriteCount > 0
                        ? `Discard ${pendingWriteCount} unsynced local change${pendingWriteCount === 1 ? '' : 's'} & clear cache?`
                        : 'Clear all local cached charts, journal & cohorts?'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearLocalCache();
                        setConfirmClearLocal(false);
                      }}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-danger)] text-white hover:opacity-90"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearLocal(false)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLocal(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--tone-danger)] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.common.clearLocalCacheNow}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {user && (
          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={async () => {
                await onSignOut();
                setRecoveryCode(null);
              }}
              className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--tone-danger)]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign out of Google account
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
