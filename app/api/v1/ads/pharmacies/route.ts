import { NextResponse } from 'next/server';
import { queryCompliantPharmacies } from '@/lib/pharmacy-commerce-db';
import type { AgeGroup, Gender } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * 嚴格落實《個人資料保護法》第 2 條與第 6 條隔離邊界：
 * 本 API 僅接受白名單一般個人資料參數（district、ageGroup、gender），
 * 拒絕接收任何病史、過敏、診斷、慢箋藥品標籤。
 */
const ALLOWED_PARAMS = new Set(['district', 'ageGroup', 'gender']);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  for (const key of searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(key)) {
      return NextResponse.json(
        {
          error: `違反合規白名單：廣告媒合 API 禁止傳遞非授權欄位「${key}」。僅允許行政區與一般人口統計屬性。`,
        },
        { status: 400 }
      );
    }
  }

  const district = searchParams.get('district') ?? undefined;
  const ageGroup = (searchParams.get('ageGroup') as AgeGroup | null) ?? undefined;
  const gender = (searchParams.get('gender') as Gender | null) ?? undefined;

  const pharmacies = queryCompliantPharmacies({ district, ageGroup, gender });

  return NextResponse.json({
    pharmacies,
    complianceNotice:
      '本推薦僅依據所在行政區與一般人口統計屬性（年齡分層、性別）篩選，完全隔離且不使用任何病史、過敏史或處方健康資料；所有合作項目均不含處方藥品廣告。',
  });
}
