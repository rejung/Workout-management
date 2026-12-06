/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { storage } from './storage';
import { getLocalDateString } from '../utils/dateUtils';
import { RecommendationResult } from '../utils/workoutEngine';

export const DEFERRED_WORKOUT_PLAN_KEY = 'wms_deferred_workout_plan';

export interface DeferredWorkoutTarget {
  readonly exerciseId: string;
  readonly liftName: string;
  readonly routineId: string;
}

export interface DeferredWorkoutPlan {
  readonly exerciseId: string;
  readonly liftName: string;
  readonly routineId: string;
  readonly deferredOnDate: string; // YYYY-MM-DD (app KST calendar date)
  readonly plannedForDate: string; // YYYY-MM-DD (deferredOnDate + 1 calendar day)
}

export type DeferredPlanViewState =
  | { readonly status: 'none'; readonly plan: null }
  | { readonly status: 'deferred-today'; readonly plan: DeferredWorkoutPlan }
  | { readonly status: 'planned-today'; readonly plan: DeferredWorkoutPlan };

export type StartWorkoutHandler = (
  routineId: string
) => boolean | void | Promise<boolean | void>;

const LIFT_TARGET_MAP: Readonly<Record<string, DeferredWorkoutTarget>> = Object.freeze({
  '벤치프레스': Object.freeze({
    exerciseId: 'bench-press',
    liftName: '벤치프레스',
    routineId: 'routine-bench-press',
  }),
  bench_press: Object.freeze({
    exerciseId: 'bench-press',
    liftName: '벤치프레스',
    routineId: 'routine-bench-press',
  }),
  'bench-press': Object.freeze({
    exerciseId: 'bench-press',
    liftName: '벤치프레스',
    routineId: 'routine-bench-press',
  }),
  OHP: Object.freeze({
    exerciseId: 'overhead-press',
    liftName: 'OHP',
    routineId: 'routine-ohp',
  }),
  '오버헤드 프레스': Object.freeze({
    exerciseId: 'overhead-press',
    liftName: 'OHP',
    routineId: 'routine-ohp',
  }),
  overhead_press: Object.freeze({
    exerciseId: 'overhead-press',
    liftName: 'OHP',
    routineId: 'routine-ohp',
  }),
  'overhead-press': Object.freeze({
    exerciseId: 'overhead-press',
    liftName: 'OHP',
    routineId: 'routine-ohp',
  }),
  '데드리프트': Object.freeze({
    exerciseId: 'deadlift',
    liftName: '데드리프트',
    routineId: 'routine-deadlift',
  }),
  deadlift: Object.freeze({
    exerciseId: 'deadlift',
    liftName: '데드리프트',
    routineId: 'routine-deadlift',
  }),
  '스쿼트': Object.freeze({
    exerciseId: 'squat',
    liftName: '스쿼트',
    routineId: 'routine-squat',
  }),
  squat: Object.freeze({
    exerciseId: 'squat',
    liftName: '스쿼트',
    routineId: 'routine-squat',
  }),
  '바벨 로우': Object.freeze({
    exerciseId: 'barbell-row',
    liftName: '바벨 로우',
    routineId: 'routine-barbell-row',
  }),
  '바벨로우': Object.freeze({
    exerciseId: 'barbell-row',
    liftName: '바벨 로우',
    routineId: 'routine-barbell-row',
  }),
  barbell_row: Object.freeze({
    exerciseId: 'barbell-row',
    liftName: '바벨 로우',
    routineId: 'routine-barbell-row',
  }),
  'barbell-row': Object.freeze({
    exerciseId: 'barbell-row',
    liftName: '바벨 로우',
    routineId: 'routine-barbell-row',
  }),
  '러닝': Object.freeze({
    exerciseId: 'treadmill',
    liftName: '러닝',
    routineId: 'routine-cardio',
  }),
  '유산소': Object.freeze({
    exerciseId: 'treadmill',
    liftName: '러닝',
    routineId: 'routine-cardio',
  }),
  running: Object.freeze({
    exerciseId: 'treadmill',
    liftName: '러닝',
    routineId: 'routine-cardio',
  }),
  treadmill: Object.freeze({
    exerciseId: 'treadmill',
    liftName: '러닝',
    routineId: 'routine-cardio',
  }),
});

