'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import PharmacyRagQaPanel from './PharmacyRagQaPanel';
import {
  AccessibleAlert,
  AccessibleButton,
  AccessibleCard,
} from './ui/AccessiblePrimitives';
import { formatDateTimeTw } from '@/lib/nhi-calculator';
import type { TestPersona } from '@/lib/test-personas';
import type {
  CaregiverMember,
  ClaimedAttribution,
  NonRxProduct,
  PartnerTab,
  PharmacyAnalyticsSummary,
  PharmacyKnowledgeCategory,
  PharmacyKnowledgeDoc,
  PharmacyPartner,
} from '@/lib/types';

interface PharmacyPartnerPortalProps {
  currentUser: CaregiverMember;
  activePersona: TestPersona;
  claimedCoupons: ClaimedAttribution[];
  elderMode: boolean;
  onCouponRedeemed: (attribution: ClaimedAttribution) => void;
  onOpenPersonaSheet: () => void;
  onOpenSettingsSheet: () => void;
  onKnowledgeMutated: () => void;
  children?: React.ReactNode;
}

const PARTNER_NAV_ITEMS: Array<{
  id: PartnerTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'redeem', label: '掃碼核銷', icon: ScanLine },
  { id: 'knowledge', label: '知識庫上架', icon: Upload },
  { id: 'qa', label: '問答測試', icon: MessageSquare },
];

const CATEGORY_OPTIONS: Array<{
  value: PharmacyKnowledgeCategory;
  label: string;
  placeholderNote: string;
}> = [
  {
    value: 'NON_RX_PRODUCTS',
    label: '最新上架：合法非處方照護用品',
    placeholderNote: '例：憑碼折抵 $100（門市價 $880）',
  },
  {
    value: 'BUSINESS_HOURS',
    label: '最新公告：營業時間／假日調劑時段',
    placeholderNote: '例：週日 09:00–13:00 加開慢箋領藥',
  },
  {
    value: 'CHRONIC_RX_RULES',
    label: '慢箋預約與家屬代領新規則',
    placeholderNote: '例：提前 2 天來電預約到店免等',
  },
  {
    value: 'FACILITIES',
    label: '無障礙／親子友善設施更新',
    placeholderNote: '例：新增電動門斜坡與輪椅專屬候藥位',
  },
  {
    value: 'PROMO_AND_GUIDE',
    label: '最新優惠碼活動規則與門市說明',
    placeholderNote: '例：出示 QR/條碼滿千折百（14天內有效）',
  },
];

const CATEGORY_LABEL_MAP: Record<PharmacyKnowledgeCategory, string> = {
  BUSINESS_HOURS: '營業時間與時段',
  CHRONIC_RX_RULES: '慢箋預約規則',
  FACILITIES: '無障礙／親子設施',
  NON_RX_PRODUCTS: '合法非處方用品',
  PROMO_AND_GUIDE: '優惠規則與說明',
};

const STORE_FALLBACK_NAME: Record<string, string> = {
  'ph-daan-01': '安康鄰里社區藥局（大安仁愛店）',
  'ph-daan-02': '禾心親子健康藥局（大安和平店）',
  'ph-xinyi-03': '信義樂齡友善藥局（莊敬店）',
};

