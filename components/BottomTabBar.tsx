'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Bell, Home, Store } from 'lucide-react';
import type { AppTab } from '@/lib/types';

export type BottomNavTabId = 'home' | 'activity' | 'prescriptions';

export interface BottomTabItem {
  id: BottomNavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CONSUMER_BOTTOM_TABS: BottomTabItem[] = [
  { id: 'home', label: '首頁', icon: Home },
  { id: 'activity', label: '家人動態', icon: Bell },
  { id: 'prescriptions', label: '藥局與優惠', icon: Store },
];

interface BottomTabBarProps {
  activeTab: AppTab;
  elderMode: boolean;
  reminderBadgeCount?: number;
  activityBadgeCount?: number;
  onSelectTab: (tab: BottomNavTabId) => void;
}

export default function BottomTabBar({
  activeTab,
  elderMode,
  reminderBadgeCount = 0,
  activityBadgeCount = 0,
  onSelectTab,
}: BottomTabBarProps) {
  const normalizedActiveTab: BottomNavTabId =
    activeTab === 'activity'
      ? 'activity'
      : activeTab === 'prescriptions'
        ? 'prescriptions'
        : 'home';

  return (
    <nav
      aria-label="主要功能導覽列"
      className="relative shrink-0 z-40 w-full bg-[#243544] border-t border-[#374D60] shadow-[0_-6px_20px_rgba(24,36,46,0.18)] pb-safe"
    >
      <div
        role="tablist"
        aria-label="三大主要功能切換"
        className="w-full max-w-4xl mx-auto grid grid-cols-3 min-h-[70px] md:min-h-[76px] items-stretch px-2 sm:px-4 pt-1.5 pb-1.5 gap-3"
      >
        {CONSUMER_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = normalizedActiveTab === item.id;

          const badge =
            item.id === 'home'
              ? reminderBadgeCount
              : item.id === 'activity'
                ? activityBadgeCount
                : 0;

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                badge > 0 ? `${item.label}（${badge} 則未讀提醒）` : item.label
              }
              onClick={() => onSelectTab(item.id)}
              className={`relative min-w-0 min-h-[58px] md:min-h-[62px] py-2 px-2 sm:px-3 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F4B98A] ${
                isActive
                  ? 'bg-[#344C60] text-white font-extrabold ring-1 ring-[#F0B98D]/30'
                  : 'text-[#DCE5EC] hover:bg-white/10 hover:text-white font-semibold'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-bottom-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute top-0 left-3 right-3 sm:left-6 sm:right-6 h-[3px] rounded-full bg-[#E9A874]"
                />
              )}

              <span className="relative flex items-center justify-center">
                <Icon
                  className={`h-[22px] w-[22px] shrink-0 transition-colors ${
                    isActive ? 'text-[#F4B98A]' : 'text-[#C8D6E2]'
                  }`}
                />
                {badge > 0 && (
                  <span
                    aria-hidden="true"
                    data-testid={`tab-badge-${item.id}`}
                    className="absolute -top-1.5 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D96B27] text-white text-[11px] font-mono font-bold flex items-center justify-center border border-[#243544]"
                  >
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </span>

              <span
                className={`w-full truncate text-center leading-tight tracking-tight ${
                  elderMode
                    ? 'text-[13px] sm:text-[14px]'
                    : 'text-[12px] sm:text-[13px] md:text-[14px]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
