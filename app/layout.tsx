import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '好家在 CareCompanion｜全齡家庭陪診與用藥領藥協作服務',
  description:
    '全齡家庭陪診與用藥領藥協作服務：整合選填自述病史與本人確認、日常語音觀察紀錄、AI 陪診前準備提問、陪診錄音一鍵轉摘要與下次回診偵測、慢箋追蹤與合規社區藥局媒合。',
  openGraph: {
    title: '好家在 CareCompanion｜全齡家庭陪診與用藥領藥協作服務',
    description:
      '解決跨代輪流陪診資訊落差，串聯長輩與兒童的日常觀察、陪診前準備、陪診後錄音摘要、慢箋追蹤與社區藥局服務。',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '好家在 CareCompanion｜全齡家庭陪診與用藥領藥協作服務',
    description:
      '全齡家庭陪診與用藥領藥協作服務，讓全家精準掌握醫囑、過敏警示、領藥與下次回診節點。',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#4A6B82',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-Hant">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#F7F4EE] text-[#24313C] selection:bg-[#FBF5E4] selection:text-[#24313C] overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
