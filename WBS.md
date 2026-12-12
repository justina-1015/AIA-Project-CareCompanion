# 好家在 CareCompanion｜系統現況回推 WBS 工作分解結構與架構規格書

- **文件版本**：v1.0（依據現行程式碼庫 `carecompanion_app_state_v10` 反向工程盤點）
- **專案名稱**：好家在 CareCompanion（全齡家庭陪診與用藥領藥協作服務）
- **技術棧**：Next.js 15.5（App Router / Standalone）、React 19、TypeScript 5.9、Tailwind CSS v4、Motion、Google Gemini SDK（`@google/genai`）、OpenCC（`opencc-js`）、Lucide Icons、QRCode（`qrcode.react`）
- **盤點日期**：2026-12-04

---

## 1. 專案範圍基準（Scope Baseline）

本系統提供 **雙入口（Dual-Portal）** 協作平台：
1. **家庭照護端（Consumer Portal）**：串聯全齡被照護者（本人、長輩、成年家人、未成年兒童）之病史自述確認、日常國台語語音紀錄、門診照護（診前準備 → 看診當日 → 診後摘要）、家庭協作通知、慢箋三次領藥追蹤、鄰近健保合作藥局媒合與角色專屬優惠券。
2. **合作藥局端（B2B Pharmacy Partner Portal）**：提供藥局門市優惠券核銷（QR Code / 序號）、轉換漏斗分析、門市知識庫合規管理與 RAG 檢索問答測試。

---

## 2. PMP WBS 工作分解結構（Work Breakdown Structure）

### 2.1 WBS 總覽樹

```text
0.0 好家在 CareCompanion 全齡家庭陪診與用藥領藥協作服務
├── 1.0 系統基礎架構、介面框架與雲端部署
│   ├── 1.1 Next.js App Router 與 Cloud Run Standalone 部署架構
│   ├── 1.2 全站莫蘭迪無障礙設計系統與高齡模式（Elder Mode）
│   ├── 1.3 五分頁深色底部導覽列與捲動歸零控制
│   └── 1.4 客戶端狀態持久化（v10）、版本遷移與離線佇列
├── 2.0 身分角色、權限治理與被照護者檔案管理
│   ├── 2.1 五類角色權限模型（RBAC）與 12 組測試角色切換器
│   ├── 2.2 自訂新增驗證使用者沙盒與互動式驗證清單
│   ├── 2.3 三類被照護者建檔（我自己本人／成年家人／未成年兒童）與跨家人串連核准
│   └── 2.4 自述病史與過敏史「本人確認／退回修改」雙向治理流程
├── 3.0 首頁儀表板與全家庭排程總覽
│   ├── 3.1 優先待辦提醒區（檔案串連申請、退回待修、本人待確認）
│   ├── 3.2 一屏完整家庭月曆（門診紅黃綠燈＋慢箋四態條碼）
│   ├── 3.3 點選日期彈出式提示框（當日門診＋慢箋領藥＋多重關閉機制）
│   └── 3.4 預約領藥提醒三分格與 24h 看診／3 日領藥倒數橫幅
├── 4.0 日常照護紀錄與國台語語音轉寫模組
│   ├── 4.1 雙頁籤介面（日常紀錄小幫手／家人共同紀錄）
│   ├── 4.2 瀏覽器錄音元件與 Gemini 國台語語音轉寫（STT）
│   └── 4.3 OpenCC（cn→tw）決定性繁體中文後處理管線
├── 5.0 門診照護全生命週期模組
│   ├── 5.1 一屏完整門診月曆與同日多筆門診狀態原色切換器
│   ├── 5.2 診前準備（5 題引導、行前清單、AI 生成／對話微調提問、跳過機制）
│   ├── 5.3 看診當日模式（提問勾選、現場錄音與單據上傳）
│   ├── 5.4 診後摘要（AI 語音轉摘要、相對／絕對回診日偵測、發布共享）
│   └── 5.5 門診建立與取消規則（診後摘要完成即鎖定不可取消）
├── 6.0 家庭協作紀錄與通知中心
│   ├── 6.1 12 類家庭協作事件稽核軌跡與未讀計數
│   └── 6.2 通知深層導航（一鍵跳轉目標分頁、診次與子頁籤）
├── 7.0 慢箋追蹤、健保社區藥局媒合與優惠券模組
│   ├── 7.1 三頁籤架構（慢箋月曆／鄰近健保藥局／已存優惠卷）
│   ├── 7.2 健保慢箋期程計算、慢箋 OCR 建檔與 409 樂觀鎖防重複核銷
│   ├── 7.3 住址距離排序、模擬地圖與多筆慢箋領藥藥局綁定
│   └── 7.4 合規廣告防火牆、單一角色每藥局限領一張與角色隔離
└── 8.0 B2B 合作藥局後台、知識庫與合規 RAG 問答
    ├── 8.1 藥局優惠券核銷作業與轉換漏斗儀表板
    ├── 8.2 藥局門市知識庫 CRUD 與非處方合規過濾
    └── 8.3 Grounded-Only 藥局 RAG 問答與醫療問題安全轉介
```

