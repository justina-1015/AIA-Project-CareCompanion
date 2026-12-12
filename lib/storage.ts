import { getTodayDateStr, reconcileCareeSeniorStatus } from './nhi-calculator';
import type { TestPersona } from './test-personas';
import type {
  Caree,
  CaregiverMember,
  ClaimedAttribution,
  DailyObservation,
  FamilyNotification,
  OfflineQueueItem,
  Prescription,
  VisitSchedule,
} from './types';

export const STORAGE_KEY = 'carecompanion_app_state_v10';
export const LEGACY_STORAGE_KEY = 'carecompanion_app_state_v9';

export interface PersistedAppState {
  carees: Caree[];
  observations: DailyObservation[];
  visits: VisitSchedule[];
  prescriptions: Prescription[];
  notifications: FamilyNotification[];
  claimedCoupons: ClaimedAttribution[];
  offlineQueue: OfflineQueueItem[];
  customCaregivers?: CaregiverMember[];
  customPersonas?: TestPersona[];
  checklistProgress?: Record<string, boolean>;
  activePersonaId?: string;
  currentUserId?: string;
  activeCareeId?: string;
  elderMode?: boolean;
}

export interface HydratedAppState {
  carees: Caree[];
  observations: DailyObservation[];
  visits: VisitSchedule[];
  prescriptions: Prescription[];
  notifications: FamilyNotification[];
  claimedCoupons: ClaimedAttribution[];
  offlineQueue: OfflineQueueItem[];
  customCaregivers: CaregiverMember[];
  customPersonas: TestPersona[];
  checklistProgress: Record<string, boolean>;
  activePersonaId?: string;
  currentUserId?: string;
  activeCareeId?: string;
  elderMode?: boolean;
}

/**
 * 單一職責：從瀏覽器 localStorage 載入並遷移好家在 CareCompanion 完整狀態
 * 涵蓋領域資料與使用者操作脈絡（目前角色、焦點被照護者、高齡模式）
 */
export function loadPersistedAppState(): HydratedAppState | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as PersistedAppState;
    if (!Array.isArray(parsed.carees) || parsed.carees.length < 6) {
      return null;
    }

    const today = getTodayDateStr();
    const reconciledCarees = parsed.carees.map((c) => {
      const birthDate =
        c.generalDemographics?.birthDate ||
        `${c.generalDemographics?.birthYear ?? 1955}-01-01`;
      const district = c.generalDemographics?.district || '台北市大安區';
      const address = c.generalDemographics?.address || district;

      return reconcileCareeSeniorStatus(
        {
          ...c,
          generalDemographics: {
            ...c.generalDemographics,
            birthDate,
            district,
            address,
          },
        },
        today
      );
    });

    const migratedCoupons = (parsed.claimedCoupons ?? []).map((item) =>
      item.ownerUserId ? item : { ...item, ownerUserId: 'cg-zhiming' }
    );

    const validCareeIds = new Set(reconciledCarees.map((c) => c.careeId));
    const safeActiveCareeId =
      parsed.activeCareeId && validCareeIds.has(parsed.activeCareeId)
        ? parsed.activeCareeId
        : reconciledCarees[0].careeId;

    return {
      carees: reconciledCarees,
      observations: parsed.observations ?? [],
      visits: parsed.visits ?? [],
      prescriptions: parsed.prescriptions ?? [],
      notifications: parsed.notifications ?? [],
      claimedCoupons: migratedCoupons,
      offlineQueue: parsed.offlineQueue ?? [],
      customCaregivers: parsed.customCaregivers ?? [],
      customPersonas: parsed.customPersonas ?? [],
      checklistProgress: parsed.checklistProgress ?? {},
      activePersonaId: parsed.activePersonaId,
      currentUserId: parsed.currentUserId,
      activeCareeId: safeActiveCareeId,
      elderMode:
        typeof parsed.elderMode === 'boolean' ? parsed.elderMode : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * 單一職責：將應用程式狀態安全寫入瀏覽器 localStorage
 */
export function savePersistedAppState(snapshot: PersistedAppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-browsing restrictions
  }
}

/**
 * 清除所有本地快取（供重置示範資料使用）
 */
export function clearPersistedAppState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
