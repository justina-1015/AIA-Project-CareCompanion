import {
  addDays,
  calculateAgeFromBirthDate,
  calculateNhiRefillPeriods,
  createEntityId,
  getTodayDateStr,
  reconcileCareeSeniorStatus,
} from './nhi-calculator';
import { DEFAULT_GUIDED_PROMPTS } from './seed-data';
import {
  NEW_USER_UNIVERSAL_VERIFICATION_ITEMS,
  type TestPersona,
} from './test-personas';
import { extractDistrictFromAddress } from './calendar-utils';
import type {
  Caree,
  CaregiverMember,
  DailyObservation,
  FamilyNotification,
  Gender,
  Prescription,
  VisitSchedule,
} from './types';

export interface CreateCustomUserInput {
  displayName: string;
  relationLabel: string;
  birthDate: string;
  gender: Gender;
  address: string;
  defaultElderMode: boolean;
  createSelfProfileNow: boolean;
}

export interface CustomUserBundle {
  persona: TestPersona;
  caregiver: CaregiverMember;
  initialCaree: Caree | null;
  initialNotification: FamilyNotification | null;
}

export function isSelfCareeProfile(
  caree: Caree | null | undefined,
  user: CaregiverMember | null | undefined
): boolean {
  if (!caree || !user) return false;
  return (
    caree.selfOwnerUserId === user.userId ||
    user.linkedCareeId === caree.careeId
  );
}

/**
 * 建立一名全新驗證使用者（乾淨起手，獨立 familyId），
 * 可選擇同時建立「本人健康檔案」或從完全空白起手自行點「＋新增／串連」。
 */