---

### 2.2 WBS 詳細工作包字典（WBS Dictionary）

| WBS 編碼 | 工作包名稱 | 核心功能與交付物（Deliverables） | 對應程式碼模組 | 驗收基準（Acceptance Criteria） |
| :--- | :--- | :--- | :--- | :--- |
| **1.1** | Next.js 與 Cloud Run Standalone 部署 | `output: 'standalone'`、`outputFileTracingRoot` 鎖定、根目錄 `server.js` 啟動器（自動連結 `.next/static` 與 `public`） | `next.config.ts`<br>`server.js`<br>`package.json` | 專案根目錄與獨立 standalone 目錄執行 `npm start` 皆可於 `0.0.0.0:$PORT` 回傳 HTTP 200 |
| **1.2** | 莫蘭迪無障礙設計系統與高齡模式 | 符合 WCAG AA/AAA 對比色系、放大字體與觸控熱區切換（Elder Mode）、共用卡片／按鈕／警示／底部抽屜 | `app/layout.tsx`<br>`components/ui/AccessiblePrimitives.tsx` | 切換高齡模式即時放大按鈕與字體，視覺對比清晰 |
| **1.3** | 五分頁深色導覽與捲動歸零 | 深色高對比底部 Tab Bar（首頁、日常紀錄、門診照護、家庭協作紀錄、慢箋/藥局）；切換分頁與子頁籤強制 `<main>` 捲動至頂部 | `components/BottomTabBar.tsx`<br>`components/CareCompanionApp.tsx` | 切換任一分頁皆由頁面最上方顯示，不出現上方裁切 |
| **1.4** | 狀態持久化與離線同步佇列 | `localStorage`（`carecompanion_app_state_v10`）儲存、v9 自動遷移、模擬離線佇列與一鍵同步回補 | `components/CareCompanionApp.tsx`<br>`lib/seed-data.ts` | 重新整理保留操作狀態；離線暫存紀錄上線後可批次同步 |
| **2.1** | 五類角色 RBAC 與 12 組測試角色 | 支援主照顧者、共同照顧者、長輩協作、就醫本人、合作藥師 5 種角色；頂部膠囊顯示角色編號與完整姓名 | `lib/test-personas.ts`<br>`components/PersonaSwitcherSheet.tsx`<br>`components/CareCompanionApp.tsx` | 切換角色立即更新可見被照護者範圍、權限與頂部完整姓名 |
| **2.2** | 自訂新增驗證使用者與驗證清單 | 支援新增自訂測試角色、獨立沙盒資料、一鍵套用進階測試情境、10 項全功能勾選式驗證清單與刪除自訂角色 | `lib/custom-user-sandbox.ts`<br>`components/PersonaSwitcherSheet.tsx` | 新建使用者可獨立完整走完所有核心操作並追蹤驗證進度 |
| **2.3** | 三類被照護者建檔與串連核准 | 支援新增「我自己（本人）」、「成年家人」、「未成年兒童」；重複本人防呆；輸入串連碼或同名同生年觸發檔案串連申請與法定代理人／本人核准 | `components/AddOrLinkCareeSheet.tsx`<br>`components/CareeManagementSheet.tsx` | 每位使用者僅能建立 1 筆本人檔案；未成年需勾選法定代理人同意；串連須經核准始共享資料 |
| **2.4** | 自述病史本人確認與退回修正 | 家人代填病史／藥食過敏先入 `pendingDraft`，保留原生效版；就醫本人登入首頁可「確認無誤」或「退回並附註理由」，原編輯家屬收到待辦 | `components/SelfReportedEditorSheet.tsx`<br>`components/HomeHubTab.tsx` | 未經本人確認前不覆蓋正式版；退回後家屬端清楚顯示修改原因 |
| **3.1** | 首頁優先待辦提醒區 | 彙整跨家人檔案串連申請、自述病史退回待修、本人待確認更新三類高優先卡，並於底部「首頁」徽章計數 | `components/HomeHubTab.tsx` | 有待處理事項時於首頁最上方置頂呈現並可直接核准／退回 |
| **3.2** | 首頁一屏完整家庭月曆 | 單排年月切換＋「回今日」＋「＋新增看診」；門診紅黃綠燈點＋慢箋四態色條；精簡雙列圖例 | `components/HomeHubTab.tsx`<br>`lib/calendar-utils.ts` | 手機一屏內完整顯示整月日期與圖例，免上下捲動 |
| **3.3** | 首頁點選日期彈出式提示框 | Portal 置中 Modal，同時呈現選取日之「當日門診照護」與「當日慢箋領藥」，支援直接進診、標記已領藥、前往慢箋／藥局、新增看診；支援右上 `×`、底部「關閉」、背景遮罩點擊與 `Esc` 關閉 | `components/HomeHubTab.tsx` | 點選日曆任一天即跳出提示框且可透過任一關閉方式收合 |
| **3.4** | 預約領藥三分格與倒數提醒橫幅 | 緊貼月曆下方呈現慢箋第 1/2/3 次領藥三分格（日期／執行人／時間／狀態／標記已領藥）與 24h 看診、3 日領藥倒數橫幅 | `components/PrescriptionRefillTriGrid.tsx`<br>`components/CalendarReminderBanners.tsx` | 任一期未領可直接核銷並同步取消該期後續催領 |
| **4.1** | 日常紀錄雙頁籤介面 | 上方雙頁籤區分「日常紀錄小幫手」與「家人共同紀錄」，移除冗餘的全家／個人切換列並保留紀錄時間軸 | `components/DailyRecordHelperPanel.tsx`<br>`components/DailyRecordsTimelineView.tsx` | 進入頁面固定從最頂部開始顯示，不因聊天框捲動而裁切頁首 |
| **4.2** | 國台語語音錄製與 Gemini STT | 瀏覽器 `MediaRecorder` 錄音送至後端 `/api/v1/audio/transcribe`，內建台灣國語／台語／國台語夾雜專用醫療口語轉寫指令與模型降級備援 | `components/VoiceRecorderControl.tsx`<br>`app/api/v1/audio/transcribe/route.ts`<br>`lib/gemini.ts` | 支援純台語與國台語夾雜錄音，能正確轉寫醫療症狀與數值 |
| **4.3** | 全站繁體中文決定性後處理 | 以 `opencc-js`（`cn → tw`）強制轉換全站語音轉文字、AI 提問、診後摘要與 OCR 輸出 | `lib/zh-tw.ts`<br>`lib/gemini.ts` | 任何語音與 AI 文字產出 100% 輸出台灣繁體中文，零簡體字 |
| **5.1** | 門診照護月曆與多診次切換器 | 一屏完整門診月曆；同日 2 筆以上門診提供橫向切換器，選取態依然保留原本紅／黃／綠狀態圓點原色 | `components/ClinicCareCalendar.tsx`<br>`components/VisitsTab.tsx` | 同日多診切換時，每筆診次的狀態圓點清晰辨識不反白 |
| **5.2** | 診前準備與跳過流程邏輯 | 5 題結構化引導、行前 3 項確認清單、AI 生成提問（`/visits/questions/generate`）與對話微調（`/visits/questions/refine`）；選擇「跳過直接進入看診當日」標記 `preVisitSkipped=true`，看診當日不重複跳「行前未確認」警示 | `components/VisitsTab.tsx`<br>`app/api/v1/visits/questions/*` | 跳過診前準備進入看診當日後流程順暢無矛盾提示 |
| **5.3** | 看診當日陪診工作區 | 顯示已定稿提問勾選清單、就醫者過敏警示與自述病史速查、現場陪診錄音與單據拍照上傳 | `components/VisitsTab.tsx` | 陪診人於診間可單手勾選已問問題並即時錄音留存 |
| **5.4** | 診後摘要 AI 轉換與回診日偵測 | 呼叫 `/api/v1/visits/summary/convert` 產出結構化摘要（就診重點、醫師交代、用藥追蹤），自動偵測絕對日期與相對時間（如兩週後）換算西曆並一鍵建立下次回診 | `components/VisitsTab.tsx`<br>`app/api/v1/visits/summary/convert/route.ts` | 摘要可草稿編修並發布共享給全家人，自動建立下次回診排程 |
| **5.5** | 門診新建與取消防呆規則 | 支援由首頁或門診月曆新增看診排程；若該診「診後摘要」已完成（`COMPLETED` 或已發布），全面隱藏／鎖定「取消此診」操作 | `components/AddVisitScheduleModal.tsx`<br>`components/VisitsTab.tsx` | 已完成診後摘要之門診不可被誤刪或取消 |
| **6.1** | 家庭協作紀錄與未讀徽章 | 記錄 12 類協作事件（病史確認、看診提醒、摘要發布、領藥核銷、檔案串連等），提供分類篩選與單筆／全部已讀 | `components/FamilyActivityTab.tsx` | 每次家庭異動即時寫入紀錄，底部「家庭協作紀錄」顯示正確未讀數 |
| **6.2** | 通知深層導航 | 點擊任一協作通知自動切換對應被照護者、分頁、特定診次與子頁籤（如診前／診後） | `components/FamilyActivityTab.tsx`<br>`components/CareCompanionApp.tsx` | 點擊通知精準直達目標畫面 |
| **7.1** | 慢箋／藥局三頁籤架構 | 頂部三頁籤區分「慢箋月曆」、「鄰近健保藥局」、「已存優惠卷」，統一收斂各處領取的優惠券 | `components/PrescriptionsTab.tsx`<br>`components/SavedVouchersTabView.tsx` | 無論於慢箋月曆或鄰近藥局領券，皆統一收錄於「已存優惠卷」 |
| **7.2** | 健保慢箋計算、OCR 與 409 防重鎖 | 自動計算第 1/2/3 次健保領藥區間（提前 10 天規則）；支援處方箋拍照 OCR（`/prescriptions/ocr`）；核銷採版本樂觀鎖（`expectedVersion`），併發重複核銷回傳 409 Conflict 並提示原核銷人與時間 | `lib/nhi-calculator.ts`<br>`app/api/v1/prescriptions/ocr/route.ts`<br>`components/PrescriptionsTab.tsx` | 併發核銷成功攔截重複標記並保留原核銷紀錄 |
| **7.3** | 鄰近藥局排序、模擬地圖與多慢箋綁定 | 依居住地址換算距離與步行時間並繪製互動地圖；長名稱不截斷換行顯示；若同一被照護者有多筆慢箋，選擇藥局時逐筆顯示可分別綁定 | `components/SimulatedPharmacyMap.tsx`<br>`components/PharmacyPickerSheet.tsx`<br>`components/PrescriptionsTab.tsx` | 同人多慢箋皆可獨立指定領藥藥局，藥局按鈕文字完整不裁切 |
| **7.4** | 廣告合規防火牆與角色專屬優惠券 | `/api/v1/ads/pharmacies` 嚴格拒絕任何病史／診斷／藥名查詢參數（400）；每角色每間藥局限領 1 張優惠券且完全依 `ownerUserId` 隔離；唯一優惠碼防碰撞生成 | `app/api/v1/ads/pharmacies/route.ts`<br>`app/api/v1/ads/attributions/route.ts`<br>`lib/pharmacy-commerce-db.ts` | 傳入病史參數直接攔截；同角色重複領取不產生多張券；切換角色不互見他人優惠券 |
| **8.1** | 合作藥局核銷與轉換統計後台 | 藥師輸入優惠碼或掃碼核銷（`/api/v1/ads/conversions/redeem`），即時檢視曝光、領券、核銷與轉換率指標 | `components/PharmacyPartnerPortal.tsx`<br>`components/CouponCodeDisplay.tsx`<br>`app/api/v1/ads/conversions/redeem/route.ts` | 核銷後即時更新狀態為 `REDEEMED` 並防止重複核銷 |
| **8.2** | 藥局知識庫管理（CRUD＋合規檢查） | 合作藥師可檢視、新增、刪除門市資訊（營業時間、慢箋規則、無障礙設施、非處方照護品與優惠），攔截處方藥推銷違規詞 | `app/api/v1/pharmacy/knowledge/route.ts`<br>`lib/pharmacy-rag-db.ts`<br>`components/PharmacyPartnerPortal.tsx` | 新增門市公告即時進入檢索索引；違規處方藥宣傳遭阻擋 |
| **8.3** | Grounded-Only 藥局 RAG 問答 | 僅依據知識庫文件回答門市與系統操作問題並附引用來源；偵測症狀診斷／調藥問題自動安全轉介醫師或現場藥師 | `components/PharmacyRagQaPanel.tsx`<br>`components/FloatingPharmacyHelper.tsx`<br>`app/api/v1/pharmacy/rag-qa/route.ts` | 回答必附出處且不編造門市資訊；醫療診斷提問強制安全轉介 |

