/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { storage, StorageBackend } from './storage';
import { workoutRepository } from './workoutRepository';
import {
  DEFERRED_WORKOUT_PLAN_KEY,
  addCalendarDays,
  deferredWorkoutPlanRepository,
  executeRecommendedWorkoutStart,
} from './deferredWorkoutPlanRepository';
import { RecommendedWorkoutCard } from '../components/dashboard/CardioMileage';
import { RecommendationResult } from '../utils/workoutEngine';
import { evaluateVNextProduction } from '../domain/recommendationVNext/production/productionRecommendationService';
import { WorkoutLog } from '../types';

function createMemoryBackend(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
  };
}

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

async function runDeferredWorkoutPlanTests() {
  const results: TestResult[] = [];
  const assert = (name: string, condition: boolean, details: string) => {
    results.push({ name, passed: condition, details });
  };

  const backend = createMemoryBackend();
  storage.setStoreProvider(() => backend);

  const squatRec: RecommendationResult = {
    mainLift: '스쿼트',
    reasons: ['✓ 하체 회복 완료'],
    representativeExercises: ['스쿼트', '하체', '둔근', '코어'],
    date: '2026. 08. 19',
    executionInfo: {
      expectedDuration: '약 60~75분',
      workoutType: '스트렝스/유산소',
      nextUp: '바벨 로우',
      nextTiming: '내일 (8월 20일 목)',
    },
    topCandidates: [
      { lift: '스쿼트', isCurrent: true, statusType: 'preferred' },
      { lift: '바벨 로우', isCurrent: false, statusType: 'viable' },
    ],
  };

  const restRec: RecommendationResult = {
    mainLift: '휴식',
    reasons: ['✓ 회복 권장'],
    representativeExercises: ['충분한 수면', '가벼운 산책'],
    date: '2026. 08. 20',
    executionInfo: {
      expectedDuration: '휴식 및 회복',
      workoutType: '휴식',
      nextUp: '바벨 로우',
      nextTiming: '8월 21일 (금)',
    },
  };

  // =========================================================================
  // 1. Calendar arithmetic (month/year/leap boundary)
  // =========================================================================
  {
    const ok =
      addCalendarDays('2026-08-19', 1) === '2026-08-20' &&
      addCalendarDays('2026-08-31', 1) === '2026-09-01' &&
      addCalendarDays('2026-12-31', 1) === '2027-01-01' &&
      addCalendarDays('2024-02-28', 1) === '2024-02-29';
    assert('P01: Next-day calendar arithmetic handles month/year/leap boundaries', ok, '2026-08-19->20, 08-31->09-01, 12-31->01-01, 2024-02-28->29');
  }

  // =========================================================================
  // 2. Defer Squat today -> persisted in storage, survives reload, zero workout logs created
  // =========================================================================
  {
    backend.clear();
    workoutRepository.saveLogs([]);

    const state = deferredWorkoutPlanRepository.deferRecommendationToTomorrow(squatRec, '2026-08-19');
    const rawStored = backend.getItem(DEFERRED_WORKOUT_PLAN_KEY);
    // Simulate reload by re-reading cleanly from storage
    const reloadedState = deferredWorkoutPlanRepository.getPlanState('2026-08-19');
    const logsAfter = workoutRepository.getLogs();

    const ok =
      state.status === 'deferred-today' &&
      state.plan.exerciseId === 'squat' &&
      state.plan.liftName === '스쿼트' &&
      state.plan.routineId === 'routine-squat' &&
      state.plan.deferredOnDate === '2026-08-19' &&
      state.plan.plannedForDate === '2026-08-20' &&
      rawStored !== null &&
      reloadedState.status === 'deferred-today' &&
      reloadedState.plan.exerciseId === 'squat' &&
      reloadedState.plan.plannedForDate === '2026-08-20' &&
      logsAfter.length === 0;

    assert(
      'P02: Deferring Squat persists exerciseId/deferredOnDate/plannedForDate, restores after reload, and creates zero workout logs',
      ok,
      `status=${reloadedState.status}, id=${reloadedState.plan?.exerciseId}, planned=${reloadedState.plan?.plannedForDate}, logs=${logsAfter.length}`
    );
  }

  // =========================================================================
  // 3. Repeated clicks on same day do NOT duplicate or push plannedForDate further
  // =========================================================================
  {
    const benchRec: RecommendationResult = { ...squatRec, mainLift: '벤치프레스' };
    const secondClick = deferredWorkoutPlanRepository.deferRecommendationToTomorrow(squatRec, '2026-08-19');
    const thirdClick = deferredWorkoutPlanRepository.deferRecommendationToTomorrow(benchRec, '2026-08-19');

    const ok =
      secondClick.status === 'deferred-today' &&
      secondClick.plan.exerciseId === 'squat' &&
      secondClick.plan.plannedForDate === '2026-08-20' &&
      thirdClick.status === 'deferred-today' &&
      thirdClick.plan.exerciseId === 'squat' &&
      thirdClick.plan.plannedForDate === '2026-08-20';

    assert(
      'P03: Repeated defer clicks on the same day are idempotent (no duplicate plan, no further date shift)',
      ok,
      `second=${secondClick.plan?.exerciseId}@${secondClick.plan?.plannedForDate}, third=${thirdClick.plan?.exerciseId}@${thirdClick.plan?.plannedForDate}`
    );
  }

  // =========================================================================
  // 4. UI rendering: button placement (left of Start), same-day display separates
  //    '내일 계획 · 스쿼트' from engine's '예상 다음 세션' ('바벨 로우'), Start stays enabled
  // =========================================================================
  {
    const freshCardHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: squatRec,
        currentDate: '2026-08-19',
        deferredPlanState: { status: 'none', plan: null },
      })
    );
    const deferIdx = freshCardHtml.indexOf('내일로 미루기');
    const startIdx = freshCardHtml.indexOf('운동 시작');

    const deferredState = deferredWorkoutPlanRepository.getPlanState('2026-08-19');
    const deferredCardHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: squatRec,
        currentDate: '2026-08-19',
        deferredPlanState: deferredState,
      })
    );

    const restCardHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: restRec,
        currentDate: '2026-08-20',
        deferredPlanState: { status: 'none', plan: null },
      })
    );

    const ok =
      deferIdx !== -1 &&
      startIdx !== -1 &&
      deferIdx < startIdx &&
      freshCardHtml.includes('운동 시작') &&
      deferredCardHtml.includes('내일로 미룸') &&
      deferredCardHtml.includes('내일 계획 · 스쿼트') &&
      deferredCardHtml.includes('예상 다음 세션') &&
      deferredCardHtml.includes('바벨 로우') &&
      deferredCardHtml.includes('스쿼트 시작') &&
      !deferredCardHtml.includes('>운동 시작<') &&
      !restCardHtml.includes('내일로 미루기') &&
      !restCardHtml.includes('운동 시작') &&
      !restCardHtml.includes('스쿼트 시작');

    assert(
      'P04: Card places [내일로 미루기] left of [운동 시작], switches CTA to [스쿼트 시작] on deferred day, separates "내일 계획 · 스쿼트" from "예상 다음 세션 (바벨 로우)", and hides CTAs on Rest',
      ok,
      `deferIdx=${deferIdx}, startIdx=${startIdx}, hasSquatStart=${deferredCardHtml.includes('스쿼트 시작')}`
    );
  }

  // =========================================================================
  // 5. Same-day start cancelled/failed preserves plan; successful start opens
  //    deferred Squat routine and clears tomorrow's plan
  // =========================================================================
  {
    const activeState = deferredWorkoutPlanRepository.getPlanState('2026-08-19');
    let clearedCount = 0;

    // 5a. Sync cancel (returns false) -> plan preserved
    const cancelRes = executeRecommendedWorkoutStart({
      recommendation: squatRec,
      planState: activeState,
      onStartWorkout: () => false,
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterCancel = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    // 5b. Sync throw -> plan preserved
    const throwRes = executeRecommendedWorkoutStart({
      recommendation: squatRec,
      planState: activeState,
      onStartWorkout: () => {
        throw new Error('start failed');
      },
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterThrow = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    // 5c. Async rejection -> plan preserved
    const asyncRejectRes = await executeRecommendedWorkoutStart({
      recommendation: squatRec,
      planState: activeState,
      onStartWorkout: async () => Promise.reject(new Error('network/start aborted')),
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterAsyncReject = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    // 5d. Async cancel (resolves false) -> plan preserved
    const asyncCancelRes = await executeRecommendedWorkoutStart({
      recommendation: squatRec,
      planState: activeState,
      onStartWorkout: async () => false,
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterAsyncCancel = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    // 5e. Missing handler -> plan preserved
    const missingHandlerRes = executeRecommendedWorkoutStart({
      recommendation: squatRec,
      planState: activeState,
      onStartWorkout: undefined,
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterMissing = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    // 5f. Successful start -> opens exact deferred Squat routine ('routine-squat') and clears plan
    let startedRoutineId = '';
    const successRes = executeRecommendedWorkoutStart({
      recommendation: { ...squatRec, mainLift: '바벨 로우' }, // even if card recommendation shifted, starts the deferred Squat!
      planState: activeState,
      onStartWorkout: (routineId) => {
        startedRoutineId = routineId;
        return true;
      },
      onPlanCleared: () => {
        clearedCount++;
      },
    });
    const afterSuccess = deferredWorkoutPlanRepository.getPlanState('2026-08-19');

    const ok =
      cancelRes === false &&
      afterCancel.status === 'deferred-today' &&
      throwRes === false &&
      afterThrow.status === 'deferred-today' &&
      asyncRejectRes === false &&
      afterAsyncReject.status === 'deferred-today' &&
      asyncCancelRes === false &&
      afterAsyncCancel.status === 'deferred-today' &&
      missingHandlerRes === false &&
      afterMissing.status === 'deferred-today' &&
      successRes === true &&
      startedRoutineId === 'routine-squat' &&
      clearedCount === 1 &&
      afterSuccess.status === 'none';

    assert(
      'P05: Cancelled/failed start preserves plan; successful start opens deferred routine-squat and clears plan',
      ok,
      `started=${startedRoutineId}, clearedCount=${clearedCount}, afterSuccess=${afterSuccess.status}`
    );
  }

  // =========================================================================
  // 6. Date transition: Day T+1 shows '오늘 계획 · 어제 미룬 운동', obeys start
  //    conditions (Rest blocks start; Train clears on start), Day T+2 excludes expired plan
  // =========================================================================
  {
    backend.clear();
    deferredWorkoutPlanRepository.deferRecommendationToTomorrow(squatRec, '2026-08-19');

    // Next day (2026-08-20)
    const nextDayState = deferredWorkoutPlanRepository.getPlanState('2026-08-20');
    const nextDayHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: { ...squatRec, mainLift: '바벨 로우' },
        currentDate: '2026-08-20',
        deferredPlanState: nextDayState,
      })
    );

    // Next day with Rest recommendation: existing start condition hides button & blocks start
    const nextDayRestHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: restRec,
        currentDate: '2026-08-20',
        deferredPlanState: nextDayState,
      })
    );
    let restStartCalled = false;
    const restStartRes = executeRecommendedWorkoutStart({
      recommendation: restRec,
      planState: nextDayState,
      onStartWorkout: () => {
        restStartCalled = true;
        return true;
      },
    });
    const afterRestAttempt = deferredWorkoutPlanRepository.getPlanState('2026-08-20');

    // Day after plannedForDate (2026-08-21) -> expired, excluded from active plan, button returns to '운동 시작'
    const expiredState = deferredWorkoutPlanRepository.getPlanState('2026-08-21');
    const expiredCardHtml = renderToStaticMarkup(
      React.createElement(RecommendedWorkoutCard, {
        nextRecommendation: squatRec,
        currentDate: '2026-08-21',
        deferredPlanState: expiredState,
      })
    );

    // Next day normal start when today's rec is 바벨 로우 & stored plan is 스쿼트 -> displays [스쿼트 시작] & passes routine-squat
    let nextDayStartedRoutine = '';
    const nextDayStartRes = executeRecommendedWorkoutStart({
      recommendation: { ...squatRec, mainLift: '바벨 로우' },
      planState: nextDayState,
      onStartWorkout: (routineId) => {
        nextDayStartedRoutine = routineId;
        return true;
      },
    });
    const afterNextDayStart = deferredWorkoutPlanRepository.getPlanState('2026-08-20');

    const ok =
      nextDayState.status === 'planned-today' &&
      nextDayState.plan.liftName === '스쿼트' &&
      nextDayHtml.includes('오늘 계획 · 어제 미룬 운동') &&
      nextDayHtml.includes('스쿼트') &&
      nextDayHtml.includes('스쿼트 시작') &&
      !nextDayHtml.includes('>운동 시작<') &&
      !nextDayHtml.includes('바벨 로우 시작') &&
      !nextDayRestHtml.includes('스쿼트 시작') &&
      !nextDayRestHtml.includes('운동 시작') &&
      restStartRes === false &&
      !restStartCalled &&
      afterRestAttempt.status === 'planned-today' &&
      expiredState.status === 'none' &&
      !expiredCardHtml.includes('오늘 계획 · 어제 미룬 운동') &&
      !expiredCardHtml.includes('내일 계획 ·') &&
      expiredCardHtml.includes('운동 시작') &&
      !expiredCardHtml.includes('스쿼트 시작') &&
      nextDayStartRes === true &&
      nextDayStartedRoutine === 'routine-squat' &&
      afterNextDayStart.status === 'none';

    assert(
      'P06: Date transition shows "오늘 계획 · 어제 미룬 운동" and [스쿼트 시작] when today rec is 바벨 로우, passes routine-squat, hides CTA on Rest, and restores [운동 시작] on Day T+2',
      ok,
      `nextDay=${nextDayState.status}, hasSquatStart=${nextDayHtml.includes('스쿼트 시작')}, restBlocked=${!restStartCalled}, expired=${expiredState.status}, started=${nextDayStartedRoutine}`
    );
  }

  // =========================================================================
  // 7. Recommendation engine & workout logs invariance before/after deferring
  // =========================================================================
  {
    backend.clear();
    const sampleLogs: WorkoutLog[] = [
      {
        id: 'log-bench-sample',
        date: '2026-08-18',
        startTime: '18:00',
        routineName: '벤치프레스',
        notes: '',
        exercises: [
          {
            exerciseId: 'bench-press',
            exerciseName: '벤치프레스 (Bench Press)',
            category: 'Chest',
            sets: [{ id: 's1', weight: 80, reps: 5, isWarmup: false }],
          },
        ],
      },
    ];
    workoutRepository.saveLogs(sampleLogs);
    const evalOpts = {
      evaluationInstant: '2026-08-19T12:00:00+09:00',
      calendarDate: '2026-08-19',
      timezone: 'Asia/Seoul',
    };

    const beforeEval = evaluateVNextProduction(workoutRepository.getLogs(), evalOpts);
    deferredWorkoutPlanRepository.deferRecommendationToTomorrow(beforeEval.presentation, '2026-08-19');
    const afterEval = evaluateVNextProduction(workoutRepository.getLogs(), evalOpts);

    const ok =
      JSON.stringify(beforeEval.decision) === JSON.stringify(afterEval.decision) &&
      JSON.stringify(beforeEval.presentation) === JSON.stringify(afterEval.presentation) &&
      JSON.stringify(workoutRepository.getLogs()) === JSON.stringify(sampleLogs);

    assert(
      'P07: Deferring does not alter engine recommendations, candidates, 7-dim bodyLoad, muscle evidence, or stored workout logs',
      ok,
      `mainLift=${afterEval.presentation.mainLift}, logsCount=${workoutRepository.getLogs().length}`
    );
  }

  storage.setStoreProvider(null);

  console.log('=======================================================');
  console.log('RUNNING DEFERRED WORKOUT PLAN (POSTPONE) TEST SUITE');
  console.log('=======================================================');
  for (const r of results) {
    console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.name}: ${r.details}`);
  }
  const allPassed = results.every((r) => r.passed);
  console.log(
    `\nAll Deferred Workout Plan Tests Passed: ${allPassed} (${results.filter((r) => r.passed).length}/${results.length})`
  );
  if (!allPassed) {
    process.exit(1);
  }
}

runDeferredWorkoutPlanTests();