export default function PharmacyPartnerPortal({
  currentUser,
  activePersona,
  claimedCoupons,
  elderMode,
  onCouponRedeemed,
  onOpenPersonaSheet,
  onOpenSettingsSheet,
  onKnowledgeMutated,
  children,
}: PharmacyPartnerPortalProps) {
  const pharmacyId = currentUser.linkedPharmacyId ?? 'ph-daan-01';
  const [activeTab, setActiveTab] = useState<PartnerTab>('redeem');
  const [showGuide, setShowGuide] = useState(false);

  // Strictly pharmacy-scoped redeem & analytics state
  const [storeInfo, setStoreInfo] = useState<PharmacyPartner | null>(null);
  const [scanInput, setScanInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [analytics, setAnalytics] = useState<PharmacyAnalyticsSummary[]>([]);
  const [recentAttributions, setRecentAttributions] = useState<ClaimedAttribution[]>(
    []
  );
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Strictly pharmacy-scoped RAG Knowledge Base state
  const [kbDocs, setKbDocs] = useState<PharmacyKnowledgeDoc[]>([]);
  const [loadingKb, setLoadingKb] = useState(false);
  const [kbCategory, setKbCategory] =
    useState<PharmacyKnowledgeCategory>('NON_RX_PRODUCTS');
  const [kbProductCat, setKbProductCat] =
    useState<NonRxProduct['category']>('ELDER_CARE');
  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');
  const [kbPriceOrOffer, setKbPriceOrOffer] = useState('');
  const [kbKeywords, setKbKeywords] = useState('');
  const [syncToCard, setSyncToCard] = useState(true);
  const [uploadingKb, setUploadingKb] = useState(false);
  const [kbFeedback, setKbFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const storeName =
    storeInfo?.name ?? STORE_FALLBACK_NAME[pharmacyId] ?? '合作社區藥局';
  const storeDistrict = storeInfo?.district ?? '台北市大安區';
  const personaDisplayName =
    activePersona.name.split('（')[0].trim() || currentUser.displayName;

  const fetchAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const res = await fetch(
        `/api/v1/ads/conversions/redeem?pharmacyId=${encodeURIComponent(pharmacyId)}`
      );
      if (res.ok) {
        const data = await res.json();
        setStoreInfo(data.pharmacy ?? null);
        setAnalytics(data.metrics ?? []);
        setRecentAttributions(data.recentAttributions ?? []);
      }
    } finally {
      setLoadingAnalytics(false);
    }
  }, [pharmacyId]);

  const fetchKnowledge = useCallback(async () => {
    setLoadingKb(true);
    try {
      const res = await fetch(
        `/api/v1/pharmacy/knowledge?pharmacyId=${encodeURIComponent(
          pharmacyId
        )}&includePlatformGuide=false`
      );
      if (res.ok) {
        const data = await res.json();
        setKbDocs(data.docs ?? []);
      }
    } finally {
      setLoadingKb(false);
    }
  }, [pharmacyId]);

  // Load strictly scoped store data for this pharmacyId
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [analyticsRes, kbRes] = await Promise.all([
          fetch(
            `/api/v1/ads/conversions/redeem?pharmacyId=${encodeURIComponent(pharmacyId)}`
          ),
          fetch(
            `/api/v1/pharmacy/knowledge?pharmacyId=${encodeURIComponent(
              pharmacyId
            )}&includePlatformGuide=false`
          ),
        ]);
        if (cancelled) return;
        if (analyticsRes.ok) {
          const data = await analyticsRes.json();
          setStoreInfo(data.pharmacy ?? null);
          setAnalytics(data.metrics ?? []);
          setRecentAttributions(data.recentAttributions ?? []);
        }
        if (kbRes.ok) {
          const data = await kbRes.json();
          setKbDocs(data.docs ?? []);
        }
      } catch {
        // User can manually retry via refresh button
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pharmacyId]);

  const executeRedeem = async (codeToRedeem: string) => {
    const cleanCode = codeToRedeem.trim().toUpperCase();
    if (!cleanCode) return;
    setRedeeming(true);
    setRedeemFeedback(null);

    try {
      const res = await fetch('/api/v1/ads/conversions/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          couponCode: cleanCode,
          pharmacyId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRedeemFeedback({
          type: 'error',
          message:
            data.errorCode === 'PHARMACY_MISMATCH'
              ? data.error || '非本店優惠碼'
              : data.error || '核銷失敗',
        });
      } else {
        onCouponRedeemed(data.attribution);
        setAnalytics(data.analytics?.metrics ?? []);
        setRecentAttributions(data.analytics?.recentAttributions ?? []);
        setRedeemFeedback({
          type: 'success',
          message: `掃描核銷成功！代碼 ${data.attribution.couponCode} 已寫入「${data.attribution.pharmacyName}」去識別化成交紀錄。`,
        });
      }
    } finally {
      setRedeeming(false);
    }
  };

  const handleUploadKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    setKbFeedback(null);
    setUploadingKb(true);

    try {
      const res = await fetch('/api/v1/pharmacy/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacyId,
          category: kbCategory,
          title: kbTitle,
          content: kbContent,
          priceOrOfferNote: kbPriceOrOffer,
          keywords: kbKeywords
            .split(/[,，、\s]+/)
            .map((k) => k.trim())
            .filter(Boolean),
          updatedBy: currentUser.displayName,
          syncToRecommendationCard: syncToCard,
          productCategory: kbProductCat,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKbFeedback({
          type: 'error',
          message: data.error || '上架失敗，請檢查欄位內容。',
        });
      } else {
        setKbDocs(data.docs ?? []);
        setKbTitle('');
        setKbContent('');
        setKbPriceOrOffer('');
        setKbKeywords('');
        onKnowledgeMutated();
        setKbFeedback({
          type: 'success',
          message: `已成功上架至「${storeName}」專屬 RAG 知識庫（編號 ${data.doc.docId}）並即時生效！`,
        });
      }
    } finally {
      setUploadingKb(false);
    }
  };

  const handleDeleteKnowledge = async (docId: string) => {
    const res = await fetch(
      `/api/v1/pharmacy/knowledge?docId=${encodeURIComponent(
        docId
      )}&pharmacyId=${encodeURIComponent(pharmacyId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const data = await res.json();
      setKbDocs(data.docs ?? []);
      onKnowledgeMutated();
    }
  };

  const fillQuickUploadSample = (kind: 'product' | 'hours' | 'violation') => {
    setKbFeedback(null);
    const isHexin = pharmacyId === 'ph-daan-02';
    if (kind === 'product') {
      setKbCategory('NON_RX_PRODUCTS');
      setKbProductCat(isHexin ? 'FAMILY_CHILD' : 'ELDER_CARE');
      if (isHexin) {
        setKbTitle('兒童溫和保濕護唇與秋冬修護組');
        setKbContent(
          `${storeName} 2026 冬季新上架合法非處方親子居家保濕組：無香精溫和配方，適合學齡前孩童日常臉頰與唇部滋潤（非醫療療效），出示好家在優惠條碼享門市滿額折抵 $50。`
        );
        setKbPriceOrOffer('門市特惠 $480｜憑條碼折 $50');
        setKbKeywords('兒童保濕, 親子新品, 護唇, 冬季修護');
      } else {
        setKbTitle('長輩防滑保暖護膝與居家暖足襪禮盒');
        setKbContent(
          `${storeName} 2026 冬季新上架合法非處方長輩居家照護組合：包含高彈力防滑止滑暖足襪兩雙與透氣保暖護膝一組。無醫療療效宣稱，適合長輩冬天清晨起床保暖防滑，出示好家在 QR Code 或條碼再折抵 $100。`
        );
        setKbPriceOrOffer('門市特惠 $790｜憑條碼折 $100');
        setKbKeywords('暖足襪, 防滑, 護膝, 冬季新品, 長輩保暖');
      }
    } else if (kind === 'hours') {
      setKbCategory('BUSINESS_HOURS');
      setKbTitle('週日上午限定加開「慢箋快速領藥窗口」');
      setKbContent(
        `因應社區家屬週末代領需求，${storeName} 即日起每週日上午 09:00–12:30 加開慢箋預約領藥專屬窗口。請提前於週六 18:00 前來電預約，週日上午到店出示健保卡與處方箋即可快速領取。`
      );
      setKbPriceOrOffer('週日 09:00–12:30 加開領藥');
      setKbKeywords('週日營業, 假日領藥, 週末慢箋, 加開時段');
    } else {
      setKbCategory('NON_RX_PRODUCTS');
      setKbTitle('降血壓處方藥買一送一特價促銷');
      setKbContent(
        '本週來店購買高血壓處方藥特價促銷買一送一，保證根治高血壓免再看醫師。'
      );
      setKbPriceOrOffer('處方藥特價 5 折');
      setKbKeywords('處方藥促銷');
    }
  };

  const myMetric = analytics.find((m) => m.pharmacyId === pharmacyId);
  // Strictly filter claimedCoupons to ONLY THIS pharmacy!
  const ownClaimedCoupons = claimedCoupons.filter(
    (c) => c.pharmacyId === pharmacyId
  );
  const activeScannableCodes = [
    ...recentAttributions,
    ...ownClaimedCoupons.filter(
      (c) => !recentAttributions.some((r) => r.couponCode === c.couponCode)
    ),
  ].slice(0, 6);
  const newestUploadedDoc = kbDocs.find((d) => d.isNewlyUploaded);
  const selectedCategoryMeta =
    CATEGORY_OPTIONS.find((c) => c.value === kbCategory) ?? CATEGORY_OPTIONS[0];

  return (
    <div
      className={`h-full w-full bg-[#E5DDD0] xl:py-4 xl:px-4 flex items-center justify-center overflow-hidden ${
        elderMode ? 'elder-mode' : ''
      }`}
    >
      {/* Responsive App Shell: Full-bleed Mobile & Tablet + Framed Desktop */}
      <div className="relative w-full h-full xl:max-w-[1160px] xl:h-[calc(100dvh-2rem)] xl:max-h-[920px] xl:rounded-[28px] xl:border xl:border-[#D9D0C3] xl:shadow-[0_20px_56px_rgba(36,49,60,0.14)] flex flex-col overflow-hidden bg-[#F7F4EE] text-[#24313C]">
        {/* 1. Compact Single-Row Pharmacy Partner Header (ZERO Patient Names!) */}
        <header className="shrink-0 z-30 bg-[#FFFEFC] border-b border-[#E6DFD3]">
          <div className="max-w-5xl mx-auto px-3.5 md:px-6 min-h-[64px] md:min-h-[72px] py-2 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2.5 min-w-0">
              <span className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#F7E3BA] via-[#E9B785] to-[#D48A5E] flex items-center justify-center shadow-sm border border-[#E4C293] shrink-0">
                <Store className="h-5 w-5 text-[#3E2414]" />
              </span>
              <span className="flex flex-col min-w-0">
                <span className="text-xl font-extrabold tracking-tight text-[#2B4354] leading-none truncate">
                  好家在
                </span>
                <span className="text-[11px] font-bold text-[#8C4E2B] mt-1 leading-none truncate">
                  合作藥局端
                </span>
              </span>
            </div>

            {/* Right: Compact Role Name Capsule + Settings Button (Single Row) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenPersonaSheet}
                title={`切換測試角色：${activePersona.code} ${activePersona.name}`}
                aria-label={`目前角色 ${activePersona.code} ${activePersona.name}，點擊切換測試角色`}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-2.5 sm:px-3 rounded-full border-2 border-[#D48A5E] bg-[#FBF1EB] text-[#8C4E2B] font-extrabold text-xs sm:text-sm hover:bg-[#F5E0D2] active:scale-95 transition-all shrink-0 max-w-[150px] sm:max-w-[200px]"
              >
                <span className="h-4 min-w-[18px] px-1 rounded-full bg-[#B5653B] text-white text-[9px] font-mono font-bold flex items-center justify-center shrink-0">
                  {activePersona.code.replace('角色', '').trim()}
                </span>
                <span className="truncate whitespace-nowrap">
                  {personaDisplayName}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenSettingsSheet}
                aria-label="開啟功能設定"
                className="h-11 w-11 rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] text-[#3C4A56] flex items-center justify-center hover:bg-[#F7F4EE] active:scale-95 transition-all shrink-0"
              >
                <SlidersHorizontal className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Strictly Isolated Store Identity Strip */}
          <div className="border-t border-[#F0EAE0] bg-[#FAF7F2]">
            <div className="max-w-5xl mx-auto px-3.5 md:px-6 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs md:text-sm">
                <span className="font-bold text-[#24313C] truncate">{storeName}</span>
                <span className="font-semibold text-[#4A6B82] shrink-0">
                  {currentUser.displayName}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] md:text-xs font-semibold text-[#4A6B82]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  僅存取本店資料（{pharmacyId}）· 嚴格隔離他店與病患個資
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* 2. Scrollable Partner Workspace */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
          <div className="max-w-5xl mx-auto px-3.5 md:px-6 py-4 md:py-6 pb-8 space-y-5">
            {/* Collapsible Test Scenario Guide */}
            <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4]/85 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  className="text-left text-xs font-bold text-[#5E4314] min-h-[30px]"
                >
                  {activePersona.code} 情境驗收步驟（{showGuide ? '收合' : '展開'}）
                </button>
                <button
                  type="button"
                  onClick={onOpenPersonaSheet}
                  className="text-xs font-bold text-[#8C4E2B] hover:underline whitespace-nowrap"
                >
                  切換藥局／家庭角色
                </button>
              </div>
              {showGuide && (
                <ul className="mt-2 pt-2 border-t border-[#E5D3A3]/70 list-disc pl-4 space-y-1 text-xs text-[#6E4F1A]">
                  {activePersona.verificationSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              )}
            </div>

            {storeInfo && (
              <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFEFC] px-3.5 py-2.5 text-xs text-[#5B6874] flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#B5653B] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-bold text-[#24313C]">{storeInfo.address}</p>
                  <p className="tabular-nums mt-0.5">
                    {storeInfo.phone} · {storeInfo.businessHours}
                  </p>
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={`${pharmacyId}-${activeTab}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {/* TAB 1: SCAN & REDEEM + OWN-STORE ANALYTICS */}
                {activeTab === 'redeem' && (
                  <div className="space-y-5">
                    {/* Mobile 2x2 / Tablet 4-col KPI Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                      <AccessibleCard className="p-3.5 space-y-0.5">
                        <p className="text-xs font-semibold text-[#5B6874]">
                          本店曝光次數
                        </p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-[#24313C]">
                          {myMetric?.impressions ?? 0}
                        </p>
                      </AccessibleCard>
                      <AccessibleCard className="p-3.5 space-y-0.5">
                        <p className="text-xs font-semibold text-[#5B6874]">
                          本店領券數
                        </p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-[#4A6B82]">
                          {myMetric?.clicksAndClaims ?? 0}
                        </p>
                      </AccessibleCard>
                      <AccessibleCard tone="apricot" className="p-3.5 space-y-0.5">
                        <p className="text-xs font-semibold text-[#8C4E2B]">
                          門市掃碼核銷
                        </p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-[#8C4E2B]">
                          {myMetric?.redemptions ?? 0}
                        </p>
                      </AccessibleCard>
                      <AccessibleCard tone="mist" className="p-3.5 space-y-0.5">
                        <p className="text-xs font-semibold text-[#344E61]">
                          本店核銷轉換率
                        </p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-[#344E61]">
                          {(myMetric?.conversionRatePercent ?? 0).toFixed(1)}%
                        </p>
                      </AccessibleCard>
                    </div>

                    {/* Barcode / QR Scanner Card */}
                    <AccessibleCard className="space-y-4">
                      <div className="space-y-1">
                        <h1 className="text-base font-bold text-[#24313C] flex items-center gap-2">
                          <ScanLine className="h-5 w-5 text-[#4A6B82]" />
                          <span>本店 QR Code / 條碼掃描核銷</span>
                        </h1>
                        <p className="text-xs text-[#5B6874] leading-relaxed">
                          掃描家屬手機條碼核銷；若誤刷其他藥局的優惠碼，系統將立即攔截（跨店保護）。
                        </p>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void executeRedeem(scanInput);
                        }}
                        className="space-y-3"
                      >
                        <input
                          type="text"
                          value={scanInput}
                          onChange={(e) => setScanInput(e.target.value.toUpperCase())}
                          placeholder={
                            pharmacyId === 'ph-daan-02'
                              ? '例：CARE-HEXP-5201'
                              : '例：CARE-DAAN-8821'
                          }
                          className="w-full rounded-2xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[48px] font-mono text-sm font-bold tracking-wider uppercase text-[#24313C]"
                        />

                        <AccessibleButton
                          type="submit"
                          variant="blue"
                          fullWidth
                          elderMode={elderMode}
                          disabled={redeeming || !scanInput.trim()}
                        >
                          {redeeming ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          <span>驗證並完成本店核銷</span>
                        </AccessibleButton>
                      </form>

                      {redeemFeedback && (
                        <AccessibleAlert
                          tone={redeemFeedback.type === 'success' ? 'mist' : 'rose'}
                        >
                          {redeemFeedback.message}
                        </AccessibleAlert>
                      )}

                      {/* Own-Store Scannable Codes ONLY */}
                      <div className="pt-3 border-t border-[#EFE9DD] space-y-2.5">
                        <p className="text-xs font-bold text-[#3C4A56]">
                          本店有效優惠碼（點擊模擬掃碼，僅顯示本店代碼）：
                        </p>
                        {activeScannableCodes.length === 0 ? (
                          <p className="text-xs text-[#6A7682] py-2">
                            本店目前尚無待核銷代碼。
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {activeScannableCodes.map((c) => (
                              <div
                                key={c.attributionId}
                                className="rounded-2xl border border-[#E6DFD3] bg-[#F7F4EE]/75 p-3 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-bold text-[#24313C] truncate">
                                    {c.couponCode}
                                  </p>
                                  <p className="text-[11px] text-[#5B6874]">
                                    {c.status === 'REDEEMED'
                                      ? '已核銷'
                                      : '待掃描核銷'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={redeeming}
                                  onClick={() => {
                                    setScanInput(c.couponCode);
                                    void executeRedeem(c.couponCode);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-xl border border-[#4A6B82]/30 bg-[#FFFEFC] px-3 min-h-[38px] text-xs font-bold text-[#344E61] hover:bg-[#EDF3F7] whitespace-nowrap shrink-0"
                                >
                                  <ScanLine className="h-3.5 w-3.5" />
                                  <span>
                                    {c.status === 'REDEEMED' ? '測重複' : '模擬掃碼'}
                                  </span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </AccessibleCard>

                    {/* Own-Store De-identified Conversion Report */}
                    <AccessibleCard className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[#24313C] flex items-center gap-2">
                          <BarChart3 className="h-5 w-5 text-[#B5653B]" />
                          <span>本店去識別化核銷明細</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => void fetchAnalytics()}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#4A6B82] hover:underline min-h-[36px]"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              loadingAnalytics ? 'animate-spin' : ''
                            }`}
                          />
                          <span>更新</span>
                        </button>
                      </div>

                      {recentAttributions.length === 0 ? (
                        <p className="text-xs text-[#6A7682]">
                          本店目前尚無核銷紀錄。
                        </p>
                      ) : (
                        <div className="divide-y divide-[#EFE9DD]">
                          {recentAttributions.slice(0, 6).map((item) => (
                            <div
                              key={item.attributionId}
                              className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums"
                            >
                              <span className="font-mono font-bold text-[#24313C]">
                                {item.couponCode}
                              </span>
                              <span
                                className={
                                  item.status === 'REDEEMED'
                                    ? 'font-bold text-[#4A6B82]'
                                    : 'font-semibold text-[#8C4E2B]'
                                }
                              >
                                {item.status === 'REDEEMED'
                                  ? `已核銷 ${formatDateTimeTw(item.redeemedAt)}`
                                  : '待掃描核銷'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </AccessibleCard>
                  </div>
                )}

                {/* TAB 2: OWN-STORE RAG KNOWLEDGE BASE UPLOAD & LIST */}
                {activeTab === 'knowledge' && (
                  <div className="space-y-5">
                    <AccessibleCard className="space-y-4">
                      <div className="space-y-1">
                        <h1 className="text-base font-bold text-[#24313C] flex items-center gap-2">
                          <Upload className="h-5 w-5 text-[#B5653B]" />
                          <span>本店最新上架資訊（RAG 知識庫）</span>
                        </h1>
                        <p className="text-xs text-[#5B6874] leading-relaxed">
                          上架「{storeName}」最新營業時間、慢箋規則、設施或合法非處方用品。送出後立即同步至本店知識庫與推薦卡片。
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4]/75 p-3 space-y-2">
                        <p className="text-xs font-bold text-[#5E4314]">
                          一鍵帶入測試範例：
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => fillQuickUploadSample('product')}
                            className="rounded-xl border border-[#E5D3A3] bg-[#FFFEFC] px-2.5 min-h-[36px] text-xs font-bold text-[#5E4314]"
                          >
                            新品上架範例
                          </button>
                          <button
                            type="button"
                            onClick={() => fillQuickUploadSample('hours')}
                            className="rounded-xl border border-[#E5D3A3] bg-[#FFFEFC] px-2.5 min-h-[36px] text-xs font-bold text-[#5E4314]"
                          >
                            週日加開領藥
                          </button>
                          <button
                            type="button"
                            onClick={() => fillQuickUploadSample('violation')}
                            className="rounded-xl border border-[#E7BEBE] bg-[#FDF2F2] px-2.5 min-h-[36px] text-xs font-bold text-[#7A2828]"
                          >
                            測處方藥攔截
                          </button>
                        </div>
                      </div>

                      <form onSubmit={handleUploadKnowledge} className="space-y-3.5">
                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-[#3C4A56]">
                            知識庫資訊分類
                          </label>
                          <select
                            value={kbCategory}
                            onChange={(e) =>
                              setKbCategory(
                                e.target.value as PharmacyKnowledgeCategory
                              )
                            }
                            className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm font-medium text-[#24313C]"
                          >
                            {CATEGORY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {kbCategory === 'NON_RX_PRODUCTS' && (
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-[#3C4A56]">
                              非處方用品族群分類
                            </label>
                            <select
                              value={kbProductCat}
                              onChange={(e) =>
                                setKbProductCat(
                                  e.target.value as NonRxProduct['category']
                                )
                              }
                              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm font-medium text-[#24313C]"
                            >
                              <option value="ELDER_CARE">長者居家照護與輔具</option>
                              <option value="FAMILY_CHILD">婦幼親子日常照護</option>
                              <option value="HOME_HEALTH">居家健康量測用品</option>
                            </select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-[#3C4A56]">
                            上架標題（必填）
                          </label>
                          <input
                            type="text"
                            required
                            value={kbTitle}
                            onChange={(e) => setKbTitle(e.target.value)}
                            placeholder="例：冬季防滑暖足襪禮盒"
                            className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[46px] text-sm text-[#24313C]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-[#3C4A56]">
                            詳細說明（供 RAG 精準引用，必填）
                          </label>
                          <textarea
                            required
                            rows={3}
                            value={kbContent}
                            onChange={(e) => setKbContent(e.target.value)}
                            placeholder="請填寫實際服務時段、預約規定或非處方用品特色"
                            className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 py-2.5 text-sm text-[#24313C] leading-relaxed"
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-[#3C4A56]">
                              價格／時段／優惠備註（選填）
                            </label>
                            <input
                              type="text"
                              value={kbPriceOrOffer}
                              onChange={(e) => setKbPriceOrOffer(e.target.value)}
                              placeholder={selectedCategoryMeta.placeholderNote}
                              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[44px] text-sm text-[#24313C]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-[#3C4A56]">
                              檢索關鍵字（選填，逗號分隔）
                            </label>
                            <input
                              type="text"
                              value={kbKeywords}
                              onChange={(e) => setKbKeywords(e.target.value)}
                              placeholder="例：暖足襪, 防滑, 冬季"
                              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3 min-h-[44px] text-sm text-[#24313C]"
                            />
                          </div>
                        </div>

                        <label className="flex items-start gap-2 rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/70 p-3 text-xs text-[#2B4354] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={syncToCard}
                            onChange={(e) => setSyncToCard(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-[#4A6B82] text-[#4A6B82] shrink-0"
                          />
                          <span>同步更新至消費者端本店推薦卡片</span>
                        </label>

                        {kbFeedback && (
                          <AccessibleAlert
                            tone={kbFeedback.type === 'success' ? 'mist' : 'rose'}
                          >
                            {kbFeedback.message}
                          </AccessibleAlert>
                        )}

                        <AccessibleButton
                          type="submit"
                          variant="orange"
                          fullWidth
                          elderMode={elderMode}
                          disabled={uploadingKb || !kbTitle.trim() || !kbContent.trim()}
                        >
                          {uploadingKb ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          <span>合規檢核並上架至本店知識庫</span>
                        </AccessibleButton>
                      </form>
                    </AccessibleCard>

                    {/* Own-Store Live Knowledge Base Directory ONLY */}
                    <AccessibleCard className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold text-[#24313C] flex items-center gap-2">
                            <BookOpen className="h-5 w-5 text-[#4A6B82]" />
                            <span>本店生效知識庫（{kbDocs.length} 筆）</span>
                          </h2>
                          <p className="text-xs text-[#5B6874] mt-0.5">
                            僅顯示「{storeName}」專屬條目，不含其他藥局資料
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void fetchKnowledge()}
                          className="text-xs font-bold text-[#4A6B82] hover:underline min-h-[36px]"
                        >
                          更新
                        </button>
                      </div>

                      {loadingKb ? (
                        <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#5B6874]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>載入本店知識庫...</span>
                        </div>
                      ) : kbDocs.length === 0 ? (
                        <p className="text-xs text-[#6A7682]">本店尚無條目。</p>
                      ) : (
                        <div className="space-y-3">
                          {kbDocs.map((doc) => (
                            <article
                              key={doc.docId}
                              className={`rounded-2xl border p-3.5 space-y-2 ${
                                doc.isNewlyUploaded
                                  ? 'border-[#E8CBB9] bg-[#FBF1EB]/60'
                                  : 'border-[#E6DFD3] bg-[#F7F4EE]/55'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-0.5 min-w-0">
                                  <p className="text-[11px] font-semibold text-[#5B6874] flex flex-wrap items-center gap-x-1.5">
                                    <span className="font-mono font-bold text-[#4A6B82]">
                                      {doc.docId}
                                    </span>
                                    <span>·</span>
                                    <span>{CATEGORY_LABEL_MAP[doc.category]}</span>
                                    {doc.isNewlyUploaded && (
                                      <span className="font-bold text-[#B5653B]">
                                        · 最新上架
                                      </span>
                                    )}
                                  </p>
                                  <h3 className="text-sm font-bold text-[#24313C] leading-snug">
                                    {doc.title}
                                  </h3>
                                </div>

                                {doc.isNewlyUploaded && (
                                  <button
                                    type="button"
                                    aria-label="下架此條目"
                                    onClick={() => void handleDeleteKnowledge(doc.docId)}
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#7A2828] hover:bg-[#FDF2F2] shrink-0"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>

                              <p className="text-xs text-[#3C4A56] leading-relaxed">
                                {doc.content}
                              </p>

                              {doc.priceOrOfferNote && (
                                <p className="text-xs font-bold text-[#8C4E2B]">
                                  備註：{doc.priceOrOfferNote}
                                </p>
                              )}

                              <p className="text-[11px] text-[#6A7682] pt-1 border-t border-[#E6DFD3]/70 tabular-nums">
                                更新者：{doc.updatedBy} ·{' '}
                                {formatDateTimeTw(doc.updatedAt)}
                              </p>
                            </article>
                          ))}
                        </div>
                      )}
                    </AccessibleCard>
                  </div>
                )}

                {/* TAB 3: OWN-STORE RAG QA SANDBOX */}
                {activeTab === 'qa' && (
                  <PharmacyRagQaPanel
                    key={pharmacyId}
                    audience="PHARMACY_PARTNER"
                    pharmacyId={pharmacyId}
                    district={storeDistrict}
                    elderMode={elderMode}
                    knowledgeCount={kbDocs.length}
                    latestUploadedTitle={newestUploadedDoc?.title}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* 3. In-Flow Bottom 3-Tab Partner Navigation */}
        <nav
          aria-label="藥局端主功能列"
          className="relative shrink-0 z-40 w-full bg-[#FFFEFC] border-t-2 border-[#E2D8C7] shadow-[0_-4px_18px_rgba(36,49,60,0.09)] pb-safe"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-3 h-[68px] md:h-[74px] items-center px-2 md:px-4 gap-1 md:gap-2">
            {PARTNER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.97] ${
                    isActive
                      ? 'bg-[#FBF1EB] text-[#8C4E2B] font-bold'
                      : 'text-[#5B6874] hover:bg-[#F7F4EE] hover:text-[#24313C]'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      isActive ? 'text-[#B5653B]' : 'text-[#6A7682]'
                    }`}
                  />
                  <span className="text-xs leading-none whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Contained Overlay Sheets inside Phone Frame */}
        {children}
      </div>
    </div>
  );
}
