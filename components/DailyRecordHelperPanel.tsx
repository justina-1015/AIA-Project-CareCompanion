'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircleHeart,
  Mic,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AccessibleButton } from './ui/AccessiblePrimitives';
import { getTodayDateStr } from '@/lib/nhi-calculator';
import {
  NO_API_KEY_MESSAGE,
  type Caree,
  type CaregiverMember,
  type DailyObservation,
} from '@/lib/types';

export interface DailyRecordHelperPanelProps {
  activeCaree: Caree;
  currentUser: CaregiverMember;
  todayDate?: string;
  isOffline: boolean;
  elderMode: boolean;
  onAddObservation: (obs: Omit<DailyObservation, 'observationId'>) => string;
  onDeleteObservation: (observationId: string) => void;
  onQueueOffline: (item: {
    type: 'OBSERVATION';
    careeId: string;
    label: string;
    payload: Record<string, unknown>;
  }) => void;
  onViewFamilyRecords?: () => void;
}

interface ChatBubble {
  id: string;
  sender: 'helper' | 'user';
  text: string;
  timeLabel: string;
  badge?: string;
  savedObservationId?: string;
  deleted?: boolean;
  interceptedText?: string;
  interceptResolved?: 'DISMISSED' | 'FORCE_SAVED';
}

const HELPER_WELCOME_TEXT =
  '我是幫您記錄日常身體感受的小幫手，有想要記錄起來的事可以傳訊息或錄音給我（支援國語、台語及國台語夾雜，統一轉成繁體中文）；我只能幫您紀錄，沒有提供醫療諮詢唷！';

const QUICK_FEELING_SAMPLES = [
  '今天早上起床血壓 146/85，頭有點微暈，休息後好轉。',
  '昨晚睡得不錯，但傍晚雙腳腳踝稍微有點水腫。',
  '透早起床有點咳嗽流鼻水，精神還算不錯沒有發燒。',
];

/**
 * 偵測使用者是否誤將「日常紀錄小幫手」當作聊天／問答／摘要機器人使用
 */
