import {
  TAIPEI_DISTRICTS,
  type ClinicSubTab,
  type Prescription,
  type RefillPeriod,
  type VisitSchedule,
} from './types';
import { daysBetween } from './nhi-calculator';

export type VisitTrafficLight = 'red' | 'yellow' | 'green';

export interface TrafficLightMeta {
  light: VisitTrafficLight;
  label: string;
  shortLabel: string;
  description: string;
  defaultSubTab: ClinicSubTab;
  defaultSubTabLabel: string;
  dotClass: string;
  cellBgClass: string;
  cellTextClass: string;
  badgeClass: string;
}

export const TRAFFIC_LIGHT_META: Record<VisitTrafficLight, TrafficLightMeta> = {
  red: {
    light: 'red',
    label: '已預約門診',
    shortLabel: '已預約門診',
    description: '點選進入「診前準備」，整理醫師提問與行前確認（亦可選擇跳過直接進入看診當日）',
    defaultSubTab: 'pre-visit',
    defaultSubTabLabel: '診前準備',
    dotClass: 'bg-[#DC4C46]',
    cellBgClass: 'bg-[#FDECEC] border-[#F2B8B5]',
    cellTextClass: 'text-[#9F2B26]',
    badgeClass: 'bg-[#FDECEC] text-[#9F2B26] border border-[#F2B8B5]',
  },
  yellow: {
    light: 'yellow',
    label: '診前準備完成',
    shortLabel: '診前準備完成',
    description: '點選進入「看診當日」，現場對照提問清單並同步錄音',
    defaultSubTab: 'visit-day',
    defaultSubTabLabel: '看診當日',
    dotClass: 'bg-[#E2A52B]',
    cellBgClass: 'bg-[#FEF6DC] border-[#EDD07E]',
    cellTextClass: 'text-[#875D0E]',
    badgeClass: 'bg-[#FEF6DC] text-[#875D0E] border border-[#EDD07E]',
  },
  green: {
    light: 'green',
    label: '已完成看診',
    shortLabel: '已完成看診',
    description: '點選進入「診後摘要」，檢視醫囑重點與下次回診提醒',
    defaultSubTab: 'summaries',
    defaultSubTabLabel: '診後摘要',
    dotClass: 'bg-[#2E8B57]',
    cellBgClass: 'bg-[#E6F4EC] border-[#A7D9BC]',
    cellTextClass: 'text-[#1F653E]',
    badgeClass: 'bg-[#E6F4EC] text-[#1F653E] border border-[#A7D9BC]',
  },
};

export type RefillVisualState = 'scheduled' | 'available' | 'completed' | 'overdue';

export interface RefillStateMeta {
  state: RefillVisualState;
  label: string;
  shortLabel: string;
  barClass: string;
  dotClass: string;
  cardClass: string;
  textClass: string;
}

export const REFILL_STATE_META: Record<RefillVisualState, RefillStateMeta> = {
  scheduled: {
    state: 'scheduled',
    label: '慢箋已預約',
    shortLabel: '已預約',
    barClass: 'bg-[#FDE4CF] border border-[#F3B680]',
    dotClass: 'bg-[#F6C496] border border-[#E59E5E]',
    cardClass: 'bg-[#FEF4EA] border-[#F3C89E]',
    textClass: 'text-[#9A5518]',
  },
  available: {
    state: 'available',
    label: '慢箋可領',
    shortLabel: '可領',
    barClass: 'bg-[#D96B27] border border-[#B85316]',
    dotClass: 'bg-[#D96B27]',
    cardClass: 'bg-[#FBE4D2] border-[#E08A4E]',
    textClass: 'text-[#7D3408]',
  },
  completed: {
    state: 'completed',
    label: '慢箋已領',
    shortLabel: '已領',
    barClass: 'bg-[#B9DDF7] border border-[#72B2E1]',
    dotClass: 'bg-[#8CC4EC]',
    cardClass: 'bg-[#E7F4FD] border-[#8EC3EA]',
    textClass: 'text-[#1E5682]',
  },
  overdue: {
    state: 'overdue',
    label: '慢箋逾期未領',
    shortLabel: '逾期未領',
    barClass: 'bg-[#B8C0C8] border border-[#8E98A2]',
    dotClass: 'bg-[#949EA8]',
    cardClass: 'bg-[#ECEFF2] border-[#C5CCD4]',
    textClass: 'text-[#4A5560]',
  },
};

/**
 * 單一職責：判斷門診「診後摘要」是否已完成（已完成看診或摘要已發布）
 */
