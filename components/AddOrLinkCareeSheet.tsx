'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Baby,
  CheckCircle2,
  KeyRound,
  Link2,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import {
  calculateAgeFromBirthDate,
  getTodayDateStr,
} from '@/lib/nhi-calculator';
import { extractDistrictFromAddress } from '@/lib/calendar-utils';
import { isSelfCareeProfile } from '@/lib/custom-user-sandbox';
import {
  TAIPEI_DISTRICTS,
  type Caree,
  type CareeType,
  type CaregiverMember,
  type Gender,
  type ProfileManagementMode,
} from '@/lib/types';

interface AddOrLinkCareeSheetProps {
  open: boolean;
  initialMode?: 'create' | 'link';
  todayDate?: string;
  allCarees: Caree[];
  allCaregivers: CaregiverMember[];
  currentUser: CaregiverMember;
  elderMode: boolean;
  onClose: () => void;
  onCreateNewCaree: (input: {
    type: CareeType;
    isSelfProfile: boolean;
    isSeniorTagged: boolean;
    displayName: string;
    nickname: string;
    birthDate: string;
    birthYear: number;
    gender: Gender;
    district: string;
    address: string;
    managementMode: ProfileManagementMode;
    medicalHistory: string;
    drugAllergies: string;
    foodAllergies: string;
  }) => void;
  onLinkCareeByCode: (
    careeId: string,
    inviteCode: string
  ) => { ok: boolean; message: string };
  onRequestCareeLink: (careeId: string) => void;
  onSwitchToCaree: (careeId: string) => void;
}

function normalizeName(value: string): string {
  return value.replace(/\s+/g, '').trim();
}

function maskDisplayName(name: string): string {
  const clean = name.trim();
  if (clean.length <= 1) return clean;
  if (clean.length === 2) return `${clean[0]}＊`;
  return `${clean[0]}＊${clean[clean.length - 1]}`;
}