---

## 3. 商業邏輯流程圖（Mermaid）

### 3.1 全站雙入口架構與核心導覽流程

```mermaid
flowchart TD
    Start([使用者開啟 好家在 CareCompanion]) --> RoleCheck{目前切換角色 PortalRole}

    RoleCheck -->|FAMILY 家庭照護端| Header[頂部列：被照護者切換 / 檔案管理 / 高齡模式 / 完整姓名角色切換]
    RoleCheck -->|PHARMACY_PARTNER 合作藥局端| PartnerPortal[B2B 合作藥局工作台]

    Header --> Nav[深色五分頁底部導覽列]
    Nav --> T1[1. 首頁 HomeHubTab]
    Nav --> T2[2. 日常紀錄]
    Nav --> T3[3. 門診照護 VisitsTab]
    Nav --> T4[4. 家庭協作紀錄 FamilyActivityTab]
    Nav --> T5[5. 慢箋/藥局 PrescriptionsTab]

    T1 --> T1A[優先待辦：檔案串連核准 / 自述病史確認 / 退回待修]
    T1 --> T1B[一屏完整家庭月曆]
    T1B -->|點選任一日期| T1Modal[彈出式當日門診＆領藥提示框<br/>支援 × / 關閉 / 遮罩 / Esc 關閉]
    T1 --> T1C[預約領藥三分格 ＋ 24h/3日倒數橫幅]

    T2 --> T2A[日常紀錄小幫手<br/>國台語錄音 STT → OpenCC 繁中]
    T2 --> T2B[家人共同紀錄時間軸]

    T3 --> T3A[一屏門診月曆 ＋ 同日多診原色圓點切換]
    T3A --> T3B[診前準備：引導/清單/AI提問/跳過]
    T3B --> T3C[看診當日：勾選提問/陪診錄音/拍單據]
    T3C --> T3D[診後摘要：AI轉摘要/回診日偵測/鎖定取消]

    T4 --> T4A[12 類協作事件流 → 一鍵深層導航]

    T5 --> T5A[慢箋月曆：三分格 / OCR建檔 / 409防重核銷]
    T5 --> T5B[鄰近健保藥局：合規篩選 / 地圖 / 多慢箋綁定]
    T5 --> T5C[已存優惠卷：角色隔離 / 每藥局限領1張 / QR核銷碼]

    PartnerPortal --> P1[優惠券掃碼核銷與轉換統計]
    PartnerPortal --> P2[門市知識庫合規管理 CRUD]
    PartnerPortal --> P3[Grounded-Only RAG 問答驗證]
```

