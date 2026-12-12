import { NextResponse } from 'next/server';
import { createPharmacyAttribution } from '@/lib/pharmacy-commerce-db';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { pharmacyId } = body as { pharmacyId?: string };

    if (!pharmacyId || typeof pharmacyId !== 'string') {
      return NextResponse.json(
        { error: '請指定合作藥局識別碼。' },
        { status: 400 }
      );
    }

    const attribution = createPharmacyAttribution(pharmacyId);
    return NextResponse.json({ attribution });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : '產生專屬導流優惠碼失敗。';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
