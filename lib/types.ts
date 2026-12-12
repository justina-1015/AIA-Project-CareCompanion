export const AI_DISCLAIMER =
  'AI 輔助整理，請以實際觀察、醫院單據與醫師指示為準';

export const NO_API_KEY_MESSAGE = '因暫未接API所以無產出內容';

export const TAIPEI_DISTRICTS = [
  '台北市中正區',
  '台北市大同區',
  '台北市中山區',
  '台北市松山區',
  '台北市大安區',
  '台北市萬華區',
  '台北市信義區',
  '台北市士林區',
  '台北市北投區',
  '台北市內湖區',
  '台北市南港區',
  '台北市文山區',
] as const;

export type CareeType = 'ADULT' | 'ELDERLY' | 'CHILD';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'UNSPECIFIED';
export type AgeGroup = 'CHILD_0_12' | 'TEEN_13_17' | 'ADULT_18_64' | 'SENIOR_65_PLUS';

export type CaregiverRole =
  | 'PRIMARY_CAREGIVER'
  | 'CO_CAREGIVER'
  | 'GRANDPARENT_CO_CAREGIVER'
  | 'SELF_CAREE'
  | 'PHARMACY_PARTNER';

export type PortalRole = 'FAMILY' | 'PHARMACY_PARTNER';

export interface CaregiverMember {
  userId: string;
  displayName: string;
  realName: string;
  relationLabel: string;
  role: CaregiverRole;
  linkedCareeId?: string; // Set when acting as self-caree (e.g., 林阿公)
  linkedPharmacyId?: string; // Set when acting as partner pharmacist (e.g., ph-daan-01)
}

export type ConfirmationStatus =
  | 'NOT_REQUIRED'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'REVISION_REQUESTED';

export type ProfileManagementMode =
  | 'SELF_CONFIRM_REQUIRED'
  | 'FULL_FAMILY_MANAGED';

export interface SelfReportedContent {
  medicalHistory: string | null;
  drugAllergies: string | null;
  foodAllergies: string | null;
}

export interface SelfReportedProfile extends SelfReportedContent {
  managementMode: ProfileManagementMode;
  confirmationStatus: ConfirmationStatus;
  pendingDraft: SelfReportedContent | null;
  lastModifiedByUserId: string;
  lastModifiedByName: string;
  lastModifiedByRole: 'SELF' | 'CAREGIVER';
  lastModifiedAt: string;
  confirmedBySelfAt: string | null;
  reminder48hSentAt: string | null;
  revisionNote: string | null;
  version: number;
}

export interface LegalGuardianConsent {
  guardianUserId: string;
  guardianName: string;
  consentedAt: string;
  policyVersion: string;
}

export interface GeneralDemographics {
  birthDate: string; // YYYY-MM-DD
  birthYear: number;
  gender: Gender;
  district: string;
  address: string; // 完整居住地址（用於自動比對鄰近合作藥局與模擬地圖顯示）
}

export interface CareeLinkRequest {
  requestId: string;
  requesterUserId: string;
  requesterName: string;
  requesterRelation: string;
  requestedAt: string;
  approverType: 'SELF_OR_PRIMARY_CAREGIVER' | 'LEGAL_GUARDIAN';
  approverLabel: string;
}

export interface Caree {
  careeId: string;
  familyId: string;
  careeLinkCode: string;
  authorizedUserIds: string[];
  pendingLinkRequests?: CareeLinkRequest[];
  createdByUserId?: string;
  selfOwnerUserId?: string | null; // Set when a user creates their own「本人」health profile
  type: CareeType;
  isSeniorTagged?: boolean;
  displayName: string;
  nickname: string;
  generalDemographics: GeneralDemographics;
  legalGuardianConsent: LegalGuardianConsent | null;
  selfReportedProfile: SelfReportedProfile;
}

export interface DailyObservation {
  observationId: string;
  careeId: string;
  recordedDate: string; // YYYY-MM-DD
  recordedAt: string; // ISO
  inputType: 'VOICE_STT' | 'TEXT';
  authorUserId: string;
  authorName: string;
  content: string;
  synced: boolean;
  aiAssisted: boolean;
}

