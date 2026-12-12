'use client';

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import {
  createEntityId,
  detectScheduleWarnings,
} from '@/lib/nhi-calculator';
import { DEFAULT_GUIDED_PROMPTS } from '@/lib/seed-data';
import type { Caree, CaregiverMember, VisitSchedule } from '@/lib/types';

interface AddVisitScheduleModalProps {
  open: boolean;
  initialDate: string;
  activeCaree: Caree;
  currentUser: CaregiverMember;
  caregivers: CaregiverMember[];
  allVisits: VisitSchedule[];
  todayDate: string;
  elderMode: boolean;
  onClose: () => void;
  onCreateVisit: (visit: VisitSchedule) => void;
}

/**
 * 單一職責元件：新增看診排程表單（供「首頁月曆」與「門診照護月曆」共用）
 * 存檔完成後直接關閉並回到原本的月曆主畫面，不強迫跳入「診前準備」。
 */
export default function AddVisitScheduleModal({
  open,
  initialDate,
  activeCaree,
  currentUser,
  caregivers,
  allVisits,
  todayDate,
  elderMode,
  onClose,
  onCreateVisit,
}: AddVisitScheduleModalProps) {
  const [schedDate, setSchedDate] = useState(initialDate);
  const [schedSlot, setSchedSlot] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>(
    'MORNING'
  );
  const [schedHospital, setSchedHospital] = useState('台大醫院');
  const [schedDept, setSchedDept] = useState(
    activeCaree.type === 'CHILD' ? '小兒科' : '心臟內科'
  );
  const [schedCompanionId, setSchedCompanionId] = useState(
    currentUser.linkedCareeId !== activeCaree.careeId
      ? currentUser.userId
      : caregivers[0]?.userId ?? currentUser.userId
  );
  const [scheduleWarnings, setScheduleWarnings] = useState<
    Array<'PAST_DATE_SELECTED' | 'SCHEDULE_CONFLICT_DETECTED'>
  >([]);
  const [confirmOverrideWarning, setConfirmOverrideWarning] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const warnings = detectScheduleWarnings(
      schedDate,
      schedSlot,
      activeCaree.careeId,
      schedCompanionId,
      allVisits,
      undefined,
      todayDate
    );

    if (warnings.length > 0 && !confirmOverrideWarning) {
      setScheduleWarnings(warnings);
      return;
    }

    const companion = caregivers.find((c) => c.userId === schedCompanionId);
    const newVisit: VisitSchedule = {
      visitId: createEntityId('visit'),
      careeId: activeCaree.careeId,
      scheduledDate: schedDate,
      timeSlot: schedSlot,
      hospitalName: schedHospital.trim() || '預約門診院所',
      department: schedDept.trim() || '一般門診',
      assignedCompanionUserId: companion?.userId ?? currentUser.userId,
      assignedCompanionName: companion?.displayName ?? currentUser.displayName,
      reminder24hScheduled: true,
      status: 'SCHEDULED',
      guidedPrompts: DEFAULT_GUIDED_PROMPTS.map((p) => ({ ...p })),
      preVisitChecklist: {
        patientConditionSuitableToGo: false,
        healthCardAndDocumentsReady: false,
        medicationListAndReportsReady: false,
      },
      doctorQuestions: [],
      refinementHistory: [],
      preVisitConfirmedAt: null,
      postVisitSummary: null,
    };

    onCreateVisit(newVisit);
    setScheduleWarnings([]);
    setConfirmOverrideWarning(false);
    onClose();
  };

  return (
    <AccessibleBottomSheet
      open={open}
      title={`新增 ${activeCaree.nickname} 的看診行程`}
      subtitle="存檔後將回到月曆主畫面，並自動排程明日看診 24h 提醒"
      onClose={onClose}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#3C4A56]">看診日期</label>
            <input
              type="date"
              required
              value={schedDate}
              onChange={(e) => {
                setSchedDate(e.target.value);
                setScheduleWarnings([]);
                setConfirmOverrideWarning(false);
              }}
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-[15px] font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#3C4A56]">看診時段</label>
            <select
              value={schedSlot}
              onChange={(e) => {
                setSchedSlot(e.target.value as 'MORNING' | 'AFTERNOON' | 'EVENING');
                setScheduleWarnings([]);
                setConfirmOverrideWarning(false);
              }}
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-[15px]"
            >
              <option value="MORNING">上午診</option>
              <option value="AFTERNOON">下午診</option>
              <option value="EVENING">夜間診</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#3C4A56]">
              醫院／診所（選填）
            </label>
            <input
              type="text"
              value={schedHospital}
              onChange={(e) => setSchedHospital(e.target.value)}
              placeholder="例：台大醫院"
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-[15px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#3C4A56]">科別（選填）</label>
            <input
              type="text"
              value={schedDept}
              onChange={(e) => setSchedDept(e.target.value)}
              placeholder="例：心臟內科"
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-[15px]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-bold text-[#3C4A56]">指定陪診人</label>
          <select
            value={schedCompanionId}
            onChange={(e) => {
              setSchedCompanionId(e.target.value);
              setScheduleWarnings([]);
              setConfirmOverrideWarning(false);
            }}
            className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-[15px]"
          >
            {caregivers
              .filter(
                (c) =>
                  c.role !== 'PHARMACY_PARTNER' &&
                  (c.role !== 'SELF_CAREE' ||
                    (c.userId === currentUser.userId &&
                      c.linkedCareeId !== activeCaree.careeId))
              )
              .map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.displayName}（{c.relationLabel}）
                </option>
              ))}
          </select>
        </div>

        {scheduleWarnings.length > 0 && (
          <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4] p-4 space-y-2.5 text-xs text-[#5E4314]">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-[#8A6520]" />
              <span>排程時間異常提醒</span>
            </p>
            <ul className="list-disc pl-5 space-y-1">
              {scheduleWarnings.includes('PAST_DATE_SELECTED') && (
                <li>所選看診日期早於今日，請確認是否為補登過往看診紀錄。</li>
              )}
              {scheduleWarnings.includes('SCHEDULE_CONFLICT_DETECTED') && (
                <li>
                  同一時段已有相重疊的家庭看診行程（同位就醫者或陪診人衝堂），建議協調其他家人輪流陪診。
                </li>
              )}
            </ul>
            <label className="flex items-center gap-2.5 pt-1 cursor-pointer font-bold">
              <input
                type="checkbox"
                checked={confirmOverrideWarning}
                onChange={(e) => setConfirmOverrideWarning(e.target.checked)}
                className="h-5 w-5 rounded border-[#C9B37E] text-[#4A6B82]"
              />
              <span>已確認上述提醒，仍要建立此筆看診行程</span>
            </label>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <AccessibleButton
            type="submit"
            variant="blue"
            elderMode={elderMode}
            className="flex-1"
          >
            儲存看診行程
          </AccessibleButton>
          <AccessibleButton
            type="button"
            variant="secondary"
            elderMode={elderMode}
            onClick={onClose}
          >
            取消
          </AccessibleButton>
        </div>
      </form>
    </AccessibleBottomSheet>
  );
}
