import { NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  formatGeminiError,
  generateContentWithRetry,
  hasConfiguredGeminiApiKey,
  isApiKeyError,
  transcribeAudioToTraditionalText,
} from '@/lib/gemini';
import { toTraditionalChinese, toTraditionalChineseList } from '@/lib/zh-tw';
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
    const {
      audioBase64,
      audioMimeType,
      transcriptText,
      photoBase64,
      photoMimeType,
      visitDate,
      careeName,
      hospitalName,
      department,
    } = body as {
      audioBase64?: string;
      audioMimeType?: string;
      transcriptText?: string;
      photoBase64?: string;
      photoMimeType?: string;
      visitDate?: string;
      careeName?: string;
      hospitalName?: string;
      department?: string;
    };

    if (!audioBase64 && (!transcriptText || !transcriptText.trim())) {
      return NextResponse.json(
        { error: '請先錄製陪診語音或輸入門診紀錄內容，再執行一鍵轉摘要。' },
        { status: 400 }
      );
    }

    let finalTranscript = toTraditionalChinese((transcriptText ?? '').trim());

    if (audioBase64) {
      const sttText = await transcribeAudioToTraditionalText({
        audioBase64,
        mimeType: audioMimeType || 'audio/webm',
        prompt:
          '請仔細聆聽這段台灣門診陪診錄音（包含台灣國語、台語／閩南語或國台語夾雜），準確理解語意並忠實轉寫為「台灣繁體中文（正體中文）」，保留醫師交代、用藥名稱、劑量調整與任何提及的下次回診日期或相對時間（如兩週後、下個月同天）。嚴禁輸出任何簡體字。',
      });
      if (sttText) {
        finalTranscript = finalTranscript
          ? `${finalTranscript}\n${sttText}`
          : sttText;
      }
    }

    if (!finalTranscript) {
      return NextResponse.json(
        { error: '無法從錄音中擷取有效文字，請重新錄製或手動補充重點。' },
        { status: 422 }
      );
    }

    const anchorDate = visitDate || new Date().toISOString().slice(0, 10);
    const extractionPrompt = `你是台灣家庭陪診摘要與回診日偵測助理。請根據以下陪診紀錄文字（及若有檢附單據照片），產出清楚、讓未到場家人一眼看懂的結構化陪診摘要，並精準偵測是否提及「下次回診日期」。

【本次看診基準日期】${anchorDate}
【就醫者】${careeName ?? '就醫者'}
【院所科別】${hospitalName ?? ''} ${department ?? ''}
【陪診逐字紀錄】
${finalTranscript}

【下次回診日期偵測規則（極重要）】
1. 若內容明確提到具體日期（如「12月15日上午回診」），設定 detected=true、dateExpressionType="EXACT_DATE"、candidateDate="YYYY-MM-DD"。
2. 若內容提到相對時間（如「兩週後回診」、「四週後回來拿藥」、「下個月同天」），請嚴格以基準日期 ${anchorDate} 精準換算成西曆 YYYY-MM-DD（考慮大小月天數），設定 detected=true、dateExpressionType="RELATIVE_DATE_CONVERTED"，並於 rawSpeechExcerpt 填入原文片段。
3. 若未提及任何下次回診安排，設定 detected=false、dateExpressionType=null、candidateDate=null。
4. 所有摘要條目不可自行編造錄音未提及的藥名或劑量，使用清楚台灣繁體中文。`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: extractionPrompt }];

    if (photoBase64 && photoMimeType?.startsWith('image/')) {
      parts.unshift({
        inlineData: {
          mimeType: photoMimeType,
          data: photoBase64,
        },
      });
    }

    const summaryResponse = await generateContentWithRetry({
      contents: { parts },
      config: {
        systemInstruction:
          '你是好家在 CareCompanion 陪診摘要萃取引擎，負責將陪診錄音與單據整理為家庭共享摘要，並偵測下次回診日期。僅回傳符合 Schema 的繁體中文 JSON。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            visitHighlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '就診重點（2至4點）',
            },
            doctorInstructions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '醫師交代事項與用藥／生活注意事項（2至4點）',
            },
            medicationAndFollowUpNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '後續領藥、慢箋或追蹤提醒（1至3點）',
            },
            nextVisitDetected: {
              type: Type.BOOLEAN,
              description: '語音或單據中是否偵測到下次回診日期',
            },
            dateExpressionType: {
              type: Type.STRING,
              description: 'EXACT_DATE、RELATIVE_DATE_CONVERTED 或 NONE',
            },
            rawSpeechExcerpt: {
              type: Type.STRING,
              description: '提及下次回診的原文片段，若無則為空字串',
            },
            candidateDate: {
              type: Type.STRING,
              description: '換算後的西曆 YYYY-MM-DD 日期，若無則為空字串',
            },
            candidateTimeSlot: {
              type: Type.STRING,
              description: 'MORNING、AFTERNOON、EVENING 或 UNSPECIFIED',
            },
          },
          required: [
            'visitHighlights',
            'doctorInstructions',
            'medicationAndFollowUpNotes',
            'nextVisitDetected',
            'dateExpressionType',
            'rawSpeechExcerpt',
            'candidateDate',
            'candidateTimeSlot',
          ],
        },
      },
    });

    const parsed = JSON.parse((summaryResponse.text ?? '{}').trim());
    const detected = Boolean(parsed.nextVisitDetected && parsed.candidateDate);
    const normalizedExpr =
      parsed.dateExpressionType === 'EXACT_DATE' ||
      parsed.dateExpressionType === 'RELATIVE_DATE_CONVERTED'
        ? parsed.dateExpressionType
        : null;
    const validSlot = ['MORNING', 'AFTERNOON', 'EVENING', 'UNSPECIFIED'].includes(
      parsed.candidateTimeSlot
    )
      ? parsed.candidateTimeSlot
      : 'UNSPECIFIED';

    return NextResponse.json({
      aiConnected: true,
      transcript: toTraditionalChinese(finalTranscript),
      structuredSummary: {
        visitHighlights: toTraditionalChineseList(parsed.visitHighlights),
        doctorInstructions: toTraditionalChineseList(parsed.doctorInstructions),
        medicationAndFollowUpNotes: toTraditionalChineseList(
          parsed.medicationAndFollowUpNotes
        ),
      },
      nextVisitDetection: {
        detected,
        dateExpressionType: detected ? normalizedExpr : null,
        rawSpeechExcerpt:
          detected && parsed.rawSpeechExcerpt
            ? toTraditionalChinese(String(parsed.rawSpeechExcerpt))
            : null,
        candidateDate: detected ? parsed.candidateDate : null,
        candidateTimeSlot: detected ? validSlot : null,
        actionRequired: detected
          ? 'CONFIRM_DETECTED_DATE'
          : 'PROMPT_MANUAL_INPUT_OR_SKIP',
        resolvedStatus: 'UNRESOLVED',
      },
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
        error: formatGeminiError(err, 'AI 看診重點整理暫時無法回應，請稍後再試一次。'),
      },
      { status: 502 }
    );
  }
}