export function isVisitSummaryCompleted(visit: VisitSchedule): boolean {
  return (
    visit.status === 'COMPLETED' ||
    visit.postVisitSummary?.publishStatus === 'PUBLISHED'
  );
}

/**
 * 單一職責：判斷該筆門診是否允許「取消此診」
 * 若已完成看診或已產出／完成診後摘要，即不可再取消
 */
export function canCancelVisit(visit: VisitSchedule): boolean {
  return !isVisitSummaryCompleted(visit) && !visit.postVisitSummary;
}

export interface VisitDayStatusMeta {
  code: 'completed' | 'ready' | 'skipped' | 'direct';
  label: string;
  badgeClass: string;
}

/**
 * 單一職責：依據看診狀態決定「看診當日」畫面的非干擾狀態標示（避免跳過診前準備後又反向催促）
 */
export function getVisitDayStatusMeta(visit: VisitSchedule): VisitDayStatusMeta {
  if (isVisitSummaryCompleted(visit)) {
    return {
      code: 'completed',
      label: '已完成看診',
      badgeClass: 'bg-[#E6F4EC] border border-[#A7D9BC] text-[#1F653E]',
    };
  }
  if (visit.status === 'READY_FOR_VISIT' || Boolean(visit.preVisitConfirmedAt)) {
    return {
      code: 'ready',
      label: '已行前就緒',
      badgeClass: 'bg-[#DCE9E2] border border-[#B5D5C4] text-[#24543B]',
    };
  }
  if (visit.preVisitSkipped) {
    return {
      code: 'skipped',
      label: '已跳過診前',
      badgeClass: 'bg-[#EDF3F7] border border-[#C9D8E3] text-[#344E61]',
    };
  }
  return {
    code: 'direct',
    label: '直接看診模式',
    badgeClass: 'bg-[#F3EDE3] border border-[#DFD5C5] text-[#4A5763]',
  };
}

/**
 * 單一職責：依據看診進度判斷門診紅黃綠燈狀態
 * - 綠燈：已完成看診（status === 'COMPLETED' 或摘要已發布）
 * - 黃燈：診前準備完成（status === 'READY_FOR_VISIT' 或已確認行前就緒）
 * - 紅燈：已預約門診（尚未完成診前準備）
 */
export function getVisitTrafficLight(visit: VisitSchedule): VisitTrafficLight {
  if (isVisitSummaryCompleted(visit)) {
    return 'green';
  }
  if (visit.status === 'READY_FOR_VISIT' || Boolean(visit.preVisitConfirmedAt)) {
    return 'yellow';
  }
  return 'red';
}

/**
 * 同一天有多筆門診時，優先顯示需要優先處理的燈號（紅 > 黃 > 綠）
 */
export function getDominantTrafficLight(
  dayVisits: VisitSchedule[]
): VisitTrafficLight | null {
  if (dayVisits.length === 0) return null;
  const lights = dayVisits.map(getVisitTrafficLight);
  if (lights.includes('red')) return 'red';
  if (lights.includes('yellow')) return 'yellow';
  return 'green';
}

/**
 * 依當下日期（支援測試模擬日期）判斷慢箋該期的視覺狀態：
 * - 淺藍 (completed)：已完成領藥
 * - 灰色 (overdue)：超過可領藥截止日仍未完成領藥
 * - 深橘 (available)：已到可領藥期間（today 介於 windowStartDate ~ windowEndDate）
 * - 淺橘 (scheduled)：已排程但尚未到達可領藥時間（today < windowStartDate）
 */
export function getRefillPeriodVisualState(
  period: RefillPeriod,
  todayDate: string
): RefillVisualState {
  if (period.status === 'COMPLETED') {
    return 'completed';
  }
  if (period.status === 'OVERDUE' || todayDate > period.windowEndDate) {
    return 'overdue';
  }
  if (todayDate >= period.windowStartDate && todayDate <= period.windowEndDate) {
    return 'available';
  }
  return 'scheduled';
}

