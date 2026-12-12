import * as OpenCC from 'opencc-js';

let cachedCnToTwConverter: ((text: string) => string) | null = null;

function getCnToTwConverter(): (text: string) => string {
  if (!cachedCnToTwConverter) {
    cachedCnToTwConverter = OpenCC.Converter({ from: 'cn', to: 'tw' });
  }
  return cachedCnToTwConverter;
}

/**
 * 單一職責：強制將任何簡體中文轉為標準台灣繁體中文（zh-TW）
 * - 確保本 App 所有語音轉文字（國語、台語、國台語夾雜）與 AI 摘要、提問輸出絕不出現簡體字
 * - 既有的繁體字、數字、日期、英文與標點符號皆完整保留
 */
export function toTraditionalChinese(text: string): string {
  if (!text) return '';
  try {
    return getCnToTwConverter()(text);
  } catch {
    return text;
  }
}

export function toTraditionalChineseList(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => toTraditionalChinese(item.trim()));
}