/**
 * Pure calendar-day addition in YYYY-MM-DD format (UTC-based to avoid local timezone/DST shifts).
 */
export function addCalendarDays(dateStr: string, days: number): string {
  const clean = dateStr.trim().replace(/\./g, '-').replace(/\s+/g, '');
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [y, m, d] = parts;
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const ny = utc.getUTCFullYear();
  const nm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(utc.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidDeferredPlan(value: unknown): value is DeferredWorkoutPlan {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.exerciseId === 'string' &&
    candidate.exerciseId.trim().length > 0 &&
    typeof candidate.liftName === 'string' &&
    candidate.liftName.trim().length > 0 &&
    typeof candidate.routineId === 'string' &&
    isValidIsoDate(candidate.deferredOnDate) &&
    isValidIsoDate(candidate.plannedForDate)
  );
}

/**
 * Resolves the concrete workout target currently presented on the Today's Recommendation card.
 * Returns null for Rest recommendations or empty lift names.
 */
export function resolveRecommendationWorkoutTarget(
  recommendation?: RecommendationResult
): DeferredWorkoutTarget | null {
  if (!recommendation) return null;
  const rawMainLift = typeof recommendation.mainLift === 'string' ? recommendation.mainLift.trim() : '';
  if (!rawMainLift || rawMainLift === '휴식') {
    return null;
  }

  // 1. Direct match by displayed lift name
  if (LIFT_TARGET_MAP[rawMainLift]) {
    return LIFT_TARGET_MAP[rawMainLift];
  }

  // 2. Match via VNext primary candidate ID if present
  const primaryId = recommendation.vnextDecision?.primaryCandidate?.candidateExerciseId;
  if (primaryId && LIFT_TARGET_MAP[primaryId]) {
    return LIFT_TARGET_MAP[primaryId];
  }

  // 3. Fallback for tied or custom non-rest mainLift string
  const firstSegment = rawMainLift.split('/')[0]?.trim();
  if (firstSegment && LIFT_TARGET_MAP[firstSegment]) {
    return Object.freeze({
      exerciseId: LIFT_TARGET_MAP[firstSegment].exerciseId,
      liftName: rawMainLift,
      routineId: LIFT_TARGET_MAP[firstSegment].routineId,
    });
  }

  return Object.freeze({
    exerciseId: rawMainLift,
    liftName: rawMainLift,
    routineId: '',
  });
}

/**
 * Pure state resolver comparing a stored plan against the current app date (YYYY-MM-DD).
 * - deferredOnDate === todayDate: deferred today (scheduled for tomorrow)
 * - plannedForDate === todayDate: planned for today (deferred yesterday)
 * - otherwise (expired or out-of-range): excluded ('none')
 */
export function resolveDeferredPlanViewState(
  plan: DeferredWorkoutPlan | null,
  todayDate: string = getLocalDateString()
): DeferredPlanViewState {
  if (!plan || !isValidDeferredPlan(plan) || !isValidIsoDate(todayDate)) {
    return Object.freeze({ status: 'none', plan: null });
  }

  if (todayDate === plan.deferredOnDate && plan.plannedForDate > plan.deferredOnDate) {
    return Object.freeze({ status: 'deferred-today', plan });
  }

  if (todayDate === plan.plannedForDate) {
    return Object.freeze({ status: 'planned-today', plan });
  }

  // Past plannedForDate (expired) or clock moved earlier than deferredOnDate
  return Object.freeze({ status: 'none', plan: null });
}

export const deferredWorkoutPlanRepository = {
  getRawPlan(): DeferredWorkoutPlan | null {
    const raw = storage.getItem<unknown>(DEFERRED_WORKOUT_PLAN_KEY);
    if (!isValidDeferredPlan(raw)) {
      return null;
    }
    return Object.freeze({
      exerciseId: raw.exerciseId,
      liftName: raw.liftName,
      routineId: raw.routineId,
      deferredOnDate: raw.deferredOnDate,
      plannedForDate: raw.plannedForDate,
    });
  },

  getPlanState(todayDate: string = getLocalDateString()): DeferredPlanViewState {
    const raw = this.getRawPlan();
    return resolveDeferredPlanViewState(raw, todayDate);
  },

  /**
   * Saves a separate user plan for tomorrow (todayDate + 1 calendar day).
   * Idempotent on the same calendar date: repeated clicks on the same day
   * never duplicate plans or push plannedForDate further out.
   * Never creates or modifies workout logs.
   */
  deferRecommendationToTomorrow(
    recommendation: RecommendationResult,
    todayDate: string = getLocalDateString()
  ): DeferredPlanViewState {
    const target = resolveRecommendationWorkoutTarget(recommendation);
    if (!target || !isValidIsoDate(todayDate)) {
      return this.getPlanState(todayDate);
    }

    const existing = this.getRawPlan();
    if (existing && existing.deferredOnDate === todayDate) {
      return resolveDeferredPlanViewState(existing, todayDate);
    }

    const nextPlan: DeferredWorkoutPlan = Object.freeze({
      exerciseId: target.exerciseId,
      liftName: target.liftName,
      routineId: target.routineId,
      deferredOnDate: todayDate,
      plannedForDate: addCalendarDays(todayDate, 1),
    });

    storage.setItem<DeferredWorkoutPlan>(DEFERRED_WORKOUT_PLAN_KEY, nextPlan);
    return resolveDeferredPlanViewState(nextPlan, todayDate);
  },

  clearPlan(): void {
    storage.removeItem(DEFERRED_WORKOUT_PLAN_KEY);
  },

  pruneExpired(todayDate: string = getLocalDateString()): void {
    const raw = this.getRawPlan();
    if (!raw) return;
    if (isValidIsoDate(todayDate) && todayDate > raw.plannedForDate) {
      this.clearPlan();
    }
  },
};

export function getActiveDeferredPlan(
  planState: DeferredPlanViewState
): DeferredWorkoutPlan | null {
  return planState.status === 'deferred-today' || planState.status === 'planned-today'
    ? planState.plan
    : null;
}

export function getStartWorkoutButtonLabel(planState: DeferredPlanViewState): string {
  const activePlan = getActiveDeferredPlan(planState);
  return activePlan ? `${activePlan.liftName} 시작` : '운동 시작';
}

export interface ExecuteStartWithPlanOptions {
  readonly recommendation: RecommendationResult;
  readonly planState: DeferredPlanViewState;
  readonly onStartWorkout?: StartWorkoutHandler;
  readonly onPlanCleared?: () => void;
}

/**
 * Runs the existing workout-start flow respecting existing start conditions (!isRest).
 * - If an active deferred plan exists ('deferred-today' or 'planned-today'), opens that exact planned workout.
 * - Clears the deferred plan ONLY when the start request completes normally (neither returns false nor throws/rejects).
 * - Keeps the plan intact when start is blocked, cancelled, or fails.
 */
export function executeRecommendedWorkoutStart({
  recommendation,
  planState,
  onStartWorkout,
  onPlanCleared,
}: ExecuteStartWithPlanOptions): boolean | Promise<boolean> {
  const isRest = recommendation.mainLift === '휴식' || !recommendation.mainLift;
  if (isRest || !onStartWorkout) {
    return false;
  }

  const activePlan = getActiveDeferredPlan(planState);
  const routineId = activePlan
    ? activePlan.routineId
    : (resolveRecommendationWorkoutTarget(recommendation)?.routineId ?? '');

  const clearIfActive = () => {
    if (activePlan) {
      deferredWorkoutPlanRepository.clearPlan();
      onPlanCleared?.();
    }
  };

  try {
    const result = onStartWorkout(routineId);

    if (result && typeof (result as Promise<unknown>).then === 'function') {
      return (result as Promise<boolean | void>)
        .then((resolved) => {
          if (resolved === false) {
            return false;
          }
          clearIfActive();
          return true;
        })
        .catch(() => false);
    }

    if (result === false) {
      return false;
    }

    clearIfActive();
    return true;
  } catch {
    return false;
  }
}