export type GuidedPromptKey =
  | 'PRIMARY_GOAL'
  | 'PATIENT_MAIN_DISCOMFORT'
  | 'FAMILY_CONCERNS'
  | 'MUST_ASK_QUESTIONS'
  | 'TREATMENT_MEDICATION_CARE_QUESTIONS';

export interface GuidedPromptItem {
  promptKey: GuidedPromptKey;
  promptLabel: string;
  userResponse: string;
  reviewed: boolean;
}

export interface PreVisitChecklist {
  /** Unified wording: 已確認就醫者身體狀況適合依原計畫出發 */
  patientConditionSuitableToGo: boolean;
  /** 已確認健保卡及相關證件 */
  healthCardAndDocumentsReady: boolean;
  /** 已確認藥物清單及相關檢查資料 */
  medicationListAndReportsReady: boolean;
}

export interface DoctorQuestion {
  questionId: string;
  order: number;
  text: string;
  source: 'AI_GENERATED' | 'DIALOG_REFINED' | 'USER_MANUAL';
  checked?: boolean;
}

export interface RefinementMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface NextVisitDetection {
  detected: boolean;
  dateExpressionType: 'EXACT_DATE' | 'RELATIVE_DATE_CONVERTED' | null;
  rawSpeechExcerpt: string | null;
  candidateDate: string | null; // YYYY-MM-DD
  candidateTimeSlot: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'UNSPECIFIED' | null;
  actionRequired: 'CONFIRM_DETECTED_DATE' | 'PROMPT_MANUAL_INPUT_OR_SKIP';
  resolvedStatus: 'UNRESOLVED' | 'SCHEDULED' | 'NO_FOLLOW_UP' | 'DEFERRED';
  linkedNextVisitId?: string;
}

export interface PostVisitSummary {
  summaryId: string;
  createdAt: string;
  publishStatus: 'DRAFT_PENDING_REVIEW' | 'PUBLISHED';
  publishedAt: string | null;
  publishedByName: string | null;
  lastEditedByName?: string | null;
  lastEditedAt?: string | null;
  transcript: string;
  audioDurationSeconds: number;
  attachedPhotoName: string | null;
  visitHighlights: string[];
  doctorInstructions: string[];
  medicationAndFollowUpNotes: string[];
  nextVisitDetection: NextVisitDetection;
  uploadedFromOfflineCache: boolean;
}

export interface VisitSchedule {
  visitId: string;
  careeId: string;
  scheduledDate: string; // YYYY-MM-DD
  timeSlot: 'MORNING' | 'AFTERNOON' | 'EVENING';
  hospitalName: string;
  department: string;
  assignedCompanionUserId: string;
  assignedCompanionName: string;
  reminder24hScheduled: boolean;
  status: 'SCHEDULED' | 'READY_FOR_VISIT' | 'COMPLETED';
  guidedPrompts: GuidedPromptItem[];
  preVisitChecklist: PreVisitChecklist;
  doctorQuestions: DoctorQuestion[];
  refinementHistory: RefinementMessage[];
  preVisitConfirmedAt: string | null;
  preVisitSkipped?: boolean;
  postVisitSummary: PostVisitSummary | null;
}

export type RefillStatus = 'PENDING' | 'COMPLETED' | 'OVERDUE';

export interface RefillPeriod {
  refillSequence: 1 | 2 | 3;
  windowStartDate: string; // YYYY-MM-DD
  windowEndDate: string; // YYYY-MM-DD
  status: RefillStatus;
  fulfilledByUserId: string | null;
  fulfilledByDisplayName: string | null;
  fulfilledAt: string | null;
  remindersCancelled: boolean;
  version: number; // Optimistic lock version
}

export interface Prescription {
  prescriptionId: string;
  careeId: string;
  title: string; // e.g., 心臟內科慢性病連續處方箋 / 小兒過敏追蹤領藥
  hospitalOrClinic: string;
  issueDate: string; // YYYY-MM-DD
  daysSupplyPerRefill: number; // e.g., 28 or 30
  totalRefills: 1 | 2 | 3;
  isChronicContinuous: boolean;
  refills: RefillPeriod[];
  selectedPharmacyId?: string | null;
}

