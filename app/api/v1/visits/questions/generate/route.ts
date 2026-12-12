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
        aiConnected: false,
        apiKeyMissing: true,
        questions: [],
        message: NO_API_KEY_MESSAGE,
      });
    }
    const body = await request.json();
    const {
      careeName,
      careeType,
      hospitalName,
      department,
      selfReported,
      recentObservations,
      guidedPrompts,
    } = body;

    if (!careeName) {
      return NextResponse.json(
        { error: '缺少就醫者基本資訊，無法產出提問。' },
        { status: 400 }
      );
    }

    const careeTypeLabel =
      careeType === 'CHILD'
        ? '未成年兒童／青少年'
        : careeType === 'ADULT'
          ? '成年就醫者'
          : '65歲以上長者';

    const promptText = `你是一位專業且溫暖的台灣家庭陪診協作助理。請根據以下就醫者背景與近期觀察紀錄，為陪診家屬整理出「簡明、具體、可在診間直接詢問醫師」的列點式提問清單（3 至 6 題，每題不超過 65 字），並整合家屬已填寫之五項核心提問方向。

【就醫者類型】${careeTypeLabel}（稱呼：${careeName}）
【預定院所與科別】${hospitalName || '未指定院所'} ${department || '一般門診'}
【自述現況／過去病史】${selfReported?.medicalHistory || '尚未填寫'}
【自述藥物過敏】${selfReported?.drugAllergies || '尚未填寫'}
【自述食物過敏】${selfReported?.foodAllergies || '尚未填寫'}
【近期日常觀察與口述紀錄（含日期）】
${
  Array.isArray(recentObservations) && recentObservations.length > 0
    ? recentObservations
        .map(
          (obs: { recordedDate: string; authorName: string; content: string }) =>
            `- [${obs.recordedDate}]（${obs.authorName}）：${obs.content}`
        )
        .join('\n')
    : '暫無近期日常觀察紀錄'
}
【家屬已填寫之五項核心提問方向】
${
  Array.isArray(guidedPrompts)
    ? guidedPrompts
        .map(
          (g: { promptLabel: string; userResponse?: string }) =>
            `- ${g.promptLabel} => ${g.userResponse?.trim() || '（尚未回覆）'}`
        )
        .join('\n')
    : '無'
}

注意事項：
1. 若有已知藥物或食物過敏，務必列入一題簡短的過敏用藥安全提醒。
2. 嚴禁下醫療診斷或建議自行停藥，只協助家屬提出清楚問題請醫師評估。
3. 使用親切、精準的台灣繁體中文醫療用語。`;

    const response = await generateContentWithRetry({
      contents: promptText,
      config: {
        systemInstruction:
          '你是好家在 CareCompanion 陪診準備助理，專門協助台灣三明治世代家庭整理看診前要問醫師的重點清單。絕不代替醫師診斷，一律以繁體中文輸出結構化 JSON。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
              },
              description: '整理給陪診人在診間詢問醫師的列點問題，3至6題。',
            },
            assistantNote: {
              type: Type.STRING,
              description: '一句簡短溫馨的整理說明，提醒家屬可透過對話框微調或逐一核對清單。',
            },
          },
          required: ['questions', 'assistantNote'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      questions?: string[];
      assistantNote?: string;
    };

    const questions = (parsed.questions ?? [])
      .filter((q) => typeof q === 'string' && q.trim().length > 0)
      .map((text, idx) => ({
        questionId: `q-ai-${Date.now()}-${idx + 1}`,
        order: idx + 1,
        text: toTraditionalChinese(text.trim()),
        source: 'AI_GENERATED' as const,
      }));

    if (questions.length === 0) {
      return NextResponse.json(
        {
          aiConnected: false,
          apiKeyMissing: false,
          questions: [],
          error: 'AI 此次未回傳有效提問內容，請補充一點引導說明後再試一次。',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      aiConnected: true,
      questions,
      assistantNote: toTraditionalChinese(
        parsed.assistantNote ?? '已依據自述基本資料、近期觀察與核心提問方向整理完成。'
      ),
      aiDisclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (isApiKeyError(err)) {
      return NextResponse.json(
        {
          aiConnected: false,
          apiKeyMissing: true,
          questions: [],
          message: NO_API_KEY_MESSAGE,
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        aiConnected: false,
        apiKeyMissing: false,
        questions: [],
        error: formatGeminiError(err, 'AI 提問產出暫時失敗，請稍後再試。'),
      },
      { status: 502 }
    );
  }
}