export interface CalendarCell {
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseYearMonth(dateStr: string): { year: number; month: number } {
  const parts = dateStr.split('-').map(Number);
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { year: parts[0], month: parts[1] };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/**
 * 產生標準 7 欄（日～六）月曆網格資料
 */
export function buildMonthCalendarGrid(year: number, month: number): CalendarCell[] {
  const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const startWeekday = firstDayOfMonth.getUTCDay(); // 0 = Sunday
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prevMonthDays = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();

  const cells: CalendarCell[] = [];

  // Leading days from previous month
  const prev = shiftYearMonth(year, month, -1);
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    cells.push({
      dateStr: `${prev.year}-${pad2(prev.month)}-${pad2(day)}`,
      dayNumber: day,
      inCurrentMonth: false,
    });
  }

  // Days in current month
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
      dayNumber: day,
      inCurrentMonth: true,
    });
  }

  // Trailing days to finish full weeks (35 or 42 cells)
  const next = shiftYearMonth(year, month, 1);
  const remainder = cells.length % 7;
  const trailingCount = remainder === 0 ? 0 : 7 - remainder;
  for (let day = 1; day <= trailingCount; day++) {
    cells.push({
      dateStr: `${next.year}-${pad2(next.month)}-${pad2(day)}`,
      dayNumber: day,
      inCurrentMonth: false,
    });
  }

  return cells;
}

/**
 * 產生包含指定日期（預設今日）的本週 7 天橫向日曆條資料（日～六）
 */
export function buildWeekStripCells(anchorDateStr: string): CalendarCell[] {
  const parts = anchorDateStr.split('-').map(Number);
  const baseDate =
    parts.length === 3 &&
    !Number.isNaN(parts[0]) &&
    !Number.isNaN(parts[1]) &&
    !Number.isNaN(parts[2])
      ? new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      : new Date();

  const anchorMonth = baseDate.getUTCMonth() + 1;
  const weekday = baseDate.getUTCDay(); // 0 = Sunday
  const sunday = new Date(baseDate.getTime() - weekday * 86400000);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sunday.getTime() + i * 86400000);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    cells.push({
      dateStr: `${y}-${pad2(m)}-${pad2(day)}`,
      dayNumber: day,
      inCurrentMonth: m === anchorMonth,
    });
  }
  return cells;
}

/**
 * 挑選首頁「當期慢箋領藥」預設要顯示的那 1 期慢箋：
 * 優先序：可領 (available) > 即將可領 (scheduled) > 逾期未領 (overdue) > 最新已完成 (completed)
 */
export function pickFocalRefillPeriod(
  refills: RefillPeriod[],
  todayDate: string
): RefillPeriod | null {
  if (refills.length === 0) return null;

  const byState = (target: RefillVisualState) =>
    refills.find((p) => getRefillPeriodVisualState(p, todayDate) === target);

  return (
    byState('available') ??
    byState('scheduled') ??
    byState('overdue') ??
    refills[refills.length - 1] ??
    null
  );
}

export interface RefillDayEvent {
  prescription: Prescription;
  period: RefillPeriod;
  state: RefillVisualState;
}

/**
 * 找出特定日期對應的慢箋領藥事件（四態：慢箋已預約／慢箋可領／慢箋已領／慢箋逾期未領）
 */
export function getRefillEventsForDate(
  dateStr: string,
  prescriptions: Prescription[],
  todayDate: string
): RefillDayEvent[] {
  const results: RefillDayEvent[] = [];

  for (const rx of prescriptions) {
    for (const period of rx.refills) {
      const state = getRefillPeriodVisualState(period, todayDate);
      const inWindow =
        dateStr >= period.windowStartDate && dateStr <= period.windowEndDate;

      if (state === 'completed') {
        const fulfilledDate = period.fulfilledAt?.slice(0, 10);
        if (dateStr === fulfilledDate || inWindow) {
          results.push({ prescription: rx, period, state });
        }
      } else if (inWindow) {
        results.push({ prescription: rx, period, state });
      }
    }
  }

  return results;
}

export interface RefillCountdownAlert {
  prescription: Prescription;
  period: RefillPeriod;
  state: 'scheduled' | 'available';
  daysRemaining: number;
  message: string;
}

/**
 * 慢箋倒數 3 天提醒：
 * 1. 「慢箋已預約（淺橘）」距開放領藥剩 1～3 天時，發出提醒準備領藥
 * 2. 「慢箋可領（深橘）」距領藥截止剩 0～3 天時，發出剩餘領藥期限提醒，避免逾期轉灰
 */