### 3.2 門診照護生命週期與自述病史確認流程

```mermaid
flowchart LR
    subgraph ProfileFlow [自述病史雙向治理]
        E1[家屬代編輯病史/過敏] -->|managementMode=SELF_CONFIRM_REQUIRED| E2[寫入 pendingDraft<br/>原正式版維持生效]
        E2 --> E3{就醫本人於首頁審核}
        E3 -->|本人確認無誤| E4[合併生效 CONFIRMED<br/>發送全家通知]
        E3 -->|需調整並附理由| E5[REVISION_REQUESTED<br/>推播原編輯家屬修正]
        E5 --> E1
    end

    subgraph VisitFlow [門診照護狀態機]
        V1[SCHEDULED 已預約] -->|填寫引導/清單/AI提問確認| V2[READY_FOR_VISIT 準備完成]
        V1 -->|點選「跳過直接進入看診當日」| V2S[READY_FOR_VISIT<br/>preVisitSkipped=true<br/>免重複警示]
        V2 --> V3[看診當日：錄音/單據上傳]
        V2S --> V3
        V3 -->|POST /api/v1/visits/summary/convert| V4[DRAFT_PENDING_REVIEW 摘要草稿]
        V4 -->|確認並發布| V5[COMPLETED 診後完成<br/>鎖定禁止取消此診]
        V5 -->|偵測到絕對/相對回診日| V6[一鍵建立下次回診 SCHEDULED]
    end
```

