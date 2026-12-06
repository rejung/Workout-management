/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Muscle Display Evidence Unit Tests (VNext Recommendation Engine - Phase 3)
 *
 * Verifies pure transformation from pre-dimension-projection exercise evidence
 * into per-muscle display evidence across all 13 canonical regions and 11 display groups.
 *
 * Fixed evaluation anchor across all cases:
 * - evaluationInstant: '2026-08-20T12:00:00+09:00'
 * - evaluationTimezone: 'Asia/Seoul'
 */

import { DEFAULT_EXERCISES } from '../../../constants';
import { WorkoutLog } from '../../../types';
import { deriveRecordedSessionStressEvidence } from '../stress/recordedStressEvidence';
import {
  CANONICAL_MUSCLE_DISPLAY_GROUPS,
  CANONICAL_MUSCLE_REGIONS,
} from '../types/exerciseMusculoskeletalProfile.types';
import { MuscleDisplaySourceExerciseEvidence } from '../types/muscleDisplayEvidence.types';
import {
  deriveMuscleDisplayEvidence,
  extractMuscleDisplaySourceExercisesFromLog,
  extractMuscleDisplaySourceExercisesFromLogs,
} from './muscleDisplayEvidence';

interface TestResult {
  readonly name: string;
  readonly passed: boolean;
  readonly details: string;
}