export function getRefillCountdownAlerts(
  prescriptions: Prescription[],
  todayDate: string
): RefillCountdownAlert[] {
  const alerts: RefillCountdownAlert[] = [];

  for (const rx of prescriptions) {
    for (const period of rx.refills) {
      const state = getRefillPeriodVisualState(period, todayDate);
      if (state === 'scheduled') {
        const daysToStart = daysBetween(todayDate, period.windowStartDate);
        if (daysToStart >= 1 && daysToStart <= 3) {
          alerts.push({
            prescription: rx,
            period,
            state: 'scheduled',
            daysRemaining: daysToStart,
            message: `剩 ${daysToStart} 天進入領藥期限（${period.windowStartDate.replaceAll(
              '-',
              '/'
            )} ～ ${period.windowEndDate.replaceAll('-', '/')} 可領第 ${
              period.refillSequence
            } 次）`,
          });
        }
      } else if (state === 'available') {
        const daysToEnd = daysBetween(todayDate, period.windowEndDate);
        if (daysToEnd >= 0 && daysToEnd <= 3) {
          alerts.push({
            prescription: rx,
            period,
            state: 'available',
            daysRemaining: daysToEnd,
            message:
              daysToEnd === 0
                ? `今日為第 ${period.refillSequence} 次慢箋最後領藥日，逾期未領將轉為灰色！`
                : `剩 ${daysToEnd} 天領藥期限（${period.windowEndDate.replaceAll(
                    '-',
                    '/'
                  )} 止），請儘早領藥以免逾期未領`,
          });
        }
      }
    }
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export interface Upcoming24hVisitAlert {
  visit: VisitSchedule;
  daysUntil: 0 | 1;
}

/**
 * 取得今日（0天）或明日（1天，24h提醒）尚未完成的門診提醒清單
 */
export function getUpcoming24hVisits(
  visits: VisitSchedule[],
  todayDate: string
): Upcoming24hVisitAlert[] {
  return visits
    .filter((v) => v.status !== 'COMPLETED')
    .map((visit) => ({
      visit,
      daysUntil: daysBetween(todayDate, visit.scheduledDate),
    }))
    .filter(
      (item): item is Upcoming24hVisitAlert =>
        item.daysUntil === 0 || item.daysUntil === 1
    )
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

/**
 * 從使用者輸入的完整居住地址自動萃取出台北市行政區（供去識別化藥局媒合與地圖定位使用）
 */
export function extractDistrictFromAddress(
  address: string,
  fallbackDistrict = '台北市大安區'
): string {
  const normalized = address.replaceAll('臺', '台').trim();
  for (const dist of TAIPEI_DISTRICTS) {
    const shortDist = dist.replace('台北市', '');
    if (normalized.includes(dist) || normalized.includes(shortDist)) {
      return dist;
    }
  }
  return fallbackDistrict;
}

export interface SimulatedCoords {
  x: number; // 0..100 percentage on simulated map canvas
  y: number; // 0..100 percentage on simulated map canvas
}

/**
 * 依據居住地址關鍵字推算模擬 Google 地圖上的住家錨點座標
 */
export function estimateHomeMapCoords(address: string, district: string): SimulatedCoords {
  const clean = `${address} ${district}`.replaceAll('臺', '台');

  if (clean.includes('仁愛路')) return { x: 48, y: 46 };
  if (clean.includes('和平東路') || clean.includes('師大')) return { x: 35, y: 66 };
  if (clean.includes('光復南路') || clean.includes('信義')) return { x: 74, y: 52 };
  if (clean.includes('忠孝東路')) return { x: 58, y: 38 };
  if (clean.includes('敦化南路')) return { x: 54, y: 55 };
  if (clean.includes('南昌路') || clean.includes('中正')) return { x: 24, y: 56 };
  if (clean.includes('民生東路') || clean.includes('松山')) return { x: 66, y: 24 };
  if (clean.includes('中山')) return { x: 42, y: 26 };
  if (clean.includes('內湖')) return { x: 82, y: 20 };
  if (clean.includes('士林') || clean.includes('北投')) return { x: 34, y: 16 };
  if (clean.includes('文山')) return { x: 52, y: 82 };
  if (clean.includes('萬華')) return { x: 18, y: 68 };
  if (clean.includes('南港')) return { x: 86, y: 42 };
  if (clean.includes('大同')) return { x: 26, y: 28 };
  return { x: 46, y: 50 };
}

/**
 * 計算模擬地圖上住家與合作藥局的距離（公尺）與預估步行時間（分鐘）
 */
export function estimateDistanceMeters(
  home: SimulatedCoords,
  pharmacy: SimulatedCoords
): { meters: number; walkMinutes: number } {
  const dx = (home.x - pharmacy.x) * 42;
  const dy = (home.y - pharmacy.y) * 42;
  const rawMeters = Math.round(Math.hypot(dx, dy));
  const meters = Math.max(120, Math.round(rawMeters / 10) * 10);
  const walkMinutes = Math.max(2, Math.round(meters / 75));
  return { meters, walkMinutes };
}