### 3.3 慢箋領藥樂觀鎖（409 防重）與合規優惠券歸因時序

```mermaid
sequenceDiagram
    actor User as 家庭成員（目前角色）
    participant UI as PrescriptionsTab / HomeHubTab
    participant Store as 前端狀態引擎 (v10)
    participant API as Next.js API (/api/v1/ads/*)
    participant Partner as 合作藥師後台

    User->>UI: 點擊「標記已領藥」(prescriptionId, seq, expectedVersion)
    UI->>Store: 檢查 period.version === expectedVersion && status !== COMPLETED
    alt 版本一致（未核銷）
        Store-->>UI: ok: true (version+1, 取消該期催領, 寫入協作通知)
    else 版本過期或已被他人核銷
        Store-->>UI: 409 Conflict (回傳原核銷人姓名與時間)
    end

    User->>UI: 查詢鄰近合作藥局 (僅帶 district / ageGroup / gender)
    UI->>API: GET /api/v1/ads/pharmacies
    Note over API: 防火牆驗證：若含病史/診斷/藥名參數立即回傳 400
    API-->>UI: 回傳合規藥局清單與非處方照護優惠

    User->>UI: 點擊「領取優惠卷」
    UI->>UI: 檢查當前角色是否已領過該藥局優惠券（每角色每藥局限 1 張）
    UI->>API: POST /api/v1/ads/attributions
    API-->>UI: 唯一 couponCode（寫入 ownerUserId 進行角色隔離）
    User->>Partner: 到店出示已存優惠卷 QR Code / 序號
    Partner->>API: POST /api/v1/ads/conversions/redeem
    API-->>Partner: 核銷成功 (status=REDEEMED) 並更新轉換漏斗統計
```

---

## 4. 前後端資料互動定義（API 契約與 JSON Schema）

### 4.1 API 端點總表（`/api/v1/*`）

