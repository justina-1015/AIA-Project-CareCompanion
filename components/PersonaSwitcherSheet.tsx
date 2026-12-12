'use client';

import React, { useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Check,
  CheckSquare,
  Plus,
  Sparkles,
  Square,
  Store,
  Trash2,
  UserPlus,
  UserRound,
  WifiOff,
} from 'lucide-react';
import {
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import {
  TEST_PERSONAS,
  type TestPersona,
  type VerificationItem,
} from '@/lib/test-personas';
import type { CreateCustomUserInput } from '@/lib/custom-user-sandbox';
import { TAIPEI_DISTRICTS, type Gender } from '@/lib/types';

interface PersonaSwitcherSheetProps {
  open: boolean;
  activePersonaId: string;
  customPersonas: TestPersona[];
  checklistProgress: Record<string, boolean>;
  elderMode: boolean;
  onClose: () => void;
  onSelectPersona: (persona: TestPersona) => void;
  onToggleChecklistItem: (personaId: string, itemId: string) => void;
  onJumpToVerificationItem: (item: VerificationItem) => void;
  onCreateCustomUser: (input: CreateCustomUserInput) => void;
  onDeleteCustomUser: (personaId: string) => void;
  onApplyAdvancedKit: (personaId: string) => void;
}

export default function PersonaSwitcherSheet({
  open,
  activePersonaId,
  customPersonas,
  checklistProgress,
  elderMode,
  onClose,
  onSelectPersona,
  onToggleChecklistItem,
  onJumpToVerificationItem,
  onCreateCustomUser,
  onDeleteCustomUser,
  onApplyAdvancedKit,
}: PersonaSwitcherSheetProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('主要照顧者');
  const [newBirthDate, setNewBirthDate] = useState('1988-05-15');
  const [newGender, setNewGender] = useState<Gender>('UNSPECIFIED');
  const [newAddress, setNewAddress] = useState('台北市大安區仁愛路四段 128 號');
  const [createSelfProfileNow, setCreateSelfProfileNow] = useState(true);
  const [defaultElderMode, setDefaultElderMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const allPersonas = [...customPersonas, ...TEST_PERSONAS];
  const activePersona =
    allPersonas.find((p) => p.personaId === activePersonaId) ?? TEST_PERSONAS[0];
  const familyPersonas = TEST_PERSONAS.filter((p) => p.portalRole === 'FAMILY');
  const partnerPersonas = TEST_PERSONAS.filter(
    (p) => p.portalRole === 'PHARMACY_PARTNER'
  );

  const activeItems = activePersona.verificationItems ?? [];
  const checkedCount = activeItems.filter(
    (item) => checklistProgress[`${activePersona.personaId}:${item.itemId}`]
  ).length;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim()) {
      setFormError('請輸入新使用者的姓名。');
      return;
    }
    if (!newAddress.trim()) {
      setFormError('請輸入居住地址，以便比對鄰近合作藥局。');
      return;
    }
    onCreateCustomUser({
      displayName: newName.trim(),
      relationLabel: newRelation.trim() || '主要照顧者',
      birthDate: newBirthDate,
      gender: newGender,
      address: newAddress.trim(),
      defaultElderMode,
      createSelfProfileNow,
    });
    setNewName('');
    setNewRelation('主要照顧者');
    setNewBirthDate('1988-05-15');
    setNewGender('UNSPECIFIED');
    setNewAddress('台北市大安區仁愛路四段 128 號');
    setCreateSelfProfileNow(true);
    setDefaultElderMode(false);
    setShowCreateForm(false);
    onClose();
  };

  const renderCard = (persona: TestPersona) => {
    const isActive = persona.personaId === activePersonaId;
    const isPartner = persona.portalRole === 'PHARMACY_PARTNER';
    const isCustom = Boolean(persona.isCustomUser);
    const items = persona.verificationItems ?? [];
    const doneCount = items.filter(
      (item) => checklistProgress[`${persona.personaId}:${item.itemId}`]
    ).length;

    return (
      <div
        key={persona.personaId}
        className={`rounded-2xl border p-4 sm:p-5 transition-colors space-y-3 ${
          isActive
            ? isPartner
              ? 'border-[#B5653B] bg-[#FBF1EB]/80'
              : 'border-[#4A6B82] bg-[#EDF3F7]/80'
            : 'border-[#E6DFD3] bg-[#FFFEFC] hover:border-[#C9D8E3]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-semibold text-[#6E4F1A]">
                {persona.code} · {persona.scenarioCategory}
              </p>
              {items.length > 0 && (
                <span className="text-[11px] font-bold text-[#4A6B82] bg-[#EDF3F7] border border-[#C9D8E3] rounded-md px-1.5 py-0.5 tabular-nums">
                  已驗證 {doneCount}/{items.length}
                </span>
              )}
            </div>
            <h4 className="text-base font-bold text-[#24313C] flex items-center gap-1.5 flex-wrap">
              {isPartner ? (
                <Store className="h-4 w-4 text-[#B5653B] shrink-0" />
              ) : (
                <UserRound className="h-4 w-4 text-[#4A6B82] shrink-0" />
              )}
              <span>
                {persona.name}（{persona.age} 歲）
              </span>
            </h4>
            <p className="text-xs sm:text-sm font-medium text-[#4A6B82]">
              {persona.roleTitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustomUser(persona.personaId)}
                aria-label={`刪除自訂使用者 ${persona.name}`}
                className="inline-flex items-center justify-center rounded-xl border border-[#E7BEBE] bg-[#FDF2F2] text-[#7A2828] hover:bg-[#FCE2E2] min-h-[44px] min-w-[44px] shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <AccessibleButton
              type="button"
              variant={isActive ? 'blue' : 'secondary'}
              elderMode={elderMode}
              onClick={() => {
                onSelectPersona(persona);
                onClose();
              }}
              className="flex-1 sm:flex-initial px-4 min-h-[44px] text-sm"
            >
              {isActive ? (
                <>
                  <Check className="h-4 w-4 shrink-0" />
                  <span>目前操作者</span>
                </>
              ) : (
                <span>切換為此操作者</span>
              )}
            </AccessibleButton>
          </div>
        </div>

        <p className="text-sm text-[#4A5763] leading-relaxed">
          {persona.scenarioSummary}
        </p>

        {(persona.defaultElderMode ||
          persona.defaultOfflineMode ||
          persona.advancedKitApplied) && (
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-medium">
            {persona.defaultElderMode && (
              <span className="inline-flex items-center gap-1 text-[#4A6B82]">
                <Accessibility className="h-4 w-4" />
                <span>自動開啟長輩大字模式</span>
              </span>
            )}
            {persona.defaultOfflineMode && (
              <span className="inline-flex items-center gap-1 text-[#8C4E2B]">
                <WifiOff className="h-4 w-4" />
                <span>自動開啟診間離線弱網</span>
              </span>
            )}
            {persona.advancedKitApplied && (
              <span className="inline-flex items-center gap-1 text-[#2E5E4E]">
                <Sparkles className="h-4 w-4" />
                <span>已套用進階測試情境</span>
              </span>
            )}
          </div>
        )}

        <div className="space-y-2 pt-2.5 border-t border-[#EFE9DD]">
          {items.slice(0, isCustom ? 3 : items.length).map((item) => (
            <div
              key={item.itemId}
              className="text-xs leading-relaxed space-y-0.5 rounded-xl bg-[#FAF7F2] px-3 py-2 border border-[#EFE9DD]"
            >
              <p className="font-bold text-[#24313C]">{item.actionStep}</p>
              <p className="text-[#2E5E4E] font-medium">
                成功條件：{item.successCriteria}
              </p>
            </div>
          ))}
          {isCustom && items.length > 3 && (
            <p className="text-[11px] font-semibold text-[#5B6874]">
              進入此角色後，可於最上方「目前角色驗證清單」逐項檢視與勾選全部{' '}
              {items.length} 項驗收條件。
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <AccessibleBottomSheet
      open={open}
      title={`切換測試角色（共 ${allPersonas.length} 位）`}
      subtitle="此處切換的是「目前登入操作者（Demo 帳號）」，切換照護對象請點主畫面上方「正在照護：姓名」。"
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* 1. Active Persona Interactive Verification Checklist */}
        <section className="rounded-2xl border-2 border-[#4A6B82] bg-[#EDF3F7]/65 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-extrabold text-[#4A6B82] break-words whitespace-normal">
                目前登入操作者 · {activePersona.code} {activePersona.name}
              </p>
              <h3 className="text-sm sm:text-base font-extrabold text-[#24313C] break-words whitespace-normal">
                已完成 {checkedCount} / {activeItems.length} 項驗證
              </h3>
            </div>
            {activePersona.isCustomUser && !activePersona.advancedKitApplied && (
              <button
                type="button"
                onClick={() => {
                  onApplyAdvancedKit(activePersona.personaId);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C522B] text-white px-3.5 min-h-[44px] text-sm font-bold shadow-sm transition-colors break-words whitespace-normal"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>套用進階測試情境</span>
              </button>
            )}
          </div>

          {activePersona.isCustomUser && !activePersona.advancedKitApplied && (
            <p className="text-xs text-[#3C4A56] bg-[#FFFEFC] border border-[#C9D8E3] rounded-xl px-3 py-2 leading-relaxed">
              目前為乾淨的新使用者帳號，您可以直接從零測試所有功能；若想快速測「待本人確認、同日雙門診、明日 24h 提醒、慢箋倒數 3 天、兩天後滿 65 歲」，可隨時點上方「套用進階測試情境」一鍵補入範例資料。
            </p>
          )}

          <div className="space-y-2">
            {activeItems.map((item) => {
              const key = `${activePersona.personaId}:${item.itemId}`;
              const checked = Boolean(checklistProgress[key]);
              return (
                <div
                  key={item.itemId}
                  className={`rounded-xl border p-2.5 flex items-start gap-2.5 transition-colors ${
                    checked
                      ? 'border-[#B4D4C5] bg-[#EFF8F3]'
                      : 'border-[#D9E4EC] bg-[#FFFEFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onToggleChecklistItem(activePersona.personaId, item.itemId)
                    }
                    aria-label={checked ? '標記為未完成' : '標記為已驗證'}
                    className="min-h-[44px] min-w-[44px] -ml-2 -mt-2 flex items-center justify-center text-[#4A6B82] shrink-0"
                  >
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-[#2E5E4E]" />
                    ) : (
                      <Square className="h-5 w-5 text-[#75828E]" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0 space-y-1 text-xs sm:text-sm leading-relaxed break-words whitespace-normal">
                    <p
                      className={`font-bold ${
                        checked
                          ? 'line-through text-[#5B6874]'
                          : 'text-[#24313C]'
                      }`}
                    >
                      {item.actionStep}
                    </p>
                    <p className="text-[#2E5E4E] font-medium">
                      成功條件：{item.successCriteria}
                    </p>
                  </div>
                  {item.targetTab && activePersona.portalRole === 'FAMILY' && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToVerificationItem(item);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#C9D8E3] bg-[#EDF3F7] hover:bg-[#DCE9F1] px-3 min-h-[44px] text-xs sm:text-sm font-bold text-[#2B4354] shrink-0"
                    >
                      <span>前往</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Create New Verification User (Clean Account) */}
        <section className="rounded-2xl border border-[#DFB297] bg-[#FBF1EB]/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-extrabold text-[#6E391E] flex items-center gap-1.5">
                <UserPlus className="h-4 w-4 text-[#B5653B] shrink-0" />
                <span className="break-words whitespace-normal">新增一名驗證使用者</span>
              </h3>
              <p className="text-xs sm:text-sm text-[#6E4A36] leading-relaxed break-words whitespace-normal">
                建立全新獨立帳號，從頭完整驗證 App 所有操作（優惠券與檔案與其他角色完全隔離）
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((v) => !v);
                setFormError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5653B] hover:bg-[#9C522B] text-white px-3.5 min-h-[44px] text-sm font-bold shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{showCreateForm ? '收合' : '新增使用者'}</span>
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateSubmit}
              className="space-y-3 pt-2 border-t border-[#E8CBB9]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs sm:text-sm font-bold text-[#3C4A56]">
                    使用者姓名 *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="例：王小明"
                    className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-base"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs sm:text-sm font-bold text-[#3C4A56]">
                    身分稱謂
                  </label>
                  <input
                    type="text"
                    value={newRelation}
                    onChange={(e) => setNewRelation(e.target.value)}
                    placeholder="例：主要照顧者"
                    className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs sm:text-sm font-bold text-[#3C4A56]">
                    出生年月日
                  </label>
                  <input
                    type="date"
                    value={newBirthDate}
                    onChange={(e) => setNewBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs sm:text-sm font-bold text-[#3C4A56]">性別</label>
                  <select
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as Gender)}
                    className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-base"
                  >
                    <option value="UNSPECIFIED">不提供</option>
                    <option value="FEMALE">女性</option>
                    <option value="MALE">男性</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-bold text-[#3C4A56] break-words whitespace-normal">
                  居住地址 *（供比對鄰近合作藥局）
                </label>
                <input
                  type="text"
                  required
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="例：台北市大安區仁愛路四段 128 號"
                  className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-base"
                />
                <div className="flex flex-wrap gap-3">
                  {TAIPEI_DISTRICTS.slice(0, 6).map((dist) => (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => setNewAddress(`${dist}`)}
                      className="rounded-xl border border-[#E2D8C7] bg-[#FFFEFC] hover:bg-[#EDF3F7] px-3 min-h-[44px] text-xs sm:text-sm font-bold text-[#4A5763]"
                    >
                      {dist.replace('台北市', '')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FFFEFC] p-3 text-xs text-[#3C4A56]">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createSelfProfileNow}
                    onChange={(e) => setCreateSelfProfileNow(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    <strong className="font-bold text-[#24313C]">
                      同時建立我自己的「本人」健康檔案
                    </strong>
                    （建完即可直接操作 5 大頁籤，並隨時點「＋新增／串連」再加入長輩或小孩）
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={defaultElderMode}
                    onChange={(e) => setDefaultElderMode(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>預設開啟長輩友善大字模式</span>
                </label>
              </div>

              {formError && (
                <p className="text-xs font-bold text-[#7A2828] bg-[#FDF2F2] border border-[#E7BEBE] rounded-xl p-2.5">
                  {formError}
                </p>
              )}

              <AccessibleButton
                type="submit"
                variant="blue"
                fullWidth
                elderMode={elderMode}
              >
                <UserPlus className="h-4 w-4" />
                <span>建立並切換為此使用者</span>
              </AccessibleButton>
            </form>
          )}
        </section>

        {/* 3. Custom Verification Users List */}
        {customPersonas.length > 0 && (
          <div className="space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-[#2E5E4E]">
                已新增的驗證使用者（共 {customPersonas.length} 位）
              </h3>
              <p className="text-xs text-[#5B6874]">
                皆為獨立帳號與專屬優惠券空間，內附 10 項全 App 驗收清單
              </p>
            </div>
            <div className="space-y-3">{customPersonas.map(renderCard)}</div>
          </div>
        )}

        {/* 4. Partner Pharmacy Portals */}
        <div className="space-y-3 pt-2 border-t border-[#E6DFD3]">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#8C4E2B]">
              合作藥局工作台（共 {partnerPersonas.length} 間門市嚴格隔離）
            </h3>
            <p className="text-xs text-[#5B6874]">
              可分別登入安康鄰里與禾心親子，驗證任何家屬角色（含新增使用者）領取之優惠碼核銷與跨店隔離
            </p>
          </div>
          {partnerPersonas.map(renderCard)}
        </div>

        {/* 5. Built-in Family Personas */}
        <div className="space-y-3 pt-4 border-t border-[#E6DFD3]">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#344E61]">
              陪病者／家庭照護端（共 {familyPersonas.length} 位預設驗證角色）
            </h3>
            <p className="text-xs text-[#5B6874]">
              已依最新五頁籤版面更新各角色驗證操作步驟與成功條件
            </p>
          </div>
          <div className="space-y-3.5">{familyPersonas.map(renderCard)}</div>
        </div>
      </div>
    </AccessibleBottomSheet>
  );
}
