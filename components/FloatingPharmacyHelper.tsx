'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  HeartHandshake,
  HelpCircle,
  Loader2,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { AccessibleAlert } from './ui/AccessiblePrimitives';
import type { RagCitation, RagQaResponse } from '@/lib/types';

interface FloatingPharmacyHelperProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  district: string;
  elderMode: boolean;
}

interface HelperMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: RagCitation[];
  isMedicalRedirect?: boolean;
  suggestedFollowUps?: string[];
}

const COMMON_FAQS = [
  '安康藥局營業時間到幾點？慢箋預約要帶什麼？',
  '哪家合作藥局有無障礙入口或親子友善空間？',
  '門市目前有哪些長者居家照護或兒童用品優惠？',
  '領取的優惠券 QR Code 或條碼該怎麼使用？',
  '阿公血壓比較高可以自己停藥嗎？（測試非醫療攔截）',
];

export default function FloatingPharmacyHelper({
  open,
  onOpenChange,
  district,
  elderMode,
}: FloatingPharmacyHelperProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFaqs, setShowFaqs] = useState(true);
  const nextIdRef = useRef(1);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<HelperMessage[]>([
    {
      id: 'welcome-0',
      role: 'assistant',
      text: '嗨～我是「好家在」藥局小幫手！\n我可以幫您查詢合作藥局的營業時間、慢箋預約代領規則、無障礙／親子設施、合法非處方照護用品與優惠券用法。\n點選下方常見問題，或直接打字問我喔！',
    },
  ]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length, loading]);

  const submitQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setError(null);
    setQuestion('');
    setShowFaqs(false);

    const userMsg: HelperMessage = {
      id: `u-${nextIdRef.current++}`,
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
          district,
          audience: 'FAMILY',
        }),
      });
      const data = (await res.json()) as RagQaResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || '藥局小幫手暫時忙碌中，請稍後再試');
      }

      const botMsg: HelperMessage = {
        id: `a-${nextIdRef.current++}`,
        role: 'assistant',
        text: data.answer,
        citations: data.citations ?? [],
        isMedicalRedirect: data.isMedicalRedirect,
        suggestedFollowUps: data.suggestedFollowUps ?? [],
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '查詢藥局小幫手時發生錯誤，請稍後再試。'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Clean Compact Circular Floating Helper Trigger (No Auto-Expanded Text Bubble) */}
      {!open && (
        <div className="absolute bottom-[84px] md:bottom-[92px] right-4 md:right-6 z-40">
          <button
            type="button"
            data-testid="floating-pharmacy-helper-btn"
            onClick={() => onOpenChange(true)}
            aria-label="開啟藥局小幫手（非醫療諮詢）"
            title="藥局小幫手（非醫療諮詢）"
            className="h-12 w-12 rounded-full bg-[#4A6B82] hover:bg-[#3B576B] text-white shadow-[0_6px_18px_rgba(36,49,60,0.22)] flex items-center justify-center active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B82] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F4EE]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Customer-Service Style Popup Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="藥局服務與照護用品小幫手（非醫療諮詢）"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-[78px] md:bottom-[88px] right-2.5 left-2.5 md:left-auto md:right-6 md:w-[410px] max-h-[76%] z-50 flex flex-col rounded-3xl border border-[#E5D3A3] bg-[#FFFEFC] shadow-[0_18px_48px_rgba(36,49,60,0.22)] overflow-hidden"
          >
            {/* Persistent Cute Header */}
            <div className="shrink-0 bg-gradient-to-r from-[#FBF5E4] via-[#FBF1EB] to-[#EDF3F7] border-b border-[#E6DFD3] px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-[#FFFEFC] border border-[#E8CBB9] flex items-center justify-center text-[#B5653B] shadow-sm shrink-0 relative">
                  <HeartHandshake className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-[#24313C] truncate">
                    藥局服務與照護用品小幫手
                  </h2>
                  <p className="text-xs font-bold text-[#8C4E2B] truncate">
                    目前查詢區域：{district} · 僅引用藥局最新上架資訊
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="關閉藥局小幫手視窗"
                onClick={() => onOpenChange(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FFFEFC]/90 border border-[#E6DFD3] flex items-center justify-center text-[#4A5763] hover:bg-[#F7F4EE] shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Persistent Non-Medical Banner (Always Visible!) */}
            <div className="shrink-0 bg-[#FBF5E4] border-b border-[#E5D3A3] px-4 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[#5E4314]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-[#B5653B] shrink-0" />
                <span>非醫療諮詢｜不提供看病診斷或處方藥劑量調整</span>
              </span>
              <button
                type="button"
                onClick={() => setShowFaqs((v) => !v)}
                className="inline-flex items-center gap-1 text-[#344E61] hover:underline shrink-0"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{showFaqs ? '隱藏常見問題' : '常見問題'}</span>
              </button>
            </div>

            {/* Scrollable Chat Transcript + Quick FAQ Chips */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#FAF7F2]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 space-y-2.5 shadow-[0_1px_2px_rgba(36,49,60,0.05)] ${
                      m.role === 'user'
                        ? 'bg-[#4A6B82] text-white rounded-br-md'
                        : 'bg-[#FFFEFC] border border-[#E6DFD3] text-[#24313C] rounded-bl-md'
                    }`}
                  >
                    <p
                      className={`leading-relaxed whitespace-pre-line ${
                        elderMode ? 'text-base' : 'text-sm'
                      }`}
                    >
                      {m.text}
                    </p>

                    {m.isMedicalRedirect && (
                      <AccessibleAlert
                        tone="honey"
                        icon={<ShieldAlert className="h-4 w-4 text-[#8A6520]" />}
                        title="非醫療諮詢提醒"
                      >
                        本客服僅提供藥局營業服務與合法非處方照護用品資訊；用藥調整或身體不適請洽主治醫師或現場藥師。
                      </AccessibleAlert>
                    )}

                    {m.role === 'assistant' &&
                      m.citations &&
                      m.citations.length > 0 && (
                        <div className="border-t border-[#EFE9DD] pt-2.5 space-y-1.5">
                          <p className="text-[11px] font-bold text-[#4A6B82] flex items-center gap-1">
                            <BookOpen className="h-3.5 w-3.5 shrink-0" />
                            <span>引用藥局知識庫來源：</span>
                          </p>
                          <ul className="space-y-1">
                            {m.citations.map((c) => (
                              <li
                                key={c.docId}
                                className="rounded-xl bg-[#F7F4EE] px-2.5 py-1.5 text-[11px] text-[#4A5763]"
                              >
                                <span className="font-mono font-bold text-[#344E61]">
                                  {c.docId}
                                </span>{' '}
                                · {c.title}
                                {c.isNewlyUploaded && (
                                  <span className="text-[#B5653B] font-bold">
                                    （最新上架）
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {m.role === 'assistant' &&
                      m.suggestedFollowUps &&
                      m.suggestedFollowUps.length > 0 && (
                        <div className="pt-1 flex flex-col gap-1.5">
                          {m.suggestedFollowUps.map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              disabled={loading}
                              onClick={() => void submitQuestion(fq)}
                              className="text-left inline-flex items-start gap-1.5 rounded-xl bg-[#EDF3F7]/75 hover:bg-[#EDF3F7] px-3 py-2 text-xs font-semibold text-[#344E61] transition-colors"
                            >
                              <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#4A6B82]" />
                              <span>{fq}</span>
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              ))}

              {/* Common FAQs Panel */}
              {showFaqs && (
                <div className="rounded-2xl border border-[#E5D3A3] bg-[#FFFEFC] p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[#5E4314] flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4 text-[#B5653B]" />
                    <span>常見問題（點一下立即詢問｜非醫療諮詢）</span>
                  </p>
                  <div className="space-y-2">
                    {COMMON_FAQS.map((faq) => (
                      <button
                        key={faq}
                        type="button"
                        disabled={loading}
                        onClick={() => void submitQuestion(faq)}
                        className="w-full text-left rounded-xl border border-[#E6DFD3] bg-[#F7F4EE]/80 hover:bg-[#EDF3F7] hover:border-[#C9D8E3] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#24313C] leading-snug transition-colors min-h-[42px]"
                      >
                        {faq}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-2xl bg-[#FFFEFC] border border-[#E6DFD3] px-4 py-2.5 text-xs font-semibold text-[#4A6B82]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>藥局小幫手正在翻閱最新藥局資訊...</span>
                </div>
              )}

              {error && <AccessibleAlert tone="rose">{error}</AccessibleAlert>}
              <div ref={scrollEndRef} />
            </div>

            {/* Sticky Bottom Input Bar + Persistent Non-Medical Reminder */}
            <div className="shrink-0 border-t border-[#E6DFD3] bg-[#FFFEFC] p-3 space-y-2">
              <p className="text-[11px] font-semibold text-[#6E4F1A] px-1">
                ※ 非醫療諮詢視窗：僅供查詢藥局服務、營業時段與非處方日常照護用品
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuestion(question);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="請問想查藥局時間、設施或照護用品..."
                  className="flex-1 min-w-0 rounded-xl border border-[#D9D0C3] bg-[#FAF7F2] px-3.5 min-h-[46px] text-sm text-[#24313C]"
                />
                <button
                  type="submit"
                  disabled={loading || !question.trim()}
                  aria-label="送出問題"
                  className="min-h-[46px] px-4 rounded-xl bg-[#B5653B] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 hover:bg-[#9D5530] disabled:opacity-50 shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span>問</span>
                </button>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