export interface FamilyNotification {
  id: string;
  careeId: string;
  category:
    | 'SELF_CONFIRM_REQUEST'
    | 'SELF_CONFIRMED'
    | 'REVISION_REQUESTED'
    | 'REVISION_RESOLVED'
    | 'VISIT_REMINDER_24H'
    | 'PRE_VISIT_READY'
    | 'SUMMARY_PUBLISHED'
    | 'REFILL_REMINDER'
    | 'REFILL_COMPLETED'
    | 'CAREE_UNLINKED'
    | 'CAREE_LINKED'
    | 'CAREE_LINK_REQUESTED';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  targetTab: AppTab;
  targetVisitId?: string;
  targetClinicSubTab?: ClinicSubTab;
  targetSubView?: 'pre' | 'post';
}

export interface OfflineQueueItem {
  queueId: string;
  createdAt: string;
  type: 'OBSERVATION' | 'PRE_VISIT_CONFIRM' | 'POST_VISIT_AUDIO';
  careeId: string;
  label: string;
  payload: Record<string, unknown>;
}

export type ClinicSubTab = 'pre-visit' | 'visit-day' | 'summaries';
export type PrescriptionsSubTab = 'calendar' | 'pharmacies' | 'vouchers';

export type AppTab =
  | 'home'
  | 'records'
  | 'clinic-care'
  | 'activity'
  | 'prescriptions';
export type PartnerTab = 'redeem' | 'knowledge' | 'qa';

export type PharmacyServiceCode =
  | 'CHRONIC_RX_RESERVATION'
  | 'ACCESSIBLE_ENTRANCE'
  | 'FAMILY_CHILD_FRIENDLY'
  | 'ELDER_CARE_SUPPLIES';

export interface NonRxProduct {
  productId: string;
  title: string;
  category: 'ELDER_CARE' | 'FAMILY_CHILD' | 'HOME_HEALTH';
  priceNote: string;
  isPrescriptionDrug: false;
}

export interface PharmacyPartner {
  pharmacyId: string;
  name: string;
  district: string;
  address: string;
  businessHours: string;
  phone: string;
  imageUrl: string;
  adDisclosureLabel: '合作推薦' | '廣告';
  services: PharmacyServiceCode[];
  targetAgeGroups: AgeGroup[];
  promotedNonRxProducts: NonRxProduct[];
  complianceApproved: true;
  offerHeadline: string;
  mapCoords?: {
    x: number; // 0..100 on simulated Google Map
    y: number; // 0..100 on simulated Google Map
    landmark?: string;
  };
}

export interface ClaimedAttribution {
  attributionId: string;
  ownerUserId?: string; // Per-role isolation: each role sees only their own claimed vouchers
  pharmacyId: string;
  pharmacyName: string;
  couponCode: string;
  offerHeadline: string;
  claimedAt: string;
  expiresAt: string;
  status: 'ACTIVE' | 'REDEEMED' | 'EXPIRED';
  redeemedAt: string | null;
}

export interface PharmacyAnalyticsSummary {
  pharmacyId: string;
  pharmacyName: string;
  impressions: number;
  clicksAndClaims: number;
  redemptions: number;
  conversionRatePercent: number;
}

export type PharmacyKnowledgeCategory =
  | 'BUSINESS_HOURS'
  | 'CHRONIC_RX_RULES'
  | 'FACILITIES'
  | 'NON_RX_PRODUCTS'
  | 'PROMO_AND_GUIDE';

export interface PharmacyKnowledgeDoc {
  docId: string;
  pharmacyId: string; // 'platform-guide' for general system operation guides
  pharmacyName: string;
  district: string;
  category: PharmacyKnowledgeCategory;
  title: string;
  content: string;
  priceOrOfferNote?: string;
  keywords: string[];
  updatedAt: string;
  updatedBy: string;
  isNewlyUploaded: boolean;
  complianceApproved: true;
}

export interface RagCitation {
  docId: string;
  title: string;
  pharmacyName: string;
  category: PharmacyKnowledgeCategory;
  updatedAt: string;
  isNewlyUploaded: boolean;
  excerpt: string;
}

export interface RagQaResponse {
  answer: string;
  citations: RagCitation[];
  isMedicalRedirect: boolean;
  groundedOnly: boolean;
  suggestedFollowUps: string[];
}
