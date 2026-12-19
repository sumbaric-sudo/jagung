import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  ScanFace,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  clearAppLockConfig,
  detectBiometricSupport,
  getLockoutRemainingSeconds,
  hashPinWithSalt,
  isValidFourDigitPin,
  MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT,
  registerBiometricCredential,
  registerFailureAttempt,
  resetFailureAttempts,
  sanitizePinInput,
  verifyBiometricCredential,
  verifyPinHash,
  writeAppLockConfig,
  type AppLockMethod,
  type AutoLockMinutes,
  type BiometricSupportInfo,
  type StoredAppLockConfig,
} from '../../utils/appLock';
import { clampCustomAutoLockMinutes, CUSTOM_OPTION_VALUE } from '../../utils/customOptions';
import { parseNumericInput, sanitizeNumericInput } from '../../utils/numericInput';

interface AccountSecurityCardProps {
  uid: string;
  userDisplayName: string;
  userEmail: string;
  currentConfig: StoredAppLockConfig | null;
  onConfigUpdated: (next: StoredAppLockConfig | null) => void;
  onLockNow?: () => void;
}

const METHOD_OPTIONS: Array<{
  id: AppLockMethod;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  {
    id: 'pin',
    title: 'PIN 4 Digit',
    subtitle: 'Kode angka 4 digit pribadi yang cepat & selalu siap dipakai offline.',
    icon: KeyRound,
  },
  {
    id: 'fingerprint',
    title: 'Sidik Jari',
    subtitle: 'Sensor sidik jari perangkat (Android/Touch ID) + PIN 4 digit cadangan.',
    icon: Fingerprint,
  },
  {
    id: 'face_id',
    title: 'Face ID / Wajah',
    subtitle: 'Pengenalan wajah perangkat (Face ID/Face Unlock) + PIN 4 digit cadangan.',
    icon: ScanFace,
  },
];

const AUTO_LOCK_OPTIONS: Array<{ value: AutoLockMinutes; label: string }> = [
  { value: 0, label: 'Saat buka aplikasi / kunci manual' },
  { value: 1, label: 'Otomatis setelah 1 menit diam' },
  { value: 5, label: 'Otomatis setelah 5 menit diam' },
  { value: 15, label: 'Otomatis setelah 15 menit diam' },
];

