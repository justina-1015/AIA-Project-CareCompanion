import type { AgeGroup, Caree, RefillPeriod, VisitSchedule } from './types';

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayDateStr(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

/**
 * 台灣健保慢性病連續處方箋預設推算公式（已確認規則 #4）：
 * - 第 1 次領藥：開立當日（預設標記已於院所領取或待領取）
 * - 第 2 次可領藥區間：開立日 + (給藥天數 - 10) 起至 開立日 + (給藥天數 + 10) 止
 * - 第 3 次可領藥區間：開立日 + (給藥天數 * 2 - 10) 起至 開立日 + (給藥天數 * 2 + 10) 止
 * 並允許家屬依紙本處方箋實際印製起訖日手動覆寫。
 */
export function calculateNhiRefillPeriods(
  issueDate: string,
  daysSupplyPerRefill: number,
  totalRefills: 1 | 2 | 3,
  firstRefillAlreadyCollected = true,
  collectorName = '院所當日領取',
  referenceToday?: string
): RefillPeriod[] {
  const today = referenceToday || getTodayDateStr();
  const periods: RefillPeriod[] = [];

  for (let seq = 1; seq <= totalRefills; seq++) {
    const refillSequence = seq as 1 | 2 | 3;
    let windowStartDate: string;
    let windowEndDate: string;

    if (refillSequence === 1) {
      windowStartDate = issueDate;
      windowEndDate = addDays(issueDate, 3);
    } else {
      const cycleDays = daysSupplyPerRefill * (refillSequence - 1);
      windowStartDate = addDays(issueDate, cycleDays - 10);
      windowEndDate = addDays(issueDate, cycleDays + 10);
    }

    const isCompleted = refillSequence === 1 && firstRefillAlreadyCollected;
    const isOverdue = !isCompleted && daysBetween(today, windowEndDate) < 0;

    periods.push({
      refillSequence,
      windowStartDate,
      windowEndDate,
      status: isCompleted ? 'COMPLETED' : isOverdue ? 'OVERDUE' : 'PENDING',
      fulfilledByUserId: isCompleted ? 'system-issue' : null,
      fulfilledByDisplayName: isCompleted ? collectorName : null,
      fulfilledAt: isCompleted ? `${issueDate}T10:30:00+08:00` : null,
      remindersCancelled: isCompleted,
      version: 1,
    });
  }

  return periods;
}

/**
 * 依據出生年月日（YYYY-MM-DD）與 App 開啟當日（或模擬測試日期）精確計算實歲。
 */
export function calculateAgeFromBirthDate(
  birthDate: string | undefined | null,
  birthYear: number,
  referenceToday?: string
): number {
  const today = referenceToday || getTodayDateStr();
  const [ty, tm, td] = today.split('-').map(Number);

  if (birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    const [by, bm, bd] = birthDate.split('-').map(Number);
    let age = ty - by;
    if (tm < bm || (tm === bm && td < bd)) {
      age -= 1;
    }
    return Math.max(0, age);
  }

  return Math.max(0, ty - birthYear);
}

export function isSeniorByBirthDate(
  birthDate: string | undefined | null,
  birthYear: number,
  referenceToday?: string
): boolean {
  return calculateAgeFromBirthDate(birthDate, birthYear, referenceToday) >= 65;
}

export function deriveAgeGroup(
  birthYear: number,
  birthDate?: string | null,
  referenceToday?: string
): AgeGroup {
  const age = calculateAgeFromBirthDate(birthDate, birthYear, referenceToday);
  if (age <= 12) return 'CHILD_0_12';
  if (age <= 17) return 'TEEN_13_17';
  if (age <= 64) return 'ADULT_18_64';
  return 'SENIOR_65_PLUS';
}

/**
 * 每次開啟 App 或日期推進時，依出生年月日重新計算實歲：
 * 凡滿 65 歲以上自動加上「長者」註記（isSeniorTagged: true, type: 'ELDERLY'），
 * 確保合作藥局能正確比對「長者」相關照護用品與服務。
 */
export function reconcileCareeSeniorStatus(
  caree: Caree,
  referenceToday?: string
): Caree {
  const age = calculateAgeFromBirthDate(
    caree.generalDemographics.birthDate,
    caree.generalDemographics.birthYear,
    referenceToday
  );
  const isSenior = age >= 65;
  const nextType =
    caree.type === 'CHILD'
      ? age >= 18
        ? isSenior
          ? 'ELDERLY'
          : 'ADULT'
        : 'CHILD'
      : isSenior
        ? 'ELDERLY'
        : 'ADULT';

  if (caree.isSeniorTagged === isSenior && caree.type === nextType) {
    return caree;
  }

  return {
    ...caree,
    type: nextType,
    isSeniorTagged: isSenior,
  };
}

export function detectScheduleWarnings(
  candidateDate: string,
  timeSlot: 'MORNING' | 'AFTERNOON' | 'EVENING',
  careeId: string,
  companionUserId: string,
  existingVisits: VisitSchedule[],
  ignoreVisitId?: string,
  referenceToday?: string
): Array<'PAST_DATE_SELECTED' | 'SCHEDULE_CONFLICT_DETECTED'> {
  const warnings: Array<'PAST_DATE_SELECTED' | 'SCHEDULE_CONFLICT_DETECTED'> = [];
  const today = referenceToday || getTodayDateStr();
  if (daysBetween(today, candidateDate) < 0) {
    warnings.push('PAST_DATE_SELECTED');
  }

  const hasConflict = existingVisits.some(
    (v) =>
      v.visitId !== ignoreVisitId &&
      v.scheduledDate === candidateDate &&
      v.timeSlot === timeSlot &&
      (v.careeId === careeId || v.assignedCompanionUserId === companionUserId)
  );
  if (hasConflict) {
    warnings.push('SCHEDULE_CONFLICT_DETECTED');
  }
  return warnings;
}

export function formatTimeSlotLabel(
  slot: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'UNSPECIFIED' | null | undefined
): string {
  switch (slot) {
    case 'MORNING':
      return '上午診';
    case 'AFTERNOON':
      return '下午診';
    case 'EVENING':
      return '夜間診';
    default:
      return '時段未定';
  }
}

export function formatDateTimeTw(isoStr: string | null): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${min}`;
}

export function createEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 12)}`;
}
