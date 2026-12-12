'use client';

import React, { useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import {
  AccessibleAlert,
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import {
  calculateNhiRefillPeriods,
  createEntityId,
  getTodayDateStr,
} from '@/lib/nhi-calculator';
import {
  AI_DISCLAIMER,
  type Caree,
  type CaregiverMember,
  type Prescription,
  type RefillPeriod,
} from '@/lib/types';

interface AddPrescriptionModalProps {
  open: boolean;
  activeCaree: Caree;
  currentUser: CaregiverMember;
  todayDate: string;
  elderMode: boolean;
  onClose: () => void;
  onAddPrescription: (rx: Prescription) => void;
}

export default function AddPrescriptionModal({
  open,
  activeCaree,
  currentUser,
  todayDate,
  elderMode,
  onClose,
  onAddPrescription,
}: AddPrescriptionModalProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const [title, setTitle] = useState('');
  const [hospital, setHospital] = useState('');
  const [issueDate, setIssueDate] = useState(effectiveToday);
  const [daysSupply, setDaysSupply] = useState(28);
  const [totalRefills, setTotalRefills] = useState<1 | 2 | 3>(3);
  const [firstCollected, setFirstCollected] = useState(true);
  const [customPeriods, setCustomPeriods] = useState<RefillPeriod[]>(() =>
    calculateNhiRefillPeriods(
      effectiveToday,
      28,
      3,
      true,
      `${currentUser.displayName}（開立當日領取）`,
      effectiveToday
    )
  );
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);

  const recalcPeriods = (
    nextIssue: string,
    nextDays: number,
    nextTotal: 1 | 2 | 3,
    nextFirstCollected: boolean
  ) => {
    setCustomPeriods(
      calculateNhiRefillPeriods(
        nextIssue,
        nextDays,
        nextTotal,
        nextFirstCollected,
        `${currentUser.displayName}（開立當日領取）`,
        effectiveToday
      )
    );
  };

  const handleOcrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrNotice(null);
    setOcrLoading(true);

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const resStr = typeof reader.result === 'string' ? reader.result : '';
        const base64 = resStr.includes(',') ? resStr.split(',')[1] : resStr;
        const res = await fetch('/api/v1/prescriptions/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type || 'image/jpeg',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '單據辨識失敗');

        const ex = data.extracted;
        const nextDate = ex.issueDate || issueDate;
        const nextDays = ex.daysSupplyPerRefill || 28;
        const nextTotal = ([1, 2, 3].includes(ex.totalRefills)
          ? ex.totalRefills
          : 3) as 1 | 2 | 3;

        setTitle(ex.title || '');
        setHospital(ex.hospitalOrClinic || '');
        setIssueDate(nextDate);
        setDaysSupply(nextDays);
        setTotalRefills(nextTotal);
        recalcPeriods(nextDate, nextDays, nextTotal, firstCollected);
        setOcrNotice(
          `已完成單據辨識並依健保規則自動推算可領藥區間。${AI_DISCLAIMER}`
        );
      } catch (err) {
        setOcrNotice(
          err instanceof Error ? err.message : '單據辨識失敗，請改以手動填寫。'
        );
      } finally {
        setOcrLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateRx = (e: React.FormEvent) => {
    e.preventDefault();
    const newRx: Prescription = {
      prescriptionId: createEntityId('rx'),
      careeId: activeCaree.careeId,
      title: title.trim() || '慢性病連續處方箋領藥排程',
      hospitalOrClinic: hospital.trim() || '原開立醫療院所',
      issueDate,
      daysSupplyPerRefill: daysSupply,
      totalRefills,
      isChronicContinuous: totalRefills > 1,
      refills: customPeriods,
      selectedPharmacyId: null,
    };
    onAddPrescription(newRx);
    setTitle('');
    setHospital('');
    setOcrNotice(null);
    onClose();
  };

  return (
    <AccessibleBottomSheet
      open={open}
      title={`新增 ${activeCaree.nickname} 的慢箋／領藥排程`}
      subtitle="支援拍照 OCR 自動辨識，或依健保公式自動推算可領藥起訖日"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-[#24313C] break-words whitespace-normal">
              拍攝處方箋自動帶入（OCR）
            </p>
            <p className="text-xs sm:text-sm text-[#4A5763] break-words whitespace-normal">
              支援自動辨識民國年轉換與給藥天數
            </p>
          </div>
          <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#4A6B82]/30 bg-[#FFFEFC] px-4 min-h-[46px] text-sm font-bold text-[#344E61] hover:bg-[#F7F4EE] cursor-pointer w-full sm:w-auto shrink-0">
            {ocrLoading ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Camera className="h-4 w-4 text-[#4A6B82] shrink-0" />
            )}
            <span>{ocrLoading ? '辨識中...' : '上傳單據照片'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={handleOcrUpload}
              disabled={ocrLoading}
              className="hidden"
            />
          </label>
        </div>

        {ocrNotice && (
          <AccessibleAlert tone="mist" onDismiss={() => setOcrNotice(null)}>
            {ocrNotice}
          </AccessibleAlert>
        )}

        <form onSubmit={handleCreateRx} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-[#3C4A56]">
                處方或追蹤名稱
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例：高血壓慢性病連續處方箋"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-[#3C4A56]">
                開立醫療院所
              </label>
              <input
                type="text"
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                placeholder="例：台大醫院 心臟內科"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-[#3C4A56]">開立日期</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => {
                  setIssueDate(e.target.value);
                  recalcPeriods(
                    e.target.value,
                    daysSupply,
                    totalRefills,
                    firstCollected
                  );
                }}
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[48px] text-sm font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-[#3C4A56]">每次天數</label>
              <input
                type="number"
                min={7}
                max={90}
                value={daysSupply}
                onChange={(e) => {
                  const val = Number(e.target.value) || 28;
                  setDaysSupply(val);
                  recalcPeriods(issueDate, val, totalRefills, firstCollected);
                }}
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[48px] text-sm font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-[#3C4A56]">調劑次數</label>
              <select
                value={totalRefills}
                onChange={(e) => {
                  const val = Number(e.target.value) as 1 | 2 | 3;
                  setTotalRefills(val);
                  recalcPeriods(issueDate, daysSupply, val, firstCollected);
                }}
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[48px] text-sm"
              >
                <option value={3}>3 次（慢箋）</option>
                <option value={2}>2 次</option>
                <option value={1}>1 次</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-3 text-sm text-[#3C4A56] cursor-pointer py-1">
            <input
              type="checkbox"
              checked={firstCollected}
              onChange={(e) => {
                setFirstCollected(e.target.checked);
                recalcPeriods(issueDate, daysSupply, totalRefills, e.target.checked);
              }}
              className="h-5 w-5 rounded border-[#C9BFA9] text-[#4A6B82] shrink-0"
            />
            <span className="break-words whitespace-normal">
              第 1 次用藥已於開立當日在院所領取完成
            </span>
          </label>

          <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4]/65 p-4 space-y-3">
            <p className="text-xs sm:text-sm font-bold text-[#5E4314] break-words whitespace-normal">
              健保公式預設推算之可領藥起訖日（可手動覆寫）
            </p>
            <div className="space-y-3">
              {customPeriods.map((p, idx) => (
                <div
                  key={p.refillSequence}
                  className="flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-2 text-sm"
                >
                  <span className="sm:col-span-3 font-bold text-[#24313C]">
                    第 {p.refillSequence} 次
                  </span>
                  <div className="sm:col-span-9 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <input
                      type="date"
                      value={p.windowStartDate}
                      onChange={(e) =>
                        setCustomPeriods((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, windowStartDate: e.target.value }
                              : item
                          )
                        )
                      }
                      className="w-full min-w-0 rounded-xl border border-[#D9C693] bg-[#FFFEFC] px-2.5 min-h-[44px] font-mono text-xs sm:text-sm tabular-nums"
                    />
                    <span className="hidden sm:inline text-center text-[#7A5B21]">
                      ～
                    </span>
                    <input
                      type="date"
                      value={p.windowEndDate}
                      onChange={(e) =>
                        setCustomPeriods((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, windowEndDate: e.target.value }
                              : item
                          )
                        )
                      }
                      className="w-full min-w-0 rounded-xl border border-[#D9C693] bg-[#FFFEFC] px-2.5 min-h-[44px] font-mono text-xs sm:text-sm tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <AccessibleButton
              type="submit"
              variant="blue"
              elderMode={elderMode}
              className="flex-1"
            >
              建立排程並開啟提醒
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
      </div>
    </AccessibleBottomSheet>
  );
}
