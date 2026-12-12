'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Check,
  Copy,
  KeyRound,
  ShieldCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import { calculateAgeFromBirthDate } from '@/lib/nhi-calculator';
import { isSelfCareeProfile } from '@/lib/custom-user-sandbox';
import type { Caree, CaregiverMember } from '@/lib/types';

interface CareeManagementSheetProps {
  open: boolean;
  caree: Caree | null;
  todayDate?: string;
  currentUser: CaregiverMember;
  allCaregivers: CaregiverMember[];
  elderMode: boolean;
  onClose: () => void;
  onUnlinkCaree: (careeId: string) => void;
}

export default function CareeManagementSheet({
  open,
  caree,
  todayDate,
  currentUser,
  allCaregivers,
  elderMode,
  onClose,
  onUnlinkCaree,
}: CareeManagementSheetProps) {
  const [copied, setCopied] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  if (!caree) return null;

  const isSelfAccount = isSelfCareeProfile(caree, currentUser);
  const authorizedMembers = caree.authorizedUserIds.map((uid) => {
    const found = allCaregivers.find((m) => m.userId === uid);
    return {
      userId: uid,
      displayName: found?.displayName ?? uid,
      relationLabel: found?.relationLabel ?? '家庭協作成員',
    };
  });
  const otherMembers = authorizedMembers.filter(
    (m) => m.userId !== currentUser.userId
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(caree.careeLinkCode);
    } catch {
      // Clipboard fallback ignored in restricted iframe
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleClose = () => {
    setConfirmingCancel(false);
    onClose();
  };

  const age = calculateAgeFromBirthDate(
    caree.generalDemographics.birthDate,
    caree.generalDemographics.birthYear,
    todayDate
  );
  const isSenior = age >= 65;
  const birthDisplay = (
    caree.generalDemographics.birthDate || `${caree.generalDemographics.birthYear}`
  ).replaceAll('-', '/');

  return (
    <AccessibleBottomSheet
      open={open}
      title={`管理被照護者：${caree.nickname}`}
      subtitle={`${caree.displayName} · 生日 ${birthDisplay}（實歲 ${age} 歲${
        isSenior ? ' · 長者註記' : ''
      }）· 居住地址：${
        caree.generalDemographics.address || caree.generalDemographics.district
      }`}
      onClose={handleClose}
    >
      <div className="space-y-4">
        {/* 1. 家庭照護邀請碼（長者／兒童防重複建檔串連機制） */}
        <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/75 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-sm font-extrabold text-[#2B4354] flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-[#4A6B82]" />
                <span>專屬家庭照護邀請碼</span>
              </p>
              <p className="text-xs text-[#4A5763] leading-relaxed">
                其他家人加入時輸入此邀請碼，系統即可確認為同一位被照護者並直接共用歷史紀錄，避免重複建檔。
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] px-3.5 py-2.5">
            <span className="font-mono text-base font-extrabold tracking-wider text-[#24313C] tabular-nums">
              {caree.careeLinkCode}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A6B82] hover:bg-[#3A566A] text-white px-3 min-h-[38px] text-xs font-bold shrink-0 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>已複製</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>複製邀請碼</span>
                </>
              )}
            </button>
          </div>

          {caree.type === 'CHILD' ? (
            <div className="rounded-xl border border-[#E5D3A3] bg-[#FBF5E4] p-3 text-xs text-[#5E4314] flex items-start gap-2 leading-relaxed">
              <Baby className="h-4 w-4 text-[#8A6520] shrink-0 mt-0.5" />
              <span>
                <strong className="font-extrabold">兒童無個人手機驗證機制：</strong>
                由法定代理人（
                {caree.legalGuardianConsent?.guardianName ?? '原建檔家長'}
                ）管理此邀請碼與核准其他家人（如另一半、祖父母）的串連申請，確保跨代照護共用同一份看診與過敏檔案。
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-[#D9E4EC] bg-[#FFFEFC]/80 p-3 text-xs text-[#344E61] flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="h-4 w-4 text-[#4A6B82] shrink-0 mt-0.5" />
              <span>
                <strong className="font-extrabold">長者跨家人歸戶保護：</strong>
                邀請碼不含身分證字號等敏感個資；若其他家人於「新增成員」輸入相同姓名與出生年，系統也會自動辨識並引導以邀請碼或核准方式串連回同一位長者。
              </span>
            </div>
          )}
        </div>

        {/* 2. 目前共同照護的家庭成員 */}
        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFEFC] p-4 space-y-2.5">
          <p className="text-xs font-extrabold text-[#24313C] flex items-center gap-1.5">
            <Users className="h-4 w-4 text-[#B5653B]" />
            <span>目前可檢視此檔案的家人（共 {authorizedMembers.length} 位）</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {authorizedMembers.map((m) => (
              <span
                key={m.userId}
                className={`rounded-xl px-2.5 py-1 text-xs font-bold border ${
                  m.userId === currentUser.userId
                    ? 'border-[#4A6B82] bg-[#EDF3F7] text-[#2B4354]'
                    : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#3C4A56]'
                }`}
              >
                {m.displayName}
                {m.userId === currentUser.userId ? '（您）' : ''}
              </span>
            ))}
          </div>
        </div>

        {/* 3. 取消被照護者（退出照護協作） */}
        {isSelfAccount ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 text-xs text-[#5B6874] leading-relaxed">
            您目前以「{caree.nickname} 本人」身分登入，無法取消自己的主健康檔案。
          </div>
        ) : !confirmingCancel ? (
          <div className="rounded-2xl border border-[#E7BEBE] bg-[#FDF2F2]/70 p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-[#7A2828] flex items-center gap-1.5">
                <UserMinus className="h-4 w-4 text-[#A13D3D]" />
                <span>取消追蹤此被照護者</span>
              </p>
              <p className="text-xs text-[#7A2828]/90 leading-relaxed">
                若您不再需要協助照顧「{caree.nickname}」，可取消追蹤並從您的照護清單中移除。
              </p>
            </div>
            <AccessibleButton
              type="button"
              variant="secondary"
              fullWidth
              elderMode={elderMode}
              onClick={() => setConfirmingCancel(true)}
              className="border-[#E7BEBE] text-[#7A2828] hover:bg-[#FCE6E6]"
            >
              <UserMinus className="h-4 w-4" />
              <span>取消被照護者「{caree.nickname}」</span>
            </AccessibleButton>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-[#C86464] bg-[#FDF2F2] p-4 space-y-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-[#A13D3D] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-sm font-extrabold text-[#7A2828]">
                  確認要取消被照護者「{caree.nickname}」嗎？
                </p>
                <p className="text-xs font-bold text-[#7A2828] leading-relaxed">
                  一旦取消，您將無法再看到「{caree.nickname}（{caree.displayName}）」先前紀錄的所有日常身體感受、看診摘要、醫師提問與慢箋排程資料。
                </p>
                <p className="text-xs text-[#7A2828]/90 leading-relaxed">
                  {otherMembers.length > 0
                    ? `• 此操作為退出協作（解除綁定），其他 ${otherMembers.length} 位家人（${otherMembers
                        .slice(0, 3)
                        .map((m) => m.displayName)
                        .join('、')}${
                        otherMembers.length > 3 ? ' 等' : ''
                      }）的歷史紀錄不受影響。\n• 日後若需重新納入照護，只要輸入邀請碼（${caree.careeLinkCode}）或於新增成員輸入相同姓名與出生年，即可串連恢復同一份檔案。`
                    : `• 您是目前唯一追蹤此檔案的成員；取消後您的畫面將不再顯示任何歷史資料，但系統會安全封存檔案以免誤刪，日後以相同姓名＋出生年或邀請碼（${caree.careeLinkCode}）重新串連即可恢復。`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <AccessibleButton
                type="button"
                variant="secondary"
                elderMode={elderMode}
                onClick={() => setConfirmingCancel(false)}
              >
                保留不取消
              </AccessibleButton>
              <button
                type="button"
                onClick={() => {
                  onUnlinkCaree(caree.careeId);
                  setConfirmingCancel(false);
                  onClose();
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#A13D3D] hover:bg-[#8A3030] text-white font-extrabold px-4 transition-colors active:scale-[0.98] ${
                  elderMode ? 'min-h-[56px] text-base' : 'min-h-[48px] text-sm'
                }`}
              >
                <UserMinus className="h-4 w-4" />
                <span>確認取消</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AccessibleBottomSheet>
  );
}
