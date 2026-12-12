import type {
  AppTab,
  ClinicSubTab,
  PortalRole,
  PrescriptionsSubTab,
} from './types';

export type VerificationModuleKey =
  | 'GLOBAL_DATE_AND_MODE'
  | 'CAREE_CREATE_AND_LINK'
  | 'HOME_CALENDAR_AND_TRIGRID'
  | 'DAILY_RECORDS_ZH_TW_STT'
  | 'CLINIC_CALENDAR_AND_FLOW'
  | 'ACTIVITY_SCOPED_TIMELINE'
  | 'RX_CALENDAR_MAP_AND_MULTI_BIND'
  | 'COUPON_DEDUP_AND_VOUCHERS'
  | 'OFFLINE_QUEUE_SYNC'
  | 'PHARMACY_PARTNER_ISOLATION';

export interface VerificationItem {
  itemId: string;
  moduleKey: VerificationModuleKey;
  targetTab?: AppTab;
  targetClinicSubTab?: ClinicSubTab;
  targetPrescriptionsSubTab?: PrescriptionsSubTab;
  actionStep: string;
  successCriteria: string;
}

export interface TestPersona {
  personaId: string;
  code: string;
  name: string;
  age: number;
  roleTitle: string;
  portalRole: PortalRole;
  isCustomUser?: boolean;
  advancedKitApplied?: boolean;
  linkedPharmacyId?: string;
  scenarioCategory: string;
  scenarioSummary: string;
  verificationSteps: string[];
  verificationItems: VerificationItem[];
  linkedUserId: string;
  familyId: string;
  visibleCareeIds: string[];
  defaultCareeId: string;
  defaultTab: AppTab;
  defaultClinicSubTab?: ClinicSubTab;
  defaultPrescriptionsSubTab?: PrescriptionsSubTab;
  defaultElderMode: boolean;
  defaultOfflineMode: boolean;
}

/**
 * 任何「新增驗證使用者」自動配發的 10 項全 App 端到端驗收清單，
 * 涵蓋最新 5 大主頁籤、本人建檔、國台語轉繁中、優惠券隔離與藥局端核銷。
 */
