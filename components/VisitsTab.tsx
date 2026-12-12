'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit3,
  KeyRound,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import VoiceRecorderControl, {
  type RecordedAudioPayload,
} from './VoiceRecorderControl';
import {
  AccessibleAlert,
  AccessibleBottomSheet,
  AccessibleButton,
  AccessibleCard,
} from './ui/AccessiblePrimitives';
import {
  addDays,
  createEntityId,
  formatDateTimeTw,
  formatTimeSlotLabel,
  getTodayDateStr,
} from '@/lib/nhi-calculator';
import {
  canCancelVisit,
  getVisitTrafficLight,
  TRAFFIC_LIGHT_META,
} from '@/lib/calendar-utils';
import { buildAllergyInlineSummary } from '@/lib/home-utils';
import { DEFAULT_GUIDED_PROMPTS } from '@/lib/seed-data';
import {
  AI_DISCLAIMER,
  NO_API_KEY_MESSAGE,
  type Caree,
  type CaregiverMember,
  type ClinicSubTab,
  type DailyObservation,
  type DoctorQuestion,
  type GuidedPromptKey,
  type PostVisitSummary,
  type VisitSchedule,
} from '@/lib/types';

const ACTIVE_GUIDED_PROMPT_KEYS = new Set<GuidedPromptKey>([
  'PATIENT_MAIN_DISCOMFORT',
  'FAMILY_CONCERNS',
  'MUST_ASK_QUESTIONS',
]);

interface VisitsTabProps {
  activeCaree: Caree;
  currentUser: CaregiverMember;
  caregivers: CaregiverMember[];
  observations: DailyObservation[];
  visits: VisitSchedule[];
  selectedVisitId: string | null;
  viewMode?: 'calendar' | 'detail';
  onChangeViewMode?: (view: 'calendar' | 'detail') => void;
  mode?: ClinicSubTab;
  onChangeMode?: (mode: ClinicSubTab) => void;
  onBackToHome: () => void;
  todayDate: string;
  isOffline: boolean;
  elderMode: boolean;
  onSelectVisit: (visitId: string) => void;
  onCreateVisit: (visit: VisitSchedule) => void;
  onUpdateVisit: (
    visitId: string,
    updater: (v: VisitSchedule) => VisitSchedule
  ) => void;
  onCancelVisit: (visitId: string) => void;
  onPreVisitReady: (visit: VisitSchedule) => void;
  onPublishSummary: (visitId: string) => void;
  onOpenSelfReportedEditor?: (careeId: string) => void;
  onQueueOffline: (item: {
    type: 'PRE_VISIT_CONFIRM' | 'POST_VISIT_AUDIO';
    careeId: string;
    label: string;
    payload: Record<string, unknown>;
  }) => void;
}

/**
 * 第二階段 UX 反轉設計：
 * 點進任一門診預設直達單頁核心閉環：
 * 「1. 語音／文字紀錄看診重點 → 2. AI 整理重點與回診日 → 3. 一鍵發布分享給家人」
 * 原本的「診前準備引導與 AI 提問」預設收合於下方折疊區，有需要再點開即可。
 */
