import { NextResponse } from 'next/server';
import {
  addKnowledgeDoc,
  deleteKnowledgeDoc,
  listKnowledgeDocs,
} from '@/lib/pharmacy-rag-db';
import type { NonRxProduct, PharmacyKnowledgeCategory } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<PharmacyKnowledgeCategory>([
  'BUSINESS_HOURS',
  'CHRONIC_RX_RULES',
  'FACILITIES',
  'NON_RX_PRODUCTS',
  'PROMO_AND_GUIDE',
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pharmacyId = searchParams.get('pharmacyId') ?? undefined;
  const includePlatformGuide = searchParams.get('includePlatformGuide') !== 'false';
  const categoryParam = searchParams.get('category') as PharmacyKnowledgeCategory | null;
  const category =
    categoryParam && VALID_CATEGORIES.has(categoryParam) ? categoryParam : undefined;

  const docs = listKnowledgeDocs({ pharmacyId, category, includePlatformGuide });
  return NextResponse.json({ docs });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      pharmacyId?: string;
      category?: PharmacyKnowledgeCategory;
      title?: string;
      content?: string;
      priceOrOfferNote?: string;
      keywords?: string[];
      updatedBy?: string;
      syncToRecommendationCard?: boolean;
      productCategory?: NonRxProduct['category'];
    };

    if (!body.category || !VALID_CATEGORIES.has(body.category)) {
      return NextResponse.json(
        { error: '請選擇有效的知識庫分類。' },
        { status: 400 }
      );
    }

    const scopedPharmacyId = body.pharmacyId || 'ph-daan-01';
    const result = addKnowledgeDoc({
      pharmacyId: scopedPharmacyId,
      category: body.category,
      title: body.title ?? '',
      content: body.content ?? '',
      priceOrOfferNote: body.priceOrOfferNote,
      keywords: Array.isArray(body.keywords) ? body.keywords : [],
      updatedBy: body.updatedBy || '合作藥局藥師',
      syncToRecommendationCard: body.syncToRecommendationCard ?? true,
      productCategory: body.productCategory,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      doc: result.doc,
      docs: listKnowledgeDocs({ pharmacyId: scopedPharmacyId, includePlatformGuide: false }),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : '新增知識庫資訊失敗，請稍後再試。';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const docId = searchParams.get('docId');
  const pharmacyId = searchParams.get('pharmacyId') ?? undefined;
  if (!docId) {
    return NextResponse.json({ error: '缺少 docId 參數。' }, { status: 400 });
  }

  const deleted = deleteKnowledgeDoc(docId, pharmacyId);
  if (!deleted) {
    return NextResponse.json(
      { error: '僅能刪除所屬藥局自行最新上架的自訂條目。' },
      { status: 400 }
    );
  }

  return NextResponse.json({
    deletedDocId: docId,
    docs: listKnowledgeDocs({ pharmacyId, includePlatformGuide: false }),
  });
}