export const AccountSecurityCard: React.FC<AccountSecurityCardProps> = ({
  uid,
  userDisplayName,
  userEmail,
  currentConfig,
  onConfigUpdated,
  onLockNow,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<AppLockMethod>(
    currentConfig?.preferredMethod ?? 'pin'
  );
  const presetValues = [0, 1, 5, 15];
  const initialLock = currentConfig?.autoLockMinutes ?? 5;
  const [autoLockMinutes, setAutoLockMinutes] = useState<AutoLockMinutes>(initialLock);
  const [isCustomLock, setIsCustomLock] = useState(!presetValues.includes(initialLock));
  const [customLockStr, setCustomLockStr] = useState(
    !presetValues.includes(initialLock) ? String(initialLock) : '30'
  );
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(false);

  const [biometricSupport, setBiometricSupport] = useState<BiometricSupportInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [disablePin, setDisablePin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [lockoutSeconds, setLockoutSeconds] = useState(() =>
    getLockoutRemainingSeconds(currentConfig)
  );

  useEffect(() => {
    setLockoutSeconds(getLockoutRemainingSeconds(currentConfig));
  }, [currentConfig]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  useEffect(() => {
    let active = true;
    void detectBiometricSupport().then((info) => {
      if (active) setBiometricSupport(info);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const savedLock = currentConfig?.autoLockMinutes ?? 5;
    setSelectedMethod(currentConfig?.preferredMethod ?? 'pin');
    setAutoLockMinutes(savedLock);
    const savedIsCustom = ![0, 1, 5, 15].includes(savedLock);
    setIsCustomLock(savedIsCustom);
    if (savedIsCustom) setCustomLockStr(String(savedLock));
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setConfirmDisable(false);
    setDisablePin('');
  }, [currentConfig?.updatedAt, currentConfig?.preferredMethod, currentConfig?.autoLockMinutes]);

  const isEnabled = Boolean(currentConfig?.enabled);

  const handleSaveSecurity = async (e: React.FormEvent, forcePinOnlyFallback = false) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const remainingLock = getLockoutRemainingSeconds(currentConfig);
    if (remainingLock > 0 || lockoutSeconds > 0) {
      const wait = Math.max(remainingLock, lockoutSeconds);
      setLockoutSeconds(wait);
      setErrorMsg(
        `Terlalu banyak percobaan PIN salah. Tunggu ${wait} detik sebelum mengubah pengaturan keamanan.`
      );
      return;
    }

    const targetMethod: AppLockMethod = forcePinOnlyFallback ? 'pin' : selectedMethod;
    const isChangingPin = newPin.length > 0 || confirmPin.length > 0 || !isEnabled;

    if (isEnabled && isChangingPin) {
      if (!isValidFourDigitPin(currentPin)) {
        setErrorMsg('Masukkan PIN 4 digit yang aktif saat ini untuk mengubah pengaturan keamanan.');
        return;
      }
      const curValid = await verifyPinHash(currentPin, currentConfig!.pinSalt, currentConfig!.pinHash);
      if (!curValid) {
        const failRes = registerFailureAttempt(uid);
        setCurrentPin('');
        if (failRes.config) onConfigUpdated(failRes.config);
        if (failRes.lockedSecondsRemaining > 0) {
          setLockoutSeconds(failRes.lockedSecondsRemaining);
          setErrorMsg(
            `Terlalu banyak percobaan PIN salah. Tunggu ${failRes.lockedSecondsRemaining} detik sebelum mencoba lagi.`
          );
        } else {
          const used = failRes.config?.failedAttempts ?? 1;
          const remaining = Math.max(1, MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT - used);
          setErrorMsg(`PIN saat ini tidak cocok. Sisa ${remaining} percobaan sebelum jeda pengaman.`);
        }
        return;
      }
      resetFailureAttempts(uid);
    }

    if (isChangingPin) {
      if (!isValidFourDigitPin(newPin)) {
        setErrorMsg('PIN baru wajib terdiri dari tepat 4 angka (contoh: 1408).');
        return;
      }
      if (newPin !== confirmPin) {
        setErrorMsg('Konfirmasi PIN 4 digit tidak cocok.');
        return;
      }
    }

    setSaving(true);
    try {
      let pinSalt = currentConfig?.pinSalt ?? '';
      let pinHash = currentConfig?.pinHash ?? '';
      if (isChangingPin) {
        const hashed = await hashPinWithSalt(newPin);
        pinSalt = hashed.salt;
        pinHash = hashed.hash;
      }

      let biometricCredentialId = currentConfig?.biometricCredentialId;
      let biometricMethod = currentConfig?.biometricMethod;

      if (targetMethod === 'fingerprint' || targetMethod === 'face_id') {
        const needsNewRegistration =
          !biometricCredentialId || biometricMethod !== targetMethod;
        if (needsNewRegistration) {
          const enrollRes = await registerBiometricCredential({
            uid,
            displayName: userDisplayName,
            email: userEmail,
            method: targetMethod,
          });
          if (!enrollRes.ok) {
            setErrorMsg(enrollRes.error);
            return;
          }
          biometricCredentialId = enrollRes.credentialId;
          biometricMethod = targetMethod;
        }
      } else {
        biometricCredentialId = undefined;
        biometricMethod = undefined;
      }

      const nextConfig: StoredAppLockConfig = {
        version: 1,
        enabled: true,
        preferredMethod: targetMethod,
        pinSalt,
        pinHash,
        ...(biometricCredentialId ? { biometricCredentialId, biometricMethod } : {}),
        autoLockMinutes,
        failedAttempts: 0,
        lockedUntil: 0,
        updatedAt: new Date().toISOString(),
      };

      writeAppLockConfig(uid, nextConfig);
      onConfigUpdated(nextConfig);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      const label =
        targetMethod === 'face_id'
          ? 'Face ID + PIN 4 Digit'
          : targetMethod === 'fingerprint'
            ? 'Sidik Jari + PIN 4 Digit'
            : 'PIN 4 Digit';
      setSuccessMsg(`Kunci keamanan (${label}) aktif dan siap melindungi akun Anda.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan kunci keamanan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDisableSecurity = async () => {
    if (!currentConfig) return;
    setErrorMsg('');
    setSuccessMsg('');

    const remainingLock = getLockoutRemainingSeconds(currentConfig);
    if (remainingLock > 0 || lockoutSeconds > 0) {
      const wait = Math.max(remainingLock, lockoutSeconds);
      setLockoutSeconds(wait);
      setErrorMsg(
        `Terlalu banyak percobaan PIN salah. Tunggu ${wait} detik sebelum mencoba lagi.`
      );
      return;
    }

    setSaving(true);
    try {
      let authorized = false;
      let usedPinAttempt = false;
      if (isValidFourDigitPin(disablePin)) {
        usedPinAttempt = true;
        authorized = await verifyPinHash(disablePin, currentConfig.pinSalt, currentConfig.pinHash);
      } else if (
        currentConfig.biometricCredentialId &&
        currentConfig.biometricMethod
      ) {
        const bioRes = await verifyBiometricCredential(
          currentConfig.biometricCredentialId,
          currentConfig.biometricMethod
        );
        authorized = bioRes.ok;
      }

      if (!authorized) {
        setDisablePin('');
        if (usedPinAttempt) {
          const failRes = registerFailureAttempt(uid);
          if (failRes.config) onConfigUpdated(failRes.config);
          if (failRes.lockedSecondsRemaining > 0) {
            setLockoutSeconds(failRes.lockedSecondsRemaining);
            setErrorMsg(
              `Terlalu banyak percobaan PIN salah. Tunggu ${failRes.lockedSecondsRemaining} detik sebelum mencoba lagi.`
            );
            return;
          }
          const used = failRes.config?.failedAttempts ?? 1;
          const remaining = Math.max(1, MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT - used);
          setErrorMsg(`PIN 4 digit salah. Sisa ${remaining} percobaan sebelum jeda pengaman.`);
          return;
        }
        setErrorMsg('Masukkan PIN 4 digit yang benar untuk menonaktifkan kunci aplikasi.');
        return;
      }

      clearAppLockConfig(uid);
      onConfigUpdated(null);
      setConfirmDisable(false);
      setDisablePin('');
      setLockoutSeconds(0);
      setSuccessMsg('Kunci keamanan aplikasi telah dinonaktifkan pada perangkat ini.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#F4F3EE] dark:bg-[#131914] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              {isEnabled
                ? currentConfig?.preferredMethod === 'face_id'
                  ? 'Keamanan Aktif: Face ID + PIN 4 Digit'
                  : currentConfig?.preferredMethod === 'fingerprint'
                    ? 'Keamanan Aktif: Sidik Jari + PIN 4 Digit'
                    : 'Keamanan Aktif: PIN 4 Digit'
                : 'Kunci Keamanan Aplikasi Belum Aktif'}
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-relaxed">
              Lindungi data lahan, hasil panen, dan buku kas Anda dengan PIN 4 digit, Sidik Jari, atau Face ID di perangkat ini.
            </p>
          </div>
        </div>
        {isEnabled && onLockNow && (
          <button
            type="button"
            onClick={onLockNow}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#1C5D24] dark:border-[#2C5B35] bg-white dark:bg-[#1C251E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kunci Layar Sekarang</span>
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleSaveSecurity(e, false)} noValidate className="space-y-4">
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
            1. Pilih Metode Kunci Utama
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {METHOD_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedMethod(opt.id);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-xl border text-left transition-colors flex flex-col gap-1.5 ${
                    isSelected
                      ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24] dark:border-[#6EE07E] text-[#141815] dark:text-[#F1F5F1]'
                      : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#FAFAF7] dark:hover:bg-[#243027]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        isSelected
                          ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                          : 'text-[#57534E] dark:text-[#A4B2A6]'
                      }`}
                      aria-hidden={true}
                    />
                    {isSelected && (
                      <CheckCircle2
                        className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold">{opt.title}</div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] leading-snug">
                    {opt.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {(selectedMethod === 'fingerprint' || selectedMethod === 'face_id') &&
          biometricSupport &&
          !biometricSupport.available && (
            <div className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309]/40 dark:border-[#785315] text-xs text-[#78350F] dark:text-[#FCD34D] leading-relaxed">
              <strong>Info Perangkat:</strong> {biometricSupport.reason}
            </div>
          )}

        <div className="p-4 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
              {selectedMethod === 'pin'
                ? '2. Buat / Perbarui PIN 4 Digit'
                : '2. PIN 4 Digit Cadangan (Wajib)'}
            </div>
            <button
              type="button"
              onClick={() => setShowPinDigits((v) => !v)}
              className="text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E] inline-flex items-center gap-1"
            >
              {showPinDigits ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPinDigits ? 'Sembunyikan' : 'Lihat Angka'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
            {isEnabled
              ? 'Kosongkan kolom PIN baru jika hanya ingin mengganti metode kunci atau timer otomatis.'
              : 'PIN disimpan secara terenkripsi (PBKDF2-SHA256) di perangkat Anda dan digunakan saat membuka aplikasi atau cadangan biometrik.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {isEnabled && (
              <div>
                <label
                  htmlFor="sec-pin-current"
                  className="block text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
                >
                  PIN Aktif Saat Ini
                </label>
                <input
                  id="sec-pin-current"
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="4 angka"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(sanitizePinInput(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-sm font-mono font-bold tracking-widest text-[#141815] dark:text-[#F1F5F1]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="sec-pin-new"
                className="block text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
              >
                {isEnabled ? 'PIN Baru (4 Digit)' : 'Buat PIN (4 Digit)'}
              </label>
              <input
                id="sec-pin-new"
                type={showPinDigits ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="Contoh: 1408"
                value={newPin}
                onChange={(e) => setNewPin(sanitizePinInput(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-sm font-mono font-bold tracking-widest text-[#141815] dark:text-[#F1F5F1]"
              />
            </div>

            <div>
              <label
                htmlFor="sec-pin-confirm"
                className="block text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
              >
                Ulangi PIN (4 Digit)
              </label>
              <input
                id="sec-pin-confirm"
                type={showPinDigits ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="Ulangi 4 angka"
                value={confirmPin}
                onChange={(e) => setConfirmPin(sanitizePinInput(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-sm font-mono font-bold tracking-widest text-[#141815] dark:text-[#F1F5F1]"
              />
            </div>
          </div>

          <div className="pt-1">
            <label
              htmlFor="sec-autolock"
              className="block text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
            >
              3. Kunci Layar Otomatis Saat Tidak Dipakai
            </label>
            <select
              id="sec-autolock"
              value={isCustomLock ? CUSTOM_OPTION_VALUE : String(autoLockMinutes)}
              onChange={(e) => {
                if (e.target.value === CUSTOM_OPTION_VALUE) {
                  setIsCustomLock(true);
                  setAutoLockMinutes(clampCustomAutoLockMinutes(parseNumericInput(customLockStr)));
                } else {
                  setIsCustomLock(false);
                  setAutoLockMinutes(Number(e.target.value) as AutoLockMinutes);
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
            >
              {AUTO_LOCK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input menit manual 1–120)...</option>
            </select>
            {isCustomLock && (
              <div className="mt-2 flex items-center gap-2">
                <label
                  htmlFor="sec-autolock-custom"
                  className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                >
                  Durasi (menit):
                </label>
                <input
                  id="sec-autolock-custom"
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={customLockStr}
                  onChange={(e) => {
                    const cleaned = sanitizeNumericInput(e.target.value, { allowDecimal: false });
                    setCustomLockStr(cleaned);
                    const n = parseNumericInput(cleaned);
                    if (Number.isFinite(n) && n > 0) {
                      setAutoLockMinutes(clampCustomAutoLockMinutes(n));
                    }
                  }}
                  className="w-24 min-h-[38px] px-2.5 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                />
                <span className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                  (aktif: {autoLockMinutes} menit)
                </span>
              </div>
            )}
          </div>
        </div>

        {(errorMsg || lockoutSeconds > 0) && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] text-xs font-semibold text-[#9B2226] dark:text-[#FCA5A5] space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lockoutSeconds > 0
                  ? `Kunci ditahan sementara demi keamanan. Coba lagi dalam ${lockoutSeconds} detik.`
                  : errorMsg}
              </span>
            </div>
            {(selectedMethod === 'fingerprint' || selectedMethod === 'face_id') && lockoutSeconds <= 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={(e) => void handleSaveSecurity(e, true)}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-xs font-bold"
              >
                Aktifkan PIN 4 Digit Saja
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/35 dark:border-[#2C5B35] text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E] flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {isEnabled && !confirmDisable && (
            <button
              type="button"
              onClick={() => {
                setConfirmDisable(true);
                setErrorMsg('');
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#9B2226]/40 dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5] flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Matikan Kunci Keamanan</span>
            </button>
          )}

          <button
            type="submit"
            disabled={saving || lockoutSeconds > 0}
            className="ml-auto min-h-[46px] px-5 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {saving
                ? 'Menyimpan...'
                : selectedMethod === 'face_id'
                  ? 'Simpan & Daftarkan Face ID'
                  : selectedMethod === 'fingerprint'
                    ? 'Simpan & Daftarkan Sidik Jari'
                    : isEnabled
                      ? 'Perbarui PIN 4 Digit'
                      : 'Aktifkan PIN 4 Digit'}
            </span>
          </button>
        </div>
      </form>

      {isEnabled && confirmDisable && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] space-y-2.5 text-xs"
        >
          <div className="font-bold text-[#9B2226] dark:text-[#FCA5A5]">
            Konfirmasi Matikan Kunci Keamanan: masukkan PIN 4 digit Anda.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sec-disable-pin" className="sr-only">
              PIN 4 Digit untuk mematikan kunci
            </label>
            <input
              id="sec-disable-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="PIN 4 digit"
              value={disablePin}
              onChange={(e) => setDisablePin(sanitizePinInput(e.target.value))}
              className="w-36 min-h-[40px] px-3 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] font-mono font-bold tracking-widest text-[#141815] dark:text-[#F1F5F1]"
            />
            <button
              type="button"
              onClick={() => {
                setConfirmDisable(false);
                setDisablePin('');
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] font-bold text-[#141815] dark:text-[#F1F5F1]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving || lockoutSeconds > 0}
              onClick={() => void handleDisableSecurity()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#9B2226] dark:bg-[#B91C1C] disabled:opacity-50 text-white font-bold"
            >
              Ya, Matikan Kunci
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
