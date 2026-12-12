'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Pause,
  Play,
  Square,
  RotateCcw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { AccessibleButton } from './ui/AccessiblePrimitives';

export interface RecordedAudioPayload {
  audioBase64: string;
  mimeType: string;
  durationSeconds: number;
  objectUrl: string;
}

interface VoiceRecorderControlProps {
  label?: string;
  helperText?: string;
  elderMode?: boolean;
  isProcessing?: boolean;
  processingLabel?: string;
  disabled?: boolean;
  flat?: boolean;
  hero?: boolean;
  onRecordingComplete: (payload: RecordedAudioPayload) => void;
  onClear?: () => void;
}

export default function VoiceRecorderControl({
  label = '語音錄製',
  helperText = '支援國語、台語（閩南語）及國台語夾雜口說，統一轉為繁體中文；錄製過程可隨時暫停或續錄',
  elderMode = false,
  isProcessing = false,
  processingLabel = '正在辨識語音，約需 5–10 秒...',
  disabled = false,
  flat = false,
  hero = false,
  onRecordingComplete,
  onClear,
}: VoiceRecorderControlProps) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'recorded'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [isEncoding, setIsEncoding] = useState(false);
  const [processingSeconds, setProcessingSeconds] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);

  const isBusy = isProcessing || isEncoding;
  const controlsLocked = isBusy || disabled;

  useEffect(() => {
    if (!isBusy) return;
    const startedAt = Date.now();
    const resetId = window.setTimeout(() => {
      setProcessingSeconds(1);
    }, 0);
    const intervalId = window.setInterval(() => {
      setProcessingSeconds(
        Math.max(1, Math.floor((Date.now() - startedAt) / 1000) + 1)
      );
    }, 1000);
    return () => {
      window.clearTimeout(resetId);
      window.clearInterval(intervalId);
    };
  }, [isBusy]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleStart = async () => {
    if (controlsLocked) return;
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('目前瀏覽器不支援麥克風錄音，請改用下方文字輸入或示範逐字稿。');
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
      secondsRef.current = 0;
      setSeconds(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const rawMime = recorder.mimeType || supportedType || 'audio/webm';
        const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: cleanMime });

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        if (blob.size === 0) {
          setIsEncoding(false);
          setError('未收錄到有效音訊資料，請確認麥克風未靜音後再重試一次。');
          setStatus('idle');
          return;
        }

        const url = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });

        setIsEncoding(true);
        const reader = new FileReader();
        reader.onerror = () => {
          setIsEncoding(false);
          setError('音訊檔案轉換失敗，請重新錄製或改用打字記錄。');
        };
        reader.onloadend = () => {
          setIsEncoding(false);
          const result = typeof reader.result === 'string' ? reader.result : '';
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          if (!base64) {
            setError('音訊檔案轉換失敗，請重新錄製或改用打字記錄。');
            return;
          }
          onRecordingComplete({
            audioBase64: base64,
            mimeType: cleanMime,
            durationSeconds: Math.max(1, secondsRef.current),
            objectUrl: url,
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setStatus('recording');
      startTimer();
    } catch {
      setError('無法啟用麥克風權限，請允許瀏覽器使用麥克風，或改用文字輸入。');
    }
  };

  const handlePauseResume = () => {
    if (controlsLocked) return;
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (status === 'recording' && rec.state === 'recording') {
      rec.pause();
      stopTimer();
      setStatus('paused');
    } else if (status === 'paused' && rec.state === 'paused') {
      rec.resume();
      startTimer();
      setStatus('recording');
    }
  };

  const handleStop = () => {
    if (controlsLocked) return;
    stopTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      setIsEncoding(true);
      try {
        if (rec.state === 'recording') {
          rec.requestData();
        }
      } catch {
        // Ignore browsers where requestData is unsupported
      }
      rec.stop();
    }
    setStatus('recorded');
  };

  const handleReset = () => {
    if (controlsLocked) return;
    stopTimer();
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    secondsRef.current = 0;
    setSeconds(0);
    setStatus('idle');
    setError(null);
    onClear?.();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const progressPercent = Math.min(92, Math.max(12, processingSeconds * 9));

  return (
    <div
      className={
        flat
          ? 'space-y-3.5 min-w-0'
          : 'rounded-2xl border border-[#ECE6DB] bg-[#FAF7F2] p-4 space-y-3 min-w-0'
      }
      aria-busy={isBusy}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`${
              hero ? 'text-base sm:text-lg font-extrabold' : 'font-bold'
            } text-[#24313C] break-words whitespace-normal leading-snug`}
          >
            {label}
          </p>
          {helperText && (
            <p className="text-xs sm:text-sm text-[#6B7682] mt-0.5 leading-relaxed break-words whitespace-normal">
              {helperText}
            </p>
          )}
        </div>
        <div className="font-mono text-base font-bold tabular-nums text-[#344E61] flex items-center gap-2 shrink-0">
          {status === 'recording' && (
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[#B5653B] animate-pulse"
              aria-label="錄音中"
            />
          )}
          <span>
            {mm}:{ss}
          </span>
        </div>
      </div>

      {isBusy && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#C6D8E4] bg-[#EDF3F7] p-3.5 space-y-2.5"
        >
          <div className="flex items-start gap-2.5 text-sm font-bold text-[#2B4354]">
            <Loader2 className="h-5 w-5 animate-spin text-[#4A6B82] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="break-words whitespace-normal leading-relaxed">
                {isEncoding
                  ? '正在整理錄音檔，即將開始語音辨識...'
                  : processingLabel}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#4A6B82]">
                已等待 {processingSeconds} 秒 · 辨識期間已暫時鎖定按鈕防止重複送出
              </p>
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-[#D7E4EC] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4A6B82] transition-all duration-700 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#E7BEBE] bg-[#FDF2F2] p-3 text-sm text-[#7A2828] leading-relaxed">
          <AlertCircle className="h-4 w-4 shrink-0 mt-1 text-[#A13D3D]" />
          <span className="break-words whitespace-normal">{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {status === 'idle' && (
          <AccessibleButton
            type="button"
            variant="orange"
            fullWidth={hero}
            elderMode={elderMode}
            disabled={controlsLocked}
            onClick={handleStart}
            className={hero ? 'min-h-[54px] text-base font-extrabold' : undefined}
          >
            <Mic className="h-5 w-5 shrink-0" />
            <span>開始錄音</span>
          </AccessibleButton>
        )}

        {(status === 'recording' || status === 'paused') && (
          <>
            <AccessibleButton
              type="button"
              variant="secondary"
              elderMode={elderMode}
              disabled={controlsLocked}
              onClick={handlePauseResume}
            >
              {status === 'recording' ? (
                <>
                  <Pause className="h-4 w-4 shrink-0" />
                  <span>暫停</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 shrink-0" />
                  <span>繼續錄音</span>
                </>
              )}
            </AccessibleButton>

            <AccessibleButton
              type="button"
              variant="danger"
              elderMode={elderMode}
              disabled={controlsLocked}
              onClick={handleStop}
            >
              <Square className="h-4 w-4 fill-current shrink-0" />
              <span>結束錄音</span>
            </AccessibleButton>
          </>
        )}

        {status === 'recorded' && (
          <AccessibleButton
            type="button"
            variant="secondary"
            elderMode={elderMode}
            disabled={controlsLocked}
            onClick={handleReset}
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>{isBusy ? '語音處理中...' : '重新錄製'}</span>
          </AccessibleButton>
        )}
      </div>

      {previewUrl && status === 'recorded' && (
        <div className="pt-1">
          <audio controls src={previewUrl} className="w-full h-11" />
        </div>
      )}
    </div>
  );
}
