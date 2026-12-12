'use client';

import React from 'react';
import { BellRing, Calendar, ChevronRight, Pill } from 'lucide-react';
import {
  getRefillCountdownAlerts,
  getUpcoming24hVisits,
  getVisitTrafficLight,
  TRAFFIC_LIGHT_META,
} from '@/lib/calendar-utils';
import { formatTimeSlotLabel } from '@/lib/nhi-calculator';
import type {
  Caree,
  ClinicSubTab,
  Prescription,
  VisitSchedule,
} from '@/lib/types';

interface Visit24hReminderBannerProps {
  visits: VisitSchedule[];
  careeMap?: Map<string, Caree>;
  todayDate: string;
  onOpenVisit: (careeId: string, visitId: string, subTab: ClinicSubTab) => void;
}

/**
 * 單一職責元件：「明日看診 24h 提醒」與「今日看診提醒」
 * 專用於「家庭照護月曆（首頁）」與「門診照護月曆」頂端，不在診前準備／看診當日重複干擾。
 */
export function Visit24hReminderBanner({
  visits,
  careeMap,
  todayDate,
  onOpenVisit,
}: Visit24hReminderBannerProps) {
  const alerts = getUpcoming24hVisits(visits, todayDate);
  if (alerts.length === 0) return null;

  return (
    <div className="space-y-1.5" aria-label="明日與今日看診提醒">
      {alerts.map(({ visit, daysUntil }) => {
        const caree = careeMap?.get(visit.careeId);
        const light = getVisitTrafficLight(visit);
        const meta = TRAFFIC_LIGHT_META[light];
        const isToday = daysUntil === 0;

        return (
          <button
            key={`remind-24h-${visit.visitId}`}
            type="button"
            onClick={() =>
              onOpenVisit(visit.careeId, visit.visitId, meta.defaultSubTab)
            }
            className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all hover:brightness-[0.98] ${
              isToday
                ? 'border-[#DFB297] bg-[#FBF1EB] text-[#6E391E]'
                : 'border-[#E0C78B] bg-[#FBF5E4] text-[#5E4314]'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <Calendar
                className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                  isToday ? 'text-[#B5653B]' : 'text-[#8A6520]'
                }`}
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-xs font-extrabold leading-snug">
                  {isToday ? '今日看診提醒' : '明日看診 24h 提醒'}：
                  {caree ? `${caree.nickname} · ` : ''}
                  {visit.hospitalName} {visit.department}（
                  {formatTimeSlotLabel(visit.timeSlot)}）
                </p>
                <p className="text-[11px] opacity-90 leading-snug">
                  陪診人：{visit.assignedCompanionName}｜
                  {visit.status === 'READY_FOR_VISIT'
                    ? '已完成診前準備，點擊進入「看診當日」對照提問與錄音。'
                    : '點擊進入「診前準備」或跳過直接進入看診當日。'}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 opacity-75" />
          </button>
        );
      })}
    </div>
  );
}

interface RefillCountdownBannerProps {
  prescriptions: Prescription[];
  careeMap?: Map<string, Caree>;
  todayDate: string;
  onSelectPrescription?: (careeId: string) => void;
}

/**
 * 單一職責元件：慢箋領藥倒數 3 天提醒
 * - 淺橘（慢箋已預約）距開放領藥剩 1～3 天時發提醒
 * - 深橘（慢箋可領）距領藥截止剩 0～3 天時發提醒
 */
export function RefillCountdownBanner({
  prescriptions,
  careeMap,
  todayDate,
  onSelectPrescription,
}: RefillCountdownBannerProps) {
  const alerts = getRefillCountdownAlerts(prescriptions, todayDate);
  if (alerts.length === 0) return null;

  return (
    <div className="space-y-1.5" aria-label="慢箋領藥前三天系統自動提醒">
      {alerts.map(({ prescription, period, state, message }) => {
        const caree = careeMap?.get(prescription.careeId);
        const isDeadline = state === 'available';

        const content = (
          <div className="flex items-start gap-2 min-w-0">
            {isDeadline ? (
              <BellRing className="h-3.5 w-3.5 text-[#B85316] shrink-0 mt-0.5" />
            ) : (
              <Pill className="h-3.5 w-3.5 text-[#B5653B] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] sm:text-xs font-extrabold leading-snug">
                前三天系統自動提醒：{caree ? `${caree.nickname} · ` : ''}
                {prescription.title}
              </p>
              <p className="text-[11px] opacity-90 leading-snug">{message}</p>
            </div>
          </div>
        );

        if (onSelectPrescription) {
          return (
            <button
              key={`rx-countdown-${prescription.prescriptionId}-${period.refillSequence}`}
              type="button"
              onClick={() => onSelectPrescription(prescription.careeId)}
              className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all hover:brightness-[0.98] ${
                isDeadline
                  ? 'border-[#E08A4E] bg-[#FBE4D2] text-[#7D3408]'
                  : 'border-[#F3B680] bg-[#FEF4EA] text-[#8C4510]'
              }`}
            >
              {content}
              <ChevronRight className="h-4 w-4 shrink-0 opacity-75" />
            </button>
          );
        }

        return (
          <div
            key={`rx-countdown-${prescription.prescriptionId}-${period.refillSequence}`}
            className={`w-full rounded-xl border px-3 py-2 ${
              isDeadline
                ? 'border-[#E08A4E] bg-[#FBE4D2] text-[#7D3408]'
                : 'border-[#F3B680] bg-[#FEF4EA] text-[#8C4510]'
            }`}
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
