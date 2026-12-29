import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Archive, CheckCircle2, Lock, RefreshCw, X } from 'lucide-react';
import { HeaderBar, SidebarRail } from './components/HeaderBar';
import { OfflineBanner } from './components/OfflineBanner';
import { AuthGateView } from './components/AuthGateView';
import { PendingApprovalView } from './components/PendingApprovalView';
import { BottomNav } from './components/BottomNav';
import { BerandaView } from './components/BerandaView';
import type { QuickModalMode } from './components/QuickActionModal';
import { AppLockScreen } from './components/security/AppLockScreen';
import { BrandEmblem } from './components/BrandLogo';

const OnboardingSetupView = lazy(() =>
  import('./components/OnboardingSetupView').then((m) => ({ default: m.OnboardingSetupView }))
);
const ResearcherAuthModal = lazy(() =>
  import('./components/ResearcherAuthModal').then((m) => ({ default: m.ResearcherAuthModal }))
);
const QuickActionModal = lazy(() =>
  import('./components/QuickActionModal').then((m) => ({ default: m.QuickActionModal }))
);

const KebunPupukView = lazy(() =>
  import('./components/KebunPupukView').then((m) => ({ default: m.KebunPupukView }))
);
const DokterJagungView = lazy(() =>
  import('./components/DokterJagungView').then((m) => ({ default: m.DokterJagungView }))
);
const PanenKasView = lazy(() =>
  import('./components/PanenKasView').then((m) => ({ default: m.PanenKasView }))
);
const ResearcherDashboardView = lazy(() =>
  import('./components/ResearcherDashboardView').then((m) => ({
    default: m.ResearcherDashboardView,
  }))
);
const ProfileSettingsModal = lazy(() =>
  import('./components/ProfileSettingsModal').then((m) => ({ default: m.ProfileSettingsModal }))
);
import { useFirebase } from './firebase/FirebaseContext';
import { formatUserFacingFirestoreError } from './firebase/firestoreErrors';
import { useFarmStore } from './store/useFarmStore';
import { useTheme } from './hooks/useTheme';
import {
  clearAppLockConfig,
  readAppLockConfig,
  shouldAutoLock,
  type StoredAppLockConfig,
} from './utils/appLock';
import type { ActiveTab, HarvestLog, UserRole } from './types/agronomy';

