# 🏠 好家在 CareCompanion

**全齡家庭陪診與用藥領藥協作服務** — 讓輪班陪診不漏接、慢箋領藥不撲空。

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-AI-4285F4?logo=google&logoColor=white)

> 打造台灣跨代家庭的「**紀錄看診結果 → 一鍵分享家屬 → 慢箋領藥提醒**」一站式協作平台，並透過嚴格的零病史隱私防火牆，合規串聯社區健保藥局 B2B2C 服務。

---

## ✨ 核心功能亮點

### 👨‍👩‍👧‍👦 家庭照護端（Consumer Portal）
* **國台語 10 秒語音轉寫**：支援台灣國語、台語與國台語夾雜口述，透過 Gemini 輕量模型與 `OpenCC` 轉寫為 100% 台灣繁體中文，免除長輩打字門檻。
* **單頁看診與 AI 整理**：陪診錄音或文字一鍵整理成「就診重點、醫師交代、用藥追蹤」三段式草稿，並自動將「兩週後回診」等相對時間換算為西曆日期；覆核發布後自動鎖定紀錄。
* **健保慢箋 OCR ＋ 防重複領藥鎖**：拍照 OCR 解析處方箋，自動推算健保「提前 10 天」領藥區間；核銷內建 `expectedVersion` 樂觀鎖（`409 Conflict`），防止兩位家人重複跑藥局。
* **自述病史本人雙向確認**：家屬代編成年人病史或過敏史時先存為草稿，須經就醫本人確認無誤後才正式生效。
* **全
