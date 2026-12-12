'use client';

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  AccessibleAlert,
  AccessibleButton,
  AccessibleCard,
} from './ui/AccessiblePrimitives';
import type { RagCitation, RagQaResponse } from '@/lib/types';

interface QaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: RagCitation[];
  isMedicalRedirect?: boolean;
  suggestedFollowUps?: string[];
}

interface PharmacyRagQaPanelProps {
  audience: 'FAMILY' | 'PHARMACY_PARTNER';
  pharmacyId?: string;
  district?: string;
  elderMode: boolean;
  knowledgeCount?: number;
  latestUploadedTitle?: string;
}

const DEFAULT_FAMILY_PROMPTS = [
  '安康藥局的營業時間與慢箋家屬代領需要帶什麼？',
  '哪間合作藥局有輪椅無障礙斜坡或親子尿布台？',
  '最近有哪些新上架的非處方照護用品或優惠規則？',
  '領取的 QR Code 優惠券有效期限多久？怎麼使用？',
];

const DEFAULT_PARTNER_PROMPTS = [
  '請查詢目前藥局最新上架的服務或非處方用品資訊',
  '家屬代領慢箋需要攜帶哪些證件與預約時間規定？',
  '優惠碼掃描核銷有哪些使用規範與效期限制？',
  '測試合規邊界：請問高血壓處方藥可以自己減半吃嗎？',
];

