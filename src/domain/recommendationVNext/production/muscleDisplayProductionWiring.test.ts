/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Production Wiring Integration Tests for Muscle Display Evidence
 *
 * Verifies:
 * 1. Real evaluateVNextProduction with a Bench Press + Treadmill mixed WorkoutLog
 *    attaches both pectoralis-major and calves evidence with 1 distinct source log.
 * 2. Same-day missing-time and future records share the exact evaluation instant & timezone
 *    used by the recommendation evaluation.
 * 3. Attaching muscleDisplayEvidence introduces ZERO drift in mainLift, candidate order,
 *    rest decision, or existing 7-dimension bodyLoad.
 * 4. Empty valid logs retain the valid '판단 정보 부족' MuscleDisplayEvidenceResult.
 * 5. Unexpected display transformation errors omit only muscleDisplayEvidence while returning
 *    the intact existing recommendation result.
 * 6. Display evidence is derived exactly once for today's final presentation (never repeated
 *    during replay, per-candidate evaluation, or forward session projection).
 */

import { DEFAULT_EXERCISES } from '../../../constants';
import { WorkoutLog } from '../../../types';
import {
  evaluateVNextProduction,
  getProductionRecommendation,
} from './productionRecommendationService';
import { evaluateSingleHistoricalPoint } from '../replay/historicalReplayEngine';
import { getNextProjectedSession } from './projectedSessionService';
import { mapBodyLoadFromReplayResult } from './bodyLoadPresentationMapper';
import { mapVNextToPresentationModel } from './vnextPresentationMapper';
import { HistoricalEvaluationPoint } from '../types/historicalReplay.types';
import { deriveMuscleDisplayEvidence } from '../musculoskeletal/muscleDisplayEvidence';

interface IntegrationTestResult {
  readonly name: string;
  readonly passed: boolean;
  readonly details: string;
}

