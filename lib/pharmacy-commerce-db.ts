import type {
  AgeGroup,
  ClaimedAttribution,
  Gender,
  NonRxProduct,
  PharmacyAnalyticsSummary,
  PharmacyPartner,
} from './types';

/**
 * 嚴格資料隔離（PRD 6 & 8）：
 * 此模組代表獨立的「General Profile & Commerce/Ad DB」，
 * 僅保存合作藥局資訊、經《藥事法》合規審核之非處方用品、
 * 去識別化導流事件與優惠碼核銷帳務。
 * 絕對禁止接觸任何 Sensitive Health DB（病史、過敏、病歷、慢箋藥品內容）。
 */

function createInitialPartnerPharmacies(): PharmacyPartner[] {
  return [
    {
      pharmacyId: 'ph-daan-01',
      name: '安康鄰里社區藥局（大安仁愛店）',
      district: '台北市大安區',
      address: '台北市大安區仁愛路四段 112 巷 18 號',
      businessHours: '週一至週六 08:30 – 21:30',
      phone: '02-2708-4512',
      imageUrl: '/images/pharmacy_daan_storefront.jpg',
      adDisclosureLabel: '合作推薦',
      services: [
        'CHRONIC_RX_RESERVATION',
        'ACCESSIBLE_ENTRANCE',
        'ELDER_CARE_SUPPLIES',
      ],
      targetAgeGroups: ['SENIOR_65_PLUS', 'ADULT_18_64'],
      complianceApproved: true,
      offerHeadline: '預約慢箋領藥免久候・長者居家保健用品滿千折百',
      mapCoords: { x: 52, y: 45, landmark: '仁愛圓環旁' },
      promotedNonRxProducts: [
        {
          productId: 'prod-bp-01',
          title: '上臂式大字體語音血壓計（居家健康監測）',
          category: 'HOME_HEALTH',
          priceNote: '門市合作價 $1,680',
          isPrescriptionDrug: false,
        },
        {
          productId: 'prod-pill-02',
          title: '七日四時段大字體分藥盒（附防誤開卡榫）',
          category: 'ELDER_CARE',
          priceNote: '憑碼折抵 $50',
          isPrescriptionDrug: false,
        },
      ],
    },
    {
      pharmacyId: 'ph-daan-02',
      name: '禾心親子健康藥局（師大和平店）',
      district: '台北市大安區',
      address: '台北市大安區和平東路一段 184 號 1 樓',
      businessHours: '每日 09:00 – 22:00',
      phone: '02-2367-8821',
      imageUrl: '/images/pharmacy_family_care_counter.jpg',
      adDisclosureLabel: '合作推薦',
      services: [
        'CHRONIC_RX_RESERVATION',
        'FAMILY_CHILD_FRIENDLY',
        'ACCESSIBLE_ENTRANCE',
      ],
      targetAgeGroups: ['CHILD_0_12', 'TEEN_13_17', 'ADULT_18_64', 'SENIOR_65_PLUS'],
      complianceApproved: true,
      offerHeadline: '親子友善空間・家庭常備照護與婦幼保健滿額贈體驗禮',
      mapCoords: { x: 38, y: 68, landmark: '師大公園斜對面' },
      promotedNonRxProducts: [
        {
          productId: 'prod-kid-01',
          title: '紅外線耳溫槍專用拋棄式耳套補充組',
          category: 'FAMILY_CHILD',
          priceNote: '門市優惠 $220',
          isPrescriptionDrug: false,
        },
        {
          productId: 'prod-kid-02',
          title: '兒童專用生理食鹽水鼻腔噴霧（無藥性潔鼻）',
          category: 'FAMILY_CHILD',
          priceNote: '憑碼享 9 折',
          isPrescriptionDrug: false,
        },
      ],
    },
    {
      pharmacyId: 'ph-xinyi-03',
      name: '康樂長照友善藥局（信義安和店）',
      district: '台北市信義區',
      address: '台北市信義區光復南路 445 號',
      businessHours: '週一至週日 09:00 – 21:00',
      phone: '02-2729-3109',
      imageUrl: '/images/pharmacy_elder_mobility_aids.jpg',
      adDisclosureLabel: '合作推薦',
      services: [
        'CHRONIC_RX_RESERVATION',
        'ACCESSIBLE_ENTRANCE',
        'ELDER_CARE_SUPPLIES',
        'FAMILY_CHILD_FRIENDLY',
      ],
      targetAgeGroups: ['SENIOR_65_PLUS', 'ADULT_18_64'],
      complianceApproved: true,
      offerHeadline: '無障礙寬敞動線・銀髮日常輔具與家庭照護用品專屬折扣',
      mapCoords: { x: 76, y: 54, landmark: '信義光復路口' },
      promotedNonRxProducts: [
        {
          productId: 'prod-aid-01',
          title: '輕量鋁合金防滑手杖（多段高度調節）',
          category: 'ELDER_CARE',
          priceNote: '憑碼折抵 $120',
          isPrescriptionDrug: false,
        },
        {
          productId: 'prod-aid-02',
          title: '低敏透氣成人照護紙尿褲量販包',
          category: 'ELDER_CARE',
          priceNote: '門市合作優惠',
          isPrescriptionDrug: false,
        },
      ],
    },
    {
      pharmacyId: 'ph-zhongzheng-04',
      name: '仁心健保社區藥局（中正南昌店）',
      district: '台北市中正區',
      address: '台北市中正區南昌路一段 82 號',
      businessHours: '週一至週六 08:30 – 21:00',
      phone: '02-2391-6420',
      imageUrl: '/images/pharmacy_daan_storefront.jpg',
      adDisclosureLabel: '合作推薦',
      services: [
        'CHRONIC_RX_RESERVATION',
        'ACCESSIBLE_ENTRANCE',
        'ELDER_CARE_SUPPLIES',
      ],
      targetAgeGroups: ['SENIOR_65_PLUS', 'ADULT_18_64'],
      complianceApproved: true,
      offerHeadline: '鄰近台大與婦幼院區・慢箋快速領藥贈分藥提醒盒',
      mapCoords: { x: 22, y: 54, landmark: '捷運中正紀念堂站 2 號出口' },
      promotedNonRxProducts: [
        {
          productId: 'prod-zz-01',
          title: '居家防滑浴室安全扶手（免鑽孔吸盤款）',
          category: 'ELDER_CARE',
          priceNote: '憑碼折抵 $80',
          isPrescriptionDrug: false,
        },
        {
          productId: 'prod-zz-02',
          title: '高透氣護膝支撐帶（日常步行保養）',
          category: 'HOME_HEALTH',
          priceNote: '門市合作價 $480',
          isPrescriptionDrug: false,
        },
      ],
    },
    {
      pharmacyId: 'ph-songshan-05',
      name: '暖陽社區照護藥局（松山民生店）',
      district: '台北市松山區',
      address: '台北市松山區民生東路四段 97 巷 6 號',
      businessHours: '每日 09:00 – 21:30',
      phone: '02-2712-9035',
      imageUrl: '/images/pharmacy_family_care_counter.jpg',
      adDisclosureLabel: '合作推薦',
      services: [
        'CHRONIC_RX_RESERVATION',
        'FAMILY_CHILD_FRIENDLY',
        'ELDER_CARE_SUPPLIES',
      ],
      targetAgeGroups: ['CHILD_0_12', 'ADULT_18_64', 'SENIOR_65_PLUS'],
      complianceApproved: true,
      offerHeadline: '民生社區慢箋預約首領禮・居家保健用品 95 折',
      mapCoords: { x: 68, y: 24, landmark: '民生社區圓環附近' },
      promotedNonRxProducts: [
        {
          productId: 'prod-ss-01',
          title: '電子式大螢幕耳溫／額溫雙用計',
          category: 'HOME_HEALTH',
          priceNote: '門市優惠 $990',
          isPrescriptionDrug: false,
        },
        {
          productId: 'prod-ss-02',
          title: '長者專用防噎斜口飲水杯組',
          category: 'ELDER_CARE',
          priceNote: '憑碼享 9 折',
          isPrescriptionDrug: false,
        },
      ],
    },
  ];
}