| 端點路徑 | HTTP 方法 | 用途說明 | 核心輸入欄位 | 核心輸出／狀態碼 |
| :--- | :---: | :--- | :--- | :--- |
| `/api/v1/audio/transcribe` | `POST` | 國台語醫療語音轉繁體中文文字 | `audioBase64`, `mimeType`, `contextHint?` | `200 { transcript, outputScript: "zh-TW" }` / `503 apiKeyMissing` |
| `/api/v1/visits/questions/generate` | `POST` | 依引導回覆、日常紀錄與病史生成看診提問 | `careeName`, `department`, `guidedPrompts`, `recentObservations`, `selfReportedProfile` | `200 { questions[], aiConnected, aiDisclaimer }` |
| `/api/v1/visits/questions/refine` | `POST` | 透過自然語言對話增修／排序看診提問 | `currentQuestions[]`, `userMessage`, `history[]` | `200 { assistantReply, updatedQuestions[] }` |
| `/api/v1/visits/summary/convert` | `POST` | 陪診錄音／逐字稿／單據轉結構化摘要＋回診日偵測 | `audioBase64?`, `transcriptText?`, `photoBase64?`, `visitDate`, `hospitalName`, `department` | `200 { transcript, structuredSummary, nextVisitDetection }` |
| `/api/v1/prescriptions/ocr` | `POST` | 慢箋／藥袋照片 OCR 解析開立日與領藥期程 | `imageBase64`, `mimeType` | `200 { title, hospitalOrClinic, issueDate, daysSupplyPerRefill, totalRefills }` |
| `/api/v1/ads/pharmacies` | `GET` | 取得鄰近合規健保合作藥局（禁止醫療隱私參數） | Query: `district?`, `ageGroup?`, `gender?` | `200 { pharmacies[] }` / `400 隱私參數攔截` |
| `/api/v1/ads/attributions` | `POST` | 領取藥局優惠券並建立唯一歸因碼 | `pharmacyId` | `200 { attribution }` / `400` |
| `/api/v1/ads/conversions/redeem` | `GET` / `POST` | 查詢藥局轉換漏斗統計 / 核銷優惠碼 | GET: `pharmacyId?`<br>POST: `couponCode`, `pharmacyId` | `200 { analytics[] }` / `200 { redeemed, attribution }` |
| `/api/v1/pharmacy/knowledge` | `GET` / `POST` / `DELETE` | 藥局門市知識庫查詢、合規上架與刪除 | POST: `pharmacyId`, `category`, `title`, `content`, `keywords[]` | `200 { docs[] }` / `200 { doc }` / `400 合規攔截` |
| `/api/v1/pharmacy/rag-qa` | `POST` | 基於知識庫之 Grounded-Only 藥局與系統問答 | `question`, `pharmacyId?`, `district?` | `200 { answer, citations[], isMedicalRedirect, groundedOnly, suggestedFollowUps[] }` |

---

### 4.2 核心前後端資料互動 JSON Schema