export const NEW_USER_UNIVERSAL_VERIFICATION_ITEMS: VerificationItem[] = [
  {
    itemId: 'custom-v-01',
    moduleKey: 'CAREE_CREATE_AND_LINK',
    targetTab: 'home',
    actionStep:
      '點上方「＋新增／串連」，測試建立「我自己（本人）」、成年家人或未成年兒童（未勾法代應阻斷）',
    successCriteria:
      '本人檔案顯示「本人」標籤且修改病史免送審直接生效；不可重複建立第二份本人檔案',
  },
  {
    itemId: 'custom-v-02',
    moduleKey: 'HOME_CALENDAR_AND_TRIGRID',
    targetTab: 'home',
    actionStep:
      '檢視「首頁」一屏完整月曆與下方「預約領藥提醒」三分格，直接點擊「標記已領藥」',
    successCriteria:
      '手機直向一屏完整呈現月曆＋三分格；核銷後該格轉為淺藍「已領」，提示框可手動關閉',
  },
  {
    itemId: 'custom-v-03',
    moduleKey: 'DAILY_RECORDS_ZH_TW_STT',
    targetTab: 'records',
    actionStep:
      '進入底部「日常紀錄」（上方雙分頁：小幫手｜家人共同紀錄），以國語／台語口說記錄並測試輸入提問句',
    successCriteria:
      '無多餘「被照護者／全家人」切換；語音轉出 100% 繁體中文；提問句觸發防誤存攔截；支援撤銷與刪除',
  },
  {
    itemId: 'custom-v-04',
    moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
    targetTab: 'clinic-care',
    actionStep:
      '於「門診照護」一屏月曆按「＋新增看診」，並測試同日 2 筆以上門診切換',
    successCriteria:
      '新增存檔後停留於月曆；同日多筆門診切換時，選取中的分頁仍保留紅／黃／綠原色圓點加白框',
  },
  {
    itemId: 'custom-v-05',
    moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
    targetTab: 'clinic-care',
    actionStep:
      '於「診前準備」點「跳過，直接進入看診當日」→ 於當日產出並發布診後摘要',
    successCriteria:
      '跳過後進當日不出現矛盾的「行前未確認」反催提示；診後摘要完成後「取消此診」消失並鎖定',
  },
  {
    itemId: 'custom-v-06',
    moduleKey: 'ACTIVITY_SCOPED_TIMELINE',
    targetTab: 'activity',
    actionStep:
      '切換頂部被照護者頁籤，檢視「家庭協作紀錄」並點擊任一紀錄卡片',
    successCriteria:
      '無重複「家庭協作紀錄」總覽與家人分區按鈕；切換成員即時過濾，點擊紀錄精準導向目標頁',
  },
  {
    itemId: 'custom-v-07',
    moduleKey: 'RX_CALENDAR_MAP_AND_MULTI_BIND',
    targetTab: 'prescriptions',
    targetPrescriptionsSubTab: 'calendar',
    actionStep:
      '於「慢箋／藥局」檢視一屏月曆（回今日／＋新增慢箋同排、圖例無「慢箋」二字），點「選擇領藥藥局」測試地圖開關',
    successCriteria:
      '選藥局彈窗無冗長聲明且可自由開關「鄰近藥局地圖」；選完帶入電話／地點／注意事項／優惠且提示可關閉',
  },
  {
    itemId: 'custom-v-08',
    moduleKey: 'COUPON_DEDUP_AND_VOUCHERS',
    targetTab: 'prescriptions',
    targetPrescriptionsSubTab: 'pharmacies',
    actionStep:
      '切至「鄰近健保藥局」為多筆慢箋獨立綁定藥局、確認藥局小幫手出現、重複點擊同家藥局優惠券後切「已存優惠卷」',
    successCriteria:
      '綁定按鈕文字完整換行不裁切；同家藥局限領 1 張不重複產出；僅顯示此角色自己的已存優惠卷（可切 QR/條碼）',
  },
  {
    itemId: 'custom-v-09',
    moduleKey: 'GLOBAL_DATE_AND_MODE',
    targetTab: 'home',
    actionStep:
      '點「好家在」Logo 右側單排測試日期按鈕按「+1天」，並於右上設定開關「友善大字」與「模擬弱網離線」',
    successCriteria:
      '日期與頂部維持單排不換列，即時連動滿 65 歲長者註記／倒數提醒；弱網暫存恢復連線自動同步',
  },
  {
    itemId: 'custom-v-10',
    moduleKey: 'PHARMACY_PARTNER_ISOLATION',
    targetTab: 'prescriptions',
    targetPrescriptionsSubTab: 'vouchers',
    actionStep:
      '記下此角色於「已存優惠卷」領取的優惠碼，切換至角色 10（安康）或角色 11（禾心）藥局端掃碼核銷',
    successCriteria:
      '對應門市核銷成功且轉換數 +1；非該門市輸入同張代碼回傳拒絕核銷，完成跨店隔離驗證',
  },
];