interface CommerceState {
  pharmacies: PharmacyPartner[];
  attributions: Map<string, ClaimedAttribution>;
  impressions: Map<string, number>;
  clicks: Map<string, number>;
  redemptions: Map<string, number>;
}

const globalForCommerce = globalThis as unknown as {
  __careCompanionCommerce?: CommerceState;
};

function getCommerceState(): CommerceState {
  if (!globalForCommerce.__careCompanionCommerce) {
    const impressions = new Map<string, number>([
      ['ph-daan-01', 184],
      ['ph-daan-02', 142],
      ['ph-xinyi-03', 96],
    ]);
    const clicks = new Map<string, number>([
      ['ph-daan-01', 21],
      ['ph-daan-02', 17],
      ['ph-xinyi-03', 11],
    ]);
    const redemptions = new Map<string, number>([
      ['ph-daan-01', 7],
      ['ph-daan-02', 5],
      ['ph-xinyi-03', 3],
    ]);

    const attributions = new Map<string, ClaimedAttribution>();
    attributions.set('CARE-DAAN-8821', {
      attributionId: 'attr-seed-001',
      pharmacyId: 'ph-daan-01',
      pharmacyName: '安康鄰里社區藥局（大安仁愛店）',
      couponCode: 'CARE-DAAN-8821',
      offerHeadline: '預約慢箋領藥免久候・長者居家保健用品滿千折百',
      claimedAt: new Date(Date.now() - 86400000).toISOString(),
      expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'ACTIVE',
      redeemedAt: null,
    });
    attributions.set('CARE-HEXP-5201', {
      attributionId: 'attr-seed-002',
      pharmacyId: 'ph-daan-02',
      pharmacyName: '禾心親子健康藥局（師大和平店）',
      couponCode: 'CARE-HEXP-5201',
      offerHeadline: '親子友善空間・家庭常備照護與婦幼保健滿額贈體驗禮',
      claimedAt: new Date(Date.now() - 43200000).toISOString(),
      expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'ACTIVE',
      redeemedAt: null,
    });
    attributions.set('CARE-XINY-6618', {
      attributionId: 'attr-seed-003',
      pharmacyId: 'ph-xinyi-03',
      pharmacyName: '康樂長照友善藥局（信義安和店）',
      couponCode: 'CARE-XINY-6618',
      offerHeadline: '無障礙寬敞動線・銀髮日常輔具與家庭照護用品專屬折扣',
      claimedAt: new Date(Date.now() - 21600000).toISOString(),
      expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'ACTIVE',
      redeemedAt: null,
    });

    globalForCommerce.__careCompanionCommerce = {
      pharmacies: createInitialPartnerPharmacies(),
      attributions,
      impressions,
      clicks,
      redemptions,
    };
  }
  return globalForCommerce.__careCompanionCommerce;
}