#### (A) 被照護者檔案與自述病史（`Caree`）

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Caree",
  "type": "object",
  "required": [
    "careeId",
    "familyId",
    "careeLinkCode",
    "authorizedUserIds",
    "type",
    "displayName",
    "nickname",
    "generalDemographics",
    "selfReportedProfile"
  ],
  "properties": {
    "careeId": { "type": "string" },
    "familyId": { "type": "string" },
    "careeLinkCode": { "type": "string", "description": "跨家人檔案串連邀請碼" },
    "authorizedUserIds": { "type": "array", "items": { "type": "string" } },
    "selfOwnerUserId": { "type": ["string", "null"], "description": "若為使用者建立之本人檔案，對應建立者 userId" },
    "type": { "type": "string", "enum": ["ADULT", "ELDERLY", "CHILD"] },
    "displayName": { "type": "string" },
    "nickname": { "type": "string" },
    "generalDemographics": {
      "type": "object",
      "required": ["birthDate", "birthYear", "gender", "district", "address"],
      "properties": {
        "birthDate": { "type": "string", "format": "date" },
        "birthYear": { "type": "integer" },
        "gender": { "type": "string", "enum": ["MALE", "FEMALE", "OTHER", "UNSPECIFIED"] },
        "district": { "type": "string" },
        "address": { "type": "string" }
      }
    },
    "legalGuardianConsent": {
      "type": ["object", "null"],
      "properties": {
        "guardianUserId": { "type": "string" },
        "guardianName": { "type": "string" },
        "consentedAt": { "type": "string", "format": "date-time" },
        "policyVersion": { "type": "string" }
      }
    },
    "selfReportedProfile": {
      "type": "object",
      "required": ["managementMode", "confirmationStatus", "version"],
      "properties": {
        "medicalHistory": { "type": ["string", "null"] },
        "drugAllergies": { "type": ["string", "null"] },
        "foodAllergies": { "type": ["string", "null"] },
        "managementMode": { "type": "string", "enum": ["SELF_CONFIRM_REQUIRED", "FULL_FAMILY_MANAGED"] },
        "confirmationStatus": {
          "type": "string",
          "enum": ["NOT_REQUIRED", "PENDING_CONFIRMATION", "CONFIRMED", "REVISION_REQUESTED"]
        },
        "pendingDraft": {
          "type": ["object", "null"],
          "properties": {
            "medicalHistory": { "type": ["string", "null"] },
            "drugAllergies": { "type": ["string", "null"] },
            "foodAllergies": { "type": ["string", "null"] }
          }
        },
        "revisionNote": { "type": ["string", "null"] },
        "version": { "type": "integer", "minimum": 1 }
      }
    }
  }
}
```

#### (B) 門診摘要轉換 API 互動定義（`POST /api/v1/visits/summary/convert`）

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "VisitSummaryConvertContract",
  "type": "object",
  "properties": {
    "request": {
      "type": "object",
      "properties": {
        "audioBase64": { "type": "string", "description": "Base64 編碼陪診錄音" },
        "audioMimeType": { "type": "string", "default": "audio/webm" },
        "transcriptText": { "type": "string", "description": "手寫或預先轉寫之陪診紀錄文字" },
        "photoBase64": { "type": "string", "description": "選填單據／處方照片" },
        "photoMimeType": { "type": "string" },
        "visitDate": { "type": "string", "format": "date", "description": "相對日期換算基準日 YYYY-MM-DD" },
        "careeName": { "type": "string" },
        "hospitalName": { "type": "string" },
        "department": { "type": "string" }
      }
    },
    "response": {
      "type": "object",
      "required": ["aiConnected"],
      "properties": {
        "aiConnected": { "type": "boolean" },
        "apiKeyMissing": { "type": "boolean" },
        "transcript": { "type": "string", "description": "經 OpenCC 強制轉為繁體中文之逐字稿" },
        "structuredSummary": {
          "type": "object",
          "required": ["visitHighlights", "doctorInstructions", "medicationAndFollowUpNotes"],
          "properties": {
            "visitHighlights": { "type": "array", "items": { "type": "string" } },
            "doctorInstructions": { "type": "array", "items": { "type": "string" } },
            "medicationAndFollowUpNotes": { "type": "array", "items": { "type": "string" } }
          }
        },
        "nextVisitDetection": {
          "type": "object",
          "required": ["detected", "actionRequired", "resolvedStatus"],
          "properties": {
            "detected": { "type": "boolean" },
            "dateExpressionType": { "type": ["string", "null"], "enum": ["EXACT_DATE", "RELATIVE_DATE_CONVERTED", null] },
            "rawSpeechExcerpt": { "type": ["string", "null"] },
            "candidateDate": { "type": ["string", "null"], "format": "date" },
            "candidateTimeSlot": { "type": ["string", "null"], "enum": ["MORNING", "AFTERNOON", "EVENING", "UNSPECIFIED", null] },
            "actionRequired": { "type": "string", "enum": ["CONFIRM_DETECTED_DATE", "PROMPT_MANUAL_INPUT_OR_SKIP"] },
            "resolvedStatus": { "type": "string", "enum": ["UNRESOLVED", "SCHEDULED", "NO_FOLLOW_UP", "DEFERRED"] }
          }
        },
        "aiDisclaimer": { "type": "string" }
      }
    }
  }
}
```

