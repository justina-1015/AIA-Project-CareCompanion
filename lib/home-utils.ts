import type { FamilyNotification, VisitSchedule } from './types';

/**
 * 將某位被照護者的門診依照「首頁最優先處理」順序排序：
 * 1. 今日或未來尚未完成（未發布摘要）的門診，依日期由近到遠（最接近今日的放最前面）
 * 2. 過去尚未整理摘要的門診，依日期由近到遠
 * 3. 已完成／已發布摘要的門診，依日期由近到遠（方便回顧或協作編修）
 */
export function sortHomePriorityVisits(
  visits: VisitSchedule[],
  todayDate: string
): VisitSchedule[] {
  const rankBucket = (v: VisitSchedule): number => {
    const isPublished = v.postVisitSummary?.publishStatus === 'PUBLISHED';
    const isCompleted = v.status === 'COMPLETED' || isPublished;
    if (!isCompleted && v.scheduledDate >= todayDate) return 0;
    if (!isCompleted && v.scheduledDate < todayDate) return 1;
    return 2;
  };

  return [...visits].sort((a, b) => {
    const bucketA = rankBucket(a);
    const bucketB = rankBucket(b);
    if (bucketA !== bucketB) return bucketA - bucketB;

    if (bucketA === 0) {
      // Upcoming unfinished visits: nearest date first
      const dateCmp = a.scheduledDate.localeCompare(b.scheduledDate);
      if (dateCmp !== 0) return dateCmp;
      return a.timeSlot.localeCompare(b.timeSlot);
    }

    // Past unfinished or completed visits: most recent date first
    const dateCmp = b.scheduledDate.localeCompare(a.scheduledDate);
    if (dateCmp !== 0) return dateCmp;
    return a.timeSlot.localeCompare(b.timeSlot);
  });
}

/**
 * 計算「家人動態」未讀徽章數量（僅統計目前可見被照護者範圍內的未讀項目）
 */
export function countUnreadFamilyNotifications(
  notifications: FamilyNotification[],
  activeCareeId?: string | null
): number {
  return notifications.filter((n) => {
    if (n.read) return false;
    if (activeCareeId) return n.careeId === activeCareeId;
    return true;
  }).length;
}

/**
 * 將首頁門診切分為「1 張高亮主卡（最近待看診）」與「其餘精簡列表（預設最多顯示 2 筆）」
 */
export function partitionHomeVisits(
  visits: VisitSchedule[],
  todayDate: string,
  compactLimit = 2
): {
  primaryVisit: VisitSchedule | null;
  secondaryVisits: VisitSchedule[];
  visibleSecondaryVisits: VisitSchedule[];
  hiddenCount: number;
} {
  const sorted = sortHomePriorityVisits(visits, todayDate);
  const primaryVisit = sorted[0] ?? null;
  const secondaryVisits = sorted.slice(1);
  const visibleSecondaryVisits = secondaryVisits.slice(0, compactLimit);
  const hiddenCount = Math.max(0, secondaryVisits.length - compactLimit);
  return {
    primaryVisit,
    secondaryVisits,
    visibleSecondaryVisits,
    hiddenCount,
  };
}

/**
 * 將藥物與食物過敏史濃縮為單行提醒摘要，供看診頁摺疊條呈現
 */
export function buildAllergyInlineSummary(
  drugAllergies?: string | null,
  foodAllergies?: string | null
): string | null {
  const parts = [drugAllergies?.trim(), foodAllergies?.trim()].filter(
    (s): s is string => Boolean(s)
  );
  if (parts.length === 0) return null;
  return parts.join('、');
}
