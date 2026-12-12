<div align="center">
  <img src="./public/app-icon.jpeg" alt="好家在 CareCompanion App Icon" width="110" />
  <h1>好家在 CareCompanion</h1>
  <p><strong>全齡家庭陪診與用藥領藥協作服務</strong> — 讓輪班陪診不漏接、慢箋領藥不撲空。</p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-black?logo=next.js" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Google_Gemini-AI-4285F4?logo=google&logoColor=white" alt="Google Gemini AI" />
  </p>
</div>

> 打造台灣跨代家庭的「**紀錄看診結果 → 一鍵分享家屬 → 慢箋領藥提醒**」一站式協作平台，並透過嚴格的零病史隱私防火牆，合規串聯社區健保藥局 B2B2C 服務。

---

## ✨ 核心功能亮點

### 👨‍👩‍👧‍👦 家庭照護端（Consumer Portal）
* **國台語 10 秒語音轉寫**：支援台灣國語、台語與國台語夾雜口述，透過 Gemini 輕量模型與 `OpenCC` 轉寫為 100% 台灣繁體中文，免除長輩打字門檻。
* **單頁看診與 AI 整理**：陪診錄音或文字一鍵整理成「就診重點、醫師交代、用藥追蹤」三段式草稿，並自動將「兩週後回診」等相對時間換算為西曆日期；覆核發布後自動鎖定紀錄。
* **健保慢箋 OCR ＋ 防重複領藥鎖**：拍照 OCR 解析處方箋，自動推算健保「提前 10 天」領藥區間；核銷內建 `expectedVersion` 樂觀鎖（`409 Conflict`），防止兩位家人重複跑藥局。
* **自述病史本人雙向確認**：家屬代編成年人病史或過敏史時先存為草稿，須經就醫本人確認無誤後才正式生效。
* **全齡無障礙設計**：支援 360px 窄螢幕與一鍵「高齡大字模式（Elder Mode）」，自動切換單欄排版並加大觸控熱區（≥44px）。

### 🏥 合作藥局端（B2B Partner Portal）
* **QR Code 優惠券核銷與漏斗**：藥師現場掃碼或輸入序號完成核銷，即時追蹤「曝光 → 領券 → 到店核銷」轉換率。
* **門市知識庫合規管理**：管理營業時間、無障礙設施與非處方日常照護品優惠，上架時自動攔截處方藥促銷違規詞。
* **Grounded-Only 藥局 RAG 問答**：僅依據門市已上架資料作答並附引用來源，遇醫療診斷或調藥提問立即觸發安全轉介。

---

## 🛡️ AI 安全護欄與法遵設計

| 防護機制 | 實作說明 |
| :--- | :--- |
| **隱私防火牆（HTTP 400）** | `GET /api/v1/ads/pharmacies` 僅接受 `district`、`ageGroup`、`gender` 去識別化白名單；若夾帶病史、過敏或處方藥名直接回傳 `400` 拒絕服務，符合《個資法》與《藥事法》。 |
| **語音防幻覺（HTTP 422）** | 遇靜音、雜音或無清晰人聲時回傳 `[NO_SPEECH]` 與 `422` 提示重錄，絕不憑空編造症狀或血壓數值。 |
| **人工覆核與紀錄鎖定** | AI 診後摘要預設為待覆核草稿，經家屬確認發布後即鎖定禁止取消此診。 |
| **伺服器端金鑰備援** | API Key 嚴格隔離於伺服器端環境變數，內建主備金鑰自動切換與 15 秒逾時保護。 |

---

## 🛠️ 技術架構（Tech Stack）

* **前端框架**：Next.js 15 (App Router)、React 19、TypeScript、Tailwind CSS v4、`motion`、`lucide-react`
* **AI 與語言處理**：`@google/genai` (Google Gemini API)、`opencc-js`（簡轉繁台灣用語）
* **實用套件**：`qrcode.react`（優惠券 QR Code）、`pptxgenjs`（簡報匯出）
* **狀態與持久化**：版本化 `localStorage` ＋ 離線操作暫存佇列
* **部署架構**：Next.js Standalone (`server.js`)，支援 Vercel 與 Google Cloud Run

---

## 📂 專案目錄結構

```text
├── app/
│   ├── api/v1/
│   │   ├── ads/            # 藥局白名單查詢、領券歸因與 QR Code 核銷
│   │   ├── audio/          # 國台語語音轉寫 (STT) 與防幻覺攔截
│   │   ├── pharmacy/       # Grounded-Only 藥局 RAG 問答與知識庫管理
│   │   ├── prescriptions/  # 慢箋處方拍照 OCR 解析
│   │   └── visits/         # 診前提問生成微調、診後摘要與回診日換算
│   ├── globals.css         # 全站配色與無障礙樣式
│   └── page.tsx            # 主應用程式入口
├── components/             # 家庭端、B2B 藥局端、高齡大字元件與底部導覽
├── lib/
│   ├── gemini.ts           # Gemini 多模型降級、雙金鑰備援與逾時控制
│   ├── nhi-calculator.ts   # 健保慢箋提前 10 天領藥區間演算法
│   ├── storage.ts          # 本機持久化與離線佇列管理
│   ├── seed-data.ts        # 精簡家庭與醫療預設測試資料
│   └── test-personas.ts    # 測試角色權限設定（家庭端＋合作藥師）
├── public/                 # App Icon 與社區藥局情境圖檔
└── server.js               # Cloud Run Standalone 啟動器
```

---

## 🚀 本機啟動指南（Quick Start）

### 1. 環境需求
* Node.js 20+
* 一組有效的 [Google Gemini API Key](https://aistudio.google.com/apikey)

### 2. 安裝相依套件
```bash
npm install
```

### 3. 設定環境變數
複製 `.env.example` 並命名為 `.env.local`：
```bash
cp .env.example .env.local
```
在 `.env.local` 中填入你的 Gemini API Key：
```env
GEMINI_API_KEY="你的_GEMINI_API_KEY"
# 選填：第二組備援金鑰
# GEMINI_API_KEY01="你的備援_GEMINI_API_KEY"
```

### 4. 啟動開發伺服器
```bash
npm run dev
```
開啟瀏覽器前往 [http://localhost:3000](http://localhost:3000) 即可開始體驗。

### 其他指令
```bash
npm run build   # 建置正式環境版本
npm run start   # 以 Standalone 模式啟動伺服器 (node server.js)
npm run lint    # 執行 ESLint 程式碼檢查
```

---

## 🧪 內建角色切換測試（Demo Sandbox）

畫面右上角／選單內建**測試角色切換器**，無須重新註冊即可一鍵體驗不同權限視角：
* **家庭照護端（5 位家庭角色）**：包含林雅婷（主照顧者）、林志豪（共同照顧者）、林阿公（就醫本人）、林阿嬤（隔代照護）、陳志明（輪流領藥），可完整驗證病史本人確認、高齡大字模式與慢箋 `409` 防重複領藥。
* **合作藥局端（B2B 藥師）**：切換至合作藥師視角，體驗 QR Code 優惠券核銷、轉換漏斗與門市知識庫管理。

---

## ⚠️ 免責聲明

本專案之 AI 語音轉寫、看診摘要與藥局小幫手功能僅供**家庭照護紀錄整理與日常非處方資訊輔助**，不構成任何醫療診斷、治療建議或處方指示。實際用藥與醫療決策請務必以醫師醫囑、醫院單據及現場藥師專業指示為準。