export default function App() {
  const { theme, mode, setTheme, setMode } = useTheme();
  const {
    user,
    authReady,
    signingIn,
    isFirebaseAdmin,
    accessStatus,
    checkingAccess,
    authError,
    clearAuthError,
    refreshAccessStatus,
    signInWithGoogle,
    signOutFirebase,
  } = useFirebase();
  const {
    state,
    pendingOutboxCount,
    locationConfigured,
    cloudBlockIds,
    cloudSyncing,
    initialCloudLoaded,
    cloudSyncError,
    cloudDataTruncated,
    storageWarning,
    clearCloudSyncError,
    clearStorageWarning,
    completeLocationOnboarding,
    resetLocationOnboarding,
    refreshFromCloud,
    setRole,
    setFarmerMode,
    setActiveTab,
    setSelectedBlockId,
    setWeatherCondition,
    refreshWeatherNow,
    syncBlockLocationAndWeather,
    toggleOfflineMode,
    syncOutboxNow,
    backupBlockToCloud,
    addBlock,
    updateBlockProfile,
    updateBlockLabCorrection,
    startNewPlantingSeason,
    archiveBlock,
    restoreBlock,
    deleteBlock,
    addHarvest,
    updateHarvest,
    deleteHarvest,
    addFertilization,
    updateFertilization,
    deleteFertilization,
    addCashbookEntry,
    updateCashbookEntry,
    deleteCashbookEntry,
    addDiagnosticReport,
    updateDiagnosticReport,
    deleteDiagnosticReport,
  } = useFarmStore();

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickModalMode, setQuickModalMode] = useState<QuickModalMode>('menu');
  const [editingHarvest, setEditingHarvest] = useState<HarvestLog | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState('');

  // Server-issued Bearer token held strictly in React memory (never localStorage/sessionStorage)
  const [researcherToken, setResearcherToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Per-account App Lock (4-digit PIN / Fingerprint / Face ID)
  const [appLockConfig, setAppLockConfig] = useState<StoredAppLockConfig | null>(null);
  const [isSessionUnlocked, setIsSessionUnlocked] = useState(true);
  const lastActiveAtMsRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!user?.uid) {
      setAppLockConfig(null);
      setIsSessionUnlocked(true);
      return;
    }
    const stored = readAppLockConfig(user.uid);
    setAppLockConfig(stored);
    setIsSessionUnlocked(!(stored && stored.enabled));
    lastActiveAtMsRef.current = Date.now();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || !appLockConfig?.enabled || !isSessionUnlocked) return;
    const autoMinutes = appLockConfig.autoLockMinutes;
    const touchActivity = () => {
      lastActiveAtMsRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, touchActivity, { passive: true }));

    let hiddenSinceMs: number | null = null;
    const handleVisibility = () => {
      if (document.hidden) {
        hiddenSinceMs = Date.now();
      } else if (autoMinutes > 0) {
        const now = Date.now();
        const hiddenExpired =
          hiddenSinceMs !== null && shouldAutoLock(hiddenSinceMs, autoMinutes, now);
        const idleExpired = shouldAutoLock(lastActiveAtMsRef.current, autoMinutes, now);
        if (hiddenExpired || idleExpired) {
          setIsSessionUnlocked(false);
        } else {
          lastActiveAtMsRef.current = now;
        }
        hiddenSinceMs = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const intervalId =
      autoMinutes > 0
        ? window.setInterval(() => {
            if (shouldAutoLock(lastActiveAtMsRef.current, autoMinutes, Date.now())) {
              setIsSessionUnlocked(false);
            }
          }, 15_000)
        : null;

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touchActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [user?.uid, appLockConfig?.enabled, appLockConfig?.autoLockMinutes, isSessionUnlocked]);

  const isResearcherAuthenticated = isFirebaseAdmin && Boolean(researcherToken);
  const effectiveRole: UserRole =
    isFirebaseAdmin && state.role === 'researcher_admin' && isResearcherAuthenticated
      ? 'researcher_admin'
      : 'farmer_binaan';

  // Strict privacy isolation: farmers ONLY see their own block(s); only verified Researcher/Owner sees all
  const allAccessibleBlocks = useMemo(() => {
    if (effectiveRole === 'researcher_admin') {
      return state.blocks;
    }
    return state.blocks.filter(
      (b) => state.ownedBlockIds.includes(b.id) || (user?.uid ? b.ownerUid === user.uid : false)
    );
  }, [effectiveRole, state.blocks, state.ownedBlockIds, user?.uid]);

  const visibleBlocks = useMemo(() => {
    if (effectiveRole === 'researcher_admin') {
      return allAccessibleBlocks;
    }
    return allAccessibleBlocks.filter((b) => !b.archived);
  }, [effectiveRole, allAccessibleBlocks]);

  const archivedBlocks = useMemo(
    () => allAccessibleBlocks.filter((b) => Boolean(b.archived)),
    [allAccessibleBlocks]
  );

  const recordCountsByBlock = useMemo(() => {
    const counts: Record<
      string,
      { harvests: number; fertilizations: number; cashbook: number; diagnostics: number }
    > = {};
    const ensure = (id: string) => {
      if (!counts[id]) {
        counts[id] = { harvests: 0, fertilizations: 0, cashbook: 0, diagnostics: 0 };
      }
      return counts[id];
    };
    for (const h of state.harvests) ensure(h.block_id).harvests += 1;
    for (const f of state.fertilizations) ensure(f.block_id).fertilizations += 1;
    for (const c of state.cashbook) ensure(c.block_id).cashbook += 1;
    for (const d of state.diagnostics) ensure(d.block_id).diagnostics += 1;
    return counts;
  }, [state.harvests, state.fertilizations, state.cashbook, state.diagnostics]);

  const activeBlock =
    visibleBlocks.find((b) => b.id === state.selectedBlockId) ?? visibleBlocks[0];

  const isActiveBlockInCloud = activeBlock ? cloudBlockIds.includes(activeBlock.id) : false;
  const firebaseUserName = user
    ? user.displayName || user.email || 'Akun Google'
    : null;

  const openQuickModal = (mode: QuickModalMode) => {
    if (!activeBlock) return;
    setEditingHarvest(null);
    setQuickModalMode(mode);
    setQuickModalOpen(true);
  };

  const openEditHarvestModal = (harvest: HarvestLog) => {
    setEditingHarvest(harvest);
    setQuickModalMode('harvest');
    setQuickModalOpen(true);
  };

  const lockResearcherSession = useCallback(() => {
    if (researcherToken && researcherToken !== 'firebase-admin-session') {
      fetch('/api/researcher-auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${researcherToken}` },
      }).catch(() => {});
    }
    setResearcherToken(null);
    setRole('farmer_binaan');
  }, [researcherToken, setRole]);

  useEffect(() => {
    if (!authReady || isFirebaseAdmin) return;
    if (researcherToken) {
      setResearcherToken(null);
    }
    if (state.role === 'researcher_admin') {
      setRole('farmer_binaan');
    }
    if (state.activeTab === 'peneliti') {
      setActiveTab('beranda');
    }
  }, [authReady, isFirebaseAdmin, researcherToken, state.role, state.activeTab, setRole, setActiveTab]);

  const handleRequestRoleChange = (targetRole: UserRole) => {
    if (targetRole === 'researcher_admin') {
      if (!isFirebaseAdmin) {
        return;
      }
      if (isResearcherAuthenticated) {
        setRole('researcher_admin');
      } else {
        setAuthModalOpen(true);
      }
      return;
    }
    // Switching back to Petani Binaan locks researcher mode for confidentiality
    lockResearcherSession();
  };

  const handleTabChange = (tab: ActiveTab) => {
    if (tab === 'peneliti') {
      if (!isFirebaseAdmin) {
        setActiveTab('beranda');
        return;
      }
      if (!isResearcherAuthenticated) {
        setAuthModalOpen(true);
        return;
      }
    }
    setActiveTab(tab);
  };

  const handleAuthenticated = (token: string) => {
    if (!isFirebaseAdmin) return;
    setResearcherToken(token);
    setRole('researcher_admin');
    void refreshFromCloud();
  };

  const handleSignOut = () => {
    lockResearcherSession();
    void signOutFirebase();
  };

  const handleLockAppNow = useCallback(() => {
    if (!appLockConfig?.enabled) return;
    setProfileModalOpen(false);
    setQuickModalOpen(false);
    setIsSessionUnlocked(false);
  }, [appLockConfig?.enabled]);

  // Step 0: Enforce mandatory Google Account registration / sign-in before using the app
  if (!authReady || !user || !user.emailVerified) {
    return (
      <AuthGateView
        isCheckingSession={!authReady}
        signingIn={signingIn}
        needsVerification={Boolean(authReady && user && !user.emailVerified)}
        userEmail={user?.email}
        authError={authError}
        theme={theme}
        mode={mode}
        onSelectTheme={setTheme}
        onSelectMode={setMode}
        onClearError={clearAuthError}
        onSignInWithGoogle={() => {
          void signInWithGoogle();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  // Step 0.25: Enforce mandatory Admin approval before new accounts can access app data
  if (!isFirebaseAdmin && accessStatus !== 'approved') {
    return (
      <PendingApprovalView
        status={accessStatus}
        checking={checkingAccess}
        userDisplayName={user.displayName}
        userEmail={user.email}
        errorMessage={authError}
        theme={theme}
        mode={mode}
        onSelectTheme={setTheme}
        onSelectMode={setMode}
        onClearError={clearAuthError}
        onRefreshStatus={() => {
          void refreshAccessStatus();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  // Step 0.5: Enforce per-account App Lock (PIN 4 Digit / Fingerprint / Face ID) when enabled
  if (appLockConfig?.enabled && !isSessionUnlocked) {
    return (
      <AppLockScreen
        uid={user.uid}
        userDisplayName={user.displayName || ''}
        userEmail={user.email || ''}
        config={appLockConfig}
        theme={theme}
        mode={mode}
        onSelectTheme={setTheme}
        onSelectMode={setMode}
        onUnlocked={(updatedConfig) => {
          if (updatedConfig) setAppLockConfig(updatedConfig);
          lastActiveAtMsRef.current = Date.now();
          setIsSessionUnlocked(true);
        }}
        onSignOutAndResetLock={() => {
          clearAppLockConfig(user.uid);
          setAppLockConfig(null);
          setIsSessionUnlocked(true);
          handleSignOut();
        }}
      />
    );
  }

  // Step 1 & 2: Location/Weather detection + Garden Info setup (bypassed when Researcher/Owner logs into Monitoring
  // or when farmer only has archived plots so they can restore them without being trapped in onboarding)
  const needsOnboarding =
    !initialCloudLoaded ||
    (!isResearcherAuthenticated && (!locationConfigured || allAccessibleBlocks.length === 0));

  if (needsOnboarding) {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-dvh bg-tp-canvas flex items-center justify-center p-6">
              <div className="w-8 h-8 rounded-full border-2 border-tp-border border-t-tp-primary animate-spin" aria-label="Memuat penyiapan awal" />
            </div>
          }
        >
          <OnboardingSetupView
            initialCloudLoaded={initialCloudLoaded}
            locationConfigured={locationConfigured}
            hasBlocks={allAccessibleBlocks.length > 0}
            userDisplayName={user.displayName || ''}
            userEmail={user.email || ''}
            isFirebaseAdmin={isFirebaseAdmin}
            initialCoords={state.userCoords}
            theme={theme}
            mode={mode}
            onSelectTheme={setTheme}
            onSelectMode={setMode}
            onCompleteLocation={completeLocationOnboarding}
            onCreateBlock={(blockInput) => {
              addBlock(blockInput);
            }}
            onBackToLocation={resetLocationOnboarding}
            onOpenResearcherAuth={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
          />
        </Suspense>

        {authModalOpen && (
          <Suspense fallback={null}>
            <ResearcherAuthModal
              isOpen={authModalOpen}
              userEmail={user.email || ''}
              isFirebaseAdmin={isFirebaseAdmin}
              onClose={() => setAuthModalOpen(false)}
              onAuthenticated={handleAuthenticated}
            />
          </Suspense>
        )}
      </>
    );
  }

  const readableSyncOrAuthError = formatUserFacingFirestoreError(cloudSyncError, authError);

  const navProps = {
    role: effectiveRole,
    farmerMode: state.farmerMode,
    activeTab: state.activeTab,
    blocks: visibleBlocks,
    archivedBlockCount: archivedBlocks.length,
    selectedBlockId: activeBlock?.id ?? '',
    isOffline: state.isOffline,
    pendingOutboxCount,
    canAccessResearcher: isFirebaseAdmin,
    isResearcherAuthenticated,
    isAppLockEnabled: Boolean(appLockConfig?.enabled),
    firebaseUserName,
    firebaseAuthReady: authReady,
    isActiveBlockInCloud,
    cloudSyncing,
    theme,
    mode,
    onSelectTheme: setTheme,
    onSelectMode: setMode,
    onChangeRole: handleRequestRoleChange,
    onLockResearcher: lockResearcherSession,
    onLockAppNow: handleLockAppNow,
    onChangeFarmerMode: setFarmerMode,
    onChangeTab: handleTabChange,
    onSelectBlock: setSelectedBlockId,
    onToggleOffline: toggleOfflineMode,
    onSyncNow: syncOutboxNow,
    onBackupBlockToCloud: () => {
      if (activeBlock) {
        void backupBlockToCloud(activeBlock.id).then((counts) => {
          if (!counts) return;
          const totalRecords =
            counts.harvests + counts.fertilizations + counts.cashbook + counts.diagnostics;
          setProfileSavedNotice(
            `Salinan cloud lengkap tersimpan untuk ${activeBlock.block_name} (${totalRecords} catatan riwayat: ${counts.harvests} panen, ${counts.fertilizations} pemupukan, ${counts.cashbook} kas, ${counts.diagnostics} diagnosis).`
          );
        });
      }
    },
    onSignInGoogle: () => {
      void signInWithGoogle();
    },
    onSignOutGoogle: handleSignOut,
    onOpenProfile: () => {
      setProfileSavedNotice('');
      setProfileModalOpen(true);
    },
  };

  return (
    <div
      className={`min-h-dvh bg-tp-canvas text-tp-ink flex transition-colors duration-150 ${
        theme === 'senja' ? 'flex-col' : 'flex-col lg:flex-row'
      }`}
    >
      <SidebarRail {...navProps} />

      <div
        className={`flex-1 min-w-0 flex flex-col ${
          theme === 'senja'
            ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-10'
            : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8'
        }`}
      >
        <HeaderBar {...navProps} />
        <OfflineBanner
          isOfflineMode={state.isOffline}
          pendingCount={pendingOutboxCount}
          onSyncNow={syncOutboxNow}
        />

        {cloudDataTruncated && (
          <div className="max-w-6xl w-full mx-auto px-3 sm:px-4 lg:px-6 pt-3">
            <div
              role="status"
              className="rounded-xl bg-tp-accent-soft border border-tp-accent-border px-4 py-3 text-xs sm:text-sm font-semibold text-tp-accent-text"
            >
              Sebagian koleksi cloud mencapai batas pemuatan halaman maksimum. Gunakan filter atau ekspor per periode agar hasil analitik tetap akurat.
            </div>
          </div>
        )}

        {storageWarning && (
          <div className="max-w-6xl w-full mx-auto px-3 sm:px-4 lg:px-6 pt-3">
            <div
              role="alert"
              className="rounded-xl bg-tp-accent-soft border border-tp-accent-border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-tp-accent-text"
            >
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="break-words whitespace-normal">{storageWarning}</span>
              </div>
              <button
                type="button"
                onClick={clearStorageWarning}
                aria-label="Tutup peringatan penyimpanan perangkat"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-amber-200/70 dark:hover:bg-amber-900/50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {profileSavedNotice && (
          <div className="max-w-6xl w-full mx-auto px-3 sm:px-4 lg:px-6 pt-3">
            <div
              role="status"
              className="rounded-xl bg-tp-primary-soft border border-tp-primary-border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-tp-primary-text"
            >
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="break-words whitespace-normal">{profileSavedNotice}</span>
              </div>
            <button
              type="button"
              onClick={() => setProfileSavedNotice('')}
              aria-label="Tutup pemberitahuan profil"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-tp-primary-soft-hover shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {readableSyncOrAuthError && (
        <div className="max-w-6xl w-full mx-auto px-3 sm:px-4 lg:px-6 pt-3">
          <div
            role="alert"
            className="rounded-xl bg-tp-danger-soft border border-tp-danger-border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-tp-danger-text"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="break-words whitespace-normal">{readableSyncOrAuthError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearCloudSyncError();
                clearAuthError();
              }}
              aria-label="Tutup pemberitahuan galat"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-tp-danger-soft shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 ${
          theme === 'ladang' ? 'max-w-6xl' : 'max-w-7xl'
        }`}
      >
        {state.activeTab === 'peneliti' && isFirebaseAdmin && (
          effectiveRole === 'researcher_admin' ? (
            <Suspense
              fallback={
                <div className="bg-tp-surface rounded-2xl border border-tp-border p-8 text-center text-sm font-semibold text-tp-muted">
                  Memuat dasbor penelitian...
                </div>
              }
            >
              <ResearcherDashboardView
                blocks={state.blocks}
                harvests={state.harvests}
                fertilizations={state.fertilizations}
                cashbook={state.cashbook}
                diagnostics={state.diagnostics}
                refreshing={cloudSyncing}
                researcherToken={researcherToken}
                currentUserUid={user.uid}
                isFirebaseAdmin={isFirebaseAdmin}
                onRefreshData={() => {
                  void refreshFromCloud();
                }}
                onInspectBlock={(blockId) => {
                  setSelectedBlockId(blockId);
                  setActiveTab('beranda');
                }}
                onLockResearcher={lockResearcherSession}
                onSignOut={handleSignOut}
                onNotify={(msg) => setProfileSavedNotice(msg)}
                onResearcherTokenRotated={(nextToken) => setResearcherToken(nextToken)}
              />
            </Suspense>
          ) : (
            <section className="bg-tp-surface rounded-2xl border border-tp-border p-5 sm:p-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-tp-primary-soft border border-tp-primary-border text-tp-primary-text flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-tp-ink">
                Dasbor Peneliti Dilindungi Password
              </h1>
              <p className="text-sm text-tp-muted">
                Demi kerahasiaan data antar-petani, hanya Peneliti / Owner yang dapat memantau seluruh petak jagung binaan.
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
              >
                Masukkan Password Peneliti
              </button>
            </section>
          )
        )}

        {state.activeTab !== 'peneliti' && !activeBlock && (
          <section className="bg-tp-surface rounded-2xl border border-tp-border p-5 sm:p-8 text-center max-w-lg mx-auto space-y-4">
            {archivedBlocks.length > 0 ? (
              <div className="w-12 h-12 rounded-2xl bg-tp-primary-soft border border-tp-primary-border text-tp-primary-text flex items-center justify-center mx-auto">
                <Archive className="w-6 h-6" aria-hidden="true" />
              </div>
            ) : (
              <BrandEmblem size="lg" className="mx-auto" />
            )}
            <h1 className="text-xl font-extrabold text-tp-ink">
              {archivedBlocks.length > 0
                ? 'Semua Petak Lahan Sedang Diarsipkan'
                : 'Belum Ada Petak Lahan Jagung Terdaftar'}
            </h1>
            <p className="text-sm text-tp-muted">
              {archivedBlocks.length > 0
                ? `Anda memiliki ${archivedBlocks.length} petak di arsip. Pulihkan salah satu petak melalui Profil & Data Lahan agar dapat melanjutkan pencatatan.`
                : isFirebaseAdmin
                  ? 'Belum ada petak jagung petani binaan yang dapat ditampilkan pada tab ini. Anda dapat memantau seluruh petani melalui dasbor Monitoring Riset.'
                  : 'Belum ada petak lahan jagung aktif yang terdaftar pada akun ini. Silakan daftarkan petak lahan pertama Anda.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {archivedBlocks.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setProfileSavedNotice('');
                    setProfileModalOpen(true);
                  }}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
                >
                  Kelola &amp; Pulihkan Petak ({archivedBlocks.length})
                </button>
              ) : isFirebaseAdmin ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('peneliti')}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
                >
                  Kembali ke Monitoring Riset
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetLocationOnboarding}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
                >
                  Tambah Petak Lahan
                </button>
              )}
            </div>
          </section>
        )}

        {state.activeTab === 'beranda' && activeBlock && (
          <BerandaView
            block={activeBlock}
            farmerMode={state.farmerMode}
            weather={state.weather}
            harvests={state.harvests}
            fertilizations={state.fertilizations}
            cashbook={state.cashbook}
            diagnostics={state.diagnostics}
            theme={theme}
            onChangeWeather={setWeatherCondition}
            onRefreshWeatherNow={refreshWeatherNow}
            onSyncLocationAndWeather={syncBlockLocationAndWeather}
            onOpenQuickHarvest={() => openQuickModal('harvest')}
            onGoToTab={(tab) => handleTabChange(tab)}
          />
        )}

        {state.activeTab === 'kebun' && activeBlock && (
          <Suspense
            fallback={
              <div className="bg-tp-surface rounded-2xl border border-tp-border p-8 text-center text-sm font-semibold text-tp-muted">
                Memuat modul kebun &amp; pupuk...
              </div>
            }
          >
            <KebunPupukView
              block={activeBlock}
              farmerMode={state.farmerMode}
              weather={state.weather}
              fertilizations={state.fertilizations}
              theme={theme}
              onAddBlock={addBlock}
              onOpenProfile={() => {
                setProfileSavedNotice('');
                setProfileModalOpen(true);
              }}
              onUpdateLab={updateBlockLabCorrection}
              onAddFertilization={addFertilization}
              onUpdateFertilization={updateFertilization}
              onDeleteFertilization={deleteFertilization}
            />
          </Suspense>
        )}

        {state.activeTab === 'dokter' && activeBlock && (
          <Suspense
            fallback={
              <div className="bg-tp-surface rounded-2xl border border-tp-border p-8 text-center text-sm font-semibold text-tp-muted">
                Memuat Dokter Jagung...
              </div>
            }
          >
            <DokterJagungView
              block={activeBlock}
              farmerMode={state.farmerMode}
              fertilizations={state.fertilizations}
              diagnostics={state.diagnostics}
              theme={theme}
              onChangeFarmerMode={setFarmerMode}
              onSaveDiagnosticReport={addDiagnosticReport}
              onUpdateDiagnosticReport={updateDiagnosticReport}
              onDeleteDiagnosticReport={deleteDiagnosticReport}
            />
          </Suspense>
        )}

        {state.activeTab === 'panen' && activeBlock && (
          <Suspense
            fallback={
              <div className="bg-tp-surface rounded-2xl border border-tp-border p-8 text-center text-sm font-semibold text-tp-muted">
                Memuat modul panen &amp; kas...
              </div>
            }
          >
            <PanenKasView
              block={activeBlock}
              role={effectiveRole}
              farmerMode={state.farmerMode}
              harvests={state.harvests}
              fertilizations={state.fertilizations}
              cashbook={state.cashbook}
              diagnostics={state.diagnostics}
              onOpenQuickHarvest={() => openQuickModal('harvest')}
              onEditHarvest={openEditHarvestModal}
              onDeleteHarvest={deleteHarvest}
              onAddCashEntry={addCashbookEntry}
              onUpdateCashEntry={updateCashbookEntry}
              onDeleteCashEntry={deleteCashbookEntry}
              onRequestResearcherAccess={
                isFirebaseAdmin ? () => handleRequestRoleChange('researcher_admin') : undefined
              }
            />
          </Suspense>
        )}
      </main>

      <footer className="max-w-6xl w-full mx-auto px-3 sm:px-4 lg:px-6 pt-4 pb-6 border-t border-tp-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-tp-muted">
        <div className="flex items-center gap-2.5 text-center sm:text-left">
          <BrandEmblem size="sm" className="hidden sm:flex" />
          <div className="space-y-0.5">
            <div>
              <strong className="text-tp-primary-text">Jagung Pintar</strong> · Budidaya Jagung Presisi · Program Penelitian Agronomi &amp; Pengabdian Masyarakat
            </div>
            <div className="font-semibold text-tp-ink">
              Created and developed by Pebri Adrianto Prasetia
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshFromCloud();
          }}
          disabled={cloudSyncing}
          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note font-semibold text-tp-ink flex items-center gap-1.5 disabled:opacity-60 transition-colors shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{cloudSyncing ? 'Menyinkronkan...' : 'Muat Ulang Data Cloud'}</span>
        </button>
      </footer>
      </div>

      <BottomNav
        role={effectiveRole}
        activeTab={state.activeTab}
        theme={theme}
        onChangeTab={handleTabChange}
        onOpenFabMenu={() => openQuickModal('menu')}
      />

      {activeBlock && quickModalOpen && (
        <Suspense fallback={null}>
          <QuickActionModal
            isOpen={quickModalOpen}
            initialMode={quickModalMode}
            blocks={visibleBlocks}
            selectedBlockId={activeBlock.id}
            harvests={state.harvests}
            editingHarvest={editingHarvest}
            theme={theme}
            onClose={() => {
              setQuickModalOpen(false);
              setEditingHarvest(null);
            }}
            onSaveHarvest={addHarvest}
            onUpdateHarvest={updateHarvest}
            onGoToFertilization={() => handleTabChange('kebun')}
            onGoToDoctor={() => handleTabChange('dokter')}
          />
        </Suspense>
      )}

      {authModalOpen && (
        <Suspense fallback={null}>
          <ResearcherAuthModal
            isOpen={authModalOpen}
            userEmail={user.email || ''}
            isFirebaseAdmin={isFirebaseAdmin}
            onClose={() => setAuthModalOpen(false)}
            onAuthenticated={handleAuthenticated}
          />
        </Suspense>
      )}

      {profileModalOpen && (
        <Suspense fallback={null}>
          <ProfileSettingsModal
            isOpen={profileModalOpen}
            onClose={() => setProfileModalOpen(false)}
            blocks={visibleBlocks.filter((b) => !b.archived)}
            archivedBlocks={archivedBlocks}
            recordCountsByBlock={recordCountsByBlock}
            activeBlockId={activeBlock?.id ?? ''}
            userDisplayName={user.displayName || ''}
            userEmail={user.email || ''}
            userUid={user.uid}
            role={effectiveRole}
            weather={state.weather}
            userCoords={state.userCoords}
            appLockConfig={appLockConfig}
            onAppLockChanged={(next) => {
              setAppLockConfig(next);
              lastActiveAtMsRef.current = Date.now();
              setIsSessionUnlocked(true);
            }}
            onLockAppNow={handleLockAppNow}
            onSaveBlockProfile={(blockId, updates) => {
              updateBlockProfile(blockId, updates);
              setProfileSavedNotice(
                `Profil & data lahan jagung "${updates.block_name}" (${updates.farmer_name}) berhasil diperbarui.`
              );
            }}
            onStartNewSeason={(blockId, params) => {
              const prevBlock = state.blocks.find((b) => b.id === blockId);
              const nextMt = (prevBlock?.active_season ?? 1) + 1;
              startNewPlantingSeason(blockId, params);
              setProfileSavedNotice(
                `Musim Tanam ke-${nextMt} berhasil dimulai untuk petak "${prevBlock?.block_name ?? blockId}". Siklus sebelumnya telah diarsipkan.`
              );
            }}
            onArchiveBlock={(blockId) => {
              const blk = state.blocks.find((b) => b.id === blockId);
              archiveBlock(blockId);
              setProfileSavedNotice(
                `Petak "${blk?.block_name ?? blockId}" diarsipkan. Seluruh catatan aman dan dapat dipulihkan kapan saja.`
              );
            }}
            onRestoreBlock={(blockId) => {
              const blk = state.blocks.find((b) => b.id === blockId);
              restoreBlock(blockId);
              setProfileSavedNotice(
                `Petak "${blk?.block_name ?? blockId}" berhasil dipulihkan ke daftar petak aktif.`
              );
            }}
            onDeleteBlock={(blockId) => {
              const blk = state.blocks.find((b) => b.id === blockId);
              deleteBlock(blockId);
              setProfileSavedNotice(
                `Petak "${blk?.block_name ?? blockId}" beserta seluruh riwayat panen, pemupukan, kas, dan diagnosanya telah dihapus permanen.`
              );
            }}
            onUpdateWeather={setWeatherCondition}
            onSyncLocationAndWeather={syncBlockLocationAndWeather}
            onResetLocationOnboarding={resetLocationOnboarding}
          />
        </Suspense>
      )}
    </div>
  );
}
