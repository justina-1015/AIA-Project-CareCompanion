import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * 單一來源文件下載端點：讀取專案根目錄 PRD.md 並以附件格式提供下載
 */
export async function GET() {
  try {
    const filePath = path.join(process.cwd(), 'PRD.md');
    const content = await readFile(filePath, 'utf-8');

    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': 'attachment; filename="CareCompanion-PRD.md"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: '找不到 PRD.md 檔案，請確認文件已產生。' },
      { status: 404 }
    );
  }
}
