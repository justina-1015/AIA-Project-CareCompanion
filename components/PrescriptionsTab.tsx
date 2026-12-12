'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageCircle,
  Store,
  Ticket,
} from 'lucide-react';
import SimulatedPharmacyMap, {
  sortPharmaciesByAddress,
} from './SimulatedPharmacyMap';
import SavedVouchersTabView from './SavedVouchersTabView';
import {
  AccessibleAlert,
  AccessibleButton,
} from './ui/AccessiblePrimitives';
import { deriveAgeGroup, getTodayDateStr } from '@/lib/nhi-calculator';
import type {
  Caree,
  ClaimedAttribution,
  PharmacyPartner,
  Prescription,
  PrescriptionsSubTab,
} from '@/lib/types';

interface PrescriptionsTabProps {
  activeCaree: Caree;
  prescriptions: Prescription[];
  claimedCoupons: ClaimedAttribution[];
  knowledgeRevision: number;
  todayDate: string;
  elderMode: boolean;
  subTab: PrescriptionsSubTab;
  onChangeSubTab: (tab: PrescriptionsSubTab) => void;
  onSelectPrescriptionPharmacy: (
    prescriptionId: string,
    pharmacyId: string
  ) => void;
  onCouponClaimed: (attribution: ClaimedAttribution) => void;
  onOpenPharmacyHelper: () => void;
  onJumpToHome?: () => void;
}

/**
 * 單一職責：「藥局與優惠」分頁（聚焦於鄰近藥局地圖／列表切換、精簡門市優惠卡與已存優惠券）
 */