function detectLikelyChatOrQuestion(text: string): {
  isLikelyChatOrQuery: boolean;
  reason: string;
} {
  const clean = text.trim();
  if (!clean) return { isLikelyChatOrQuery: false, reason: '' };

  if (
    /(幫我摘要|幫我整理|幫我查|幫我找|幫我看|幫我總結|摘要一下|整理一下|查詢|查一下|列出|告訴我|最近狀況|整體狀況|狀況如何)/.test(
      clean
    )
  ) {
    return {
      isLikelyChatOrQuery: true,
      reason: '指令或摘要查詢',
    };
  }

  if (
    /(請問|為什麼|怎麼辦|該怎麼|要不要|可不可以|能不能|可以吃|吃什麼|建議|診斷|藥怎麼吃|哪裡有|有沒有)/.test(
      clean
    ) ||
    /[?？]$/.test(clean) ||
    /(嗎|呢)[!！。]?$/.test(clean)
  ) {
    return {
      isLikelyChatOrQuery: true,
      reason: '提問或尋求回覆',
    };
  }

  if (
    /^(你好|您好|哈囉|嗨|hi|hello|早安|午安|晚安|謝謝|感謝|測試|test|在嗎)[!！。~～]*$/i.test(
      clean
    )
  ) {
    return {
      isLikelyChatOrQuery: true,
      reason: '打招呼或測試語句',
    };
  }

  return { isLikelyChatOrQuery: false, reason: '' };
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * 單一職責元件：內嵌式「日常紀錄小幫手」（純紀錄筆記・國台語語音轉繁體中文）
 * 直接嵌於「日常紀錄」頁籤內，不再使用懸浮按鈕與彈窗遮罩
 */
export default function DailyRecordHelperPanel({
  activeCaree,
  currentUser,
  todayDate,
  isOffline,
  elderMode,
  onAddObservation,
  onDeleteObservation,
  onQueueOffline,
  onViewFamilyRecords,
}: DailyRecordHelperPanelProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'welcome-daily',
      sender: 'helper',
      text: HELPER_WELCOME_TEXT,
      timeLabel: nowTimeStr(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribingSeconds, setTranscribingSeconds] = useState(1);
  const [pendingVoiceDraft, setPendingVoiceDraft] = useState<string | null>(null);
  const [voiceNoteError, setVoiceNoteError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const didMountRef = useRef(false);
  const msgSeqRef = useRef(1);

  useEffect(() => {
    if (!transcribing) return;
    const startedAt = Date.now();
    const resetId = window.setTimeout(() => {
      setTranscribingSeconds(1);
    }, 0);
    const id = window.setInterval(() => {
      setTranscribingSeconds(
        Math.max(1, Math.floor((Date.now() - startedAt) / 1000) + 1)
      );
    }, 1000);
    return () => {
      window.clearTimeout(resetId);
      window.clearInterval(id);
    };
  }, [transcribing]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const container = chatStreamRef.current;
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, pendingVoiceDraft, transcribing]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const appendBubble = (bubble: Omit<ChatBubble, 'id' | 'timeLabel'>) => {
    setMessages((prev) => [
      ...prev,
      {
        ...bubble,
        id: `dmsg-${msgSeqRef.current++}`,
        timeLabel: nowTimeStr(),
      },
    ]);
  };

  const commitObservation = (
    content: string,
    inputType: 'TEXT' | 'VOICE_STT',
    aiAssisted: boolean
  ) => {
    const clean = content.trim();
    if (!clean) return;
    const nowIso = new Date().toISOString();

    if (isOffline) {
      onQueueOffline({
        type: 'OBSERVATION',
        careeId: activeCaree.careeId,
        label: `日常紀錄暫存（${activeCaree.nickname}）`,
        payload: {
          recordedDate: effectiveToday,
          recordedAt: nowIso,
          inputType,
          authorUserId: currentUser.userId,
          authorName: currentUser.displayName,
          content: clean,
          aiAssisted,
        },
      });
      appendBubble({
        sender: 'helper',
        text: `目前處於離線狀態，已先幫您把這則紀錄暫存在本機，恢復網路後就會自動同步到「${activeCaree.nickname}」的家人共同紀錄喔！`,
      });
      return;
    }

    const createdId = onAddObservation({
      careeId: activeCaree.careeId,
      recordedDate: effectiveToday,
      recordedAt: nowIso,
      inputType,
      authorUserId: currentUser.userId,
      authorName: currentUser.displayName,
      content: clean,
      synced: true,
      aiAssisted,
    });

    appendBubble({
      sender: 'helper',
      text: `已幫您記錄完成！這則${
        inputType === 'VOICE_STT' ? '語音' : '文字'
      }紀錄已壓上日期 ${effectiveToday.replaceAll('-', '/')} 並收進「${
        activeCaree.nickname
      }」的家人共同紀錄（看診前也會自動帶入參考）。`,
      savedObservationId: createdId,
    });
  };

  const handleUndoSavedBubble = (bubbleId: string, observationId: string) => {
    onDeleteObservation(observationId);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === bubbleId
          ? {
              ...m,
              deleted: true,
              text: '已為您從家人共同紀錄刪除此筆紀錄！',
            }
          : m
      )
    );
  };

  const handleResolveIntercept = (
    bubbleId: string,
    action: 'DISMISSED' | 'FORCE_SAVED',
    text: string
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === bubbleId ? { ...m, interceptResolved: action } : m
      )
    );
    if (action === 'FORCE_SAVED') {
      commitObservation(text, 'TEXT', false);
    } else {
      appendBubble({
        sender: 'helper',
        text: '好的，這句沒有存入日常紀錄喔！有身體感受或照護觀察需要記下來時，再直接傳給我就可以了。',
      });
    }
  };

  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setVoiceNoteError(null);
    appendBubble({ sender: 'user', text: trimmed, badge: '文字訊息' });
    setInputText('');

    const check = detectLikelyChatOrQuestion(trimmed);
    if (check.isLikelyChatOrQuery) {
      appendBubble({
        sender: 'helper',
        badge: '未存入提醒 · 非對話問答機器人',
        text: `提醒您：我不是對話或問答軟體，無法回答問題或幫您即時產出摘要喔！我只能單純幫您把「日常身體感受與觀察」存進時間軸。\n\n您剛剛輸入的內容偵測為「${check.reason}」，因此【尚未存入】「${activeCaree.nickname}」的日常紀錄。\n• 若想回顧歷次紀錄，請切換上方「家人共同紀錄」分頁。\n• 若這確實是您想保留的觀察筆記，請再點下方「仍要存入這筆紀錄」。`,
        interceptedText: trimmed,
      });
      return;
    }

    commitObservation(trimmed, 'TEXT', false);
  };

  const startVoiceRecording = async () => {
    setVoiceNoteError(null);
    setPendingVoiceDraft(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceNoteError(
        '目前瀏覽器不支援麥克風錄音，您可直接點下方「紀錄範例」體驗語音確認，或改用文字傳訊。'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedType = preferredTypes.find(
        (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)
      );
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        const rawMime = recorder.mimeType || supportedType || 'audio/webm';
        const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: cleanMime });

        if (blob.size === 0) {
          setVoiceNoteError('未收錄到有效音訊資料，請確認麥克風未靜音後再試一次。');
          return;
        }

        const reader = new FileReader();
        reader.onerror = () => {
          setTranscribing(false);
          setVoiceNoteError('音訊檔案讀取失敗，請重新錄音或改用文字輸入。');
        };
        reader.onloadend = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';

          if (!base64) {
            setVoiceNoteError('未能取得錄音內容，請再試一次或改用文字傳訊。');
            return;
          }

          if (isOffline) {
            onQueueOffline({
              type: 'OBSERVATION',
              careeId: activeCaree.careeId,
              label: `離線語音紀錄（${activeCaree.nickname}）`,
              payload: {
                recordedDate: effectiveToday,
                recordedAt: new Date().toISOString(),
                inputType: 'VOICE_STT',
                authorUserId: currentUser.userId,
                authorName: currentUser.displayName,
                audioBase64: base64,
                mimeType: cleanMime,
              },
            });
            appendBubble({
              sender: 'user',
              text: '（已傳送一段語音訊息）',
              badge: '離線語音',
            });
            appendBubble({
              sender: 'helper',
              text: '已將您的語音先暫存於本機，等恢復網路後將自動轉成繁體中文並歸檔至家人共同紀錄！',
            });
            return;
          }

          setTranscribing(true);
          const fetchController = new AbortController();
          const fetchTimeoutId = window.setTimeout(
            () => fetchController.abort(),
            18_000
          );
          try {
            const res = await fetch('/api/v1/audio/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: fetchController.signal,
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: cleanMime,
                contextHint: `被照護者：${activeCaree.nickname}，家庭日常身體感受與健康觀察口述紀錄（支援國語、台語與國台語夾雜，請轉寫為繁體中文）`,
              }),
            });
            const data = await res.json();
            if (data.apiKeyMissing || !res.ok || !data.transcript) {
              setVoiceNoteError(
                data.apiKeyMissing
                  ? `${NO_API_KEY_MESSAGE}（您可直接於下方輸入框改以文字傳送，或使用下方範例體驗）`
                  : data.error || '語音辨識暫時無法完成，請改用文字傳訊或重新錄音。'
              );
              return;
            }
            appendBubble({
              sender: 'user',
              text: '（已傳送語音訊息，待確認繁體中文內容）',
              badge: '國台語語音錄製',
            });
            setPendingVoiceDraft(data.transcript);
          } catch (err) {
            const isAbort =
              err instanceof DOMException && err.name === 'AbortError';
            setVoiceNoteError(
              isAbort
                ? '語音辨識逾時（超過 15 秒），請稍後再試或改以文字傳送。'
                : '語音轉文字服務暫時無法連線，請稍後再試或改以文字傳送。'
            );
          } finally {
            window.clearTimeout(fetchTimeoutId);
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceNoteError(
        '無法開啟裝置麥克風（可能未授權或無麥克風），您可直接點下方範例體驗語音轉文字確認，或直接傳文字訊息！'
      );
    }
  };

  const stopVoiceRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        if (rec.state === 'recording') {
          rec.requestData();
        }
      } catch {
        // Ignore browsers where requestData is unsupported
      }
      rec.stop();
    }
    setRecording(false);
  };

  const simulateVoiceForTest = (sample: string) => {
    setVoiceNoteError(null);
    appendBubble({
      sender: 'user',
      text: '（已傳送 5 秒語音訊息）',
      badge: '國台語語音錄製',
    });
    setPendingVoiceDraft(sample);
  };

  const handleConfirmVoiceDraft = () => {
    if (!pendingVoiceDraft?.trim()) return;
    const confirmed = pendingVoiceDraft.trim();
    setPendingVoiceDraft(null);
    commitObservation(confirmed, 'VOICE_STT', true);
  };

  return (
    <section className="rounded-3xl border border-[#E6DFD3] bg-[#F7F3EA] overflow-hidden shadow-[0_1px_3px_rgba(44,54,64,0.06)] flex flex-col">
      {/* Compact Warm Header */}
      <div className="bg-gradient-to-r from-[#F9E7CB] via-[#F5DEC0] to-[#F2D5B3] px-4 py-3 border-b border-[#E4C9A2]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative h-10 w-10 rounded-2xl bg-[#FFFEFC] border border-[#E5C59A] flex items-center justify-center shadow-xs shrink-0">
            <MessageCircleHeart className="h-5 w-5 text-[#B5653B]" />
            <Sparkles className="h-3 w-3 text-[#C58A2B] absolute -top-1 -right-1" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#3E2414] truncate">
              為「{activeCaree.nickname}」記下今日感受（
              {effectiveToday.replaceAll('-', '/')}）
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold text-[#7A4A28] truncate">
              支援國語、台語（閩南語）及國台語夾雜・統一轉繁體中文
            </p>
          </div>
        </div>
      </div>

      {/* Non-Medical + Non-Chatbot Disclaimer Strip */}
      <div className="bg-[#FBF5E4] border-b border-[#E5D3A3] px-3.5 py-2 flex items-center gap-2 text-[11px] sm:text-xs font-bold text-[#6E4714]">
        <ShieldAlert className="h-4 w-4 text-[#B5653B] shrink-0" />
        <span>
          非醫療諮詢・非問答機器人｜僅協助儲存日常身體感受，不提供對話摘要或醫療建議
        </span>
      </div>

      {/* LINE-Style Recording Stream */}
      <div
        ref={chatStreamRef}
        className="min-h-[260px] max-h-[420px] sm:max-h-[460px] overflow-y-auto px-3.5 sm:px-4 py-3.5 space-y-3 bg-[#EFECE4]"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-end gap-2 ${
              m.sender === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {m.sender === 'helper' && (
              <span className="h-8 w-8 rounded-full bg-[#FBF1EB] border border-[#E4C293] flex items-center justify-center shrink-0">
                {m.interceptedText ? (
                  <AlertTriangle className="h-4 w-4 text-[#B5653B]" />
                ) : (
                  <MessageCircleHeart className="h-4 w-4 text-[#B5653B]" />
                )}
              </span>
            )}
            <div
              className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 shadow-xs space-y-2 ${
                m.sender === 'user'
                  ? 'bg-[#D6E5EE] text-[#1E3342] rounded-br-sm border border-[#BDD2DF]'
                  : m.interceptedText
                    ? 'bg-[#FFFDF6] text-[#4E360E] rounded-bl-sm border-2 border-[#E0C78B]'
                    : 'bg-[#FFFEFC] text-[#24313C] rounded-bl-sm border border-[#E6DFD3]'
              }`}
            >
              {m.badge && (
                <span
                  className={`block text-[11px] font-bold ${
                    m.interceptedText ? 'text-[#B5653B]' : 'text-[#4A6B82]'
                  }`}
                >
                  {m.badge}
                </span>
              )}
              <p
                className={`leading-relaxed whitespace-pre-line ${
                  elderMode ? 'text-base' : 'text-sm'
                }`}
              >
                {m.text}
              </p>

              {/* Intercepted Question/Command Action Buttons */}
              {m.interceptedText && !m.interceptResolved && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleResolveIntercept(m.id, 'DISMISSED', m.interceptedText!)
                    }
                    className="rounded-xl bg-[#4A6B82] hover:bg-[#3A566A] text-white px-3 py-1.5 text-xs font-bold transition-colors"
                  >
                    好的，不用存檔
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleResolveIntercept(m.id, 'FORCE_SAVED', m.interceptedText!)
                    }
                    className="rounded-xl border border-[#D9C48E] bg-[#FFFEFC] hover:bg-[#FBF5E4] text-[#5E4314] px-3 py-1.5 text-xs font-bold transition-colors"
                  >
                    仍要存入這筆紀錄
                  </button>
                </div>
              )}

              {/* Instant Undo + Quick Jump to Family Records */}
              {m.savedObservationId && !m.deleted && (
                <div className="pt-1.5 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleUndoSavedBubble(m.id, m.savedObservationId!)
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#9A3333] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>誤記了？立即刪除</span>
                  </button>
                  {onViewFamilyRecords && (
                    <button
                      type="button"
                      onClick={onViewFamilyRecords}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#4A6B82] hover:underline"
                    >
                      <span>查看家人共同紀錄</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              <p className="text-[10px] text-[#75828E] text-right font-mono tabular-nums">
                {m.timeLabel}
              </p>
            </div>
          </div>
        ))}

        {/* Transcribing Indicator with Progress Bar & Elapsed Seconds */}
        {transcribing && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7] px-4 py-3 space-y-2 max-w-full"
          >
            <div className="flex items-start gap-2.5 text-sm font-bold text-[#2B4354]">
              <Loader2 className="h-4 w-4 animate-spin text-[#4A6B82] shrink-0 mt-1" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="break-words whitespace-normal leading-relaxed">
                  正在辨識語音，約需 5–10 秒...（已等待 {transcribingSeconds} 秒）
                </p>
                <p className="text-xs font-medium text-[#4A6B82]">
                  辨識期間已鎖定錄音按鈕，請稍候片刻
                </p>
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-[#D7E4EC] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4A6B82] transition-all duration-700 ease-out"
                style={{
                  width: `${Math.min(92, Math.max(12, transcribingSeconds * 9))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Voice-to-Text Confirmation Bubble */}
        {pendingVoiceDraft !== null && (
          <div className="rounded-2xl border-2 border-[#D48A5E] bg-[#FFFEFC] p-3.5 shadow-sm space-y-2.5">
            <p className="text-xs font-extrabold text-[#8C4E2B] flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>已轉為繁體中文，請確認內容無誤後存檔：</span>
            </p>
            <textarea
              rows={3}
              value={pendingVoiceDraft}
              onChange={(e) => setPendingVoiceDraft(e.target.value)}
              className="w-full rounded-xl border border-[#D9D0C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#24313C]"
            />
            <div className="flex gap-2">
              <AccessibleButton
                type="button"
                variant="orange"
                elderMode={elderMode}
                className="flex-1 min-h-[44px] text-sm"
                onClick={handleConfirmVoiceDraft}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>確認記錄起來</span>
              </AccessibleButton>
              <AccessibleButton
                type="button"
                variant="secondary"
                elderMode={elderMode}
                className="min-h-[44px] text-sm px-3"
                onClick={() => setPendingVoiceDraft(null)}
              >
                <RotateCcw className="h-4 w-4" />
                <span>取消重錄</span>
              </AccessibleButton>
            </div>
          </div>
        )}

        {/* Voice Error Feedback */}
        {voiceNoteError && (
          <div className="rounded-2xl border border-[#E8CBB9] bg-[#FBF1EB] p-3 text-xs font-semibold text-[#6E391E] leading-relaxed">
            {voiceNoteError}
          </div>
        )}

        {/* Quick Demo Voice Samples */}
        <div className="pt-1 space-y-1.5">
          <p className="text-[11px] font-bold text-[#6A7682]">
            紀錄範例（點選體驗語音轉繁體中文確認）：
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_FEELING_SAMPLES.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => simulateVoiceForTest(sample)}
                className="text-left text-xs font-medium text-[#344E61] bg-[#FFFEFC] hover:bg-[#EDF3F7] border border-[#D9D0C3] rounded-xl px-3 py-2 transition-colors"
              >
                「{sample.slice(0, 18)}...」
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Input Composer */}
      <div className="bg-[#FFFEFC] border-t border-[#E6DFD3] px-3 py-2.5 space-y-2">
        {recording ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FBF1EB] border border-[#E4B89F] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#8C3D1B]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B5653B] animate-pulse" />
              <span>國台語錄音中 {recordingSeconds} 秒...</span>
            </div>
            <AccessibleButton
              type="button"
              variant="orange"
              className="min-h-[42px] px-4 text-sm"
              onClick={stopVoiceRecording}
            >
              <Square className="h-4 w-4 fill-current" />
              <span>停止並轉繁中</span>
            </AccessibleButton>
          </div>
        ) : (
          <form onSubmit={handleSendText} className="flex items-center gap-3">
            <button
              type="button"
              onClick={startVoiceRecording}
              disabled={transcribing}
              aria-label="傳送國台語語音紀錄"
              title="支援國語、台語及國台語夾雜，統一轉繁體中文"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#FBF1EB] border border-[#E4B89F] text-[#B5653B] hover:bg-[#F5E0D3] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-colors"
            >
              {transcribing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
            <input
              type="text"
              value={inputText}
              disabled={transcribing}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="輸入身體感受或觀察（純紀錄，非問答對話）..."
              className="flex-1 min-w-0 rounded-2xl border border-[#D9D0C3] bg-[#FAF7F2] px-3.5 min-h-[44px] text-base text-[#24313C] disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={transcribing || !inputText.trim()}
              aria-label="傳送文字紀錄"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#4A6B82] text-white hover:bg-[#3B576B] disabled:opacity-40 flex items-center justify-center shrink-0 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
        <p className="text-[11px] text-center font-semibold text-[#75828E]">
          支援台灣國語／台語／國台語夾雜・一律轉出繁體中文・誤存可至「家人共同紀錄」刪除
        </p>
      </div>
    </section>
  );
}