export default function AddOrLinkCareeSheet({
  open,
  initialMode = 'create',
  todayDate,
  allCarees,
  allCaregivers,
  currentUser,
  elderMode,
  onClose,
  onCreateNewCaree,
  onLinkCareeByCode,
  onRequestCareeLink,
  onSwitchToCaree,
}: AddOrLinkCareeSheetProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const [sheetTab, setSheetTab] = useState<'create' | 'link'>(initialMode);

  // Path A: Link via Invite Code
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [linkFeedback, setLinkFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  // Detect if current user already has their own「本人」health profile
  const existingSelfCaree =
    allCarees.find((c) => isSelfCareeProfile(c, currentUser)) ?? null;
  const selfNameDefault = (
    currentUser.realName || currentUser.displayName
  ).replace(/（本人）$/, '');

  // Path B: Create New Profile ('SELF' vs 'ADULT' vs 'CHILD' + full YYYY-MM-DD birthDate)
  const [selectedCategory, setSelectedCategory] = useState<
    'SELF' | 'ADULT' | 'CHILD'
  >(() => (existingSelfCaree ? 'ADULT' : 'SELF'));
  const [newDisplayName, setNewDisplayName] = useState(() =>
    existingSelfCaree ? '' : selfNameDefault
  );
  const [newNickname, setNewNickname] = useState(() =>
    existingSelfCaree ? '' : selfNameDefault
  );
  const [newBirthDate, setNewBirthDate] = useState(() =>
    existingSelfCaree ? '1958-06-15' : '1988-05-15'
  );
  const [newGender, setNewGender] = useState<Gender>('MALE');
  const [newAddress, setNewAddress] = useState('台北市大安區仁愛路四段 128 號');
  const detectedDistrict = extractDistrictFromAddress(newAddress, '台北市大安區');
  const [newManagementMode, setNewManagementMode] =
    useState<ProfileManagementMode>('SELF_CONFIRM_REQUIRED');
  const [newGuardianChecked, setNewGuardianChecked] = useState(false);
  const [newMedHistory, setNewMedHistory] = useState('');
  const [newDrugAllergy, setNewDrugAllergy] = useState('');
  const [newFoodAllergy, setNewFoodAllergy] = useState('');
  const [inlineCodeInput, setInlineCodeInput] = useState('');
  const [inlineLinkError, setInlineLinkError] = useState<string | null>(null);
  const [confirmDifferentPerson, setConfirmDifferentPerson] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Real-time chronological age computation against app open date / simulated date
  const parsedBirthYear =
    /^\d{4}-\d{2}-\d{2}$/.test(newBirthDate)
      ? Number(newBirthDate.slice(0, 4))
      : selectedCategory === 'CHILD'
        ? 2021
        : selectedCategory === 'SELF'
          ? 1988
          : 1958;
  const computedAge = calculateAgeFromBirthDate(
    newBirthDate,
    parsedBirthYear,
    effectiveToday
  );
  const autoIsSenior = computedAge >= 65;

  // Legal real name of current user for consent statement (e.g., 林進財, 陳秀英, 林雅婷)
  const legalSignerRealName = currentUser.realName || currentUser.displayName;

  // Live duplicate identity check (same normalized displayName + same birthDate or birthYear)
  const normalizedTypedName = normalizeName(newDisplayName);
  const duplicateCaree =
    normalizedTypedName.length >= 2 && parsedBirthYear >= 1910
      ? allCarees.find(
          (c) =>
            normalizeName(c.displayName) === normalizedTypedName &&
            (c.generalDemographics.birthDate === newBirthDate ||
              c.generalDemographics.birthYear === parsedBirthYear)
        ) ?? null
      : null;

  const alreadyHasDuplicate = Boolean(
    duplicateCaree && duplicateCaree.authorizedUserIds.includes(currentUser.userId)
  );
  const alreadyRequestedDuplicate = Boolean(
    duplicateCaree?.pendingLinkRequests?.some(
      (r) => r.requesterUserId === currentUser.userId
    )
  );

  // Invite code lookup for Path A
  const normalizedCode = inviteCodeInput.trim().toUpperCase();
  const codeMatchedCaree =
    normalizedCode.length >= 6
      ? allCarees.find((c) => c.careeLinkCode.toUpperCase() === normalizedCode) ??
        null
      : null;
  const alreadyHasCodeMatch = Boolean(
    codeMatchedCaree &&
      codeMatchedCaree.authorizedUserIds.includes(currentUser.userId)
  );

  const resetAndClose = () => {
    setCreateError(null);
    setLinkFeedback(null);
    setInlineLinkError(null);
    setConfirmDifferentPerson(false);
    setInlineCodeInput('');
    onClose();
  };

  const getMaintainerNames = (caree: Caree): string => {
    if (caree.authorizedUserIds.length === 0) {
      return '封存歷史檔案（可透過邀請碼找回）';
    }
    const names = caree.authorizedUserIds.slice(0, 3).map((uid) => {
      const m = allCaregivers.find((cg) => cg.userId === uid);
      return m?.displayName ?? uid;
    });
    return `目前由 ${names.join('、')}${
      caree.authorizedUserIds.length > 3 ? ' 等' : ''
    } 維護中`;
  };

  const handleConfirmLinkByCode = (
    careeId: string,
    code: string,
    inline = false
  ) => {
    const res = onLinkCareeByCode(careeId, code);
    if (!res.ok) {
      if (inline) {
        setInlineLinkError(res.message);
      } else {
        setLinkFeedback({ type: 'error', message: res.message });
      }
      return;
    }
    setInviteCodeInput('');
    setInlineCodeInput('');
    resetAndClose();
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (selectedCategory === 'SELF' && existingSelfCaree) {
      setCreateError('您已建立本人健康檔案，無法重複建立第二份本人檔案。');
      return;
    }

    if (!newDisplayName.trim() || !newNickname.trim()) {
      setCreateError('請輸入真實姓名與顯示稱呼。');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(newBirthDate)) {
      setCreateError('請選擇完整的出生年月日，以便系統準確計算年齡與長者註記。');
      return;
    }

    if (duplicateCaree && alreadyHasDuplicate) {
      setCreateError(
        `您目前已在「${duplicateCaree.nickname}」的照護名單中，無需重複建立檔案。`
      );
      return;
    }

    if (duplicateCaree && !confirmDifferentPerson) {
      setCreateError(
        '系統已偵測到相同姓名與出生年的既有家庭檔案！請優先使用上方「輸入邀請碼串連」或「送出串連核准申請」合併同一人紀錄。'
      );
      return;
    }

    if (selectedCategory === 'CHILD' && !newGuardianChecked) {
      setCreateError(
        '依據未成年人個資保護規範，建立兒童檔案前必須由法定代理人勾選授權同意。'
      );
      return;
    }

    if (!newAddress.trim()) {
      setCreateError('請輸入居住地址，以便系統自動比對鄰近合作藥局。');
      return;
    }

    const isSelfProfile = selectedCategory === 'SELF';
    const resolvedType: CareeType =
      selectedCategory === 'CHILD'
        ? computedAge >= 18
          ? autoIsSenior
            ? 'ELDERLY'
            : 'ADULT'
          : 'CHILD'
        : autoIsSenior
          ? 'ELDERLY'
          : 'ADULT';

    const trimmedAddress = newAddress.trim();
    const resolvedDistrict = extractDistrictFromAddress(
      trimmedAddress,
      '台北市大安區'
    );

    onCreateNewCaree({
      type: resolvedType,
      isSelfProfile,
      isSeniorTagged: autoIsSenior,
      displayName: newDisplayName.trim(),
      nickname: newNickname.trim(),
      birthDate: newBirthDate,
      birthYear: parsedBirthYear,
      gender: newGender,
      district: resolvedDistrict,
      address: trimmedAddress,
      managementMode: isSelfProfile
        ? 'SELF_CONFIRM_REQUIRED'
        : newManagementMode,
      medicalHistory: newMedHistory,
      drugAllergies: newDrugAllergy,
      foodAllergies: newFoodAllergy,
    });

    setNewDisplayName('');
    setNewNickname('');
    setNewAddress('台北市大安區仁愛路四段 128 號');
    setNewMedHistory('');
    setNewDrugAllergy('');
    setNewFoodAllergy('');
    setNewGuardianChecked(false);
    resetAndClose();
  };

  const unlinkedDemoCarees = allCarees.filter(
    (c) => !c.authorizedUserIds.includes(currentUser.userId)
  );

  return (
    <AccessibleBottomSheet
      open={open}
      title="新增或串連被照護者"
      subtitle="自動防重複建檔，並依出生年月日自動判斷滿 65 歲標記「長者」"
      onClose={resetAndClose}
    >
      <div className="space-y-4">
        {/* Top Mode Switcher: Create New vs Link Existing */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EAE2D5]">
          <button
            type="button"
            onClick={() => {
              setSheetTab('create');
              setCreateError(null);
            }}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
              sheetTab === 'create'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                : 'text-[#5B6874]'
            }`}
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>建立新檔案</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSheetTab('link');
              setLinkFeedback(null);
            }}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
              sheetTab === 'link'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                : 'text-[#5B6874]'
            }`}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>輸入邀請碼串連</span>
          </button>
        </div>

        {/* ================================================================ */}
        {/* TAB A: LINK EXISTING CAREE VIA FAMILY INVITE CODE                */}
        {/* ================================================================ */}
        {sheetTab === 'link' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/75 p-3.5 text-xs text-[#2B4354] space-y-1.5 leading-relaxed">
              <p className="font-extrabold flex items-center gap-1.5">
                <Link2 className="h-4 w-4 text-[#4A6B82]" />
                <span>適用情境：同一位成年人／長者或無手機兒童跨家人共用檔案</span>
              </p>
              <p>
                請向已建檔的家人（或兒童之法定代理人）取得「家庭照護邀請碼」，輸入後即可立即同步所有日常紀錄、看診摘要與慢箋，無需重複建檔，也不需兒童持有個人手機。
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#3C4A56]">
                輸入家庭照護邀請碼
              </label>
              <input
                type="text"
                value={inviteCodeInput}
                onChange={(e) => {
                  setInviteCodeInput(e.target.value.toUpperCase());
                  setLinkFeedback(null);
                }}
                placeholder="例：HJZ-1950-8821 或 HJZ-2021-3306"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] font-mono text-sm font-bold tracking-wider uppercase text-[#24313C]"
              />
            </div>

            {codeMatchedCaree ? (
              <div className="rounded-2xl border border-[#C9D8E3] bg-[#FFFEFC] p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#4A6B82] flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>已找到對應的家庭照護檔案</span>
                  </p>
                  <p className="text-base font-extrabold text-[#24313C]">
                    {maskDisplayName(codeMatchedCaree.displayName)}（
                    {codeMatchedCaree.nickname}）
                  </p>
                  <p className="text-xs text-[#5B6874]">
                    {(
                      codeMatchedCaree.generalDemographics.birthDate ||
                      `${codeMatchedCaree.generalDemographics.birthYear}`
                    ).replaceAll('-', '/')}{' '}
                    · {codeMatchedCaree.generalDemographics.district} ·{' '}
                    {codeMatchedCaree.type === 'CHILD'
                      ? `兒童（法定代理人：${
                          codeMatchedCaree.legalGuardianConsent?.guardianName ??
                          '家長'
                        }）`
                      : calculateAgeFromBirthDate(
                            codeMatchedCaree.generalDemographics.birthDate,
                            codeMatchedCaree.generalDemographics.birthYear,
                            effectiveToday
                          ) >= 65
                        ? '成年人（長者註記）'
                        : '成年人'}
                  </p>
                  <p className="text-[11px] text-[#6A7682]">
                    {getMaintainerNames(codeMatchedCaree)}
                  </p>
                </div>

                {alreadyHasCodeMatch ? (
                  <AccessibleButton
                    type="button"
                    variant="secondary"
                    fullWidth
                    elderMode={elderMode}
                    onClick={() => {
                      onSwitchToCaree(codeMatchedCaree.careeId);
                      resetAndClose();
                    }}
                  >
                    您已在此照護名單中，點此直接切換查看
                  </AccessibleButton>
                ) : (
                  <AccessibleButton
                    type="button"
                    variant="blue"
                    fullWidth
                    elderMode={elderMode}
                    onClick={() =>
                      handleConfirmLinkByCode(
                        codeMatchedCaree.careeId,
                        normalizedCode
                      )
                    }
                  >
                    <Link2 className="h-4 w-4" />
                    <span>確認串連並同步歷史紀錄</span>
                  </AccessibleButton>
                )}
              </div>
            ) : (
              normalizedCode.length >= 6 && (
                <p className="text-xs text-[#7A2828] bg-[#FDF2F2] border border-[#E7BEBE] rounded-xl p-3">
                  查無此家庭照護邀請碼，請向已建檔家人確認代碼是否輸入正確。
                </p>
              )
            )}

            {linkFeedback && (
              <p className="text-xs text-[#7A2828] bg-[#FDF2F2] border border-[#E7BEBE] rounded-xl p-3">
                {linkFeedback.message}
              </p>
            )}

            {unlinkedDemoCarees.length > 0 && (
              <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4]/80 p-3 space-y-2">
                <p className="text-[11px] font-bold text-[#5E4314]">
                  測試用快速帶入既有檔案邀請碼（方便驗證跨家人串連）：
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {unlinkedDemoCarees.slice(0, 4).map((c) => (
                    <button
                      key={c.careeId}
                      type="button"
                      onClick={() => setInviteCodeInput(c.careeLinkCode)}
                      className="rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-2.5 py-1.5 text-[11px] font-bold text-[#5E4314] hover:bg-[#FAF0D7]"
                    >
                      {c.nickname}（
                      {c.type === 'CHILD'
                        ? '兒童'
                        : c.isSeniorTagged
                          ? '長者'
                          : '成年人'}
                      ）· <span className="font-mono">{c.careeLinkCode}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB B: CREATE NEW CAREE ('我自己（本人）' vs '成年家人' vs '未成年兒童') */}
        {/* ================================================================ */}
        {sheetTab === 'create' && (
          <form onSubmit={handleSubmitCreate} className="space-y-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F2ECE2]">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('SELF');
                  if (!existingSelfCaree) {
                    setNewDisplayName(selfNameDefault);
                    setNewNickname(selfNameDefault);
                    setNewBirthDate('1988-05-15');
                  }
                  setConfirmDifferentPerson(false);
                  setCreateError(null);
                }}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors px-1 ${
                  selectedCategory === 'SELF'
                    ? 'bg-[#FFFEFC] text-[#2B4354] shadow-sm'
                    : 'text-[#5B6874]'
                }`}
              >
                我自己（本人）
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ADULT');
                  if (newDisplayName === selfNameDefault) {
                    setNewDisplayName('');
                    setNewNickname('');
                  }
                  setNewBirthDate('1958-06-15');
                  setConfirmDifferentPerson(false);
                  setCreateError(null);
                }}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors px-1 ${
                  selectedCategory === 'ADULT'
                    ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                    : 'text-[#5B6874]'
                }`}
              >
                成年家人
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('CHILD');
                  if (newDisplayName === selfNameDefault) {
                    setNewDisplayName('');
                    setNewNickname('');
                  }
                  setNewBirthDate('2021-08-12');
                  setConfirmDifferentPerson(false);
                  setCreateError(null);
                }}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors px-1 ${
                  selectedCategory === 'CHILD'
                    ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                    : 'text-[#5B6874]'
                }`}
              >
                未成年兒童
              </button>
            </div>

            {selectedCategory === 'SELF' && existingSelfCaree ? (
              <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/80 p-4 space-y-3">
                <p className="text-sm font-extrabold text-[#2B4354] flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#4A6B82] shrink-0" />
                  <span>您已建立本人健康檔案（{existingSelfCaree.nickname}）</span>
                </p>
                <p className="text-xs text-[#3C4A56] leading-relaxed">
                  每位使用者限建立一份「本人」健康檔案，無需重複建立。您可以直接切換至本人檔案檢視或更新就醫與慢箋紀錄，或點上方建立「成年家人／未成年兒童」。
                </p>
                <AccessibleButton
                  type="button"
                  variant="blue"
                  fullWidth
                  elderMode={elderMode}
                  onClick={() => {
                    onSwitchToCaree(existingSelfCaree.careeId);
                    resetAndClose();
                  }}
                >
                  直接切換至「{existingSelfCaree.nickname}（本人）」
                </AccessibleButton>
              </div>
            ) : (
              <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#3C4A56]">
                  真實姓名（身分防重複比對）
                </label>
                <input
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => {
                    setNewDisplayName(e.target.value);
                    setConfirmDifferentPerson(false);
                    setInlineLinkError(null);
                  }}
                  placeholder={
                    selectedCategory === 'SELF'
                      ? selfNameDefault
                      : selectedCategory === 'CHILD'
                        ? '例：陳小樂'
                        : '例：林進財'
                  }
                  className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#3C4A56]">
                  {selectedCategory === 'SELF' ? '頁籤顯示名稱' : '家庭稱呼'}
                </label>
                <input
                  type="text"
                  required
                  value={newNickname}
                  onChange={(e) => setNewNickname(e.target.value)}
                  placeholder={
                    selectedCategory === 'SELF'
                      ? selfNameDefault
                      : selectedCategory === 'CHILD'
                        ? '例：小樂'
                        : '例：林阿公'
                  }
                  className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm"
                />
              </div>
            </div>

            {/* Full YYYY-MM-DD Birth Date + Automatic >= 65 Senior Tag Calculation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#3C4A56]">
                  出生年月日（滿 65 歲自動標記長者）
                </label>
                <input
                  type="date"
                  required
                  min="1910-01-01"
                  max={effectiveToday}
                  value={newBirthDate}
                  onChange={(e) => {
                    setNewBirthDate(e.target.value);
                    setConfirmDifferentPerson(false);
                    setInlineLinkError(null);
                  }}
                  className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#3C4A56]">性別</label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as Gender)}
                  className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm"
                >
                  <option value="MALE">男性</option>
                  <option value="FEMALE">女性</option>
                  <option value="UNSPECIFIED">不提供</option>
                </select>
              </div>
            </div>

            {/* Dynamic Age & Senior Tag Indicator */}
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-start gap-2 leading-relaxed ${
                autoIsSenior
                  ? 'border-[#E5D3A3] bg-[#FBF5E4] text-[#5E4314]'
                  : 'border-[#C9D8E3] bg-[#EDF3F7]/70 text-[#2B4354]'
              }`}
            >
              <Sparkles
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  autoIsSenior ? 'text-[#8A6520]' : 'text-[#4A6B82]'
                }`}
              />
              <span>
                依系統目前日期（{effectiveToday.replaceAll('-', '/')}）計算為實歲{' '}
                <strong className="font-mono font-extrabold">{computedAge} 歲</strong>
                {autoIsSenior ? (
                  <>
                    ：已達 65 歲以上，將自動加上
                    <strong className="font-extrabold">「長者」註記</strong>
                    ，合作藥局可精準比對長者照護用品。
                  </>
                ) : selectedCategory === 'CHILD' ? (
                  <>：歸類為「未成年兒童／青少年」。</>
                ) : (
                  <>
                    ：歸類為「成年人」；未來開啟 App 計算滿 65 歲時，系統將自動補上
                    <strong className="font-extrabold">「長者」註記</strong>。
                  </>
                )}
              </span>
            </div>

            {/* LIVE DUPLICATE IDENTITY MATCH ALERT CARD */}
            {duplicateCaree && (
              <div className="rounded-2xl border-2 border-[#D48A5E] bg-[#FBF1EB] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-[#B5653B] shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-extrabold text-[#6E391E]">
                      系統偵測到相同姓名與出生年的既有檔案！
                    </p>
                    <p className="text-xs font-bold text-[#24313C]">
                      {maskDisplayName(duplicateCaree.displayName)}（
                      {duplicateCaree.nickname}）·{' '}
                      {(
                        duplicateCaree.generalDemographics.birthDate ||
                        `${duplicateCaree.generalDemographics.birthYear}`
                      ).replaceAll('-', '/')}{' '}
                      · {duplicateCaree.generalDemographics.district}
                    </p>
                    <p className="text-xs text-[#6E391E]">
                      {getMaintainerNames(duplicateCaree)}
                    </p>
                  </div>
                </div>

                {alreadyHasDuplicate ? (
                  <AccessibleButton
                    type="button"
                    variant="blue"
                    fullWidth
                    elderMode={elderMode}
                    onClick={() => {
                      onSwitchToCaree(duplicateCaree.careeId);
                      resetAndClose();
                    }}
                  >
                    您已在「{duplicateCaree.nickname}」名單中，直接切換查看
                  </AccessibleButton>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#E5D3A3] bg-[#FFFDF8] p-3 text-xs text-[#5E4314] leading-relaxed">
                      {duplicateCaree.type === 'CHILD' ? (
                        <p className="flex items-start gap-1.5">
                          <Baby className="h-4 w-4 text-[#8A6520] shrink-0 mt-0.5" />
                          <span>
                            <strong>兒童無個人手機裝置驗證流程：</strong>
                            為避免不同家人重複建立同一位孩童檔案，系統採
                            <strong>「法定代理人授權歸戶」</strong>
                            。請輸入法定代理人（
                            {duplicateCaree.legalGuardianConsent?.guardianName ??
                              '原建檔家長'}
                            ）提供的邀請碼，或直接發送串連申請交由法定代理人於主畫面核准。
                          </span>
                        </p>
                      ) : (
                        <p className="flex items-start gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-[#4A6B82] shrink-0 mt-0.5" />
                          <span>
                            <strong>同一位家人防重複歸戶機制：</strong>
                            為讓所有家人的紀錄（含先前歷史紀錄）串連在同一位被照護者名下，請輸入家庭邀請碼立即復原串連，或發送申請由本人／既有主要照顧者核准加入。
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[#6E391E]">
                        方式一：輸入邀請碼立即串連（測試提示：
                        {duplicateCaree.careeLinkCode}）
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inlineCodeInput}
                          onChange={(e) => {
                            setInlineCodeInput(e.target.value.toUpperCase());
                            setInlineLinkError(null);
                          }}
                          placeholder={duplicateCaree.careeLinkCode}
                          className="flex-1 min-w-0 rounded-xl border border-[#D9C48E] bg-[#FFFEFC] px-3 min-h-[42px] font-mono text-xs font-bold uppercase text-[#24313C]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleConfirmLinkByCode(
                              duplicateCaree.careeId,
                              inlineCodeInput.trim().toUpperCase(),
                              true
                            )
                          }
                          className="rounded-xl bg-[#4A6B82] hover:bg-[#3A566A] text-white px-3.5 min-h-[42px] text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          立即串連
                        </button>
                      </div>
                      {inlineLinkError && (
                        <p className="text-[11px] font-bold text-[#7A2828]">
                          {inlineLinkError}
                        </p>
                      )}
                    </div>

                    {duplicateCaree.authorizedUserIds.length > 0 && (
                      <div className="pt-1 border-t border-[#E8CBB9]">
                        {alreadyRequestedDuplicate ? (
                          <p className="text-xs font-bold text-[#2B4354] bg-[#EDF3F7] rounded-xl p-2.5">
                            已送出串連申請，請通知
                            {duplicateCaree.type === 'CHILD'
                              ? `法定代理人（${
                                  duplicateCaree.legalGuardianConsent
                                    ?.guardianName ?? '家長'
                                }）`
                              : '本人或既有家屬'}
                            於主畫面「提醒」點選核准。
                          </p>
                        ) : (
                          <AccessibleButton
                            type="button"
                            variant="orange"
                            fullWidth
                            elderMode={elderMode}
                            onClick={() => {
                              onRequestCareeLink(duplicateCaree.careeId);
                              resetAndClose();
                            }}
                          >
                            <Send className="h-4 w-4" />
                            <span>
                              方式二：送出申請由
                              {duplicateCaree.type === 'CHILD'
                                ? `法定代理人（${
                                    duplicateCaree.legalGuardianConsent
                                      ?.guardianName ?? '家長'
                                  }）`
                                : '本人／既有家人'}
                              核准串連
                            </span>
                          </AccessibleButton>
                        )}
                      </div>
                    )}

                    <label className="flex items-start gap-2 pt-1 text-[11px] text-[#6E391E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmDifferentPerson}
                        onChange={(e) =>
                          setConfirmDifferentPerson(e.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-[#C9B37E]"
                      />
                      <span>
                        確認為「不同人」（僅巧合同名同姓且同出生年），強制建立全新獨立檔案
                      </span>
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="new-caree-address"
                className="text-xs font-bold text-[#3C4A56]"
              >
                居住地址 *
              </label>
              <input
                id="new-caree-address"
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="例：台北市大安區仁愛路四段 128 號 5 樓"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[46px] text-sm text-[#24313C]"
                required
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-semibold text-[#5B6874]">
                  快速帶入行政區：
                </span>
                {TAIPEI_DISTRICTS.slice(0, 6).map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setNewAddress(`${dist}`)}
                    className="rounded-lg border border-[#E2D8C7] bg-[#FAF7F2] hover:bg-[#EDF3F7] px-2 py-0.5 text-[11px] font-bold text-[#4A5763]"
                  >
                    {dist.replace('台北市', '')}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#4A6B82]">
                已辨識區域：<strong className="font-bold">{detectedDistrict}</strong>（切至此成員時，慢箋／藥局將自動於地圖比對鄰近合作藥局）
              </p>
            </div>

            {selectedCategory === 'SELF' ? (
              <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/75 p-3.5 text-xs text-[#2B4354] space-y-1 leading-relaxed">
                <p className="font-extrabold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#4A6B82] shrink-0" />
                  <span>本人自管模式（直接生效，並可分享給家人協作）</span>
                </p>
                <p>
                  建立後將與長輩／小孩並列在上方切換列並標示「本人」。您自己修改病史與過敏史立即生效不需確認；未來也可把專屬邀請碼分享給配偶或家人共同陪診與領藥。
                </p>
              </div>
            ) : selectedCategory === 'ADULT' ? (
              <div className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/70 p-3.5 space-y-2">
                <p className="text-xs font-bold text-[#24313C]">自述資料確認模式</p>
                <div className="flex flex-col gap-2 text-xs text-[#3C4A56]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mgmtMode"
                      checked={newManagementMode === 'SELF_CONFIRM_REQUIRED'}
                      onChange={() =>
                        setNewManagementMode('SELF_CONFIRM_REQUIRED')
                      }
                    />
                    <span>須本人確認（家屬修改自述病史／過敏史時送交本人確認）</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mgmtMode"
                      checked={newManagementMode === 'FULL_FAMILY_MANAGED'}
                      onChange={() => setNewManagementMode('FULL_FAMILY_MANAGED')}
                    />
                    <span>全權家屬代管（適用失能或無手機之被照護者，免送本人確認）</span>
                  </label>
                </div>
              </div>
            ) : (
              <label className="flex items-start gap-2.5 rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4] p-3.5 text-xs text-[#5E4314] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGuardianChecked}
                  onChange={(e) => setNewGuardianChecked(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded border-[#C9B37E] text-[#4A6B82]"
                />
                <span>
                  <span className="font-bold flex items-center gap-1 mb-0.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#8A6520]" />
                    <span>法定代理人授權聲明（未成年人建檔必填）</span>
                  </span>
                  本人（{legalSignerRealName}）確認為該未成年子女之法定代理人，授權建立就醫協作檔案；因兒童無個人手機裝置，未來將由本人透過專屬家庭邀請碼或核准通知管理其他家人的共享權限。
                </span>
              </label>
            )}

            <div className="space-y-2 border-t border-[#EFE9DD] pt-3">
              <p className="text-xs font-bold text-[#3C4A56]">
                選填自述基本資料（皆非必填，留空亦可儲存）
              </p>
              <input
                type="text"
                value={newMedHistory}
                onChange={(e) => setNewMedHistory(e.target.value)}
                placeholder="自述現況／過去病史（選填）"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[44px] text-xs"
              />
              <input
                type="text"
                value={newDrugAllergy}
                onChange={(e) => setNewDrugAllergy(e.target.value)}
                placeholder="自述藥物過敏（選填）"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[44px] text-xs"
              />
              <input
                type="text"
                value={newFoodAllergy}
                onChange={(e) => setNewFoodAllergy(e.target.value)}
                placeholder="自述食物過敏（選填）"
                className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[44px] text-xs"
              />
            </div>

            {createError && (
              <p className="text-xs text-[#7A2828] bg-[#FDF2F2] border border-[#E7BEBE] rounded-xl p-3">
                {createError}
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <AccessibleButton
                type="submit"
                variant="blue"
                elderMode={elderMode}
                disabled={
                  Boolean(duplicateCaree) &&
                  (!confirmDifferentPerson || alreadyHasDuplicate)
                }
                className="flex-1"
              >
                {selectedCategory === 'SELF' ? '建立本人檔案' : '建立新檔案'}
              </AccessibleButton>
              <AccessibleButton
                type="button"
                variant="secondary"
                elderMode={elderMode}
                onClick={resetAndClose}
              >
                取消
              </AccessibleButton>
            </div>
              </>
            )}
          </form>
        )}
      </div>
    </AccessibleBottomSheet>
  );
}
