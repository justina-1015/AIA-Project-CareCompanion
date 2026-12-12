'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Accessibility,
  Calendar,
  Check,
  ChevronDown,
  FileHeart,
  KeyRound,
  MessageCircleHeart,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  UserCog,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import AddVisitScheduleModal from './AddVisitScheduleModal';
import BottomTabBar from './BottomTabBar';
import HomeHubTab from './HomeHubTab';
import DailyRecordsTimelineView from './DailyRecordsTimelineView';
import SelfReportedEditorSheet from './SelfReportedEditorSheet';
import CareeManagementSheet from './CareeManagementSheet';
import AddOrLinkCareeSheet from './AddOrLinkCareeSheet';
import VisitsTab from './VisitsTab';
import FamilyActivityTab from './FamilyActivityTab';
import PrescriptionsTab from './PrescriptionsTab';
import PharmacyPartnerPortal from './PharmacyPartnerPortal';
import PersonaSwitcherSheet from './PersonaSwitcherSheet';
import FloatingPharmacyHelper from './FloatingPharmacyHelper';
import {
  AccessibleBottomSheet,
  AccessibleButton,
  AccessibleCard,
} from './ui/AccessiblePrimitives';
import { createSeedData, SEED_CAREGIVERS } from '@/lib/seed-data';
import {
  TEST_PERSONAS,
  type TestPersona,
  type VerificationItem,
} from '@/lib/test-personas';
import {
  buildAdvancedKitForCustomUser,
  buildCustomUserBundle,
  isSelfCareeProfile,
  type CreateCustomUserInput,
} from '@/lib/custom-user-sandbox';
import {
  addDays,
  createEntityId,
  getTodayDateStr,
  reconcileCareeSeniorStatus,
} from '@/lib/nhi-calculator';
import { canCancelVisit } from '@/lib/calendar-utils';
import { countUnreadFamilyNotifications } from '@/lib/home-utils';
import type {
  AppTab,
  Caree,
  CareeType,
  CaregiverMember,
  ClaimedAttribution,
  DailyObservation,
  FamilyNotification,
  Gender,
  OfflineQueueItem,
  Prescription,
  PrescriptionsSubTab,
  ProfileManagementMode,
  SelfReportedContent,
  VisitSchedule,
} from '@/lib/types';
import {
  clearPersistedAppState,
  loadPersistedAppState,
  savePersistedAppState,
} from '@/lib/storage';

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOfflineSnapshot() {
  return !navigator.onLine;
}

function getServerOfflineSnapshot() {
  return false;
}

