'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Baby,
  BellRing,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Link2,
  Mic,
  Pill,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Store,
  X,
} from 'lucide-react';
import {
  AccessibleAlert,
  AccessibleButton,
  AccessibleCard,
} from './ui/AccessiblePrimitives';
import AddPrescriptionModal from './AddPrescriptionModal';
import PrescriptionRefillTriGrid from './PrescriptionRefillTriGrid';
import {
  buildMonthCalendarGrid,
  buildWeekStripCells,
  getDominantTrafficLight,
  getRefillEventsForDate,
  getVisitTrafficLight,
  pad2,
  parseYearMonth,
  REFILL_STATE_META,
  shiftYearMonth,
  TRAFFIC_LIGHT_META,
  type RefillVisualState,
  type VisitTrafficLight,
} from '@/lib/calendar-utils';
import { partitionHomeVisits } from '@/lib/home-utils';
import {
  formatDateTimeTw,
  formatTimeSlotLabel,
  getTodayDateStr,
} from '@/lib/nhi-calculator';
import { isSelfCareeProfile } from '@/lib/custom-user-sandbox';
import type {
  Caree,
  CaregiverMember,
  Prescription,
  RefillPeriod,
  VisitSchedule,
} from '@/lib/types';

interface HomeHubTabProps {
  activeCaree: Caree;
  visibleCarees: Caree[];
  currentUser: CaregiverMember;
  visits: VisitSchedule[];
  prescriptions: Prescription[];
  todayDate: string;
  elderMode: boolean;
  onOpenPharmacyTab: (careeId: string) => void;
  onOpenVisit: (careeId: string, visitId: string) => void;
  onOpenAddVisit: (dateStr: string) => void;
  onAddPrescription: (rx: Prescription) => void;
  onOpenSelfReportedEditor: (careeId: string) => void;
  onSelfConfirmAction: (
    careeId: string,
    action: 'APPROVE' | 'REQUEST_REVISION',
    revisionNote?: string
  ) => void;
  onRespondCareeLinkRequest: (
    careeId: string,
    requestId: string,
    approve: boolean
  ) => void;
  onFulfillRefill: (
    prescriptionId: string,
    refillSequence: 1 | 2 | 3,
    expectedVersion: number,
    actorName?: string,
    actorId?: string
  ) =>
    | { ok: true }
    | {
        ok: false;
        alreadyFulfilledBy: string;
        alreadyFulfilledAt: string;
      };
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const REFILL_LEGEND_ORDER: RefillVisualState[] = [
  'scheduled',
  'available',
  'completed',
  'overdue',
];

function formatDateSlash(isoOrDate: string): string {
  return isoOrDate.slice(0, 10).replaceAll('-', '/');
}

export default function HomeHubTab({
  activeCaree,
  visibleCarees,
  currentUser,
  visits,
  prescriptions,
  todayDate,
  elderMode,
  onOpenPharmacyTab,
  onOpenVisit,
  onOpenAddVisit,
  onAddPrescription,
  onOpenSelfReportedEditor,
  onSelfConfirmAction,
  onRespondCareeLinkRequest,
  onFulfillRefill,
}: HomeHubTabProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const [showRevisionFormFor, setShowRevisionFormFor] = useState<string | null>(
    null
  );
  const [revisionReason, setRevisionReason] = useState('');
  const [refillFeedback, setRefillFeedback] = useState<{
    tone: 'mist' | 'honey';
    message: string;
  } | null>(null);

  // Phase 2 UX: Calendar collapsed by default to keep Home airy and direct-action focused
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [showAllVisits, setShowAllVisits] = useState(false);
  const [showAddRxModal, setShowAddRxModal] = useState(false);

  const initialYm = parseYearMonth(effectiveToday);
  const [monthCursor, setMonthCursor] = useState<{
    year: number;
    month: number;
  } | null>(null);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const viewYear = monthCursor?.year ?? initialYm.year;
  const viewMonth = monthCursor?.month ?? initialYm.month;
  const selectedDate = pickedDate ?? effectiveToday;

  useEffect(() => {
    if (!dayModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDayModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dayModalOpen]);

  const visibleIds = new Set(visibleCarees.map((c) => c.careeId));
  const careeMap = new Map(visibleCarees.map((c) => [c.careeId, c]));

  const {
    primaryVisit,
    secondaryVisits,
    visibleSecondaryVisits,
    hiddenCount,
  } = partitionHomeVisits(
    visits.filter((v) => v.careeId === activeCaree.careeId),
    effectiveToday,
    2
  );
  const compactListVisits = showAllVisits
    ? secondaryVisits
    : visibleSecondaryVisits;

  const familyVisits = visits.filter((v) => visibleIds.has(v.careeId));
  const familyPrescriptions = prescriptions.filter((rx) =>
    visibleIds.has(rx.careeId)
  );
  const activeCareePrescriptions = familyPrescriptions.filter(
    (rx) => rx.careeId === activeCaree.careeId
  );

  // Urgent confirmations requiring immediate action
  const selfPendingConfirmCarees = visibleCarees.filter(
    (c) =>
      isSelfCareeProfile(c, currentUser) &&
      c.selfReportedProfile.managementMode === 'SELF_CONFIRM_REQUIRED' &&
      c.selfReportedProfile.confirmationStatus === 'PENDING_CONFIRMATION' &&
      c.selfReportedProfile.pendingDraft !== null
  );
  const editorRevisionTodos = visibleCarees.filter(
    (c) =>
      currentUser.role !== 'SELF_CAREE' &&
      c.selfReportedProfile.confirmationStatus === 'REVISION_REQUESTED' &&
      (c.selfReportedProfile.lastModifiedByUserId === currentUser.userId ||
        currentUser.role === 'PRIMARY_CAREGIVER')
  );
  const pendingLinkRequestCards = visibleCarees.flatMap((c) => {
    const reqs = c.pendingLinkRequests ?? [];
    const canApprove =
      c.type === 'CHILD'
        ? c.legalGuardianConsent?.guardianUserId === currentUser.userId ||
          c.createdByUserId === currentUser.userId
        : currentUser.linkedCareeId === c.careeId ||
          c.authorizedUserIds.includes(currentUser.userId);
    if (!canApprove) return [];
    return reqs.map((req) => ({ caree: c, req }));
  });

  const highPriorityCount =
    pendingLinkRequestCards.length +
    editorRevisionTodos.length +
    selfPendingConfirmCarees.length;

  // Calendar grid & week strip indexing
  const cells = buildMonthCalendarGrid(viewYear, viewMonth);
  const weekCells = buildWeekStripCells(selectedDate || effectiveToday);
  const weekAnchorYm = parseYearMonth(selectedDate || effectiveToday);
  const monthPrefix = `${viewYear}-${pad2(viewMonth)}`;

  const visitsByDate = new Map<string, VisitSchedule[]>();
  for (const v of familyVisits) {
    const arr = visitsByDate.get(v.scheduledDate) ?? [];
    arr.push(v);
    visitsByDate.set(v.scheduledDate, arr);
  }

  const selectedDayVisits = (visitsByDate.get(selectedDate) ?? []).sort((a, b) =>
    a.timeSlot.localeCompare(b.timeSlot)
  );
  const selectedDayRefills = getRefillEventsForDate(
    selectedDate,
    familyPrescriptions,
    effectiveToday
  );
  const selectedTotalCount =
    selectedDayVisits.length + selectedDayRefills.length;

  const monthEventDates = Array.from(
    new Set(
      cells
        .filter((c) => c.inCurrentMonth)
        .filter(
          (c) =>
            (visitsByDate.get(c.dateStr)?.length ?? 0) > 0 ||
            getRefillEventsForDate(
              c.dateStr,
              familyPrescriptions,
              effectiveToday
            ).length > 0
        )
        .map((c) => c.dateStr)
    )
  ).slice(0, 6);

  const handleShiftMonth = (delta: number) => {
    setMonthCursor(shiftYearMonth(viewYear, viewMonth, delta));
  };

  const handleJumpToday = () => {
    setMonthCursor(null);
    setPickedDate(effectiveToday);
  };

  const handleMarkRefillDone = (rx: Prescription, refill: RefillPeriod) => {
    const result = onFulfillRefill(
      rx.prescriptionId,
      refill.refillSequence,
      refill.version
    );
    if (result.ok) {
      setRefillFeedback({
        tone: 'mist',
        message: `已由 ${currentUser.displayName} 核銷「${rx.title}」第 ${refill.refillSequence} 次領藥，並自動停止該期後續催領提醒。`,
      });
    } else {
      setRefillFeedback({
        tone: 'honey',
        message: `409 Conflict｜該任務已由 ${result.alreadyFulfilledBy} 於 ${formatDateTimeTw(
          result.alreadyFulfilledAt
        )} 標記完成，系統已攔截重複核銷。`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 0. 僅於存在即時待確認項目時顯示（病史本人確認／串連申請） */}
      {highPriorityCount > 0 && (
        <section aria-label="優先待處理提醒" className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-extrabold text-[#24313C] flex items-center gap-2">
              <BellRing className="h-5 w-5 text-[#B5653B]" />
              <span>待您確認提醒</span>
              <span className="rounded-lg bg-[#B5653B] text-white text-xs font-bold px-2 py-0.5 tabular-nums">
                {highPriorityCount} 項
              </span>
            </h2>
          </div>

          {pendingLinkRequestCards.map(({ caree, req }) => (
            <AccessibleCard
              key={`linkreq-${caree.careeId}-${req.requestId}`}
              tone="mist"
              className="p-4 border-[#9DB8CB] space-y-3"
            >
              <div className="flex items-start gap-2.5">
                {caree.type === 'CHILD' ? (
                  <Baby className="h-5 w-5 text-[#4A6B82] shrink-0 mt-0.5" />
                ) : (
                  <Link2 className="h-5 w-5 text-[#4A6B82] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-extrabold text-[#24313C] break-words whitespace-normal">
                    家庭檔案串連申請：{req.requesterName} 申請加入「{caree.nickname}」
                  </p>
                  <p className="text-xs sm:text-sm text-[#344E61] leading-relaxed break-words whitespace-normal">
                    {caree.type === 'CHILD'
                      ? `系統比對為同一位兒童（${caree.displayName}·${caree.generalDemographics.birthYear}年生）。請由法定代理人確認核准共用同一份檔案。`
                      : `系統比對為同一位家人（${caree.displayName}·${caree.generalDemographics.birthYear}年生）。同意後將共享看診紀錄與慢箋排程。`}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <AccessibleButton
                  type="button"
                  variant="blue"
                  elderMode={elderMode}
                  onClick={() =>
                    onRespondCareeLinkRequest(caree.careeId, req.requestId, true)
                  }
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>同意加入共用</span>
                </AccessibleButton>
                <AccessibleButton
                  type="button"
                  variant="secondary"
                  elderMode={elderMode}
                  onClick={() =>
                    onRespondCareeLinkRequest(caree.careeId, req.requestId, false)
                  }
                >
                  <span>婉拒申請</span>
                </AccessibleButton>
              </div>
            </AccessibleCard>
          ))}

          {editorRevisionTodos.map((c) => (
            <AccessibleCard
              key={`rev-${c.careeId}`}
              tone="apricot"
              className="p-4 border-[#DFB297] space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-[#B5653B] shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-extrabold text-[#6E391E] break-words whitespace-normal">
                    待處理：{c.nickname}退回自述病史修改，請協助調整
                  </p>
                  <p className="text-xs sm:text-sm text-[#6E391E]/90 leading-relaxed break-words whitespace-normal">
                    本人回饋：「{c.selfReportedProfile.revisionNote || '請家人協助再核對內容'}」
                  </p>
                </div>
              </div>
              <AccessibleButton
                type="button"
                variant="secondary"
                fullWidth
                elderMode={elderMode}
                onClick={() => onOpenSelfReportedEditor(c.careeId)}
              >
                <span>立即前往處理調整</span>
                <ChevronRight className="h-4 w-4 shrink-0" />
              </AccessibleButton>
            </AccessibleCard>
          ))}

          {selfPendingConfirmCarees.map((c) => {
            const p = c.selfReportedProfile;
            const draft = p.pendingDraft!;
            const isRevising = showRevisionFormFor === c.careeId;

            return (
              <AccessibleCard
                key={`confirm-${c.careeId}`}
                tone="honey"
                className="p-4 border-[#E0C78B] space-y-3.5"
              >
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-[#4E360E] flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[#8A6520] shrink-0" />
                    <span>請確認下面資料</span>
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#6E4F1A] leading-relaxed break-words whitespace-normal">
                    由 {p.lastModifiedByName} {formatDateSlash(p.lastModifiedAt)}{' '}
                    幫您修改；確認前仍保留原生效版本
                  </p>
                </div>

                <div className="space-y-2.5 text-sm">
                  {[
                    {
                      label: '自述現況／過去病史',
                      before: p.medicalHistory,
                      after: draft.medicalHistory,
                    },
                    {
                      label: '自述藥物過敏',
                      before: p.drugAllergies,
                      after: draft.drugAllergies,
                    },
                    {
                      label: '自述食物過敏',
                      before: p.foodAllergies,
                      after: draft.foodAllergies,
                    },
                  ].map((row) => {
                    const changed = (row.before ?? '') !== (row.after ?? '');
                    return (
                      <div
                        key={row.label}
                        className="rounded-xl border border-[#E5D3A3] bg-[#FFFEFC] p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#344E61]">
                            {row.label}
                          </span>
                          {changed && (
                            <span className="text-xs font-bold text-[#B5653B]">
                              本次有更新
                            </span>
                          )}
                        </div>
                        {changed && (
                          <p className="text-xs text-[#75828E] line-through leading-relaxed break-words whitespace-normal">
                            原版：{row.before || '尚未填寫'}
                          </p>
                        )}
                        <p className="font-semibold text-[#24313C] leading-relaxed break-words whitespace-normal">
                          新內容：{row.after || '尚未填寫'}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {isRevising ? (
                  <div className="space-y-3 pt-1">
                    <textarea
                      rows={2}
                      value={revisionReason}
                      onChange={(e) => setRevisionReason(e.target.value)}
                      placeholder="請簡短說明需要調整的地方（例：止痛藥不是過敏，只是胃會不太舒服）"
                      className="w-full rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-3 py-2 text-sm text-[#24313C]"
                    />
                    <div className="flex flex-col sm:flex-row gap-3">
                      <AccessibleButton
                        type="button"
                        variant="blue"
                        elderMode={elderMode}
                        className="flex-1"
                        onClick={() => {
                          onSelfConfirmAction(
                            c.careeId,
                            'REQUEST_REVISION',
                            revisionReason.trim() || '請家屬協助再核對修改內容'
                          );
                          setShowRevisionFormFor(null);
                          setRevisionReason('');
                        }}
                      >
                        送出退回給{p.lastModifiedByName}
                      </AccessibleButton>
                      <AccessibleButton
                        type="button"
                        variant="secondary"
                        elderMode={elderMode}
                        onClick={() => setShowRevisionFormFor(null)}
                      >
                        取消
                      </AccessibleButton>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <AccessibleButton
                      type="button"
                      variant="blue"
                      elderMode={elderMode}
                      onClick={() => onSelfConfirmAction(c.careeId, 'APPROVE')}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>本人確認無誤</span>
                    </AccessibleButton>
                    <AccessibleButton
                      type="button"
                      variant="secondary"
                      elderMode={elderMode}
                      onClick={() => setShowRevisionFormFor(c.careeId)}
                    >
                      <span>需調整</span>
                    </AccessibleButton>
                  </div>
                )}
              </AccessibleCard>
            );
          })}
        </section>
      )}

      {refillFeedback && (
        <AccessibleAlert
          tone={refillFeedback.tone}
          icon={
            refillFeedback.tone === 'mist' ? (
              <CheckCircle2 className="h-5 w-5 text-[#4A6B82]" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-[#8A6520]" />
            )
          }
          onDismiss={() => setRefillFeedback(null)}
          dismissLabel="關閉領藥提示"
        >
          {refillFeedback.message}
        </AccessibleAlert>
      )}

      {/* ================================================================= */}
      {/* 頂部精簡日曆：預設「本週 7 天橫向日曆條」，可一鍵「展開整月 ▾」 */}
      {/* ================================================================= */}
      <section aria-label="照護日曆" data-testid="home-calendar-section">
        <AccessibleCard className="p-3.5 sm:p-4 space-y-3">
          {/* 日曆標題列：左側年月（展開時附月切換），右側「展開整月 / 收合為本週」 */}
          <div className="flex items-center justify-between gap-2">
            {calendarExpanded ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => handleShiftMonth(-1)}
                  aria-label="上個月"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFECE5] flex items-center justify-center text-[#3C4A56] shrink-0 transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h1 className="px-1 text-base sm:text-lg font-extrabold text-[#24313C] font-mono tabular-nums whitespace-nowrap">
                  {viewYear}年{pad2(viewMonth)}月
                </h1>
                <button
                  type="button"
                  onClick={() => handleShiftMonth(1)}
                  aria-label="下個月"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFECE5] flex items-center justify-center text-[#3C4A56] shrink-0 transition-colors"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0 pl-0.5">
                <Calendar
                  className="h-4 w-4 text-[#4A6B82] shrink-0"
                  aria-hidden="true"
                />
                <h1 className="text-sm sm:text-base font-extrabold text-[#24313C] font-mono tabular-nums whitespace-nowrap">
                  {weekAnchorYm.year}年{pad2(weekAnchorYm.month)}月
                </h1>
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {calendarExpanded && (
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] px-3 min-h-[44px] text-xs sm:text-sm font-bold text-[#24313C] whitespace-nowrap transition-colors"
                >
                  今日
                </button>
              )}
              <button
                type="button"
                data-testid="toggle-home-calendar-btn"
                aria-expanded={calendarExpanded}
                onClick={() => setCalendarExpanded((v) => !v)}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] text-[#24313C] px-3 min-h-[44px] text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
              >
                <span>{calendarExpanded ? '收合為本週' : '展開整月'}</span>
                {calendarExpanded ? (
                  <ChevronUp className="h-4 w-4 text-[#4A6B82] shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#4A6B82] shrink-0" />
                )}
              </button>
            </div>
          </div>

          {!calendarExpanded ? (
            /* 預設收合：本週 7 天橫向日曆條（無圖例、無多餘大按鈕，360px 大字版單排不換行） */
            <div
              data-testid="home-week-strip"
              className="grid grid-cols-7 gap-1"
            >
              {weekCells.map((cell, idx) => {
                const dayVisits = visitsByDate.get(cell.dateStr) ?? [];
                const dayRefills = getRefillEventsForDate(
                  cell.dateStr,
                  familyPrescriptions,
                  effectiveToday
                );
                const dominantLight = getDominantTrafficLight(dayVisits);
                const refillStates = Array.from(
                  new Set(dayRefills.map((r) => r.state))
                );
                const hasRefill = refillStates.length > 0;
                const primaryRefillState: RefillVisualState | null =
                  refillStates.includes('available')
                    ? 'available'
                    : refillStates.includes('scheduled')
                      ? 'scheduled'
                      : refillStates[0] ?? null;
                const isSelected = selectedDate === cell.dateStr;
                const isToday = cell.dateStr === effectiveToday;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setPickedDate(cell.dateStr);
                      setDayModalOpen(true);
                    }}
                    aria-pressed={isSelected}
                    aria-label={`${cell.dateStr} 星期${WEEKDAYS[idx]}${
                      isToday ? '（今日）' : ''
                    }${dayVisits.length > 0 ? `，${dayVisits.length} 筆門診` : ''}${
                      hasRefill ? `，有慢箋領藥` : ''
                    }`}
                    className={`min-w-0 min-h-[60px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-between transition-all active:scale-[0.97] ${
                      isSelected
                        ? 'bg-[#EDF3F7] ring-1.5 ring-[#4A6B82]'
                        : isToday
                          ? 'bg-[#FBF5E4]/85 ring-1 ring-[#DFC48B]'
                          : 'bg-[#FAF7F2]/75 hover:bg-[#F3EDE3]'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-bold leading-none week-strip-weekday ${
                        idx === 0 || idx === 6
                          ? 'text-[#B5653B]'
                          : 'text-[#6B7682]'
                      }`}
                    >
                      {WEEKDAYS[idx]}
                    </span>

                    <span
                      className={`font-mono text-sm font-extrabold tabular-nums leading-none week-strip-day ${
                        isToday
                          ? 'text-[#B5653B]'
                          : cell.inCurrentMonth
                            ? 'text-[#24313C]'
                            : 'text-[#9BA5AE]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* 精簡狀態指示：門診圓點 + 慢箋橘色底線 */}
                    <div className="h-3 flex flex-col items-center justify-center gap-0.5 w-full px-1">
                      {dominantLight && (
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${TRAFFIC_LIGHT_META[dominantLight].dotClass}`}
                        />
                      )}
                      {primaryRefillState && (
                        <span
                          aria-hidden="true"
                          className={`h-1 w-full max-w-[20px] rounded-full ${
                            primaryRefillState === 'available'
                              ? 'bg-[#D96B27]'
                              : primaryRefillState === 'scheduled'
                                ? 'bg-[#F0A463]'
                                : primaryRefillState === 'completed'
                                  ? 'bg-[#72B2E1]'
                                  : 'bg-[#949EA8]'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            /* 展開整月：精簡單行圖例 + 完整月曆網格 */
            <div className="space-y-2.5 pt-2 border-t border-[#EFE9DD]">
              {/* 精簡單行圖例 */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7682] px-0.5">
                {(['red', 'yellow', 'green'] as VisitTrafficLight[]).map(
                  (light) => {
                    const meta = TRAFFIC_LIGHT_META[light];
                    return (
                      <span
                        key={light}
                        className="inline-flex items-center gap-1 font-semibold whitespace-nowrap"
                      >
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
                        />
                        <span>{meta.shortLabel}</span>
                      </span>
                    );
                  }
                )}
                {REFILL_LEGEND_ORDER.slice(0, 3).map((state) => {
                  const meta = REFILL_STATE_META[state];
                  return (
                    <span
                      key={state}
                      className="inline-flex items-center gap-1 font-semibold whitespace-nowrap"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-3 rounded-full shrink-0 ${meta.dotClass}`}
                      />
                      <span>{meta.label}</span>
                    </span>
                  );
                })}
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-[#6B7682] pb-1 border-b border-[#EFE9DD]">
                {WEEKDAYS.map((day, idx) => (
                  <div
                    key={day}
                    className={`min-w-0 week-strip-weekday ${
                      idx === 0 || idx === 6 ? 'text-[#B5653B]' : ''
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Full-Month Calendar Grid */}
              <div
                data-testid="home-month-grid"
                className="grid grid-cols-7 gap-1"
              >
                {cells.map((cell) => {
                  const dayVisits = visitsByDate.get(cell.dateStr) ?? [];
                  const dayRefills = getRefillEventsForDate(
                    cell.dateStr,
                    familyPrescriptions,
                    effectiveToday
                  );
                  const refillStates = Array.from(
                    new Set(dayRefills.map((r) => r.state))
                  );
                  const dominantLight = getDominantTrafficLight(dayVisits);
                  const isSelected = selectedDate === cell.dateStr;
                  const isToday = cell.dateStr === effectiveToday;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => {
                        setPickedDate(cell.dateStr);
                        setDayModalOpen(true);
                      }}
                      aria-pressed={isSelected}
                      aria-label={`${cell.dateStr}${
                        dayVisits.length > 0 ? `，${dayVisits.length} 筆門診` : ''
                      }${
                        refillStates.length > 0
                          ? `，${refillStates
                              .map((s) => REFILL_STATE_META[s].label)
                              .join('、')}`
                          : ''
                      }`}
                      className={`relative min-w-0 overflow-hidden min-h-[46px] rounded-lg border px-0.5 py-1 flex flex-col justify-between items-stretch transition-all active:scale-[0.97] ${
                        isSelected
                          ? 'border-[#4A6B82] bg-[#EDF3F7] ring-1.5 ring-[#4A6B82]/40'
                          : cell.inCurrentMonth
                            ? 'border-[#EFE9DD] bg-[#FFFEFC] hover:bg-[#FAF7F2]'
                            : 'border-transparent bg-[#F7F4EE]/55 text-[#9BA5AE]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full leading-none px-0.5">
                        <span
                          className={`font-mono text-xs font-extrabold tabular-nums week-strip-day ${
                            isToday
                              ? 'text-[#B5653B]'
                              : cell.inCurrentMonth
                                ? 'text-[#24313C]'
                                : 'text-[#9BA5AE]'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {isToday && (
                          <span className="text-[9px] font-extrabold text-[#B5653B] shrink-0">
                            今
                          </span>
                        )}
                      </div>

                      <div className="w-full space-y-0.5">
                        {dominantLight && (
                          <div className="flex items-center justify-center gap-0.5">
                            {dayVisits.slice(0, 3).map((v) => {
                              const l = getVisitTrafficLight(v);
                              return (
                                <span
                                  key={v.visitId}
                                  className={`h-1.5 w-1.5 rounded-full ${TRAFFIC_LIGHT_META[l].dotClass}`}
                                />
                              );
                            })}
                          </div>
                        )}

                        {refillStates.slice(0, 2).map((state) => (
                          <div
                            key={state}
                            aria-hidden="true"
                            className={`w-full h-1 rounded-sm ${REFILL_STATE_META[state].barClass}`}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </AccessibleCard>
      </section>

      {/* ================================================================= */}
      {/* 第一順位：單一「焦點待辦主卡片」（全頁唯一橘色主按鈕） */}
      {/* ================================================================= */}
      <section aria-label="焦點待辦看診" data-testid="home-focal-visit-section">
        {!primaryVisit ? (
          <AccessibleCard className="p-6 text-center space-y-3.5">
            <p className="text-base font-bold text-[#24313C]">
              {activeCaree.nickname} 目前尚未排定看診
            </p>
            <p className="text-sm text-[#6B7682] leading-relaxed">
              新增看診後，即可直接用錄音或文字紀錄醫囑並一鍵分享給家人。
            </p>
            <AccessibleButton
              type="button"
              variant="orange"
              elderMode={elderMode}
              onClick={() => onOpenAddVisit(effectiveToday)}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>新增第一筆看診</span>
            </AccessibleButton>
          </AccessibleCard>
        ) : (
          (() => {
            const v = primaryVisit;
            const light = getVisitTrafficLight(v);
            const meta = TRAFFIC_LIGHT_META[light];
            const isPublished =
              v.postVisitSummary?.publishStatus === 'PUBLISHED';

            return (
              <div
                data-testid={`home-visit-card-${v.visitId}`}
                className={`rounded-2xl bg-[#FFFEFC] border border-[#E6DFD3] shadow-[0_3px_12px_rgba(36,49,60,0.05)] ${
                  elderMode ? 'p-5 space-y-4' : 'p-5 space-y-4'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#6B7682]">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#3C4A56]">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
                      />
                      <span>
                        {isPublished ? '已分享看診結果' : meta.shortLabel}
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-[#4A6B82] tabular-nums">
                      {v.scheduledDate.replaceAll('-', '/')} ·{' '}
                      {formatTimeSlotLabel(v.timeSlot)}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-extrabold text-[#24313C] break-words whitespace-normal leading-snug">
                    {v.hospitalName} {v.department}
                  </h2>

                  <p className="text-sm text-[#6B7682] break-words whitespace-normal">
                    陪診人：{v.assignedCompanionName}
                    {v.postVisitSummary?.visitHighlights?.[0]
                      ? ` · ${v.postVisitSummary.visitHighlights[0]}`
                      : ''}
                  </p>
                </div>

                {/* 首頁唯一一顆實心橘色 Primary CTA */}
                <AccessibleButton
                  type="button"
                  variant="orange"
                  fullWidth
                  elderMode={elderMode}
                  data-testid="home-primary-record-visit-btn"
                  onClick={() => onOpenVisit(v.careeId, v.visitId)}
                >
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>
                    {isPublished ? '檢視或編輯看診紀錄' : '紀錄看診結果與分享'}
                  </span>
                </AccessibleButton>
              </div>
            );
          })()
        )}
      </section>

      {/* ================================================================= */}
      {/* 第二順位：雙欄「快速新增列」（＋新增看診 ｜ 📷 拍照建慢箋 OCR） */}
      {/* ================================================================= */}
      <section
        aria-label="快速新增功能"
        data-testid="home-quick-add-bar"
        className="grid grid-cols-2 gap-3"
      >
        <button
          type="button"
          data-testid="home-quick-add-visit-btn"
          onClick={() => onOpenAddVisit(effectiveToday)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#EFECE5] hover:bg-[#E5E0D6] active:scale-[0.98] text-[#24313C] font-bold transition-all whitespace-normal break-words text-center px-3 py-2.5 ${
            elderMode
              ? 'min-h-[54px] text-sm sm:text-base'
              : 'min-h-[48px] text-sm sm:text-base'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0 text-[#4A6B82]" />
          <span>新增看診</span>
        </button>

        <button
          type="button"
          data-testid="home-add-rx-btn"
          onClick={() => setShowAddRxModal(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#EFECE5] hover:bg-[#E5E0D6] active:scale-[0.98] text-[#24313C] font-bold transition-all whitespace-normal break-words text-center px-3 py-2.5 ${
            elderMode
              ? 'min-h-[54px] text-sm sm:text-base'
              : 'min-h-[48px] text-sm sm:text-base'
          }`}
        >
          <Camera className="h-4 w-4 shrink-0 text-[#4A6B82]" />
          <span>拍照建慢箋（OCR）</span>
        </button>
      </section>

      {/* ================================================================= */}
      {/* 第三順位：「當期慢箋領藥」精簡卡（預設僅顯示當期 1 期，可展開完整 3 期） */}
      {/* ================================================================= */}
      <section
        aria-label="當期慢箋領藥"
        data-testid="home-refill-section"
        className="space-y-3"
      >
        <h2 className="text-base sm:text-lg font-extrabold text-[#24313C] tracking-tight px-0.5">
          當期慢箋領藥
        </h2>

        {activeCareePrescriptions.length === 0 ? (
          <AccessibleCard className="p-5 text-center space-y-2">
            <p className="text-base font-bold text-[#24313C]">
              {activeCaree.nickname} 目前尚無慢箋領藥排程
            </p>
            <p className="text-sm text-[#6B7682] leading-relaxed">
              點擊上方「拍照建慢箋（OCR）」即可自動辨識領藥日期並開啟提醒。
            </p>
          </AccessibleCard>
        ) : (
          <PrescriptionRefillTriGrid
            prescriptions={activeCareePrescriptions}
            selectedDayRefills={selectedDayRefills}
            selectedDate={selectedDate}
            todayDate={effectiveToday}
            elderMode={elderMode}
            defaultCollapsedToCurrentPeriod
            careeMap={careeMap}
            onOpenManagePharmacies={(careeId) => onOpenPharmacyTab(careeId)}
            onMarkDone={handleMarkRefillDone}
          />
        )}
      </section>

      {/* ================================================================= */}
      {/* 第四順位：「後續門診與歷史紀錄」單行緊湊列表（預設 2 筆 + 顯示全部） */}
      {/* ================================================================= */}
      {secondaryVisits.length > 0 && (
        <section
          aria-label="後續門診與歷史紀錄"
          data-testid="home-secondary-visits-section"
          className="space-y-3"
        >
          <h2 className="text-base sm:text-lg font-extrabold text-[#24313C] tracking-tight px-0.5">
            後續門診與歷史紀錄
          </h2>

          <div className="rounded-2xl bg-[#FFFEFC] border border-[#ECE6DB] divide-y divide-[#F0EAE0] overflow-hidden">
            {compactListVisits.map((v) => {
              const light = getVisitTrafficLight(v);
              const meta = TRAFFIC_LIGHT_META[light];
              const isPublished =
                v.postVisitSummary?.publishStatus === 'PUBLISHED';

              return (
                <button
                  key={v.visitId}
                  type="button"
                  data-testid={`home-visit-card-${v.visitId}`}
                  onClick={() => onOpenVisit(v.careeId, v.visitId)}
                  className="w-full min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F2] active:bg-[#F3EDE3] transition-colors"
                >
                  <div className="min-w-0 flex-1 flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      title={isPublished ? '已分享' : meta.shortLabel}
                      className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
                    />
                    <span className="font-mono text-xs sm:text-sm font-semibold text-[#6B7682] tabular-nums shrink-0">
                      {v.scheduledDate.slice(5).replace('-', '/')}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-[#24313C] truncate">
                      {v.hospitalName} {v.department}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-[#6B7682] hidden sm:inline">
                      {isPublished ? '已分享' : meta.shortLabel}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-[#9AA4AE]"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {hiddenCount > 0 && (
            <button
              type="button"
              data-testid="toggle-all-visits-btn"
              aria-expanded={showAllVisits}
              onClick={() => setShowAllVisits((v) => !v)}
              className="w-full min-h-[44px] text-sm font-semibold text-[#4A6B82] hover:text-[#24313C] flex items-center justify-center gap-1 transition-colors"
            >
              {showAllVisits ? (
                <>
                  <span>收合列表</span>
                  <ChevronUp className="h-4 w-4 shrink-0" />
                </>
              ) : (
                <>
                  <span>顯示全部（另有 {hiddenCount} 筆）</span>
                  <ChevronDown className="h-4 w-4 shrink-0" />
                </>
              )}
            </button>
          )}
        </section>
      )}

      {/* Add Prescription + OCR Modal directly accessible from Home */}
      <AddPrescriptionModal
        key={`${activeCaree.careeId}-${effectiveToday}-${showAddRxModal}`}
        open={showAddRxModal}
        activeCaree={activeCaree}
        currentUser={currentUser}
        todayDate={effectiveToday}
        elderMode={elderMode}
        onClose={() => setShowAddRxModal(false)}
        onAddPrescription={(rx) => {
          onAddPrescription(rx);
          setRefillFeedback({
            tone: 'mist',
            message: `已建立「${rx.title}」慢箋排程，系統將於領藥區間到期前自動提醒。`,
          });
        }}
      />

      {/* Day Detail Modal when picking a date inside expanded calendar */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {dayModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A33]/55 backdrop-blur-[2px] p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="home-day-modal-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setDayModalOpen(false);
                  }
                }}
              >
                <motion.div
                  initial={{ scale: 0.96, y: 12, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  exit={{ scale: 0.96, y: 12, opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-lg rounded-3xl bg-[#FFFEFC] border border-[#E6DFD3] shadow-2xl flex flex-col max-h-[84dvh] overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-[#EFE9DD] flex items-start justify-between gap-3 shrink-0 bg-[#FAF7F2]">
                    <div className="min-w-0 space-y-1">
                      <h3
                        id="home-day-modal-title"
                        className="text-base sm:text-lg font-extrabold text-[#24313C] font-mono tabular-nums flex items-center gap-2"
                      >
                        <Calendar className="h-5 w-5 text-[#4A6B82] shrink-0" />
                        <span>
                          {selectedDate.replaceAll('-', '/')}
                          {selectedDate === effectiveToday ? '（今日）' : ''}
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm font-bold text-[#4A6B82] tabular-nums">
                        {selectedTotalCount === 0
                          ? '當日尚無排定看診或領藥提醒'
                          : `${selectedDayVisits.length} 筆看診 · ${selectedDayRefills.length} 筆慢箋領藥`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDayModalOpen(false)}
                      aria-label="關閉當日提示框"
                      className="min-h-[44px] min-w-[44px] -mr-1 -mt-1 flex items-center justify-center rounded-xl text-[#5B6874] hover:bg-[#EAE2D4] hover:text-[#24313C] transition-colors shrink-0"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1 space-y-4">
                    {selectedTotalCount === 0 ? (
                      <div className="rounded-2xl border border-[#EFE9DD] bg-[#FAF7F2] p-4 space-y-3">
                        <p className="text-sm font-semibold text-[#4A5763] leading-relaxed">
                          這一天沒有排定的看診或慢箋領藥項目。
                        </p>
                        {monthEventDates.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-[#EAE2D4]">
                            <p className="text-xs font-bold text-[#4A5763]">
                              快速切換本月有排程的日期：
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              {monthEventDates.map((d) => (
                                <button
                                  key={`modal-jump-${d}`}
                                  type="button"
                                  onClick={() => {
                                    setPickedDate(d);
                                    if (!d.startsWith(monthPrefix)) {
                                      setMonthCursor(parseYearMonth(d));
                                    }
                                  }}
                                  className="rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] hover:bg-[#EDF3F7] px-3 min-h-[44px] font-mono text-xs font-bold text-[#2B4354]"
                                >
                                  {d.slice(5).replace('-', '/')}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        {selectedDayVisits.length > 0 && (
                          <div className="space-y-2.5">
                            <p className="text-xs sm:text-sm font-extrabold text-[#344E61] flex items-center gap-1.5">
                              <Stethoscope className="h-4 w-4 text-[#4A6B82]" />
                              <span>當日看診（{selectedDayVisits.length} 筆）</span>
                            </p>
                            <div className="space-y-2.5">
                              {selectedDayVisits.map((v) => {
                                const caree = careeMap.get(v.careeId);
                                const light = getVisitTrafficLight(v);
                                const meta = TRAFFIC_LIGHT_META[light];
                                return (
                                  <button
                                    key={`modal-visit-${v.visitId}`}
                                    type="button"
                                    onClick={() => {
                                      setDayModalOpen(false);
                                      onOpenVisit(v.careeId, v.visitId);
                                    }}
                                    className={`w-full text-left rounded-2xl border p-3.5 transition-all hover:brightness-[0.98] flex items-center justify-between gap-3 min-h-[52px] ${meta.cellBgClass}`}
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                        <span
                                          className={`inline-flex items-center gap-1 font-bold ${meta.cellTextClass}`}
                                        >
                                          <span
                                            className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                                          />
                                          <span>{meta.shortLabel}</span>
                                        </span>
                                        {caree && (
                                          <span className="font-extrabold text-[#24313C]">
                                            · {caree.nickname}
                                          </span>
                                        )}
                                      </div>
                                      <p className="font-extrabold text-[#24313C] text-sm sm:text-base break-words whitespace-normal">
                                        {formatTimeSlotLabel(v.timeSlot)} ·{' '}
                                        {v.hospitalName} {v.department}
                                      </p>
                                      <p className="text-xs text-[#4A5763] break-words whitespace-normal">
                                        陪診人：{v.assignedCompanionName} · 點選直接紀錄結果與分享
                                      </p>
                                    </div>
                                    <ChevronRight className="h-5 w-5 text-[#5B6874] shrink-0" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {selectedDayRefills.length > 0 && (
                          <div className="space-y-2.5">
                            <p className="text-xs sm:text-sm font-extrabold text-[#6E391E] flex items-center gap-1.5">
                              <Pill className="h-4 w-4 text-[#B5653B]" />
                              <span>
                                當日慢箋領藥（{selectedDayRefills.length} 筆）
                              </span>
                            </p>
                            <div className="space-y-2.5">
                              {selectedDayRefills.map((evt) => {
                                const caree = careeMap.get(
                                  evt.prescription.careeId
                                );
                                const meta = REFILL_STATE_META[evt.state];
                                const isDone = evt.state === 'completed';

                                return (
                                  <div
                                    key={`modal-refill-${evt.prescription.prescriptionId}-${evt.period.refillSequence}`}
                                    className={`rounded-2xl border p-3.5 space-y-2.5 ${meta.cardClass}`}
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                        <span
                                          className={`inline-flex items-center gap-1 font-extrabold ${meta.textClass}`}
                                        >
                                          <span
                                            className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                                          />
                                          <span>{meta.label}</span>
                                        </span>
                                        <span className="font-extrabold text-[#24313C]">
                                          · 第 {evt.period.refillSequence} 次領藥
                                          {caree ? ` · ${caree.nickname}` : ''}
                                        </span>
                                      </div>
                                      <p className="font-extrabold text-[#24313C] text-sm sm:text-base break-words whitespace-normal">
                                        {evt.prescription.title}
                                      </p>
                                      <p className="text-xs text-[#4A5763] font-mono tabular-nums break-words whitespace-normal">
                                        {evt.prescription.hospitalOrClinic} · 區間{' '}
                                        {evt.period.windowStartDate.replaceAll(
                                          '-',
                                          '/'
                                        )}{' '}
                                        ～{' '}
                                        {evt.period.windowEndDate.replaceAll(
                                          '-',
                                          '/'
                                        )}
                                      </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 pt-1">
                                      {!isDone && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleMarkRefillDone(
                                              evt.prescription,
                                              evt.period
                                            )
                                          }
                                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C542F] text-white px-4 min-h-[44px] text-sm font-extrabold transition-colors"
                                        >
                                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                                          <span>標記已領藥</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDayModalOpen(false);
                                          onOpenPharmacyTab(
                                            evt.prescription.careeId
                                          );
                                        }}
                                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] hover:bg-[#EDF3F7] text-[#2B4354] px-4 min-h-[44px] text-sm font-bold transition-colors"
                                      >
                                        <Store className="h-4 w-4 text-[#4A6B82] shrink-0" />
                                        <span>查看藥局與優惠</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="px-4 sm:px-5 py-3.5 border-t border-[#EFE9DD] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDayModalOpen(false);
                        onOpenAddVisit(selectedDate);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C542F] text-white px-4 min-h-[44px] text-sm font-bold"
                    >
                      <Plus className="h-4 w-4 shrink-0" />
                      <span>新增此日看診</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayModalOpen(false)}
                      className="rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] hover:bg-[#EFE9DD] text-[#3C4A56] px-4 min-h-[44px] text-sm font-bold"
                    >
                      關閉
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