export function runMuscleDisplayEvidenceTestSuite(): {
  readonly allPassed: boolean;
  readonly results: readonly TestResult[];
} {
  const results: TestResult[] = [];
  function assert(name: string, condition: boolean, details: string) {
    results.push({ name, passed: condition, details });
  }

  const fixedEvalContext = Object.freeze({
    evaluationInstant: '2026-08-20T12:00:00+09:00',
    evaluationTimezone: 'Asia/Seoul',
  });

  const defBench = DEFAULT_EXERCISES.find((e) => e.id === 'bench-press')!;
  const defDeadlift = DEFAULT_EXERCISES.find((e) => e.id === 'deadlift')!;
  const defBarbellRow = DEFAULT_EXERCISES.find((e) => e.id === 'barbell-row')!;
  const defOhp = DEFAULT_EXERCISES.find((e) => e.id === 'overhead-press')!;
  const defTreadmill = DEFAULT_EXERCISES.find((e) => e.id === 'treadmill')!;
  const defRdl = DEFAULT_EXERCISES.find((e) => e.id === 'romanian-deadlift')!;
  const defInclineDbPress = DEFAULT_EXERCISES.find((e) => e.id === 'incline-dumbbell-press')!;
  const defSeatedRow = DEFAULT_EXERCISES.find((e) => e.id === 'seated-row')!;
  const defLateralRaise = DEFAULT_EXERCISES.find((e) => e.id === 'lateral-raise')!;
  const defCalfRaise = DEFAULT_EXERCISES.find((e) => e.id === 'calf-raise-simple')!;
  const defCableFly = DEFAULT_EXERCISES.find((e) => e.id === 'cable-fly')!;
  const defBicepsCurl = DEFAULT_EXERCISES.find((e) => e.id === 'biceps-curl')!;

  // =========================================================================
  // T01: Bench Press — primary-target vs synergist & shoulder head isolation
  // =========================================================================
  {
    const inputs: MuscleDisplaySourceExerciseEvidence[] = [
      {
        sourceLogId: 'log-bench-1',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        exerciseId: defBench.id, // 'bench-press'
        exerciseName: defBench.name, // '벤치프레스 (Bench Press)'
      },
    ];

    const out = deriveMuscleDisplayEvidence(inputs, fixedEvalContext);
    const pec = out.regionMap['pectoralis-major'];
    const antDelt = out.regionMap['anterior-deltoid'];
    const latDelt = out.regionMap['lateral-deltoid'];
    const postDelt = out.regionMap['posterior-deltoid'];
    const triceps = out.regionMap['triceps-brachii'];
    const shouldersGroup = out.displayGroupMap.shoulders;

    const pecOk =
      pec.status === '최근 부하' &&
      pec.evidence.length === 1 &&
      pec.evidence[0].role === 'primary-target' &&
      pec.evidence[0].sourceLogId === 'log-bench-1' &&
      pec.evidence[0].sourceExerciseId === 'bench-press' &&
      pec.evidence[0].sourceExerciseName === defBench.name &&
      pec.evidence[0].canonicalExerciseId === 'bench_press';

    const synergistsOk =
      antDelt.status === '최근 부하' &&
      antDelt.evidence.length === 1 &&
      antDelt.evidence[0].role === 'synergist' &&
      triceps.status === '최근 부하' &&
      triceps.evidence.length === 1 &&
      triceps.evidence[0].role === 'synergist';

    const shoulderIsolationOk =
      latDelt.status === '판단 정보 부족' &&
      latDelt.evidence.length === 0 &&
      postDelt.status === '판단 정보 부족' &&
      postDelt.evidence.length === 0 &&
      shouldersGroup.regions.length === 3 &&
      shouldersGroup.regions[0].status === '최근 부하' &&
      shouldersGroup.regions[1].status === '판단 정보 부족' &&
      shouldersGroup.regions[2].status === '판단 정보 부족';

    assert(
      'T01: Bench Press distinguishes primary-target (pec) vs synergist (ant-delt, triceps) without copying to lateral/posterior deltoid',
      pecOk && synergistsOk && shoulderIsolationOk,
      `pec=${pec.status}(${pec.rolesPresent.join(',')}), antDelt=${antDelt.status}(${antDelt.rolesPresent.join(',')}), latDelt=${latDelt.status}, postDelt=${postDelt.status}, triceps=${triceps.status}(${triceps.rolesPresent.join(',')})`
    );
  }

  // =========================================================================
  // T02: Deadlift — erector-spinae stabilizer provenance (not copied from axial dimension)
  // =========================================================================
  {
    const inputs: MuscleDisplaySourceExerciseEvidence[] = [
      {
        sourceLogId: 'log-dl-provenance-001',
        date: '2026-08-19',
        startTime: '20:00', // 16h ago -> immediate
        exerciseId: defDeadlift.id,
        exerciseName: defDeadlift.name,
      },
    ];

    const out = deriveMuscleDisplayEvidence(inputs, fixedEvalContext);
    const erector = out.regionMap['erector-spinae'];
    const glutes = out.regionMap.gluteals;
    const hams = out.regionMap.hamstrings;
    const quads = out.regionMap.quadriceps;
    const pec = out.regionMap['pectoralis-major'];

    const erectorOk =
      erector.status === '최근 부하' &&
      erector.evidence.length === 1 &&
      erector.evidence[0].role === 'stabilizer' &&
      erector.evidence[0].sourceLogId === 'log-dl-provenance-001' &&
      erector.evidence[0].sourceExerciseId === 'deadlift' &&
      erector.evidence[0].sourceExerciseName === defDeadlift.name &&
      erector.evidence[0].temporalState === 'immediate';

    const othersOk =
      glutes.rolesPresent.includes('primary-target') &&
      hams.rolesPresent.includes('primary-target') &&
      quads.rolesPresent.includes('synergist') &&
      pec.status === '판단 정보 부족' &&
      pec.evidence.length === 0;

    assert(
      'T02: Deadlift maps erector-spinae as stabilizer with preserved sourceLogId and exact provenance',
      erectorOk && othersOk,
      `erector=${erector.status}(role=${erector.evidence[0]?.role}, logId=${erector.evidence[0]?.sourceLogId}), glutes=${glutes.rolesPresent.join(',')}, quads=${quads.rolesPresent.join(',')}`
    );
  }

  // =========================================================================
  // T03: Running (both canonical 'running' and constants.ts 'treadmill') -> calves
  // =========================================================================
  {
    const canonicalRunOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-run-1',
          date: '2026-08-19',
          startTime: '18:00',
          exerciseId: 'running',
          exerciseName: '러닝 (Running)',
        },
      ],
      fixedEvalContext
    );

    const treadmillOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-treadmill-1',
          date: '2026-08-19',
          startTime: '18:00',
          exerciseId: defTreadmill.id, // 'treadmill'
          exerciseName: defTreadmill.name, // '트레드밀 (Treadmill)'
        },
      ],
      fixedEvalContext
    );

    const runCalves = canonicalRunOut.regionMap.calves;
    const treadCalves = treadmillOut.regionMap.calves;

    const ok =
      runCalves.status === '최근 부하' &&
      runCalves.evidence[0]?.role === 'primary-target' &&
      canonicalRunOut.regionMap.quadriceps.evidence[0]?.role === 'synergist' &&
      canonicalRunOut.regionMap['erector-spinae'].status === '판단 정보 부족' &&
      treadCalves.status === '최근 부하' &&
      treadCalves.evidence[0]?.role === 'primary-target' &&
      treadCalves.evidence[0]?.sourceExerciseId === 'treadmill' &&
      treadCalves.evidence[0]?.canonicalExerciseId === 'running';

    assert(
      'T03: Running and default treadmill ID reflect calves (primary-target) and lower-body synergists without erector-spinae leakage',
      ok,
      `runningCalves=${runCalves.status}(${runCalves.rolesPresent.join(',')}), treadmillCalves=${treadCalves.status}(src=${treadCalves.evidence[0]?.sourceExerciseId}->${treadCalves.evidence[0]?.canonicalExerciseId})`
    );
  }

  // =========================================================================
  // T04: Default IDs / bilingual names supported; variations & conflicts quarantined
  // =========================================================================
  {
    const inputs: MuscleDisplaySourceExerciseEvidence[] = [
      // Supported default ID + bilingual name
      {
        sourceLogId: 'log-row-default',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defBarbellRow.id, // 'barbell-row'
        exerciseName: defBarbellRow.name, // '바벨 로우 (Barbell Row)'
      },
      {
        sourceLogId: 'log-ohp-default',
        date: '2026-08-18',
        startTime: '10:00', // 50h -> residual
        exerciseId: defOhp.id, // 'overhead-press'
        exerciseName: defOhp.name, // '오버헤드 프레스 (Overhead Press)'
      },
      // Unconfirmed variations -> MUST be quarantined
      {
        sourceLogId: 'log-rdl',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defRdl.id, // 'romanian-deadlift'
        exerciseName: defRdl.name,
      },
      {
        sourceLogId: 'log-incline-db-press',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defInclineDbPress.id, // 'incline-dumbbell-press'
        exerciseName: defInclineDbPress.name,
      },
      {
        sourceLogId: 'log-chest-row',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: 'barbell_row(chest supported)',
        exerciseName: '바벨 로우(체스트 서포티드)',
      },
      // ID/name conflicts -> MUST be quarantined
      {
        sourceLogId: 'log-conflict-cross',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defDeadlift.id,
        exerciseName: defBarbellRow.name,
      },
      {
        sourceLogId: 'log-conflict-custom-id',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: 'custom-unmapped-row-id',
        exerciseName: defBarbellRow.name,
      },
      {
        sourceLogId: 'log-conflict-modifier',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defBarbellRow.id,
        exerciseName: '바벨 로우 (템포)',
      },
      // Unsupported exercises -> MUST be quarantined
      {
        sourceLogId: 'log-cable-fly',
        date: '2026-08-19',
        startTime: '18:00',
        exerciseId: defCableFly.id,
        exerciseName: defCableFly.name,
      },
    ];

    const out = deriveMuscleDisplayEvidence(inputs, fixedEvalContext);
    const lats = out.regionMap['latissimus-dorsi'];
    const pec = out.regionMap['pectoralis-major'];

    const mappedOk =
      out.provenanceSummary.interpretableExerciseCount === 2 &&
      lats.status === '최근 부하' &&
      lats.evidence.length === 1 &&
      lats.evidence[0].sourceLogId === 'log-row-default' &&
      lats.evidence[0].sourceExerciseId === 'barbell-row' &&
      out.regionMap['anterior-deltoid'].status === '잔여 부하' &&
      out.regionMap['anterior-deltoid'].evidence[0].sourceLogId === 'log-ohp-default';

    const quarantinedOk =
      out.provenanceSummary.uninterpretedExerciseCount === 7 &&
      out.provenanceSummary.unconfirmedVariationCount === 3 &&
      out.provenanceSummary.idNameConflictCount === 3 &&
      out.provenanceSummary.unsupportedExerciseCount === 1 &&
      // cable-fly must NOT touch pectoralis-major
      pec.status === '판단 정보 부족' &&
      pec.evidence.length === 0;

    assert(
      'T04: Default IDs/bilingual names map cleanly while variations, ID/name conflicts, and unsupported exercises are strictly quarantined',
      mappedOk && quarantinedOk,
      `Interpretable=${out.provenanceSummary.interpretableExerciseCount}, Uninterpreted=${out.provenanceSummary.uninterpretedExerciseCount} (var=${out.provenanceSummary.unconfirmedVariationCount}, conflict=${out.provenanceSummary.idNameConflictCount}, unsup=${out.provenanceSummary.unsupportedExerciseCount}), pec=${pec.status}`
    );
  }

  // =========================================================================
  // T05: Future exclusion & exact 24h / 72h temporal boundaries
  // =========================================================================
  {
    // Future records (same-day later & next day without time)
    const futureOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-future-same-day',
          date: '2026-08-20',
          startTime: '12:00:01', // 1 second in the future
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
        {
          sourceLogId: 'log-future-next-day',
          date: '2026-08-21',
          exerciseId: defDeadlift.id,
          exerciseName: defDeadlift.name,
        },
      ],
      fixedEvalContext
    );

    // 23h 59m 59s -> immediate ('최근 부하')
    const justUnder24h = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-23h59m59s',
          date: '2026-08-19',
          startTime: '12:00:01',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // Exact 24h 00m 00s -> residual ('잔여 부하')
    const exact24h = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-24h',
          date: '2026-08-19',
          startTime: '12:00:00',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // 71h 59m 59s -> residual ('잔여 부하')
    const justUnder72h = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-71h59m59s',
          date: '2026-08-17',
          startTime: '12:00:01',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // Exact 72h 00m 00s -> historical ('최근 부하 근거 없음')
    const exact72h = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-72h',
          date: '2026-08-17',
          startTime: '12:00:00',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    const ok =
      futureOut.excludedFutureExercises.length === 2 &&
      futureOut.provenanceSummary.interpretableExerciseCount === 0 &&
      futureOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      justUnder24h.regionMap['pectoralis-major'].status === '최근 부하' &&
      exact24h.regionMap['pectoralis-major'].status === '잔여 부하' &&
      justUnder72h.regionMap['pectoralis-major'].status === '잔여 부하' &&
      exact72h.regionMap['pectoralis-major'].status === '최근 부하 근거 없음';

    assert(
      'T05: Future records excluded and exact 24h/72h thresholds partition immediate / residual / historical accurately',
      ok,
      `futureExcluded=${futureOut.excludedFutureExercises.length}, <24h=${justUnder24h.regionMap['pectoralis-major'].status}, =24h=${exact24h.regionMap['pectoralis-major'].status}, <72h=${justUnder72h.regionMap['pectoralis-major'].status}, =72h=${exact72h.regionMap['pectoralis-major'].status}`
    );
  }

  // =========================================================================
  // T06: Uncertain-only, bracket-only, and confirmed + uncertain coexistence
  // =========================================================================
  {
    // 1. Same-day missing startTime only -> '판단 정보 부족' (NEVER promoted to 최근/잔여 부하)
    const uncertainOnly = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-today-notime',
          date: '2026-08-20',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // 2. Yesterday missing startTime (12h..36h crossing 24h) -> bracket -> '판단 정보 부족'
    const bracketOnly = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-yesterday-notime',
          date: '2026-08-19',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // 3. Confirmed residual (36h ago) + same-day uncertain -> preserves '잔여 부하' + uncertainty flag
    const residualPlusUncertain = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-36h',
          date: '2026-08-19',
          startTime: '00:00',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
        {
          sourceLogId: 'log-bench-today-notime',
          date: '2026-08-20',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // 4. Confirmed immediate (6h ago) + bracket (yesterday no time) -> preserves '최근 부하' + uncertainty flag
    const immediatePlusBracket = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-6h',
          date: '2026-08-20',
          startTime: '06:00',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
        {
          sourceLogId: 'log-bench-yesterday-notime',
          date: '2026-08-19',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    // 5. Confirmed historical (5d ago) + same-day uncertain -> '판단 정보 부족' (NOT '최근 부하 근거 없음')
    const historicalPlusUncertain = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-5d',
          date: '2026-08-15',
          startTime: '10:00',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
        {
          sourceLogId: 'log-bench-today-notime',
          date: '2026-08-20',
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
      ],
      fixedEvalContext
    );

    const uPec = uncertainOnly.regionMap['pectoralis-major'];
    const bPec = bracketOnly.regionMap['pectoralis-major'];
    const ruPec = residualPlusUncertain.regionMap['pectoralis-major'];
    const ibPec = immediatePlusBracket.regionMap['pectoralis-major'];
    const huPec = historicalPlusUncertain.regionMap['pectoralis-major'];

    const ok =
      uPec.status === '판단 정보 부족' &&
      uPec.uncertainty.hasUncertainty &&
      uPec.uncertainty.hasUncertainTraces &&
      uPec.uncertainEvidence.length === 1 &&
      bPec.status === '판단 정보 부족' &&
      bPec.uncertainty.hasUncertainty &&
      bPec.uncertainty.hasBracketTraces &&
      bPec.uncertainty.potentialPersistence === 'immediate' &&
      bPec.bracketEvidence[0]?.potentialPersistenceBounds?.lowerBoundState === 'residual' &&
      bPec.bracketEvidence[0]?.potentialPersistenceBounds?.upperBoundState === 'immediate' &&
      ruPec.status === '잔여 부하' &&
      ruPec.confirmedPersistence === 'residual' &&
      ruPec.uncertainty.hasUncertainty &&
      ruPec.uncertainty.hasUncertainTraces &&
      ibPec.status === '최근 부하' &&
      ibPec.confirmedPersistence === 'immediate' &&
      ibPec.uncertainty.hasUncertainty &&
      ibPec.uncertainty.hasBracketTraces &&
      huPec.status === '판단 정보 부족' &&
      huPec.confirmedPersistence === 'historical' &&
      huPec.uncertainty.hasUncertainty;

    assert(
      'T06: Uncertain/bracket-only stays 판단 정보 부족; confirmed active + uncertain preserves confirmed status with separate uncertainty metadata',
      ok,
      `uncertainOnly=${uPec.status}, bracketOnly=${bPec.status}(pot=${bPec.uncertainty.potentialPersistence}), res+unc=${ruPec.status}(unc=${ruPec.uncertainty.hasUncertainty}), imm+brk=${ibPec.status}(unc=${ibPec.uncertainty.hasUncertainty}), hist+unc=${huPec.status}(conf=${huPec.confirmedPersistence})`
    );
  }

  // =========================================================================
  // T07: Empty & unsupported-only records NEVER report zero-load/recovered; scope notice preserved
  // =========================================================================
  {
    const emptyOut = deriveMuscleDisplayEvidence([], fixedEvalContext);
    const unsupportedOnlyOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-unsup-1',
          date: '2026-08-19',
          startTime: '18:00',
          exerciseId: defCableFly.id,
          exerciseName: defCableFly.name,
        },
        {
          sourceLogId: 'log-unsup-2',
          date: '2026-08-19',
          startTime: '18:30',
          exerciseId: defRdl.id,
          exerciseName: defRdl.name,
        },
      ],
      fixedEvalContext
    );

    const historicalPlusUnsupportedOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-bench-old',
          date: '2026-08-15',
          startTime: '10:00', // 5d ago -> historical
          exerciseId: defBench.id,
          exerciseName: defBench.name,
        },
        {
          sourceLogId: 'log-cable-fly-recent',
          date: '2026-08-19',
          startTime: '20:00', // 16h ago -> unsupported
          exerciseId: defCableFly.id,
          exerciseName: defCableFly.name,
        },
      ],
      fixedEvalContext
    );

    const emptyOk =
      emptyOut.regions.every((r) => r.status === '판단 정보 부족' && r.isInsufficient) &&
      !emptyOut.hasUninterpretedExercises;

    const unsupOk =
      unsupportedOnlyOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      unsupportedOnlyOut.hasUninterpretedExercises &&
      unsupportedOnlyOut.uninterpretedExercises.length === 2;

    const scopedOk =
      historicalPlusUnsupportedOut.regionMap['pectoralis-major'].status === '최근 부하 근거 없음' &&
      historicalPlusUnsupportedOut.regionMap['lateral-deltoid'].status === '판단 정보 부족' &&
      historicalPlusUnsupportedOut.hasUninterpretedExercises &&
      historicalPlusUnsupportedOut.uninterpretedExercises.length === 1 &&
      historicalPlusUnsupportedOut.uninterpretedExercises[0].sourceExerciseId === 'cable-fly' &&
      historicalPlusUnsupportedOut.interpretationScopeNotice.includes('한정') &&
      historicalPlusUnsupportedOut.interpretationScopeNotice.includes('임의 배정하지 않고');

    assert(
      'T07: Empty and unsupported-only inputs stay 판단 정보 부족; historical-only status is scoped to interpretable records with uninterpreted notice',
      emptyOk && unsupOk && scopedOk,
      `emptyAllInsufficient=${emptyOk}, unsupAllInsufficient=${unsupOk}, scopedHistPec=${historicalPlusUnsupportedOut.regionMap['pectoralis-major'].status}, uninterpreted=${historicalPlusUnsupportedOut.uninterpretedExercises.length}`
    );
  }

  // =========================================================================
  // T08: Single record -> multiple muscles (no recounting) vs distinct same-day records preserved
  // =========================================================================
  {
    // Case A: Single Deadlift record connects to 6 muscles, provenance counts remain 1
    const singleDlOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-dl-single',
          date: '2026-08-19',
          startTime: '18:00',
          exerciseId: defDeadlift.id,
          exerciseName: defDeadlift.name,
        },
      ],
      fixedEvalContext
    );

    const connectedMuscleCount = singleDlOut.regions.filter((r) => r.evidence.length > 0).length;

    // Case B: Two separate Deadlift records on the same calendar day ('2026-08-19')
    // 09:00 -> 27h ago (residual), 19:00 -> 17h ago (immediate)
    const twoSameDayOut = deriveMuscleDisplayEvidence(
      [
        {
          sourceLogId: 'log-dl-morning',
          date: '2026-08-19',
          startTime: '09:00',
          exerciseId: defDeadlift.id,
          exerciseName: defDeadlift.name,
        },
        {
          sourceLogId: 'log-dl-evening',
          date: '2026-08-19',
          startTime: '19:00',
          exerciseId: defDeadlift.id,
          exerciseName: defDeadlift.name,
        },
      ],
      fixedEvalContext
    );

    const erectorTwo = twoSameDayOut.regionMap['erector-spinae'];

    const singleOk =
      connectedMuscleCount === 6 &&
      singleDlOut.provenanceSummary.interpretableExerciseCount === 1 &&
      singleDlOut.provenanceSummary.distinctInterpretableLogCount === 1;

    const twoSameDayOk =
      twoSameDayOut.provenanceSummary.interpretableExerciseCount === 2 &&
      twoSameDayOut.provenanceSummary.distinctInterpretableLogCount === 2 &&
      erectorTwo.evidence.length === 2 &&
      erectorTwo.immediateEvidence.length === 1 &&
      erectorTwo.immediateEvidence[0].sourceLogId === 'log-dl-evening' &&
      erectorTwo.residualEvidence.length === 1 &&
      erectorTwo.residualEvidence[0].sourceLogId === 'log-dl-morning' &&
      erectorTwo.status === '최근 부하';

    assert(
      'T08: Single record linking to 6 muscles does not recount sessions; two distinct same-day records are both preserved separately',
      singleOk && twoSameDayOk,
      `singleConnectedMuscles=${connectedMuscleCount} (interpretableCount=${singleDlOut.provenanceSummary.interpretableExerciseCount}), sameDayTwoLogs=${erectorTwo.evidence.map((e) => `${e.sourceLogId}:${e.temporalState}`).join(', ')}`
    );
  }

  // =========================================================================
  // T09: Pre-dimension RecordedSessionStressEvidence compatibility, 13/11 registry & immutability
  // =========================================================================
  {
    const rawLog: WorkoutLog = {
      id: 'log-mixed-session',
      date: '2026-08-19',
      startTime: '18:00',
      routineName: '등 혼합 세션',
      notes: '',
      exercises: [
        {
          exerciseId: defBarbellRow.id,
          exerciseName: defBarbellRow.name,
          category: defBarbellRow.category,
          sets: [{ id: 's1', reps: 8, weight: 70, isWarmup: false }],
        },
        {
          exerciseId: defInclineDbPress.id,
          exerciseName: defInclineDbPress.name,
          category: defInclineDbPress.category,
          sets: [{ id: 's2', reps: 10, weight: 24, isWarmup: false }],
        },
      ],
    };

    const recordedEvidence = deriveRecordedSessionStressEvidence(rawLog);
    const out1 = deriveMuscleDisplayEvidence(recordedEvidence.exercises, fixedEvalContext);
    const out2 = deriveMuscleDisplayEvidence(recordedEvidence.exercises, fixedEvalContext);

    const registryOk =
      out1.regions.length === CANONICAL_MUSCLE_REGIONS.length &&
      out1.regions.length === 13 &&
      out1.displayGroups.length === CANONICAL_MUSCLE_DISPLAY_GROUPS.length &&
      out1.displayGroups.length === 11 &&
      out1.regionMap['latissimus-dorsi'].status === '최근 부하' &&
      out1.regionMap['erector-spinae'].evidence[0]?.role === 'stabilizer' &&
      out1.uninterpretedExercises.length === 1 &&
      out1.uninterpretedExercises[0].sourceExerciseId === 'incline-dumbbell-press' &&
      out1.uninterpretedExercises[0].category === 'unconfirmed-variation';

    const frozenAndDeterministic =
      Object.isFrozen(out1) &&
      Object.isFrozen(out1.regions) &&
      Object.isFrozen(out1.displayGroups) &&
      Object.isFrozen(out1.regionMap) &&
      Object.isFrozen(out1.uninterpretedExercises) &&
      JSON.stringify(out1) === JSON.stringify(out2);

    assert(
      'T09: Directly consumes RecordedExerciseStressEvidence with 13 regions, 11 groups, deep immutability, and determinism',
      registryOk && frozenAndDeterministic,
      `regions=${out1.regions.length}, groups=${out1.displayGroups.length}, uninterpreted=${out1.uninterpretedExercises.length}, frozen=${Object.isFrozen(out1)}`
    );
  }

  // =========================================================================
  // T10: Mixed WorkoutLog (Bench Press + Treadmill) preserves BOTH exercises & unsupported items
  // =========================================================================
  {
    const mixedBenchAndTreadmillLog: WorkoutLog = {
      id: 'log-mixed-bench-treadmill-001',
      date: '2026-08-19',
      startTime: '18:30', // 17.5h ago -> immediate
      routineName: '가슴 + 런닝',
      notes: '',
      exercises: [
        {
          exerciseId: defBench.id, // 'bench-press'
          exerciseName: defBench.name, // '벤치프레스 (Bench Press)'
          category: defBench.category,
          sets: [{ id: 'mb1', weight: 80, reps: 5, isWarmup: false }],
        },
        {
          exerciseId: defTreadmill.id, // 'treadmill'
          exerciseName: defTreadmill.name, // '트레드밀 (Treadmill)'
          category: defTreadmill.category,
          sets: [{ id: 'mt1', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
        },
      ],
    };

    const extractedTwo = extractMuscleDisplaySourceExercisesFromLog(mixedBenchAndTreadmillLog);
    const outTwo = deriveMuscleDisplayEvidence(extractedTwo, fixedEvalContext);

    const pec = outTwo.regionMap['pectoralis-major'];
    const calves = outTwo.regionMap.calves;

    const mixedTwoOk =
      extractedTwo.length === 2 &&
      Object.isFrozen(extractedTwo) &&
      pec.status === '최근 부하' &&
      pec.evidence.length === 1 &&
      pec.evidence[0].sourceLogId === 'log-mixed-bench-treadmill-001' &&
      pec.evidence[0].sourceExerciseId === 'bench-press' &&
      pec.evidence[0].role === 'primary-target' &&
      calves.status === '최근 부하' &&
      calves.evidence.length === 1 &&
      calves.evidence[0].sourceLogId === 'log-mixed-bench-treadmill-001' &&
      calves.evidence[0].sourceExerciseId === 'treadmill' &&
      calves.evidence[0].canonicalExerciseId === 'running' &&
      calves.evidence[0].role === 'primary-target' &&
      outTwo.provenanceSummary.interpretableExerciseCount === 2 &&
      outTwo.provenanceSummary.distinctInterpretableLogCount === 1 &&
      outTwo.provenanceSummary.uninterpretedExerciseCount === 0;

    // Also verify unsupported exercise in a mixed log is forwarded & preserved as uninterpreted,
    // and an empty-exercises log with routineName='러닝' does NOT fabricate a running item.
    const mixedWithUnsupportedAndEmptyLogs: WorkoutLog[] = [
      {
        ...mixedBenchAndTreadmillLog,
        id: 'log-mixed-with-cable-fly',
        exercises: [
          ...mixedBenchAndTreadmillLog.exercises,
          {
            exerciseId: defCableFly.id,
            exerciseName: defCableFly.name,
            category: defCableFly.category,
            sets: [{ id: 'cf1', weight: 15, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-empty-running-routine',
        date: '2026-08-19',
        startTime: '19:00',
        routineName: '러닝',
        notes: '',
        exercises: [],
      },
    ];

    const extractedMulti = extractMuscleDisplaySourceExercisesFromLogs(
      mixedWithUnsupportedAndEmptyLogs
    );
    const outMulti = deriveMuscleDisplayEvidence(extractedMulti, fixedEvalContext);

    const unsupportedAndNoFabricationOk =
      extractedMulti.length === 3 &&
      outMulti.provenanceSummary.interpretableExerciseCount === 2 &&
      outMulti.provenanceSummary.distinctInterpretableLogCount === 1 &&
      outMulti.provenanceSummary.uninterpretedExerciseCount === 1 &&
      outMulti.uninterpretedExercises[0].sourceExerciseId === 'cable-fly' &&
      outMulti.uninterpretedExercises[0].category === 'unsupported';

    assert(
      'T10: Mixed WorkoutLog (Bench Press + Treadmill) preserves both pec and calves evidence (2 interpretable exercises, 1 log) and forwards unsupported items without fabricating empty running logs',
      mixedTwoOk && unsupportedAndNoFabricationOk,
      `pec=${pec.status}(${pec.evidence[0]?.sourceExerciseId}), calves=${calves.status}(${calves.evidence[0]?.sourceExerciseId}), interpretable=${outTwo.provenanceSummary.interpretableExerciseCount}, logs=${outTwo.provenanceSummary.distinctInterpretableLogCount}, mixedUninterpreted=${outMulti.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  // =========================================================================
  // T11: Invalid date/time quarantine ('n/a', '25:00', non-existent dates) without breaking valid items
  // =========================================================================
  {
    const defSquat = DEFAULT_EXERCISES.find((e) => e.id === 'squat')!;
    const inputs: MuscleDisplaySourceExerciseEvidence[] = [
      // 1. Valid normal record -> must survive untouched
      {
        sourceLogId: 'log-valid-bench',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        exerciseId: defBench.id,
        exerciseName: defBench.name,
      },
      // 2. Valid dot-separated date & single-digit hour -> must still be supported
      {
        sourceLogId: 'log-valid-dot-date-row',
        date: '2026.08.18',
        startTime: '9:00:00', // 51h ago -> residual
        exerciseId: defBarbellRow.id,
        exerciseName: defBarbellRow.name,
      },
      // 3. Invalid explicit startTime: 'n/a' -> must NOT throw or become uncertain
      {
        sourceLogId: 'log-invalid-time-na',
        date: '2026-08-20',
        startTime: 'n/a',
        exerciseId: defOhp.id,
        exerciseName: defOhp.name,
      },
      // 4. Invalid explicit startTime: '25:00' -> must NOT roll over or become future
      {
        sourceLogId: 'log-invalid-time-2500',
        date: '2026-08-19',
        startTime: '25:00',
        exerciseId: defDeadlift.id,
        exerciseName: defDeadlift.name,
      },
      // 5. Non-existent calendar date: '2026-02-30' (with time) -> must NOT roll over to 2026-03-02
      {
        sourceLogId: 'log-invalid-date-feb30',
        date: '2026-02-30',
        startTime: '10:00',
        exerciseId: defDeadlift.id,
        exerciseName: defDeadlift.name,
      },
      // 6. Non-existent calendar date: '2026-04-31' (missing time) -> must NOT enter calendar-bounded
      {
        sourceLogId: 'log-invalid-date-apr31',
        date: '2026-04-31',
        exerciseId: defDeadlift.id,
        exerciseName: defDeadlift.name,
      },
      // 7. Malformed date: 'n/a'
      {
        sourceLogId: 'log-invalid-date-na',
        date: 'n/a',
        startTime: '10:00',
        exerciseId: defDeadlift.id,
        exerciseName: defDeadlift.name,
      },
      // 8. Valid same-day missing time -> must stay uncertain ('판단 정보 부족')
      {
        sourceLogId: 'log-valid-same-day-notime-squat',
        date: '2026-08-20',
        exerciseId: defSquat.id,
        exerciseName: defSquat.name,
      },
      // 9. Valid future time -> must stay in excludedFutureExercises (count = 1)
      {
        sourceLogId: 'log-valid-future-treadmill',
        date: '2026-08-20',
        startTime: '18:00',
        exerciseId: defTreadmill.id,
        exerciseName: defTreadmill.name,
      },
    ];

    const out = deriveMuscleDisplayEvidence(inputs, fixedEvalContext);

    const pec = out.regionMap['pectoralis-major'];
    const lats = out.regionMap['latissimus-dorsi'];
    const quads = out.regionMap.quadriceps;
    const calves = out.regionMap.calves;
    const latDelt = out.regionMap['lateral-deltoid'];

    const validPreservedOk =
      pec.status === '최근 부하' &&
      pec.evidence.length === 1 &&
      pec.evidence[0].sourceLogId === 'log-valid-bench' &&
      lats.status === '잔여 부하' &&
      lats.evidence.length === 1 &&
      lats.evidence[0].sourceLogId === 'log-valid-dot-date-row' &&
      lats.evidence[0].date === '2026.08.18' &&
      lats.evidence[0].startTime === '9:00:00';

    const invalidQuarantinedOk =
      out.hasInvalidDateTimeExercises &&
      out.invalidDateTimeExercises.length === 5 &&
      out.provenanceSummary.invalidDateTimeExerciseCount === 5 &&
      Object.isFrozen(out.invalidDateTimeExercises) &&
      out.invalidDateTimeExercises.every(
        (item) =>
          item.category === 'invalid-datetime' && item.reason.includes('잘못된 날짜·시각')
      ) &&
      out.invalidDateTimeExercises.some(
        (item) =>
          item.sourceLogId === 'log-invalid-time-na' &&
          item.date === '2026-08-20' &&
          item.startTime === 'n/a'
      ) &&
      out.invalidDateTimeExercises.some(
        (item) =>
          item.sourceLogId === 'log-invalid-time-2500' &&
          item.date === '2026-08-19' &&
          item.startTime === '25:00'
      ) &&
      out.invalidDateTimeExercises.some(
        (item) => item.sourceLogId === 'log-invalid-date-feb30' && item.date === '2026-02-30'
      ) &&
      out.invalidDateTimeExercises.some(
        (item) => item.sourceLogId === 'log-invalid-date-apr31' && item.date === '2026-04-31'
      ) &&
      out.invalidDateTimeExercises.some(
        (item) => item.sourceLogId === 'log-invalid-date-na' && item.date === 'n/a'
      ) &&
      // OHP with startTime='n/a' must NOT leak into lateral-deltoid as uncertain
      latDelt.evidence.length === 0 &&
      !latDelt.uncertainty.hasUncertainty;

    const futureAndUncertainPreservedOk =
      out.excludedFutureExercises.length === 1 &&
      out.provenanceSummary.excludedFutureExerciseCount === 1 &&
      out.excludedFutureExercises[0].sourceLogId === 'log-valid-future-treadmill' &&
      calves.immediateEvidence.length === 0 &&
      calves.evidence.every((e) => e.sourceLogId !== 'log-valid-future-treadmill') &&
      quads.status === '판단 정보 부족' &&
      quads.uncertainEvidence.length === 1 &&
      quads.uncertainEvidence[0].sourceLogId === 'log-valid-same-day-notime-squat' &&
      out.provenanceSummary.sameDayUncertainExerciseCount === 1 &&
      out.provenanceSummary.interpretableExerciseCount === 3 &&
      out.provenanceSummary.totalInputExerciseCount === 9;

    assert(
      'T11: Invalid dates/times (n/a, 25:00, 2026-02-30, 2026-04-31) are quarantined with raw values while valid records, same-day uncertain, and real future records remain intact',
      validPreservedOk && invalidQuarantinedOk && futureAndUncertainPreservedOk,
      `pec=${pec.status}, lats=${lats.status}, invalidCount=${out.invalidDateTimeExercises.length}, futureCount=${out.excludedFutureExercises.length}, sameDayUncertain=${out.provenanceSummary.sameDayUncertainExerciseCount}, interpretable=${out.provenanceSummary.interpretableExerciseCount}`
    );
  }

  // =========================================================================
  // T12: Legacy imported '러닝' records with explicit positive distanceKm & timeSeconds
  //      connect to canonical 'running' profile without hardcoding IDs; treadmill intact
  // =========================================================================
  {
    const legacyRunningLog: WorkoutLog = {
      id: 'log-legacy-run-imported',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '러닝',
      notes: '',
      exercises: [
        {
          exerciseId: 'v1-custom----42',
          exerciseName: '러닝',
          category: 'Cardio',
          sets: [{ id: 'lr1', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
        },
      ],
    };

    const mixedLegacyRunningLog: WorkoutLog = {
      id: 'log-mixed-bench-legacy-run',
      date: '2026-08-18',
      startTime: '10:00', // 50h ago -> residual
      routineName: '벤치 + 구버전 러닝',
      notes: '',
      exercises: [
        {
          exerciseId: defBench.id,
          exerciseName: defBench.name,
          category: defBench.category,
          sets: [{ id: 'mb1', weight: 80, reps: 5, isWarmup: false }],
        },
        {
          exerciseId: 'legacy-import-cardio-07',
          exerciseName: '러닝',
          category: 'Cardio',
          sets: [{ id: 'mlr1', weight: 3, reps: 870, distanceKm: 3, timeSeconds: 870 }],
        },
      ],
    };

    const currentTreadmillLog: WorkoutLog = {
      id: 'log-current-treadmill',
      date: '2026-08-19',
      startTime: '20:00', // 16h ago -> immediate
      routineName: '트레드밀',
      notes: '',
      exercises: [
        {
          exerciseId: defTreadmill.id,
          exerciseName: defTreadmill.name,
          category: defTreadmill.category,
          sets: [{ id: 'tm1', weight: 0, reps: 0, distanceKm: 4, timeSeconds: 1200 }],
        },
      ],
    };

    const legacySnapshotBefore = JSON.stringify(legacyRunningLog);
    const extractedLegacy = extractMuscleDisplaySourceExercisesFromLog(legacyRunningLog);
    const legacyOut = deriveMuscleDisplayEvidence(extractedLegacy, fixedEvalContext);

    const mixedOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(mixedLegacyRunningLog),
      fixedEvalContext
    );

    const treadmillOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(currentTreadmillLog),
      fixedEvalContext
    );

    const legacyOk =
      JSON.stringify(legacyRunningLog) === legacySnapshotBefore &&
      legacyOut.provenanceSummary.interpretableExerciseCount === 1 &&
      legacyOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      legacyOut.provenanceSummary.idNameConflictCount === 0 &&
      legacyOut.regionMap.calves.status === '최근 부하' &&
      legacyOut.regionMap.calves.evidence.length === 1 &&
      legacyOut.regionMap.calves.evidence[0].role === 'primary-target' &&
      legacyOut.regionMap.calves.evidence[0].sourceExerciseId === 'v1-custom----42' &&
      legacyOut.regionMap.calves.evidence[0].sourceExerciseName === '러닝' &&
      legacyOut.regionMap.calves.evidence[0].canonicalExerciseId === 'running' &&
      legacyOut.regionMap.quadriceps.evidence[0]?.role === 'synergist' &&
      legacyOut.regionMap.hamstrings.evidence[0]?.role === 'synergist' &&
      legacyOut.regionMap.gluteals.evidence[0]?.role === 'synergist' &&
      legacyOut.regionMap['erector-spinae'].status === '판단 정보 부족';

    const mixedOk =
      mixedOut.provenanceSummary.interpretableExerciseCount === 2 &&
      mixedOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      mixedOut.regionMap['pectoralis-major'].status === '잔여 부하' &&
      mixedOut.regionMap.calves.status === '잔여 부하' &&
      mixedOut.regionMap.calves.evidence[0]?.sourceExerciseId === 'legacy-import-cardio-07' &&
      mixedOut.regionMap.calves.evidence[0]?.canonicalExerciseId === 'running';

    const treadmillOk =
      treadmillOut.provenanceSummary.interpretableExerciseCount === 1 &&
      treadmillOut.regionMap.calves.status === '최근 부하' &&
      treadmillOut.regionMap.calves.evidence[0]?.sourceExerciseId === 'treadmill' &&
      treadmillOut.regionMap.calves.evidence[0]?.canonicalExerciseId === 'running';

    assert(
      'T12: Legacy imported running records with non-canonical IDs and positive explicit distanceKm/timeSeconds connect to running profile while preserving original IDs and current treadmill behavior',
      legacyOk && mixedOk && treadmillOk,
      `legacyCalves=${legacyOut.regionMap.calves.status}(src=${legacyOut.regionMap.calves.evidence[0]?.sourceExerciseId}->${legacyOut.regionMap.calves.evidence[0]?.canonicalExerciseId}), mixedInterpretable=${mixedOut.provenanceSummary.interpretableExerciseCount}, treadmillCalves=${treadmillOut.regionMap.calves.status}`
    );
  }

  // =========================================================================
  // T13: Non-running & insufficient-evidence records are NEVER misclassified as running
  // =========================================================================
  {
    const defBike = DEFAULT_EXERCISES.find((e) => e.id === 'stationary-bike')!;
    const rejectionLogs: WorkoutLog[] = [
      // 1. Stationary bike with positive distanceKm & timeSeconds -> unsupported (NOT running)
      {
        id: 'log-reject-bike',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '실내 자전거',
        notes: '',
        exercises: [
          {
            exerciseId: defBike.id,
            exerciseName: defBike.name,
            category: 'Cardio',
            sets: [{ id: 's1', weight: 0, reps: 0, distanceKm: 12, timeSeconds: 1800 }],
          },
        ],
      },
      // 2. Stationary bike ID renamed to '러닝' with distanceKm & timeSeconds -> id-name-conflict
      {
        id: 'log-reject-bike-id-named-run',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌 테스트',
        notes: '',
        exercises: [
          {
            exerciseId: defBike.id,
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's2', weight: 0, reps: 0, distanceKm: 10, timeSeconds: 1500 }],
          },
        ],
      },
      // 3. Non-running cardio keyword in custom ID (elliptical) named '러닝' -> id-name-conflict
      {
        id: 'log-reject-elliptical-id-named-run',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌 테스트',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-elliptical-3',
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's3', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
      // 4. Default strength ID (bench-press) named '러닝' with distanceKm & timeSeconds -> id-name-conflict
      {
        id: 'log-reject-bench-id-named-run',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌 테스트',
        notes: '',
        exercises: [
          {
            exerciseId: defBench.id,
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's4', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
      // 5. Default unsupported strength ID (cable-fly) named '러닝' -> id-name-conflict
      {
        id: 'log-reject-cable-fly-id-named-run',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌 테스트',
        notes: '',
        exercises: [
          {
            exerciseId: defCableFly.id,
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's5', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
      // 6. Name alone (no explicit distanceKm/timeSeconds; legacy weight/reps only) -> id-name-conflict
      {
        id: 'log-reject-name-only-weight-reps',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '러닝',
        notes: '',
        exercises: [
          {
            exerciseId: 'v1-custom----88',
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's6', weight: 5, reps: 30 }],
          },
        ],
      },
      // 7. Name + distance only (timeSeconds missing/zero) -> id-name-conflict
      {
        id: 'log-reject-distance-only-zero-time',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '러닝',
        notes: '',
        exercises: [
          {
            exerciseId: 'v1-custom----89',
            exerciseName: '러닝',
            category: 'Cardio',
            sets: [{ id: 's7', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 0 }],
          },
        ],
      },
      // 8. Distance & time alone with non-running exercise name -> unsupported
      {
        id: 'log-reject-distance-time-unknown-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '유산소',
        notes: '',
        exercises: [
          {
            exerciseId: 'v1-custom----90',
            exerciseName: '알 수 없는 유산소',
            category: 'Cardio',
            sets: [{ id: 's8', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
      // 9. Contradictory strength category ('Chest') on custom ID named '러닝' -> id-name-conflict
      {
        id: 'log-reject-non-cardio-category',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '러닝',
        notes: '',
        exercises: [
          {
            exerciseId: 'v1-custom----91',
            exerciseName: '러닝',
            category: 'Chest',
            sets: [{ id: 's9', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
      // 10. Unverified bracket modifier '러닝 (템포)' -> unsupported
      {
        id: 'log-reject-unverified-modifier',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '러닝',
        notes: '',
        exercises: [
          {
            exerciseId: 'v1-custom----92',
            exerciseName: '러닝 (템포)',
            category: 'Cardio',
            sets: [{ id: 's10', weight: 0, reps: 0, distanceKm: 5, timeSeconds: 1500 }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(rejectionLogs),
      fixedEvalContext
    );

    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const allRejectedProperly =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 10 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-bike') === 'unsupported' &&
      byLog.get('log-reject-bike-id-named-run') === 'id-name-conflict' &&
      byLog.get('log-reject-elliptical-id-named-run') === 'id-name-conflict' &&
      byLog.get('log-reject-bench-id-named-run') === 'id-name-conflict' &&
      byLog.get('log-reject-cable-fly-id-named-run') === 'id-name-conflict' &&
      byLog.get('log-reject-name-only-weight-reps') === 'id-name-conflict' &&
      byLog.get('log-reject-distance-only-zero-time') === 'id-name-conflict' &&
      byLog.get('log-reject-distance-time-unknown-name') === 'unsupported' &&
      byLog.get('log-reject-non-cardio-category') === 'id-name-conflict' &&
      byLog.get('log-reject-unverified-modifier') === 'unsupported';

    assert(
      'T13: Non-running cardio, conflicting IDs, name-only, distance-only, non-Cardio category, and unverified modifiers are strictly rejected',
      allRejectedProperly,
      `interpretable=${rejectOut.provenanceSummary.interpretableExerciseCount}, uninterpreted=${rejectOut.provenanceSummary.uninterpretedExerciseCount}, conflicts=${rejectOut.provenanceSummary.idNameConflictCount}, unsupported=${rejectOut.provenanceSummary.unsupportedExerciseCount}`
    );
  }

  // =========================================================================
  // T14: Band Pull-Up (band-pull-up / 밴드 풀업 (Band Pull-Up)) maps lats (primary-target)
  //      and biceps-elbow-flexors (synergist) while rejecting band-dips, pull-up, lat-pulldown, and conflicts
  // =========================================================================
  {
    const defBandPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'band-pull-up')!;
    const defPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'pull-up')!;
    const defLatPulldown = DEFAULT_EXERCISES.find((e) => e.id === 'lat-pulldown')!;
    const defBandDips = DEFAULT_EXERCISES.find((e) => e.id === 'band-dips')!;

    const bandPullUpLog: WorkoutLog = {
      id: 'log-band-pull-up-1',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '등 운동',
      notes: '',
      exercises: [
        {
          exerciseId: defBandPullUp.id, // 'band-pull-up'
          exerciseName: defBandPullUp.name, // '밴드 풀업 (Band Pull-Up)'
          category: defBandPullUp.category,
          sets: [{ id: 'bpu1', weight: 0, reps: 10, isWarmup: false }],
        },
      ],
    };

    const bandPullUpOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(bandPullUpLog),
      fixedEvalContext
    );

    const lats = bandPullUpOut.regionMap['latissimus-dorsi'];
    const biceps = bandPullUpOut.regionMap['biceps-elbow-flexors'];
    const otherRegionsUntouched = bandPullUpOut.regions
      .filter((r) => r.regionId !== 'latissimus-dorsi' && r.regionId !== 'biceps-elbow-flexors')
      .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    const positiveOk =
      bandPullUpOut.provenanceSummary.interpretableExerciseCount === 1 &&
      bandPullUpOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      bandPullUpOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      lats.status === '최근 부하' &&
      lats.evidence.length === 1 &&
      lats.evidence[0].role === 'primary-target' &&
      lats.evidence[0].sourceLogId === 'log-band-pull-up-1' &&
      lats.evidence[0].sourceExerciseId === 'band-pull-up' &&
      lats.evidence[0].sourceExerciseName === '밴드 풀업 (Band Pull-Up)' &&
      lats.evidence[0].canonicalExerciseId === 'band_pull_up' &&
      biceps.status === '최근 부하' &&
      biceps.evidence.length === 1 &&
      biceps.evidence[0].role === 'synergist' &&
      biceps.evidence[0].sourceExerciseId === 'band-pull-up' &&
      biceps.evidence[0].sourceExerciseName === '밴드 풀업 (Band Pull-Up)' &&
      biceps.evidence[0].canonicalExerciseId === 'band_pull_up' &&
      otherRegionsUntouched;

    // Boundary & conflict rejection tests
    const nonMatchingLogs: WorkoutLog[] = [
      // 1. Band Dips -> unsupported
      {
        id: 'log-reject-band-dips',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '가슴',
        notes: '',
        exercises: [
          {
            exerciseId: defBandDips.id,
            exerciseName: defBandDips.name,
            category: defBandDips.category,
            sets: [{ id: 'bd1', weight: 0, reps: 10, isWarmup: false }],
          },
        ],
      },
      // 2. Chin-Up (grip variant) -> unsupported
      {
        id: 'log-reject-chin-up',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: 'chin-up',
            exerciseName: '친업',
            category: 'Back',
            sets: [{ id: 'pu1', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      // 3. Close-Grip Lat Pulldown (grip variant) -> unsupported
      {
        id: 'log-reject-close-grip-pulldown',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: 'close-grip-lat-pulldown',
            exerciseName: '클로즈 그립 랫 풀 다운',
            category: 'Back',
            sets: [{ id: 'lp1', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      // 4. ID/name conflict: band-dips ID with band-pull-up name -> id-name-conflict
      {
        id: 'log-reject-conflict-dips-id-pullup-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBandDips.id,
            exerciseName: defBandPullUp.name,
            category: defBandPullUp.category,
            sets: [{ id: 'c1', weight: 0, reps: 10, isWarmup: false }],
          },
        ],
      },
      // 5. ID/name conflict: band-pull-up ID with standard pull-up name -> id-name-conflict
      {
        id: 'log-reject-conflict-band-id-pullup-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBandPullUp.id,
            exerciseName: defPullUp.name,
            category: defBandPullUp.category,
            sets: [{ id: 'c2', weight: 0, reps: 10, isWarmup: false }],
          },
        ],
      },
      // 6. ID/name conflict: custom ID with band-pull-up name -> id-name-conflict
      {
        id: 'log-reject-conflict-custom-id-band-pullup-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-pull-1',
            exerciseName: defBandPullUp.name,
            category: defBandPullUp.category,
            sets: [{ id: 'c3', weight: 0, reps: 10, isWarmup: false }],
          },
        ],
      },
      // 7. ID/name conflict: band-pull-up ID with unverified modifier -> id-name-conflict
      {
        id: 'log-reject-conflict-band-pullup-modifier',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBandPullUp.id,
            exerciseName: '밴드 풀업 (템포)',
            category: defBandPullUp.category,
            sets: [{ id: 'c4', weight: 0, reps: 10, isWarmup: false }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(nonMatchingLogs),
      fixedEvalContext
    );
    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const rejectionsOk =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 7 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-band-dips') === 'unsupported' &&
      byLog.get('log-reject-chin-up') === 'unsupported' &&
      byLog.get('log-reject-close-grip-pulldown') === 'unsupported' &&
      byLog.get('log-reject-conflict-dips-id-pullup-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-band-id-pullup-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-custom-id-band-pullup-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-band-pullup-modifier') === 'id-name-conflict';

    assert(
      'T14: Band Pull-Up links lats (primary-target) & biceps-elbow-flexors (synergist) with interpretableCount=1 and original ID preserved; band-dips, grip variants, and ID/name conflicts are rejected',
      positiveOk && rejectionsOk,
      `lats=${lats.status}(${lats.evidence[0]?.role}), biceps=${biceps.status}(${biceps.evidence[0]?.role}), interpretable=${bandPullUpOut.provenanceSummary.interpretableExerciseCount}, rejected=${rejectOut.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  // =========================================================================
  // T15: Side Lateral Raise, Seated Cable Row, and Calf Raise map cleanly with
  //      single-record provenance counting and strict exclusion of similar lifts & conflicts
  // =========================================================================
  {
    const defDumbbellRow = DEFAULT_EXERCISES.find((e) => e.id === 'dumbbell-row')!;

    // 1. Side Lateral Raise -> lateral-deltoid (primary-target) only
    const latRaiseLog: WorkoutLog = {
      id: 'log-lateral-raise-1',
      date: '2026-08-19',
      startTime: '18:00', // 18h ago -> immediate
      routineName: '어깨',
      notes: '',
      exercises: [
        {
          exerciseId: defLateralRaise.id, // 'lateral-raise'
          exerciseName: defLateralRaise.name, // '사이드 레터럴 레이즈 (Side Lateral Raise)'
          category: defLateralRaise.category,
          sets: [{ id: 'lr1', weight: 8, reps: 15, isWarmup: false }],
        },
      ],
    };
    const latRaiseOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(latRaiseLog),
      fixedEvalContext
    );
    const latRaiseOk =
      latRaiseOut.provenanceSummary.interpretableExerciseCount === 1 &&
      latRaiseOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      latRaiseOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      latRaiseOut.regionMap['lateral-deltoid'].status === '최근 부하' &&
      latRaiseOut.regionMap['lateral-deltoid'].evidence.length === 1 &&
      latRaiseOut.regionMap['lateral-deltoid'].evidence[0].role === 'primary-target' &&
      latRaiseOut.regionMap['lateral-deltoid'].evidence[0].sourceExerciseId === 'lateral-raise' &&
      latRaiseOut.regionMap['lateral-deltoid'].evidence[0].canonicalExerciseId === 'lateral_raise' &&
      latRaiseOut.regionMap['anterior-deltoid'].status === '판단 정보 부족' &&
      latRaiseOut.regionMap['posterior-deltoid'].status === '판단 정보 부족' &&
      latRaiseOut.regions
        .filter((r) => r.regionId !== 'lateral-deltoid')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 2. Seated Cable Row -> lats (primary), upper-back-scapular (primary), biceps-elbow-flexors (synergist)
    //    NEVER copies barbell row's erector-spinae / hamstrings / gluteals; counts as 1 interpretable exercise!
    const seatedRowLog: WorkoutLog = {
      id: 'log-seated-row-1',
      date: '2026-08-19',
      startTime: '18:00',
      routineName: '등',
      notes: '',
      exercises: [
        {
          exerciseId: defSeatedRow.id, // 'seated-row'
          exerciseName: defSeatedRow.name, // '시티드 케이블 로우 (Seated Cable Row)'
          category: defSeatedRow.category,
          sets: [{ id: 'sr1', weight: 54, reps: 10, isWarmup: false }],
        },
      ],
    };
    const seatedRowOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(seatedRowLog),
      fixedEvalContext
    );
    const seatedRowOk =
      seatedRowOut.provenanceSummary.interpretableExerciseCount === 1 &&
      seatedRowOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      seatedRowOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      seatedRowOut.regionMap['latissimus-dorsi'].status === '최근 부하' &&
      seatedRowOut.regionMap['latissimus-dorsi'].evidence[0]?.role === 'primary-target' &&
      seatedRowOut.regionMap['latissimus-dorsi'].evidence[0]?.sourceExerciseId === 'seated-row' &&
      seatedRowOut.regionMap['latissimus-dorsi'].evidence[0]?.canonicalExerciseId === 'seated_cable_row' &&
      seatedRowOut.regionMap['upper-back-scapular'].status === '최근 부하' &&
      seatedRowOut.regionMap['upper-back-scapular'].evidence[0]?.role === 'primary-target' &&
      seatedRowOut.regionMap['biceps-elbow-flexors'].status === '최근 부하' &&
      seatedRowOut.regionMap['biceps-elbow-flexors'].evidence[0]?.role === 'synergist' &&
      seatedRowOut.regionMap['erector-spinae'].status === '판단 정보 부족' &&
      seatedRowOut.regionMap['erector-spinae'].evidence.length === 0 &&
      seatedRowOut.regionMap.hamstrings.status === '판단 정보 부족' &&
      seatedRowOut.regionMap.gluteals.status === '판단 정보 부족' &&
      seatedRowOut.regionMap['posterior-deltoid'].status === '판단 정보 부족';

    // 3. Calf Raise -> calves (primary-target) only, using confirmed dictionary ID 'calf-raise-simple'
    const calfRaiseLog: WorkoutLog = {
      id: 'log-calf-raise-1',
      date: '2026-08-19',
      startTime: '18:00',
      routineName: '하체',
      notes: '',
      exercises: [
        {
          exerciseId: defCalfRaise.id, // 'calf-raise-simple'
          exerciseName: defCalfRaise.name, // '카프 레이즈'
          category: defCalfRaise.category,
          sets: [{ id: 'cr1', weight: 40, reps: 15, isWarmup: false }],
        },
      ],
    };
    const calfRaiseOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog(calfRaiseLog),
      fixedEvalContext
    );
    const calfRaiseOk =
      calfRaiseOut.provenanceSummary.interpretableExerciseCount === 1 &&
      calfRaiseOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      calfRaiseOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      calfRaiseOut.regionMap.calves.status === '최근 부하' &&
      calfRaiseOut.regionMap.calves.evidence.length === 1 &&
      calfRaiseOut.regionMap.calves.evidence[0].role === 'primary-target' &&
      calfRaiseOut.regionMap.calves.evidence[0].sourceExerciseId === 'calf-raise-simple' &&
      calfRaiseOut.regionMap.calves.evidence[0].sourceExerciseName === '카프 레이즈' &&
      calfRaiseOut.regionMap.calves.evidence[0].canonicalExerciseId === 'calf_raise' &&
      calfRaiseOut.regions
        .filter((r) => r.regionId !== 'calves')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 4. Reject similar exercises & ID/name conflicts
    const rejectLogs: WorkoutLog[] = [
      {
        id: 'log-reject-front-raise',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '어깨',
        notes: '',
        exercises: [
          {
            exerciseId: 'front-raise',
            exerciseName: '프론트 레이즈',
            category: 'Shoulders',
            sets: [{ id: 'fr1', weight: 8, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-bent-over-lateral-raise',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '어깨',
        notes: '',
        exercises: [
          {
            exerciseId: 'bent-over-lateral-raise',
            exerciseName: '벤트오버 레터럴 레이즈',
            category: 'Shoulders',
            sets: [{ id: 'bolr1', weight: 6, reps: 15, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-lateral-id-bent-over-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defLateralRaise.id,
            exerciseName: '벤트오버 레터럴 레이즈',
            category: 'Shoulders',
            sets: [{ id: 'c1', weight: 6, reps: 15, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-barbell-row-id-seated-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBarbellRow.id,
            exerciseName: defSeatedRow.name,
            category: 'Back',
            sets: [{ id: 'c2', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-seated-id-barbell-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defSeatedRow.id,
            exerciseName: defBarbellRow.name,
            category: 'Back',
            sets: [{ id: 'c3', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-custom-cable-row-id',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-cable-row',
            exerciseName: defSeatedRow.name,
            category: 'Back',
            sets: [{ id: 'c4', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-seated-id-chest-supported-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defSeatedRow.id,
            exerciseName: '체스트 서포티드 로우',
            category: 'Back',
            sets: [{ id: 'c5', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-dumbbell-row',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: defDumbbellRow.id,
            exerciseName: defDumbbellRow.name,
            category: defDumbbellRow.category,
            sets: [{ id: 'dr1', weight: 24, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-seated-calf-raise',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: 'seated-calf-raise',
            exerciseName: '시티드 카프 레이즈',
            category: 'Legs',
            sets: [{ id: 'scr1', weight: 40, reps: 15, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-custom-calf-id',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-calf-1',
            exerciseName: defCalfRaise.name,
            category: 'Legs',
            sets: [{ id: 'c6', weight: 40, reps: 15, isWarmup: false }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(rejectLogs),
      fixedEvalContext
    );
    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const rejectionsOk =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 10 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-front-raise') === 'unconfirmed-variation' &&
      byLog.get('log-reject-bent-over-lateral-raise') === 'unsupported' &&
      byLog.get('log-reject-lateral-id-bent-over-name') === 'id-name-conflict' &&
      byLog.get('log-reject-barbell-row-id-seated-name') === 'id-name-conflict' &&
      byLog.get('log-reject-seated-id-barbell-name') === 'id-name-conflict' &&
      byLog.get('log-reject-custom-cable-row-id') === 'id-name-conflict' &&
      byLog.get('log-reject-seated-id-chest-supported-name') === 'unconfirmed-variation' &&
      byLog.get('log-reject-dumbbell-row') === 'unsupported' &&
      byLog.get('log-reject-seated-calf-raise') === 'unconfirmed-variation' &&
      byLog.get('log-reject-custom-calf-id') === 'id-name-conflict';

    assert(
      'T15: Side Lateral Raise, Seated Cable Row (without erector leakage), and Calf Raise map cleanly as 1 record each while similar lifts & conflicts are rejected',
      latRaiseOk && seatedRowOk && calfRaiseOk && rejectionsOk,
      `latRaiseOk=${latRaiseOk}, seatedRowOk=${seatedRowOk}, calfRaiseOk=${calfRaiseOk}, rejected=${rejectOut.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  // =========================================================================
  // T16: Leg Extension, Leg Curl, and Triceps Pushdown map 1 record -> 1 primary-target
  //      muscle cleanly while rejecting similar variations & ID/name conflicts
  // =========================================================================
  {
    const defLegExtension = DEFAULT_EXERCISES.find((e) => e.id === 'leg-extension')!;
    const defLegCurl = DEFAULT_EXERCISES.find((e) => e.id === 'leg-curl')!;
    const defTricepsPushdown = DEFAULT_EXERCISES.find((e) => e.id === 'triceps-pushdown')!;
    const defLegPress = DEFAULT_EXERCISES.find((e) => e.id === 'leg-press')!;
    const defOverheadTriceps = DEFAULT_EXERCISES.find((e) => e.id === 'overhead-triceps-extension')!;

    // 1. Leg Extension -> quadriceps (primary-target) only, 1 record counted once
    const legExtOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog({
        id: 'log-leg-extension-1',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: defLegExtension.id,
            exerciseName: defLegExtension.name,
            category: defLegExtension.category,
            sets: [{ id: 'le1', weight: 50, reps: 12, isWarmup: false }],
          },
        ],
      }),
      fixedEvalContext
    );
    const legExtOk =
      legExtOut.provenanceSummary.interpretableExerciseCount === 1 &&
      legExtOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      legExtOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      legExtOut.regionMap.quadriceps.status === '최근 부하' &&
      legExtOut.regionMap.quadriceps.evidence.length === 1 &&
      legExtOut.regionMap.quadriceps.evidence[0].role === 'primary-target' &&
      legExtOut.regionMap.quadriceps.evidence[0].sourceExerciseId === 'leg-extension' &&
      legExtOut.regionMap.quadriceps.evidence[0].canonicalExerciseId === 'leg_extension' &&
      legExtOut.regions
        .filter((r) => r.regionId !== 'quadriceps')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 2. Leg Curl -> hamstrings (primary-target) only, 1 record counted once
    const legCurlOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog({
        id: 'log-leg-curl-1',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: defLegCurl.id,
            exerciseName: defLegCurl.name,
            category: defLegCurl.category,
            sets: [{ id: 'lc1', weight: 40, reps: 12, isWarmup: false }],
          },
        ],
      }),
      fixedEvalContext
    );
    const legCurlOk =
      legCurlOut.provenanceSummary.interpretableExerciseCount === 1 &&
      legCurlOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      legCurlOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      legCurlOut.regionMap.hamstrings.status === '최근 부하' &&
      legCurlOut.regionMap.hamstrings.evidence.length === 1 &&
      legCurlOut.regionMap.hamstrings.evidence[0].role === 'primary-target' &&
      legCurlOut.regionMap.hamstrings.evidence[0].sourceExerciseId === 'leg-curl' &&
      legCurlOut.regionMap.hamstrings.evidence[0].canonicalExerciseId === 'leg_curl' &&
      legCurlOut.regions
        .filter((r) => r.regionId !== 'hamstrings')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 3. Triceps Pushdown -> triceps-brachii (primary-target) only, 1 record counted once
    const pushdownOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLog({
        id: 'log-triceps-pushdown-1',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '팔',
        notes: '',
        exercises: [
          {
            exerciseId: defTricepsPushdown.id,
            exerciseName: defTricepsPushdown.name,
            category: defTricepsPushdown.category,
            sets: [{ id: 'tp1', weight: 25, reps: 12, isWarmup: false }],
          },
        ],
      }),
      fixedEvalContext
    );
    const pushdownOk =
      pushdownOut.provenanceSummary.interpretableExerciseCount === 1 &&
      pushdownOut.provenanceSummary.distinctInterpretableLogCount === 1 &&
      pushdownOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      pushdownOut.regionMap['triceps-brachii'].status === '최근 부하' &&
      pushdownOut.regionMap['triceps-brachii'].evidence.length === 1 &&
      pushdownOut.regionMap['triceps-brachii'].evidence[0].role === 'primary-target' &&
      pushdownOut.regionMap['triceps-brachii'].evidence[0].sourceExerciseId === 'triceps-pushdown' &&
      pushdownOut.regionMap['triceps-brachii'].evidence[0].canonicalExerciseId === 'triceps_pushdown' &&
      pushdownOut.regions
        .filter((r) => r.regionId !== 'triceps-brachii')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 4. Reject similar variations & ID/name conflicts
    const rejectLogs: WorkoutLog[] = [
      {
        id: 'log-reject-single-leg-ext',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: 'single-leg-extension',
            exerciseName: '원레그 익스텐션',
            category: 'Legs',
            sets: [{ id: 'r1', weight: 25, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-leg-press',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: defLegPress.id,
            exerciseName: defLegPress.name,
            category: defLegPress.category,
            sets: [{ id: 'r2', weight: 120, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-seated-leg-curl',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: 'seated-leg-curl',
            exerciseName: '시티드 레그 컬',
            category: 'Legs',
            sets: [{ id: 'r3', weight: 40, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-lying-leg-curl',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '하체',
        notes: '',
        exercises: [
          {
            exerciseId: 'lying-leg-curl',
            exerciseName: '라잉 레그 컬',
            category: 'Legs',
            sets: [{ id: 'r4', weight: 35, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-rope-pushdown',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '팔',
        notes: '',
        exercises: [
          {
            exerciseId: 'rope-pushdown',
            exerciseName: '로프 푸쉬다운',
            category: 'Arms',
            sets: [{ id: 'r5', weight: 20, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-leg-ext-id-curl-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defLegExtension.id,
            exerciseName: defLegCurl.name,
            category: 'Legs',
            sets: [{ id: 'r6', weight: 40, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-custom-ext-id',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-leg-ext',
            exerciseName: defLegExtension.name,
            category: 'Legs',
            sets: [{ id: 'r7', weight: 50, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-overhead-id-pushdown-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defOverheadTriceps.id,
            exerciseName: defTricepsPushdown.name,
            category: 'Arms',
            sets: [{ id: 'r8', weight: 20, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pushdown-id-modifier-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defTricepsPushdown.id,
            exerciseName: '트라이셉스 푸쉬다운 (원암)',
            category: 'Arms',
            sets: [{ id: 'r9', weight: 15, reps: 12, isWarmup: false }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(rejectLogs),
      fixedEvalContext
    );
    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const rejectionsOk =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 9 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-single-leg-ext') === 'unsupported' &&
      byLog.get('log-reject-leg-press') === 'unsupported' &&
      byLog.get('log-reject-seated-leg-curl') === 'unconfirmed-variation' &&
      byLog.get('log-reject-lying-leg-curl') === 'unsupported' &&
      byLog.get('log-reject-rope-pushdown') === 'unsupported' &&
      byLog.get('log-reject-conflict-leg-ext-id-curl-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-custom-ext-id') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-overhead-id-pushdown-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-pushdown-id-modifier-name') === 'id-name-conflict';

    assert(
      'T16: Leg Extension, Leg Curl, and Triceps Pushdown map 1 record each to their exact primary-target muscle while rejecting variations & ID/name conflicts',
      legExtOk && legCurlOk && pushdownOk && rejectionsOk,
      `legExtOk=${legExtOk}, legCurlOk=${legCurlOk}, pushdownOk=${pushdownOk}, rejected=${rejectOut.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  // =========================================================================
  // T17: Chest Fly (1 pec) + Biceps Curl & Dumbbell Hammer Curl (2 elbow flexors
  //      via separate profiles), while cable-fly, variations & ID/name conflicts stay blocked
  // =========================================================================
  {
    const defChestFly = DEFAULT_EXERCISES.find((e) => e.id === 'chest-fly')!;
    const defHammerCurl = DEFAULT_EXERCISES.find((e) => e.id === 'dumbbell-hammer-curl')!;

    // 1. One record each across chest-fly, biceps-curl, and dumbbell-hammer-curl
    const threeLogs: WorkoutLog[] = [
      {
        id: 'log-chest-fly-1',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        routineName: '가슴',
        notes: '',
        exercises: [
          {
            exerciseId: defChestFly.id, // 'chest-fly'
            exerciseName: defChestFly.name, // '펙덱 플라이 (Chest Fly)'
            category: defChestFly.category,
            sets: [{ id: 'cf1', weight: 45, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-biceps-curl-1',
        date: '2026-08-19',
        startTime: '18:15',
        routineName: '팔',
        notes: '',
        exercises: [
          {
            exerciseId: defBicepsCurl.id, // 'biceps-curl'
            exerciseName: defBicepsCurl.name, // '바벨 컬 (Biceps Curl)'
            category: defBicepsCurl.category,
            sets: [{ id: 'bc1', weight: 30, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-hammer-curl-1',
        date: '2026-08-19',
        startTime: '18:30',
        routineName: '팔',
        notes: '',
        exercises: [
          {
            exerciseId: defHammerCurl.id, // 'dumbbell-hammer-curl'
            exerciseName: defHammerCurl.name, // '해머 컬 (Hammer Curl)'
            category: defHammerCurl.category,
            sets: [{ id: 'hc1', weight: 12, reps: 12, isWarmup: false }],
          },
        ],
      },
    ];

    const combinedOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(threeLogs),
      fixedEvalContext
    );
    const pec = combinedOut.regionMap['pectoralis-major'];
    const elbowFlexors = combinedOut.regionMap['biceps-elbow-flexors'];

    const pecOk =
      pec.status === '최근 부하' &&
      pec.evidence.length === 1 &&
      pec.evidence[0].role === 'primary-target' &&
      pec.evidence[0].sourceExerciseId === 'chest-fly' &&
      pec.evidence[0].sourceExerciseName === '펙덱 플라이 (Chest Fly)' &&
      pec.evidence[0].canonicalExerciseId === 'chest_fly';

    const elbowFlexorsOk =
      elbowFlexors.status === '최근 부하' &&
      elbowFlexors.evidence.length === 2 &&
      elbowFlexors.evidence.every((ev) => ev.role === 'primary-target') &&
      elbowFlexors.evidence.some(
        (ev) =>
          ev.sourceExerciseId === 'biceps-curl' &&
          ev.sourceExerciseName === '바벨 컬 (Biceps Curl)' &&
          ev.canonicalExerciseId === 'biceps_curl'
      ) &&
      elbowFlexors.evidence.some(
        (ev) =>
          ev.sourceExerciseId === 'dumbbell-hammer-curl' &&
          ev.sourceExerciseName === '해머 컬 (Hammer Curl)' &&
          ev.canonicalExerciseId === 'dumbbell_hammer_curl'
      );

    const othersInsufficientOk =
      combinedOut.provenanceSummary.interpretableExerciseCount === 3 &&
      combinedOut.provenanceSummary.distinctInterpretableLogCount === 3 &&
      combinedOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      combinedOut.regions
        .filter((r) => r.regionId !== 'pectoralis-major' && r.regionId !== 'biceps-elbow-flexors')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // 2. Reject cable-fly, curl/fly variations, and ID/name conflicts (including cross-conflict between biceps-curl & hammer-curl)
    const rejectLogs: WorkoutLog[] = [
      {
        id: 'log-reject-cable-fly-17',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '가슴',
        notes: '',
        exercises: [
          {
            exerciseId: defCableFly.id,
            exerciseName: defCableFly.name,
            category: defCableFly.category,
            sets: [{ id: 'rc1', weight: 15, reps: 15, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-chest-fly-id-cable-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defChestFly.id,
            exerciseName: defCableFly.name,
            category: 'Chest',
            sets: [{ id: 'rc2', weight: 15, reps: 15, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-cable-id-chest-fly-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defCableFly.id,
            exerciseName: defChestFly.name,
            category: 'Chest',
            sets: [{ id: 'rc3', weight: 45, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-biceps-id-hammer-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBicepsCurl.id,
            exerciseName: defHammerCurl.name,
            category: 'Arms',
            sets: [{ id: 'rc4', weight: 12, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-hammer-id-biceps-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defHammerCurl.id,
            exerciseName: defBicepsCurl.name,
            category: 'Arms',
            sets: [{ id: 'rc5', weight: 30, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-custom-curl-id',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-biceps-curl',
            exerciseName: defBicepsCurl.name,
            category: 'Arms',
            sets: [{ id: 'rc6', weight: 30, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-hammer-id-cable-modifier',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defHammerCurl.id,
            exerciseName: '해머 컬 (케이블)',
            category: 'Arms',
            sets: [{ id: 'rc7', weight: 15, reps: 12, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-seated-hammer-curl',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '팔',
        notes: '',
        exercises: [
          {
            exerciseId: 'seated-hammer-curl',
            exerciseName: '시티드 해머 컬',
            category: 'Arms',
            sets: [{ id: 'rc8', weight: 12, reps: 12, isWarmup: false }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(rejectLogs),
      fixedEvalContext
    );
    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const rejectionsOk =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 8 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-cable-fly-17') === 'unsupported' &&
      byLog.get('log-reject-conflict-chest-fly-id-cable-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-cable-id-chest-fly-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-biceps-id-hammer-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-hammer-id-biceps-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-custom-curl-id') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-hammer-id-cable-modifier') === 'id-name-conflict' &&
      byLog.get('log-reject-seated-hammer-curl') === 'unconfirmed-variation';

    assert(
      'T17: Chest Fly maps 1 pec record and Biceps Curl + Hammer Curl aggregate 2 distinct elbow-flexor records while cable-fly, variations & ID/name conflicts are rejected',
      pecOk && elbowFlexorsOk && othersInsufficientOk && rejectionsOk,
      `pecCount=${pec.evidence.length}, elbowFlexorCount=${elbowFlexors.evidence.length}, interpretable=${combinedOut.provenanceSummary.interpretableExerciseCount}, rejected=${rejectOut.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  // =========================================================================
  // T18: Pull-Up and Lat Pulldown aggregate 2 latissimus-dorsi primary-target
  //      records via distinct profiles without leaking synergists/stabilizers,
  //      while preserving Band Pull-Up and rejecting grip variations & ID/name conflicts
  // =========================================================================
  {
    const defPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'pull-up')!;
    const defLatPulldown = DEFAULT_EXERCISES.find((e) => e.id === 'lat-pulldown')!;
    const defBandPullUp = DEFAULT_EXERCISES.find((e) => e.id === 'band-pull-up')!;

    const twoLogs: WorkoutLog[] = [
      {
        id: 'log-pull-up-1',
        date: '2026-08-19',
        startTime: '18:00', // 18h ago -> immediate
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: defPullUp.id, // 'pull-up'
            exerciseName: defPullUp.name, // '풀업 (Pull-Up)'
            category: defPullUp.category,
            sets: [{ id: 'pu1', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-lat-pulldown-1',
        date: '2026-08-19',
        startTime: '18:20',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: defLatPulldown.id, // 'lat-pulldown'
            exerciseName: defLatPulldown.name, // '랫 풀 다운 (Lat Pulldown)'
            category: defLatPulldown.category,
            sets: [{ id: 'lp1', weight: 55, reps: 10, isWarmup: false }],
          },
        ],
      },
    ];

    const combinedOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(twoLogs),
      fixedEvalContext
    );
    const lats = combinedOut.regionMap['latissimus-dorsi'];

    const latsOk =
      lats.status === '최근 부하' &&
      lats.evidence.length === 2 &&
      lats.evidence.every((ev) => ev.role === 'primary-target') &&
      lats.evidence.some(
        (ev) =>
          ev.sourceExerciseId === 'pull-up' &&
          ev.sourceExerciseName === '풀업 (Pull-Up)' &&
          ev.canonicalExerciseId === 'pull_up'
      ) &&
      lats.evidence.some(
        (ev) =>
          ev.sourceExerciseId === 'lat-pulldown' &&
          ev.sourceExerciseName === '랫 풀 다운 (Lat Pulldown)' &&
          ev.canonicalExerciseId === 'lat_pulldown'
      ) &&
      combinedOut.provenanceSummary.interpretableExerciseCount === 2 &&
      combinedOut.provenanceSummary.distinctInterpretableLogCount === 2 &&
      combinedOut.provenanceSummary.uninterpretedExerciseCount === 0 &&
      combinedOut.regions
        .filter((r) => r.regionId !== 'latissimus-dorsi')
        .every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0);

    // Reject grip variations & cross-ID/name conflicts
    const rejectLogs: WorkoutLog[] = [
      {
        id: 'log-reject-wide-pullup-18',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: 'wide-grip-pull-up',
            exerciseName: '와이드 그립 풀업',
            category: 'Back',
            sets: [{ id: 'r1', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-underhand-pulldown-18',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '등',
        notes: '',
        exercises: [
          {
            exerciseId: 'underhand-lat-pulldown',
            exerciseName: '언더그립 랫 풀 다운',
            category: 'Back',
            sets: [{ id: 'r2', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pullup-id-wide-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defPullUp.id,
            exerciseName: '풀업 (와이드 그립)',
            category: 'Back',
            sets: [{ id: 'r3', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pulldown-id-close-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defLatPulldown.id,
            exerciseName: '랫 풀 다운 (클로즈 그립)',
            category: 'Back',
            sets: [{ id: 'r4', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pullup-id-pulldown-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defPullUp.id,
            exerciseName: defLatPulldown.name,
            category: 'Back',
            sets: [{ id: 'r5', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pulldown-id-pullup-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defLatPulldown.id,
            exerciseName: defPullUp.name,
            category: 'Back',
            sets: [{ id: 'r6', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-pullup-id-band-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defPullUp.id,
            exerciseName: defBandPullUp.name,
            category: 'Back',
            sets: [{ id: 'r7', weight: 0, reps: 8, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-band-id-pulldown-name',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: defBandPullUp.id,
            exerciseName: defLatPulldown.name,
            category: 'Back',
            sets: [{ id: 'r8', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
      {
        id: 'log-reject-conflict-custom-pulldown-id',
        date: '2026-08-19',
        startTime: '18:00',
        routineName: '충돌',
        notes: '',
        exercises: [
          {
            exerciseId: 'custom-lat-pulldown',
            exerciseName: defLatPulldown.name,
            category: 'Back',
            sets: [{ id: 'r9', weight: 50, reps: 10, isWarmup: false }],
          },
        ],
      },
    ];

    const rejectOut = deriveMuscleDisplayEvidence(
      extractMuscleDisplaySourceExercisesFromLogs(rejectLogs),
      fixedEvalContext
    );
    const byLog = new Map(rejectOut.uninterpretedExercises.map((u) => [u.sourceLogId, u.category]));

    const rejectionsOk =
      rejectOut.provenanceSummary.interpretableExerciseCount === 0 &&
      rejectOut.provenanceSummary.uninterpretedExerciseCount === 9 &&
      rejectOut.regions.every((r) => r.status === '판단 정보 부족' && r.evidence.length === 0) &&
      byLog.get('log-reject-wide-pullup-18') === 'unsupported' &&
      byLog.get('log-reject-underhand-pulldown-18') === 'unsupported' &&
      byLog.get('log-reject-conflict-pullup-id-wide-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-pulldown-id-close-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-pullup-id-pulldown-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-pulldown-id-pullup-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-pullup-id-band-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-band-id-pulldown-name') === 'id-name-conflict' &&
      byLog.get('log-reject-conflict-custom-pulldown-id') === 'id-name-conflict';

    assert(
      'T18: Pull-Up and Lat Pulldown aggregate 2 latissimus-dorsi primary-target records while grip variations & ID/name conflicts are rejected',
      latsOk && rejectionsOk,
      `latsCount=${lats.evidence.length}, interpretable=${combinedOut.provenanceSummary.interpretableExerciseCount}, rejected=${rejectOut.provenanceSummary.uninterpretedExerciseCount}`
    );
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

// Standalone execution support
if (
  typeof process !== 'undefined' &&
  process.argv &&
  process.argv[1]?.includes('muscleDisplayEvidence.test')
) {
  console.log('==================================================');
  console.log('RUNNING MUSCLE DISPLAY EVIDENCE TEST SUITE (PHASE 3)');
  console.log('==================================================');
  const { allPassed, results } = runMuscleDisplayEvidenceTestSuite();
  for (const r of results) {
    console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.name}: ${r.details}`);
  }
  console.log(
    `\nAll Muscle Display Evidence Tests Passed: ${allPassed} (${results.filter((r) => r.passed).length}/${results.length})`
  );
  if (!allPassed) {
    process.exit(1);
  }
}
