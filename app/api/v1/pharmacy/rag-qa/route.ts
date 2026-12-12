import { NextResponse } from 'next/server';
import { retrieveRelevantKnowledge } from '@/lib/pharmacy-rag-db';
import type { PharmacyKnowledgeDoc, RagCitation, RagQaResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MEDICAL_ADVICE_PATTERN =
  /(可以停藥|劑量怎麼調|吃兩顆|藥交互作用|幫我診斷|開什麼藥|吃什麼藥才會好|副作用是不是很嚴重|要換哪種處方藥|處方藥.*吃幾顆|停藥|加減藥)/;

function buildSuggestedFollowUps(
  question: string,
  audience?: 'FAMILY' | 'PHARMACY_PARTNER'
): string[] {
  if (audience === 'PHARMACY_PARTNER') {
    return [
      '本店最近有哪些新上架的商品或公告？',
      '本店營業時間與慢箋預約領藥規則是什麼？',
      '優惠券 QR Code 與條碼核銷規則有哪些？',
    ];
  }

  if (/(無障礙|親子|輪椅|推車|空間|入口)/.test(question)) {
    return [
      '安康藥局營業時間到幾點？慢箋代領要帶什麼？',
      '最近合作藥局有推薦哪些長者或親子照護用品？',
      '優惠券 QR Code 或條碼該怎麼出示使用？',
    ];
  }

  if (/(營業|幾點|慢箋|代領|預約)/.test(question)) {
    return [
      '哪家合作藥局有無障礙入口或親子友善空間？',
      '優惠券 QR Code 或條碼該怎麼出示使用？',
      '最近有新上架哪些非處方照護用品？',
    ];
  }

  return [
    '哪家合作藥局有無障礙入口或親子友善空間？',
    '安康藥局營業時間到幾點？慢箋預約要帶什麼？',
    '優惠券 QR Code 或條碼該怎麼在門市使用？',
  ];
}

/**
 * 即時、零幻覺之知識庫檢索回答引擎（< 20ms 回應）：
 * 直接依據靜態／半靜態藥局知識庫與藥師最新上架條目組織自然易讀的繁體中文答覆，
 * 避免呼叫思考型 LLM 造成 10～30 秒等待，同時確保 100% 精準引用、絕不捏造優惠或服務規則。
 */
function buildInstantGroundedRagResponse(
  question: string,
  retrieved: Array<{ doc: PharmacyKnowledgeDoc; score: number }>,
  isLikelyMedical: boolean,
  audience?: 'FAMILY' | 'PHARMACY_PARTNER'
): RagQaResponse {
  const matched = retrieved.filter((r) => r.score >= 2);
  const selected = (matched.length > 0 ? matched : retrieved).slice(0, 3);
  const topDocs = selected.map((r) => r.doc);

  const citations: RagCitation[] = topDocs.map((doc) => ({
    docId: doc.docId,
    title: doc.title,
    pharmacyName: doc.pharmacyName,
    category: doc.category,
    updatedAt: doc.updatedAt,
    isNewlyUploaded: doc.isNewlyUploaded,
    excerpt:
      doc.content.length > 90 ? `${doc.content.slice(0, 90)}...` : doc.content,
  }));

  if (isLikelyMedical) {
    return {
      answer:
        '您好！本小幫手僅提供「非醫療諮詢」之合作藥局營業時間、慢箋預約流程、無障礙／親子設施與合法非處方照護用品說明，無法提供停藥、劑量調整或臨床診斷建議。用藥調整請務必以主治醫師指示或現場執業藥師面對面諮詢為準喔！',
      citations: citations.slice(0, 2),
      isMedicalRedirect: true,
      groundedOnly: true,
      suggestedFollowUps: buildSuggestedFollowUps(question, audience),
    };
  }

  if (topDocs.length === 0 || (matched.length === 0 && retrieved[0]?.score === 0)) {
    return {
      answer:
        '目前合作藥局知識庫尚未收錄此項資訊，為避免提供不準確的服務或優惠內容，建議您直接致電合作藥局門市向藥師確認喔！',
      citations: [],
      isMedicalRedirect: false,
      groundedOnly: true,
      suggestedFollowUps: buildSuggestedFollowUps(question, audience),
    };
  }

  const isFacilityQuery = /(無障礙|輪椅|斜坡|親子|尿布台|推車|空間|入口|設施)/.test(
    question
  );
  const isNewItemQuery = /(最新|新上架|新品|新活動|剛剛|公告)/.test(question);

  let intro = '為您從合作藥局知識庫快速查到以下資訊（非醫療諮詢）：';
  if (isFacilityQuery) {
    intro = '以下為合作藥局的無障礙與親子友善空間整理（非醫療諮詢）：';
  } else if (isNewItemQuery) {
    const hasNew = topDocs.some((d) => d.isNewlyUploaded);
    intro = hasNew
      ? '以下為合作藥局最新上架與生效中的服務／用品資訊（非醫療諮詢）：'
      : '目前知識庫中生效的相關藥局服務與用品如下（非醫療諮詢）：';
  }

  const lines = topDocs.map((doc) => {
    const newTag = doc.isNewlyUploaded ? '【最新上架】' : '';
    const offer = doc.priceOrOfferNote ? `（${doc.priceOrOfferNote}）` : '';
    return `• ${newTag}${doc.pharmacyName}${offer}\n  ${doc.content}`;
  });

  return {
    answer: `${intro}\n\n${lines.join('\n\n')}`,
    citations,
    isMedicalRedirect: false,
    groundedOnly: true,
    suggestedFollowUps: buildSuggestedFollowUps(question, audience),
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      pharmacyId?: string;
      district?: string;
      audience?: 'FAMILY' | 'PHARMACY_PARTNER';
    };

    const question = (body.question ?? '').trim();
    if (!question) {
      return NextResponse.json(
        { error: '請輸入您想詢問的藥局服務、營業時間、設施或非處方照護用品問題。' },
        { status: 400 }
      );
    }

    const retrieved = retrieveRelevantKnowledge(question, {
      pharmacyId: body.pharmacyId,
      district: body.district,
      topK: 5,
      strictPharmacyScope: body.audience === 'PHARMACY_PARTNER',
    });

    const isLikelyMedical = MEDICAL_ADVICE_PATTERN.test(question);

    const payload = buildInstantGroundedRagResponse(
      question,
      retrieved,
      isLikelyMedical,
      body.audience
    );

    return NextResponse.json(payload);
  } catch (err) {
    console.error('[RAG QA API] failed:', err);
    return NextResponse.json(
      { error: '知識庫問答服務暫時無法回應，請稍後再試。' },
      { status: 500 }
    );
  }
}