export default function CareCompanionApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [carees, setCarees] = useState<Caree[]>([]);
  const [activeCareeId, setActiveCareeId] = useState<string>('caree-grandpa');
  const [observations, setObservations] = useState<DailyObservation[]>([]);
  const [visits, setVisits] = useState<VisitSchedule[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [notifications, setNotifications] = useState<FamilyNotification[]>([]);
  const [claimedCoupons, setClaimedCoupons] = useState<ClaimedAttribution[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [customCaregivers, setCustomCaregivers] = useState<CaregiverMember[]>(
    []
  );
  const [customPersonas, setCustomPersonas] = useState<TestPersona[]>([]);
  const [checklistProgress, setChecklistProgress] = useState<
    Record<string, boolean>
  >({});

  // Sub-view & modal states
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [prescriptionsSubTab, setPrescriptionsSubTab] =
    useState<PrescriptionsSubTab>('pharmacies');
  const [showDailyRecordsSheet, setShowDailyRecordsSheet] = useState(false);
  const [homeAddVisitDate, setHomeAddVisitDate] = useState<string | null>(null);
  const [knowledgeRevision, setKnowledgeRevision] = useState(0);
  const [selfReportedEditorCareeId, setSelfReportedEditorCareeId] = useState<
    string | null
  >(null);

  // Active Test Persona & accessibility modes
  const [activePersonaId, setActivePersonaId] = useState<string>(
    TEST_PERSONAS[0].personaId
  );
  const [currentUserId, setCurrentUserId] = useState<string>(
    SEED_CAREGIVERS[0].userId
  );
  const [elderMode, setElderMode] = useState(false);
  const browserOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOfflineSnapshot,
    getServerOfflineSnapshot
  );
  const [simulatedWeakNet, setSimulatedWeakNet] = useState(false);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Bottom Sheets & Interactive Helpers
  const [showCareePickerSheet, setShowCareePickerSheet] = useState(false);
  const [showPersonaSheet, setShowPersonaSheet] = useState(false);
  const [showAddCareeModal, setShowAddCareeModal] = useState(false);
  const [addCareeInitialMode, setAddCareeInitialMode] = useState<'create' | 'link'>('create');
  const [managingCareeId, setManagingCareeId] = useState<string | null>(null);
  const [showAppSettingsSheet, setShowAppSettingsSheet] = useState(false);
  const [simulatedToday, setSimulatedToday] = useState<string>(() =>
    getTodayDateStr()
  );
  const [pharmacyHelperOpen, setPharmacyHelperOpen] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const resetMainScrollTop = useCallback(() => {
    const el = mainScrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
  }, []);

  const isOffline = browserOffline || simulatedWeakNet;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4200);
  }, []);

  const handleNavigateTab = useCallback(
    (nextTab: AppTab) => {
      if (nextTab === 'clinic-care' || nextTab === 'records') {
        setActiveTab('home');
        if (nextTab === 'records') {
          setShowDailyRecordsSheet(true);
        }
        setPharmacyHelperOpen(false);
        resetMainScrollTop();
        return;
      }

      setActiveTab(nextTab);
      if (nextTab === 'home') {
        setSelectedVisitId(null);
      }
      if (nextTab === 'prescriptions') {
        setPrescriptionsSubTab((prev) =>
          prev === 'vouchers' ? 'vouchers' : 'pharmacies'
        );
        setPharmacyHelperOpen(false);
      } else {
        setPharmacyHelperOpen(false);
      }
      resetMainScrollTop();
    },
    [resetMainScrollTop]
  );

  const handleMarkNotificationRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  }, []);

  const handleMarkAllNotificationsRead = useCallback((careeId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.careeId === careeId ? { ...n, read: true } : n))
    );
  }, []);

  // Always reset scrollable canvas to top when switching tabs, sub-tabs, carees, or clinic views
  useEffect(() => {
    resetMainScrollTop();
    const rafId = window.requestAnimationFrame(() => {
      resetMainScrollTop();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeTab,
    activeCareeId,
    prescriptionsSubTab,
    selectedVisitId,
    resetMainScrollTop,
  ]);

  // Sync 友善大字模式 to root <html> so Tailwind rem typography scales clearly larger
  useEffect(() => {
    document.documentElement.classList.toggle('elder-mode', elderMode);
    return () => {
      document.documentElement.classList.remove('elder-mode');
    };
  }, [elderMode]);

  // Load persisted or seed data via dedicated storage module
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const persisted = loadPersistedAppState();
      if (persisted) {
        setCarees(persisted.carees);
        setActiveCareeId(persisted.activeCareeId ?? persisted.carees[0].careeId);
        setObservations(persisted.observations);
        setVisits(persisted.visits);
        setPrescriptions(persisted.prescriptions);
        setNotifications(persisted.notifications);
        setClaimedCoupons(persisted.claimedCoupons);
        setOfflineQueue(persisted.offlineQueue);
        setCustomCaregivers(persisted.customCaregivers);
        setCustomPersonas(persisted.customPersonas);
        setChecklistProgress(persisted.checklistProgress);

        const availablePersonas = [...persisted.customPersonas, ...TEST_PERSONAS];
        const matchedPersona = persisted.activePersonaId
          ? availablePersonas.find((p) => p.personaId === persisted.activePersonaId)
          : undefined;
        if (matchedPersona) {
          setActivePersonaId(matchedPersona.personaId);
          setCurrentUserId(matchedPersona.linkedUserId);
        } else if (persisted.currentUserId) {
          setCurrentUserId(persisted.currentUserId);
        }

        if (typeof persisted.elderMode === 'boolean') {
          setElderMode(persisted.elderMode);
        }

        setHydrated(true);
        return;
      }

      const seed = createSeedData();
      const today = getTodayDateStr();
      const reconciledSeedCarees = seed.carees.map((c) =>
        reconcileCareeSeniorStatus(c, today)
      );
      setCarees(reconciledSeedCarees);
      setActiveCareeId(reconciledSeedCarees[0].careeId);
      setObservations(seed.observations);
      setVisits(seed.visits);
      setPrescriptions(seed.prescriptions);
      setNotifications(seed.notifications);
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Save complete state (domain data + active persona/caree/elderMode) to localStorage
  useEffect(() => {
    if (!hydrated) return;
    savePersistedAppState({
      carees,
      observations,
      visits,
      prescriptions,
      notifications,
      claimedCoupons,
      offlineQueue,
      customCaregivers,
      customPersonas,
      checklistProgress,
      activePersonaId,
      currentUserId,
      activeCareeId,
      elderMode,
    });
  }, [
    hydrated,
    carees,
    observations,
    visits,
    prescriptions,
    notifications,
    claimedCoupons,
    offlineQueue,
    customCaregivers,
    customPersonas,
    checklistProgress,
    activePersonaId,
    currentUserId,
    activeCareeId,
    elderMode,
  ]);

  const flushOfflineQueue = useCallback(async () => {
    if (isOffline || offlineQueue.length === 0 || syncingQueue) return;
    setSyncingQueue(true);
    const items = [...offlineQueue];
    let syncedCount = 0;

    for (const item of items) {
      try {
        if (item.type === 'OBSERVATION') {
          const p = item.payload;
          let content = typeof p.content === 'string' ? p.content : '';
          let aiAssisted = Boolean(p.aiAssisted);

          if (!content && typeof p.audioBase64 === 'string') {
            const res = await fetch('/api/v1/audio/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: p.audioBase64,
                mimeType: p.mimeType,
              }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data.transcript) {
                content = data.transcript;
                aiAssisted = true;
              }
            }
          }

          if (content) {
            setObservations((prev) => [
              {
                observationId: createEntityId('obs-sync'),
                careeId: item.careeId,
                recordedDate: (p.recordedDate as string) || getTodayDateStr(),
                recordedAt: (p.recordedAt as string) || new Date().toISOString(),
                inputType: (p.inputType as 'VOICE_STT' | 'TEXT') || 'VOICE_STT',
                authorUserId: (p.authorUserId as string) || currentUserId,
                authorName: (p.authorName as string) || '家庭成員',
                content,
                synced: true,
                aiAssisted,
              },
              ...prev,
            ]);
          }
          syncedCount += 1;
        } else if (item.type === 'POST_VISIT_AUDIO') {
          const p = item.payload;
          const res = await fetch('/api/v1/visits/summary/convert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: p.audioBase64 || undefined,
              audioMimeType: p.audioMimeType || undefined,
              transcriptText: p.transcriptText || undefined,
              visitDate: p.visitDate,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.aiConnected && data.structuredSummary) {
              const visitId = p.visitId as string;
              setVisits((prev) =>
                prev.map((v) =>
                  v.visitId === visitId
                    ? {
                        ...v,
                        postVisitSummary: {
                          summaryId: createEntityId('sum-sync'),
                          createdAt: new Date().toISOString(),
                          publishStatus: 'DRAFT_PENDING_REVIEW',
                          publishedAt: null,
                          publishedByName: null,
                          transcript: data.transcript,
                          audioDurationSeconds: 120,
                          attachedPhotoName: null,
                          visitHighlights: data.structuredSummary.visitHighlights,
                          doctorInstructions:
                            data.structuredSummary.doctorInstructions,
                          medicationAndFollowUpNotes:
                            data.structuredSummary.medicationAndFollowUpNotes,
                          nextVisitDetection: data.nextVisitDetection,
                          uploadedFromOfflineCache: true,
                        },
                      }
                    : v
                )
              );
            }
          }
          syncedCount += 1;
        } else {
          syncedCount += 1;
        }
      } catch {
        // Continue syncing remaining items
      }
    }

    setOfflineQueue([]);
    setSyncingQueue(false);
    if (syncedCount > 0) {
      showToast(`網路已恢復，已自動背景同步 ${syncedCount} 筆本機暫存紀錄。`);
    }
  }, [isOffline, offlineQueue, syncingQueue, currentUserId, showToast]);

  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0 && hydrated) {
      const timer = window.setTimeout(() => {
        void flushOfflineQueue();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [isOffline, offlineQueue.length, hydrated, flushOfflineQueue]);

  const allCaregivers: CaregiverMember[] = [
    ...SEED_CAREGIVERS,
    ...customCaregivers,
  ];
  const allPersonas: TestPersona[] = [...customPersonas, ...TEST_PERSONAS];

  const currentUser: CaregiverMember =
    allCaregivers.find((c) => c.userId === currentUserId) ?? SEED_CAREGIVERS[0];

  const activePersona: TestPersona =
    allPersonas.find((p) => p.personaId === activePersonaId) ?? TEST_PERSONAS[0];

  // Dynamically compare each member's birthDate against current/simulated date
  // so anyone turning 65 automatically receives the「長者」tag for pharmacy matching.
  const reconciledCarees: Caree[] = carees.map((c) =>
    reconcileCareeSeniorStatus(c, simulatedToday)
  );

  const visibleCarees: Caree[] = reconciledCarees.filter((c) =>
    Array.isArray(c.authorizedUserIds)
      ? c.authorizedUserIds.includes(currentUser.userId)
      : activePersona.visibleCareeIds.includes(c.careeId) ||
        c.createdByUserId === currentUser.userId
  );

  const activeCaree: Caree | null =
    visibleCarees.find((c) => c.careeId === activeCareeId) ??
    visibleCarees[0] ??
    null;

  const visibleCareeIdSet = new Set(visibleCarees.map((c) => c.careeId));
  const visibleNotifications = notifications.filter((n) =>
    visibleCareeIdSet.has(n.careeId)
  );

  // Per-role strict coupon isolation: each role sees only their own claimed vouchers
  const userScopedCoupons = claimedCoupons.filter(
    (c) => c.ownerUserId === currentUser.userId
  );

  const isPharmacyPartner =
    activePersona.portalRole === 'PHARMACY_PARTNER' ||
    currentUser.role === 'PHARMACY_PARTNER';

  const handleApplyPersona = (persona: TestPersona) => {
    setActivePersonaId(persona.personaId);
    setCurrentUserId(persona.linkedUserId);
    // Reset simulated date to baseline today when switching personas to prevent cross-role date drift
    setSimulatedToday(getTodayDateStr());
    if (persona.defaultCareeId) {
      setActiveCareeId(persona.defaultCareeId);
    } else {
      setActiveCareeId('');
    }
    setSelectedVisitId(null);
    if (
      persona.defaultTab === 'clinic-care' ||
      persona.defaultTab === 'records'
    ) {
      setActiveTab('home');
      setPharmacyHelperOpen(false);
    } else if (persona.defaultTab === 'prescriptions') {
      if (persona.defaultPrescriptionsSubTab === 'calendar') {
        setActiveTab('home');
      } else {
        setActiveTab('prescriptions');
        setPrescriptionsSubTab(
          persona.defaultPrescriptionsSubTab ?? 'pharmacies'
        );
      }
      setPharmacyHelperOpen(false);
    } else {
      setActiveTab(persona.defaultTab);
      setPharmacyHelperOpen(false);
    }
    setElderMode(persona.defaultElderMode);
    setSimulatedWeakNet(persona.defaultOfflineMode);
    setSelfReportedEditorCareeId(null);
    showToast(
      `已切換驗證角色：${persona.code} ${persona.name}（模擬日期已重置回今日）`
    );
  };

  const handleSwitchCurrentUser = (userId: string) => {
    const matchedPersona = allPersonas.find((p) => p.linkedUserId === userId);
    if (matchedPersona) {
      handleApplyPersona(matchedPersona);
      return;
    }
    setCurrentUserId(userId);
    setSimulatedToday(getTodayDateStr());
  };

  const handleCreateCustomUser = (input: CreateCustomUserInput) => {
    const baselineToday = getTodayDateStr();
    const bundle = buildCustomUserBundle(
      input,
      customPersonas.length,
      baselineToday
    );
    setCustomCaregivers((prev) => [bundle.caregiver, ...prev]);
    setCustomPersonas((prev) => [bundle.persona, ...prev]);
    if (bundle.initialCaree) {
      setCarees((prev) => [...prev, bundle.initialCaree!]);
    }
    if (bundle.initialNotification) {
      setNotifications((prev) => [bundle.initialNotification!, ...prev]);
    }
    // Automatically log in as the newly created custom user
    setActivePersonaId(bundle.persona.personaId);
    setCurrentUserId(bundle.caregiver.userId);
    setActiveCareeId(bundle.initialCaree?.careeId ?? '');
    setSelectedVisitId(null);
    setActiveTab('home');
    setPrescriptionsSubTab('pharmacies');
    setPharmacyHelperOpen(false);
    setSimulatedToday(baselineToday);
    setElderMode(bundle.persona.defaultElderMode);
    setSimulatedWeakNet(false);
    setSelfReportedEditorCareeId(null);
    showToast(
      bundle.initialCaree
        ? `已新增並切換為「${bundle.persona.name}」，並建立本人健康檔案！可立即體驗所有功能。`
        : `已新增並切換為「${bundle.persona.name}」，請點「新增／串連」建立本人或家人檔案開始體驗！`
    );
  };

  const handleDeleteCustomUser = (personaId: string) => {
    const target = customPersonas.find((p) => p.personaId === personaId);
    if (!target) return;

    const targetCareeIds = new Set(
      carees
        .filter((c) => c.familyId === target.familyId)
        .map((c) => c.careeId)
    );

    setCustomPersonas((prev) => prev.filter((p) => p.personaId !== personaId));
    setCustomCaregivers((prev) =>
      prev.filter((cg) => cg.userId !== target.linkedUserId)
    );
    setCarees((prev) => prev.filter((c) => c.familyId !== target.familyId));
    setVisits((prev) => prev.filter((v) => !targetCareeIds.has(v.careeId)));
    setPrescriptions((prev) =>
      prev.filter((rx) => !targetCareeIds.has(rx.careeId))
    );
    setObservations((prev) =>
      prev.filter((o) => !targetCareeIds.has(o.careeId))
    );
    setNotifications((prev) =>
      prev.filter((n) => !targetCareeIds.has(n.careeId))
    );
    setClaimedCoupons((prev) =>
      prev.filter((c) => c.ownerUserId !== target.linkedUserId)
    );

    if (activePersonaId === personaId) {
      handleApplyPersona(TEST_PERSONAS[0]);
    }
    showToast(`已刪除自訂驗證使用者「${target.name}」及其隔離資料。`);
  };

  const handleApplyAdvancedKit = (personaId: string) => {
    const targetPersona = customPersonas.find((p) => p.personaId === personaId);
    const targetCaregiver = customCaregivers.find(
      (c) => c.userId === targetPersona?.linkedUserId
    );
    if (!targetPersona || !targetCaregiver || targetPersona.advancedKitApplied) {
      return;
    }

    const baselineToday = getTodayDateStr();
    const kit = buildAdvancedKitForCustomUser({
      persona: targetPersona,
      caregiver: targetCaregiver,
      existingCarees: carees,
      todayDate: baselineToday,
    });

    const nowIso = new Date().toISOString();
    setCarees((prev) => {
      const merged = [...prev, ...kit.newCarees];
      return merged.map((c) =>
        c.careeId === kit.selfDraftPatch.careeId
          ? {
              ...c,
              selfReportedProfile: {
                ...c.selfReportedProfile,
                managementMode: 'SELF_CONFIRM_REQUIRED',
                confirmationStatus: 'PENDING_CONFIRMATION',
                pendingDraft: kit.selfDraftPatch.pendingDraft,
                lastModifiedByUserId: 'cg-sim-family',
                lastModifiedByName: '共同照護家人（範例）',
                lastModifiedByRole: 'CAREGIVER',
                lastModifiedAt: nowIso,
              },
            }
          : c
      );
    });
    setCustomCaregivers((prev) =>
      prev.map((cg) =>
        cg.userId === targetCaregiver.userId
          ? { ...cg, linkedCareeId: kit.updatedSelfCareeId }
          : cg
      )
    );
    setCustomPersonas((prev) =>
      prev.map((p) =>
        p.personaId === personaId
          ? {
              ...p,
              advancedKitApplied: true,
              defaultCareeId: kit.updatedSelfCareeId,
              visibleCareeIds: Array.from(
                new Set([
                  ...p.visibleCareeIds,
                  kit.updatedSelfCareeId,
                  ...kit.newCarees.map((c) => c.careeId),
                ])
              ),
            }
          : p
      )
    );
    setVisits((prev) => [...kit.newVisits, ...prev]);
    setPrescriptions((prev) => [...kit.newPrescriptions, ...prev]);
    setObservations((prev) => [...kit.newObservations, ...prev]);
    setNotifications((prev) => [...kit.newNotifications, ...prev]);
    setActiveCareeId(kit.updatedSelfCareeId);
    setSimulatedToday(baselineToday);
    setActiveTab('home');
    showToast(
      `已為「${targetPersona.name}」套用進階測試情境（含待本人確認、同日雙診、明日24h、倒數3天雙慢箋與兩天後滿65歲長輩）！`
    );
  };

  const handleToggleChecklistItem = (personaId: string, itemId: string) => {
    const key = `${personaId}:${itemId}`;
    setChecklistProgress((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleJumpToVerificationItem = (item: VerificationItem) => {
    if (!item.targetTab) return;
    if (item.targetTab === 'clinic-care') {
      setActiveTab('home');
      setSelectedVisitId(null);
      setPharmacyHelperOpen(false);
      return;
    }
    if (item.targetTab === 'records') {
      setActiveTab('home');
      setShowDailyRecordsSheet(true);
      setPharmacyHelperOpen(false);
      return;
    }
    if (item.targetTab === 'prescriptions') {
      if (item.targetPrescriptionsSubTab === 'calendar') {
        setActiveTab('home');
        setSelectedVisitId(null);
      } else {
        setActiveTab('prescriptions');
        setPrescriptionsSubTab(item.targetPrescriptionsSubTab ?? 'pharmacies');
      }
      setPharmacyHelperOpen(false);
      return;
    }
    setActiveTab(item.targetTab);
    setPharmacyHelperOpen(false);
  };

  const handleCreateNewCaree = (input: {
    type: CareeType;
    isSelfProfile: boolean;
    isSeniorTagged: boolean;
    displayName: string;
    nickname: string;
    birthDate: string;
    birthYear: number;
    gender: Gender;
    district: string;
    address: string;
    managementMode: ProfileManagementMode;
    medicalHistory: string;
    drugAllergies: string;
    foodAllergies: string;
  }) => {
    const nowIso = new Date().toISOString();
    const isSelf = input.isSelfProfile;
    const isManagedByFamily =
      !isSelf &&
      (input.type === 'CHILD' ||
        input.managementMode === 'FULL_FAMILY_MANAGED');
    const codeSuffix = createEntityId('c')
      .replace(/\D/g, '')
      .slice(-4)
      .padStart(4, '7');
    const careeLinkCode = `HJZ-${input.birthYear}-${codeSuffix}`;
    const guardianRealName = currentUser.realName || currentUser.displayName;

    const rawCreated: Caree = {
      careeId: createEntityId(isSelf ? 'caree-self' : 'caree'),
      familyId: activePersona.familyId,
      careeLinkCode,
      authorizedUserIds: [currentUser.userId],
      pendingLinkRequests: [],
      createdByUserId: currentUser.userId,
      selfOwnerUserId: isSelf ? currentUser.userId : null,
      type: input.isSeniorTagged ? 'ELDERLY' : input.type,
      isSeniorTagged: input.isSeniorTagged,
      displayName: input.displayName,
      nickname: input.nickname,
      generalDemographics: {
        birthYear: input.birthYear,
        birthDate: input.birthDate,
        gender: input.gender,
        district: input.district,
        address: input.address,
      },
      legalGuardianConsent:
        !isSelf && input.type === 'CHILD'
          ? {
              guardianUserId: currentUser.userId,
              guardianName: guardianRealName,
              consentedAt: nowIso,
              policyVersion: 'PDPA-MINOR-v1.0',
            }
          : null,
      selfReportedProfile: {
        managementMode: isManagedByFamily
          ? 'FULL_FAMILY_MANAGED'
          : 'SELF_CONFIRM_REQUIRED',
        medicalHistory: input.medicalHistory.trim() || null,
        drugAllergies: input.drugAllergies.trim() || null,
        foodAllergies: input.foodAllergies.trim() || null,
        confirmationStatus: isSelf
          ? 'CONFIRMED'
          : isManagedByFamily
            ? 'NOT_REQUIRED'
            : 'CONFIRMED',
        pendingDraft: null,
        lastModifiedByUserId: currentUser.userId,
        lastModifiedByName: currentUser.displayName,
        lastModifiedByRole: isSelf ? 'SELF' : 'CAREGIVER',
        lastModifiedAt: nowIso,
        confirmedBySelfAt: isSelf ? nowIso : null,
        reminder48hSentAt: null,
        revisionNote: null,
        version: 1,
      },
    };
    const created = reconcileCareeSeniorStatus(rawCreated, simulatedToday);

    setCarees((prev) => [...prev, created]);
    if (isSelf) {
      setCustomCaregivers((prev) =>
        prev.map((cg) =>
          cg.userId === currentUser.userId
            ? { ...cg, linkedCareeId: created.careeId }
            : cg
        )
      );
    }
    setActiveCareeId(created.careeId);
    setSelectedVisitId(null);
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: created.careeId,
        category: 'CAREE_LINKED',
        title: isSelf
          ? `已建立本人健康檔案「${created.nickname}」${created.isSeniorTagged ? '（長者註記）' : ''}`
          : `已建立被照護者檔案「${created.nickname}」${created.isSeniorTagged ? '（長者註記）' : ''}`,
        body: isSelf
          ? `由 ${currentUser.displayName} 建立本人檔案（自管直接生效），專屬家庭照護邀請碼為 ${created.careeLinkCode}，日後亦可分享給家人協作。`
          : `由 ${currentUser.displayName} 建檔完成，專屬家庭照護邀請碼為 ${created.careeLinkCode}，可分享給其他家人共用同一份檔案。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'home',
      },
      ...prev,
    ]);
    showToast(
      isSelf
        ? `已建立「${created.nickname}（本人）」健康檔案${created.isSeniorTagged ? '（滿 65 歲已自動加上長者註記）' : ''}！專屬邀請碼：${created.careeLinkCode}`
        : `已建立「${created.nickname}」檔案${created.isSeniorTagged ? '（滿 65 歲已自動加上長者註記）' : ''}！家庭邀請碼：${created.careeLinkCode}`
    );
  };

  const handleUnlinkCaree = (careeId: string) => {
    const target = carees.find((c) => c.careeId === careeId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    setCarees((prev) =>
      prev.map((c) =>
        c.careeId === careeId
          ? {
              ...c,
              authorizedUserIds: c.authorizedUserIds.filter(
                (uid) => uid !== currentUser.userId
              ),
            }
          : c
      )
    );

    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId,
        category: 'CAREE_UNLINKED',
        title: `${currentUser.displayName} 已退出「${target.nickname}」的照護追蹤`,
        body: `${currentUser.displayName} 已解除綁定此被照護者，其他家人的歷史紀錄不受影響；日後可透過邀請碼（${target.careeLinkCode}）或身分比對重新串連。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'activity',
      },
      ...prev,
    ]);

    const remaining = visibleCarees.filter((c) => c.careeId !== careeId);
    setActiveCareeId(remaining[0]?.careeId ?? '');
    setSelectedVisitId(null);
    setManagingCareeId(null);
    showToast(
      `已取消追蹤「${target.nickname}」，您將不再看到先前紀錄。日後可透過邀請碼或重新建檔身分比對串連復原。`
    );
  };

  const handleLinkCareeByCode = (
    careeId: string,
    inviteCode: string
  ): { ok: boolean; message: string } => {
    const target = carees.find((c) => c.careeId === careeId);
    if (!target) {
      return { ok: false, message: '找不到對應的家庭檔案。' };
    }
    if (target.careeLinkCode.toUpperCase() !== inviteCode.trim().toUpperCase()) {
      return {
        ok: false,
        message: '邀請碼不符，請向已建檔家人或法定代理人確認正確代碼。',
      };
    }

    const nowIso = new Date().toISOString();
    setCarees((prev) =>
      prev.map((c) =>
        c.careeId === careeId
          ? {
              ...c,
              authorizedUserIds: Array.from(
                new Set([...c.authorizedUserIds, currentUser.userId])
              ),
              pendingLinkRequests: (c.pendingLinkRequests ?? []).filter(
                (r) => r.requesterUserId !== currentUser.userId
              ),
            }
          : c
      )
    );
    setActiveCareeId(careeId);
    setSelectedVisitId(null);
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId,
        category: 'CAREE_LINKED',
        title: `${currentUser.displayName} 已透過邀請碼串連加入「${target.nickname}」`,
        body: `已確認為同一位被照護者（${target.displayName}）並同步歷史日常紀錄、看診摘要與慢箋排程。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'home',
      },
      ...prev,
    ]);
    showToast(
      `串連成功！已將「${target.nickname}」歸戶至同一份家庭檔案並同步歷史紀錄。`
    );
    return { ok: true, message: '串連成功' };
  };

  const handleRequestCareeLink = (careeId: string) => {
    const target = carees.find((c) => c.careeId === careeId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    const isChild = target.type === 'CHILD';
    const approverLabel = isChild
      ? `法定代理人（${target.legalGuardianConsent?.guardianName ?? '原建檔家長'}）`
      : '長者本人或既有主要照顧者';

    setCarees((prev) =>
      prev.map((c) => {
        if (c.careeId !== careeId) return c;
        const existing = c.pendingLinkRequests ?? [];
        if (existing.some((r) => r.requesterUserId === currentUser.userId)) {
          return c;
        }
        return {
          ...c,
          pendingLinkRequests: [
            {
              requestId: createEntityId('linkreq'),
              requesterUserId: currentUser.userId,
              requesterName: currentUser.displayName,
              requesterRelation: currentUser.relationLabel,
              requestedAt: nowIso,
              approverType: isChild
                ? 'LEGAL_GUARDIAN'
                : 'SELF_OR_PRIMARY_CAREGIVER',
              approverLabel,
            },
            ...existing,
          ],
        };
      })
    );

    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId,
        category: 'CAREE_LINK_REQUESTED',
        title: `${currentUser.displayName} 申請串連「${target.nickname}」家庭檔案`,
        body: `待 ${approverLabel} 於主畫面「提醒」確認核准後，即可共享同一份健康照護紀錄。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'home',
      },
      ...prev,
    ]);
    showToast(`已送出串連申請給${approverLabel}，對方於主畫面「提醒」核准後即可共用檔案！`);
  };

  const handleRespondCareeLinkRequest = (
    careeId: string,
    requestId: string,
    approve: boolean
  ) => {
    const target = carees.find((c) => c.careeId === careeId);
    const req = target?.pendingLinkRequests?.find(
      (r) => r.requestId === requestId
    );
    if (!target || !req) return;

    const nowIso = new Date().toISOString();
    setCarees((prev) =>
      prev.map((c) => {
        if (c.careeId !== careeId) return c;
        return {
          ...c,
          authorizedUserIds: approve
            ? Array.from(new Set([...c.authorizedUserIds, req.requesterUserId]))
            : c.authorizedUserIds,
          pendingLinkRequests: (c.pendingLinkRequests ?? []).filter(
            (r) => r.requestId !== requestId
          ),
        };
      })
    );

    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId,
        category: approve ? 'CAREE_LINKED' : 'CAREE_UNLINKED',
        title: approve
          ? `${currentUser.displayName} 已核准 ${req.requesterName} 加入「${target.nickname}」`
          : `${currentUser.displayName} 已婉拒 ${req.requesterName} 的檔案串連申請`,
        body: approve
          ? `${req.requesterName} 現已與全家人共用「${target.nickname}（${target.displayName}）」的同一份照護檔案與歷史紀錄。`
          : `未授予「${target.nickname}」檔案存取權限。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'activity',
      },
      ...prev,
    ]);
    showToast(
      approve
        ? `已核准 ${req.requesterName} 加入「${target.nickname}」，歸檔至「家庭協作紀錄」！`
        : `已婉拒 ${req.requesterName} 的串連申請。`
    );
  };

  const handleUpdateSelfReported = (
    careeId: string,
    content: SelfReportedContent,
    sendForConfirmation: boolean
  ) => {
    const nowIso = new Date().toISOString();
    const target = carees.find((c) => c.careeId === careeId);
    const wasRevisionRequested =
      target?.selfReportedProfile.confirmationStatus === 'REVISION_REQUESTED';

    setCarees((prev) =>
      prev.map((c) => {
        if (c.careeId !== careeId) return c;
        if (sendForConfirmation) {
          return {
            ...c,
            selfReportedProfile: {
              ...c.selfReportedProfile,
              pendingDraft: content,
              confirmationStatus: 'PENDING_CONFIRMATION',
              lastModifiedByUserId: currentUser.userId,
              lastModifiedByName: currentUser.displayName,
              lastModifiedByRole: 'CAREGIVER',
              lastModifiedAt: nowIso,
              reminder48hSentAt: null,
              revisionNote: null,
              version: c.selfReportedProfile.version + 1,
            },
          };
        }
        const isSelfOwner = isSelfCareeProfile(c, currentUser);
        return {
          ...c,
          selfReportedProfile: {
            ...c.selfReportedProfile,
            ...content,
            pendingDraft: null,
            confirmationStatus:
              c.selfReportedProfile.managementMode === 'FULL_FAMILY_MANAGED'
                ? 'NOT_REQUIRED'
                : 'CONFIRMED',
            lastModifiedByUserId: currentUser.userId,
            lastModifiedByName: currentUser.displayName,
            lastModifiedByRole: isSelfOwner ? 'SELF' : 'CAREGIVER',
            lastModifiedAt: nowIso,
            confirmedBySelfAt: isSelfOwner
              ? nowIso
              : c.selfReportedProfile.confirmedBySelfAt,
            revisionNote: null,
            version: c.selfReportedProfile.version + 1,
          },
        };
      })
    );

    if (wasRevisionRequested) {
      setNotifications((prev) => [
        {
          id: createEntityId('notif'),
          careeId,
          category: 'REVISION_RESOLVED',
          title: `${currentUser.displayName} 已完成「${target?.nickname ?? '成員'}」自述資料調整`,
          body: sendForConfirmation
            ? `已依 ${target?.nickname ?? '本人'} 建議修正病史與過敏史，並重新送出給本人確認。`
            : `已依建議完成自述病史與過敏史更新並正式生效。`,
          createdAt: nowIso,
          read: false,
          targetTab: 'activity',
        },
        ...prev,
      ]);
      showToast('已完成調整並歸入「家庭協作紀錄」，將待本人再次確認。');
    } else if (sendForConfirmation) {
      setNotifications((prev) => [
        {
          id: createEntityId('notif'),
          careeId,
          category: 'SELF_CONFIRM_REQUEST',
          title: `${target?.nickname ?? '成員'}自述資料已送交本人確認`,
          body: `${currentUser.displayName} 已送出病史與過敏史修改草稿，將於 ${target?.nickname ?? '本人'} 主畫面「提醒」顯示確認項目。`,
          createdAt: nowIso,
          read: false,
          targetTab: 'home',
        },
        ...prev,
      ]);
      showToast('已送交本人確認，將於本人主畫面「提醒」跳出確認卡。');
    } else {
      setNotifications((prev) => [
        {
          id: createEntityId('notif'),
          careeId,
          category: 'SELF_CONFIRMED',
          title: `${target?.nickname ?? '成員'}自述基本資料已更新`,
          body: `由 ${currentUser.displayName} 完成更新自述病史與過敏史。`,
          createdAt: nowIso,
          read: false,
          targetTab: 'activity',
        },
        ...prev,
      ]);
      showToast('已更新自述基本資料並記錄於家庭協作紀錄。');
    }
  };

  const handleChangeManagementMode = (
    careeId: string,
    mode: ProfileManagementMode
  ) => {
    setCarees((prev) =>
      prev.map((c) => {
        if (c.careeId !== careeId) return c;
        if (mode === 'FULL_FAMILY_MANAGED') {
          const merged = c.selfReportedProfile.pendingDraft ?? {
            medicalHistory: c.selfReportedProfile.medicalHistory,
            drugAllergies: c.selfReportedProfile.drugAllergies,
            foodAllergies: c.selfReportedProfile.foodAllergies,
          };
          return {
            ...c,
            selfReportedProfile: {
              ...c.selfReportedProfile,
              ...merged,
              managementMode: mode,
              confirmationStatus: 'NOT_REQUIRED',
              pendingDraft: null,
              revisionNote: null,
            },
          };
        }
        return {
          ...c,
          selfReportedProfile: {
            ...c.selfReportedProfile,
            managementMode: mode,
            confirmationStatus: 'CONFIRMED',
          },
        };
      })
    );
    showToast(
      mode === 'FULL_FAMILY_MANAGED'
        ? '已切換為「全權家屬代管模式」（免送本人確認）。'
        : '已切換為「須本人確認模式」。'
    );
  };

  const handleSelfConfirmAction = (
    careeId: string,
    action: 'APPROVE' | 'REQUEST_REVISION',
    revisionNote?: string
  ) => {
    const nowIso = new Date().toISOString();
    const target = carees.find((c) => c.careeId === careeId);
    const editorName = target?.selfReportedProfile.lastModifiedByName ?? '原修改家屬';

    setCarees((prev) =>
      prev.map((c) => {
        if (c.careeId !== careeId) return c;
        if (action === 'APPROVE') {
          const draft = c.selfReportedProfile.pendingDraft;
          return {
            ...c,
            selfReportedProfile: {
              ...c.selfReportedProfile,
              medicalHistory:
                draft?.medicalHistory ?? c.selfReportedProfile.medicalHistory,
              drugAllergies:
                draft?.drugAllergies ?? c.selfReportedProfile.drugAllergies,
              foodAllergies:
                draft?.foodAllergies ?? c.selfReportedProfile.foodAllergies,
              pendingDraft: null,
              confirmationStatus: 'CONFIRMED',
              confirmedBySelfAt: nowIso,
              revisionNote: null,
            },
          };
        }
        return {
          ...c,
          selfReportedProfile: {
            ...c.selfReportedProfile,
            confirmationStatus: 'REVISION_REQUESTED',
            revisionNote: revisionNote ?? '請家人協助再調整內容',
          },
        };
      })
    );

    if (action === 'APPROVE') {
      setNotifications((prev) => [
        {
          id: createEntityId('notif'),
          careeId,
          category: 'SELF_CONFIRMED',
          title: `${target?.nickname ?? '本人'}已確認自述基本資料無誤`,
          body: `由 ${editorName} 修改之自述病史與過敏史已獲本人同意並正式生效，同步給全體家庭成員。`,
          createdAt: nowIso,
          read: false,
          targetTab: 'activity',
        },
        ...prev,
      ]);
      showToast('本人已確認無誤！該待辦已移除並發布至「家庭協作紀錄」。');
    } else {
      setNotifications((prev) => [
        {
          id: createEntityId('notif'),
          careeId,
          category: 'REVISION_REQUESTED',
          title: `${target?.nickname ?? '本人'}退回自述資料修改，請 ${editorName} 協助調整`,
          body: `本人回饋：${revisionNote ?? '請家人協助再確認內容'}（已於 ${editorName} 主畫面最上方顯示待處理提醒）`,
          createdAt: nowIso,
          read: false,
          targetTab: 'home',
        },
        ...prev,
      ]);
      showToast(`已退回給 ${editorName}，對方主畫面最上方將跳出待處理提醒。`);
    }
  };

  const handleAddObservation = (
    obs: Omit<DailyObservation, 'observationId'>
  ): string => {
    const newId = createEntityId('obs');
    setObservations((prev) => [{ ...obs, observationId: newId }, ...prev]);
    return newId;
  };

  const handleDeleteObservation = (observationId: string) => {
    setObservations((prev) =>
      prev.filter((o) => o.observationId !== observationId)
    );
    showToast('已從日常紀錄時間軸刪除該筆紀錄。');
  };

  const handleCreateVisit = (visit: VisitSchedule) => {
    setVisits((prev) => [visit, ...prev]);
    const target = carees.find((c) => c.careeId === visit.careeId);
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: visit.careeId,
        category: 'VISIT_REMINDER_24H',
        title: `已排入看診行程：${visit.hospitalName} ${visit.department}`,
        body: `${target?.nickname ?? ''} 預定 ${visit.scheduledDate.replaceAll(
          '-',
          '/'
        )} 看診（陪診人：${visit.assignedCompanionName}），系統已排程前 24 小時提醒。`,
        createdAt: new Date().toISOString(),
        read: false,
        targetTab: 'clinic-care',
        targetVisitId: visit.visitId,
        targetClinicSubTab: 'pre-visit',
      },
      ...prev,
    ]);
    showToast(`已新增 ${visit.scheduledDate.replaceAll('-', '/')} ${visit.hospitalName} 看診行程。`);
  };

  const handleUpdateVisit = (
    visitId: string,
    updater: (v: VisitSchedule) => VisitSchedule
  ) => {
    setVisits((prev) => prev.map((v) => (v.visitId === visitId ? updater(v) : v)));
  };

  const handleCancelVisit = (visitId: string) => {
    const targetVisit = visits.find((v) => v.visitId === visitId);
    if (!targetVisit || !canCancelVisit(targetVisit)) return;
    const remaining = visits.filter((v) => v.visitId !== visitId);
    setVisits(remaining);

    if (selectedVisitId === visitId) {
      const nextForCaree = remaining.find((v) => v.careeId === targetVisit.careeId);
      setSelectedVisitId(nextForCaree?.visitId ?? null);
    }

    const targetCaree = carees.find((c) => c.careeId === targetVisit.careeId);
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: targetVisit.careeId,
        category: 'VISIT_REMINDER_24H',
        title: `已取消看診行程：${targetVisit.hospitalName} ${targetVisit.department}`,
        body: `${currentUser.displayName} 已取消 ${targetCaree?.nickname ?? ''} 原訂 ${targetVisit.scheduledDate.replaceAll(
          '-',
          '/'
        )} 看診行程，並關閉前 24 小時提醒。`,
        createdAt: new Date().toISOString(),
        read: false,
        targetTab: 'activity',
      },
      ...prev,
    ]);
    showToast(
      `已取消 ${targetVisit.scheduledDate.replaceAll('-', '/')} ${targetVisit.hospitalName} 看診行程。`
    );
  };

  const handlePreVisitReady = (visit: VisitSchedule) => {
    const target = carees.find((c) => c.careeId === visit.careeId);
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: visit.careeId,
        category: 'PRE_VISIT_READY',
        title: `${target?.nickname ?? ''} 行前就緒：${visit.hospitalName} ${visit.department}`,
        body: `${currentUser.displayName} 已完成 ${visit.scheduledDate.replaceAll(
          '-',
          '/'
        )} 診前準備與醫師提問清單（共 ${visit.doctorQuestions.length} 項），月曆已轉為黃燈並同步至「看診當日」。`,
        createdAt: new Date().toISOString(),
        read: false,
        targetTab: 'clinic-care',
        targetVisitId: visit.visitId,
        targetClinicSubTab: 'visit-day',
      },
      ...prev,
    ]);
    showToast('已標記行前就緒（月曆轉為黃燈）！提問清單已同步至「看診當日」。');
  };

  const handlePublishSummary = (visitId: string) => {
    const nowIso = new Date().toISOString();
    const visit = visits.find((v) => v.visitId === visitId);
    if (!visit || !visit.postVisitSummary) return;

    setVisits((prev) =>
      prev.map((v) =>
        v.visitId === visitId && v.postVisitSummary
          ? {
              ...v,
              status: 'COMPLETED',
              postVisitSummary: {
                ...v.postVisitSummary,
                publishStatus: 'PUBLISHED',
                publishedAt: nowIso,
                publishedByName: currentUser.displayName,
              },
            }
          : v
      )
    );

    const target = carees.find((c) => c.careeId === visit.careeId);
    const visitDateLabel = visit.scheduledDate.replaceAll('-', '/');
    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: visit.careeId,
        category: 'SUMMARY_PUBLISHED',
        title: `${visitDateLabel} 診後摘要已發布：${target?.nickname ?? ''}（${visit.hospitalName} ${visit.department}）`,
        body: `${currentUser.displayName} 已發布／更新結構化看診摘要：${
          visit.postVisitSummary?.visitHighlights[0] ?? '點擊查看完整醫囑與回診資訊'
        }`,
        createdAt: nowIso,
        read: false,
        targetTab: 'home',
        targetVisitId: visitId,
        targetClinicSubTab: 'summaries',
        targetSubView: 'post',
      },
      ...prev,
    ]);
    showToast('已分享看診結果至「家人動態」，全家人都能立即查看！');
  };

  const handleFulfillRefill = (
    prescriptionId: string,
    refillSequence: 1 | 2 | 3,
    expectedVersion: number,
    actorName?: string,
    actorId?: string
  ):
    | { ok: true }
    | { ok: false; alreadyFulfilledBy: string; alreadyFulfilledAt: string } => {
    const rx = prescriptions.find((p) => p.prescriptionId === prescriptionId);
    const period = rx?.refills.find((r) => r.refillSequence === refillSequence);
    if (!rx || !period) {
      return {
        ok: false,
        alreadyFulfilledBy: '系統',
        alreadyFulfilledAt: new Date().toISOString(),
      };
    }

    if (period.version !== expectedVersion || period.status === 'COMPLETED') {
      return {
        ok: false,
        alreadyFulfilledBy: period.fulfilledByDisplayName ?? '其他家庭成員',
        alreadyFulfilledAt: period.fulfilledAt ?? new Date().toISOString(),
      };
    }

    const nowIso = new Date().toISOString();
    const whoName = actorName ?? currentUser.displayName;
    const whoId = actorId ?? currentUser.userId;

    setPrescriptions((prev) =>
      prev.map((item) => {
        if (item.prescriptionId !== prescriptionId) return item;
        return {
          ...item,
          refills: item.refills.map((r) =>
            r.refillSequence === refillSequence
              ? {
                  ...r,
                  status: 'COMPLETED',
                  fulfilledByUserId: whoId,
                  fulfilledByDisplayName: whoName,
                  fulfilledAt: nowIso,
                  remindersCancelled: true,
                  version: r.version + 1,
                }
              : r
          ),
        };
      })
    );

    setNotifications((prev) => [
      {
        id: createEntityId('notif'),
        careeId: rx.careeId,
        category: 'REFILL_COMPLETED',
        title: `慢箋第 ${refillSequence} 次領藥已完成核銷`,
        body: `由 ${whoName} 標記完成「${rx.title}」，系統已移除提醒並停止本期催領通知。`,
        createdAt: nowIso,
        read: false,
        targetTab: 'home',
      },
      ...prev,
    ]);

    return { ok: true };
  };

  const handleSelectPrescriptionPharmacy = (
    prescriptionId: string,
    pharmacyId: string
  ) => {
    setPrescriptions((prev) =>
      prev.map((rx) =>
        rx.prescriptionId === prescriptionId
          ? { ...rx, selectedPharmacyId: pharmacyId }
          : rx
      )
    );
  };

  const handleQueueOffline = (item: {
    type: 'OBSERVATION' | 'PRE_VISIT_CONFIRM' | 'POST_VISIT_AUDIO';
    careeId: string;
    label: string;
    payload: Record<string, unknown>;
  }) => {
    setOfflineQueue((prev) => [
      ...prev,
      {
        queueId: createEntityId('q'),
        createdAt: new Date().toISOString(),
        ...item,
      },
    ]);
  };

  const handleResetDemo = () => {
    clearPersistedAppState();
    const seed = createSeedData();
    setCarees(seed.carees);
    setActiveCareeId(seed.carees[0].careeId);
    setObservations(seed.observations);
    setVisits(seed.visits);
    setPrescriptions(seed.prescriptions);
    setNotifications(seed.notifications);
    setClaimedCoupons([]);
    setOfflineQueue([]);
    setCustomCaregivers([]);
    setCustomPersonas([]);
    setChecklistProgress({});
    setSimulatedWeakNet(false);
    setSimulatedToday(getTodayDateStr());
    setElderMode(false);
    setActivePersonaId(TEST_PERSONAS[0].personaId);
    setCurrentUserId(TEST_PERSONAS[0].linkedUserId);
    handleNavigateTab('home');
    setShowAppSettingsSheet(false);
    setSelfReportedEditorCareeId(null);
    showToast('已重置為預設家庭照護示範資料。');
  };

  if (!hydrated) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-[#E5DDD0] text-sm font-medium text-[#5B6874]">
        正在載入好家在 CareCompanion...
      </div>
    );
  }

  const editingCaree = selfReportedEditorCareeId
    ? reconciledCarees.find((c) => c.careeId === selfReportedEditorCareeId) ?? null
    : null;
  const managingCaree = managingCareeId
    ? reconciledCarees.find((c) => c.careeId === managingCareeId) ?? null
    : null;

  const sharedOverlaySheets = (
    <>
      <PersonaSwitcherSheet
        open={showPersonaSheet}
        activePersonaId={activePersonaId}
        customPersonas={customPersonas}
        checklistProgress={checklistProgress}
        elderMode={elderMode}
        onClose={() => setShowPersonaSheet(false)}
        onSelectPersona={handleApplyPersona}
        onToggleChecklistItem={handleToggleChecklistItem}
        onJumpToVerificationItem={handleJumpToVerificationItem}
        onCreateCustomUser={handleCreateCustomUser}
        onDeleteCustomUser={handleDeleteCustomUser}
        onApplyAdvancedKit={handleApplyAdvancedKit}
      />

      <AccessibleBottomSheet
        open={showAppSettingsSheet}
        title={isPharmacyPartner ? '藥局端顯示與系統設定' : '功能設定與個人資料'}
        subtitle={
          isPharmacyPartner
            ? '可切換友善大字模式或切換不同合作藥局／家庭端測試角色'
            : '友善大字模式、自述病史與過敏史修改、新增成員與弱網離線測試'
        }
        onClose={() => setShowAppSettingsSheet(false)}
      >
        <div className="space-y-3.5">
          {/* 1. 友善大字模式 (Moved cleanly inside Settings instead of cluttering top bar) */}
          <button
            type="button"
            onClick={() => setElderMode((v) => !v)}
            className={`w-full flex items-center justify-between px-4 min-h-[54px] rounded-2xl text-sm font-bold border transition-colors ${
              elderMode
                ? 'border-[#4A6B82] bg-[#EDF3F7] text-[#2B4354]'
                : 'border-[#E6DFD3] bg-[#FFFEFC] text-[#24313C]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Accessibility className="h-5 w-5 text-[#4A6B82] shrink-0" />
              <span>友善大字模式</span>
            </span>
            <span className="text-xs font-bold shrink-0">
              {elderMode ? '已開啟' : '關閉'}
            </span>
          </button>

          {/* 2. Self-Reported Medical History & Allergies Editor (Consumer only, low-frequency setting!) */}
          {!isPharmacyPartner && activeCaree && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowAppSettingsSheet(false);
                  setSelfReportedEditorCareeId(activeCaree.careeId);
                }}
                className="w-full flex items-center justify-between px-4 min-h-[56px] rounded-2xl text-sm font-bold border border-[#E8CBB9] bg-[#FBF1EB]/75 text-[#6E391E] hover:bg-[#F5E1D4] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <FileHeart className="h-5 w-5 text-[#B5653B] shrink-0" />
                  <span className="truncate">
                    修改自述病史與過敏史（{activeCaree.nickname}）
                  </span>
                </span>
                <span className="text-xs font-bold shrink-0 text-[#8C4E2B]">
                  編輯
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAppSettingsSheet(false);
                  setManagingCareeId(activeCaree.careeId);
                }}
                className="w-full flex items-center justify-between px-4 min-h-[54px] rounded-2xl text-sm font-bold border border-[#C9D8E3] bg-[#EDF3F7]/75 text-[#2B4354] hover:bg-[#DFECF4] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <UserCog className="h-5 w-5 text-[#4A6B82] shrink-0" />
                  <span className="truncate">
                    管理被照護者・邀請碼／取消追蹤（{activeCaree.nickname}）
                  </span>
                </span>
                <span className="text-xs font-bold shrink-0 text-[#4A6B82]">
                  管理
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAppSettingsSheet(false);
                  setShowDailyRecordsSheet(true);
                }}
                className="w-full flex items-center justify-between px-4 min-h-[54px] rounded-2xl text-sm font-bold border border-[#E6DFD3] bg-[#FFFEFC] text-[#24313C] hover:bg-[#FAF7F2] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <MessageCircleHeart className="h-5 w-5 text-[#4A6B82] shrink-0" />
                  <span className="truncate">
                    日常觀察紀錄（{activeCaree.nickname} · 次要工具）
                  </span>
                </span>
                <span className="text-xs font-bold shrink-0 text-[#4A6B82]">
                  開啟
                </span>
              </button>
            </>
          )}

          {/* 3. Offline Weak-Net Simulator & Test Date Simulator (Consumer only) */}
          {!isPharmacyPartner && (
            <>
              <button
                type="button"
                onClick={() => setSimulatedWeakNet((v) => !v)}
                className={`w-full flex items-center justify-between gap-3 px-4 min-h-[52px] rounded-2xl text-sm font-bold border transition-colors ${
                  isOffline
                    ? 'border-[#E8CBB9] bg-[#FBF1EB] text-[#6E391E]'
                    : 'border-[#E6DFD3] bg-[#FFFEFC] text-[#24313C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  {isOffline ? (
                    <WifiOff className="h-5 w-5 text-[#B5653B] shrink-0" />
                  ) : (
                    <Wifi className="h-5 w-5 text-[#4A6B82] shrink-0" />
                  )}
                  <span className="break-words whitespace-normal text-left">
                    模擬醫院診間弱網離線暫存
                  </span>
                </span>
                <span className="text-xs shrink-0">
                  {isOffline ? '離線中' : '連線正常'}
                </span>
              </button>

              <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4]/75 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5E4314]">
                    <Calendar className="h-4 w-4 text-[#8A6520] shrink-0" />
                    <span>測試用日期模擬</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-[#5E4314] tabular-nums">
                    {simulatedToday.replaceAll('-', '/')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    aria-label="模擬系統今日日期"
                    value={simulatedToday}
                    onChange={(e) => {
                      if (e.target.value) setSimulatedToday(e.target.value);
                    }}
                    className="rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-3 min-h-[44px] text-sm font-mono font-bold text-[#24313C]"
                  />
                  <button
                    type="button"
                    onClick={() => setSimulatedToday((d) => addDays(d, -1))}
                    className="rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-3.5 min-h-[44px] text-sm font-bold text-[#5E4314]"
                  >
                    -1 天
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulatedToday((d) => addDays(d, 1))}
                    className="rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-3.5 min-h-[44px] text-sm font-bold text-[#5E4314]"
                  >
                    +1 天
                  </button>
                  {simulatedToday !== getTodayDateStr() && (
                    <button
                      type="button"
                      onClick={() => setSimulatedToday(getTodayDateStr())}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9B37E] bg-[#FFFDF8] px-3.5 min-h-[44px] text-sm font-bold text-[#8C4E2B]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>回今日</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* 4. Demo Role Switcher Section */}
          <div className="space-y-2 pt-2 border-t border-[#EFE9DD]">
            <label className="block text-sm font-bold text-[#3C4A56] break-words whitespace-normal">
              Demo 切換登入操作者（目前：{activePersona.code} {activePersona.name}）
            </label>
            <select
              value={currentUserId}
              onChange={(e) => handleSwitchCurrentUser(e.target.value)}
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[46px] text-sm font-medium text-[#24313C]"
            >
              {allCaregivers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}（{m.relationLabel}）
                </option>
              ))}
            </select>
          </div>

          <AccessibleButton
            type="button"
            variant="orange"
            fullWidth
            elderMode={elderMode}
            onClick={() => {
              setShowAppSettingsSheet(false);
              setShowPersonaSheet(true);
            }}
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>Demo 切換角色與新增使用者（共 {allPersonas.length} 位）</span>
          </AccessibleButton>

          {!isPharmacyPartner && (
            <AccessibleButton
              type="button"
              variant="blue"
              fullWidth
              elderMode={elderMode}
              onClick={() => {
                setShowAppSettingsSheet(false);
                setAddCareeInitialMode('create');
                setShowAddCareeModal(true);
              }}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>新增我自己（本人）或家人檔案</span>
            </AccessibleButton>
          )}

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full text-sm font-semibold text-[#5B6874] hover:text-[#24313C] py-2 underline min-h-[44px]"
          >
            重置為預設示範資料
          </button>
        </div>
      </AccessibleBottomSheet>
    </>
  );

  // =========================================================================
  // B2B PARTNER PORTAL (Strictly Isolated Per-Pharmacy + Zero Patient Names)
  // =========================================================================
  if (isPharmacyPartner) {
    return (
      <PharmacyPartnerPortal
        key={currentUser.linkedPharmacyId ?? 'ph-daan-01'}
        currentUser={currentUser}
        activePersona={activePersona}
        claimedCoupons={claimedCoupons}
        elderMode={elderMode}
        onCouponRedeemed={(updated) => {
          setClaimedCoupons((prev) =>
            prev.map((c) =>
              c.couponCode === updated.couponCode
                ? { ...updated, ownerUserId: c.ownerUserId }
                : c
            )
          );
        }}
        onOpenPersonaSheet={() => setShowPersonaSheet(true)}
        onOpenSettingsSheet={() => setShowAppSettingsSheet(true)}
        onKnowledgeMutated={() => setKnowledgeRevision((n) => n + 1)}
      >
        {sharedOverlaySheets}
      </PharmacyPartnerPortal>
    );
  }

  // =========================================================================
  // CONSUMER FAMILY APP (Simplified 2-Button Header + 5 Bottom Tabs)
  // =========================================================================
  const currentCaree = activeCaree;
  const pendingLinkReqCount = visibleCarees.reduce((sum, c) => {
    const canApprove =
      c.type === 'CHILD'
        ? c.legalGuardianConsent?.guardianUserId === currentUser.userId ||
          c.createdByUserId === currentUser.userId
        : isSelfCareeProfile(c, currentUser) ||
          c.authorizedUserIds.includes(currentUser.userId);
    return sum + (canApprove ? (c.pendingLinkRequests?.length ?? 0) : 0);
  }, 0);
  const pendingReminderCount =
    pendingLinkReqCount +
    visibleCarees.filter(
      (c) =>
        (isSelfCareeProfile(c, currentUser) &&
          c.selfReportedProfile.managementMode === 'SELF_CONFIRM_REQUIRED' &&
          c.selfReportedProfile.confirmationStatus === 'PENDING_CONFIRMATION') ||
        (c.selfReportedProfile.confirmationStatus === 'REVISION_REQUESTED' &&
          (c.selfReportedProfile.lastModifiedByUserId === currentUser.userId ||
            currentUser.role === 'PRIMARY_CAREGIVER'))
    ).length;

  const unreadActivityCount = countUnreadFamilyNotifications(
    visibleNotifications,
    currentCaree?.careeId
  );

  const normalizedMainTab: 'home' | 'activity' | 'prescriptions' =
    activeTab === 'activity'
      ? 'activity'
      : activeTab === 'prescriptions'
        ? 'prescriptions'
        : 'home';

  const activeHomeVisit =
    currentCaree && selectedVisitId
      ? visits.find(
          (v) =>
            v.visitId === selectedVisitId && v.careeId === currentCaree.careeId
        ) ?? null
      : null;

  return (
    <div
      className={`fixed inset-0 h-[100dvh] w-full bg-[#E5DDD0] xl:py-4 xl:px-4 flex items-center justify-center overflow-hidden ${
        elderMode ? 'elder-mode' : ''
      }`}
    >
      {/* Responsive App Shell: Full-bleed Mobile (<768px) + Full-bleed Tablet (768px–1279px) + Framed Desktop (>=1280px) */}
      <div className="relative w-full h-full xl:max-w-[1160px] xl:h-[calc(100dvh-2rem)] xl:max-h-[920px] xl:rounded-[28px] xl:border xl:border-[#D9D0C3] xl:shadow-[0_20px_56px_rgba(36,49,60,0.14)] flex flex-col overflow-hidden bg-[#F7F4EE] text-[#24313C]">
        {/* 1. Minimal Single-Row Top Bar: Caree Picker + Elder Mode Toggle + Subtle Demo Role Switch Icon */}
        <header className="shrink-0 z-30 bg-[#FFFEFC]/95 backdrop-blur-sm border-b border-[#ECE6DB]">
          <div className="max-w-5xl mx-auto px-3 sm:px-4 md:px-6 py-2 flex items-center justify-between gap-1.5 sm:gap-3">
            {/* Button 1: 正在照護：[被照護者姓名] ▾ */}
            <button
              type="button"
              onClick={() => setShowCareePickerSheet(true)}
              aria-haspopup="dialog"
              aria-expanded={showCareePickerSheet}
              aria-label={`正在照護：${currentCaree ? currentCaree.nickname : '尚未建立'}，點擊切換或管理被照護者`}
              className="flex-1 min-w-0 inline-flex items-center justify-between gap-1 rounded-xl bg-[#F2F5F7] hover:bg-[#E7EEF2] active:scale-[0.99] px-2.5 sm:px-3.5 min-h-[44px] text-left transition-all"
            >
              <span className="min-w-0 flex-1 truncate text-sm sm:text-base font-bold text-[#24313C] header-single-line">
                <span className="hidden sm:inline">正在</span>照護：
                {currentCaree ? currentCaree.nickname : '尚未建立'}
              </span>
              <ChevronDown
                className="h-4 w-4 text-[#4A6B82] shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Button 2: 大字模式開關 */}
            <button
              type="button"
              role="switch"
              aria-checked={elderMode}
              onClick={() => setElderMode((v) => !v)}
              aria-label={elderMode ? '關閉高齡大字模式' : '開啟高齡大字模式'}
              className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 sm:px-3.5 min-h-[44px] text-sm font-bold shrink-0 whitespace-nowrap transition-all active:scale-[0.98] header-single-line ${
                elderMode
                  ? 'bg-[#4A6B82] text-white'
                  : 'bg-[#EFECE5] text-[#24313C] hover:bg-[#E5E0D6]'
              }`}
            >
              <Accessibility className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{elderMode ? '大字開' : '大字'}</span>
              <span className="hidden sm:inline">
                {elderMode ? '大字：開' : '大字模式'}
              </span>
            </button>

            {/* Button 3: 低調的切換測試角色小圖示按鈕 */}
            <button
              type="button"
              data-testid="header-demo-role-btn"
              onClick={() => setShowPersonaSheet(true)}
              aria-label={`切換測試角色（目前：${activePersona.name}）`}
              title={`切換測試角色（目前：${activePersona.code} ${activePersona.name}）`}
              className="inline-flex items-center justify-center rounded-xl text-[#5B6874] hover:text-[#24313C] hover:bg-[#EFECE5] min-h-[44px] min-w-[44px] shrink-0 transition-colors active:scale-95"
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* 3. Scrollable App Canvas */}
        <main
          ref={mainScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain scroll-auto"
        >
          <div
            className={`max-w-5xl mx-auto px-3.5 sm:px-5 md:px-6 py-4 md:py-6 space-y-5 ${
              activeTab === 'prescriptions' &&
              prescriptionsSubTab === 'pharmacies'
                ? 'pb-28 md:pb-28'
                : 'pb-24 md:pb-24'
            }`}
          >
            {/* Offline Queue Banner */}
            {(isOffline || offlineQueue.length > 0) && (
              <div className="rounded-2xl border border-[#E8CBB9] bg-[#FBF1EB] px-3.5 py-2.5 text-xs text-[#6E391E] flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <WifiOff className="h-4 w-4 text-[#B5653B] shrink-0" />
                  <span>
                    {isOffline
                      ? `弱網離線中（本機暫存 ${offlineQueue.length} 筆）`
                      : `待同步 ${offlineQueue.length} 筆本機暫存`}
                  </span>
                </span>
                <div className="flex items-center gap-2.5">
                  {simulatedWeakNet && (
                    <button
                      type="button"
                      onClick={() => setSimulatedWeakNet(false)}
                      className="font-bold text-[#4A6B82] underline"
                    >
                      恢復網路
                    </button>
                  )}
                  {!isOffline && offlineQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={flushOfflineQueue}
                      className="inline-flex items-center gap-1 font-bold text-[#4A6B82] underline"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          syncingQueue ? 'animate-spin' : ''
                        }`}
                      />
                      <span>同步</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Toast Feedback */}
            {toastMessage && (
              <div
                role="status"
                className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7] px-3.5 py-2.5 text-xs font-semibold text-[#2B4354] flex items-center justify-between gap-2"
              >
                <span className="leading-relaxed">{toastMessage}</span>
                <button
                  type="button"
                  onClick={() => setToastMessage(null)}
                  className="text-xs font-bold text-[#4A6B82] hover:underline shrink-0"
                >
                  關閉
                </button>
              </div>
            )}

            {/* Main Animated Tab Content OR Empty Caree State */}
            {!currentCaree ? (
              <AccessibleCard className="p-6 md:p-8 text-center space-y-4">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-[#FBF1EB] border border-[#E8CBB9] flex items-center justify-center">
                  <Users className="h-7 w-7 text-[#B5653B]" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h1 className="text-lg font-extrabold text-[#24313C]">
                    尚未建立或追蹤任何健康檔案
                  </h1>
                  <p className="text-xs sm:text-sm text-[#5B6874] leading-relaxed">
                    您可以立即建立「我自己（本人）」、成年家人或未成年兒童的健康檔案，或透過「輸入家庭邀請碼」串連既有的家庭紀錄。建立完成即可體驗全部五大頁籤功能！
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center max-w-md mx-auto pt-1">
                  <AccessibleButton
                    type="button"
                    variant="orange"
                    elderMode={elderMode}
                    className="flex-1"
                    onClick={() => {
                      setAddCareeInitialMode('create');
                      setShowAddCareeModal(true);
                    }}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>建立本人／家人檔案</span>
                  </AccessibleButton>
                  <AccessibleButton
                    type="button"
                    variant="blue"
                    elderMode={elderMode}
                    className="flex-1"
                    onClick={() => {
                      setAddCareeInitialMode('link');
                      setShowAddCareeModal(true);
                    }}
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>輸入邀請碼串連</span>
                  </AccessibleButton>
                </div>
              </AccessibleCard>
            ) : (
              <AnimatePresence mode="wait" onExitComplete={resetMainScrollTop}>
                <motion.div
                  key={`${normalizedMainTab}-${currentCaree.careeId}-${activeHomeVisit?.visitId ?? 'hub'}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  {normalizedMainTab === 'home' &&
                    (activeHomeVisit ? (
                      <VisitsTab
                        activeCaree={currentCaree}
                        currentUser={currentUser}
                        caregivers={allCaregivers.filter(
                          (c) => c.role !== 'PHARMACY_PARTNER'
                        )}
                        observations={observations}
                        visits={visits}
                        selectedVisitId={activeHomeVisit.visitId}
                        onBackToHome={() => setSelectedVisitId(null)}
                        todayDate={simulatedToday}
                        isOffline={isOffline}
                        elderMode={elderMode}
                        onSelectVisit={setSelectedVisitId}
                        onCreateVisit={handleCreateVisit}
                        onUpdateVisit={handleUpdateVisit}
                        onCancelVisit={handleCancelVisit}
                        onPreVisitReady={handlePreVisitReady}
                        onPublishSummary={handlePublishSummary}
                        onOpenSelfReportedEditor={(careeId) =>
                          setSelfReportedEditorCareeId(careeId)
                        }
                        onQueueOffline={handleQueueOffline}
                      />
                    ) : (
                      <HomeHubTab
                        activeCaree={currentCaree}
                        visibleCarees={visibleCarees}
                        currentUser={currentUser}
                        visits={visits}
                        prescriptions={prescriptions}
                        todayDate={simulatedToday}
                        elderMode={elderMode}
                        onOpenPharmacyTab={(careeId) => {
                          setActiveCareeId(careeId);
                          setPrescriptionsSubTab('pharmacies');
                          handleNavigateTab('prescriptions');
                        }}
                        onOpenVisit={(careeId, visitId) => {
                          setActiveCareeId(careeId);
                          setSelectedVisitId(visitId);
                          setActiveTab('home');
                          setPharmacyHelperOpen(false);
                        }}
                        onOpenAddVisit={(dateStr) =>
                          setHomeAddVisitDate(dateStr)
                        }
                        onAddPrescription={(rx) =>
                          setPrescriptions((prev) => [rx, ...prev])
                        }
                        onOpenSelfReportedEditor={(careeId) => {
                          setActiveCareeId(careeId);
                          setSelfReportedEditorCareeId(careeId);
                        }}
                        onSelfConfirmAction={handleSelfConfirmAction}
                        onRespondCareeLinkRequest={handleRespondCareeLinkRequest}
                        onFulfillRefill={handleFulfillRefill}
                      />
                    ))}

                  {normalizedMainTab === 'activity' && (
                    <FamilyActivityTab
                      activeCaree={currentCaree}
                      notifications={visibleNotifications}
                      elderMode={elderMode}
                      onMarkRead={handleMarkNotificationRead}
                      onMarkAllRead={handleMarkAllNotificationsRead}
                      onNavigateRecord={({ careeId, tab, visitId }) => {
                        setActiveCareeId(careeId);
                        if (visitId) {
                          setSelectedVisitId(visitId);
                          setActiveTab('home');
                          setPharmacyHelperOpen(false);
                          return;
                        }
                        if (tab === 'prescriptions') {
                          setPrescriptionsSubTab('pharmacies');
                          handleNavigateTab('prescriptions');
                          return;
                        }
                        handleNavigateTab('home');
                      }}
                    />
                  )}

                  {normalizedMainTab === 'prescriptions' && (
                    <PrescriptionsTab
                      activeCaree={currentCaree}
                      prescriptions={prescriptions}
                      claimedCoupons={userScopedCoupons}
                      knowledgeRevision={knowledgeRevision}
                      todayDate={simulatedToday}
                      elderMode={elderMode}
                      subTab={prescriptionsSubTab}
                      onChangeSubTab={(nextSub) => {
                        setPrescriptionsSubTab(nextSub);
                        if (nextSub !== 'pharmacies') {
                          setPharmacyHelperOpen(false);
                        }
                      }}
                      onOpenPharmacyHelper={() => setPharmacyHelperOpen(true)}
                      onSelectPrescriptionPharmacy={
                        handleSelectPrescriptionPharmacy
                      }
                      onJumpToHome={() => handleNavigateTab('home')}
                      onCouponClaimed={(attr) => {
                        const scopedAttr: ClaimedAttribution = {
                          ...attr,
                          ownerUserId: currentUser.userId,
                        };
                        setClaimedCoupons((prev) => {
                          const exists = prev.some(
                            (item) =>
                              item.ownerUserId === currentUser.userId &&
                              item.pharmacyId === scopedAttr.pharmacyId
                          );
                          return exists ? prev : [scopedAttr, ...prev];
                        });
                        showToast(
                          `已領取優惠券 ${scopedAttr.couponCode}，已存入「已存優惠券」！`
                        );
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>

        {/* 4. Simplified 3-Tab Bottom Navigation Bar */}
        <BottomTabBar
          activeTab={normalizedMainTab}
          elderMode={elderMode}
          reminderBadgeCount={pendingReminderCount}
          activityBadgeCount={unreadActivityCount}
          onSelectTab={handleNavigateTab}
        />

        {/* 5. 藥局小幫手僅於「慢箋/藥局」→「鄰近健保藥局」（顯示模擬 Google 地圖）時出現 */}
        {activeTab === 'prescriptions' &&
          prescriptionsSubTab === 'pharmacies' &&
          currentCaree && (
            <FloatingPharmacyHelper
              open={pharmacyHelperOpen}
              onOpenChange={setPharmacyHelperOpen}
              district={
                currentCaree.generalDemographics.district || '台北市大安區'
              }
              elderMode={elderMode}
            />
          )}

        {/* 5B. Active Caree Switcher & Caree Actions Sheet (Triggered by top header "正在照護：姓名 ▾") */}
        <AccessibleBottomSheet
          open={showCareePickerSheet}
          title="選擇正在照護的家人"
          subtitle="切換後全站月曆、日常紀錄、門診與慢箋將立即對應此位家人"
          onClose={() => setShowCareePickerSheet(false)}
        >
          <div className="space-y-4">
            <div className="space-y-3">
              {visibleCarees.map((c) => {
                const isSelected = c.careeId === currentCaree?.careeId;
                const isSelfProfile = isSelfCareeProfile(c, currentUser);
                const pendingSelf =
                  c.selfReportedProfile.managementMode ===
                    'SELF_CONFIRM_REQUIRED' &&
                  c.selfReportedProfile.confirmationStatus ===
                    'PENDING_CONFIRMATION';
                const roleLabel = isSelfProfile
                  ? '本人'
                  : c.isSeniorTagged
                    ? '長者'
                    : c.type === 'CHILD'
                      ? '兒童'
                      : '成年人';
                return (
                  <button
                    key={c.careeId}
                    type="button"
                    onClick={() => {
                      setActiveCareeId(c.careeId);
                      setSelectedVisitId(null);
                      setShowCareePickerSheet(false);
                    }}
                    className={`w-full min-h-[56px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#4A6B82] bg-[#EDF3F7] text-[#24313C]'
                        : 'border-[#E6DFD3] bg-[#FFFEFC] text-[#24313C] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-base font-extrabold break-words whitespace-normal leading-snug">
                        {c.nickname}
                        <span className="ml-2 text-xs font-semibold text-[#5B6874]">
                          {roleLabel}
                        </span>
                      </p>
                      {pendingSelf && (
                        <p className="text-xs font-bold text-[#B5653B] break-words whitespace-normal">
                          有待本人確認的自述病史修改
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#4A6B82] shrink-0">
                        <Check className="h-5 w-5" />
                        <span>目前照護中</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#EFE9DD] space-y-3">
              <AccessibleButton
                type="button"
                variant="orange"
                fullWidth
                elderMode={elderMode}
                onClick={() => {
                  setShowCareePickerSheet(false);
                  setAddCareeInitialMode('create');
                  setShowAddCareeModal(true);
                }}
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>新增／串連家人或本人檔案</span>
              </AccessibleButton>

              {currentCaree && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <AccessibleButton
                    type="button"
                    variant="secondary"
                    fullWidth
                    elderMode={elderMode}
                    onClick={() => {
                      setShowCareePickerSheet(false);
                      setSelfReportedEditorCareeId(currentCaree.careeId);
                    }}
                  >
                    <FileHeart className="h-4 w-4 text-[#B5653B] shrink-0" />
                    <span>修改自述病史（{currentCaree.nickname}）</span>
                  </AccessibleButton>

                  <AccessibleButton
                    type="button"
                    variant="secondary"
                    fullWidth
                    elderMode={elderMode}
                    onClick={() => {
                      setShowCareePickerSheet(false);
                      setManagingCareeId(currentCaree.careeId);
                    }}
                  >
                    <UserCog className="h-4 w-4 text-[#4A6B82] shrink-0" />
                    <span>邀請碼／取消追蹤</span>
                  </AccessibleButton>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowCareePickerSheet(false);
                  setShowAppSettingsSheet(true);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] px-4 py-2.5 flex items-center justify-center gap-2 text-sm font-bold text-[#3C4A56] transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#4A6B82] shrink-0" />
                <span>更多設定（弱網模擬、測試日期與重置）</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCareePickerSheet(false);
                  setShowPersonaSheet(true);
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-1.5 text-sm font-semibold text-[#5B6874] hover:text-[#24313C] underline underline-offset-4 transition-colors"
              >
                <Users className="h-4 w-4 text-[#4A6B82] shrink-0" />
                <span>切換測試角色（Demo：{activePersona.name}）</span>
              </button>
            </div>
          </div>
        </AccessibleBottomSheet>

        {/* 5C. Secondary Daily Records Sheet (Accessible via Settings instead of bottom nav bar) */}
        {currentCaree && (
          <AccessibleBottomSheet
            open={showDailyRecordsSheet}
            title={`${currentCaree.nickname} 的日常觀察紀錄`}
            subtitle="平時居家量測與身體狀況紀錄，可作為看診前參考"
            onClose={() => setShowDailyRecordsSheet(false)}
          >
            <DailyRecordsTimelineView
              activeCaree={currentCaree}
              currentUser={currentUser}
              observations={observations}
              todayDate={simulatedToday}
              isOffline={isOffline}
              elderMode={elderMode}
              onAddObservation={handleAddObservation}
              onDeleteObservation={handleDeleteObservation}
              onQueueOffline={handleQueueOffline}
            />
          </AccessibleBottomSheet>
        )}

        {/* 6. Self-Reported Medical History & Allergies Editor Sheet */}
        {editingCaree && (
          <SelfReportedEditorSheet
            key={editingCaree.careeId}
            open={Boolean(editingCaree)}
            onClose={() => setSelfReportedEditorCareeId(null)}
            caree={editingCaree}
            currentUser={currentUser}
            elderMode={elderMode}
            onSaveSelfReported={handleUpdateSelfReported}
            onChangeManagementMode={handleChangeManagementMode}
          />
        )}

        {/* 8. Caree Management Sheet (Invite Code + Cancel/Unlink Caree) */}
        <CareeManagementSheet
          key={managingCaree?.careeId ?? 'none'}
          open={Boolean(managingCaree)}
          caree={managingCaree}
          currentUser={currentUser}
          allCaregivers={allCaregivers}
          todayDate={simulatedToday}
          elderMode={elderMode}
          onClose={() => setManagingCareeId(null)}
          onUnlinkCaree={handleUnlinkCaree}
        />

        {/* 9. Shared Overlays (Persona Switcher + Settings Sheet) */}
        {sharedOverlaySheets}

        {/* 10. Add or Link Caree Bottom Sheet (Self + Adult + Child + Duplicate Identity Detection) */}
        <AddOrLinkCareeSheet
          key={`${showAddCareeModal}-${addCareeInitialMode}-${currentUser.userId}`}
          open={showAddCareeModal}
          initialMode={addCareeInitialMode}
          allCarees={reconciledCarees}
          allCaregivers={allCaregivers}
          currentUser={currentUser}
          todayDate={simulatedToday}
          elderMode={elderMode}
          onClose={() => setShowAddCareeModal(false)}
          onCreateNewCaree={handleCreateNewCaree}
          onLinkCareeByCode={handleLinkCareeByCode}
          onRequestCareeLink={handleRequestCareeLink}
          onSwitchToCaree={(careeId) => {
            setActiveCareeId(careeId);
            setSelectedVisitId(null);
          }}
        />

        {/* 11. Add Visit Schedule Modal for Home Family Care Calendar */}
        {currentCaree && (
          <AddVisitScheduleModal
            key={`home-add-${currentCaree.careeId}-${homeAddVisitDate ?? 'closed'}`}
            open={Boolean(homeAddVisitDate)}
            initialDate={homeAddVisitDate ?? simulatedToday}
            activeCaree={currentCaree}
            currentUser={currentUser}
            caregivers={allCaregivers.filter(
              (c) => c.role !== 'PHARMACY_PARTNER'
            )}
            allVisits={visits}
            todayDate={simulatedToday}
            elderMode={elderMode}
            onClose={() => setHomeAddVisitDate(null)}
            onCreateVisit={handleCreateVisit}
          />
        )}
      </div>
    </div>
  );
}