export const TEST_PERSONAS: TestPersona[] = [
  {
    personaId: 'persona-01',
    code: '角色 01',
    name: '林雅婷',
    age: 38,
    roleTitle: '夾心世代主要照顧者（女兒／媽媽）',
    portalRole: 'FAMILY',
    scenarioCategory: '首頁一屏整合、新增「我自己」與雙代切換',
    scenarioSummary:
      '同時照顧 76 歲父親「林阿公」與 5 歲兒子「小樂」，可驗證首頁一屏月曆＋三分格、新增自己（本人）檔案與設定內送審自述病史。',
    verificationSteps: [
      '頂部切換「林阿公／小樂」，並點「＋新增／串連」建立「我自己（本人）」健康檔案並列切換',
      '檢視首頁手機直向一屏完整月曆＋下方「預約領藥提醒」三分格（含直接標記已領藥與關閉提示）',
      '右上設定內編修林阿公自述病史並送交本人確認，確認狀態轉為待本人確認',
    ],
    verificationItems: [
      {
        itemId: 'p01-1',
        moduleKey: 'CAREE_CREATE_AND_LINK',
        targetTab: 'home',
        actionStep:
          '點頂部「＋新增／串連」→ 選「我自己（本人）」建立林雅婷本人檔案，再切回林阿公／小樂',
        successCriteria:
          '上方切換列新增「林雅婷 本人」與長輩／小孩並列；編輯本人病史立即生效免送審',
      },
      {
        itemId: 'p01-2',
        moduleKey: 'HOME_CALENDAR_AND_TRIGRID',
        targetTab: 'home',
        actionStep:
          '於「首頁」確認一屏完整月曆＋下方三分格領藥卡片，直接點擊「標記已領藥」',
        successCriteria:
          '無須捲動即可一屏看完月曆與三分格；核銷後轉淺藍「已領」且提示框可手動關閉',
      },
      {
        itemId: 'p01-3',
        moduleKey: 'ACTIVITY_SCOPED_TIMELINE',
        targetTab: 'activity',
        actionStep:
          '切換頂部「林阿公／小樂」並檢視「家庭協作紀錄」與設定內編輯自述送審',
        successCriteria:
          '協作紀錄直接隨頂部成員過濾（無重複總覽分區）；送審草稿顯示待本人確認',
      },
    ],
    linkedUserId: 'cg-yating',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-grandpa', 'caree-xiaole'],
    defaultCareeId: 'caree-grandpa',
    defaultTab: 'home',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-02',
    code: '角色 02',
    name: '林進財（林阿公）',
    age: 76,
    roleTitle: '慢性病長者本人',
    portalRole: 'FAMILY',
    scenarioCategory: '長輩大字、本人確認與國台語轉繁中',
    scenarioSummary:
      '高血壓長期追蹤長者，自動開啟友善大字模式，於首頁核對家屬送審病史，並於底部「日常紀錄」體驗國語／台語口說轉 100% 繁體中文。',
    verificationSteps: [
      '驗證友善大字與高對比介面，上方僅顯示「林阿公 本人」',
      '於首頁頂部待本人確認卡測試「本人確認無誤」或「退回請家人調整」',
      '進入底部「日常紀錄 → 日常紀錄小幫手」，以台語／國台語夾雜口說感受並驗證輸出全繁體中文',
    ],
    verificationItems: [
      {
        itemId: 'p02-1',
        moduleKey: 'GLOBAL_DATE_AND_MODE',
        targetTab: 'home',
        actionStep: '檢查整體字級放大、高對比按鈕與頂部「林阿公 本人」單檔呈現',
        successCriteria: '所有主要按鈕 ≥56px 易點擊，且不顯示未授權之他人檔案',
      },
      {
        itemId: 'p02-2',
        moduleKey: 'HOME_CALENDAR_AND_TRIGRID',
        targetTab: 'home',
        actionStep:
          '於首頁最上方待確認提醒卡檢視林雅婷送審草稿，點「本人確認無誤」或「需調整」',
        successCriteria:
          '確認後草稿立即生效並移除提醒；退回後於原修改家屬首頁跳出待調整提醒',
      },
      {
        itemId: 'p02-3',
        moduleKey: 'DAILY_RECORDS_ZH_TW_STT',
        targetTab: 'records',
        actionStep:
          '切至底部「日常紀錄 → 日常紀錄小幫手」，錄製台語或國台語夾雜語音（或使用範例）並存檔',
        successCriteria:
          '轉錄結果 100% 為台灣繁體中文（無簡體字），切至「家人共同紀錄」可立即檢視',
      },
    ],
    linkedUserId: 'self-grandpa',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-grandpa'],
    defaultCareeId: 'caree-grandpa',
    defaultTab: 'home',
    defaultElderMode: true,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-03',
    code: '角色 03',
    name: '林阿嬤（陳秀英）',
    age: 71,
    roleTitle: '白天隔代照護祖父母',
    portalRole: 'FAMILY',
    scenarioCategory: '跳過診前直接看診與摘要完成鎖定取消',
    scenarioSummary:
      '平日帶孫子小樂回診，驗證「診前準備」點「跳過，直接進入看診當日」後不出現矛盾反催提示，且發布診後摘要後自動鎖定「取消此診」。',
    verificationSteps: [
      '於「門診照護」進入小樂待看診行程，於「診前準備」點「跳過，直接進入看診當日」',
      '確認「看診當日」不出現「行前未確認」返回補勾提示，可直接錄音或套用範例轉繁中摘要',
      '發布「診後摘要」轉綠燈後，確認該筆門診已移除並鎖定「取消此診」選項',
    ],
    verificationItems: [
      {
        itemId: 'p03-1',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        targetClinicSubTab: 'pre-visit',
        actionStep:
          '點入小樂待看診門診，在「診前準備」直接點擊「跳過，直接進入看診當日」',
        successCriteria:
          '平滑進入「看診當日」並顯示「已略過診前準備」，絕不再跳出「行前未確認」反催警告',
      },
      {
        itemId: 'p03-2',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        targetClinicSubTab: 'visit-day',
        actionStep:
          '於「看診當日」錄音（支援台語／國台語）或套用範例產出摘要並前往「診後摘要」發布',
        successCriteria:
          '摘要內容全為繁體中文；發布後月曆該日轉綠燈並同步至家庭協作紀錄',
      },
      {
        itemId: 'p03-3',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        targetClinicSubTab: 'summaries',
        actionStep: '檢視已發布完成之診後摘要與該筆門診操作列',
        successCriteria:
          '「取消此診」按鈕已完全隱藏，已完成之看診紀錄不可再被取消刪除',
      },
    ],
    linkedUserId: 'cg-grandma',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-xiaole', 'caree-grandpa'],
    defaultCareeId: 'caree-xiaole',
    defaultTab: 'clinic-care',
    defaultClinicSubTab: 'pre-visit',
    defaultElderMode: true,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-04',
    code: '角色 04',
    name: '陳志明',
    age: 40,
    roleTitle: '配偶／輪流領藥爸爸',
    portalRole: 'FAMILY',
    scenarioCategory: '慢箋三頁籤、地圖開關、多慢箋綁定與防重複領券',
    scenarioSummary:
      '負責協助林阿公領慢箋與找附近藥局，驗證藥局選擇彈窗地圖開關、多慢箋獨立綁定藥局、同藥局限領 1 張優惠券與「已存優惠卷」角色獨立呈現。',
    verificationSteps: [
      '於「慢箋／藥局」點「選擇／更換藥局」，驗證無冗長聲明且可自由開關「鄰近藥局地圖」',
      '切至「鄰近健保藥局」，確認「藥局小幫手」僅於此頁出現、無新增慢箋、且多筆慢箋皆可獨立綁定（按鈕文字完整不裁切）',
      '對同一家藥局重複點擊領券驗證限領 1 張，切至「已存優惠卷」切換 QR Code／條碼',
    ],
    verificationItems: [
      {
        itemId: 'p04-1',
        moduleKey: 'RX_CALENDAR_MAP_AND_MULTI_BIND',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'calendar',
        actionStep:
          '點「選擇領藥藥局／更換藥局」，切換「鄰近藥局地圖」開關並選擇藥局',
        successCriteria:
          '彈窗無多餘居住地址隱私長文、地圖可自由開關；選定後帶入電話／地址／優惠且提示框可關閉',
      },
      {
        itemId: 'p04-2',
        moduleKey: 'RX_CALENDAR_MAP_AND_MULTI_BIND',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'pharmacies',
        actionStep:
          '進入「鄰近健保藥局」點選任一藥局，將多筆慢箋分別設為領藥藥局並開啟藥局小幫手',
        successCriteria:
          '每筆慢箋皆獨立列出且長名稱完整換行不裁切；「藥局小幫手」僅於此地圖頁顯示',
      },
      {
        itemId: 'p04-3',
        moduleKey: 'COUPON_DEDUP_AND_VOUCHERS',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'vouchers',
        actionStep:
          '於慢箋月曆與鄰近藥局重複點擊同家藥局領取優惠券，再切至「已存優惠卷」並切換其他角色對照',
        successCriteria:
          '每間藥局僅產出 1 張不重複；僅出現於陳志明自己的「已存優惠卷」（可切換 QR/條碼）',
      },
    ],
    linkedUserId: 'cg-zhiming',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-grandpa', 'caree-xiaole'],
    defaultCareeId: 'caree-grandpa',
    defaultTab: 'prescriptions',
    defaultPrescriptionsSubTab: 'calendar',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-05',
    code: '角色 05',
    name: '林志豪',
    age: 35,
    roleTitle: '手足／本次指定陪診弟弟',
    portalRole: 'FAMILY',
    scenarioCategory: '門診一屏月曆、同日多診保色與兒童法代串連',
    scenarioSummary:
      '陪同林阿公赴醫院回診，驗證門診一屏月曆紅黃綠燈、同日 2 筆以上門診切換時狀態圓點不變白、診前 3 項提問整理與兒童串連申請。',
    verificationSteps: [
      '確認「門診照護」一屏完整月曆與「＋新增看診」存檔留於月曆；新增同日第 2 筆門診',
      '進入同日 2 筆以上門診詳情，切換不同門診分頁時確認選取態仍清晰保留紅／黃／綠原色圓點',
      '於「診前準備」填寫 3 項核心提問＋勾選 3 項清單轉黃燈；於「＋新增／串連」輸入「陳小樂／2021」測兒童法代串連',
    ],
    verificationItems: [
      {
        itemId: 'p05-1',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        actionStep:
          '於「門診照護」一屏月曆按「＋新增看診」在已有門診的同一天再建 1 筆門診，點入詳情切換兩筆分頁',
        successCriteria:
          '存檔後留在月曆；進入詳情切換同日多筆門診時，選中分頁的狀態圓點保持紅／黃／綠原色加白框不反白',
      },
      {
        itemId: 'p05-2',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        targetClinicSubTab: 'pre-visit',
        actionStep:
          '於「診前準備」填寫 3 項核心提問並一鍵產出提問，勾選 3 項行前清單確認行前就緒',
        successCriteria:
          '月曆燈號由紅轉黃，切至「看診當日」於錄音區上方完整帶入問醫師清單',
      },
      {
        itemId: 'p05-3',
        moduleKey: 'CAREE_CREATE_AND_LINK',
        targetTab: 'home',
        actionStep:
          '點頂部「＋新增／串連」建立兒童「陳小樂（2021-08-12）」觸發防重複歸戶與法代串連',
        successCriteria:
          '系統偵測既有檔案並引導輸入邀請碼或送出申請由法定代理人核准，防止重複建檔',
      },
    ],
    linkedUserId: 'cg-zhihao',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-grandpa'],
    defaultCareeId: 'caree-grandpa',
    defaultTab: 'clinic-care',
    defaultClinicSubTab: 'pre-visit',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-06',
    code: '角色 06',
    name: '張淑芬',
    age: 52,
    roleTitle: '失能長者全權家屬代管者',
    portalRole: 'FAMILY',
    scenarioCategory: '全權代管編輯自述與家庭協作直達',
    scenarioSummary:
      '照顧 84 歲無手機之失智母親「張奶奶」，驗證全權家屬代管修改病史留空可存、免送確認直接生效，以及家庭協作紀錄單層呈現與一鍵跳轉。',
    verificationSteps: [
      '點擊右上設定 → 「修改自述病史與過敏史」，驗證留空不阻斷且儲存後直接生效免送確認',
      '進入底部「家庭協作紀錄」，驗證直接顯示張奶奶專屬紀錄（無重複總覽分區）並點選一鍵跳轉',
    ],
    verificationItems: [
      {
        itemId: 'p06-1',
        moduleKey: 'CAREE_CREATE_AND_LINK',
        targetTab: 'home',
        actionStep:
          '點右上設定 → 「修改自述病史與過敏史（張奶奶）」修改或留空欄位後儲存',
        successCriteria:
          '全權代管模式下留空可儲存，修改直接生效不卡在待本人確認',
      },
      {
        itemId: 'p06-2',
        moduleKey: 'ACTIVITY_SCOPED_TIMELINE',
        targetTab: 'activity',
        actionStep: '切至「家庭協作紀錄」檢視剛才更新紀錄並點擊導流',
        successCriteria:
          '畫面簡潔無多餘分區按鈕，即時呈現剛才更新紀錄且能正確跳轉目標頁',
      },
    ],
    linkedUserId: 'cg-shufen',
    familyId: 'fam-zhang-002',
    visibleCareeIds: ['caree-zhang-mom'],
    defaultCareeId: 'caree-zhang-mom',
    defaultTab: 'home',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-07',
    code: '角色 07',
    name: '周建宏',
    age: 46,
    roleTitle: '醫院地下室弱網陪診家屬',
    portalRole: 'FAMILY',
    scenarioCategory: '診間弱網離線暫存與斷網續傳',
    scenarioSummary:
      '陪家人在醫院地下室無訊號診間候診與看診（自動啟用弱網模式），驗證日常紀錄與看診當日錄音離線暫存及恢復網路自動同步。',
    verificationSteps: [
      '於離線狀態下，至底部「日常紀錄 → 日常紀錄小幫手」及「門診照護 → 看診當日」各暫存一筆紀錄',
      '點擊上方「恢復網路」（或右上設定關閉弱網模擬），驗證自動背景同步清空本機佇列',
    ],
    verificationItems: [
      {
        itemId: 'p07-1',
        moduleKey: 'OFFLINE_QUEUE_SYNC',
        targetTab: 'records',
        actionStep:
          '在弱網離線條顯示狀態下，於「日常紀錄小幫手」新增文字／語音紀錄',
        successCriteria: '不報錯中斷，本機暫存佇列筆數 +1 並顯示待同步提示',
      },
      {
        itemId: 'p07-2',
        moduleKey: 'OFFLINE_QUEUE_SYNC',
        targetTab: 'clinic-care',
        targetClinicSubTab: 'visit-day',
        actionStep:
          '於「門診照護 → 看診當日」暫存錄音後，點擊「恢復網路」觀察自動同步',
        successCriteria:
          '恢復連線後自動背景補傳，佇列歸零並跳出同步完成通知',
      },
    ],
    linkedUserId: 'cg-jianhong',
    familyId: 'fam-lin-001',
    visibleCareeIds: ['caree-grandpa'],
    defaultCareeId: 'caree-grandpa',
    defaultTab: 'clinic-care',
    defaultClinicSubTab: 'visit-day',
    defaultElderMode: false,
    defaultOfflineMode: true,
  },
  {
    personaId: 'persona-08',
    code: '角色 08',
    name: '吳佩珊',
    age: 34,
    roleTitle: '幼兒法定代理人媽媽',
    portalRole: 'FAMILY',
    scenarioCategory: '兒童法代阻斷、過敏警示與無回診摘要',
    scenarioSummary:
      '照顧 3 歲具花生嚴重過敏幼兒「吳小寶」，驗證未成年人未勾選法代授權阻斷、過敏警示醒目顯示與無下次回診之診後摘要順暢發布。',
    verificationSteps: [
      '點頂部「＋新增／串連」→ 選「未成年兒童」不勾選法定代理人授權直接送出，驗證系統阻斷',
      '於首頁與門診頁確認嚴重食物過敏警示清晰可見',
      '於「門診照護」發布無偵測下次回診之摘要，驗證不被阻斷且完成後鎖定取消此診',
    ],
    verificationItems: [
      {
        itemId: 'p08-1',
        moduleKey: 'CAREE_CREATE_AND_LINK',
        targetTab: 'home',
        actionStep:
          '點頂部「＋新增／串連 → 未成年兒童」，不勾選法定代理人授權直接按「建立新檔案」',
        successCriteria: '系統跳出法代授權必填錯誤並阻斷建檔，勾選後方可建立',
      },
      {
        itemId: 'p08-2',
        moduleKey: 'CLINIC_CALENDAR_AND_FLOW',
        targetTab: 'clinic-care',
        actionStep:
          '檢視過敏警示並於「門診照護」完成一筆無下次回診之診後摘要發布',
        successCriteria:
          '未偵測到下次回診時可選擇免回診順利發布，完成後隱藏「取消此診」',
      },
    ],
    linkedUserId: 'cg-peishan',
    familyId: 'fam-wu-003',
    visibleCareeIds: ['caree-xiaobao'],
    defaultCareeId: 'caree-xiaobao',
    defaultTab: 'home',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-09',
    code: '角色 09',
    name: '王美玲',
    age: 49,
    roleTitle: '遠距多慢箋照護子女（信義區）',
    portalRole: 'FAMILY',
    scenarioCategory: '慢箋「前三天自動提醒」與一屏月曆三分格',
    scenarioSummary:
      '照顧信義區 79 歲父親，第 2 次領藥正好倒數 3 天，進入「慢箋／藥局」即觸發前三天自動提醒，適合驗證精簡圖例與三分格領藥流轉。',
    verificationSteps: [
      '進入「慢箋／藥局」確認一屏月曆（「回今日／＋新增慢箋」與年月同排、圖例無「慢箋」二字）及「前三天系統自動提醒」',
      '點「好家在」Logo 右側日期按鈕按 3 次「+1天」，觀察三分格由淺橘「已預約」→ 深橘「可領」→ 點「標記已領藥」轉淺藍「已領」且提示可關閉',
      '切至「鄰近健保藥局」領取信義區優惠券並於王美玲專屬「已存優惠卷」檢視',
    ],
    verificationItems: [
      {
        itemId: 'p09-1',
        moduleKey: 'RX_CALENDAR_MAP_AND_MULTI_BIND',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'calendar',
        actionStep:
          '進入「慢箋／藥局」檢查一屏完整月曆、精簡圖例與「前三天系統自動提醒」橫幅',
        successCriteria:
          '手機直向一屏顯示完整月曆＋三分格；圖例為「已預約／可領／已領／逾期未領」（無慢箋二字）；正確顯示倒數 3 天提醒',
      },
      {
        itemId: 'p09-2',
        moduleKey: 'GLOBAL_DATE_AND_MODE',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'calendar',
        actionStep:
          '點頂部單排日期切換按鈕按 3 次「+1天」，再於三分格點擊第 2 次「標記已領藥」',
        successCriteria:
          '第 2 格顏色由淺橘→深橘→核銷後轉淺藍並顯示執行人與時間，完成提示框可手動關閉',
      },
      {
        itemId: 'p09-3',
        moduleKey: 'COUPON_DEDUP_AND_VOUCHERS',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'pharmacies',
        actionStep:
          '於「鄰近健保藥局」領取康樂藥局優惠券，確認重複點擊不可再領並於「已存優惠卷」查看',
        successCriteria:
          '每間藥局限領 1 張且只出現在王美玲的「已存優惠卷」中，切其他角色不顯示',
      },
    ],
    linkedUserId: 'cg-meiling',
    familyId: 'fam-wang-004',
    visibleCareeIds: ['caree-wang-dad'],
    defaultCareeId: 'caree-wang-dad',
    defaultTab: 'prescriptions',
    defaultPrescriptionsSubTab: 'calendar',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-10',
    code: '角色 10',
    name: '黃國豪 藥師',
    age: 42,
    roleTitle: '安康鄰里社區藥局（大安仁愛店）',
    portalRole: 'PHARMACY_PARTNER',
    linkedPharmacyId: 'ph-daan-01',
    scenarioCategory: '藥局端 A：安康鄰里核銷與跨店隔離',
    scenarioSummary:
      '僅可檢視「安康鄰里社區藥局（大安仁愛店）」的專屬核銷碼（含一般角色或新增使用者剛領取之安康券）、統計與知識庫，完全隔離他店與病患個資。',
    verificationSteps: [
      '確認僅顯示「安康鄰里社區藥局」的核銷碼、轉換數據與知識庫，零病患病史外洩',
      '核銷本店代碼（如 CARE-DAAN-8821 或新增使用者剛領之安康碼）；嘗試輸入他店碼 CARE-HEXP-5201 驗證拒絕核銷',
      '上架新非處方商品後切換至角色 11，驗證跨藥局完全隔離',
    ],
    verificationItems: [
      {
        itemId: 'p10-1',
        moduleKey: 'PHARMACY_PARTNER_ISOLATION',
        actionStep: '核銷安康專屬優惠碼（含剛於家屬端領取的新券碼）',
        successCriteria: '核銷成功並更新轉換數，同一張碼重複核銷遭系統攔截',
      },
      {
        itemId: 'p10-2',
        moduleKey: 'PHARMACY_PARTNER_ISOLATION',
        actionStep:
          '輸入禾心代碼 CARE-HEXP-5201 測試跨店拒核，並於知識庫上架新品後切角色 11 對照',
        successCriteria: '跨店代碼明確拒絕核銷；上架新品僅顯示於安康門市不跨店外洩',
      },
    ],
    linkedUserId: 'partner-pharmacist',
    familyId: 'partner-pharmacy-portal',
    visibleCareeIds: [],
    defaultCareeId: '',
    defaultTab: 'prescriptions',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-11',
    code: '角色 11',
    name: '陳怡君 藥師',
    age: 36,
    roleTitle: '禾心親子健康藥局（師大和平店）',
    portalRole: 'PHARMACY_PARTNER',
    linkedPharmacyId: 'ph-daan-02',
    scenarioCategory: '藥局端 B：禾心親子核銷與 RAG 問答隔離',
    scenarioSummary:
      '第二間合作藥局專屬管理端，僅顯示「禾心親子健康藥局」的優惠碼（如 CARE-HEXP-5201 或新使用者剛領之禾心碼）、婦幼知識庫與門市問答。',
    verificationSteps: [
      '確認頂部門市為「禾心親子健康藥局（師大和平店）」，完全看不到安康鄰里資料',
      '掃描核銷 CARE-HEXP-5201（或新使用者剛領之禾心券碼）並嘗試輸入安康碼驗證拒核',
      '上架婦幼非處方新品後於門市 RAG 問答提問，驗證命中最新引用來源',
    ],
    verificationItems: [
      {
        itemId: 'p11-1',
        moduleKey: 'PHARMACY_PARTNER_ISOLATION',
        actionStep:
          '檢視門市名稱與優惠清單，核銷 CARE-HEXP-5201（或剛領之禾心券碼）',
        successCriteria:
          '僅見禾心專屬資料，成功核銷本店券並拒絕安康鄰里優惠碼',
      },
      {
        itemId: 'p11-2',
        moduleKey: 'PHARMACY_PARTNER_ISOLATION',
        actionStep: '上架一項婦幼非處方新品並於「門市問答」查詢該商品',
        successCriteria: 'RAG 問答即時引用新上架知識條目並維持非醫療諮詢免責標示',
      },
    ],
    linkedUserId: 'partner-pharmacist-hexin',
    familyId: 'partner-pharmacy-portal-hexin',
    visibleCareeIds: [],
    defaultCareeId: '',
    defaultTab: 'prescriptions',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
  {
    personaId: 'persona-12',
    code: '角色 12',
    name: '許家豪',
    age: 44,
    roleTitle: '中年家庭照顧者（照顧 64 歲即將滿 65 歲父親）',
    portalRole: 'FAMILY',
    scenarioCategory: '滿 65 歲自動長者升級與日常紀錄防誤存',
    scenarioSummary:
      '父親「許爸爸」兩天後滿 65 歲，驗證頂部單排日期推進自動升級「長者」註記，並於底部「日常紀錄」雙分頁測試防誤當問答攔截與刪除紀錄。',
    verificationSteps: [
      '點「好家在」Logo 右側單排測試日期按鈕按 2 次「+1天」，觀察「許爸爸」由「成年人」自動升級為「長者」',
      '切至「慢箋／藥局 → 鄰近健保藥局」，驗證滿 65 歲後自動優先比對長者照護藥局與用品',
      '進入底部「日常紀錄 → 日常紀錄小幫手」輸入「幫我摘要許爸爸最近狀況」測試防誤存攔截，再切「家人共同紀錄」測試刪除紀錄',
    ],
    verificationItems: [
      {
        itemId: 'p12-1',
        moduleKey: 'GLOBAL_DATE_AND_MODE',
        targetTab: 'home',
        actionStep:
          '點頂部「好家在」Logo 右側測試日期按鈕按 2 次「+1天」，觀察許爸爸頁籤身分標籤變化',
        successCriteria:
          '頂部保持單排不換列；跨過生日當日，許爸爸自動由「成年人」升級為「長者」註記',
      },
      {
        itemId: 'p12-2',
        moduleKey: 'RX_CALENDAR_MAP_AND_MULTI_BIND',
        targetTab: 'prescriptions',
        targetPrescriptionsSubTab: 'pharmacies',
        actionStep:
          '升級長者後切至「慢箋／藥局 → 鄰近健保藥局」檢視推薦排序與長者照護用品',
        successCriteria:
          '不顯示冗長隱私說明，自動優先推薦含長者照護用品之合作藥局',
      },
      {
        itemId: 'p12-3',
        moduleKey: 'DAILY_RECORDS_ZH_TW_STT',
        targetTab: 'records',
        actionStep:
          '至底部「日常紀錄 → 日常紀錄小幫手」輸入「幫我摘要許爸爸最近狀況」，再切「家人共同紀錄」刪除一筆紀錄',
        successCriteria:
          '提問句遭防誤存提醒攔截不寫入時間軸；於「家人共同紀錄」可正常刪除紀錄',
      },
    ],
    linkedUserId: 'cg-jiahao',
    familyId: 'fam-xu-005',
    visibleCareeIds: ['caree-xu-dad'],
    defaultCareeId: 'caree-xu-dad',
    defaultTab: 'home',
    defaultElderMode: false,
    defaultOfflineMode: false,
  },
];
