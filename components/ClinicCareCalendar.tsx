'use client';

import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { AccessibleCard } from './ui/AccessiblePrimitives';
import { Visit24hReminderBanner } from './CalendarReminderBanners';
import {
  buildMonthCalendarGrid,
  getDominantTrafficLight,
  getVisitTrafficLight,
  pad2,
  parseYearMonth,
  shiftYearMonth,
  TRAFFIC_LIGHT_META,
  type VisitTrafficLight,
} from '@/lib/calendar-utils';
import { formatTimeSlotLabel } from '@/lib/nhi-calculator';
import type { ClinicSubTab, VisitSchedule } from '@/lib/types';

interface ClinicCareCalendarProps {
  careeVisits: VisitSchedule[];
  todayDate: string;
  elderMode: boolean;
  onSelectVisitFromCalendar: (visit: VisitSchedule, defaultSubTab: ClinicSubTab) => void;
  onOpenNewScheduleForDate: (dateStr: string) => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const LIGHT_PRIORITY: Record<VisitTrafficLight, number> = {
  red: 0,
  yellow: 1,
  green: 2,
};

export default function ClinicCareCalendar({
  careeVisits,
  todayDate,
  elderMode,
  onSelectVisitFromCalendar,
  onOpenNewScheduleForDate,
}: ClinicCareCalendarProps) {
  const initialYm = parseYearMonth(todayDate);
  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);
  const [selectedEmptyDate, setSelectedEmptyDate] = useState<string | null>(null);

  const cells = buildMonthCalendarGrid(viewYear, viewMonth);
  const monthPrefix = `${viewYear}-${pad2(viewMonth)}`;

  // Group visits by YYYY-MM-DD (sorted by priority: red > yellow > green, then timeSlot)
  const visitsByDate = new Map<string, VisitSchedule[]>();
  for (const v of careeVisits) {
    const list = visitsByDate.get(v.scheduledDate) ?? [];
    list.push(v);
    visitsByDate.set(v.scheduledDate, list);
  }
  for (const [k, list] of visitsByDate.entries()) {
    visitsByDate.set(
      k,
      [...list].sort((a, b) => {
        const diff =
          LIGHT_PRIORITY[getVisitTrafficLight(a)] -
          LIGHT_PRIORITY[getVisitTrafficLight(b)];
        return diff !== 0 ? diff : a.timeSlot.localeCompare(b.timeSlot);
      })
    );
  }

  const monthVisits = careeVisits
    .filter((v) => v.scheduledDate.startsWith(monthPrefix))
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  const handleShiftMonth = (delta: number) => {
    const next = shiftYearMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    setSelectedEmptyDate(null);
  };

  const handleJumpToday = () => {
    const ym = parseYearMonth(todayDate);
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedEmptyDate(null);
  };

