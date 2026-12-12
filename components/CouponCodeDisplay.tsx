'use client';

import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Barcode,
  Check,
  Copy,
  Maximize2,
  QrCode,
  CheckCircle2,
} from 'lucide-react';
import { AccessibleBottomSheet, AccessibleButton } from './ui/AccessiblePrimitives';
import type { ClaimedAttribution } from '@/lib/types';

/**
 * ISO/IEC 15417 Code 128B 標準條碼編碼表（字元 ASCII 32–126 + Start B + Stop）
 * 直接輸出高解析向量 SVG，任何手機、平板或桌面螢幕皆可由門市光學條碼槍精準掃描。
 */
const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

function encodeCode128B(value: string): Array<{ x: number; w: number }> {
  const safe = value.replace(/[^\x20-\x7E]/g, '') || 'CARE-0000';
  const START_B = 104;
  const STOP = 106;
  const codes: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i) - 32;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(STOP);

  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 10; // Left quiet zone (10 modules)
  for (const c of codes) {
    const pattern = CODE128_PATTERNS[c] ?? CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i]);
      if (i % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
  }
  return bars;
}

function Code128BarcodeSvg({
  value,
  height = 76,
}: {
  value: string;
  height?: number;
}) {
  const { bars, totalWidth } = useMemo(() => {
    const b = encodeCode128B(value);
    const last = b[b.length - 1];
    const width = last ? last.x + last.w + 10 : 180; // Right quiet zone
    return { bars: b, totalWidth: width };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={`一維條碼 ${value}`}
      viewBox={`0 0 ${totalWidth} ${height}`}
      className="w-full max-w-[300px] h-auto block mx-auto"
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={0} y={0} width={totalWidth} height={height} fill="#FFFFFF" />
      {bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={4}
          width={bar.w}
          height={height - 8}
          fill="#111827"
        />
      ))}
    </svg>
  );
}

interface CouponCodeDisplayProps {
  coupon: ClaimedAttribution;
  elderMode?: boolean;
}

export default function CouponCodeDisplay({
  coupon,
  elderMode = false,
}: CouponCodeDisplayProps) {
  const [format, setFormat] = useState<'qr' | 'barcode'>('qr');
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const isRedeemed = coupon.status === 'REDEEMED';

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(coupon.couponCode).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const renderScannableGraphic = (large: boolean) => (
    <div
      className={`rounded-2xl bg-white border border-[#E6DFD3] flex flex-col items-center justify-center text-center ${
        large ? 'p-6 sm:p-8 gap-4' : 'p-4 sm:p-5 gap-3'
      } ${isRedeemed ? 'opacity-55' : ''}`}
    >
      {format === 'qr' ? (
        <QRCodeSVG
          value={coupon.couponCode}
          size={large ? 210 : 148}
          bgColor="#FFFFFF"
          fgColor="#1A242D"
          level="M"
          includeMargin
          className="max-w-full h-auto"
        />
      ) : (
        <div className="w-full py-2 px-1">
          <Code128BarcodeSvg
            value={coupon.couponCode}
            height={large ? 96 : 74}
          />
        </div>
      )}

      <div className="space-y-1">
        <p
          className={`font-mono font-bold tracking-[0.14em] text-[#1A242D] select-all ${
            large ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
          }`}
        >
          {coupon.couponCode}
        </p>
        <p className="text-xs text-[#5B6874]">
          {isRedeemed
            ? '此優惠券已完成核銷'
            : format === 'qr'
              ? '請將此 QR Code 出示給藥局櫃檯掃描'
              : '請將此條碼出示給藥局條碼槍掃描'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <article className="rounded-3xl border border-[#E5D3A3] bg-[#FFFEFC] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(44,54,64,0.04)] min-w-0">
        {/* Header Metadata */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-[#7A5B21] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
              <span>{isRedeemed ? '已核銷完成' : '有效可用'}</span>
              <span aria-hidden="true">·</span>
              <span>效期至 {coupon.expiresAt.slice(0, 10).replaceAll('-', '/')}</span>
            </p>
            <h3 className="text-base sm:text-lg font-bold text-[#24313C] leading-snug">
              {coupon.pharmacyName}
            </h3>
            <p className="text-sm text-[#8C4E2B] font-medium leading-relaxed">
              {coupon.offerHeadline}
            </p>
          </div>

          {isRedeemed && (
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4A6B82] shrink-0">
              <CheckCircle2 className="h-4 w-4" />
              <span>已使用</span>
            </span>
          )}
        </div>

        {/* Mode Toggle: QR Code / Barcode */}
        <div
          role="tablist"
          aria-label="切換條碼顯示格式"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EFE9DD]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={format === 'qr'}
            onClick={() => setFormat('qr')}
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
              format === 'qr'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                : 'text-[#5B6874] hover:text-[#24313C]'
            }`}
          >
            <QrCode className="h-4 w-4 text-[#4A6B82]" />
            <span>QR Code</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={format === 'barcode'}
            onClick={() => setFormat('barcode')}
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
              format === 'barcode'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                : 'text-[#5B6874] hover:text-[#24313C]'
            }`}
          >
            <Barcode className="h-4 w-4 text-[#B5653B]" />
            <span>條碼 Barcode</span>
          </button>
        </div>

        {/* Scannable Code Box */}
        {renderScannableGraphic(false)}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <AccessibleButton
            type="button"
            variant="blue"
            fullWidth
            elderMode={elderMode}
            onClick={() => setExpanded(true)}
          >
            <Maximize2 className="h-4 w-4" />
            <span>放大出示給藥師掃描</span>
          </AccessibleButton>
          <AccessibleButton
            type="button"
            variant="secondary"
            fullWidth
            elderMode={elderMode}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#4A6B82]" />
                <span>已複製代碼</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>複製文字代碼</span>
              </>
            )}
          </AccessibleButton>
        </div>
      </article>

      {/* High-Contrast Fullscreen Counter Presentation Modal */}
      <AccessibleBottomSheet
        open={expanded}
        title="出示給藥局掃描核銷"
        subtitle={`${coupon.pharmacyName} · 建議調亮螢幕亮度方便掃描`}
        onClose={() => setExpanded(false)}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EFE9DD]">
            <button
              type="button"
              onClick={() => setFormat('qr')}
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl text-base font-bold transition-colors ${
                format === 'qr'
                  ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                  : 'text-[#5B6874]'
              }`}
            >
              <QrCode className="h-4 w-4 text-[#4A6B82]" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => setFormat('barcode')}
              className={`inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl text-base font-bold transition-colors ${
                format === 'barcode'
                  ? 'bg-[#FFFEFC] text-[#24313C] shadow-sm'
                  : 'text-[#5B6874]'
              }`}
            >
              <Barcode className="h-4 w-4 text-[#B5653B]" />
              <span>條碼 Barcode</span>
            </button>
          </div>

          {renderScannableGraphic(true)}

          <div className="rounded-2xl bg-[#FBF5E4] border border-[#E5D3A3] p-4 space-y-1 text-sm text-[#5E4314]">
            <p className="font-bold">{coupon.offerHeadline}</p>
            <p className="text-xs tabular-nums">
              有效期限至 {coupon.expiresAt.slice(0, 10).replaceAll('-', '/')} · 僅限門市非處方用品與預約禮遇單次使用
            </p>
          </div>

          <AccessibleButton
            type="button"
            variant="secondary"
            fullWidth
            elderMode={elderMode}
            onClick={() => setExpanded(false)}
          >
            完成出示，返回畫面
          </AccessibleButton>
        </div>
      </AccessibleBottomSheet>
    </>
  );
}