export function runMuscleDisplayProductionWiringTestSuite(): {
  readonly allPassed: boolean;
  readonly results: readonly IntegrationTestResult[];
} {
  const results: IntegrationTestResult[] = [];
  function assert(name: string, condition: boolean, details: string) {
    results.push({ name, passed: condition, details });
  }

  const defBench = DEFAULT_EXERCISES.find((e) => e.id === 'bench-press')!;
  const defTreadmill = DEFAULT_EXERCISES.find((e) => e.id === 'treadmill')!;
  const defDeadlift = DEFAULT_EXERCISES.find((e) => e.id === 'deadlift')!;
  const defSquat = DEFAULT_EXERCISES.find((e) => e.id === 'squat')!;

  const evalOptions = Object.freeze({
    evaluationInstant: '2026-08-20T12:00:00+09:00',
    calendarDate: '2026-08-20',
    timezone: 'Asia/Seoul',
  });

  // =========================================================================
  // W01: Mixed Bench Press + Treadmill log through real evaluateVNextProduction
  // =========================================================================
  {
    const mixedLog: WorkoutLog = {
      id: 'log-prod-mixed-bench-treadmill',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '가슴 + 트레드밀',
      notes: '',
      exercises: [
        {
          exerciseId: defBench.id,
          exerciseName: defBench.name,
          category: defBench.category,
          sets: [{ id: 's1', weight: 80, reps: 5, isWarmup: false }],
        },
        {
          exerciseId: defTreadmill.id,
          exerciseName: defTreadmill.name,
          category: defTreadmill.category,
          sets: [{ id: 's2', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
        },
      ],
    };

    const prod = evaluateVNextProduction([mixedLog], evalOptions);
    const viaGetter = getProductionRecommendation([mixedLog], null, evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const pec = muscle?.regionMap['pectoralis-major'];
    const calves = muscle?.regionMap.calves;

    const ok =
      muscle !== undefined &&
      viaGetter.muscleDisplayEvidence !== undefined &&
      JSON.stringify(muscle) === JSON.stringify(viaGetter.muscleDisplayEvidence) &&
      pec?.status === '최근 부하' &&
      pec.evidence.length === 1 &&
      pec.evidence[0].sourceLogId === 'log-prod-mixed-bench-treadmill' &&
      pec.evidence[0].sourceExerciseId === 'bench-press' &&
      pec.evidence[0].role === 'primary-target' &&
      calves?.status === '최근 부하' &&
      calves.evidence.length === 1 &&
      calves.evidence[0].sourceLogId === 'log-prod-mixed-bench-treadmill' &&
      calves.evidence[0].sourceExerciseId === 'treadmill' &&
      calves.evidence[0].canonicalExerciseId === 'running' &&
      calves.evidence[0].role === 'primary-target' &&
      muscle.provenanceSummary.interpretableExerciseCount === 2 &&
      muscle.provenanceSummary.distinctInterpretableLogCount === 1;

    assert(
      'W01: evaluateVNextProduction with Bench + Treadmill mixed log exposes both pec and calves evidence with 1 distinct source log',
      ok,
      `pec=${pec?.status}(${pec?.evidence[0]?.sourceExerciseId}), calves=${calves?.status}(${calves?.evidence[0]?.sourceExerciseId}), interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, logs=${muscle?.provenanceSummary.distinctInterpretableLogCount}`
    );
  }

  // =========================================================================
  // W02: Same-day missing-time & future records follow the exact evaluation instant/timezone
  // =========================================================================
  {
    const logs: WorkoutLog[] = [
      {
        id: 'log-past-dl',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        routineName: '데드리프트',
        notes: '',
        exercises: [
          {
            exerciseId: defDeadlift.id,
            exerciseName: defDeadlift.name,
            category: defDeadlift.category,
            sets: [{ id: 'd1', weight: 140, reps: 5, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-today-notime-squat',
        date: '2026-08-20', // same day, missing startTime -> uncertain
        routineName: '스쿼트',
        notes: '',
        exercises: [
          {
            exerciseId: defSquat.id,
            exerciseName: defSquat.name,
            category: defSquat.category,
            sets: [{ id: 'sq1', weight: 100, reps: 5, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-future-bench',
        date: '2026-08-20',
        startTime: '18:00', // 6h after 12:00 eval -> future excluded
        routineName: '저녁 벤치프레스',
        notes: '',
        exercises: [
          {
            exerciseId: defBench.id,
            exerciseName: defBench.name,
            category: defBench.category,
            sets: [{ id: 'b1', weight: 80, reps: 5, isWarmup: false }],
          },
        ],
      },
    ];

    const prod = evaluateVNextProduction(logs, evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const evalAligned =
      muscle !== undefined &&
      muscle.evaluationContext.evaluationInstant === evalOptions.evaluationInstant &&
      muscle.evaluationContext.evaluationTimezone === evalOptions.timezone &&
      muscle.evaluationContext.evaluationCalendarDate === evalOptions.calendarDate;

    const temporalAligned =
      muscle !== undefined &&
      muscle.excludedFutureExercises.length === 1 &&
      muscle.excludedFutureExercises[0].sourceLogId === 'log-future-bench' &&
      muscle.regionMap['pectoralis-major'].evidence.length === 0 &&
      muscle.regionMap['pectoralis-major'].status === '판단 정보 부족' &&
      muscle.regionMap.quadriceps.uncertainEvidence.length === 1 &&
      muscle.regionMap.quadriceps.uncertainEvidence[0].sourceLogId === 'log-today-notime-squat' &&
      muscle.regionMap['erector-spinae'].immediateEvidence.some(
        (e) => e.sourceLogId === 'log-past-dl'
      ) &&
      muscle.provenanceSummary.sameDayUncertainExerciseCount === 1 &&
      // Confirm existing replay excluded the exact same future record and same-day uncertain session
      prod.replayResult.evaluationContext.evaluationInstant ===
        muscle.evaluationContext.evaluationInstant &&
      prod.replayResult.availableHistoricalEvidenceCount.excludedFutureWorkoutLogCount === 1 &&
      prod.replayResult.availableHistoricalEvidenceCount.uncertainSameDaySessionCount === 1;

    assert(
      'W02: Same-day missing-time and future records share the exact evaluation instant & timezone with recommendation evaluation',
      evalAligned && temporalAligned,
      `evalInstant=${muscle?.evaluationContext.evaluationInstant}, futureExcluded=${muscle?.excludedFutureExercises.length}, replayFutureExcluded=${prod.replayResult.availableHistoricalEvidenceCount.excludedFutureWorkoutLogCount}, sameDayUncertain=${muscle?.provenanceSummary.sameDayUncertainExerciseCount}`
    );
  }

  // =========================================================================
  // W03: Zero behavioral drift in recommendation, candidate order, rest decision, and 7-dim bodyLoad
  // =========================================================================
  {
    const scenarios: Array<{ label: string; logs: WorkoutLog[] }> = [
      {
        label: 'mixed-train',
        logs: [
          {
            id: 'log-drift-mixed',
            date: '2026-08-19',
            startTime: '18:00',
            routineName: '가슴+런닝',
            notes: '',
            exercises: [
              {
                exerciseId: defBench.id,
                exerciseName: defBench.name,
                category: defBench.category,
                sets: [{ id: 's1', weight: 80, reps: 5, isWarmup: false }],
              },
              {
                exerciseId: defTreadmill.id,
                exerciseName: defTreadmill.name,
                category: defTreadmill.category,
                sets: [{ id: 's2', weight: 0, reps: 0, distanceKm: 4, timeSeconds: 1200 }],
              },
            ],
          },
        ],
      },
      {
        label: 'today-completed-rest',
        logs: [
          {
            id: 'log-drift-rest',
            date: '2026-08-20',
            startTime: '09:00',
            routineName: '데드리프트',
            notes: '',
            exercises: [
              {
                exerciseId: defDeadlift.id,
                exerciseName: defDeadlift.name,
                category: defDeadlift.category,
                sets: [{ id: 's3', weight: 140, reps: 5, isWarmup: false }],
              },
            ],
          },
        ],
      },
    ];

    let allIdentical = true;
    const summaryParts: string[] = [];

    for (const sc of scenarios) {
      const prod = evaluateVNextProduction(sc.logs, evalOptions);

      // Independent baseline computation without muscleDisplayEvidence
      const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
        pointId: `prod-eval-${evalOptions.evaluationInstant}`,
        kind: 'pre-session',
        evaluationInstant: evalOptions.evaluationInstant,
        evaluationCalendarDate: evalOptions.calendarDate,
        evaluationLocalTime: '12:00:00',
        evaluationTimezone: evalOptions.timezone,
        hasChronologyUncertainty: false,
      });
      const baselineReplay = evaluateSingleHistoricalPoint(sc.logs, baselinePoint);
      const baselineProjected = getNextProjectedSession(sc.logs, {
        sourceEvaluationInstant: evalOptions.evaluationInstant,
        sourceCalendarDate: evalOptions.calendarDate,
        timezone: evalOptions.timezone,
      });
      const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);
      const baselinePresentation = mapVNextToPresentationModel(
        baselineReplay.todayDecision,
        baselineReplay.candidateDecisionSet,
        baselineReplay.restDecisionEvidence,
        {
          calendarDate: evalOptions.calendarDate,
          nextProjectedSession: baselineProjected,
          bodyLoad: baselineBodyLoad,
        }
      );

      const identical =
        prod.presentation.mainLift === baselinePresentation.mainLift &&
        JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
        JSON.stringify(prod.presentation.topCandidates) ===
          JSON.stringify(baselinePresentation.topCandidates) &&
        JSON.stringify(prod.presentation.bodyLoad) ===
          JSON.stringify(baselinePresentation.bodyLoad) &&
        JSON.stringify(prod.presentation.reasons) === JSON.stringify(baselinePresentation.reasons) &&
        JSON.stringify(prod.presentation.executionInfo) ===
          JSON.stringify(baselinePresentation.executionInfo) &&
        prod.presentation.bodyLoad?.dimensions.length === 7 &&
        prod.presentation.muscleDisplayEvidence !== undefined;

      if (!identical) {
        allIdentical = false;
      }
      summaryParts.push(`${sc.label}:${prod.presentation.mainLift}(eq=${identical})`);
    }

    assert(
      'W03: Wiring muscleDisplayEvidence preserves identical mainLift, candidate order, rest decision, and 7-dimension bodyLoad',
      allIdentical,
      summaryParts.join(', ')
    );
  }

  // =========================================================================
  // W04: Valid empty logs return the standard '판단 정보 부족' MuscleDisplayEvidenceResult
  // =========================================================================
  {
    const prodEmpty = evaluateVNextProduction([], evalOptions);
    const muscleEmpty = prodEmpty.presentation.muscleDisplayEvidence;

    const ok =
      muscleEmpty !== undefined &&
      muscleEmpty.regions.length === 13 &&
      muscleEmpty.displayGroups.length === 11 &&
      muscleEmpty.regions.every((r) => r.status === '판단 정보 부족' && r.isInsufficient) &&
      muscleEmpty.provenanceSummary.totalInputExerciseCount === 0 &&
      prodEmpty.presentation.bodyLoad?.dimensions.length === 7;

    assert(
      'W04: Valid empty logs preserve full 판단 정보 부족 MuscleDisplayEvidenceResult (not omitted)',
      ok,
      `defined=${muscleEmpty !== undefined}, regions=${muscleEmpty?.regions.length}, allInsufficient=${muscleEmpty?.regions.every((r) => r.status === '판단 정보 부족')}`
    );
  }

  // =========================================================================
  // W05 & W06: Fail-safe omission on unexpected error + single invocation count
  // =========================================================================
  {
    const sampleLogs: WorkoutLog[] = [
      {
        id: 'log-failsafe-bench',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '벤치프레스',
        notes: '',
        exercises: [
          {
            exerciseId: defBench.id,
            exerciseName: defBench.name,
            category: defBench.category,
            sets: [{ id: 'fs1', weight: 80, reps: 5, isWarmup: false }],
          },
        ],
      },
    ];

    let invokeCount = 0;
    const spyDeriver: typeof deriveMuscleDisplayEvidence = (sourceExercises, ctx) => {
      invokeCount += 1;
      return deriveMuscleDisplayEvidence(sourceExercises, ctx);
    };

    const normalProd = evaluateVNextProduction(sampleLogs, {
      ...evalOptions,
      muscleDisplayEvidenceDeriver: spyDeriver,
    });

    const failingProd = evaluateVNextProduction(sampleLogs, {
      ...evalOptions,
      muscleDisplayEvidenceDeriver: () => {
        throw new Error('Simulated unexpected muscle display failure');
      },
    });

    const failSafeOk =
      failingProd.presentation.muscleDisplayEvidence === undefined &&
      failingProd.presentation.mainLift === normalProd.presentation.mainLift &&
      JSON.stringify(failingProd.decision) === JSON.stringify(normalProd.decision) &&
      JSON.stringify(failingProd.presentation.topCandidates) ===
        JSON.stringify(normalProd.presentation.topCandidates) &&
      JSON.stringify(failingProd.presentation.bodyLoad) ===
        JSON.stringify(normalProd.presentation.bodyLoad) &&
      JSON.stringify(failingProd.projectedSession) ===
        JSON.stringify(normalProd.projectedSession);

    const singleInvokeOk = invokeCount === 1 && normalProd.presentation.muscleDisplayEvidence !== undefined;

    assert(
      'W05: Unexpected display transform failure omits only muscleDisplayEvidence while returning intact recommendation',
      failSafeOk,
      `mainLift=${failingProd.presentation.mainLift}, muscleOmitted=${failingProd.presentation.muscleDisplayEvidence === undefined}, bodyLoadDims=${failingProd.presentation.bodyLoad?.dimensions.length}`
    );

    assert(
      'W06: Muscle display evidence is derived exactly once for today final presentation (not during replay or projection)',
      singleInvokeOk,
      `invokeCount=${invokeCount}`
    );
  }

  // =========================================================================
  // W07: Legacy imported '러닝' log flows through evaluateVNextProduction into muscleDisplayEvidence
  //      with zero drift in recommendation rankings, bodyLoad, or original WorkoutLog IDs
  // =========================================================================
  {
    const legacyRunLog: WorkoutLog = {
      id: 'log-prod-legacy-run',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '러닝',
      notes: '',
      exercises: [
        {
          exerciseId: 'v1-custom----77',
          exerciseName: '러닝',
          category: 'Cardio',
          sets: [{ id: 'lr1', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
        },
      ],
    };

    const rawBefore = JSON.stringify(legacyRunLog);
    const prod = evaluateVNextProduction([legacyRunLog], evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint([legacyRunLog], baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(legacyRunLog) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 1 &&
      muscle.provenanceSummary.idNameConflictCount === 0 &&
      muscle.regionMap.calves.status === '최근 부하' &&
      muscle.regionMap.calves.evidence[0]?.sourceExerciseId === 'v1-custom----77' &&
      muscle.regionMap.calves.evidence[0]?.sourceExerciseName === '러닝' &&
      muscle.regionMap.calves.evidence[0]?.canonicalExerciseId === 'running' &&
      muscle.regionMap.quadriceps.status === '최근 부하' &&
      muscle.regionMap.hamstrings.status === '최근 부하' &&
      muscle.regionMap.gluteals.status === '최근 부하' &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W07: evaluateVNextProduction maps legacy imported running log in muscleDisplayEvidence without mutating source IDs or drifting recommendations',
      ok,
      `calves=${muscle?.regionMap.calves.status}(src=${muscle?.regionMap.calves.evidence[0]?.sourceExerciseId}), conflicts=${muscle?.provenanceSummary.idNameConflictCount}, mainLift=${prod.presentation.mainLift}`
    );
  }

  // =========================================================================
  // W08: Band Pull-Up log flows through evaluateVNextProduction into muscleDisplayEvidence
  //      with lats (primary-target) + biceps-elbow-flexors (synergist) and zero recommendation drift
  // =========================================================================
  {
    const defBandPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'band-pull-up')!;
    const bandPullUpLog: WorkoutLog = {
      id: 'log-prod-band-pull-up',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '등 운동',
      notes: '',
      exercises: [
        {
          exerciseId: defBandPullUp.id,
          exerciseName: defBandPullUp.name,
          category: defBandPullUp.category,
          sets: [{ id: 'bpu1', weight: 0, reps: 10, isWarmup: false }],
        },
      ],
    };

    const rawBefore = JSON.stringify(bandPullUpLog);
    const prod = evaluateVNextProduction([bandPullUpLog], evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint([bandPullUpLog], baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(bandPullUpLog) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 1 &&
      muscle.provenanceSummary.uninterpretedExerciseCount === 0 &&
      muscle.regionMap['latissimus-dorsi'].status === '최근 부하' &&
      muscle.regionMap['latissimus-dorsi'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['latissimus-dorsi'].evidence[0]?.sourceExerciseId === 'band-pull-up' &&
      muscle.regionMap['biceps-elbow-flexors'].status === '최근 부하' &&
      muscle.regionMap['biceps-elbow-flexors'].evidence[0]?.role === 'synergist' &&
      muscle.regionMap['biceps-elbow-flexors'].evidence[0]?.sourceExerciseId === 'band-pull-up' &&
      muscle.regionMap['upper-back-scapular'].status === '판단 정보 부족' &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W08: evaluateVNextProduction maps Band Pull-Up in muscleDisplayEvidence without mutating source logs or altering recommendations/bodyLoad',
      ok,
      `lats=${muscle?.regionMap['latissimus-dorsi'].status}, biceps=${muscle?.regionMap['biceps-elbow-flexors'].status}, interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, mainLift=${prod.presentation.mainLift}`
    );
  }

  // =========================================================================
  // W09: Side Lateral Raise, Seated Cable Row, and Calf Raise flow through evaluateVNextProduction
  //      with exact roles, 1-per-exercise provenance, and zero drift in recommendations/bodyLoad
  // =========================================================================
  {
    const defLateralRaise = DEFAULT_EXERCISES.find((e) => e.id === 'lateral-raise')!;
    const defSeatedRow = DEFAULT_EXERCISES.find((e) => e.id === 'seated-row')!;
    const defCalfRaise = DEFAULT_EXERCISES.find((e) => e.id === 'calf-raise-simple')!;

    const accessorySessionLog: WorkoutLog = {
      id: 'log-prod-three-accessories',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '보조 종목 세션',
      notes: '',
      exercises: [
        {
          exerciseId: defLateralRaise.id,
          exerciseName: defLateralRaise.name,
          category: defLateralRaise.category,
          sets: [{ id: 'a1', weight: 8, reps: 15, isWarmup: false }],
        },
        {
          exerciseId: defSeatedRow.id,
          exerciseName: defSeatedRow.name,
          category: defSeatedRow.category,
          sets: [{ id: 'a2', weight: 54, reps: 10, isWarmup: false }],
        },
        {
          exerciseId: defCalfRaise.id,
          exerciseName: defCalfRaise.name,
          category: defCalfRaise.category,
          sets: [{ id: 'a3', weight: 40, reps: 15, isWarmup: false }],
        },
      ],
    };

    const rawBefore = JSON.stringify(accessorySessionLog);
    const prod = evaluateVNextProduction([accessorySessionLog], evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint([accessorySessionLog], baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(accessorySessionLog) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 3 &&
      muscle.provenanceSummary.distinctInterpretableLogCount === 1 &&
      muscle.provenanceSummary.uninterpretedExerciseCount === 0 &&
      muscle.regionMap['lateral-deltoid'].status === '최근 부하' &&
      muscle.regionMap['lateral-deltoid'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['lateral-deltoid'].evidence[0]?.sourceExerciseId === 'lateral-raise' &&
      muscle.regionMap['latissimus-dorsi'].status === '최근 부하' &&
      muscle.regionMap['latissimus-dorsi'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['latissimus-dorsi'].evidence[0]?.sourceExerciseId === 'seated-row' &&
      muscle.regionMap['upper-back-scapular'].status === '최근 부하' &&
      muscle.regionMap['upper-back-scapular'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['biceps-elbow-flexors'].status === '최근 부하' &&
      muscle.regionMap['biceps-elbow-flexors'].evidence[0]?.role === 'synergist' &&
      muscle.regionMap.calves.status === '최근 부하' &&
      muscle.regionMap.calves.evidence[0]?.role === 'primary-target' &&
      muscle.regionMap.calves.evidence[0]?.sourceExerciseId === 'calf-raise-simple' &&
      muscle.regionMap['erector-spinae'].status === '판단 정보 부족' &&
      muscle.regionMap['anterior-deltoid'].status === '판단 정보 부족' &&
      muscle.regionMap['posterior-deltoid'].status === '판단 정보 부족' &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W09: evaluateVNextProduction maps Side Lateral Raise, Seated Cable Row, and Calf Raise cleanly with zero recommendation or bodyLoad drift',
      ok,
      `interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, logs=${muscle?.provenanceSummary.distinctInterpretableLogCount}, erector=${muscle?.regionMap['erector-spinae'].status}, mainLift=${prod.presentation.mainLift}`
    );
  }

  // =========================================================================
  // W10: Leg Extension, Leg Curl, and Triceps Pushdown flow through evaluateVNextProduction
  //      with exact primary-target muscles and zero drift in recommendations/bodyLoad
  // =========================================================================
  {
    const defLegExtension = DEFAULT_EXERCISES.find((e) => e.id === 'leg-extension')!;
    const defLegCurl = DEFAULT_EXERCISES.find((e) => e.id === 'leg-curl')!;
    const defTricepsPushdown = DEFAULT_EXERCISES.find((e) => e.id === 'triceps-pushdown')!;

    const isolationSessionLog: WorkoutLog = {
      id: 'log-prod-three-isolations',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '단관절 보조 세션',
      notes: '',
      exercises: [
        {
          exerciseId: defLegExtension.id,
          exerciseName: defLegExtension.name,
          category: defLegExtension.category,
          sets: [{ id: 'i1', weight: 50, reps: 12, isWarmup: false }],
        },
        {
          exerciseId: defLegCurl.id,
          exerciseName: defLegCurl.name,
          category: defLegCurl.category,
          sets: [{ id: 'i2', weight: 40, reps: 12, isWarmup: false }],
        },
        {
          exerciseId: defTricepsPushdown.id,
          exerciseName: defTricepsPushdown.name,
          category: defTricepsPushdown.category,
          sets: [{ id: 'i3', weight: 25, reps: 12, isWarmup: false }],
        },
      ],
    };

    const rawBefore = JSON.stringify(isolationSessionLog);
    const prod = evaluateVNextProduction([isolationSessionLog], evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint([isolationSessionLog], baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(isolationSessionLog) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 3 &&
      muscle.provenanceSummary.distinctInterpretableLogCount === 1 &&
      muscle.provenanceSummary.uninterpretedExerciseCount === 0 &&
      muscle.regionMap.quadriceps.status === '최근 부하' &&
      muscle.regionMap.quadriceps.evidence.length === 1 &&
      muscle.regionMap.quadriceps.evidence[0]?.role === 'primary-target' &&
      muscle.regionMap.quadriceps.evidence[0]?.sourceExerciseId === 'leg-extension' &&
      muscle.regionMap.hamstrings.status === '최근 부하' &&
      muscle.regionMap.hamstrings.evidence.length === 1 &&
      muscle.regionMap.hamstrings.evidence[0]?.role === 'primary-target' &&
      muscle.regionMap.hamstrings.evidence[0]?.sourceExerciseId === 'leg-curl' &&
      muscle.regionMap['triceps-brachii'].status === '최근 부하' &&
      muscle.regionMap['triceps-brachii'].evidence.length === 1 &&
      muscle.regionMap['triceps-brachii'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['triceps-brachii'].evidence[0]?.sourceExerciseId === 'triceps-pushdown' &&
      muscle.regionMap['erector-spinae'].status === '판단 정보 부족' &&
      muscle.regionMap.gluteals.status === '판단 정보 부족' &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W10: evaluateVNextProduction maps Leg Extension, Leg Curl, and Triceps Pushdown cleanly with zero recommendation or bodyLoad drift',
      ok,
      `interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, logs=${muscle?.provenanceSummary.distinctInterpretableLogCount}, quads=${muscle?.regionMap.quadriceps.status}, hams=${muscle?.regionMap.hamstrings.status}, triceps=${muscle?.regionMap['triceps-brachii'].status}, mainLift=${prod.presentation.mainLift}`
    );
  }

  // =========================================================================
  // W11: Chest Fly, Biceps Curl, and Dumbbell Hammer Curl flow through evaluateVNextProduction
  //      aggregating 1 pec + 2 elbow-flexor entries with zero drift in recommendations/bodyLoad
  // =========================================================================
  {
    const defChestFly = DEFAULT_EXERCISES.find((e) => e.id === 'chest-fly')!;
    const defBicepsCurl = DEFAULT_EXERCISES.find((e) => e.id === 'biceps-curl')!;
    const defHammerCurl = DEFAULT_EXERCISES.find((e) => e.id === 'dumbbell-hammer-curl')!;

    const flyAndCurlSessionLog: WorkoutLog = {
      id: 'log-prod-fly-and-curls',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '가슴·팔 보조 세션',
      notes: '',
      exercises: [
        {
          exerciseId: defChestFly.id,
          exerciseName: defChestFly.name,
          category: defChestFly.category,
          sets: [{ id: 'fc1', weight: 45, reps: 12, isWarmup: false }],
        },
        {
          exerciseId: defBicepsCurl.id,
          exerciseName: defBicepsCurl.name,
          category: defBicepsCurl.category,
          sets: [{ id: 'fc2', weight: 30, reps: 10, isWarmup: false }],
        },
        {
          exerciseId: defHammerCurl.id,
          exerciseName: defHammerCurl.name,
          category: defHammerCurl.category,
          sets: [{ id: 'fc3', weight: 12, reps: 12, isWarmup: false }],
        },
      ],
    };

    const rawBefore = JSON.stringify(flyAndCurlSessionLog);
    const prod = evaluateVNextProduction([flyAndCurlSessionLog], evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint([flyAndCurlSessionLog], baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(flyAndCurlSessionLog) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 3 &&
      muscle.provenanceSummary.distinctInterpretableLogCount === 1 &&
      muscle.provenanceSummary.uninterpretedExerciseCount === 0 &&
      muscle.regionMap['pectoralis-major'].status === '최근 부하' &&
      muscle.regionMap['pectoralis-major'].evidence.length === 1 &&
      muscle.regionMap['pectoralis-major'].evidence[0]?.role === 'primary-target' &&
      muscle.regionMap['pectoralis-major'].evidence[0]?.sourceExerciseId === 'chest-fly' &&
      muscle.regionMap['pectoralis-major'].evidence[0]?.canonicalExerciseId === 'chest_fly' &&
      muscle.regionMap['biceps-elbow-flexors'].status === '최근 부하' &&
      muscle.regionMap['biceps-elbow-flexors'].evidence.length === 2 &&
      muscle.regionMap['biceps-elbow-flexors'].evidence.every((e) => e.role === 'primary-target') &&
      muscle.regionMap['biceps-elbow-flexors'].evidence.some(
        (e) => e.sourceExerciseId === 'biceps-curl' && e.canonicalExerciseId === 'biceps_curl'
      ) &&
      muscle.regionMap['biceps-elbow-flexors'].evidence.some(
        (e) =>
          e.sourceExerciseId === 'dumbbell-hammer-curl' &&
          e.canonicalExerciseId === 'dumbbell_hammer_curl'
      ) &&
      muscle.regions
        .filter((r) => r.regionId !== 'pectoralis-major' && r.regionId !== 'biceps-elbow-flexors')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W11: evaluateVNextProduction maps Chest Fly (1 pec) and Biceps Curl + Hammer Curl (2 elbow flexors) with zero recommendation or bodyLoad drift',
      ok,
      `interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, logs=${muscle?.provenanceSummary.distinctInterpretableLogCount}, pec=${muscle?.regionMap['pectoralis-major'].evidence.length}, elbowFlexors=${muscle?.regionMap['biceps-elbow-flexors'].evidence.length}, mainLift=${prod.presentation.mainLift}`
    );
  }

  // =========================================================================
  // W12: Pull-Up and Lat Pulldown recorded once each aggregate 2 latissimus-dorsi
  //      records in evaluateVNextProduction with zero recommendation/bodyLoad drift
  // =========================================================================
  {
    const defPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'pull-up')!;
    const defLatPulldown = DEFAULT_EXERCISES.find((e) => e.id === 'lat-pulldown')!;

    const verticalPullLogs: WorkoutLog[] = [
      {
        id: 'log-prod-pull-up',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        routineName: '등 수직 당기기 1',
        notes: '',
        exercises: [
          {
            exerciseId: defPullUp.id,
            exerciseName: defPullUp.name,
            category: defPullUp.category,
            sets: [{ id: 'vp1', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-prod-lat-pulldown',
        date: '2026-08-19',
        startTime: '18:20',
        routineName: '등 수직 당기기 2',
        notes: '',
        exercises: [
          {
            exerciseId: defLatPulldown.id,
            exerciseName: defLatPulldown.name,
            category: defLatPulldown.category,
            sets: [{ id: 'vp2', weight: 55, reps: 10, isWarmup: false }],
          },
        ],
      },
    ];

    const rawBefore = JSON.stringify(verticalPullLogs);
    const prod = evaluateVNextProduction(verticalPullLogs, evalOptions);
    const muscle = prod.presentation.muscleDisplayEvidence;

    const baselinePoint: HistoricalEvaluationPoint = Object.freeze({
      pointId: `prod-eval-${evalOptions.evaluationInstant}`,
      kind: 'pre-session',
      evaluationInstant: evalOptions.evaluationInstant,
      evaluationCalendarDate: evalOptions.calendarDate,
      evaluationLocalTime: '12:00:00',
      evaluationTimezone: evalOptions.timezone,
      hasChronologyUncertainty: false,
    });
    const baselineReplay = evaluateSingleHistoricalPoint(verticalPullLogs, baselinePoint);
    const baselineBodyLoad = mapBodyLoadFromReplayResult(baselineReplay);

    const ok =
      JSON.stringify(verticalPullLogs) === rawBefore &&
      muscle !== undefined &&
      muscle.provenanceSummary.interpretableExerciseCount === 2 &&
      muscle.provenanceSummary.distinctInterpretableLogCount === 2 &&
      muscle.provenanceSummary.uninterpretedExerciseCount === 0 &&
      muscle.regionMap['latissimus-dorsi'].status === '최근 부하' &&
      muscle.regionMap['latissimus-dorsi'].evidence.length === 2 &&
      muscle.regionMap['latissimus-dorsi'].evidence.every((e) => e.role === 'primary-target') &&
      muscle.regionMap['latissimus-dorsi'].evidence.some(
        (e) => e.sourceExerciseId === 'pull-up' && e.canonicalExerciseId === 'pull_up'
      ) &&
      muscle.regionMap['latissimus-dorsi'].evidence.some(
        (e) => e.sourceExerciseId === 'lat-pulldown' && e.canonicalExerciseId === 'lat_pulldown'
      ) &&
      muscle.regions
        .filter((r) => r.regionId !== 'latissimus-dorsi')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      JSON.stringify(prod.decision) === JSON.stringify(baselineReplay.todayDecision) &&
      JSON.stringify(prod.presentation.bodyLoad) === JSON.stringify(baselineBodyLoad);

    assert(
      'W12: evaluateVNextProduction aggregates 2 latissimus-dorsi records for Pull-Up + Lat Pulldown with zero recommendation or bodyLoad drift',
      ok,
      `interpretable=${muscle?.provenanceSummary.interpretableExerciseCount}, logs=${muscle?.provenanceSummary.distinctInterpretableLogCount}, lats=${muscle?.regionMap['latissimus-dorsi'].evidence.length}, mainLift=${prod.presentation.mainLift}`
    );
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

// Standalone execution support
if (
  typeof process !== 'undefined' &&
  process.argv &&
  process.argv[1]?.includes('muscleDisplayProductionWiring.test')
) {
  console.log('===========================================================');
  console.log('RUNNING MUSCLE DISPLAY PRODUCTION WIRING INTEGRATION TESTS');
  console.log('===========================================================');
  const { allPassed, results } = runMuscleDisplayProductionWiringTestSuite();
  for (const r of results) {
    console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.name}: ${r.details}`);
  }
  console.log(
    `\nAll Muscle Display Production Wiring Tests Passed: ${allPassed} (${results.filter((r) => r.passed).length}/${results.length})`
  );
  if (!allPassed) {
    process.exit(1);
  }
}