export default function PrescriptionsTab({
  activeCaree,
  prescriptions,
  claimedCoupons,
  knowledgeRevision,
  todayDate,
  elderMode,
  subTab,
  onChangeSubTab,
  onSelectPrescriptionPharmacy,
  onCouponClaimed,
  onOpenPharmacyHelper,
  onJumpToHome,
}: PrescriptionsTabProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const careeRx = prescriptions.filter((p) => p.careeId === activeCaree.careeId);
  const effectiveSubTab: 'pharmacies' | 'vouchers' =
    subTab === 'vouchers' ? 'vouchers' : 'pharmacies';

  const [successAlert, setSuccessAlert] = useState<string | null>(null);
  const [showRxBinder, setShowRxBinder] = useState(false);

  const careeDistrict = activeCaree.generalDemographics.district || '台北市大安區';
  const careeAddress = activeCaree.generalDemographics.address || careeDistrict;
  const ageGroup = deriveAgeGroup(
    activeCaree.generalDemographics.birthYear,
    activeCaree.generalDemographics.birthDate,
    effectiveToday
  );
  const gender = activeCaree.generalDemographics.gender;

  const [pharmacies, setPharmacies] = useState<PharmacyPartner[]>([]);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string>('');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [selectedMapPick, setSelectedMapPick] = useState<{
    careeId: string;
    pharmacyId: string;
  } | null>(null);

  const currentQueryKey = `${ageGroup}|${gender}|${knowledgeRevision}`;
  const loadingPharmacies = loadedQueryKey !== currentQueryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      district: '全部行政區',
      ageGroup,
      gender,
    });
    fetch(`/api/v1/ads/pharmacies?${params.toString()}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!cancelled && ok) {
          setPharmacies(data.pharmacies ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedQueryKey(currentQueryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [ageGroup, gender, knowledgeRevision, currentQueryKey]);

  const rankedPharmacies = sortPharmaciesByAddress(
    pharmacies,
    careeAddress,
    careeDistrict
  );

  const selectedPharmacyEntry =
    (selectedMapPick?.careeId === activeCaree.careeId
      ? rankedPharmacies.find(
          (item) => item.pharmacy.pharmacyId === selectedMapPick.pharmacyId
        )
      : null) ??
    rankedPharmacies[0] ??
    null;

  const findClaimedCoupon = (pharmacy: PharmacyPartner) =>
    claimedCoupons.find((c) => c.pharmacyId === pharmacy.pharmacyId) ?? null;

  const isCouponClaimed = (pharmacy: PharmacyPartner) =>
    Boolean(findClaimedCoupon(pharmacy));

  const handleClaimCoupon = async (pharmacy: PharmacyPartner) => {
    const existing = findClaimedCoupon(pharmacy);
    if (existing) {
      setSuccessAlert(
        `您已領取過「${pharmacy.name}」的優惠券（代碼 ${existing.couponCode}），已為您開啟「已存優惠券」。`
      );
      onChangeSubTab('vouchers');
      return;
    }

    if (claimingId === pharmacy.pharmacyId) return;
    setClaimingId(pharmacy.pharmacyId);
    try {
      const res = await fetch('/api/v1/ads/attributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pharmacyId: pharmacy.pharmacyId }),
      });
      const data = await res.json();
      if (res.ok && data.attribution) {
        onCouponClaimed(data.attribution);
        setSuccessAlert(
          `已領取「${pharmacy.name}」優惠券（代碼 ${data.attribution.couponCode}），已收存於「已存優惠券」！`
        );
      }
    } finally {
      setClaimingId(null);
    }
  };

  const handleConfirmPharmacyForRx = (
    prescriptionId: string,
    pharmacy: PharmacyPartner
  ) => {
    const targetRx = careeRx.find((r) => r.prescriptionId === prescriptionId);
    onSelectPrescriptionPharmacy(prescriptionId, pharmacy.pharmacyId);
    setSuccessAlert(
      targetRx
        ? `已將「${pharmacy.name}」設為「${targetRx.title}」的領藥藥局！`
        : `已選擇「${pharmacy.name}」為領藥藥局！`
    );
  };

  return (
    <div className="space-y-6">
      {/* Focused 2-Tab Bar（「鄰近健保藥局」｜「已存優惠券」） */}
      <div
        role="tablist"
        aria-label="鄰近健保藥局與已存優惠券切換"
        className={`grid ${
          elderMode ? 'grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid-cols-2 gap-2'
        } p-1.5 rounded-2xl bg-[#EFECE5]`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={effectiveSubTab === 'pharmacies'}
          onClick={() => onChangeSubTab('pharmacies')}
          className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-center gap-2 text-sm font-bold transition-all break-words whitespace-normal ${
            effectiveSubTab === 'pharmacies'
              ? 'bg-[#FFFEFC] text-[#24313C] shadow-xs'
              : 'text-[#6B7682] hover:text-[#24313C]'
          }`}
        >
          <Store className="h-4 w-4 shrink-0" />
          <span>鄰近健保藥局</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={effectiveSubTab === 'vouchers'}
          onClick={() => onChangeSubTab('vouchers')}
          className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-center gap-2 text-sm font-bold transition-all break-words whitespace-normal ${
            effectiveSubTab === 'vouchers'
              ? 'bg-[#FFFEFC] text-[#24313C] shadow-xs'
              : 'text-[#6B7682] hover:text-[#24313C]'
          }`}
        >
          <Ticket className="h-4 w-4 shrink-0" />
          <span>已存優惠券</span>
          {claimedCoupons.length > 0 && (
            <span className="rounded-full bg-[#B5653B] text-white px-2 py-0.5 text-xs leading-none font-bold tabular-nums shrink-0">
              {claimedCoupons.length}
            </span>
          )}
        </button>
      </div>

      {successAlert && (
        <AccessibleAlert
          tone="mist"
          icon={<CheckCircle2 className="h-5 w-5 text-[#4A6B82]" />}
          onDismiss={() => setSuccessAlert(null)}
          dismissLabel="關閉操作提示"
          action={
            successAlert.includes('已存優惠券') &&
            effectiveSubTab !== 'vouchers' ? (
              <button
                type="button"
                onClick={() => {
                  onChangeSubTab('vouchers');
                  setSuccessAlert(null);
                }}
                className="rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] text-[#24313C] px-4 min-h-[44px] text-sm font-bold break-words whitespace-normal"
              >
                查看已存優惠券
              </button>
            ) : onJumpToHome && successAlert.includes('領藥藥局') ? (
              <button
                type="button"
                onClick={() => {
                  setSuccessAlert(null);
                  onJumpToHome();
                }}
                className="rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] text-[#24313C] px-4 min-h-[44px] text-sm font-bold break-words whitespace-normal"
              >
                回首頁查看慢箋
              </button>
            ) : undefined
          }
        >
          {successAlert}
        </AccessibleAlert>
      )}

      {effectiveSubTab === 'pharmacies' && (
        <section aria-label="鄰近健保藥局與地圖" className="space-y-6">
          {loadingPharmacies ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#6B7682]">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>正在載入附近健保藥局...</span>
            </div>
          ) : (
            <div className="space-y-6">
              <SimulatedPharmacyMap
                careeNickname={activeCaree.nickname}
                careeAddress={careeAddress}
                careeDistrict={careeDistrict}
                pharmacies={pharmacies}
                selectedPharmacyId={
                  selectedPharmacyEntry?.pharmacy.pharmacyId ?? null
                }
                onSelectPharmacy={(pharmacyId) =>
                  setSelectedMapPick({
                    careeId: activeCaree.careeId,
                    pharmacyId,
                  })
                }
              />

              {/* Streamlined Store Card: Name + Distance + One-Line Offer + 1 Coupon CTA */}
              {selectedPharmacyEntry &&
                (() => {
                  const {
                    pharmacy: p,
                    meters,
                    walkMinutes,
                  } = selectedPharmacyEntry;
                  const alreadyClaimed = isCouponClaimed(p);

                  return (
                    <article
                      key={p.pharmacyId}
                      id="selected-pharmacy-detail"
                      data-testid="selected-pharmacy-card"
                      className="min-w-0 rounded-2xl border border-[#ECE6DB] bg-[#FFFEFC] overflow-hidden shadow-[0_1px_3px_rgba(36,49,60,0.05)]"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12">
                        <div className="relative aspect-[16/9] md:aspect-auto md:col-span-5 bg-[#EFE9DD] overflow-hidden">
                          <Image
                            src={p.imageUrl}
                            alt={p.name}
                            fill
                            priority
                            sizes="(max-width: 767px) 100vw, 42vw"
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        </div>

                        <div className="md:col-span-7 p-5 flex flex-col justify-between gap-4">
                          <div className="space-y-2.5">
                            <h2 className="text-lg font-extrabold text-[#24313C] leading-snug break-words whitespace-normal">
                              {p.name}
                            </h2>
                            <p className="text-sm text-[#6B7682] tabular-nums break-words whitespace-normal">
                              距住家約{' '}
                              {meters >= 1000
                                ? `${(meters / 1000).toFixed(1)} 公里`
                                : `${meters} 公尺`}{' '}
                              · 步行約 {walkMinutes} 分鐘
                            </p>
                            <p className="rounded-xl bg-[#FBF1EB] px-3.5 py-2.5 text-sm font-bold text-[#7A3F21] leading-relaxed break-words whitespace-normal">
                              {p.offerHeadline}
                            </p>
                          </div>

                          <div className="space-y-3">
                            {/* Single Solid Orange Primary CTA on Pharmacy Screen */}
                            {alreadyClaimed ? (
                              <AccessibleButton
                                type="button"
                                variant="secondary"
                                fullWidth
                                elderMode={elderMode}
                                data-testid="pharmacy-coupon-cta-btn"
                                onClick={() => onChangeSubTab('vouchers')}
                              >
                                <CheckCircle2 className="h-4 w-4 text-[#4A6B82] shrink-0" />
                                <span>已領取優惠券・前往查看</span>
                              </AccessibleButton>
                            ) : (
                              <AccessibleButton
                                type="button"
                                variant="orange"
                                fullWidth
                                elderMode={elderMode}
                                data-testid="pharmacy-coupon-cta-btn"
                                disabled={claimingId === p.pharmacyId}
                                onClick={() => void handleClaimCoupon(p)}
                              >
                                {claimingId === p.pharmacyId ? (
                                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                ) : (
                                  <Ticket className="h-4 w-4 shrink-0" />
                                )}
                                <span>領取優惠券</span>
                              </AccessibleButton>
                            )}

                            {/* Quiet Secondary Action: Bind Prescription to Pharmacy */}
                            {careeRx.length === 1 &&
                              (() => {
                                const rx = careeRx[0];
                                const isBound =
                                  rx.selectedPharmacyId === p.pharmacyId;
                                return (
                                  <AccessibleButton
                                    type="button"
                                    variant="secondary"
                                    fullWidth
                                    elderMode={elderMode}
                                    onClick={() =>
                                      handleConfirmPharmacyForRx(
                                        rx.prescriptionId,
                                        p
                                      )
                                    }
                                  >
                                    <Store className="h-4 w-4 shrink-0 text-[#4A6B82]" />
                                    <span>
                                      {isBound
                                        ? `已設為「${rx.title}」領藥藥局`
                                        : `設為「${rx.title}」領藥藥局`}
                                    </span>
                                  </AccessibleButton>
                                );
                              })()}

                            {careeRx.length >= 2 && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => setShowRxBinder((v) => !v)}
                                  className="w-full min-h-[44px] rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] text-[#24313C] px-4 py-2 text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                                >
                                  <span>設為常用領藥藥局（{careeRx.length} 筆慢箋）</span>
                                  {showRxBinder ? (
                                    <ChevronUp className="h-4 w-4 text-[#6B7682] shrink-0" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4 text-[#6B7682] shrink-0" />
                                  )}
                                </button>

                                {showRxBinder && (
                                  <div className="mt-2.5 space-y-2">
                                    {careeRx.map((rx) => {
                                      const isBound =
                                        rx.selectedPharmacyId === p.pharmacyId;
                                      return (
                                        <div
                                          key={`bind-rx-${rx.prescriptionId}`}
                                          className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 flex items-center justify-between gap-3"
                                        >
                                          <p className="text-sm font-bold text-[#24313C] min-w-0 break-words whitespace-normal">
                                            {rx.title}
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleConfirmPharmacyForRx(
                                                rx.prescriptionId,
                                                p
                                              )
                                            }
                                            className="rounded-lg bg-[#EFECE5] hover:bg-[#E5E0D6] text-[#24313C] px-3 min-h-[40px] text-xs font-bold shrink-0 whitespace-nowrap transition-colors"
                                          >
                                            {isBound ? '已設定' : '設為此藥局'}
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })()}
            </div>
          )}

          {/* Quiet Text Link to Open Pharmacy Helper (no duplicate giant orange card) */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={onOpenPharmacyHelper}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#6B7682] hover:text-[#24313C] inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-[#4A6B82]" />
              <span>查詢營業時間或照護用品？開啟藥局小幫手</span>
            </button>
          </div>
        </section>
      )}

      {effectiveSubTab === 'vouchers' && (
        <SavedVouchersTabView
          claimedCoupons={claimedCoupons}
          elderMode={elderMode}
          onGoToPharmacies={() => onChangeSubTab('pharmacies')}
        />
      )}
    </div>
  );
}