export function buildCustomUserBundle(
  input: CreateCustomUserInput,
  existingCustomCount: number,
  todayDate?: string
): CustomUserBundle {
  const effectiveToday = todayDate || getTodayDateStr();
  const nowIso = new Date().toISOString();
  const cleanName = input.displayName.trim();
  const cleanRelation = input.relationLabel.trim() || '主要照顧者（自訂）';
  const serial = String(existingCustomCount + 1).padStart(2, '0');

  const userId = createEntityId('custom-user');
  const familyId = createEntityId('fam-custom');
  const personaId = createEntityId('persona-custom');

  const safeBirthDate = /^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)
    ? input.birthDate
    : '1988-05-15';
  const birthYear = Number(safeBirthDate.slice(0, 4)) || 1988;
  const computedAge = calculateAgeFromBirthDate(
    safeBirthDate,
    birthYear,
    effectiveToday
  );
  const trimmedAddress =
    input.address.trim() || '台北市大安區仁愛路四段 128 號';
  const resolvedDistrict = extractDistrictFromAddress(
    trimmedAddress,
    '台北市大安區'
  );

  let initialCaree: Caree | null = null;
  let initialNotification: FamilyNotification | null = null;

  if (input.createSelfProfileNow) {
    const careeId = createEntityId('caree-self');
    const codeSuffix = createEntityId('s')
      .replace(/\D/g, '')
      .slice(-4)
      .padStart(4, '6');
    const rawCaree: Caree = {
      careeId,
      familyId,
      careeLinkCode: `HJZ-${birthYear}-${codeSuffix}`,
      authorizedUserIds: [userId],
      pendingLinkRequests: [],
      createdByUserId: userId,
      selfOwnerUserId: userId,
      type: computedAge >= 65 ? 'ELDERLY' : 'ADULT',
      isSeniorTagged: computedAge >= 65,
      displayName: cleanName,
      nickname: cleanName,
      generalDemographics: {
        birthDate: safeBirthDate,
        birthYear,
        gender: input.gender,
        district: resolvedDistrict,
        address: trimmedAddress,
      },
      legalGuardianConsent: null,
      selfReportedProfile: {
        managementMode: 'SELF_CONFIRM_REQUIRED',
        medicalHistory: null,
        drugAllergies: null,
        foodAllergies: null,
        confirmationStatus: 'CONFIRMED',
        pendingDraft: null,
        lastModifiedByUserId: userId,
        lastModifiedByName: cleanName,
        lastModifiedByRole: 'SELF',
        lastModifiedAt: nowIso,
        confirmedBySelfAt: nowIso,
        reminder48hSentAt: null,
        revisionNote: null,
        version: 1,
      },
    };
    initialCaree = reconcileCareeSeniorStatus(rawCaree, effectiveToday);
    initialNotification = {
      id: createEntityId('notif'),
      careeId: initialCaree.careeId,
      category: 'CAREE_LINKED',
      title: `已建立本人健康檔案「${cleanName}」`,
      body: `歡迎使用好家在！您可直接操作首頁月曆、日常紀錄、門診照護、慢箋／藥局，或點上方「＋新增／串連」加入長輩與小孩。`,
      createdAt: nowIso,
      read: false,
      targetTab: 'home',
    };
  }

  const caregiver: CaregiverMember = {
    userId,
    displayName: cleanName,
    realName: cleanName,
    relationLabel: cleanRelation,
    role: 'PRIMARY_CAREGIVER',
    linkedCareeId: initialCaree?.careeId,
  };

  const persona: TestPersona = {
    personaId,
    code: `自訂 ${serial}`,
    name: cleanName,
    age: Math.max(1, computedAge),
    roleTitle: `${cleanRelation}（新增驗證使用者）`,
    portalRole: 'FAMILY',
    isCustomUser: true,
    advancedKitApplied: false,
    scenarioCategory: '自訂使用者全功能自主驗證',
    scenarioSummary:
      '全新建立的獨立使用者帳號，優惠券與家庭檔案完全隔離；可從零驗證全 App 五大頁籤，或於上方選用「套用進階測試情境」一鍵補齊跨角色與倒數提醒情境。',
    verificationSteps: NEW_USER_UNIVERSAL_VERIFICATION_ITEMS.map(
      (item) => item.actionStep
    ),
    verificationItems: NEW_USER_UNIVERSAL_VERIFICATION_ITEMS,
    linkedUserId: userId,
    familyId,
    visibleCareeIds: initialCaree ? [initialCaree.careeId] : [],
    defaultCareeId: initialCaree?.careeId ?? '',
    defaultTab: 'home',
    defaultElderMode: input.defaultElderMode,
    defaultOfflineMode: false,
  };

  return {
    persona,
    caregiver,
    initialCaree,
    initialNotification,
  };
}

/**
 * 選用功能：「套用進階測試情境」
 * 專為新增使用者補齊跨角色與時間敏感驗證資料（不污染既有的角色 01～12）：
 * 1. 若尚未有本人檔案則補建，並寫入 1 筆模擬家人代改之「待本人確認」自述草稿
 * 2. 補建 1 位兩天後滿 65 歲的長輩（驗證頂部 +1天 自動升級長者註記）
 * 3. 今日 2 筆門診（1 筆已完成摘要驗證鎖定取消此診 + 1 筆待看診驗證同日多診保色與跳過診前）
 * 4. 明日 1 筆看診（驗證 24h 提醒）
 * 5. 2 筆慢箋（1 筆第 2 次領藥倒數 3 天觸發「前三天自動提醒」；2 筆供驗證鄰近藥局多慢箋獨立綁定）
 * 6. 1 筆日常紀錄（供驗證時間軸顯示與刪除）
 */
