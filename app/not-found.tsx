import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#F7F4EE] text-[#24313C] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-[#FFFEFC] border border-[#ECE6DB] p-6 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#24313C]">找不到此頁面</h1>
        <p className="text-sm text-[#6B7682] leading-relaxed">
          您造訪的連結可能已過期或不存在，請返回首頁繼續使用好家在 CareCompanion。
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-[#B5653B] hover:bg-[#9D532E] text-white font-bold px-5 min-h-[44px] text-sm transition-colors"
        >
          返回首頁
        </Link>
      </div>
    </main>
  );
}
