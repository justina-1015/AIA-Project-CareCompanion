import { NextResponse } from 'next/server';
import {
  getPharmacyAnalytics,
  redeemPharmacyCoupon,
} from '@/lib/pharmacy-commerce-db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pharmacyId = searchParams.get('pharmacyId') ?? undefined;
  return NextResponse.json(getPharmacyAnalytics(pharmacyId));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { couponCode, pharmacyId } = body as {
      couponCode?: string;
      pharmacyId?: string;
    };

    if (!couponCode || typeof couponCode !== 'string') {
      return NextResponse.json(
        { errorCode: 'CODE_INVALID', error: '請輸入專屬優惠碼進行核銷驗證。' },
        { status: 400 }
      );
    }

    const result = redeemPharmacyCoupon(couponCode, pharmacyId);
    if (!result.ok) {
      return NextResponse.json(
        { errorCode: result.errorCode, error: result.message },
        { status: 409 }
      );
    }

    return NextResponse.json({
      attribution: result.attribution,
      analytics: getPharmacyAnalytics(pharmacyId),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : '核銷作業發生錯誤，請稍後重試。';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
