'use client';

import React, { useState } from 'react';
import {
  Calendar,
  ClipboardList,
  MessageCircleHeart,
  Mic,
  PenLine,
  Trash2,
  User,
} from 'lucide-react';
import DailyRecordHelperPanel from './DailyRecordHelperPanel';
import { AccessibleButton, AccessibleCard } from './ui/AccessiblePrimitives';
import { formatDateTimeTw } from '@/lib/nhi-calculator';
import type {
  Caree,
  CaregiverMember,
  DailyObservation,
} from '@/lib/types';

export type DailyRecordsSubTab = 'helper' | 'timeline';

interface DailyRecordsTimelineViewProps {
  activeCaree: Caree;
  currentUser: CaregiverMember;
  observations: DailyObservation[];
  todayDate: string;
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
}

/**
 * 單一職責：「日常紀錄」主頁面
 * - 上方 Tab Bar 區分「日常紀錄小幫手」與「家人共同紀錄」
 * - 直接遵循頂部全域被照護者切換列，不再提供多餘的「被照護者／全家人」切換
 */
export default function DailyRecordsTimelineView({
  activeCaree,
  currentUser,
  observations,
  todayDate,
  isOffline,
  elderMode,
  onAddObservation,
  onDeleteObservation,
  onQueueOffline,
}: DailyRecordsTimelineViewProps) {
  const [subTab, setSubTab] = useState<DailyRecordsSubTab>('helper');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const timelineItems = observations
    .filter((o) => o.careeId === activeCaree.careeId)
    .sort((a, b) => {
      const dateCmp = b.recordedDate.localeCompare(a.recordedDate);
      if (dateCmp !== 0) return dateCmp;
      return b.recordedAt.localeCompare(a.recordedAt);
    });

  return (
    <div className="space-y-3.5">
      {/* Top 2-Tab Bar: 日常紀錄小幫手 | 家人共同紀錄 */}
      <div
        role="tablist"
        aria-label="日常紀錄分頁切換"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#ECE5D8] border border-[#DFD5C5]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'helper'}
          onClick={() => setSubTab('helper')}
          className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold transition-all ${
            subTab === 'helper'
              ? 'bg-[#FFFEFC] text-[#8C4E2B] shadow-sm border border-[#E6DFD3]'
              : 'text-[#4A5763] hover:text-[#24313C]'
          }`}
        >
          <MessageCircleHeart
            className={`h-4 w-4 shrink-0 ${
              subTab === 'helper' ? 'text-[#B5653B]' : 'text-[#6A7682]'
            }`}
          />
          <span className="truncate">日常紀錄小幫手</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'timeline'}
          onClick={() => setSubTab('timeline')}
          className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold transition-all ${
            subTab === 'timeline'
              ? 'bg-[#FFFEFC] text-[#2B4354] shadow-sm border border-[#E6DFD3]'
              : 'text-[#4A5763] hover:text-[#24313C]'
          }`}
        >
          <ClipboardList
            className={`h-4 w-4 shrink-0 ${
              subTab === 'timeline' ? 'text-[#4A6B82]' : 'text-[#6A7682]'
            }`}
          />
          <span className="truncate">家人共同紀錄</span>
          <span
            className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
              subTab === 'timeline'
                ? 'bg-[#EDF3F7] text-[#344E61]'
                : 'bg-[#E2D9C8] text-[#5B6874]'
            }`}
          >
            {timelineItems.length}
          </span>
        </button>
      </div>

      {/* Tab 1: 日常紀錄小幫手 (Inline LINE-style Voice & Text Logger) */}
      {subTab === 'helper' ? (
        <DailyRecordHelperPanel
          key={activeCaree.careeId}
          activeCaree={activeCaree}
          currentUser={currentUser}
          todayDate={todayDate}
          isOffline={isOffline}
          elderMode={elderMode}
          onAddObservation={onAddObservation}
          onDeleteObservation={onDeleteObservation}
          onQueueOffline={onQueueOffline}
          onViewFamilyRecords={() => setSubTab('timeline')}
        />
      ) : (
        /* Tab 2: 家人共同紀錄 (Strictly Scoped to Global activeCaree) */
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#344E61]">
              {activeCaree.nickname} 的家人共同紀錄（共 {timelineItems.length}{' '}
              則 · 最新到最舊）
            </h2>
          </div>

          {timelineItems.length === 0 ? (
            <AccessibleCard className="text-center py-8 space-y-3">
              <p className="text-sm font-bold text-[#3C4A56]">
                「{activeCaree.nickname}」目前尚無日常紀錄
              </p>
              <p className="text-xs text-[#5B6874]">
                前往「日常紀錄小幫手」，用文字或國台語語音就能輕鬆記下每日身體感受。
              </p>
              <AccessibleButton
                type="button"
                variant="orange"
                elderMode={elderMode}
                onClick={() => setSubTab('helper')}
              >
                <MessageCircleHeart className="h-4 w-4" />
                <span>前往日常紀錄小幫手</span>
              </AccessibleButton>
            </AccessibleCard>
          ) : (
            <div className="relative pl-4 border-l-2 border-[#D9CFC0] space-y-3 ml-2">
              {timelineItems.map((obs) => (
                <article
                  key={obs.observationId}
                  className="relative rounded-2xl border border-[#E6DFD3] bg-[#FFFEFC] p-4 shadow-[0_1px_2px_rgba(44,54,64,0.04)] space-y-2"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[23px] top-5 h-3 w-3 rounded-full bg-[#B5653B] border-2 border-[#F7F4EE]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-[#344E61]">
                        <Calendar className="h-3.5 w-3.5 text-[#4A6B82]" />
                        <span>{obs.recordedDate.replaceAll('-', '/')}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#5B6874] font-semibold">
                        <User className="h-3.5 w-3.5" />
                        <span>{obs.authorName}</span>
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        obs.inputType === 'VOICE_STT'
                          ? 'bg-[#FBF1EB] text-[#8C4E2B]'
                          : 'bg-[#EDF3F7] text-[#344E61]'
                      }`}
                    >
                      {obs.inputType === 'VOICE_STT' ? (
                        <Mic className="h-3 w-3" />
                      ) : (
                        <PenLine className="h-3 w-3" />
                      )}
                      <span>
                        {obs.inputType === 'VOICE_STT' ? '語音紀錄' : '文字紀錄'}
                      </span>
                    </span>
                  </div>

                  <p
                    className={`text-[#24313C] leading-relaxed ${
                      elderMode ? 'text-base' : 'text-sm'
                    }`}
                  >
                    {obs.content}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F2ECE2]">
                    <p className="text-[11px] text-[#75828E] font-mono tabular-nums">
                      紀錄時間：{formatDateTimeTw(obs.recordedAt)}
                    </p>

                    {confirmDeleteId === obs.observationId ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[#7A2828]">
                          確定刪除？
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteObservation(obs.observationId);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-[#A13D3D] hover:bg-[#8A3030] text-white px-2.5 py-1 text-[11px] font-bold"
                        >
                          確認刪除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#D9D0C3] bg-[#FFFEFC] text-[#5B6874] px-2 py-1 text-[11px] font-bold"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(obs.observationId)}
                        aria-label="刪除此筆日常紀錄"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#7A2828] hover:bg-[#FDF2F2] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>刪除</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
