import { NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  formatGeminiError,
  generateContentWithRetry,
  hasConfiguredGeminiApiKey,
  isApiKeyError,
} from '@/lib/gemini';
import { toTraditionalChinese } from '@/lib/zh-tw';
import { AI_DISCLAIMER, NO_API_KEY_MESSAGE } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    if (!hasConfiguredGeminiApiKey()) {
      return NextResponse.json({
        apiKeyMissing: true,
        message: NO_API_KEY_MESSAGE,
      });
    }
    const body = await request.json();
    const { careeName, currentQuestions, instruction, selfReported } = body as {
      careeName?: string;
      currentQuestions?: Array<{ order: number; text: string }>;
      instruction?: string;
      selfReported?: {
        medicalHistory?: string | null;
        drugAllergies?: string | null;
        foodAllergies?: string | null;
      };
    };

    if (!instruction || !instruction.trim()) {
      return NextResponse.json(
        { error: '請輸入您希望調整提問清單的指示。' },
        { status: 400 }
      );
    }

    const prompt = `你正在協助家屬微調就醫者「${careeName ?? '就醫者'}」看診前要問醫師的列點清單。

【目前醫師詢問清單】
${
  Array.isArray(currentQuestions) && currentQuestions.length > 0
    ? currentQuestions.map((q, i) => `${i + 1}. ${q.text}`).join('\n')
    : '（目前為空）'
}

【就醫者自述過敏與病史背景（供參考）】
- 病史：${selfReported?.medicalHistory || '尚未填寫'}
- 藥物過敏：${selfReported?.drugAllergies || '尚未填寫'}
- 食物過敏：${selfReported?.foodAllergies || '尚未填寫'}

【家屬最新調整指令】
「${instruction.trim()}」

請嚴格依照家屬指令新增、刪除、合併或改寫提問項目，保持每題清楚口語、適合在門診直接向醫師發問，並以簡短一句話回覆已完成的調整內容。`;

    const response = await generateContentWithRetry({
      contents: prompt,
      config: {
        systemInstruction:
          '你是台灣家庭陪診提問微調助手，僅協助調整問診問題清單，絕不提供醫療診斷。回覆必須為繁體中文 JSON。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            updatedQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '調整後的完整列點式醫師詢問清單。',
            },
            replyMessage: {
              type: Type.STRING,
              description: '給家屬的簡短對話回覆，說明已依指示調整哪些內容。',
            },
          },
          required: ['updatedQuestions', 'replyMessage'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      updatedQuestions?: string[];
      replyMessage?: string;
    };

    const questions = (parsed.updatedQuestions ?? [])
      .filter((q) => typeof q === 'string' && q.trim().length > 0)
      .map((text, idx) => ({
        questionId: `q-ref-${Date.now()}-${idx + 1}`,
        order: idx + 1,
        text: toTraditionalChinese(text.trim()),
        source: 'DIALOG_REFINED' as const,
      }));

    return NextResponse.json({
      aiConnected: true,
      questions,
      replyMessage: toTraditionalChinese(
        parsed.replyMessage ?? '已為您更新醫師詢問項目清單。'
      ),
      aiDisclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (isApiKeyError(err)) {
      return NextResponse.json(
        {
          aiConnected: false,
          apiKeyMissing: true,
          message: NO_API_KEY_MESSAGE,
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        aiConnected: false,
        apiKeyMissing: false,
        error: formatGeminiError(err, '提問清單微調暫時無法回應，請稍後再試一次。'),
      },
      { status: 502 }
    );
  }
}