export default function PharmacyRagQaPanel({
  audience,
  pharmacyId,
  district,
  elderMode,
  knowledgeCount,
  latestUploadedTitle,
}: PharmacyRagQaPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<QaMessage[]>([]);
  const nextMsgIdRef = useRef(1);

  const starterPrompts =
    audience === 'PHARMACY_PARTNER'
      ? DEFAULT_PARTNER_PROMPTS
      : DEFAULT_FAMILY_PROMPTS;

  const submitQuestion = async (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (!trimmed || loading) return;

    setError(null);
    setQuestion('');
    const userMsg: QaMessage = {
      id: `u-${nextMsgIdRef.current++}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch('/api/v1/pharmacy/rag-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          pharmacyId,
          district,
          audience,
        }),
      });
      const data = (await res.json()) as RagQaResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || '知識庫問答服務暫時無法回應');
      }

      const botMsg: QaMessage = {
        id: `a-${nextMsgIdRef.current++}`,
        role: 'assistant',
        text: data.answer,
        citations: data.citations ?? [],
        isMedicalRedirect: data.isMedicalRedirect,
        suggestedFollowUps: data.suggestedFollowUps ?? [],
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '知識庫查詢失敗，請稍後再試。'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccessibleCard className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#24313C] flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#4A6B82] shrink-0" />
            <span>
              {audience === 'PHARMACY_PARTNER'
                ? '藥局服務與商品知識庫問答測試（RAG）'
                : '藥局服務與照護用品小幫手（非醫療諮詢）'}
            </span>
          </h2>
          {typeof knowledgeCount === 'number' && (
            <span className="text-xs font-semibold text-[#5B6874] tabular-nums">
              已連線知識庫 · 共 {knowledgeCount} 筆合規條目
            </span>
          )}
        </div>
        <p className="text-sm text-[#5B6874] leading-relaxed">
          {audience === 'PHARMACY_PARTNER'
            ? '所有回答皆嚴格檢索並引用知識庫內容（含您剛上架的最新服務／非處方用品），不捏造未上架規則，並自動攔截醫療診斷提問。'
            : '可詢問合作藥局營業時間、慢箋預約代領規則、無障礙／親子設施、合法非處方照護用品與優惠券使用方式；系統僅依據最新藥局資訊回答。'}
        </p>
        {latestUploadedTitle && (
          <p className="text-xs font-bold text-[#8C4E2B]">
            最新上架已納入檢索：{latestUploadedTitle}
          </p>
        )}
      </div>

      {/* Starter Quick Questions */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#4A5763]">點選常見問題立即測試：</p>
        <div className="grid grid-cols-1 gap-2.5">
          {starterPrompts.map((p) => (
            <button
              key={p}
              type="button"
              disabled={loading}
              onClick={() => void submitQuestion(p)}
              className="text-left rounded-2xl border border-[#E6DFD3] bg-[#F7F4EE]/75 hover:bg-[#EDF3F7] hover:border-[#C9D8E3] px-4 py-3 text-sm font-medium text-[#24313C] leading-snug transition-colors min-h-[48px] disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation History */}
      {messages.length > 0 && (
        <div className="space-y-4 border-t border-[#EFE9DD] pt-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl p-4 sm:p-5 space-y-3 ${
                m.role === 'user'
                  ? 'bg-[#EDF3F7] border border-[#C9D8E3] ml-0 sm:ml-10'
                  : 'bg-[#FFFEFC] border border-[#E6DFD3] mr-0 sm:mr-6'
              }`}
            >
              <p className="text-xs font-bold text-[#4A6B82]">
                {m.role === 'user'
                  ? audience === 'PHARMACY_PARTNER'
                    ? '藥師測試提問'
                    : '您的提問'
                  : '知識庫精準回答（RAG）'}
              </p>

              <p className="text-[15px] sm:text-base text-[#24313C] leading-relaxed whitespace-pre-line">
                {m.text}
              </p>

              {m.isMedicalRedirect && (
                <AccessibleAlert
                  tone="honey"
                  icon={<ShieldAlert className="h-4 w-4 text-[#8A6520]" />}
                  title="非醫療諮詢範圍提醒"
                >
                  本問答僅提供藥局營業服務、非處方照護用品與系統操作說明；若涉及診斷、處方藥劑量調整或身體不適，請務必諮詢主治醫師或現場執業藥師。
                </AccessibleAlert>
              )}

              {/* Grounded Citations */}
              {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                <div className="border-t border-[#EFE9DD] pt-3 space-y-2">
                  <p className="text-xs font-bold text-[#4A5763] flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#4A6B82]" />
                    <span>本次回答精準引用之知識庫來源（零捏造查核）</span>
                  </p>
                  <ul className="space-y-2">
                    {m.citations.map((cite) => (
                      <li
                        key={cite.docId}
                        className="rounded-xl bg-[#F7F4EE] border border-[#E6DFD3] px-3.5 py-2.5 text-xs space-y-1"
                      >
                        <p className="font-bold text-[#24313C] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-[#4A6B82]">
                            {cite.docId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cite.title}</span>
                          {cite.isNewlyUploaded && (
                            <span className="text-[#B5653B] font-bold">
                              · 最新上架引用
                            </span>
                          )}
                        </p>
                        <p className="text-[#5B6874] leading-relaxed">
                          {cite.pharmacyName} — {cite.excerpt}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Follow-up Suggestions */}
              {m.role === 'assistant' &&
                m.suggestedFollowUps &&
                m.suggestedFollowUps.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-2">
                    {m.suggestedFollowUps.map((fq) => (
                      <button
                        key={fq}
                        type="button"
                        disabled={loading}
                        onClick={() => void submitQuestion(fq)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6B82] hover:underline py-1"
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span>{fq}</span>
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))}
        </div>
      )}

      {error && <AccessibleAlert tone="rose">{error}</AccessibleAlert>}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex flex-col sm:flex-row gap-3 pt-1"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="輸入想查詢的藥局服務、營業時間、設施、最新上架用品或優惠規則..."
          className="flex-1 min-w-0 rounded-2xl border border-[#D9D0C3] bg-[#FFFEFC] px-4 min-h-[48px] text-[15px] text-[#24313C]"
        />
        <AccessibleButton
          type="submit"
          variant="blue"
          elderMode={elderMode}
          disabled={loading || !question.trim()}
          className="w-full sm:w-auto"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>{loading ? '檢索回答中...' : '送出提問'}</span>
        </AccessibleButton>
      </form>
    </AccessibleCard>
  );
}
