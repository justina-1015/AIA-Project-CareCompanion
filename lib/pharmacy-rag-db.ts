import {
  getPharmacyById,
  syncUploadedItemToPharmacyCard,
} from './pharmacy-commerce-db';
import type {
  NonRxProduct,
  PharmacyKnowledgeCategory,
  PharmacyKnowledgeDoc,
} from './types';

/**
 * Pharmacy & Service Knowledge RAG 靜態／半靜態知識庫
 * 涵蓋五大合規範圍：
 * 1. 合作藥局營業時間與假日調劑時段
 * 2. 慢箋預約規則與代領證件流程
 * 3. 無障礙／親子設施動線
 * 4. 合法非處方照護用品說明（嚴禁處方藥廣告與醫療療效宣稱）
 * 5. 優惠碼規則與好家在一般照護操作流程說明
 */

export const KNOWLEDGE_CATEGORY_LABELS: Record<PharmacyKnowledgeCategory, string> = {
  BUSINESS_HOURS: '營業時間與時段',
  CHRONIC_RX_RULES: '慢箋預約規則',
  FACILITIES: '無障礙／親子設施',
  NON_RX_PRODUCTS: '合法非處方照護用品',
  PROMO_AND_GUIDE: '優惠規則與操作指南',
};

const PROHIBITED_RX_AD_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(處方藥.{0,6}(特價|折扣|買一送一|優惠|促銷|下殺)|買一送一.{0,6}處方)/i,
    reason: '依據《藥事法》規定，禁止針對處方藥品進行廣告、促銷或折扣宣傳。',
  },
  {
    pattern: /(安眠藥|鎮定劑|抗生素|類固醇|降血壓藥|降血糖藥).{0,8}(特價|折扣|免處方|代購|團購|促銷)/i,
    reason: '涉及處方藥品推廣或促銷詞彙，本知識庫僅接受藥局服務與合法非處方照護用品上架。',
  },
  {
    pattern: /(保證根治|百分百治癒|停藥也沒關係|替代醫師處方)/i,
    reason: '內容包含誇大醫療療效或替代醫囑之字詞，不符合非醫療諮詢類知識庫合規規範。',
  },
];

