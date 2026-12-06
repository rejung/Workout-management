/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useId, useEffect } from 'react';
import { Compass, ChevronRight, ChevronDown, ChevronUp, Sparkles, CalendarClock } from 'lucide-react';
import { RecommendationResult } from '../../utils/workoutEngine';
import { formatNextRecommendationDate, getLocalDateString } from '../../utils/dateUtils';
import {
  deferredWorkoutPlanRepository,
  resolveDeferredPlanViewState,
  executeRecommendedWorkoutStart,
  getStartWorkoutButtonLabel,
  DeferredPlanViewState,
  DeferredWorkoutPlan,
  StartWorkoutHandler,
} from '../../storage/deferredWorkoutPlanRepository';
import { motion, AnimatePresence } from 'motion/react';
import { BodyLoadMap } from './BodyLoadMap';
import { MuscleDisplayEvidenceList } from './MuscleDisplayEvidenceList';

interface RecommendedWorkoutCardProps {
  nextRecommendation?: RecommendationResult;
  onStartWorkout?: StartWorkoutHandler;
  defaultExpanded?: boolean;
  currentDate?: string;
  deferredPlanState?: DeferredPlanViewState;
  onDeferToTomorrow?: (plan: DeferredWorkoutPlan | null) => void;
}

export function RecommendedWorkoutCard({ 
  nextRecommendation: propNextRecommendation,
  onStartWorkout,
  defaultExpanded = false,
  currentDate,
  deferredPlanState: propDeferredPlanState,
  onDeferToTomorrow,
}: RecommendedWorkoutCardProps) {
  const defaultRecommendation: RecommendationResult = {
    mainLift: '휴식',
    reasons: ['✓ 마지막 훈련 완료', '✓ 피로도 보통'],
    representativeExercises: ['산책', '스트레칭'],
    date: '2026. 07. 04'
  };

  const recommendation = propNextRecommendation || defaultRecommendation;
  const isRest = recommendation.mainLift === '휴식' || !recommendation.mainLift;

  // App KST calendar date (supports explicit date override for deterministic tests)
  const [liveDate, setLiveDate] = useState<string>(() => currentDate || getLocalDateString());
  const todayDate = currentDate || liveDate;

  // Separate user deferred-plan state restored from app storage
  const [storedPlan, setStoredPlan] = useState<DeferredWorkoutPlan | null>(() =>
    deferredWorkoutPlanRepository.getRawPlan()
  );

  useEffect(() => {
    if (propDeferredPlanState !== undefined) return;
    const syncFromStorage = () => {
      if (!currentDate) {
        setLiveDate(getLocalDateString());
      }
      setStoredPlan(deferredWorkoutPlanRepository.getRawPlan());
    };
    syncFromStorage();

    if (typeof window === 'undefined') return;
    window.addEventListener('focus', syncFromStorage);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromStorage();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', syncFromStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentDate, propDeferredPlanState]);

  const planState: DeferredPlanViewState =
    propDeferredPlanState !== undefined
      ? propDeferredPlanState
      : resolveDeferredPlanViewState(storedPlan, todayDate);

  const isDeferredToday = planState.status === 'deferred-today';
  const isPlannedToday = planState.status === 'planned-today';
  const startButtonLabel = getStartWorkoutButtonLabel(planState);

  // Accordion state
  const [showReasons, setShowReasons] = useState(defaultExpanded);

  const handleDeferToTomorrow = () => {
    if (isRest || isDeferredToday) return;
    const nextState = deferredWorkoutPlanRepository.deferRecommendationToTomorrow(
      recommendation,
      todayDate
    );
    setStoredPlan(nextState.plan);
    onDeferToTomorrow?.(nextState.plan);
  };

  const handleStart = () => {
    executeRecommendedWorkoutStart({
      recommendation,
      planState,
      onStartWorkout,
      onPlanCleared: () => {
        setStoredPlan(null);
      },
    });
  };

  // Core execution details (실행 정보)
  const nextUp = recommendation.executionInfo?.nextUp;
  const rawNextTiming = recommendation.executionInfo?.nextTiming;

  const nextRecommendationDisplay = (() => {
    if (!recommendation.executionInfo) return undefined;
    if (rawNextTiming) {
      return rawNextTiming;
    }
    if (typeof recommendation.executionInfo.recoveryDays === 'number') {
      return formatNextRecommendationDate(
        recommendation.executionInfo.lastWorkoutDate || recommendation.date,
        recommendation.executionInfo.recoveryDays
      );
    }
    return undefined;
  })();

  const hasExecutionDetails = Boolean(nextUp && nextRecommendationDisplay);

  const actionTags = recommendation.representativeExercises || (isRest ? ['충분한 수면', '가벼운 산책', '동적 스트레칭', '수분 섭취'] : ['주동근', '코어']);

  // Unique id for accessibility linking
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const accordionContentId = `rec-accordion-${safeId}`;
  const accordionButtonId = `${accordionContentId}-btn`;

  // Reasons are only visible for workout recommendations (Train state), hidden for Rest
  const hasVisibleReasons = !isRest && Boolean(recommendation.reasons && recommendation.reasons.length > 0);
  const hasBodyLoad = Boolean(recommendation.bodyLoad);
  const hasMuscleDisplayEvidence = Boolean(recommendation.muscleDisplayEvidence);

  // Accordion should only render if there is actually visible content (visible reasons, bodyLoad, or muscleDisplayEvidence)
  const shouldShowAccordion = hasVisibleReasons || hasBodyLoad || hasMuscleDisplayEvidence;

  // Accordion Renderers
  const renderReasonsAccordion = () => {
    if (!shouldShowAccordion) return null;

    return (
      <div className="space-y-3">
        <button
          id={accordionButtonId}
          type="button"
          aria-expanded={showReasons}
          aria-controls={accordionContentId}
          onClick={() => setShowReasons((prev) => !prev)}
          className="w-full flex items-center justify-between py-2.5 px-3.5 bg-slate-950/40 hover:bg-slate-950/70 border border-slate-800/80 rounded-xl text-xs text-slate-400 hover:text-white transition-all cursor-pointer font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>추천 근거 · 신체 부하 보기</span>
          </div>
          {showReasons ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        <div
          id={accordionContentId}
          role="region"
          aria-labelledby={accordionButtonId}
          aria-hidden={!showReasons}
          inert={!showReasons ? true : undefined}
        >
          <AnimatePresence>
            {showReasons && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3 sm:p-3.5 space-y-4">
                  {/* ① 신체 부하 맵 시각화 (근육 근거가 있으면 13개 근육 그림, 없으면 기존 7영역 그림) */}
                  {(hasBodyLoad || hasMuscleDisplayEvidence) && (
                    <BodyLoadMap
                      bodyLoad={recommendation.bodyLoad}
                      muscleDisplayEvidence={recommendation.muscleDisplayEvidence}
                      idPrefix={accordionContentId}
                    />
                  )}

                  {/* ② 근육별 기록 근거 (표시 전용) */}
                  {hasMuscleDisplayEvidence && (
                    <div className="pt-3 border-t border-slate-800/60">
                      <MuscleDisplayEvidenceList
                        muscleDisplayEvidence={recommendation.muscleDisplayEvidence}
                        idPrefix={`${accordionContentId}-muscle`}
                      />
                    </div>
                  )}

                  {/* ③ 분석 기반 추천 사유: 운동 추천일 때만 표시 (!isRest) */}
                  {hasVisibleReasons && (
                    <div className={`space-y-2 ${hasBodyLoad || hasMuscleDisplayEvidence ? 'pt-3 border-t border-slate-800/60' : ''}`}>
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                        분석 기반 추천 사유
                      </span>
                      <div className="space-y-1.5">
                        {recommendation.reasons?.map((reason, idx) => (
                          <div key={idx} className="text-xs text-slate-300 flex items-start gap-2 font-medium">
                            <span className="text-emerald-400 font-bold shrink-0 mt-0.5">•</span>
                            <span>{reason.replace(/^✓\s*/, '')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  };

  // Top candidates filtering: Only preferred or viable statusType, never defaulting missing statusType
  const rawCandidates = recommendation.topCandidates;
  const viableCandidates = Array.isArray(rawCandidates)
    ? rawCandidates.filter(
        (candidate) => candidate.statusType === 'preferred' || candidate.statusType === 'viable'
      )
    : undefined;

  const renderViableCandidatesSection = () => {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
          <Compass className="w-3.5 h-3.5 text-emerald-400" />
          <span>수행 가능한 훈련</span>
        </div>

        {!Array.isArray(rawCandidates) ? (
          <div className="bg-slate-950/40 border border-slate-850/60 rounded-xl p-3 text-xs text-slate-400 font-medium">
            후보 정보를 확인할 수 없습니다
          </div>
        ) : viableCandidates && viableCandidates.length === 0 ? (
          <div className="bg-slate-950/40 border border-slate-850/60 rounded-xl p-3 text-xs text-slate-400 font-medium">
            현재 수행 가능한 후보가 없습니다
          </div>
        ) : (
          <div className="space-y-1.5">
            {viableCandidates?.map((candidate) => {
              const isOptimal = Boolean(candidate.isCurrent);
              return (
                <div 
                  key={candidate.lift} 
                  className={`p-3 rounded-xl border transition-all duration-200 ${
                    isOptimal 
                      ? 'bg-emerald-950/15 border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.06)]' 
                      : 'bg-slate-950/40 border-slate-850/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-black ${isOptimal ? 'text-emerald-400' : 'text-slate-200'}`}>
                        {candidate.lift}
                      </span>
                      {isOptimal ? (
                        <span className="text-[9px] border px-1.5 py-0.5 rounded-md font-bold tracking-tight bg-emerald-500/15 text-emerald-400 border-emerald-500/35">
                          최적 추천
                        </span>
                      ) : (
                        <span className="text-[9px] border px-1.5 py-0.5 rounded-md font-bold tracking-tight bg-indigo-500/15 text-indigo-300 border-indigo-500/30">
                          {candidate.statusLabel || '수행 가능'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <motion.div 
      id="next-workout-card" 
      whileHover={{ y: -3, boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.2), 0 8px 10px -6px rgb(0 0 0 / 0.2)' }}
      transition={{ duration: 0.15 }}
      className="relative bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 lg:p-7 shadow-lg flex flex-col justify-between transition-all duration-300 hover:border-emerald-500/10"
    >
      <div className="space-y-6">
        {/* Top Header Label */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">🏋️ 오늘의 추천</span>
          </div>
          {isDeferredToday && (
            <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-md shrink-0">
              내일로 미룸
            </span>
          )}
        </div>

        {/* ① 오늘 추천 운동 / 휴식 */}
        <div>
          <span className="text-3xl sm:text-4xl font-black text-emerald-400 tracking-tight font-sans block leading-none">
            {recommendation.mainLift}
          </span>
        </div>

        {/* 사용자 미루기 계획 표시 (추천 엔진의 예상 다음 세션과 명확히 분리) */}
        {isDeferredToday && (
          <div
            data-plan-status="deferred-today"
            className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-amber-300/90 tracking-wider block">
                사용자 계획
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-amber-100 block mt-0.5">
                내일 계획 · {planState.plan.liftName}
              </span>
            </div>
            <span className="text-[10px] font-semibold text-amber-200/80 shrink-0">
              내일로 미룸
            </span>
          </div>
        )}

        {isPlannedToday && (
          <div
            data-plan-status="planned-today"
            className="bg-indigo-500/10 border border-indigo-400/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-indigo-300 tracking-wider block">
                오늘 계획 · 어제 미룬 운동
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-100 block mt-0.5">
                {planState.plan.liftName}
              </span>
            </div>
            <span className="text-[10px] font-semibold text-indigo-200/80 shrink-0">
              {isRest ? '휴식 권고 중' : '오늘 예정'}
            </span>
          </div>
        )}

        {/* Divider */}
        <div className="border-t border-slate-800/40 my-1" />

        {/* ④ 실행 정보 (예상 다음 세션, 예상 시점) */}
        {hasExecutionDetails && (
          <div className="grid grid-cols-2 gap-x-3 sm:gap-x-6 gap-y-2 text-xs py-1">
            <div className="flex flex-col justify-center">
              <span className="text-slate-500 font-bold text-[9px] uppercase tracking-wider">예상 다음 세션</span>
              <span className="font-extrabold text-slate-100 text-sm sm:text-base leading-tight mt-0.5">{nextUp}</span>
            </div>
            <div className="flex flex-col justify-center">
              <span className="text-slate-500 font-bold text-[9px] uppercase tracking-wider">예상 시점</span>
              <span className="font-extrabold text-slate-100 text-sm sm:text-base leading-tight mt-0.5">{nextRecommendationDisplay}</span>
            </div>
          </div>
        )}

        {/* 회복 가이드 (Rest 상태) vs 대표 동작 태그 (Train 상태) */}
        {isRest ? (
          actionTags.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                회복 가이드
              </span>
              <div className="flex flex-wrap gap-1.5">
                {actionTags.slice(0, 4).map((tag, idx) => (
                  <span 
                    key={idx} 
                    className="text-[10px] bg-slate-950/60 border border-slate-850/80 px-2.5 py-1 rounded-lg text-slate-400 font-medium tracking-tight"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {actionTags.slice(0, 4).map((tag, idx) => (
              <span key={idx} className="text-[10px] bg-slate-950 border border-slate-850 px-2.5 py-1 rounded-lg text-slate-400 font-bold tracking-tight">
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Section Ordering: Unified [수행 가능한 훈련 -> 추천 근거 · 신체 부하 보기] */}
        {renderViableCandidatesSection()}
        {renderReasonsAccordion()}
      </div>

      {/* 6. CTA Buttons (Postpone secondary button immediately left of Start Workout for Train state only) */}
      {!isRest && (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleDeferToTomorrow}
            disabled={isDeferredToday}
            aria-pressed={isDeferredToday}
            className={
              isDeferredToday
                ? 'flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/30 cursor-default'
                : 'flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all cursor-pointer bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 hover:border-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400'
            }
          >
            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            <span>{isDeferredToday ? '내일로 미룸' : '내일로 미루기'}</span>
          </button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleStart}
            className="flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/15 hover:shadow-indigo-600/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <span>{startButtonLabel}</span>
            <ChevronRight className="w-3.5 h-3.5 font-bold" />
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}