export function getAllPartnerPharmacies(): PharmacyPartner[] {
  return getCommerceState().pharmacies;
}

export function getPharmacyById(pharmacyId: string): PharmacyPartner | undefined {
  return getCommerceState().pharmacies.find((p) => p.pharmacyId === pharmacyId);
}

/**
 * 藥局端於知識庫上架最新合規非處方用品或優惠資訊時，
 * 即時同步更新合作藥局推薦卡片，確保消費者端卡片與 RAG 問答保持一致。
 */
export function syncUploadedItemToPharmacyCard(params: {
  pharmacyId: string;
  productTitle?: string;
  priceNote?: string;
  productCategory?: NonRxProduct['category'];
  newOfferHeadline?: string;
  newBusinessHours?: string;
}): void {
  const state = getCommerceState();
  const partner = state.pharmacies.find((p) => p.pharmacyId === params.pharmacyId);
  if (!partner) return;

  if (params.productTitle) {
    const newProduct: NonRxProduct = {
      productId: `prod-new-${Date.now()}`,
      title: `【新上架】${params.productTitle}`,
      category: params.productCategory ?? 'HOME_HEALTH',
      priceNote: params.priceNote?.trim() || '門市最新推薦',
      isPrescriptionDrug: false,
    };
    partner.promotedNonRxProducts = [
      newProduct,
      ...partner.promotedNonRxProducts.slice(0, 4),
    ];
  }

  if (params.newOfferHeadline) {
    partner.offerHeadline = params.newOfferHeadline;
  }

  if (params.newBusinessHours) {
    partner.businessHours = params.newBusinessHours;
  }
}

export function queryCompliantPharmacies(params: {
  district?: string;
  ageGroup?: AgeGroup;
  gender?: Gender;
}): PharmacyPartner[] {
  const state = getCommerceState();
  const normalizedDistrict = params.district?.trim();

  let list = state.pharmacies.filter((p) => p.complianceApproved);
  if (normalizedDistrict && normalizedDistrict !== '全部行政區') {
    const exact = list.filter((p) => p.district === normalizedDistrict);
    if (exact.length > 0) {
      list = exact;
    }
  }

  if (params.ageGroup) {
    list = [...list].sort((a, b) => {
      const aMatch = a.targetAgeGroups.includes(params.ageGroup!) ? 1 : 0;
      const bMatch = b.targetAgeGroups.includes(params.ageGroup!) ? 1 : 0;
      return bMatch - aMatch;
    });
  }

  // Record de-identified impressions
  for (const p of list) {
    state.impressions.set(p.pharmacyId, (state.impressions.get(p.pharmacyId) ?? 0) + 1);
  }

  return list;
}

