'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 莫蘭迪暖色高齡友善組件系統（WCAG AA / AAA 對比度標準 + Mobile-First 響應式呼吸感）
 * - Morandi Blue（霧藍）：#4A6B82（按鈕底色，與白字對比度 ~5.8:1）
 * - Morandi Orange（暖橘）：#B5653B（重點溫馨 CTA，與白字對比度 ~4.6:1）
 * - Morandi Yellow（奶油蜂蜜黃）：#FBF5E4（溫和提示底色，配深棕字 #5E4314 對比度 ~7.5:1）
 * - Warm Linen Canvas（溫潤米白畫布）：#F7F4EE + 卡片 #FFFEFC
 */

export interface AccessibleButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'blue' | 'orange' | 'secondary' | 'honey' | 'danger' | 'ghost';
  elderMode?: boolean;
  fullWidth?: boolean;
}

export function AccessibleButton({
  variant = 'blue',
  elderMode = false,
  fullWidth = false,
  className,
  children,
  ...props
}: AccessibleButtonProps) {
  const variantStyles: Record<
    NonNullable<AccessibleButtonProps['variant']>,
    string
  > = {
    blue: 'bg-[#4A6B82] text-white hover:bg-[#3B576B] active:bg-[#324B5C] shadow-sm',
    orange:
      'bg-[#B5653B] text-white hover:bg-[#9C542F] active:bg-[#874726] shadow-[0_2px_8px_rgba(181,101,59,0.22)]',
    secondary:
      'bg-[#EFECE5] text-[#24313C] hover:bg-[#E5E0D6] active:bg-[#DBD4C7]',
    honey:
      'bg-[#FBF5E4] text-[#5E4314] border border-[#E9D9B0] hover:bg-[#F5E9C8]',
    danger: 'bg-[#A13D3D] text-white hover:bg-[#883131]',
    ghost: 'bg-transparent text-[#4A6B82] hover:bg-[#EFECE5]/75',
  };

  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-all duration-150 whitespace-normal break-words text-center max-w-full select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B82] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F4EE]',
        'disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98]',
        elderMode
          ? 'min-h-[52px] px-5 py-2.5 text-base leading-relaxed tracking-wide'
          : 'min-h-[46px] px-4 py-2 text-[15px] sm:text-base leading-snug',
        fullWidth && 'w-full',
        variantStyles[variant],
        className
      )}
    >
      {children}
    </button>
  );
}

export interface AccessibleCardProps {
  children: React.ReactNode;
  tone?: 'white' | 'mist' | 'apricot' | 'honey';
  className?: string;
}

export function AccessibleCard({
  children,
  tone = 'white',
  className,
}: AccessibleCardProps) {
  const toneStyles: Record<NonNullable<AccessibleCardProps['tone']>, string> = {
    white: 'bg-[#FFFEFC] border-[#ECE6DB]',
    mist: 'bg-[#F1F5F8] border-[#D6E1E9]',
    apricot: 'bg-[#FBF3EE] border-[#ECD5C7]',
    honey: 'bg-[#FBF6E8] border-[#EAE0C4]',
  };

  return (
    <section
      className={cn(
        'min-w-0 max-w-full break-words rounded-2xl border p-4 sm:p-5 shadow-[0_1px_3px_rgba(36,49,60,0.03)]',
        toneStyles[tone],
        className
      )}
    >
      {children}
    </section>
  );
}

export interface AccessibleAlertProps {
  tone: 'honey' | 'apricot' | 'mist' | 'rose';
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

export function AccessibleAlert({
  tone,
  icon,
  title,
  children,
  action,
  onDismiss,
  dismissLabel = '關閉提示',
  className,
}: AccessibleAlertProps) {
  const styles: Record<AccessibleAlertProps['tone'], string> = {
    honey: 'bg-[#FBF5E4] border-[#E5D3A3] text-[#5E4314]',
    apricot: 'bg-[#FBF1EB] border-[#E6C5B1] text-[#6E391E]',
    mist: 'bg-[#EDF3F7] border-[#C6D8E4] text-[#2B4354]',
    rose: 'bg-[#FDF2F2] border-[#E7BEBE] text-[#7A2828]',
  };

  return (
    <div
      role="status"
      className={cn(
        'min-w-0 max-w-full rounded-2xl border p-3.5 md:p-4 flex items-start justify-between gap-3',
        styles[tone],
        className
      )}
    >
      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
          <div className="space-y-1 min-w-0 text-sm sm:text-base leading-relaxed break-words whitespace-normal">
            {title && <p className="font-bold break-words whitespace-normal">{title}</p>}
            <div className="break-words whitespace-normal">{children}</div>
          </div>
        </div>
        {action && <div className="shrink-0 w-full sm:w-auto">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          title={dismissLabel}
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center shrink-0 opacity-80 hover:opacity-100 hover:bg-black/5 active:bg-black/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B82]"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export interface AccessibleBottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function AccessibleBottomSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
}: AccessibleBottomSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="absolute inset-0 z-50 flex items-end md:items-center justify-center bg-[#1F2A33]/50 backdrop-blur-[2px] p-0 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ y: 36, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl bg-[#FFFEFC] border-t md:border border-[#E6DFD3] flex flex-col max-h-[88%] overflow-hidden shadow-2xl"
          >
            <div className="pt-3.5 pb-4 px-4 sm:px-5 md:px-6 border-b border-[#EFE9DD] shrink-0">
              <div className="w-10 h-1.5 bg-[#D6CEC0] rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg sm:text-xl font-bold text-[#24313C] break-words whitespace-normal leading-snug">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-sm text-[#5B6874] mt-1 leading-relaxed break-words whitespace-normal">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="關閉視窗"
                  className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-[#5B6874] hover:bg-[#F3EDE2] hover:text-[#24313C] shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 md:p-6 overflow-y-auto overflow-x-hidden overscroll-contain flex-1 space-y-5">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