#### (C) 慢箋期程與優惠券歸因（`Prescription` & `ClaimedAttribution`）

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "PrescriptionAndVoucherBundle",
  "type": "object",
  "properties": {
    "prescription": {
      "type": "object",
      "required": ["prescriptionId", "careeId", "title", "hospitalOrClinic", "issueDate", "daysSupplyPerRefill", "totalRefills", "refills"],
      "properties": {
        "prescriptionId": { "type": "string" },
        "careeId": { "type": "string" },
        "title": { "type": "string" },
        "hospitalOrClinic": { "type": "string" },
        "issueDate": { "type": "string", "format": "date" },
        "daysSupplyPerRefill": { "type": "integer", "minimum": 1 },
        "totalRefills": { "type": "integer", "enum": [1, 2, 3] },
        "isChronicContinuous": { "type": "boolean" },
        "selectedPharmacyId": { "type": ["string", "null"] },
        "refills": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["refillSequence", "windowStartDate", "windowEndDate", "status", "version"],
            "properties": {
              "refillSequence": { "type": "integer", "enum": [1, 2, 3] },
              "windowStartDate": { "type": "string", "format": "date" },
              "windowEndDate": { "type": "string", "format": "date" },
              "status": { "type": "string", "enum": ["PENDING", "COMPLETED", "OVERDUE"] },
              "fulfilledByUserId": { "type": ["string", "null"] },
              "fulfilledByDisplayName": { "type": ["string", "null"] },
              "fulfilledAt": { "type": ["string", "null"], "format": "date-time" },
              "remindersCancelled": { "type": "boolean" },
              "version": { "type": "integer", "description": "樂觀鎖版本號，防止併發重複核銷" }
            }
          }
        }
      }
    },
    "claimedAttribution": {
      "type": "object",
      "required": ["attributionId", "ownerUserId", "pharmacyId", "pharmacyName", "couponCode", "status"],
      "properties": {
        "attributionId": { "type": "string" },
        "ownerUserId": { "type": "string", "description": "角色隔離鍵：僅該角色可見與使用" },
        "pharmacyId": { "type": "string" },
        "pharmacyName": { "type": "string" },
        "couponCode": { "type": "string" },
        "offerHeadline": { "type": "string" },
        "claimedAt": { "type": "string", "format": "date-time" },
        "expiresAt": { "type": "string", "format": "date-time" },
        "status": { "type": "string", "enum": ["ACTIVE", "REDEEMED", "EXPIRED"] },
        "redeemedAt": { "type": ["string", "null"], "format": "date-time" }
      }
    }
  }
}
```

---

## 5. 潛在風險評估與緩解矩陣（Risk Register）

| 風險編號 | 風險類別 | 潛在風險描述 | 影響程度 | 現行系統防護機制 | 長期架構強化建議 |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **R-01** | 資料持久化與多裝置同步 | 目前家庭端主狀態存於瀏覽器 `localStorage`（`v10`），藥局歸因與知識庫存於伺服器記憶體（In-Memory），Cloud Run 縮容至 0 或多實例重啟後記憶體資料會重置，且不同家庭成員裝置無法即時同步 | **高** | 已具備離線佇列、版本號樂觀鎖與完整領域 Schema，資料結構可直接對應關聯式或文件型資料庫 | 導入 Cloud SQL（PostgreSQL）或 Firestore 取代 `localStorage` 與 In-Memory DB，搭配伺服器端交易實作跨裝置即時同步 |
| **R-02** | 身分認證與權限邊界 | 目前為免登入測試角色切換器（`PersonaSwitcherSheet`），尚未接上真實 JWT / Firebase Auth / OAuth 身分驗證與 API 端點權限中介層 | **高** | 前端介面已嚴格依 `authorizedUserIds`、`ownerUserId` 與 `CaregiverRole` 隔離資料視圖 | 上線前導入正式 Auth 驗證，於每個 `/api/v1/*` 端點強制驗證 Session Token 與資源歸屬權（Server-Side RBAC） |
| **R-03** | AI 語音／摘要幻覺與配額波動 | Gemini API 偶發 503／429、台語偏鄉口音誤辨或無 API Key 環境導致無法產出摘要／提問 | **中** | 實作指數退避重試＋三層模型降級備援（`gemini-4-hydrogen` → `gemini-3.1-flash-lite` → `gemini-3.5-transcribe`）、OpenCC 強制繁中、全站顯著醫療免責聲明與未接 API 友善提示 | 建立音訊切片與非同步任務佇列（支援長時陪診錄音），並針對高風險藥名／劑量加上人工二次高亮核對欄位 |
| **R-04** | 醫療法規與隱私合規（PDPA / 藥事法） | 合作藥局推薦若不慎滲入疾病診斷或處方藥品名，或知識庫出現處方藥促銷文案，將違反台灣醫療廣告與個資法規 | **高** | `/api/v1/ads/pharmacies` 已設隱私參數攔截防火牆；藥局知識庫上架內建合規詞彙檢查；RAG 問答遇症狀／調藥提問強制安全轉介醫師／藥師 | 增設後台人工覆核稽核日誌（Audit Log）、資料庫欄位級加密（敏感病史／過敏史）與定期法遵詞庫更新 |
| **R-05** | 雲端容器部署路徑漂移 | Next.js `output: 'standalone'` 在不同 CI/CD 環境若上層存在 lockfile，易使 `server.js` 產出於巢狀路徑導致 Cloud Run 啟動報 `MODULE_NOT_FOUND` | **中** | 已於 `next.config.ts` 鎖定 `outputFileTracingRoot: process.cwd()`，並提供根目錄 `server.js` 自動定位與靜態資源連結 | 於 CI 流程納入獨立目錄煙霧測試（Smoke Test），驗證 `/`、`/api/v1/*` 與 `/_next/static/*` 皆回傳 HTTP 200 後再放行部署 |
| **R-06** | 高齡操作誤觸與行動裝置版面裁切 | 長輩於小螢幕手機操作日曆、多診次切換或長文字藥局按鈕時易誤觸或遭捲動裁切 | **中** | 已提供高齡放大模式、首頁一屏完整月曆＋彈出式可關閉提示框、分頁切換捲動歸零、診後完成鎖定「取消此診」與多行不截斷按鈕 | 持續針對 360px 寬度低階手機執行自動化 E2E 視覺回歸測試，並補強語音播報（TTS）輔助閱讀 |
