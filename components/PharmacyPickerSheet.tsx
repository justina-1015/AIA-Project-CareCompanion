'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  MapPin,
  Phone,
} from 'lucide-react';
import SimulatedPharmacyMap, {
  type PharmacyWithDistance,
} from './SimulatedPharmacyMap';
import {
  AccessibleBottomSheet,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import type { PharmacyPartner } from '@/lib/types';

interface PharmacyPickerSheetProps {
  open: boolean;
  careeNickname: string;
  careeAddress: string;
  careeDistrict: string;
  pharmacies: PharmacyPartner[];
  rankedPharmacies: PharmacyWithDistance[];
  currentPharmacyId: string | null;
  elderMode: boolean;
  onClose: () => void;
  onConfirmPharmacy: (pharmacy: PharmacyPartner) => void;
}

/**
 * 單一職責元件：「選擇附近合作藥局領藥」底部抽屜
 * - 移除冗長副標題說明，保持版面俐落
 * - 提供「鄰近藥局地圖」開關，讓使用者自行決定是否展開模擬地圖參考位置與距離
 * - 複用既有 SimulatedPharmacyMap，點選地圖藥局時同步高亮對應清單卡片
 */
export default function PharmacyPickerSheet({
  open,
  careeNickname,
  careeAddress,
  careeDistrict,
  pharmacies,
  rankedPharmacies,
  currentPharmacyId,
  elderMode,
  onClose,
  onConfirmPharmacy,
}: PharmacyPickerSheetProps) {
  const [showNearbyMap, setShowNearbyMap] = useState(false);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(null);

  const effectiveMapSelectedId =
    mapSelectedId ??
    currentPharmacyId ??
    rankedPharmacies[0]?.pharmacy.pharmacyId ??
    null;

  const handleSelectOnMap = (pharmacyId: string) => {
    setMapSelectedId(pharmacyId);
    const targetCard = document.getElementById(`picker-pharmacy-${pharmacyId}`);
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  return (
    <AccessibleBottomSheet
      open={open}
      title="選擇附近合作藥局領藥"
      onClose={onClose}
    >
      <div className="space-y-3.5">
        {/* 「鄰近藥局地圖」開啟／關閉切換列 */}
        <div className="rounded-2xl border border-[#C9D8E3] bg-[#F5F9FC] px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[#EDF3F7] border border-[#C9D8E3] flex items-center justify-center text-[#4A6B82] shrink-0">
              <MapIcon className="h-4 w-4" />
            </span>
            <span className="text-sm font-extrabold text-[#24313C] truncate">
              鄰近藥局地圖
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showNearbyMap}
            aria-expanded={showNearbyMap}
            onClick={() => setShowNearbyMap((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 min-h-[36px] text-xs font-extrabold border transition-colors shrink-0 ${
              showNearbyMap
                ? 'bg-[#4A6B82] text-white border-[#3B596E]'
                : 'bg-[#FFFEFC] text-[#2B4354] border-[#C9D8E3] hover:bg-[#EDF3F7]'
            }`}
          >
            <span>{showNearbyMap ? '關閉地圖' : '開啟地圖'}</span>
            {showNearbyMap ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>
        </div>

        {/* 可展開之模擬鄰近藥局地圖（比照「鄰近健保藥局」地圖畫面） */}
        {showNearbyMap && rankedPharmacies.length > 0 && (
          <SimulatedPharmacyMap
            careeNickname={careeNickname}
            careeAddress={careeAddress}
            careeDistrict={careeDistrict}
            pharmacies={pharmacies}
            selectedPharmacyId={effectiveMapSelectedId}
            onSelectPharmacy={handleSelectOnMap}
          />
        )}

        {/* 附近合作藥局清單 */}
        {rankedPharmacies.length === 0 ? (
          <p className="text-sm text-[#5B6874] py-4 text-center">
            正在載入附近合作藥局...
          </p>
        ) : (
          <div className="space-y-3">
            {rankedPharmacies.map(({ pharmacy: p, meters, walkMinutes }) => {
              const isCurrent = currentPharmacyId === p.pharmacyId;
              const isMapHighlighted =
                showNearbyMap && effectiveMapSelectedId === p.pharmacyId;

              return (
                <div
                  key={`pick-${p.pharmacyId}`}
                  id={`picker-pharmacy-${p.pharmacyId}`}
                  className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                    isMapHighlighted
                      ? 'border-[#B5653B] bg-[#FBF1EB]/60 ring-2 ring-[#B5653B]/25'
                      : isCurrent
                        ? 'border-[#4A6B82] bg-[#EDF3F7]/70'
                        : 'border-[#E6DFD3] bg-[#FFFEFC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#4A6B82]">
                        距住家約{' '}
                        {meters >= 1000
                          ? `${(meters / 1000).toFixed(1)} 公里`
                          : `${meters} 公尺`}
                        （步行約 {walkMinutes} 分鐘）
                      </p>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#24313C]">
                        {p.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMapHighlighted && !isCurrent && (
                        <span className="rounded-lg bg-[#B5653B] text-white px-2 py-0.5 text-[11px] font-bold">
                          地圖選取
                        </span>
                      )}
                      {isCurrent && (
                        <span className="rounded-lg bg-[#4A6B82] text-white px-2 py-0.5 text-[11px] font-bold">
                          目前選用
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-[#4A5763] space-y-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#75828E] shrink-0" />
                      <span>{p.address}</span>
                    </p>
                    <p className="flex items-center gap-1.5 tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-[#75828E] shrink-0" />
                      <span>
                        {p.phone} · {p.businessHours}
                      </span>
                    </p>
                  </div>

                  <p className="rounded-xl bg-[#FBF1EB] border border-[#E8CBB9] px-3 py-1.5 text-xs font-bold text-[#6E391E]">
                    專屬優惠：{p.offerHeadline}
                  </p>

                  <AccessibleButton
                    type="button"
                    variant={isCurrent ? 'secondary' : 'blue'}
                    fullWidth
                    elderMode={elderMode}
                    onClick={() => onConfirmPharmacy(p)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{isCurrent ? '維持選擇此藥局' : '確定選擇此藥局'}</span>
                  </AccessibleButton>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AccessibleBottomSheet>
  );
}