  const handleDayClick = (dateStr: string) => {
    const dayVisits = visitsByDate.get(dateStr) ?? [];
    if (dayVisits.length === 0) {
      setSelectedEmptyDate(dateStr);
      return;
    }

    setSelectedEmptyDate(null);
    // 無論同日 1 筆或 2 筆以上門診，皆直接進入詳情畫面；若同日有多筆，於詳情上方以精簡 Tab Bar 切換選擇
    const primaryVisit = dayVisits[0];
    const light = getVisitTrafficLight(primaryVisit);
    onSelectVisitFromCalendar(primaryVisit, TRAFFIC_LIGHT_META[light].defaultSubTab);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 門診照護月曆（360px 高齡模式不破版＋觸控熱區 >= 44px） */}
      <AccessibleCard className="p-2.5 sm:p-4 space-y-3">
        {/* Month Navigation: wraps cleanly at 360px Elder Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              aria-label="上個月"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2D8C7] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#3C4A56] shrink-0"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2 className="px-1 text-base sm:text-lg font-extrabold text-[#24313C] font-mono tabular-nums break-words whitespace-normal">
              {viewYear}年{pad2(viewMonth)}月
            </h2>
            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              aria-label="下個月"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2D8C7] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#3C4A56] shrink-0"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleJumpToday}
              className="rounded-xl border border-[#C9D8E3] bg-[#EDF3F7] hover:bg-[#E0ECF4] px-3.5 py-2 min-h-[44px] text-sm font-bold text-[#2B4354] break-words whitespace-normal"
            >
              回今日
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenNewScheduleForDate(selectedEmptyDate ?? todayDate)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C542F] text-white px-3.5 py-2 min-h-[44px] text-sm font-bold break-words whitespace-normal"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>新增看診</span>
            </button>
          </div>
        </div>

        {/* Clean Dot-Only Legend: wraps neatly on 360px Elder Mode */}
        <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D4] px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm font-semibold text-[#3C4A56]">
          {(['red', 'yellow', 'green'] as VisitTrafficLight[]).map((light) => {
            const meta = TRAFFIC_LIGHT_META[light];
            return (
              <span
                key={light}
                className="inline-flex items-center gap-1.5 break-words whitespace-normal"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass}`}
                />
                <span>{meta.shortLabel}</span>
              </span>
            );
          })}
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-[#6A7682] pb-1 border-b border-[#EFE9DD]">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={`min-w-0 ${idx === 0 || idx === 6 ? 'text-[#B5653B]' : ''}`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Full-Month Calendar Grid (min-w-0 cells guarantee zero horizontal overflow at 360px) */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const dayVisits = visitsByDate.get(cell.dateStr) ?? [];
            const dominantLight = getDominantTrafficLight(dayVisits);
            const meta = dominantLight ? TRAFFIC_LIGHT_META[dominantLight] : null;
            const isToday = cell.dateStr === todayDate;
            const isSelectedEmpty = selectedEmptyDate === cell.dateStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => handleDayClick(cell.dateStr)}
                aria-label={`${cell.dateStr}${
                  dayVisits.length > 0
                    ? `，${dayVisits.length} 筆門診（${meta?.label}）`
                    : '，無門診行程'
                }`}
                className={`relative min-w-0 overflow-hidden ${
                  elderMode ? 'min-h-[48px]' : 'min-h-[44px] sm:min-h-[58px]'
                } rounded-lg border px-0.5 py-1 sm:p-1 flex flex-col items-center justify-between transition-all active:scale-[0.97] ${
                  meta
                    ? `${meta.cellBgClass} hover:brightness-95 shadow-[0_1px_2px_rgba(36,49,60,0.05)]`
                    : isSelectedEmpty
                      ? 'border-[#4A6B82] bg-[#EDF3F7]'
                      : cell.inCurrentMonth
                        ? 'border-[#EFE9DD] bg-[#FFFEFC] hover:bg-[#FAF7F2]'
                        : 'border-transparent bg-[#F7F4EE]/55 text-[#9BA5AE]'
                } ${isToday ? 'ring-2 ring-[#4A6B82] ring-offset-1' : ''}`}
              >
                <div className="w-full flex items-center justify-between leading-none px-0.5">
                  <span
                    className={`font-mono text-[12px] sm:text-xs font-extrabold tabular-nums ${
                      meta
                        ? meta.cellTextClass
                        : cell.inCurrentMonth
                          ? 'text-[#24313C]'
                          : 'text-[#9BA5AE]'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  {isToday && (
                    <span className="text-[9px] font-extrabold text-[#4A6B82] shrink-0">
                      今
                    </span>
                  )}
                </div>

                {dayVisits.length > 0 && meta ? (
                  <div className="w-full flex flex-col items-center gap-0.5 min-w-0">
                    <div className="flex items-center justify-center gap-0.5">
                      {dayVisits.slice(0, 3).map((v) => {
                        const l = getVisitTrafficLight(v);
                        return (
                          <span
                            key={v.visitId}
                            className={`h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full ${TRAFFIC_LIGHT_META[l].dotClass}`}
                          />
                        );
                      })}
                    </div>
                    <span
                      className={`w-full truncate text-center text-[9px] sm:text-[10px] font-bold leading-none ${meta.cellTextClass}`}
                    >
                      {dayVisits.length > 1
                        ? `${dayVisits.length}筆`
                        : dayVisits[0].department}
                    </span>
                  </div>
                ) : (
                  <span className="h-2" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {/* Empty Date Quick Schedule Prompt */}
        {selectedEmptyDate && (
          <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#4A5763] break-words whitespace-normal leading-relaxed">
              <span className="font-mono font-bold text-[#24313C]">
                {selectedEmptyDate.replaceAll('-', '/')}
              </span>{' '}
              目前沒有排定門診行程
            </p>
            <button
              type="button"
              onClick={() => onOpenNewScheduleForDate(selectedEmptyDate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C542F] text-white px-4 min-h-[44px] text-sm font-bold break-words whitespace-normal"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>新增此日看診</span>
            </button>
          </div>
        )}
      </AccessibleCard>

      {/* 明日看診 24h 提醒 */}
      <Visit24hReminderBanner
        visits={careeVisits}
        todayDate={todayDate}
        onOpenVisit={(_careeId, visitId, subTab) => {
          const matched = careeVisits.find((v) => v.visitId === visitId);
          if (matched) onSelectVisitFromCalendar(matched, subTab);
        }}
      />

      {/* Current Month Visits Summary List */}
      <AccessibleCard className="p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-extrabold text-[#24313C] break-words whitespace-normal">
            {viewYear} 年 {pad2(viewMonth)} 月門診清單
          </h3>
          <span className="text-sm font-semibold text-[#6A7682] tabular-nums">
            共 {monthVisits.length} 筆
          </span>
        </div>

        {monthVisits.length === 0 ? (
          <p className="text-sm text-[#6A7682] py-1 leading-relaxed break-words whitespace-normal">
            本月尚無門診排程，可切換上下月或點選上方「新增看診」。
          </p>
        ) : (
          <div className="divide-y divide-[#EFE9DD]">
            {monthVisits.map((v) => {
              const light = getVisitTrafficLight(v);
              const meta = TRAFFIC_LIGHT_META[light];
              return (
                <button
                  key={v.visitId}
                  type="button"
                  onClick={() => onSelectVisitFromCalendar(v, meta.defaultSubTab)}
                  className="w-full min-h-[56px] text-left py-3 first:pt-2 last:pb-2 flex items-center justify-between gap-3 hover:bg-[#FAF7F2] rounded-xl px-2.5 -mx-2.5 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm">
                      <span className="font-mono font-extrabold text-[#2B4354] tabular-nums">
                        {v.scheduledDate.replaceAll('-', '/')}
                      </span>
                      <span className="text-[#5B6874]">
                        {formatTimeSlotLabel(v.timeSlot)}
                      </span>
                      <span aria-hidden="true" className="text-[#C9BFA9]">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${meta.cellTextClass}`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                        />
                        <span>{meta.shortLabel}</span>
                      </span>
                    </div>
                    <p className="font-bold text-base text-[#24313C] break-words whitespace-normal leading-relaxed">
                      {v.hospitalName} {v.department}
                    </p>
                    <p className="text-sm text-[#5B6874] break-words whitespace-normal leading-relaxed">
                      陪診：{v.assignedCompanionName} · 點選進入「
                      {meta.defaultSubTabLabel}」
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#75828E] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </AccessibleCard>
    </div>
  );
}
