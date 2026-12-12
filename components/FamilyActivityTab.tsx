'use client';

import React from 'react';
import {
  Bell,
  CalendarCheck2,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Link2,
  Pill,
  ShieldCheck,
  UserMinus,
} from 'lucide-react';
import { AccessibleCard } from './ui/AccessiblePrimitives';
import { formatDateTimeTw } from '@/lib/nhi-calculator';
import type {
  AppTab,
  Caree,
  ClinicSubTab,
  FamilyNotification,
} from '@/lib/types';

interface FamilyActivityTabProps {
  activeCaree: Caree;
  notifications: FamilyNotification[];
  elderMode: boolean;
  onMarkRead?: (notificationId: string) => void;
  onMarkAllRead?: (careeId: string) => void;
  onNavigateRecord: (params: {
    careeId: string;
    tab: AppTab;
    visitId?: string;
    clinicSubTab?: ClinicSubTab;
  }) => void;
}

const CATEGORY_META: Record<
  FamilyNotification['category'],
  {
    label: string;
    textClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  SELF_CONFIRMED: {
    label: '病史已確認',
    textClass: 'text-[#2B4354]',
    icon: ShieldCheck,
  },
  REVISION_RESOLVED: {
    label: '病史已調整',
    textClass: 'text-[#2B4354]',
    icon: CheckCircle2,
  },
  SELF_CONFIRM_REQUEST: {
    label: '病史送審',
    textClass: 'text-[#7A5B21]',
    icon: ShieldCheck,
  },
  REVISION_REQUESTED: {
    label: '退回調整',
    textClass: 'text-[#8C4E2B]',
    icon: ClipboardList,
  },
  PRE_VISIT_READY: {
    label: '行前已就緒',
    textClass: 'text-[#2B4354]',
    icon: CalendarCheck2,
  },
  VISIT_REMINDER_24H: {
    label: '門診排程',
    textClass: 'text-[#7A5B21]',
    icon: CalendarCheck2,
  },
  SUMMARY_PUBLISHED: {
    label: '看診結果分享',
    textClass: 'text-[#1F653E]',
    icon: FileCheck2,
  },
  REFILL_COMPLETED: {
    label: '領藥已完成',
    textClass: 'text-[#1E5682]',
    icon: Pill,
  },
  REFILL_REMINDER: {
    label: '領藥提醒',
    textClass: 'text-[#8C4510]',
    icon: Pill,
  },
  CAREE_LINKED: {
    label: '檔案串連',
    textClass: 'text-[#2B4354]',
    icon: Link2,
  },
  CAREE_LINK_REQUESTED: {
    label: '串連申請',
    textClass: 'text-[#7A5B21]',
    icon: Link2,
  },
  CAREE_UNLINKED: {
    label: '退出照護',
    textClass: 'text-[#8C4E2B]',
    icon: UserMinus,
  },
};

/**
 * 單一職責：「家人動態」分頁，依目前正在照護對象顯示看診分享與領藥動態，支援未讀狀態與一鍵跳轉。
 */
export default function FamilyActivityTab({
  activeCaree,
  notifications,
  elderMode,
  onMarkRead,
  onMarkAllRead,
  onNavigateRecord,
}: FamilyActivityTabProps) {
  const careeRecords = notifications
    .filter((n) => n.careeId === activeCaree.careeId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = careeRecords.filter((n) => !n.read).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <Bell className="h-5 w-5 text-[#4A6B82] shrink-0" aria-hidden="true" />
          <h1 className="text-lg font-extrabold text-[#24313C] break-words whitespace-normal">
            {activeCaree.nickname} 的家人動態
          </h1>
          {unreadCount > 0 && (
            <span className="rounded-lg bg-[#B5653B] text-white text-xs font-bold px-2.5 py-0.5 tabular-nums shrink-0">
              {unreadCount} 則未讀
            </span>
          )}
        </div>

        {unreadCount > 0 && onMarkAllRead && (
          <button
            type="button"
            onClick={() => onMarkAllRead(activeCaree.careeId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8E3] bg-[#EDF3F7] hover:bg-[#DFECF4] px-3.5 min-h-[44px] text-sm font-bold text-[#2B4354] shrink-0 transition-colors"
          >
            <CheckCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>全部標為已讀</span>
          </button>
        )}
      </div>

      <AccessibleCard className="p-4 sm:p-5">
        {careeRecords.length === 0 ? (
          <p className="text-base text-[#6A7682] py-8 text-center break-words whitespace-normal leading-relaxed">
            「{activeCaree.nickname}」目前尚無家人分享動態。在首頁完成看診紀錄發布或標記領藥後，會自動同步顯示在這裡。
          </p>
        ) : (
          <div className="divide-y divide-[#EFE9DD]">
            {careeRecords.map((item) => {
              const meta =
                CATEGORY_META[item.category] ?? CATEGORY_META.SUMMARY_PUBLISHED;
              const Icon = meta.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onMarkRead?.(item.id);
                    onNavigateRecord({
                      careeId: item.careeId,
                      tab: item.targetTab,
                      visitId: item.targetVisitId,
                      clinicSubTab: item.targetClinicSubTab,
                    });
                  }}
                  className={`w-full text-left py-4 first:pt-1.5 last:pb-1.5 hover:bg-[#FAF7F2] rounded-xl px-3 -mx-3 transition-colors flex items-start justify-between gap-3 min-h-[56px] ${
                    !item.read ? 'bg-[#FBF5E4]/45' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm">
                      {!item.read && (
                        <span
                          aria-label="未讀"
                          className="h-2.5 w-2.5 rounded-full bg-[#B5653B] shrink-0"
                        />
                      )}
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${meta.textClass}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{meta.label}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#C9BFA9]">
                        ·
                      </span>
                      <span className="text-xs text-[#75828E] font-mono tabular-nums">
                        {formatDateTimeTw(item.createdAt)}
                      </span>
                    </div>
                    <p
                      className={`font-extrabold text-[#24313C] leading-relaxed break-words whitespace-normal ${
                        elderMode ? 'text-base' : 'text-sm sm:text-base'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs sm:text-sm text-[#5B6874] leading-relaxed break-words whitespace-normal">
                      {item.body}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#75828E] shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        )}
      </AccessibleCard>
    </div>
  );
}
