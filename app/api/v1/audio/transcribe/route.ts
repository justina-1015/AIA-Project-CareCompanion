import { NextResponse } from 'next/server';
import {
  formatGeminiError,
  GeminiTimeoutError,
  hasConfiguredGeminiApiKey,
  isApiKeyError,
  STT_REQUEST_TIMEOUT_MS,
  transcribeAudioToTraditionalText,
} from '@/lib/gemini';
import { AI_DISCLAIMER, NO_API_KEY_MESSAGE } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    if (!hasConfiguredGeminiApiKey()) {
      return NextResponse.json(
        { apiKeyMissing: true, error: NO_API_KEY_MESSAGE },
        { status: 503 }
      );
    }
    const body = await request.json();
    const { audioBase64, mimeType, contextHint } = body as {
      audioBase64?: string;
      mimeType?: string;
      contextHint?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.length < 32) {
      return NextResponse.json(
        { error: '錄音內容過短或未收錄到聲音，請靠近麥克風重新錄製。' },
        { status: 400 }
      );
    }

    const transcript = await transcribeAudioToTraditionalText({
      audioBase64,
      mimeType: mimeType || 'audio/webm',
      timeoutMs: STT_REQUEST_TIMEOUT_MS,
      prompt: `請仔細聆聽這段台灣家庭照護語音（可能是台灣國語、純台語／台灣閩南語、或國台語夾雜），準確理解語意並轉寫為自然通順的「台灣繁體中文（正體中文）」。
- 若說話者講台語，請將台語語意直接轉寫為清楚易懂的繁體中文描述。
- 若音訊內沒有清晰人類說話聲（例如靜音、雜音或嗶聲），請只回傳 [NO_SPEECH]，切勿自行編造內容。
- 嚴禁輸出任何簡體字、拼音或額外解釋，只回傳轉寫後的繁體中文文字。${
        contextHint ? `\n情境提示：${contextHint}` : ''
      }`,
    });

    if (!transcript) {
      return NextResponse.json(
        { error: '未能辨識出語音內容，請確認麥克風音量或重新錄製。' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      transcript,
      supportedLanguages: ['台灣國語', '台語（台灣閩南語）', '國台語夾雜'],
      outputScript: 'zh-TW',
      aiDisclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (err instanceof GeminiTimeoutError) {
      return NextResponse.json(
        {
          timedOut: true,
          error: formatGeminiError(
            err,
            '語音辨識逾時（超過 15 秒），請稍後再試或改以打字記錄。'
          ),
        },
        { status: 504 }
      );
    }
    if (isApiKeyError(err)) {
      return NextResponse.json(
        { apiKeyMissing: true, error: NO_API_KEY_MESSAGE },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: formatGeminiError(err, '語音轉文字服務暫時異常，請稍後再試或改以打字記錄。') },
      { status: 500 }
    );
  }
}
