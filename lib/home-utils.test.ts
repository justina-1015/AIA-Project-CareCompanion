import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAllergyInlineSummary,
  countUnreadFamilyNotifications,
  partitionHomeVisits,
  sortHomePriorityVisits,
} from './home-utils';
import {
  buildWeekStripCells,
  pickFocalRefillPeriod,
} from './calendar-utils';
import type { FamilyNotification, RefillPeriod, VisitSchedule } from './types';

function makeVisit(
  id: string,
  date: string,
  status: VisitSchedule['status'],
  published = false
): VisitSchedule {
  return {
    visitId: id,
    careeId: 'c1',
    scheduledDate: date,
    timeSlot: 'MORNING',
    hospitalName: '台大醫院',
    department: '心臟內科',
    assignedCompanionUserId: 'u1',
    assignedCompanionName: '林雅婷',
    reminder24hScheduled: true,
    status,
    guidedPrompts: [],
    preVisitChecklist: {
      patientConditionSuitableToGo: false,
      healthCardAndDocumentsReady: false,
      medicationListAndReportsReady: false,
    },
    doctorQuestions: [],
    refinementHistory: [],
    preVisitConfirmedAt: null,
    postVisitSummary: published
      ? {
          summaryId: `sum-${id}`,
          createdAt: '2026-12-10T09:00:00Z',
          publishStatus: 'PUBLISHED',
          publishedAt: '2026-12-10T10:00:00Z',
          publishedByName: '林雅婷',
          transcript: 'test',
          audioDurationSeconds: 60,
          attachedPhotoName: null,
          visitHighlights: ['重點'],
          doctorInstructions: ['醫囑'],
          medicationAndFollowUpNotes: ['領藥'],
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
        }
      : null,
  };
}

describe('Phase 2 Home hub priority & unread activity helpers', () => {
  it('places nearest upcoming unfinished visits first, then past unfinished, then completed', () => {
    const visits = [
      makeVisit('completed-recent', '2026-12-10', 'COMPLETED', true),
      makeVisit('upcoming-later', '2026-12-20', 'SCHEDULED'),
      makeVisit('upcoming-tomorrow', '2026-12-13', 'SCHEDULED'),
      makeVisit('past-unfinished', '2026-12-11', 'READY_FOR_VISIT'),
    ];

    const sorted = sortHomePriorityVisits(visits, '2026-12-12');
    assert.deepEqual(
      sorted.map((v) => v.visitId),
      [
        'upcoming-tomorrow',
        'upcoming-later',
        'past-unfinished',
        'completed-recent',
      ]
    );
  });

  it('partitions Home visits into 1 hero card + max 2 compact rows + hiddenCount', () => {
    const visits = [
      makeVisit('v1', '2026-12-13', 'SCHEDULED'),
      makeVisit('v2', '2026-12-20', 'SCHEDULED'),
      makeVisit('v3', '2026-12-10', 'COMPLETED', true),
      makeVisit('v4', '2026-12-01', 'COMPLETED', true),
    ];

    const result = partitionHomeVisits(visits, '2026-12-12', 2);
    assert.equal(result.primaryVisit?.visitId, 'v1');
    assert.deepEqual(
      result.visibleSecondaryVisits.map((v) => v.visitId),
      ['v2', 'v3']
    );
    assert.equal(result.hiddenCount, 1);
  });

  it('builds a clean single-line allergy summary or null when empty', () => {
    assert.equal(buildAllergyInlineSummary(null, ''), null);
    assert.equal(
      buildAllergyInlineSummary('盤尼西林', '帶殼海鮮'),
      '盤尼西林、帶殼海鮮'
    );
    assert.equal(buildAllergyInlineSummary('  盤尼西林 ', null), '盤尼西林');
  });

  it('counts unread family activity notifications scoped to active caree', () => {
    const notifications: FamilyNotification[] = [
      {
        id: 'n1',
        careeId: 'c1',
        category: 'SUMMARY_PUBLISHED',
        title: 't1',
        body: 'b1',
        createdAt: '2026-12-12T01:00:00Z',
        read: false,
        targetTab: 'home',
      },
      {
        id: 'n2',
        careeId: 'c1',
        category: 'REFILL_COMPLETED',
        title: 't2',
        body: 'b2',
        createdAt: '2026-12-12T02:00:00Z',
        read: true,
        targetTab: 'home',
      },
      {
        id: 'n3',
        careeId: 'c2',
        category: 'SUMMARY_PUBLISHED',
        title: 't3',
        body: 'b3',
        createdAt: '2026-12-12T03:00:00Z',
        read: false,
        targetTab: 'home',
      },
    ];

    assert.equal(countUnreadFamilyNotifications(notifications, 'c1'), 1);
    assert.equal(countUnreadFamilyNotifications(notifications, 'c2'), 1);
    assert.equal(countUnreadFamilyNotifications(notifications), 2);
  });

  it('builds a Sunday-to-Saturday 7-day week strip containing the anchor date', () => {
    // 2026-12-12 is Saturday -> week runs 2026-12-06 (Sun) through 2026-12-12 (Sat)
    const cells = buildWeekStripCells('2026-12-12');
    assert.equal(cells.length, 7);
    assert.equal(cells[0].dateStr, '2026-12-06');
    assert.equal(cells[6].dateStr, '2026-12-12');
    assert.equal(cells.every((c) => c.inCurrentMonth), true);

    // Cross-month week: 2026-12-02 (Wed) -> starts 2026-11-29 (Sun)
    const cross = buildWeekStripCells('2026-12-02');
    assert.equal(cross.length, 7);
    assert.equal(cross[0].dateStr, '2026-11-29');
    assert.equal(cross[0].inCurrentMonth, false);
    assert.equal(cross[2].dateStr, '2026-12-01');
    assert.equal(cross[2].inCurrentMonth, true);
  });

  it('picks the focal refill period prioritizing available > scheduled > overdue > completed', () => {
    const refills: RefillPeriod[] = [
      {
        refillSequence: 1,
        windowStartDate: '2026-11-22',
        windowEndDate: '2026-11-25',
        status: 'COMPLETED',
        fulfilledByUserId: 'u1',
        fulfilledByDisplayName: '林雅婷',
        fulfilledAt: '2026-11-22T02:30:00Z',
        version: 2,
      },
      {
        refillSequence: 2,
        windowStartDate: '2026-12-10',
        windowEndDate: '2026-12-30',
        status: 'PENDING',
        fulfilledByUserId: null,
        fulfilledByDisplayName: null,
        fulfilledAt: null,
        version: 1,
      },
      {
        refillSequence: 3,
        windowStartDate: '2027-01-07',
        windowEndDate: '2027-01-27',
        status: 'PENDING',
        fulfilledByUserId: null,
        fulfilledByDisplayName: null,
        fulfilledAt: null,
        version: 1,
      },
    ];

    // On 2026-12-12, refill #2 is available
    assert.equal(pickFocalRefillPeriod(refills, '2026-12-12')?.refillSequence, 2);

    // Once refill #2 is completed, refill #3 (scheduled) becomes focal
    const afterDone2 = refills.map((r) =>
      r.refillSequence === 2 ? { ...r, status: 'COMPLETED' as const } : r
    );
    assert.equal(
      pickFocalRefillPeriod(afterDone2, '2026-12-12')?.refillSequence,
      3
    );

    // Once all 3 are completed, fallback to the latest completed period (#3)
    const allDone = refills.map((r) => ({ ...r, status: 'COMPLETED' as const }));
    assert.equal(pickFocalRefillPeriod(allDone, '2026-12-12')?.refillSequence, 3);
  });
});
