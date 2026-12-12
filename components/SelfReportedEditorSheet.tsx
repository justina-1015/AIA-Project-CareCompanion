'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileHeart, ShieldCheck } from 'lucide-react';
import {
  AccessibleAlert,
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import { isSelfCareeProfile } from '@/lib/custom-user-sandbox';
import type {
  Caree,
  CaregiverMember,
  ProfileManagementMode,
  SelfReportedContent,
} from '@/lib/types';

interface SelfReportedEditorSheetProps {
  open: boolean;
  onClose: () => void;
  caree: Caree;
  currentUser: CaregiverMember;
  elderMode: boolean;
  onSaveSelfReported: (
    careeId: string,
    content: SelfReportedContent,
    sendForConfirmation: boolean
  ) => void;
  onChangeManagementMode: (careeId: string, mode: ProfileManagementMode) => void;
}

export default function SelfReportedEditorSheet({
  open,
  onClose,
  caree,
  currentUser,
  elderMode,
  onSaveSelfReported,
  onChangeManagementMode,
}: SelfReportedEditorSheetProps) {
  const profile = caree.selfReportedProfile;
  const source = profile.pendingDraft ?? {
    medicalHistory: profile.medicalHistory,
    drugAllergies: profile.drugAllergies,
    foodAllergies: profile.foodAllergies,
  };

  const [medHistory, setMedHistory] = useState(source.medicalHistory ?? '');
  const [drugAllergies, setDrugAllergies] = useState(source.drugAllergies ?? '');
  const [foodAllergies, setFoodAllergies] = useState(source.foodAllergies ?? '');

  const isActingAsSelf = isSelfCareeProfile(caree, currentUser);

  const needsSelfConfirm =
    !isActingAsSelf &&
    caree.type !== 'CHILD' &&
    profile.managementMode === 'SELF_CONFIRM_REQUIRED';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSelfReported(
      caree.careeId,
      {
        medicalHistory: medHistory.trim() || null,
        drugAllergies: drugAllergies.trim() || null,
        foodAllergies: foodAllergies.trim() || null,
      },
      needsSelfConfirm
    );
    onClose();
  };

  return (
    <AccessibleBottomSheet
      open={open}
      title={`編輯自述病史與過敏史（${caree.nickname}）`}
      subtitle="三項欄位皆為選填，留空亦可儲存；系統會於看診前自動帶入參考"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {profile.confirmationStatus === 'REVISION_REQUESTED' && (
          <AccessibleAlert
            tone="apricot"
            icon={<AlertTriangle className="h-5 w-5 text-[#B5653B]" />}
            title={`${caree.nickname}退回修改並請求調整`}
          >
            <p>
              本人回饋：
              <span className="font-bold">
                {profile.revisionNote || '請家屬協助再核對修改內容'}
              </span>
            </p>
            <p className="text-xs mt-1">
              調整並儲存後，待處理提醒將完成並自動歸檔至「家庭協作紀錄」。
            </p>
          </AccessibleAlert>
        )}

        {caree.type !== 'CHILD' && !isActingAsSelf && (
          <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/70 p-3.5 space-y-2">
            <p className="text-xs font-bold text-[#2B4354] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#4A6B82]" />
              <span>自述資料生效方式</span>
            </p>
            <div className="flex flex-col gap-2 text-xs text-[#3C4A56]">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="editorMgmtMode"
                  checked={profile.managementMode === 'SELF_CONFIRM_REQUIRED'}
                  onChange={() =>
                    onChangeManagementMode(caree.careeId, 'SELF_CONFIRM_REQUIRED')
                  }
                  className="mt-0.5"
                />
                <span>
                  須本人確認（修改後於「{caree.nickname}」主畫面跳出確認提醒，同意前保留原版）
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="editorMgmtMode"
                  checked={profile.managementMode === 'FULL_FAMILY_MANAGED'}
                  onChange={() =>
                    onChangeManagementMode(caree.careeId, 'FULL_FAMILY_MANAGED')
                  }
                  className="mt-0.5"
                />
                <span>全權家屬代管（免送本人確認，儲存後立即生效）</span>
              </label>
            </div>
          </div>
        )}

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#24313C] flex items-center gap-1.5">
              <FileHeart className="h-4 w-4 text-[#4A6B82]" />
              <span>1. 自述現況／過去病史（選填）</span>
            </label>
            <textarea
              rows={3}
              value={medHistory}
              onChange={(e) => setMedHistory(e.target.value)}
              placeholder="例：高血壓定期追蹤、曾有手術或住院史（可留空）"
              className="w-full rounded-2xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 py-2.5 text-sm text-[#24313C]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#7A2828]">
              2. 自述藥物過敏（選填）
            </label>
            <textarea
              rows={2}
              value={drugAllergies}
              onChange={(e) => setDrugAllergies(e.target.value)}
              placeholder="例：盤尼西林類抗生素曾引發紅疹（可留空）"
              className="w-full rounded-2xl border border-[#E7BEBE] bg-[#FDF9F9] px-3.5 py-2.5 text-sm text-[#24313C]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-[#5E4314]">
              3. 自述食物過敏（選填）
            </label>
            <textarea
              rows={2}
              value={foodAllergies}
              onChange={(e) => setFoodAllergies(e.target.value)}
              placeholder="例：帶殼海鮮、花生堅果（可留空）"
              className="w-full rounded-2xl border border-[#E5D3A3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#24313C]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <AccessibleButton
            type="submit"
            variant={needsSelfConfirm ? 'orange' : 'blue'}
            elderMode={elderMode}
            className="w-full sm:flex-1"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {needsSelfConfirm
                ? `儲存並送交${caree.nickname}本人確認`
                : '儲存並立即生效'}
            </span>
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