export function createPharmacyAttribution(pharmacyId: string): ClaimedAttribution {
  const state = getCommerceState();
  const partner = state.pharmacies.find((p) => p.pharmacyId === pharmacyId);
  if (!partner) {
    throw new Error('找不到指定的合作藥局');
  }

  const prefix =
    pharmacyId === 'ph-daan-01'
      ? 'DAAN'
      : pharmacyId === 'ph-daan-02'
        ? 'HEXP'
        : pharmacyId === 'ph-xinyi-03'
          ? 'XINY'
          : pharmacyId === 'ph-zhongzheng-04'
            ? 'ZHZH'
            : 'SONG';
  let randomDigits = Math.floor(1000 + Math.random() * 9000);
  let couponCode = `CARE-${prefix}-${randomDigits}`;
  let attempts = 0;
  while (state.attributions.has(couponCode) && attempts < 20) {
    randomDigits = Math.floor(1000 + Math.random() * 9000);
    couponCode = `CARE-${prefix}-${randomDigits}`;
    attempts += 1;
  }
  const now = new Date();
  const expires = new Date(now.getTime() + 14 * 86400000);

  const attribution: ClaimedAttribution = {
    attributionId: `attr-${Date.now()}-${randomDigits}`,
    pharmacyId: partner.pharmacyId,
    pharmacyName: partner.name,
    couponCode,
    offerHeadline: partner.offerHeadline,
    claimedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    status: 'ACTIVE',
    redeemedAt: null,
  };

  state.attributions.set(couponCode, attribution);
  state.clicks.set(pharmacyId, (state.clicks.get(pharmacyId) ?? 0) + 1);
  return attribution;
}

export function redeemPharmacyCoupon(
  couponCode: string,
  pharmacyId?: string
):
  | { ok: true; attribution: ClaimedAttribution }
  | {
      ok: false;
      errorCode:
        | 'CODE_INVALID'
        | 'CODE_EXPIRED'
        | 'CODE_ALREADY_REDEEMED'
        | 'PHARMACY_MISMATCH';
      message: string;
    } {
  const state = getCommerceState();
  const normalized = couponCode.trim().toUpperCase();
  const record = state.attributions.get(normalized);

  if (!record) {
    return {
      ok: false,
      errorCode: 'CODE_INVALID',
      message: '查無此專屬優惠碼，請確認掃描條碼或輸入字元是否正確。',
    };
  }
  if (pharmacyId && record.pharmacyId !== pharmacyId) {
    return {
      ok: false,
      errorCode: 'PHARMACY_MISMATCH',
      message: '非本店優惠碼',
    };
  }
  if (record.status === 'REDEEMED') {
    return {
      ok: false,
      errorCode: 'CODE_ALREADY_REDEEMED',
      message: `此優惠碼已於 ${new Date(record.redeemedAt!).toLocaleString('zh-TW')} 核銷完成，不可重複使用。`,
    };
  }
  if (new Date(record.expiresAt).getTime() < Date.now()) {
    record.status = 'EXPIRED';
    return {
      ok: false,
      errorCode: 'CODE_EXPIRED',
      message: '此優惠碼已超過有效期限。',
    };
  }

  record.status = 'REDEEMED';
  record.redeemedAt = new Date().toISOString();
  state.redemptions.set(
    record.pharmacyId,
    (state.redemptions.get(record.pharmacyId) ?? 0) + 1
  );

  return { ok: true, attribution: record };
}

export function getPharmacyAnalytics(pharmacyId?: string): {
  pharmacy: PharmacyPartner | null;
  metrics: PharmacyAnalyticsSummary[];
  recentAttributions: ClaimedAttribution[];
} {
  const state = getCommerceState();
  const scopedPharmacies = pharmacyId
    ? state.pharmacies.filter((p) => p.pharmacyId === pharmacyId)
    : state.pharmacies;

  const metrics: PharmacyAnalyticsSummary[] = scopedPharmacies.map((p) => {
    const impressions = state.impressions.get(p.pharmacyId) ?? 0;
    const clicksAndClaims = state.clicks.get(p.pharmacyId) ?? 0;
    const redemptions = state.redemptions.get(p.pharmacyId) ?? 0;
    const conversionRatePercent =
      clicksAndClaims > 0
        ? Math.round((redemptions / clicksAndClaims) * 1000) / 10
        : 0;
    return {
      pharmacyId: p.pharmacyId,
      pharmacyName: p.name,
      impressions,
      clicksAndClaims,
      redemptions,
      conversionRatePercent,
    };
  });

  const allAttributions = Array.from(state.attributions.values());
  const scopedAttributions = pharmacyId
    ? allAttributions.filter((a) => a.pharmacyId === pharmacyId)
    : allAttributions;

  return {
    pharmacy: pharmacyId
      ? state.pharmacies.find((p) => p.pharmacyId === pharmacyId) ?? null
      : null,
    metrics,
    recentAttributions: scopedAttributions.sort(
      (a, b) => new Date(b.claimedAt).getTime() - new Date(a.claimedAt).getTime()
    ),
  };
}