export default function VisitsTab({
  activeCaree,
  currentUser,
  observations,
  visits,
  selectedVisitId,
  onBackToHome,
  todayDate,
  isOffline,
  elderMode,
  onSelectVisit,
  onCreateVisit,
  onUpdateVisit,
  onCancelVisit,
  onPreVisitReady,
  onPublishSummary,
  onOpenSelfReportedEditor,
  onQueueOffline,
}: VisitsTabProps) {
  const effectiveToday = todayDate || getTodayDateStr();
  const careeVisits = visits
    .filter((v) => v.careeId === activeCaree.careeId)
    .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));

  const activeVisit =
    careeVisits.find((v) => v.visitId === selectedVisitId) ??
    careeVisits.find((v) => v.status !== 'COMPLETED') ??
    careeVisits[0] ??
    null;

  // Collapsible sections (COLLAPSED BY DEFAULT to keep Start Recording above the fold)
  const [preVisitExpanded, setPreVisitExpanded] = useState(false);
  const [allergyExpanded, setAllergyExpanded] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Pre-visit optional states
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [preVisitError, setPreVisitError] = useState<string | null>(null);
  const [preVisitNoApiNotice, setPreVisitNoApiNotice] = useState<string | null>(
    null
  );
  const [preVisitMessage, setPreVisitMessage] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [refining, setRefining] = useState(false);
  const [manualQuestionInput, setManualQuestionInput] = useState('');
  const [checklistError, setChecklistError] = useState<string | null>(null);

  // Core post-visit result & sharing states
  const [recordedAudio, setRecordedAudio] =
    useState<RecordedAudioPayload | null>(null);
  const [manualTranscript, setManualTranscript] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [convertingSummary, setConvertingSummary] = useState(false);
  const [postVisitError, setPostVisitError] = useState<string | null>(null);
  const [postVisitNoApiNotice, setPostVisitNoApiNotice] = useState<
    string | null
  >(null);
  const [postVisitNotice, setPostVisitNotice] = useState<string | null>(null);

  // Inline collaborative editing state for summary
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [editHighlightsText, setEditHighlightsText] = useState('');
  const [editInstructionsText, setEditInstructionsText] = useState('');
  const [editMedNotesText, setEditMedNotesText] = useState('');

  const [manualNextDate, setManualNextDate] = useState(() => {
    const candidate = activeVisit?.postVisitSummary?.nextVisitDetection?.candidateDate;
    return candidate || addDays(effectiveToday, 14);
  });
  const [manualNextSlot, setManualNextSlot] = useState<
    'MORNING' | 'AFTERNOON' | 'EVENING'
  >('MORNING');

  const careeObservations = observations
    .filter((o) => o.careeId === activeCaree.careeId)
    .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));

  const startCollaborativeEdit = (visit: VisitSchedule) => {
    if (!visit.postVisitSummary) return;
    setIsEditingSummary(true);
    setEditHighlightsText(visit.postVisitSummary.visitHighlights.join('\n'));
    setEditInstructionsText(
      visit.postVisitSummary.doctorInstructions.join('\n')
    );
    setEditMedNotesText(
      visit.postVisitSummary.medicationAndFollowUpNotes.join('\n')
    );
  };

  const handleSaveCollaborativeSummary = (
    visitId: string,
    republish: boolean
  ) => {
    const parseLines = (raw: string) =>
      raw
        .split('\n')
        .map((line) => line.replace(/^[•\-*\d.、\s]+/, '').trim())
        .filter(Boolean);

    const highlights = parseLines(editHighlightsText);
    const instructions = parseLines(editInstructionsText);
    const medNotes = parseLines(editMedNotesText);
    const nowIso = new Date().toISOString();

    onUpdateVisit(visitId, (v) => {
      if (!v.postVisitSummary) return v;
      return {
        ...v,
        postVisitSummary: {
          ...v.postVisitSummary,
          visitHighlights:
            highlights.length > 0
              ? highlights
              : v.postVisitSummary.visitHighlights,
          doctorInstructions:
            instructions.length > 0
              ? instructions
              : v.postVisitSummary.doctorInstructions,
          medicationAndFollowUpNotes:
            medNotes.length > 0
              ? medNotes
              : v.postVisitSummary.medicationAndFollowUpNotes,
          lastEditedByName: currentUser.displayName,
          lastEditedAt: nowIso,
        },
      };
    });

    setIsEditingSummary(false);
    if (republish) {
      onPublishSummary(visitId);
      setPostVisitNotice(
        `已由「${currentUser.displayName}」更新看診重點並分享至「家人動態」！`
      );
    } else {
      setPostVisitNotice(`已儲存「${currentUser.displayName}」的修改內容。`);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      setPhotoBase64(base64);
      setPhotoMimeType(file.type || 'image/jpeg');
      setPhotoFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleConvertSummary = async () => {
    if (!activeVisit) return;
    if (!recordedAudio && !manualTranscript.trim()) {
      setPostVisitError(
        '請先錄音，或輸入／帶入示範門診內容後，再點擊「AI 一鍵整理重點與回診日」。'
      );
      return;
    }

    setPostVisitError(null);
    setPostVisitNoApiNotice(null);
    setPostVisitNotice(null);

    if (isOffline) {
      onQueueOffline({
        type: 'POST_VISIT_AUDIO',
        careeId: activeCaree.careeId,
        label: `${activeCaree.nickname} 陪診錄音摘要（${activeVisit.hospitalName}）`,
        payload: {
          visitId: activeVisit.visitId,
          audioBase64: recordedAudio?.audioBase64 ?? null,
          audioMimeType: recordedAudio?.mimeType ?? null,
          transcriptText: manualTranscript.trim(),
          visitDate: activeVisit.scheduledDate,
        },
      });
      setPostVisitNotice(
        '目前為離線／弱網狀態：錄音與文字已暫存本機，恢復網路後將自動整理摘要與下次回診日。'
      );
      return;
    }

    setConvertingSummary(true);
    try {
      const res = await fetch('/api/v1/visits/summary/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: recordedAudio?.audioBase64,
          audioMimeType: recordedAudio?.mimeType,
          transcriptText: manualTranscript.trim() || undefined,
          photoBase64: photoBase64 ?? undefined,
          photoMimeType: photoMimeType ?? undefined,
          visitDate: activeVisit.scheduledDate,
          careeName: activeCaree.nickname,
          hospitalName: activeVisit.hospitalName,
          department: activeVisit.department,
        }),
      });
      const data = await res.json();
      if (data.apiKeyMissing) {
        setPostVisitNoApiNotice(data.message || NO_API_KEY_MESSAGE);
        return;
      }
      if (!res.ok) throw new Error(data.error || '陪診摘要轉換失敗');

      const summary: PostVisitSummary = {
        summaryId: createEntityId('sum'),
        createdAt: new Date().toISOString(),
        publishStatus: 'DRAFT_PENDING_REVIEW',
        publishedAt: null,
        publishedByName: null,
        lastEditedByName: currentUser.displayName,
        lastEditedAt: new Date().toISOString(),
        transcript: data.transcript,
        audioDurationSeconds: recordedAudio?.durationSeconds ?? 185,
        attachedPhotoName: photoFileName,
        visitHighlights: data.structuredSummary.visitHighlights,
        doctorInstructions: data.structuredSummary.doctorInstructions,
        medicationAndFollowUpNotes:
          data.structuredSummary.medicationAndFollowUpNotes,
        nextVisitDetection: data.nextVisitDetection,
        uploadedFromOfflineCache: false,
      };

      onUpdateVisit(activeVisit.visitId, (v) => ({
        ...v,
        postVisitSummary: summary,
      }));
      if (data.nextVisitDetection?.candidateDate) {
        setManualNextDate(data.nextVisitDetection.candidateDate);
      }
      setPostVisitNotice(
        '已完成整理！請核對下方看診重點與回診日，確認沒問題即可點步驟 3 一鍵分享給家人。'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '產出摘要過程發生錯誤';
      if (msg.includes(NO_API_KEY_MESSAGE) || msg.includes('API_KEY')) {
        setPostVisitNoApiNotice(NO_API_KEY_MESSAGE);
      } else {
        setPostVisitError(msg);
      }
    } finally {
      setConvertingSummary(false);
    }
  };

  const handleConfirmNextVisitFor = (
    targetVisit: VisitSchedule,
    dateStr: string,
    slot: 'MORNING' | 'AFTERNOON' | 'EVENING'
  ) => {
    if (!targetVisit.postVisitSummary) return;

    const newVisit: VisitSchedule = {
      visitId: createEntityId('visit-next'),
      careeId: activeCaree.careeId,
      scheduledDate: dateStr,
      timeSlot: slot,
      hospitalName: targetVisit.hospitalName,
      department: targetVisit.department,
      assignedCompanionUserId: targetVisit.assignedCompanionUserId,
      assignedCompanionName: targetVisit.assignedCompanionName,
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
    };

    onCreateVisit(newVisit);
    onUpdateVisit(targetVisit.visitId, (v) => {
      if (!v.postVisitSummary) return v;
      return {
        ...v,
        postVisitSummary: {
          ...v.postVisitSummary,
          nextVisitDetection: {
            ...v.postVisitSummary.nextVisitDetection,
            candidateDate: dateStr,
            candidateTimeSlot: slot,
            resolvedStatus: 'SCHEDULED',
            linkedNextVisitId: newVisit.visitId,
          },
        },
      };
    });
    setPostVisitNotice(
      `已自動建立下次回診行程：${dateStr.replaceAll('-', '/')} ${formatTimeSlotLabel(
        slot
      )}（${targetVisit.hospitalName} ${targetVisit.department}）！`
    );
  };

  const handleMarkNextVisitStatusFor = (
    visitId: string,
    status: 'NO_FOLLOW_UP' | 'DEFERRED'
  ) => {
    onUpdateVisit(visitId, (v) => {
      if (!v.postVisitSummary) return v;
      return {
        ...v,
        postVisitSummary: {
          ...v.postVisitSummary,
          nextVisitDetection: {
            ...v.postVisitSummary.nextVisitDetection,
            resolvedStatus: status,
          },
        },
      };
    });
  };

  const handlePublishNow = () => {
    if (!activeVisit) return;
    if (!activeVisit.postVisitSummary) {
      if (manualTranscript.trim()) {
        // Allow quick direct share from manual text without forcing AI call if desired
        const nowIso = new Date().toISOString();
        const lines = manualTranscript
          .split(/[。\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        onUpdateVisit(activeVisit.visitId, (v) => ({
          ...v,
          postVisitSummary: {
            summaryId: createEntityId('sum-direct'),
            createdAt: nowIso,
            publishStatus: 'DRAFT_PENDING_REVIEW',
            publishedAt: null,
            publishedByName: null,
            lastEditedByName: currentUser.displayName,
            lastEditedAt: nowIso,
            transcript: manualTranscript.trim(),
            audioDurationSeconds: recordedAudio?.durationSeconds ?? 0,
            attachedPhotoName: photoFileName,
            visitHighlights: lines.slice(0, 3),
            doctorInstructions: lines.slice(0, 2),
            medicationAndFollowUpNotes: ['請依醫囑按時用藥並追蹤回診。'],
            nextVisitDetection: {
              detected: false,
              dateExpressionType: null,
              rawSpeechExcerpt: null,
              candidateDate: null,
              candidateTimeSlot: null,
              actionRequired: 'PROMPT_MANUAL_INPUT_OR_SKIP',
              resolvedStatus: 'UNRESOLVED',
            },
            uploadedFromOfflineCache: false,
          },
        }));
      } else {
        setPostVisitError(
          '請先在步驟 1 錄音或輸入看診重點，再點步驟 2 整理後發布給家人。'
        );
        return;
      }
    }

    onPublishSummary(activeVisit.visitId);
    setPostVisitNotice(
      `已將「${activeVisit.hospitalName} ${activeVisit.department}」看診結果分享至「家人動態」，全家人都能立即看到！`
    );
  };

  // Optional Pre-Visit handlers
  const handleGenerateQuestions = async () => {
    if (!activeVisit) return;
    setPreVisitError(null);
    setPreVisitNoApiNotice(null);
    setPreVisitMessage(null);
    setGeneratingQuestions(true);

    try {
      const res = await fetch('/api/v1/visits/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          careeName: activeCaree.nickname,
          careeType: activeCaree.type,
          hospitalName: activeVisit.hospitalName,
          department: activeVisit.department,
          selfReported: {
            medicalHistory: activeCaree.selfReportedProfile.medicalHistory,
            drugAllergies: activeCaree.selfReportedProfile.drugAllergies,
            foodAllergies: activeCaree.selfReportedProfile.foodAllergies,
          },
          recentObservations: careeObservations.slice(0, 6),
          guidedPrompts: activeVisit.guidedPrompts,
        }),
      });
      const data = await res.json();
      if (data.apiKeyMissing) {
        setPreVisitNoApiNotice(data.message || NO_API_KEY_MESSAGE);
        return;
      }
      if (
        !res.ok ||
        data.aiConnected === false ||
        !Array.isArray(data.questions) ||
        data.questions.length === 0
      ) {
        setPreVisitError(
          data.error || data.message || 'AI 提問產出暫時失敗，請稍後再試。'
        );
        return;
      }

      onUpdateVisit(activeVisit.visitId, (v) => ({
        ...v,
        doctorQuestions: data.questions,
        refinementHistory: [
          ...v.refinementHistory,
          {
            id: createEntityId('msg'),
            role: 'assistant',
            text: data.assistantNote,
            timestamp: new Date().toISOString(),
          },
        ],
      }));
      setPreVisitMessage(data.assistantNote);
    } catch {
      setPreVisitError('網路連線或 AI 服務暫時無回應，請稍後再試一次。');
    } finally {
      setGeneratingQuestions(false);
    }
  };

  const handleRefineQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVisit || !refineInput.trim()) return;
    const instruction = refineInput.trim();
    setPreVisitError(null);
    setPreVisitNoApiNotice(null);
    setRefining(true);
    setRefineInput('');

    try {
      const res = await fetch('/api/v1/visits/questions/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          careeName: activeCaree.nickname,
          currentQuestions: activeVisit.doctorQuestions,
          instruction,
          selfReported: {
            medicalHistory: activeCaree.selfReportedProfile.medicalHistory,
            drugAllergies: activeCaree.selfReportedProfile.drugAllergies,
            foodAllergies: activeCaree.selfReportedProfile.foodAllergies,
          },
        }),
      });
      const data = await res.json();
      if (data.apiKeyMissing || data.aiConnected === false || !res.ok) {
        setPreVisitNoApiNotice(data.message || NO_API_KEY_MESSAGE);
        return;
      }

      onUpdateVisit(activeVisit.visitId, (v) => ({
        ...v,
        doctorQuestions: data.questions,
        refinementHistory: [
          ...v.refinementHistory,
          {
            id: createEntityId('u'),
            role: 'user',
            text: instruction,
            timestamp: new Date().toISOString(),
          },
          {
            id: createEntityId('a'),
            role: 'assistant',
            text: data.replyMessage,
            timestamp: new Date().toISOString(),
          },
        ],
      }));
    } catch {
      setPreVisitNoApiNotice(NO_API_KEY_MESSAGE);
    } finally {
      setRefining(false);
    }
  };

  const handleUpdateGuidedPrompt = (
    key: GuidedPromptKey,
    userResponse: string,
    reviewed: boolean
  ) => {
    if (!activeVisit) return;
    onUpdateVisit(activeVisit.visitId, (v) => ({
      ...v,
      guidedPrompts: v.guidedPrompts.map((g) =>
        g.promptKey === key ? { ...g, userResponse, reviewed } : g
      ),
    }));
  };

  const handleAddManualQuestion = () => {
    if (!activeVisit || !manualQuestionInput.trim()) return;
    const text = manualQuestionInput.trim();
    onUpdateVisit(activeVisit.visitId, (v) => ({
      ...v,
      doctorQuestions: [
        ...v.doctorQuestions,
        {
          questionId: createEntityId('q-man'),
          order: v.doctorQuestions.length + 1,
          text,
          source: 'USER_MANUAL',
        },
      ],
    }));
    setManualQuestionInput('');
  };

  const handleDeleteQuestion = (questionId: string) => {
    if (!activeVisit) return;
    onUpdateVisit(activeVisit.visitId, (v) => ({
      ...v,
      doctorQuestions: v.doctorQuestions
        .filter((q) => q.questionId !== questionId)
        .map((q, idx) => ({ ...q, order: idx + 1 })),
    }));
  };

  const handleToggleQuestionChecked = (questionId: string) => {
    if (!activeVisit) return;
    onUpdateVisit(activeVisit.visitId, (v) => ({
      ...v,
      doctorQuestions: v.doctorQuestions.map((q) =>
        q.questionId === questionId ? { ...q, checked: !q.checked } : q
      ),
    }));
  };

  const handleConfirmPreVisit = () => {
    if (!activeVisit) return;
    const c = activeVisit.preVisitChecklist;
    if (
      !c.patientConditionSuitableToGo ||
      !c.healthCardAndDocumentsReady ||
      !c.medicationListAndReportsReady
    ) {
      setChecklistError(
        '請先勾選全部 3 項行前確認清單，確認就醫者狀態、證件與藥單齊備。'
      );
      return;
    }
    setChecklistError(null);
    const nowIso = new Date().toISOString();

    if (isOffline) {
      onQueueOffline({
        type: 'PRE_VISIT_CONFIRM',
        careeId: activeCaree.careeId,
        label: `${activeCaree.nickname} 行前清單確認（${activeVisit.hospitalName}）`,
        payload: { visitId: activeVisit.visitId, confirmedAt: nowIso },
      });
    }

    onUpdateVisit(activeVisit.visitId, (v) => ({
      ...v,
      status: v.status === 'COMPLETED' ? 'COMPLETED' : 'READY_FOR_VISIT',
      preVisitConfirmedAt: nowIso,
      preVisitSkipped: false,
    }));
    onPreVisitReady(activeVisit);
    setPreVisitMessage('已完成行前確認，並同步至「家人動態」。');
  };

  const profile = activeCaree.selfReportedProfile;
  const activeTrafficLight = activeVisit
    ? getVisitTrafficLight(activeVisit)
    : null;
  const activeTrafficMeta = activeTrafficLight
    ? TRAFFIC_LIGHT_META[activeTrafficLight]
    : null;
  const allowCancelVisit = activeVisit ? canCancelVisit(activeVisit) : false;

  const sameDayVisits = activeVisit
    ? careeVisits
        .filter((v) => v.scheduledDate === activeVisit.scheduledDate)
        .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
    : [];

  if (!activeVisit) {
    return (
      <AccessibleCard className="p-8 text-center space-y-4">
        <p className="text-base font-bold text-[#24313C]">
          {activeCaree.nickname} 目前尚無選取的看診紀錄
        </p>
        <AccessibleButton
          type="button"
          variant="blue"
          elderMode={elderMode}
          onClick={onBackToHome}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>返回首頁</span>
        </AccessibleButton>
      </AccessibleCard>
    );
  }

  const summary = activeVisit.postVisitSummary;
  const det = summary?.nextVisitDetection ?? null;
  const allergySummary = buildAllergyInlineSummary(
    profile.drugAllergies,
    profile.foodAllergies
  );

  return (
    <div className="space-y-5">
      {/* Flattened Top Bar + Visit Heading + 1-Line Collapsible Allergy Bar (Directly on Linen Canvas) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="visit-back-home-btn"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 -ml-2 px-2.5 min-h-[44px] rounded-xl text-sm font-bold text-[#4A6B82] hover:bg-[#EFECE5] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>返回</span>
          </button>

          <div className="flex items-center gap-2 shrink-0 relative">
            {activeTrafficMeta && (
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#5B6874]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full shrink-0 ${activeTrafficMeta.dotClass}`}
                />
                <span>
                  {summary?.publishStatus === 'PUBLISHED'
                    ? '已分享'
                    : activeTrafficMeta.shortLabel}
                </span>
              </span>
            )}

            {allowCancelVisit && (
              <>
                <button
                  type="button"
                  data-testid="visit-more-menu-btn"
                  aria-haspopup="menu"
                  aria-expanded={moreMenuOpen}
                  aria-label="更多看診操作"
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-[#5B6874] hover:text-[#24313C] hover:bg-[#EFECE5] transition-colors"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
                {moreMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-12 z-30 min-w-[144px] rounded-xl border border-[#ECE6DB] bg-[#FFFEFC] shadow-lg py-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setShowCancelConfirm(true);
                      }}
                      className="w-full min-h-[44px] px-3.5 text-left text-sm font-semibold text-[#A13D3D] hover:bg-[#FDF2F2] flex items-center gap-2"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" />
                      <span>取消此診</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Same-day visit switcher if multiple visits on same date */}
        {sameDayVisits.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {sameDayVisits.map((v) => {
              const isCurrent = v.visitId === activeVisit.visitId;
              return (
                <button
                  key={v.visitId}
                  type="button"
                  onClick={() => onSelectVisit(v.visitId)}
                  className={`rounded-xl px-3 min-h-[40px] text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#4A6B82] text-white'
                      : 'bg-[#EFECE5] text-[#3C4A56] hover:bg-[#E5E0D6]'
                  }`}
                >
                  {formatTimeSlotLabel(v.timeSlot)} · {v.department}
                </button>
              );
            })}
          </div>
        )}

        {/* Unboxed Visit Title Block */}
        <div className="space-y-0.5 px-0.5">
          <p className="font-mono text-xs sm:text-sm font-semibold text-[#6B7682] tabular-nums">
            {activeVisit.scheduledDate.replaceAll('-', '/')} ·{' '}
            {formatTimeSlotLabel(activeVisit.timeSlot)} · 陪診人：
            {activeVisit.assignedCompanionName}
          </p>
          <h1 className="text-xl font-extrabold text-[#24313C] break-words whitespace-normal leading-snug">
            {activeVisit.hospitalName} {activeVisit.department}
          </h1>
        </div>

        {/* Single-Line Collapsible Allergy Warning Strip */}
        {allergySummary && (
          <div className="rounded-xl border border-[#EED0D0] bg-[#FDF2F2] overflow-hidden">
            <button
              type="button"
              data-testid="visit-allergy-toggle-btn"
              aria-expanded={allergyExpanded}
              onClick={() => setAllergyExpanded((v) => !v)}
              className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs sm:text-sm text-[#7A2828] hover:bg-[#FCE8E8]/70 transition-colors"
            >
              <span className="min-w-0 flex-1 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#A13D3D]" />
                <span className="truncate font-bold">
                  過敏史：{allergySummary}
                </span>
                {!allergyExpanded && (
                  <span className="text-xs font-medium text-[#9A4C4C] shrink-0 hidden sm:inline">
                    （點此展開詳情）
                  </span>
                )}
              </span>
              {allergyExpanded ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#7A2828]" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#7A2828]" />
              )}
            </button>

            {allergyExpanded && (
              <div className="px-3.5 pb-3 pt-1 border-t border-[#F4DADA] text-sm text-[#7A2828] space-y-1">
                {profile.drugAllergies && (
                  <p className="break-words whitespace-normal">
                    藥物過敏：{profile.drugAllergies}
                  </p>
                )}
                {profile.foodAllergies && (
                  <p className="break-words whitespace-normal">
                    食物過敏：{profile.foodAllergies}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {isOffline && (
        <AccessibleAlert
          tone="apricot"
          icon={<WifiOff className="h-5 w-5 text-[#B5653B]" />}
        >
          診間離線模式：錄音與紀錄將暫存本機，待恢復連線後自動同步。
        </AccessibleAlert>
      )}

      {postVisitNotice && (
        <AccessibleAlert
          tone="mist"
          icon={<CheckCircle2 className="h-5 w-5 text-[#4A6B82]" />}
          onDismiss={() => setPostVisitNotice(null)}
        >
          {postVisitNotice}
        </AccessibleAlert>
      )}

      {/* ================================================================= */}
      {/* 步驟 1：單層白卡，將「門診陪診錄音」與「開始錄音」推回首屏視覺主角 */}
      {/* ================================================================= */}
      <AccessibleCard className="space-y-4">
        <VoiceRecorderControl
          flat
          hero
          label="門診陪診錄音"
          helperText="支援國語、台語與暫停續錄，結束後再由 AI 整理重點"
          elderMode={elderMode}
          isProcessing={convertingSummary}
          processingLabel="正在辨識語音並整理看診重點，約需 5–10 秒..."
          onRecordingComplete={(p) => setRecordedAudio(p)}
          onClear={() => setRecordedAudio(null)}
        />

        <div className="pt-3.5 border-t border-[#F0EAE0] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-bold text-[#24313C]">
              文字補充或醫師交代
            </label>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() =>
                  setManualTranscript(
                    '醫師表示近期早晨血壓偏高到 148，先把原本晚上的降血壓藥改成早上飯後吃半顆，傍晚腳踝輕微水腫先觀察並減少高鈉湯品。今天開立三個月慢性病連續處方箋，交代兩週後上午回來門診複查血壓紀錄並評估是否微調劑量。'
                  )
                }
                className="font-semibold text-[#4A6B82] hover:underline min-h-[40px] inline-flex items-center"
              >
                帶入回診範例
              </button>
              <button
                type="button"
                onClick={() =>
                  setManualTranscript(
                    '小兒科醫師檢查喉嚨沒有發炎也沒有發燒，主要是季節交替引起的過敏症狀。開了三天份兒童抗組織胺睡前吃，並建議持續開除濕機與保濕照護，如果症狀緩解就不用特別回診，有變嚴重再來看。'
                  )
                }
                className="font-semibold text-[#6B7682] hover:underline min-h-[40px] inline-flex items-center"
              >
                帶入無回診範例
              </button>
            </div>
          </div>

          <textarea
            value={manualTranscript}
            onChange={(e) => setManualTranscript(e.target.value)}
            rows={3}
            placeholder="可留空（僅用上方錄音），或直接輸入看診重點與醫師交代..."
            className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2]/60 focus:bg-[#FFFEFC] px-3.5 py-2.5 text-base text-[#24313C] leading-relaxed transition-colors"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="text-xs text-[#6B7682]">
              {photoFileName
                ? `已附加單據：${photoFileName}`
                : '可選填附上藥袋或預約單照片'}
            </span>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFECE5] hover:bg-[#E5E0D6] px-3 min-h-[44px] text-xs sm:text-sm font-bold text-[#24313C] cursor-pointer shrink-0 transition-colors">
              <Camera className="h-4 w-4 text-[#4A6B82] shrink-0" />
              <span>{photoFileName ? '更換照片' : '附加單據照片'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </AccessibleCard>

      {/* ================================================================= */}
      {/* 步驟 2：AI 整理重點與回診日（次要操作改用淺灰底，不與開始錄音搶焦點） */}
      {/* ================================================================= */}
      <AccessibleCard className="space-y-4">
        <div className="space-y-0.5">
          <h2 className="text-base sm:text-lg font-extrabold text-[#24313C]">
            2. AI 整理重點與回診日
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7682]">
            將錄音或文字自動整理為重點條列並偵測下次回診日
          </p>
        </div>

        {postVisitError && (
          <AccessibleAlert tone="rose" onDismiss={() => setPostVisitError(null)}>
            {postVisitError}
          </AccessibleAlert>
        )}

        <AccessibleButton
          type="button"
          variant="secondary"
          fullWidth
          elderMode={elderMode}
          onClick={handleConvertSummary}
          disabled={convertingSummary}
        >
          {convertingSummary ? (
            <Loader2 className="h-5 w-5 animate-spin shrink-0 text-[#4A6B82]" />
          ) : (
            <Sparkles className="h-5 w-5 shrink-0 text-[#4A6B82]" />
          )}
          <span>
            {convertingSummary
              ? '正在整理看診重點與回診日（約需 5–10 秒）...'
              : summary
                ? '重新用 AI 整理看診重點與回診日'
                : 'AI 整理重點與回診日'}
          </span>
        </AccessibleButton>

        {postVisitNoApiNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#EAE0C4] bg-[#FBF6E8] p-3.5 flex items-center gap-2.5 text-sm font-bold text-[#5E4314]"
          >
            <KeyRound className="h-5 w-5 text-[#8A6520] shrink-0" />
            <span className="break-words whitespace-normal">
              {postVisitNoApiNotice}
            </span>
          </div>
        )}

        {/* Inline Structured Summary & Next Visit Detection */}
        {summary && (
          <div className="space-y-4 pt-2 border-t border-[#EFE9DD]">
            {/* Next Visit Detection Card */}
            {det && (
              <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Calendar className="h-5 w-5 text-[#8A6520] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm min-w-0">
                    {det.resolvedStatus === 'SCHEDULED' ? (
                      <>
                        <p className="font-extrabold text-[#344E61] break-words whitespace-normal">
                          已建立下次回診：
                          {det.candidateDate?.replaceAll('-', '/')}{' '}
                          {formatTimeSlotLabel(det.candidateTimeSlot)}
                        </p>
                        <p className="text-[#4A6B82] break-words whitespace-normal">
                          已加入 {activeCaree.nickname} 首頁近期看診清單並排程提醒。
                        </p>
                      </>
                    ) : det.resolvedStatus === 'NO_FOLLOW_UP' ? (
                      <p className="font-bold text-[#3C4A56] break-words whitespace-normal">
                        已標記本次就診「暫無下次回診安排」。
                      </p>
                    ) : det.detected && det.candidateDate ? (
                      <>
                        <p className="font-extrabold text-[#5E4314] break-words whitespace-normal">
                          偵測到下次回診：{det.candidateDate.replaceAll('-', '/')}{' '}
                          {formatTimeSlotLabel(det.candidateTimeSlot)}，是否直接建立？
                        </p>
                        {det.dateExpressionType ===
                          'RELATIVE_DATE_CONVERTED' && (
                          <p className="text-xs sm:text-sm text-[#6E4F1A] break-words whitespace-normal">
                            原文「{det.rawSpeechExcerpt}」已自動換算西曆，請核對後確認。
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="font-bold text-[#5E4314] break-words whitespace-normal">
                        未偵測到下次回診時間，可手動補登或選擇暫無回診。
                      </p>
                    )}
                  </div>
                </div>

                {det.resolvedStatus === 'UNRESOLVED' && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                      <input
                        type="date"
                        value={manualNextDate}
                        onChange={(e) => setManualNextDate(e.target.value)}
                        className="block w-full max-w-full min-w-0 box-border appearance-none rounded-xl border border-[#D9C693] bg-[#FFFEFC] px-3 min-h-[46px] text-sm font-mono font-bold text-[#24313C]"
                      />
                      <select
                        value={manualNextSlot}
                        onChange={(e) =>
                          setManualNextSlot(
                            e.target.value as
                              | 'MORNING'
                              | 'AFTERNOON'
                              | 'EVENING'
                          )
                        }
                        className="block w-full max-w-full min-w-0 box-border rounded-xl border border-[#D9C693] bg-[#FFFEFC] px-3 min-h-[46px] text-sm text-[#24313C]"
                      >
                        <option value="MORNING">上午診</option>
                        <option value="AFTERNOON">下午診</option>
                        <option value="EVENING">夜間診</option>
                      </select>
                    </div>
                    <AccessibleButton
                      type="button"
                      variant="blue"
                      fullWidth
                      elderMode={elderMode}
                      onClick={() =>
                        handleConfirmNextVisitFor(
                          activeVisit,
                          manualNextDate,
                          manualNextSlot
                        )
                      }
                    >
                      確認並建立下次回診
                    </AccessibleButton>
                    <div className="flex flex-wrap gap-4 text-sm">
                      <button
                        type="button"
                        onClick={() =>
                          handleMarkNextVisitStatusFor(
                            activeVisit.visitId,
                            'NO_FOLLOW_UP'
                          )
                        }
                        className="text-[#5E4314] font-bold hover:underline min-h-[44px]"
                      >
                        暫無下次回診
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleMarkNextVisitStatusFor(
                            activeVisit.visitId,
                            'DEFERRED'
                          )
                        }
                        className="text-[#5E4314] font-bold hover:underline min-h-[44px]"
                      >
                        稍後補登
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Structured Summary Display or Collaborative Editor */}
            {isEditingSummary ? (
              <div className="space-y-3.5 rounded-2xl border border-[#C9D8E3] bg-[#EDF3F7]/50 p-4">
                <p className="text-sm font-bold text-[#2B4354]">
                  編輯看診重點（每行一點，由 {currentUser.displayName} 編修）
                </p>
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-[#344E61]">
                    就診重點
                  </label>
                  <textarea
                    value={editHighlightsText}
                    onChange={(e) => setEditHighlightsText(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] px-3 py-2 text-base text-[#24313C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-[#344E61]">
                    醫師交代事項
                  </label>
                  <textarea
                    value={editInstructionsText}
                    onChange={(e) => setEditInstructionsText(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] px-3 py-2 text-base text-[#24313C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-[#344E61]">
                    後續領藥與追蹤提醒
                  </label>
                  <textarea
                    value={editMedNotesText}
                    onChange={(e) => setEditMedNotesText(e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] px-3 py-2 text-base text-[#24313C]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <AccessibleButton
                    type="button"
                    variant="blue"
                    elderMode={elderMode}
                    className="flex-1"
                    onClick={() =>
                      handleSaveCollaborativeSummary(activeVisit.visitId, true)
                    }
                  >
                    <Send className="h-4 w-4 shrink-0" />
                    <span>儲存並分享給家人</span>
                  </AccessibleButton>
                  <AccessibleButton
                    type="button"
                    variant="secondary"
                    elderMode={elderMode}
                    onClick={() => setIsEditingSummary(false)}
                  >
                    取消
                  </AccessibleButton>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2]/75 p-4 space-y-3.5 text-base">
                <div>
                  <p className="text-sm font-extrabold text-[#4A6B82] mb-1">
                    就診重點
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-[#24313C] leading-relaxed break-words whitespace-normal">
                    {summary.visitHighlights.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-[#EFE9DD] pt-3">
                  <p className="text-sm font-extrabold text-[#4A6B82] mb-1">
                    醫師交代事項
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-[#24313C] leading-relaxed break-words whitespace-normal">
                    {summary.doctorInstructions.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-[#EFE9DD] pt-3">
                  <p className="text-sm font-extrabold text-[#4A6B82] mb-1">
                    後續領藥與追蹤提醒
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-[#24313C] leading-relaxed break-words whitespace-normal">
                    {summary.medicationAndFollowUpNotes.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#75828E] break-words whitespace-normal">
                    {AI_DISCLAIMER}
                  </p>
                  <button
                    type="button"
                    onClick={() => startCollaborativeEdit(activeVisit)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] hover:bg-[#EDF3F7] px-3.5 min-h-[44px] text-sm font-bold text-[#2B4354]"
                  >
                    <Edit3 className="h-4 w-4 text-[#4A6B82] shrink-0" />
                    <span>手動編修重點</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </AccessibleCard>

      {/* ================================================================= */}
      {/* 步驟 3：一鍵發布分享給家人 */}
      {/* ================================================================= */}
      <AccessibleCard className="space-y-3.5">
        <div className="space-y-0.5">
          <h2 className="text-base sm:text-lg font-extrabold text-[#24313C]">
            3. 一鍵發布分享給家人
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7682] leading-relaxed">
            發布後將同步至「家人動態」，讓未到場的家人掌握醫囑與回診日。
          </p>
        </div>

        {summary?.publishedAt && (
          <p className="text-xs font-semibold text-[#6B7682] tabular-nums">
            已由 {summary.publishedByName} 發布於{' '}
            {formatDateTimeTw(summary.publishedAt)}
          </p>
        )}

        <AccessibleButton
          type="button"
          variant="secondary"
          fullWidth
          elderMode={elderMode}
          onClick={handlePublishNow}
          disabled={!summary && !manualTranscript.trim()}
        >
          <Send className="h-4 w-4 shrink-0 text-[#4A6B82]" />
          <span>
            {summary?.publishStatus === 'PUBLISHED'
              ? '重新發布更新給家人'
              : '一鍵發布分享給家人'}
          </span>
        </AccessibleButton>
      </AccessibleCard>

      {/* ================================================================= */}
      {/* 預設收合之「看診前準備清單」折疊區 */}
      {/* ================================================================= */}
      <section aria-label="看診前準備清單折疊區">
        <AccessibleCard className="p-3.5 sm:p-4 space-y-4">
          <button
            type="button"
            data-testid="toggle-previsit-accordion-btn"
            aria-expanded={preVisitExpanded}
            onClick={() => setPreVisitExpanded((v) => !v)}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 text-left rounded-2xl px-2 py-1 hover:bg-[#FAF7F2] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <ClipboardList
                className="h-5 w-5 text-[#4A6B82] shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-base font-extrabold text-[#24313C] break-words whitespace-normal">
                  需要看診前準備清單？點此{preVisitExpanded ? '收合' : '展開'}
                </span>
                <span className="block text-xs sm:text-sm text-[#5B6874] break-words whitespace-normal">
                  {activeVisit.doctorQuestions.length > 0
                    ? `已整理 ${activeVisit.doctorQuestions.length} 項醫師提問與出發確認`
                    : '選用功能：引導整理提問清單與出發前 3 項證件確認'}
                </span>
              </span>
            </span>
            {preVisitExpanded ? (
              <ChevronUp className="h-5 w-5 text-[#4A6B82] shrink-0" />
            ) : (
              <ChevronDown className="h-5 w-5 text-[#4A6B82] shrink-0" />
            )}
          </button>

          {preVisitExpanded && (
            <div className="space-y-5 pt-3 border-t border-[#EFE9DD]">
              {/* Guided Prompts */}
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-[#24313C]">
                  三項核心提問方向（選填）
                </h3>
                {activeVisit.guidedPrompts
                  .filter((p) => ACTIVE_GUIDED_PROMPT_KEYS.has(p.promptKey))
                  .map((prompt, index) => (
                    <div
                      key={prompt.promptKey}
                      className="rounded-2xl border border-[#E6DFD3] bg-[#F7F4EE]/55 p-3.5 space-y-2"
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={prompt.reviewed}
                          onChange={(e) =>
                            handleUpdateGuidedPrompt(
                              prompt.promptKey,
                              prompt.userResponse,
                              e.target.checked
                            )
                          }
                          className="mt-1 h-5 w-5 rounded border-[#C9BFA9] text-[#4A6B82] shrink-0"
                        />
                        <span className="text-sm font-bold text-[#24313C] break-words whitespace-normal">
                          {index + 1}. {prompt.promptLabel}
                        </span>
                      </label>
                      <input
                        type="text"
                        value={prompt.userResponse}
                        onChange={(e) =>
                          handleUpdateGuidedPrompt(
                            prompt.promptKey,
                            e.target.value,
                            e.target.value.trim().length > 0 || prompt.reviewed
                          )
                        }
                        placeholder="補充想請醫師說明或關注的細節（選填）"
                        className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] px-3.5 min-h-[44px] text-sm text-[#24313C]"
                      />
                    </div>
                  ))}

                {preVisitError && (
                  <AccessibleAlert tone="rose">{preVisitError}</AccessibleAlert>
                )}

                <AccessibleButton
                  type="button"
                  variant="secondary"
                  fullWidth
                  elderMode={elderMode}
                  onClick={handleGenerateQuestions}
                  disabled={generatingQuestions}
                >
                  {generatingQuestions ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0 text-[#4A6B82]" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0 text-[#4A6B82]" />
                  )}
                  <span>
                    {generatingQuestions
                      ? '正在產出 AI 醫師提問清單...'
                      : 'AI 一鍵產出醫師提問清單'}
                  </span>
                </AccessibleButton>

                {preVisitNoApiNotice && (
                  <div
                    role="status"
                    className="rounded-2xl border-2 border-[#E5D3A3] bg-[#FBF5E4] p-4 flex items-center gap-2.5 text-sm font-extrabold text-[#5E4314]"
                  >
                    <KeyRound className="h-5 w-5 text-[#8A6520] shrink-0" />
                    <span>{preVisitNoApiNotice}</span>
                  </div>
                )}
              </div>

              {/* Background Reference */}
              {onOpenSelfReportedEditor && (
                <div className="rounded-2xl border border-[#EFE9DD] bg-[#FAF7F2] p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="text-[#4A5763] break-words whitespace-normal">
                    已自動帶入 {activeCaree.nickname} 的病史與過敏紀錄
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSelfReportedEditor(activeCaree.careeId)}
                    className="font-bold text-[#4A6B82] underline min-h-[44px]"
                  >
                    檢視／補充病史
                  </button>
                </div>
              )}

              {/* Doctor Questions List (checkable in clinic) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-[#24313C]">
                    預計詢問醫師清單（問完可直接打勾）
                  </h3>
                  <span className="text-xs font-bold text-[#4A6B82] tabular-nums">
                    共 {activeVisit.doctorQuestions.length} 項
                  </span>
                </div>

                {activeVisit.doctorQuestions.length === 0 ? (
                  <p className="text-sm text-[#5B6874]">
                    尚無提問項目，可點上方 AI 產出或在下方手動新增。
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {activeVisit.doctorQuestions.map(
                      (q: DoctorQuestion, idx) => (
                        <li
                          key={q.questionId}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] p-3.5 text-sm text-[#24313C]"
                        >
                          <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={Boolean(q.checked)}
                              onChange={() =>
                                handleToggleQuestionChecked(q.questionId)
                              }
                              className="mt-0.5 h-5 w-5 rounded border-[#9CB3C4] text-[#4A6B82] shrink-0"
                            />
                            <span
                              className={`leading-relaxed break-words whitespace-normal ${
                                q.checked ? 'line-through text-[#6A7682]' : ''
                              }`}
                            >
                              <span className="font-mono font-bold text-[#4A6B82] mr-1">
                                {idx + 1}.
                              </span>
                              {q.text}
                            </span>
                          </label>
                          <button
                            type="button"
                            aria-label="刪除此提問"
                            onClick={() => handleDeleteQuestion(q.questionId)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#75828E] hover:text-[#A13D3D] shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      )
                    )}
                  </ul>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={manualQuestionInput}
                    onChange={(e) => setManualQuestionInput(e.target.value)}
                    placeholder="手動補充一項必問問題..."
                    className="flex-1 min-w-0 rounded-xl border border-[#C9D8E3] bg-[#FFFEFC] px-3.5 min-h-[46px] text-sm text-[#24313C]"
                  />
                  <AccessibleButton
                    type="button"
                    variant="secondary"
                    elderMode={elderMode}
                    onClick={handleAddManualQuestion}
                    disabled={!manualQuestionInput.trim()}
                    className="w-full sm:w-auto shrink-0"
                  >
                    新增
                  </AccessibleButton>
                </div>

                {/* Conversational Refinement */}
                <form
                  onSubmit={handleRefineQuestions}
                  className="flex flex-col sm:flex-row gap-3 pt-1"
                >
                  <div className="flex-1 min-w-0 relative flex items-center">
                    <MessageSquare className="h-4 w-4 text-[#4A6B82] absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={refineInput}
                      onChange={(e) => setRefineInput(e.target.value)}
                      placeholder="微調提問（例：加上詢問抽血檢查）"
                      className="w-full rounded-xl border border-[#D9D0C3] bg-[#FFFEFC] pl-10 pr-3.5 min-h-[46px] text-sm text-[#24313C]"
                    />
                  </div>
                  <AccessibleButton
                    type="submit"
                    variant="blue"
                    elderMode={elderMode}
                    disabled={refining || !refineInput.trim()}
                    className="w-full sm:w-auto shrink-0"
                  >
                    {refining ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    ) : (
                      <Send className="h-4 w-4 shrink-0" />
                    )}
                    <span>調整</span>
                  </AccessibleButton>
                </form>
              </div>

              {/* 3-Item Departure Checklist */}
              <div className="rounded-2xl border border-[#E5D3A3] bg-[#FBF5E4] p-4 space-y-3">
                <p className="text-sm font-extrabold text-[#5E4314]">
                  出發前行前確認（3 項）
                </p>
                {[
                  {
                    key: 'patientConditionSuitableToGo' as const,
                    label: '已確認就醫者身體狀況適合依原計畫出發',
                  },
                  {
                    key: 'healthCardAndDocumentsReady' as const,
                    label: '已確認健保卡及相關證件',
                  },
                  {
                    key: 'medicationListAndReportsReady' as const,
                    label: '已確認藥物清單及相關檢查資料',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-3 rounded-xl p-2 cursor-pointer hover:bg-[#FFFEFC]/70 transition-colors text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={activeVisit.preVisitChecklist[item.key]}
                      onChange={(e) => {
                        setChecklistError(null);
                        onUpdateVisit(activeVisit.visitId, (v) => ({
                          ...v,
                          preVisitChecklist: {
                            ...v.preVisitChecklist,
                            [item.key]: e.target.checked,
                          },
                        }));
                      }}
                      className="mt-0.5 h-5 w-5 rounded border-[#C9B37E] text-[#4A6B82] shrink-0"
                    />
                    <span className="text-[#24313C] font-semibold leading-relaxed break-words whitespace-normal">
                      {item.label}
                    </span>
                  </label>
                ))}

                {checklistError && (
                  <AccessibleAlert tone="rose">{checklistError}</AccessibleAlert>
                )}
                {preVisitMessage && (
                  <AccessibleAlert tone="mist">{preVisitMessage}</AccessibleAlert>
                )}

                <AccessibleButton
                  type="button"
                  variant="blue"
                  fullWidth
                  elderMode={elderMode}
                  onClick={handleConfirmPreVisit}
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>
                    {activeVisit.preVisitConfirmedAt
                      ? '更新行前確認'
                      : '完成行前確認並儲存提問'}
                  </span>
                </AccessibleButton>
              </div>
            </div>
          )}
        </AccessibleCard>
      </section>

      {/* Cancel Visit Confirmation Bottom Sheet */}
      <AccessibleBottomSheet
        open={showCancelConfirm && allowCancelVisit}
        title="確認取消此看診行程？"
        subtitle="取消後將從看診清單移除，並同步取消該筆提醒"
        onClose={() => setShowCancelConfirm(false)}
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E7BEBE] bg-[#FDF2F2] p-4 space-y-1.5 text-sm text-[#7A2828]">
            <p className="font-bold">
              {activeCaree.nickname} · {activeVisit.hospitalName}{' '}
              {activeVisit.department}
            </p>
            <p className="font-mono text-xs tabular-nums">
              預定時間：{activeVisit.scheduledDate.replaceAll('-', '/')}{' '}
              {formatTimeSlotLabel(activeVisit.timeSlot)} · 陪診人：
              {activeVisit.assignedCompanionName}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <AccessibleButton
              type="button"
              variant="danger"
              elderMode={elderMode}
              className="w-full sm:flex-1"
              onClick={() => {
                onCancelVisit(activeVisit.visitId);
                setShowCancelConfirm(false);
                onBackToHome();
              }}
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>確定取消看診</span>
            </AccessibleButton>
            <AccessibleButton
              type="button"
              variant="secondary"
              elderMode={elderMode}
              className="w-full sm:w-auto"
              onClick={() => setShowCancelConfirm(false)}
            >
              返回保留
            </AccessibleButton>
          </div>
        </div>
      </AccessibleBottomSheet>
    </div>
  );
}