function createInitialKnowledgeDocs(): PharmacyKnowledgeDoc[] {
  const baseDate = '2026-11-20T09:00:00+08:00';
  return [
    {
      docId: 'KB-001',
      pharmacyId: 'ph-daan-01',
      pharmacyName: '安康鄰里社區藥局（大安仁愛店）',
      district: '台北市大安區',
      category: 'BUSINESS_HOURS',
      title: '安康鄰里社區藥局｜營業時間與慢箋領藥時段',
      content:
        '地址：台北市大安區仁愛路四段 112 巷 18 號，電話：02-2708-4512。營業時間為週一至週六 08:30–21:30，週日公休。週六上午 09:00–12:00 提供雙藥師快速調劑時段，減少長輩現場久候。',
      keywords: ['安康', '大安區', '營業時間', '週六', '週日', '電話', '地址', '仁愛路'],
      updatedAt: baseDate,
      updatedBy: '黃國豪 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-002',
      pharmacyId: 'ph-daan-01',
      pharmacyName: '安康鄰里社區藥局（大安仁愛店）',
      district: '台北市大安區',
      category: 'CHRONIC_RX_RULES',
      title: '安康鄰里社區藥局｜慢箋預約與家屬代領規則',
      content:
        '可於健保慢箋可領藥區間（期滿前 10 日至後 10 日）前 3 天致電 02-2708-4512 預約備藥；現場領藥請攜帶「就醫者健保卡」與「紙本慢性病連續處方箋正本」。家屬代領無須長輩親自到場，憑健保卡與紙本處方箋即可核對領取，平均等待時間約 5 分鐘。',
      keywords: ['慢箋', '預約', '代領', '健保卡', '處方箋', '10天', '安康', '備藥'],
      updatedAt: baseDate,
      updatedBy: '黃國豪 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-003',
      pharmacyId: 'ph-daan-01',
      pharmacyName: '安康鄰里社區藥局（大安仁愛店）',
      district: '台北市大安區',
      category: 'FACILITIES',
      title: '安康鄰里社區藥局｜無障礙斜坡與長者候藥座椅',
      content:
        '門市入口設有平緩無障礙坡道（坡度 1:12），大門為電動感應門方便輪椅與助行器進出；店內設有高背防滑長者候藥座椅、免費溫開水與老花放大鏡（+150/+250 度），方便長輩閱讀藥袋字樣。',
      keywords: ['無障礙', '輪椅', '斜坡', '座椅', '老花', '放大鏡', '長輩', '安康'],
      updatedAt: baseDate,
      updatedBy: '黃國豪 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-004',
      pharmacyId: 'ph-daan-01',
      pharmacyName: '安康鄰里社區藥局（大安仁愛店）',
      district: '台北市大安區',
      category: 'NON_RX_PRODUCTS',
      title: '安康鄰里｜合法非處方居家照護用品（語音血壓計、大字分藥盒）',
      content:
        '本店精選合規非處方長者照護用品：1) 上臂式大字體語音血壓計（門市合作價 $1,680，支援國台語語音播報與超大背光螢幕，免費協助校準教學）；2) 七日四時段大字體分藥盒（附防誤開卡榫，憑好家在專屬碼折抵 $50）。以上均為合法一般照護器材與用品，不含處方藥促銷。',
      priceOrOfferNote: '語音血壓計 $1,680｜七日分藥盒憑碼折 $50',
      keywords: ['血壓計', '分藥盒', '語音', '長者用品', '非處方', '滿千折百', '安康'],
      updatedAt: baseDate,
      updatedBy: '黃國豪 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-005',
      pharmacyId: 'ph-daan-02',
      pharmacyName: '禾心親子健康藥局（師大和平店）',
      district: '台北市大安區',
      category: 'FACILITIES',
      title: '禾心親子健康藥局｜營業時間、親子設施與婦幼常備用品',
      content:
        '地址：台北市大安區和平東路一段 184 號 1 樓，電話：02-2367-8821，每日 09:00–22:00 全年無休。店內規劃嬰兒推車停放區、兒童繪本等待角與獨立尿布台。合法非處方婦幼用品包含：紅外線耳溫槍拋棄式耳套補充組（$220）、兒童無藥性生理食鹽水鼻腔噴霧（憑碼 9 折）。',
      priceOrOfferNote: '耳套補充組 $220｜無藥性潔鼻噴霧憑碼 9 折',
      keywords: ['禾心', '親子', '尿布台', '推車', '兒童', '耳溫槍', '鼻腔噴霧', '週日營業', '師大'],
      updatedAt: baseDate,
      updatedBy: '陳怡君 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-005B',
      pharmacyId: 'ph-daan-02',
      pharmacyName: '禾心親子健康藥局（師大和平店）',
      district: '台北市大安區',
      category: 'CHRONIC_RX_RULES',
      title: '禾心親子健康藥局｜夜間與週末慢箋預約領藥說明',
      content:
        '本店週一至週日皆營業至晚間 22:00，適合雙薪父母下班後順路幫長輩或孩子領藥。提前 2 天來電 02-2367-8821 或於到店前告知慢箋領藥期別，現場憑就醫者健保卡與處方箋正本即可快速核對領取，並免費提供兒童藥水劑量刻度貼紙。',
      priceOrOfferNote: '每日營業至 22:00｜下班週末皆可領藥',
      keywords: ['禾心', '夜間', '週末', '慢箋', '預約', '藥水', '雙薪家庭', '師大和平'],
      updatedAt: baseDate,
      updatedBy: '陳怡君 藥師',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-006',
      pharmacyId: 'ph-xinyi-03',
      pharmacyName: '康樂長照友善藥局（信義安和店）',
      district: '台北市信義區',
      category: 'NON_RX_PRODUCTS',
      title: '康樂長照友善藥局｜信義區無障礙空間與銀髮輔具說明',
      content:
        '地址：台北市信義區光復南路 445 號，電話：02-2729-3109，週一至週日 09:00–21:00。館內走道寬度達 140 公分適合雙向輪椅會車。提供銀髮日常非處方輔具：輕量鋁合金防滑手杖（多段高度調節，憑碼折抵 $120）、低敏透氣成人照護紙尿褲量販包（門市合作優惠），可現場試握調整手杖高度。',
      priceOrOfferNote: '防滑手杖憑碼折 $120｜成人紙尿褲合作優惠',
      keywords: ['康樂', '信義區', '手杖', '輔具', '紙尿褲', '輪椅', '無障礙', '光復南路'],
      updatedAt: baseDate,
      updatedBy: '康樂藥局團隊',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
    {
      docId: 'KB-007',
      pharmacyId: 'platform-guide',
      pharmacyName: '好家在 CareCompanion 服務說明',
      district: '全區適用',
      category: 'PROMO_AND_GUIDE',
      title: '優惠碼 QR Code / 條碼核銷規則與好家在領藥協作流程',
      content:
        '1) 優惠碼規則：家屬在「慢箋領藥」頁面領取附近合作藥局專屬優惠券後，可自由切換顯示「QR Code」或「條碼（Barcode）」出示給藥局掃描核銷；每組代碼自領取日起 14 天內有效、僅限指定合作藥局單次核銷，且僅適用於非處方照護用品或門市預約服務禮遇，不適用於健保處方藥。2) 隱私保護：合作藥局端僅能掃描優惠碼核銷並查看去識別化統計，完全無法看到任何家庭成員姓名、病史或處方內容。3) 多人領藥協作：任一家庭成員點擊「標記已完成領藥」後，系統會即時同步全家人並停止本期催領通知，同時以樂觀鎖防止重複領藥。',
      keywords: ['優惠碼', 'QR Code', '條碼', 'Barcode', '核銷', '效期', '14天', '隱私', '重複領藥', '操作', '怎麼用'],
      updatedAt: baseDate,
      updatedBy: '好家在系統營運團隊',
      isNewlyUploaded: false,
      complianceApproved: true,
    },
  ];
}

interface RagKbState {
  docs: PharmacyKnowledgeDoc[];
}

const globalForRag = globalThis as unknown as {
  __careCompanionRagKb?: RagKbState;
};

function getRagState(): RagKbState {
  if (!globalForRag.__careCompanionRagKb) {
    globalForRag.__careCompanionRagKb = {
      docs: createInitialKnowledgeDocs(),
    };
  }
  return globalForRag.__careCompanionRagKb;
}

export function listKnowledgeDocs(filters?: {
  pharmacyId?: string;
  category?: PharmacyKnowledgeCategory;
  includePlatformGuide?: boolean;
}): PharmacyKnowledgeDoc[] {
  const { docs } = getRagState();
  const includeGuide = filters?.includePlatformGuide ?? true;
  return docs
    .filter((doc) => {
      if (filters?.pharmacyId && filters.pharmacyId !== 'ALL') {
        const isOwn = doc.pharmacyId === filters.pharmacyId;
        const isGuide = includeGuide && doc.pharmacyId === 'platform-guide';
        if (!isOwn && !isGuide) {
          return false;
        }
      }
      if (filters?.category && doc.category !== filters.category) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isNewlyUploaded !== b.isNewlyUploaded) {
        return a.isNewlyUploaded ? -1 : 1;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function addKnowledgeDoc(input: {
  pharmacyId: string;
  category: PharmacyKnowledgeCategory;
  title: string;
  content: string;
  priceOrOfferNote?: string;
  keywords?: string[];
  updatedBy: string;
  syncToRecommendationCard?: boolean;
  productCategory?: NonRxProduct['category'];
}):
  | { ok: true; doc: PharmacyKnowledgeDoc }
  | { ok: false; error: string } {
  const title = input.title.trim();
  const content = input.content.trim();
  const priceOrOfferNote = input.priceOrOfferNote?.trim() || undefined;

  if (title.length < 2 || content.length < 8) {
    return {
      ok: false,
      error: '請填寫完整的標題與詳細說明內容（至少 8 個字），以便 RAG 精準引用。',
    };
  }

  const combinedText = `${title} ${content} ${priceOrOfferNote ?? ''}`;
  for (const rule of PROHIBITED_RX_AD_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      return { ok: false, error: `合規審查攔截：${rule.reason}` };
    }
  }

  const partner = getPharmacyById(input.pharmacyId);
  const pharmacyName = partner?.name ?? '安康鄰里社區藥局（大安仁愛店）';
  const district = partner?.district ?? '台北市大安區';

  const state = getRagState();
  const newSeq = state.docs.length + 1;
  const docId = `KB-NEW-${String(newSeq).padStart(3, '0')}`;

  const autoKeywords = [
    ...new Set(
      [
        ...(input.keywords ?? []),
        pharmacyName.slice(0, 4),
        district,
        KNOWLEDGE_CATEGORY_LABELS[input.category],
        ...title.split(/[\s｜、，,/／]+/).filter((w) => w.length >= 2),
      ].filter(Boolean)
    ),
  ];

  const doc: PharmacyKnowledgeDoc = {
    docId,
    pharmacyId: input.pharmacyId,
    pharmacyName,
    district,
    category: input.category,
    title,
    content,
    priceOrOfferNote,
    keywords: autoKeywords,
    updatedAt: new Date().toISOString(),
    updatedBy: input.updatedBy,
    isNewlyUploaded: true,
    complianceApproved: true,
  };

  state.docs = [doc, ...state.docs];

  // 同步更新合作藥局推薦卡片，讓消費者端與 RAG 對話即時看到最新上架內容
  if (input.syncToRecommendationCard !== false && partner) {
    if (input.category === 'NON_RX_PRODUCTS') {
      syncUploadedItemToPharmacyCard({
        pharmacyId: partner.pharmacyId,
        productTitle: title,
        priceNote: priceOrOfferNote || '最新上架推薦',
        productCategory: input.productCategory ?? 'ELDER_CARE',
      });
    } else if (input.category === 'PROMO_AND_GUIDE' && priceOrOfferNote) {
      syncUploadedItemToPharmacyCard({
        pharmacyId: partner.pharmacyId,
        newOfferHeadline: `${title}・${priceOrOfferNote}`,
      });
    } else if (input.category === 'BUSINESS_HOURS' && priceOrOfferNote) {
      syncUploadedItemToPharmacyCard({
        pharmacyId: partner.pharmacyId,
        newBusinessHours: priceOrOfferNote,
      });
    }
  }

  return { ok: true, doc };
}

export function deleteKnowledgeDoc(docId: string, pharmacyId?: string): boolean {
  const state = getRagState();
  const target = state.docs.find((d) => d.docId === docId);
  if (!target || !target.isNewlyUploaded) return false;
  if (pharmacyId && target.pharmacyId !== pharmacyId) return false;
  state.docs = state.docs.filter((d) => d.docId !== docId);
  return true;
}

/**
 * 中文雙字元 (bigram) + 英文詞彙混合檢索器：
 * 在無外部向量資料庫的輕量環境中，提供高召回且可驗證的 RAG 文件排序，
 * 並優先加權藥局端最新上架（isNewlyUploaded）之相關條目。
 */
function extractTokens(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const tokens = new Set<string>();

  for (const seg of normalized.split(/\s+/)) {
    if (!seg) continue;
    if (/^[a-z0-9]+$/.test(seg)) {
      if (seg.length >= 2) tokens.add(seg);
    } else {
      // CJK n-grams (2-char & 3-char)
      if (seg.length <= 3) {
        tokens.add(seg);
      }
      for (let i = 0; i < seg.length - 1; i++) {
        tokens.add(seg.slice(i, i + 2));
      }
      for (let i = 0; i < seg.length - 2; i++) {
        tokens.add(seg.slice(i, i + 3));
      }
    }
  }
  return Array.from(tokens);
}

export function retrieveRelevantKnowledge(
  query: string,
  options?: {
    pharmacyId?: string;
    district?: string;
    topK?: number;
    strictPharmacyScope?: boolean;
  }
): Array<{ doc: PharmacyKnowledgeDoc; score: number }> {
  const { docs } = getRagState();
  const topK = options?.topK ?? 5;
  const queryLower = query.toLowerCase();
  const queryTokens = extractTokens(query);

  // 藥師端嚴格隔離：僅可檢索所屬藥局之知識條目與平台共用說明，絕不跨店洩漏他店資料
  const candidateDocs =
    options?.strictPharmacyScope && options?.pharmacyId
      ? docs.filter(
          (doc) =>
            doc.pharmacyId === options.pharmacyId ||
            doc.pharmacyId === 'platform-guide'
        )
      : docs;

  const scored = candidateDocs.map((doc) => {
    const titleLower = doc.title.toLowerCase();
    const contentLower = doc.content.toLowerCase();
    const offerLower = (doc.priceOrOfferNote ?? '').toLowerCase();
    const kwLower = doc.keywords.join(' ').toLowerCase();
    const pharmacyLower = doc.pharmacyName.toLowerCase();

    let score = 0;

    for (const token of queryTokens) {
      if (titleLower.includes(token)) score += 4.5;
      if (kwLower.includes(token)) score += 3.5;
      if (offerLower.includes(token)) score += 3;
      if (pharmacyLower.includes(token)) score += 3;
      if (contentLower.includes(token)) score += 1.5;
    }

    // 常見查詢意圖分類加權（無障礙／親子設施、營業時間、慢箋規則、非處方用品、優惠碼）
    if (
      /(無障礙|輪椅|斜坡|親子|尿布台|推車|空間|入口|設施)/.test(queryLower) &&
      (doc.category === 'FACILITIES' ||
        /(無障礙|輪椅|斜坡|親子|尿布台|推車)/.test(`${titleLower} ${contentLower}`))
    ) {
      score += 8;
    }
    if (
      /(營業|幾點|公休|週日|週六|假日|開門|打烊|電話|地址)/.test(queryLower) &&
      (doc.category === 'BUSINESS_HOURS' || /(營業|08:|09:|21:|22:)/.test(contentLower))
    ) {
      score += 6;
    }
    if (
      /(慢箋|處方箋|代領|預約|健保卡|領藥)/.test(queryLower) &&
      doc.category === 'CHRONIC_RX_RULES'
    ) {
      score += 7;
    }
    if (
      /(優惠碼|優惠券|條碼|qr|barcode|核銷|怎麼用|操作|隱私|效期)/.test(queryLower) &&
      doc.category === 'PROMO_AND_GUIDE'
    ) {
      score += 8;
    }
    if (
      /(血壓計|分藥盒|耳溫槍|鼻腔|手杖|紙尿褲|用品|商品|輔具|保健|推薦)/.test(queryLower) &&
      doc.category === 'NON_RX_PRODUCTS'
    ) {
      score += 6;
    }

    // 提問若明確詢問「最新」「新上架」「新品」「活動」「最近更新」，大幅加權新上架條目
    if (
      doc.isNewlyUploaded &&
      /(最新|新上架|新品|新活動|剛剛|公告|異動|優惠)/.test(queryLower)
    ) {
      score += 12;
    } else if (doc.isNewlyUploaded && score > 0) {
      score += 2.5;
    }

    // 藥局端測試若鎖定自身藥局，同藥局與系統說明微幅優先
    if (
      options?.pharmacyId &&
      (doc.pharmacyId === options.pharmacyId || doc.pharmacyId === 'platform-guide')
    ) {
      score += 1.2;
    }

    if (
      options?.district &&
      options.district !== '全部行政區' &&
      doc.district === options.district
    ) {
      score += 0.8;
    }

    return { doc, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.doc.updatedAt.localeCompare(a.doc.updatedAt);
  });

  // 確保至少回傳有命中或最新上架的參考文件，讓模型能據實回答或明確告知未收錄
  const positive = scored.filter((item) => item.score > 0).slice(0, topK);
  if (positive.length > 0) {
    return positive;
  }
  return scored.slice(0, Math.min(3, scored.length));
}
