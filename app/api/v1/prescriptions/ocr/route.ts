import { NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { formatGeminiError, generateContentWithRetry } from '@/lib/gemini';
import { toTraditionalChinese } from '@/lib/zh-tw';
import { AI_DISCLAIMER } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { imageBase64, mimeType } = body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64 || !mimeType?.startsWith('image/')) {
      return NextResponse.json(
        { error: '請上傳有效的處方箋或預約單照片（JPG / PNG）。' },
        { status: 400 }
      );
    }

    const response = await generateContentWithRetry({
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text: '請辨識這張台灣醫療處方箋、慢箋或回診預約單上的關鍵排程資訊：處方或追蹤名稱、醫院或診所科別、開立日期（請將民國年換算為西曆 YYYY-MM-DD）、每次給藥天數（例如 28 或 30）、可調劑次數（1、2 或 3），以及是否為慢性病連續處方箋。若照片中未標示某欄位，請留空或給出合理預設值並讓使用者覆核。',
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            hospitalOrClinic: { type: Type.STRING },
            issueDate: {
              type: Type.STRING,
              description: '西曆 YYYY-MM-DD 格式，若無法辨識則留空字串',
            },
            daysSupplyPerRefill: { type: Type.INTEGER },
            totalRefills: { type: Type.INTEGER },
            isChronicContinuous: { type: Type.BOOLEAN },
          },
          required: [
            'title',
            'hospitalOrClinic',
            'issueDate',
            'daysSupplyPerRefill',
            'totalRefills',
            'isChronicContinuous',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return NextResponse.json({
      extracted: {
        title: toTraditionalChinese(parsed.title || '門診處方箋領藥排程'),
        hospitalOrClinic: toTraditionalChinese(parsed.hospitalOrClinic || ''),
        issueDate: /^\d{4}-\d{2}-\d{2}$/.test(parsed.issueDate || '')
          ? parsed.issueDate
          : '',
        daysSupplyPerRefill:
          Number(parsed.daysSupplyPerRefill) > 0
            ? Number(parsed.daysSupplyPerRefill)
            : 28,
        totalRefills: [1, 2, 3].includes(Number(parsed.totalRefills))
          ? Number(parsed.totalRefills)
          : 3,
        isChronicContinuous: Boolean(parsed.isChronicContinuous),
      },
      aiDisclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err, '單據辨識暫時失敗，請改以手動輸入。') },
      { status: 500 }
    );
  }
}