export function buildAdvancedKitForCustomUser(params: {
  persona: TestPersona;
  caregiver: CaregiverMember;
  existingCarees: Caree[];
  todayDate?: string;
}): {
  newCarees: Caree[];
  updatedSelfCareeId: string;
  selfDraftPatch: {
    careeId: string;
    pendingDraft: {
      medicalHistory: string;
      drugAllergies: string;
      foodAllergies: string;
    };
  };
  newVisits: VisitSchedule[];
  newPrescriptions: Prescription[];
  newObservations: DailyObservation[];
  newNotifications: FamilyNotification[];
} {
  const { persona, caregiver, existingCarees } = params;
  const today = params.todayDate || getTodayDateStr();
  const tomorrow = addDays(today, 1);
  const rxCountdownIssue = addDays(today, -15); // +18 days => 3 days from today!
  const rxSecondIssue = addDays(today, -20);
  const nowIso = new Date().toISOString();

  const twoDaysLater = addDays(today, 2);
  const [yrStr, mm, dd] = twoDaysLater.split('-');
  const elderBirthYear = Number(yrStr) - 65;
  const safeDay = mm === '02' && dd === '29' ? '28' : dd;
  const elderBirthDate = `${elderBirthYear}-${mm}-${safeDay}`;

  const existingSelf = existingCarees.find((c) =>
    isSelfCareeProfile(c, caregiver)
  );
  const newCarees: Caree[] = [];

  let selfCareeId = existingSelf?.careeId ?? '';
  if (!existingSelf) {
    selfCareeId = createEntityId('caree-self');
    const createdSelf = reconcileCareeSeniorStatus(
      {
        careeId: selfCareeId,
        familyId: persona.familyId,
        careeLinkCode: `HJZ-1988-${Math.floor(1000 + Math.random() * 8999)}`,
        authorizedUserIds: [caregiver.userId],
        pendingLinkRequests: [],
        createdByUserId: caregiver.userId,
        selfOwnerUserId: caregiver.userId,
        type: 'ADULT',
        isSeniorTagged: false,
        displayName: caregiver.realName,
        nickname: caregiver.displayName,
        generalDemographics: {
          birthDate: '1988-05-15',
          birthYear: 1988,
          gender: 'UNSPECIFIED',
          district: '台北市大安區',
          address: '台北市大安區仁愛路四段 128 號',
        },
        legalGuardianConsent: null,
        selfReportedProfile: {
          managementMode: 'SELF_CONFIRM_REQUIRED',
          medicalHistory: '固定年度健康檢查追蹤中',
          drugAllergies: null,
          foodAllergies: null,
          confirmationStatus: 'CONFIRMED',
          pendingDraft: null,
          lastModifiedByUserId: caregiver.userId,
          lastModifiedByName: caregiver.displayName,
          lastModifiedByRole: 'SELF',
          lastModifiedAt: nowIso,
          confirmedBySelfAt: nowIso,
          reminder48hSentAt: null,
          revisionNote: null,
          version: 1,
        },
      },
      today
    );
    newCarees.push(createdSelf);
  }

  // Add a turning-65 senior family caree for date-shift & multi-member switching verification
  const surname = caregiver.displayName.charAt(0) || '家';
  const seniorCareeId = createEntityId('caree-kit-senior');
  const seniorCaree = reconcileCareeSeniorStatus(
    {
      careeId: seniorCareeId,
      familyId: persona.familyId,
      careeLinkCode: `HJZ-${elderBirthYear}-${Math.floor(1000 + Math.random() * 8999)}`,
      authorizedUserIds: [caregiver.userId],
      pendingLinkRequests: [],
      createdByUserId: caregiver.userId,
      type: 'ADULT',
      isSeniorTagged: false,
      displayName: `${surname}爸爸`,
      nickname: `${surname}爸（兩天後滿65）`,
      generalDemographics: {
        birthDate: elderBirthDate,
        birthYear: elderBirthYear,
        gender: 'MALE',
        district: '台北市大安區',
        address: '台北市大安區仁愛路四段 128 號 5 樓',
      },
      legalGuardianConsent: null,
      selfReportedProfile: {
        managementMode: 'FULL_FAMILY_MANAGED',
        medicalHistory: '高血壓定期追蹤、胃食道逆流間歇服藥',
        drugAllergies: null,
        foodAllergies: '帶殼海鮮輕微過敏',
        confirmationStatus: 'NOT_REQUIRED',
        pendingDraft: null,
        lastModifiedByUserId: caregiver.userId,
        lastModifiedByName: caregiver.displayName,
        lastModifiedByRole: 'CAREGIVER',
        lastModifiedAt: nowIso,
        confirmedBySelfAt: null,
        reminder48hSentAt: null,
        revisionNote: null,
        version: 1,
      },
    },
    today
  );
  newCarees.push(seniorCaree);

  // Visits on selfCareeId: 2 visits TODAY (1 completed to verify lock cancel + 1 scheduled to verify multi-dot colors & skip pre-visit) + 1 visit TOMORROW (24h reminder)
  const visitCompletedId = createEntityId('visit-kit-done');
  const visitTodayScheduledId = createEntityId('visit-kit-today');
  const visitTomorrowId = createEntityId('visit-kit-24h');

  const newVisits: VisitSchedule[] = [
    {
      visitId: visitCompletedId,
      careeId: selfCareeId,
      scheduledDate: today,
      timeSlot: 'MORNING',
      hospitalName: '台大醫院',
      department: '家醫科',
      assignedCompanionUserId: caregiver.userId,
      assignedCompanionName: caregiver.displayName,
      reminder24hScheduled: false,
      status: 'COMPLETED',
      guidedPrompts: DEFAULT_GUIDED_PROMPTS.map((p) => ({ ...p, reviewed: true })),
      preVisitChecklist: {
        patientConditionSuitableToGo: true,
        healthCardAndDocumentsReady: true,
        medicationListAndReportsReady: true,
      },
      doctorQuestions: [
        {
          questionId: createEntityId('q'),
          order: 1,
          text: '近期血壓數值是否需要調整飲食或作息？',
          source: 'USER_MANUAL',
          checked: true,
        },
      ],
      refinementHistory: [],
      preVisitConfirmedAt: nowIso,
      postVisitSummary: {
        summaryId: createEntityId('sum-kit'),
        createdAt: nowIso,
        publishStatus: 'PUBLISHED',
        publishedAt: nowIso,
        publishedByName: caregiver.displayName,
        transcript:
          '醫師表示目前檢驗數值穩定，維持規律作息與低鹽飲食，三個月後再安排抽血追蹤即可。',
        audioDurationSeconds: 75,
        attachedPhotoName: null,
        visitHighlights: ['年度追蹤數值大致平穩，無須新增處方用藥'],
        doctorInstructions: ['每日早晚各量測一次血壓並記錄於日常紀錄'],
        medicationAndFollowUpNotes: ['三個月後安排下一次常規回診'],
        nextVisitDetection: {
          detected: false,
          dateExpressionType: null,
          rawSpeechExcerpt: null,
          candidateDate: null,
          candidateTimeSlot: null,
          actionRequired: 'PROMPT_MANUAL_INPUT_OR_SKIP',
          resolvedStatus: 'NO_FOLLOW_UP',
        },
        uploadedFromOfflineCache: false,
      },
    },
    {
      visitId: visitTodayScheduledId,
      careeId: selfCareeId,
      scheduledDate: today,
      timeSlot: 'AFTERNOON',
      hospitalName: '國泰綜合醫院',
      department: '眼科',
      assignedCompanionUserId: caregiver.userId,
      assignedCompanionName: caregiver.displayName,
      reminder24hScheduled: true,
      status: 'SCHEDULED',
      guidedPrompts: DEFAULT_GUIDED_PROMPTS.map((p) => ({ ...p })),
      preVisitChecklist: {
        patientConditionSuitableToGo: false,
        healthCardAndDocumentsReady: false,
        medicationListAndReportsReady: false,
      },
      doctorQuestions: [],
      refinementHistory: [],
      preVisitConfirmedAt: null,
      postVisitSummary: null,
    },
    {
      visitId: visitTomorrowId,
      careeId: selfCareeId,
      scheduledDate: tomorrow,
      timeSlot: 'MORNING',
      hospitalName: '仁愛醫院',
      department: '心臟內科',
      assignedCompanionUserId: caregiver.userId,
      assignedCompanionName: caregiver.displayName,
      reminder24hScheduled: true,
      status: 'SCHEDULED',
      guidedPrompts: DEFAULT_GUIDED_PROMPTS.map((p) => ({ ...p })),
      preVisitChecklist: {
        patientConditionSuitableToGo: false,
        healthCardAndDocumentsReady: false,
        medicationListAndReportsReady: false,
      },
      doctorQuestions: [],
      refinementHistory: [],
      preVisitConfirmedAt: null,
      postVisitSummary: null,
    },
  ];

  // 2 prescriptions on selfCareeId: 1 with 3-day automatic countdown + 1 second chronic Rx for multi-Rx pharmacy binding
  const rx1: Prescription = {
    prescriptionId: createEntityId('rx-kit-1'),
    careeId: selfCareeId,
    title: '心臟內科 慢性病連續處方箋（降血壓用藥）',
    hospitalOrClinic: '仁愛醫院 心臟內科',
    issueDate: rxCountdownIssue,
    daysSupplyPerRefill: 28,
    totalRefills: 3,
    isChronicContinuous: true,
    refills: calculateNhiRefillPeriods(
      rxCountdownIssue,
      28,
      3,
      true,
      `${caregiver.displayName}（開立當日領取）`,
      today
    ),
    selectedPharmacyId: 'ph-daan-01',
  };

  const rx2: Prescription = {
    prescriptionId: createEntityId('rx-kit-2'),
    careeId: selfCareeId,
    title: '胃腸肝膽科 慢性病連續處方箋（長期保養用藥）',
    hospitalOrClinic: '台大醫院 胃腸科',
    issueDate: rxSecondIssue,
    daysSupplyPerRefill: 28,
    totalRefills: 3,
    isChronicContinuous: true,
    refills: calculateNhiRefillPeriods(
      rxSecondIssue,
      28,
      3,
      true,
      `${caregiver.displayName}（開立當日領取）`,
      today
    ),
    selectedPharmacyId: null,
  };

  const newObservations: DailyObservation[] = [
    {
      observationId: createEntityId('obs-kit'),
      careeId: selfCareeId,
      recordedDate: today,
      recordedAt: nowIso,
      inputType: 'TEXT',
      authorUserId: caregiver.userId,
      authorName: caregiver.displayName,
      content: '今天早上精神不錯，量血壓 124/78 mmHg，食慾正常。',
      synced: true,
      aiAssisted: false,
    },
  ];

  const newNotifications: FamilyNotification[] = [
    {
      id: createEntityId('notif-kit-1'),
      careeId: selfCareeId,
      category: 'SELF_CONFIRM_REQUEST',
      title: `模擬家人協助更新「${caregiver.displayName}」自述病史，待本人確認`,
      body: '您可於「首頁」最上方直接測試「本人確認無誤」或「退回修改」。',
      createdAt: nowIso,
      read: false,
      targetTab: 'home',
    },
    {
      id: createEntityId('notif-kit-2'),
      careeId: selfCareeId,
      category: 'VISIT_REMINDER_24H',
      title: '明日看診提醒：仁愛醫院 心臟內科',
      body: '已排入同日雙門診（含 1 筆已完成摘要）與明日 24h 看診提醒，供驗證完整門診流程。',
      createdAt: nowIso,
      read: false,
      targetTab: 'clinic-care',
      targetVisitId: visitTodayScheduledId,
      targetClinicSubTab: 'pre-visit',
    },
  ];

  return {
    newCarees,
    updatedSelfCareeId: selfCareeId,
    selfDraftPatch: {
      careeId: selfCareeId,
      pendingDraft: {
        medicalHistory: '固定年度健康檢查追蹤中；2026 年補充血脂定期追蹤。',
        drugAllergies: '暫無已知藥物過敏（測試待確認草稿）',
        foodAllergies: '暫無已知食物過敏',
      },
    },
    newVisits,
    newPrescriptions: [rx1, rx2],
    newObservations,
    newNotifications,
  };
}
