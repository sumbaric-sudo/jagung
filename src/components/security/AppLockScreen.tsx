import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Delete,
  Fingerprint,
  KeyRound,
  LogOut,
  ScanFace,
  ShieldCheck,
} from 'lucide-react';
import type { AppTheme, ThemeMode } from '../../hooks/useTheme';
import {
  getLockoutRemainingSeconds,
  isValidFourDigitPin,
  MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT,
  registerFailureAttempt,
  resetFailureAttempts,
  sanitizePinInput,
  verifyBiometricCredential,
  verifyPinHash,
  type StoredAppLockConfig,
} from '../../utils/appLock';
import { BrandEmblem } from '../BrandLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';

interface AppLockScreenProps {
  uid: string;
  userDisplayName: string;
  userEmail: string;
  config: StoredAppLockConfig;
  theme: AppTheme;
  mode: ThemeMode;
  onSelectTheme: (next: AppTheme) => void;
  onSelectMode: (next: ThemeMode) => void;
  onUnlocked: (updatedConfig: StoredAppLockConfig | null) => void;
  onSignOutAndResetLock: () => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  uid,
  userDisplayName,
  userEmail,
  config,
  theme,
  mode,
  onSelectTheme,
  onSelectMode,
  onUnlocked,
  onSignOutAndResetLock,
}) => {
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lockoutSeconds, setLockoutSeconds] = useState(() => getLockoutRemainingSeconds(config));
  const [confirmResetOut, setConfirmResetOut] = useState(false);

  const hasBiometric =
    Boolean(config.biometricCredentialId) &&
    (config.preferredMethod === 'fingerprint' || config.preferredMethod === 'face_id');
  const biometricMethod: 'fingerprint' | 'face_id' =
    config.biometricMethod || (config.preferredMethod === 'face_id' ? 'face_id' : 'fingerprint');

  useEffect(() => {
    setLockoutSeconds(getLockoutRemainingSeconds(config));
  }, [config]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleVerifyPin = async (candidatePin: string) => {
    if (verifying || lockoutSeconds > 0) return;
    if (!isValidFourDigitPin(candidatePin)) {
      setErrorMsg('Masukkan tepat 4 digit angka PIN Anda.');
      return;
    }

    setVerifying(true);
    setErrorMsg('');
    try {
      const ok = await verifyPinHash(candidatePin, config.pinSalt, config.pinHash);
      if (ok) {
        const cleared = resetFailureAttempts(uid);
        setPin('');
        onUnlocked(cleared ?? config);
        return;
      }

      const failRes = registerFailureAttempt(uid);
      setPin('');
      if (failRes.lockedSecondsRemaining > 0) {
        setLockoutSeconds(failRes.lockedSecondsRemaining);
        setErrorMsg(
          `Terlalu banyak percobaan PIN salah. Tunggu ${failRes.lockedSecondsRemaining} detik sebelum mencoba lagi.`
        );
      } else {
        const used = failRes.config?.failedAttempts ?? 1;
        const remaining = Math.max(1, MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT - used);
        setErrorMsg(`PIN 4 digit salah. Sisa ${remaining} percobaan sebelum jeda pengaman.`);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handlePinChange = (nextRaw: string) => {
    if (lockoutSeconds > 0 || verifying) return;
    const cleaned = sanitizePinInput(nextRaw);
    setPin(cleaned);
    if (errorMsg) setErrorMsg('');
    if (cleaned.length === 4) {
      void handleVerifyPin(cleaned);
    }
  };

  const handleKeypadDigit = (digit: string) => {
    if (lockoutSeconds > 0 || verifying || pin.length >= 4) return;
    handlePinChange(`${pin}${digit}`);
  };

  const handleKeypadBackspace = () => {
    if (verifying || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handleBiometricUnlock = async () => {
    if (!config.biometricCredentialId || verifying || lockoutSeconds > 0) return;
    setVerifying(true);
    setErrorMsg('');
    try {
      const res = await verifyBiometricCredential(config.biometricCredentialId, biometricMethod);
      if (res.ok) {
        const cleared = resetFailureAttempts(uid);
        onUnlocked(cleared ?? config);
        return;
      }
      setErrorMsg(res.error);
    } finally {
      setVerifying(false);
    }
  };

  const methodTitle =
    config.preferredMethod === 'face_id'
      ? 'Face ID / PIN 4 Digit'
      : config.preferredMethod === 'fingerprint'
        ? 'Sidik Jari / PIN 4 Digit'
        : 'PIN Keamanan 4 Digit';

  return (
    <div className="min-h-dvh bg-tp-canvas text-tp-ink flex flex-col justify-between items-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors">
      <div className="w-full max-w-2xl flex justify-end pt-1">
        <ThemeSwitcher
          theme={theme}
          mode={mode}
          onSelectTheme={onSelectTheme}
          onSelectMode={onSelectMode}
          variant="compact"
        />
      </div>

      <section
        aria-labelledby="app-lock-title"
        className="w-full max-w-md my-auto py-3 space-y-4"
      >
        <div className="flex flex-col items-center text-center gap-2">
          <BrandEmblem size="lg" />
          <div className="space-y-0.5">
            <h1
              id="app-lock-title"
              className="font-display text-xl font-extrabold text-tp-ink"
            >
              Kunci Keamanan Akun
            </h1>
            <p className="text-xs sm:text-sm text-tp-muted break-words">
              {userDisplayName || userEmail} · <strong className="text-tp-primary-text">{methodTitle}</strong>
            </p>
          </div>
        </div>

        <div className="bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-6 space-y-4 shadow-sm">
          {hasBiometric && (
            <button
              type="button"
              onClick={() => void handleBiometricUnlock()}
              disabled={verifying || lockoutSeconds > 0}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2.5 transition-colors"
            >
              {biometricMethod === 'face_id' ? (
                <ScanFace className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Fingerprint className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {verifying
                  ? 'Memeriksa Biometrik...'
                  : biometricMethod === 'face_id'
                    ? 'Buka dengan Face ID'
                    : 'Buka dengan Sidik Jari'}
              </span>
            </button>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-tp-muted">
              <KeyRound className="w-3.5 h-3.5 text-tp-primary-text" aria-hidden="true" />
              <span>
                {hasBiometric
                  ? 'Atau masukkan PIN 4 digit cadangan:'
                  : 'Masukkan PIN 4 digit untuk membuka aplikasi:'}
              </span>
            </div>

            {/* 4-dot visual indicator */}
            <div className="flex items-center justify-center gap-3" aria-hidden="true">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-colors ${
                      filled
                        ? 'bg-tp-primary-text border-tp-primary-text'
                        : 'bg-transparent border-tp-border-strong'
                    }`}
                  />
                );
              })}
            </div>

            <div>
              <label htmlFor="app-lock-pin-input" className="sr-only">
                PIN Keamanan 4 Digit
              </label>
              <input
                id="app-lock-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                disabled={verifying || lockoutSeconds > 0}
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && pin.length === 4) {
                    e.preventDefault();
                    void handleVerifyPin(pin);
                  }
                }}
                placeholder="Ketik 4 angka PIN"
                className="w-full min-h-[46px] px-3 text-center tracking-[0.5em] text-lg font-mono font-extrabold rounded-xl border border-tp-border-strong bg-tp-note text-tp-ink disabled:opacity-50"
              />
            </div>

            {/* Large touch-friendly keypad */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={verifying || lockoutSeconds > 0}
                  onClick={() => handleKeypadDigit(digit)}
                  className="min-h-[48px] rounded-xl border border-tp-border bg-tp-note hover:bg-tp-note-hover active:scale-[0.98] disabled:opacity-50 text-lg font-extrabold font-mono text-tp-ink transition-all"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={verifying || pin.length === 0}
                onClick={() => setPin('')}
                className="min-h-[48px] rounded-xl border border-tp-border bg-tp-surface hover:bg-tp-note disabled:opacity-40 text-xs font-bold text-tp-muted"
              >
                Bersihkan
              </button>
              <button
                type="button"
                disabled={verifying || lockoutSeconds > 0}
                onClick={() => handleKeypadDigit('0')}
                className="min-h-[48px] rounded-xl border border-tp-border bg-tp-note hover:bg-tp-note-hover active:scale-[0.98] disabled:opacity-50 text-lg font-extrabold font-mono text-tp-ink transition-all"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Hapus satu angka PIN"
                disabled={verifying || pin.length === 0}
                onClick={handleKeypadBackspace}
                className="min-h-[48px] rounded-xl border border-tp-border bg-tp-surface hover:bg-tp-note disabled:opacity-40 flex items-center justify-center text-tp-muted"
              >
                <Delete className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {(errorMsg || lockoutSeconds > 0) && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-xs font-semibold text-tp-danger-text flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lockoutSeconds > 0
                  ? `Kunci ditahan sementara demi keamanan. Coba lagi dalam ${lockoutSeconds} detik.`
                  : errorMsg}
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-tp-border">
            {!confirmResetOut ? (
              <button
                type="button"
                onClick={() => setConfirmResetOut(true)}
                className="w-full min-h-[40px] text-xs font-semibold text-tp-muted hover:text-tp-ink underline"
              >
                Lupa PIN? Keluar &amp; masuk ulang dengan akun Google
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-tp-accent-soft border border-tp-accent-border space-y-2.5 text-xs">
                <p className="text-tp-accent-text font-semibold leading-relaxed">
                  Keluar dari akun Google akan menghapus kunci PIN/biometrik pada perangkat ini. Data lahan Anda di cloud tetap aman dan bisa diakses setelah login Google ulang.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetOut(false)}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-tp-border-strong bg-tp-surface font-bold text-tp-ink"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={onSignOutAndResetLock}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-tp-danger text-white font-bold flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Keluar &amp; Reset Kunci</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-xs text-tp-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-tp-primary-text" aria-hidden="true" />
          <span>Data lahan jagung dan buku kas Anda dilindungi di perangkat ini.</span>
        </div>
      </section>

      <div aria-hidden="true" className="h-2" />
    </div>
  );
};
