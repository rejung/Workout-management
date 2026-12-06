/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Canonical Exercise Musculoskeletal Relation Table (VNext Recommendation Engine - Phase 1)
 *
 * Defines the shared kinesiological relation table for muscle involvement,
 * torso stabilization demands, and movement plane profiles for foundation exercises.
 *
 * Strict Architectural Invariants:
 * 1. 6 Foundation Candidates (Phase 1):
 *    - bench_press
 *    - overhead_press
 *    - squat
 *    - deadlift
 *    - barbell_row
 *    - running
 * 2. Distinct Musculoskeletal Profiles:
 *    - Bench Press vs OHP: Share anterior deltoid & triceps, but distinct primary target, plane,
 *      and torso support (bench vs free standing overhead).
 *    - Barbell Row: Pulling prime movers (latissimus dorsi, upper back) vs bent-over posture
 *      stabilizers (erector spinae, hamstrings, gluteals) preserved separately.
 *    - Squat vs Deadlift: Squat (knee-dominant, quadriceps & gluteals primary, compressive axial load);
 *      Deadlift (hip hinge posterior chain, gluteals & hamstrings primary, lumbar flexion moment resistance).
 *    - Conventional Deadlift ≠ Romanian Deadlift: RDL is not assumed to be the same variant.
 *    - Running: Explicitly includes calves (종아리) as primary locomotive target.
 *    - Erector Spinae ≠ Axial / Systemic Load: Local erector spinae demand is explicitly separated
 *      from systemic central fatigue or whole-body compressive load.
 * 3. Pure Qualitative Roles:
 *    - Strictly 'primary-target' | 'synergist' | 'stabilizer'.
 *    - ZERO arbitrary numeric percentages, fatigue weights, or recovery formulas.
 * 4. Explicit Lookup Results:
 *    - Unsupported exercises, unconfirmed variations, and empty inputs return explicit
 *      discriminated statuses. NEVER return empty muscle sets or zero burden.
 * 5. Pure Immutability: Deeply frozen relation table and lookup returns.
 */

import {
  ExerciseMusculoskeletalProfile,
  ExerciseMusculoskeletalLookupResult,
} from '../types/exerciseMusculoskeletalProfile.types';

// =========================================================================
// 1. Foundation Candidate Relation Table (Frozen SSOT)
// =========================================================================

export const CANONICAL_EXERCISE_MUSCULOSKELETAL_PROFILES: Readonly<
  Record<string, ExerciseMusculoskeletalProfile>
> = Object.freeze({
  // -----------------------------------------------------------------------
  // Bench Press (벤치프레스)
  // -----------------------------------------------------------------------
  bench_press: Object.freeze({
    exerciseId: 'bench_press',
    canonicalName: '벤치프레스',
    movementPlane: '수평 밀기 (Horizontal Pressing)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'pectoralis-major',
        role: 'primary-target',
        functionalRoleDescription: '상완골 수평 내전 및 굴곡을 주도하는 흉근 주동',
      }),
      Object.freeze({
        regionId: 'anterior-deltoid',
        role: 'synergist',
        functionalRoleDescription: '수평 프레싱 프론트 모션 협력 동원',
      }),
      Object.freeze({
        regionId: 'triceps-brachii',
        role: 'synergist',
        functionalRoleDescription: '주관절 신전 및 최종 락아웃 협력',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '평평한 벤치가 등과 척추 후면을 지지하여 척추에 작용하는 축성 압축 및 전단 모멘트가 지지면으로 분산됨. 흉곽 아치 유지 및 견갑골 안정화를 위한 체간 장력이 작용함.',
      erectorSpinaeContext:
        '척추기립근은 벤치 위에서 흉요추 아치 자세를 유지하는 정적 지지 역할을 수행하며, 스탠딩 리프트의 축성 지탱 부하와 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'bench-supported',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '플랫 바벨 벤치프레스 기준. 인클라인/덤벨 프레스와는 관여 각도와 자유도 안정화 요구가 상이함.',
    }),
    interpretationNotes:
      'OHP와 전면삼각근 및 삼두근 관여를 공유하나, 수평 프레싱 궤적과 벤치 지지로 인해 몸통 지지 요구 및 주동근이 뚜렷이 구별됨. 피로 가중치나 회복 시간 수치 산출에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Overhead Press (오버헤드 프레스)
  // -----------------------------------------------------------------------
  overhead_press: Object.freeze({
    exerciseId: 'overhead_press',
    canonicalName: '오버헤드 프레스',
    movementPlane: '수직 밀기 (Vertical Pressing)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'anterior-deltoid',
        role: 'primary-target',
        functionalRoleDescription: '상완 수직 거상 및 굴곡을 주도하는 어깨 전면 주동',
      }),
      Object.freeze({
        regionId: 'lateral-deltoid',
        role: 'synergist',
        functionalRoleDescription: '상완 외전 및 상방 궤적 보조 협력',
      }),
      Object.freeze({
        regionId: 'triceps-brachii',
        role: 'synergist',
        functionalRoleDescription: '주관절 신전 및 두상(overhead) 락아웃 협력',
      }),
      Object.freeze({
        regionId: 'upper-back-scapular',
        role: 'synergist',
        functionalRoleDescription: '견갑골 상방 회전 및 흉곽 밀착 안정화 (승모근/전거근)',
      }),
      Object.freeze({
        regionId: 'erector-spinae',
        role: 'stabilizer',
        functionalRoleDescription: '직립 상태에서 요추 과신전을 방지하고 척추 중립을 유지하는 자세 유지',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'high-isometric-stabilization',
      description:
        '외부 지지대 없이 서 있는 상태에서 머리 위로 바벨을 밀어 올리므로, 요추 중립을 유지하고 과신전을 제어하기 위한 복강내압과 체간 등척성 브레이싱이 요구됨.',
      erectorSpinaeContext:
        '척추기립근이 체간 중립 유지를 위한 정적 안정근으로 동원되나, 이 국소 근육 관여를 전신 축성 부하(axial-systemic-loading)와 동일시하지 않음.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '스탠딩 바벨 OHP 기준. 시티드 OHP나 머신 숄더 프레스와 같은 등받이 지지 변형과 구분됨.',
    }),
    interpretationNotes:
      '벤치프레스와 전면 어깨·삼두 관여를 공유하지만 수직 궤적 및 서 있는 몸통 지지 요구에서 명확히 분리됨. 정밀한 피로 점수로 환산되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Squat (스쿼트)
  // -----------------------------------------------------------------------
  squat: Object.freeze({
    exerciseId: 'squat',
    canonicalName: '스쿼트',
    movementPlane: '무릎 중심 하체 복합 (Knee-Dominant Lower Body Compound)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'quadriceps',
        role: 'primary-target',
        functionalRoleDescription: '슬관절 신전 모멘트를 주도하는 대퇴사두근 주동',
      }),
      Object.freeze({
        regionId: 'gluteals',
        role: 'primary-target',
        functionalRoleDescription: '고관절 신전 및 골반 안정화를 담당하는 대둔근 주동',
      }),
      Object.freeze({
        regionId: 'hamstrings',
        role: 'synergist',
        functionalRoleDescription: '고관절 신전 보조 및 슬관절 동적 안정화 협력',
      }),
      Object.freeze({
        regionId: 'calves',
        role: 'stabilizer',
        functionalRoleDescription: '발목 관절 족저굴곡 및 지면 지지 기저면 안정화',
      }),
      Object.freeze({
        regionId: 'erector-spinae',
        role: 'stabilizer',
        functionalRoleDescription: '상체 전경 토크에 대항하여 척추 중립 신전을 수호하는 등척성 안정화',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'high-isometric-stabilization',
      description:
        '상체 상부에 위치한 바벨로 인해 척추 전반에 축성 압축력과 전방 굴곡 모멘트가 작용하여, 척추기립근과 복벽의 등척성 브레이싱이 요구됨.',
      erectorSpinaeContext:
        '척추기립근의 정적 지지 요구가 존재하나, 이는 척추 신전 모멘트 저항이며 전신 축성 부하(axial systemic loading)를 척추기립근 단독 피로로 환원하지 않음.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '바벨 백스쿼트 기준. 레그프레스나 핵스쿼트 등 머신 지지 하체 운동과 구분됨.',
    }),
    interpretationNotes:
      '데드리프트와 후면사슬 및 몸통 지지를 공유하지만, 슬관절 굴곡 각도와 대퇴사두근의 주된 동원에서 뚜렷이 구분됨.',
  }),

  // -----------------------------------------------------------------------
  // Deadlift (데드리프트)
  // -----------------------------------------------------------------------
  deadlift: Object.freeze({
    exerciseId: 'deadlift',
    canonicalName: '데드리프트',
    movementPlane: '고관절 힌지 후면사슬 (Hip Hinge Posterior Chain)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'gluteals',
        role: 'primary-target',
        functionalRoleDescription: '고관절 신전 종말 락아웃을 주도하는 둔근 주동',
      }),
      Object.freeze({
        regionId: 'hamstrings',
        role: 'primary-target',
        functionalRoleDescription: '고관절 신전 토크를 생성하는 햄스트링 복합 주동',
      }),
      Object.freeze({
        regionId: 'erector-spinae',
        role: 'stabilizer',
        functionalRoleDescription: '바닥에서 당길 때 발생하는 전방 굴곡 모멘트에 저항하는 등척성 척추 지지',
      }),
      Object.freeze({
        regionId: 'quadriceps',
        role: 'synergist',
        functionalRoleDescription: '바닥에서 바벨을 띄우는 초기 퍼스트 풀 슬관절 신전 협력',
      }),
      Object.freeze({
        regionId: 'upper-back-scapular',
        role: 'stabilizer',
        functionalRoleDescription: '바벨이 몸에서 멀어지지 않도록 견갑 하강 및 흉추 붕괴 방지',
      }),
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'stabilizer',
        functionalRoleDescription: '바벨을 다리에 밀착 유지하기 위한 상완 신전 등척성 안정화',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'high-isometric-stabilization',
      description:
        '바닥의 정지된 중량을 들어 올릴 때 척추 전 영역에 전단 및 굴곡 모멘트가 발생하여 척추기립근 및 체간 코어의 등척성 지지력이 요구됨.',
      erectorSpinaeContext:
        '척추기립근은 척추 중립을 유지하는 자세 안정근이나, 데드리프트의 부하는 전신 및 신경계 축성 맥락을 동반하므로 척추기립근 단일 피로로 동일시하지 않음.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '컨벤셔널 바벨 데드리프트 기준. RDL(로마니안 데드리프트)은 바닥 리셋 없이 햄스트링 신장성 자극에 집중하는 별도 힌지 변형으로, 컨벤셔널 데드리프트와 동일시하지 않음.',
    }),
    interpretationNotes:
      '스쿼트와의 주된 자극 차이(슬관절 중심 vs 고관절 중심)를 구별하며, 등 상부/광배근은 능동적 당기기가 아니라 바벨 제어 안정화 역할로 분류됨.',
  }),

  // -----------------------------------------------------------------------
  // Barbell Row (바벨 로우)
  // -----------------------------------------------------------------------
  barbell_row: Object.freeze({
    exerciseId: 'barbell_row',
    canonicalName: '바벨 로우',
    movementPlane: '수평 당기기 복합 (Horizontal Pulling Compound)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'primary-target',
        functionalRoleDescription: '상완 신전 및 체간 방향 견인을 담당하는 광배근 주동',
      }),
      Object.freeze({
        regionId: 'upper-back-scapular',
        role: 'primary-target',
        functionalRoleDescription: '견갑골 후인 및 흉곽 수축을 담당하는 능형근·승모근 주동',
      }),
      Object.freeze({
        regionId: 'posterior-deltoid',
        role: 'synergist',
        functionalRoleDescription: '상완 수평 외전 협력',
      }),
      Object.freeze({
        regionId: 'biceps-elbow-flexors',
        role: 'synergist',
        functionalRoleDescription: '주관절 굴곡 견인 협력',
      }),
      Object.freeze({
        regionId: 'erector-spinae',
        role: 'stabilizer',
        functionalRoleDescription: '상체를 숙인 벤트오버 자세를 버티기 위한 척추기립근의 지속적 등척성 지지',
      }),
      Object.freeze({
        regionId: 'hamstrings',
        role: 'stabilizer',
        functionalRoleDescription: '고관절 힌지 자세를 지탱하는 햄스트링의 등척성 버팀',
      }),
      Object.freeze({
        regionId: 'gluteals',
        role: 'stabilizer',
        functionalRoleDescription: '골반 경사 유지 및 기저 안정성 확보',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'high-isometric-stabilization',
      description:
        '상체를 숙인 채 중력에 대항하여 중량을 당기므로 척추기립근, 햄스트링, 둔근이 몸통 자세를 유지해야 하는 등척성 지지 요구가 수반됨.',
      erectorSpinaeContext:
        '벤트오버 로우에서는 상체 지지대가 없어 척추기립근이 자세 유지근으로 동원되나, 이는 상체 당기기 주동근(광배/등상부)과 기능적으로 명확히 분리 기록됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '체스트 서포티드 로우(Chest-Supported Row)나 인클라인 벤치 로우는 벤치가 상체를 지지하여 척추기립근 및 몸통 지지 요구가 최소화되지만, 본 프로필은 외부 지지대가 없는 자유 중량 바벨 벤트오버 로우 기준임. 기존 사전에 지지형 로우가 별도 정의되어 있지 않으므로 임의 변형으로 통합하지 않음.',
    }),
    interpretationNotes:
      '상체 당기기 근육(광배/등상부/이두)과 하체-체간 지지 근육(기립근/햄스트링/둔근)을 명확히 구분하여 기록함.',
  }),

  // -----------------------------------------------------------------------
  // Running (러닝)
  // -----------------------------------------------------------------------
  running: Object.freeze({
    exerciseId: 'running',
    canonicalName: '러닝',
    movementPlane: '심폐 보행 이동성 (Cardiovascular Locomotion)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'calves',
        role: 'primary-target',
        functionalRoleDescription: '비복근 및 가자미근의 지속적 족저굴곡 및 지면 반력 추진',
      }),
      Object.freeze({
        regionId: 'quadriceps',
        role: 'synergist',
        functionalRoleDescription: '착지 충격 흡수 및 무릎 신전 지지',
      }),
      Object.freeze({
        regionId: 'hamstrings',
        role: 'synergist',
        functionalRoleDescription: '스윙 페이즈 무릎 굴곡 및 고관절 신전 보조',
      }),
      Object.freeze({
        regionId: 'gluteals',
        role: 'synergist',
        functionalRoleDescription: '보행 추진 및 골반 수평 안정화',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'moderate-dynamic-stabilization',
      description:
        '동적 직립 이동 중 골반과 척추의 회전 및 착지 충격을 완충하기 위한 전신 코어의 동적 자세 제어.',
      erectorSpinaeContext:
        '바벨 축성 하중과 같은 척추 압축 부하가 없으며, 보행 균형을 위한 동적 체간 안정화로 작용함.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'bodyweight-locomotion',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '체중 부하 유산소 이동성 활동. 웨이트 트레이닝 세트 메커니즘을 갖지 않음.',
    }),
    interpretationNotes:
      '하지 추진과 착지 완충에서 종아리(비복근/가자미근)의 핵심 관여를 명시적으로 포함함. 근력 운동 성격이 아니며 심폐/충격 스트레스 맥락에서 하지 근육군이 동원됨.',
  }),

  // -----------------------------------------------------------------------
  // Band Pull-Up (밴드 풀업)
  // -----------------------------------------------------------------------
  band_pull_up: Object.freeze({
    exerciseId: 'band_pull_up',
    canonicalName: '밴드 풀업',
    movementPlane: '수직 당기기 (Vertical Pulling)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'primary-target',
        functionalRoleDescription: '상완골 내전 및 신전을 주도하는 수직 당기기 광배근 주동',
      }),
      Object.freeze({
        regionId: 'biceps-elbow-flexors',
        role: 'synergist',
        functionalRoleDescription: '주관절 굴곡을 보조하는 팔꿈치 굽힘 협력',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'moderate-dynamic-stabilization',
      description:
        '철봉에 매달린 수직 당기기 동작 중 몸통 흔들림을 억제하기 위한 동적 코어 안정화가 수반되며, 밴드 탄성이 하강 구간의 체중 부담을 보조함.',
      erectorSpinaeContext:
        '매달린 자세에서 척추 축성 압축 하중은 작용하지 않으며, 척추기립근과 체간은 과도한 요추 신전을 방지하는 동적 자세 제어 맥락으로 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unknown',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 밴드 풀업(band-pull-up) 전용 프로필. 일반 풀업, 랫 풀 다운, 밴드 딥스와 별도 구분되며 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 밴드 풀업 전용 근육 관여 프로필로, 광배근(주된 대상)과 이두·팔꿈치 굽힘(협력)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Side Lateral Raise (사이드 레터럴 레이즈)
  // -----------------------------------------------------------------------
  lateral_raise: Object.freeze({
    exerciseId: 'lateral_raise',
    canonicalName: '사이드 레터럴 레이즈',
    movementPlane: '견관절 외전 (Shoulder Abduction Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'lateral-deltoid',
        role: 'primary-target',
        functionalRoleDescription: '상완골 외전을 주도하는 측면 삼각근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '단관절 상완 외전 동작으로, 반동 억제를 위한 직립 자세 정렬 외의 축성 척추 하중은 수반하지 않음.',
      erectorSpinaeContext:
        '척추기립근은 서 있는 기본 자세 유지 외의 축성 부하 대상이 아니며, 전신 축성 피로와 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 사이드 레터럴 레이즈(lateral-raise) 전용 프로필. 프론트 레이즈나 벤트오버 레터럴 레이즈와 구분되며 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 사이드 레터럴 레이즈 전용 근육 관여 프로필로, 측면 삼각근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Seated Cable Row (시티드 케이블 로우)
  // -----------------------------------------------------------------------
  seated_cable_row: Object.freeze({
    exerciseId: 'seated_cable_row',
    canonicalName: '시티드 케이블 로우',
    movementPlane: '좌식 수평 당기기 (Seated Horizontal Pulling)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'primary-target',
        functionalRoleDescription: '좌식 수평 견인에서 상완 신전 및 내전을 주도하는 광배근 주동',
      }),
      Object.freeze({
        regionId: 'upper-back-scapular',
        role: 'primary-target',
        functionalRoleDescription: '견갑골 후인 및 등 중앙 수축을 주도하는 승모근 중부·능형근 주동',
      }),
      Object.freeze({
        regionId: 'biceps-elbow-flexors',
        role: 'synergist',
        functionalRoleDescription: '케이블 당기기 중 주관절 굴곡을 보조하는 팔꿈치 굽힘 협력',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'moderate-dynamic-stabilization',
      description:
        '앉은 자세에서 발판 지지와 함께 케이블을 수평으로 당기며, 벤트오버 바벨 로우와 달리 자유 중량 상체 전경 버팀 부하를 수반하지 않음.',
      erectorSpinaeContext:
        '좌식 케이블 당기기 맥락으로 벤트오버 바벨 로우의 척추기립근·몸통 지지 근거를 복사하지 않으며, 전신 축성 부하와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 시티드 케이블 로우(seated-row) 전용 프로필. 벤트오버 바벨 로우 및 체스트 서포티드 로우와 별개로 구분됨.',
    }),
    interpretationNotes:
      '기본 운동 사전의 시티드 케이블 로우 전용 근육 관여 프로필로, 광배근·등 중앙(주된 대상)과 이두·팔꿈치 굽힘(협력)만 연결하며 바벨 로우의 기립근·몸통 지지 근거를 복사하지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Calf Raise (카프 레이즈)
  // -----------------------------------------------------------------------
  calf_raise: Object.freeze({
    exerciseId: 'calf_raise',
    canonicalName: '카프 레이즈',
    movementPlane: '발목 족저굴곡 (Ankle Plantarflexion Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'calves',
        role: 'primary-target',
        functionalRoleDescription: '발목 족저굴곡을 주도하는 비복근·가자미근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '발목 관절 중심의 단관절 족저굴곡 운동으로, 하퇴 후면 국소 자극에 집중되며 체간 굴곡 모멘트 저항이 주된 목적이 아님.',
      erectorSpinaeContext:
        '척추기립근을 주요 지지 부하 대상으로 연결하지 않으며, 전신 축성 피로와 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unknown',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 카프 레이즈(calf-raise-simple) 전용 프로필. 미확인 변형이나 타 하체 종목과 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 카프 레이즈 전용 근육 관여 프로필로, 종아리(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Leg Extension (레그 익스텐션)
  // -----------------------------------------------------------------------
  leg_extension: Object.freeze({
    exerciseId: 'leg_extension',
    canonicalName: '레그 익스텐션',
    movementPlane: '좌식 슬관절 신전 (Seated Knee Extension Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'quadriceps',
        role: 'primary-target',
        functionalRoleDescription: '머신 좌식 단관절 슬관절 신전을 주도하는 대퇴사두근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '등받이가 있는 좌식 머신 단관절 동작으로, 체간이 시트에 지지되어 척추 축성 부하나 별도 몸통 버팀 요구를 수반하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 레그 익스텐션(leg-extension) 전용 프로필. 원레그 변형이나 레그프레스 등 타 하체 종목과 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 레그 익스텐션 전용 근육 관여 프로필로, 대퇴사두근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Leg Curl (레그 컬)
  // -----------------------------------------------------------------------
  leg_curl: Object.freeze({
    exerciseId: 'leg_curl',
    canonicalName: '레그 컬',
    movementPlane: '머신 슬관절 굴곡 (Machine Knee Flexion Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'hamstrings',
        role: 'primary-target',
        functionalRoleDescription: '머신 단관절 슬관절 굴곡을 주도하는 햄스트링 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '패드 지지 머신에서 수행하는 단관절 슬관절 굴곡 동작으로, 고관절 힌지나 척추 축성 지지 부하를 수반하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 힌지 계열 리프트의 척추 지지 맥락과 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 레그 컬(leg-curl) 전용 프로필. 시티드/라잉 별도 변형이나 노르딕 컬과 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 레그 컬 전용 근육 관여 프로필로, 햄스트링(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Triceps Pushdown (트라이셉스 푸쉬다운)
  // -----------------------------------------------------------------------
  triceps_pushdown: Object.freeze({
    exerciseId: 'triceps_pushdown',
    canonicalName: '트라이셉스 푸쉬다운',
    movementPlane: '케이블 주관절 신전 (Cable Elbow Extension Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'triceps-brachii',
        role: 'primary-target',
        functionalRoleDescription: '케이블 고정 궤적 주관절 신전을 주도하는 삼두근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '케이블 단관절 주관절 신전 동작으로, 직립 균형 유지 외의 척추 축성 하중이나 몸통 지지 부하를 수반하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 트라이셉스 푸쉬다운(triceps-pushdown) 전용 프로필. 오버헤드 익스텐션이나 로프 변형 별칭으로 확장하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 트라이셉스 푸쉬다운 전용 근육 관여 프로필로, 삼두근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Chest Fly (펙덱 플라이)
  // -----------------------------------------------------------------------
  chest_fly: Object.freeze({
    exerciseId: 'chest_fly',
    canonicalName: '펙덱 플라이',
    movementPlane: '머신 수평 내전 (Machine Horizontal Adduction Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'pectoralis-major',
        role: 'primary-target',
        functionalRoleDescription: '머신 등받이 지지 상태에서 상완골 수평 내전을 주도하는 대흉근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '등받이가 있는 좌식 머신 단관절 동작으로, 체간이 패드에 지지되어 척추 축성 부하나 별도 몸통 버팀 요구를 수반하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 펙덱 플라이(chest-fly) 전용 프로필. 케이블 플라이(cable-fly)나 덤벨 플라이와 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 펙덱 플라이 전용 근육 관여 프로필로, 대흉근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Biceps Curl (바벨 컬)
  // -----------------------------------------------------------------------
  biceps_curl: Object.freeze({
    exerciseId: 'biceps_curl',
    canonicalName: '바벨 컬',
    movementPlane: '주관절 굴곡 (Barbell Elbow Flexion Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'biceps-elbow-flexors',
        role: 'primary-target',
        functionalRoleDescription: '바벨 주관절 굴곡을 주도하는 이두·팔꿈치 굽힘근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '단관절 주관절 굴곡 동작으로, 반동 억제를 위한 직립 자세 정렬 외의 척추 축성 하중이나 몸통 지지 부하를 연결하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 바벨 컬(biceps-curl) 전용 프로필. 해머 컬(dumbbell-hammer-curl)과 같은 팔꿈치 굽힘근 구획에 집계되나 별도 프로필로 구분하며, 케이블·프리처 컬 등으로 확장하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 바벨 컬 전용 근육 관여 프로필로, 이두·팔꿈치 굽힘근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Dumbbell Hammer Curl (해머 컬)
  // -----------------------------------------------------------------------
  dumbbell_hammer_curl: Object.freeze({
    exerciseId: 'dumbbell_hammer_curl',
    canonicalName: '해머 컬',
    movementPlane: '중립 그립 주관절 굴곡 (Neutral-Grip Elbow Flexion Isolation)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'biceps-elbow-flexors',
        role: 'primary-target',
        functionalRoleDescription: '중립 그립 주관절 굴곡을 주도하는 팔꿈치 굽힘근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '덤벨 단관절 주관절 굴곡 동작으로, 직립 자세 정렬 외의 척추 축성 하중이나 몸통 지지 부하를 연결하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unsupported-free-weight',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 해머 컬(dumbbell-hammer-curl) 전용 프로필. 바벨 컬(biceps-curl)과 별도 프로필로 구분하며, 케이블 해머 컬 등 타 변형으로 확장하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 해머 컬 전용 근육 관여 프로필로, 이두·팔꿈치 굽힘근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Pull-Up (풀업)
  // -----------------------------------------------------------------------
  pull_up: Object.freeze({
    exerciseId: 'pull_up',
    canonicalName: '풀업',
    movementPlane: '수직 당기기 (Vertical Pulling)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'primary-target',
        functionalRoleDescription: '상완골 내전 및 신전을 주도하는 수직 당기기 광배근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '철봉에 매달려 수행하는 수직 당기기 동작으로, 본 프로필에서는 척추 축성 압축 부하나 별도 몸통 지지 역할을 연결하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'unknown',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 풀업(pull-up) 전용 프로필. 밴드 풀업(band-pull-up), 랫 풀 다운(lat-pulldown), 친업 및 그립 변형과 별도 구분되며 임의로 통합하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 풀업 전용 근육 관여 프로필로, 광배근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),

  // -----------------------------------------------------------------------
  // Lat Pulldown (랫 풀 다운)
  // -----------------------------------------------------------------------
  lat_pulldown: Object.freeze({
    exerciseId: 'lat_pulldown',
    canonicalName: '랫 풀 다운',
    movementPlane: '좌식 케이블 수직 당기기 (Seated Cable Vertical Pulling)',
    muscleInvolvements: Object.freeze([
      Object.freeze({
        regionId: 'latissimus-dorsi',
        role: 'primary-target',
        functionalRoleDescription: '좌식 케이블 수직 견인에서 상완골 내전·신전을 주도하는 광배근 주동',
      }),
    ]),
    torsoSupportDemand: Object.freeze({
      demandLevel: 'minimal-external-support',
      description:
        '시트와 대퇴 패드에 지지된 좌식 케이블 수직 당기기 동작으로, 척추 축성 부하나 별도 몸통 지지 역할을 연결하지 않음.',
      erectorSpinaeContext:
        '척추기립근을 관여 근육으로 연결하지 않으며, 전신 축성 피로와 명확히 구별됨.',
    }),
    externalSupportOrVariation: Object.freeze({
      supportType: 'machine-guided',
      isChestSupported: false,
      isReferenceBaselineProfile: true,
      isVariationExplicitlyVerified: true,
      variationDistinctionNotes:
        '기본 운동 사전의 랫 풀 다운(lat-pulldown) 전용 프로필. 풀업, 밴드 풀업 및 그립 변형 별칭으로 확장하지 않음.',
    }),
    interpretationNotes:
      '기본 운동 사전의 랫 풀 다운 전용 근육 관여 프로필로, 광배근(주된 대상)만 연결함. 추천 후보·준비도·가중치 계산에 사용되지 않음.',
  }),
});

// =========================================================================
// 2. Normalization & Lookup Helpers
// =========================================================================

/**
 * Normalizes input strings for token/alias comparison.
 */
function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .trim()
    .replace(/[\s\-_]+/g, '_')
    .replace(/[^a-z0-9_가-힣]/g, '');
}

/**
 * Strips underscores and spacing for compact string matching.
 */
function stripCompact(key: string): string {
  return normalizeKey(key).replace(/_/g, '');
}

/**
 * Known distinct variants that must NOT be silently collapsed into foundation lifts.
 */
interface UnconfirmedVariationRule {
  readonly patterns: readonly string[];
  readonly matchedBaseCandidate: string;
  readonly reason: string;
}

const UNCONFIRMED_VARIATION_RULES: readonly UnconfirmedVariationRule[] = Object.freeze([
  Object.freeze({
    patterns: [
      'chest_supported_row',
      '체스트서포티드로우',
      '체스트서포티드',
      'chest_support',
      'chest_supported',
    ],
    matchedBaseCandidate: 'barbell_row',
    reason:
      '체스트 서포티드 로우는 상체 지지대로 인해 척추기립근 및 몸통 지지 요구가 현저히 감소하는 별도 변형입니다. 외부 지지가 없는 바벨 로우와 동일시할 수 없습니다.',
  }),
  Object.freeze({
    patterns: [
      'rdl',
      'romanian_deadlift',
      'romaniandeadlift',
      '로마니안데드리프트',
      '로마니안',
      'romanian',
      'sumo_deadlift',
      '스모데드리프트',
      'sumo',
      '스모',
    ],
    matchedBaseCandidate: 'deadlift',
    reason:
      '로마니안 데드리프트 및 스모 데드리프트는 가동 범위나 주동/안정근 관여가 상이한 별도 변형입니다. 컨벤셔널 데드리프트와 동일시할 수 없습니다.',
  }),
  Object.freeze({
    patterns: [
      'incline_bench_press',
      'incline_bench',
      '인클라인벤치프레스',
      '인클라인덤벨프레스',
      'incline',
      '인클라인',
      'decline_bench_press',
      '디클라인벤치프레스',
      'decline',
      '디클라인',
    ],
    matchedBaseCandidate: 'bench_press',
    reason:
      '인클라인 프레스는 상완 거상 각도 변화로 쇄골지(상부 흉근) 및 전면 삼각근 관여 비중이 변하는 변형으로, 플랫 벤치프레스와 동일시할 수 없습니다.',
  }),
  Object.freeze({
    patterns: [
      'seated_overhead_press',
      'seated_ohp',
      '시티드오버헤드프레스',
      '시티드ohp',
      'seated',
      '시티드',
      'seated_press',
      '시티드프레스',
    ],
    matchedBaseCandidate: 'overhead_press',
    reason:
      '시티드 OHP는 시트 지지로 인해 입식 직립 체간 안정화 요구가 감소하는 변형으로, 스탠딩 바벨 OHP와 동일시할 수 없습니다.',
  }),
  Object.freeze({
    patterns: [
      'front_squat',
      '프론트스쿼트',
      'front',
      '프론트',
    ],
    matchedBaseCandidate: 'squat',
    reason:
      '프론트 스쿼트는 상체 직립각 유지 및 대퇴사두근 집중도가 상이한 전면 바벨 거치 변형으로, 백스쿼트와 동일시할 수 없습니다.',
  }),
]);

/**
 * Checks whether the input text matches any known unconfirmed variation rule.
 */
function findVariationMatch(text: string): UnconfirmedVariationRule | null {
  const stripped = stripCompact(text);
  if (!stripped) return null;

  for (const rule of UNCONFIRMED_VARIATION_RULES) {
    if (
      rule.patterns.some((pat) => {
        const cleanPat = stripCompact(pat);
        return stripped === cleanPat || stripped.includes(cleanPat);
      })
    ) {
      return rule;
    }
  }
  return null;
}

/**
 * Supported alias mappings to the 6 canonical profiles.
 */
const ALIAS_TO_CANONICAL_ID: Readonly<Record<string, string>> = Object.freeze({
  // Bench Press
  bench_press: 'bench_press',
  bench: 'bench_press',
  flat_bench_press: 'bench_press',
  benchpress: 'bench_press',
  벤치프레스: 'bench_press',
  벤치: 'bench_press',
  플랫벤치프레스: 'bench_press',
  플랫_벤치프레스: 'bench_press',

  // Overhead Press
  overhead_press: 'overhead_press',
  overheadpress: 'overhead_press',
  ohp: 'overhead_press',
  standing_overhead_press: 'overhead_press',
  standing_ohp: 'overhead_press',
  오버헤드프레스: 'overhead_press',
  오버헤드_프레스: 'overhead_press',

  // Squat
  squat: 'squat',
  back_squat: 'squat',
  barbell_squat: 'squat',
  스쿼트: 'squat',
  백스쿼트: 'squat',
  바벨스쿼트: 'squat',
  바벨_스쿼트: 'squat',

  // Deadlift (Conventional)
  deadlift: 'deadlift',
  conventional_deadlift: 'deadlift',
  barbell_deadlift: 'deadlift',
  데드리프트: 'deadlift',
  컨벤셔널데드리프트: 'deadlift',
  컨벤셔널_데드리프트: 'deadlift',

  // Barbell Row
  barbell_row: 'barbell_row',
  barbellrow: 'barbell_row',
  bent_over_row: 'barbell_row',
  bentoverrow: 'barbell_row',
  row: 'barbell_row',
  바벨로우: 'barbell_row',
  바벨_로우: 'barbell_row',
  벤트오버로우: 'barbell_row',
  벤트오버_로우: 'barbell_row',

  // Running
  running: 'running',
  run: 'running',
  jogging: 'running',
  outdoor_run: 'running',
  treadmill: 'running',
  러닝: 'running',
  달리기: 'running',
  조깅: 'running',
  트레드밀: 'running',

  // Band Pull-Up (strictly scoped to band pull-up only)
  band_pull_up: 'band_pull_up',
  band_pullup: 'band_pull_up',
  bandpullup: 'band_pull_up',
  밴드_풀업: 'band_pull_up',
  밴드풀업: 'band_pull_up',

  // Side Lateral Raise (strictly scoped to side lateral raise only)
  lateral_raise: 'lateral_raise',
  lateralraise: 'lateral_raise',
  side_lateral_raise: 'lateral_raise',
  sidelateralraise: 'lateral_raise',
  사이드_레터럴_레이즈: 'lateral_raise',
  사이드레터럴레이즈: 'lateral_raise',

  // Seated Cable Row (strictly scoped to dictionary seated-row / 시티드 케이블 로우 only)
  seated_row: 'seated_cable_row',
  seated_cable_row: 'seated_cable_row',
  seatedcablerow: 'seated_cable_row',
  시티드_케이블_로우: 'seated_cable_row',
  시티드케이블로우: 'seated_cable_row',

  // Calf Raise (strictly scoped to dictionary calf-raise-simple / 카프 레이즈 only)
  calf_raise_simple: 'calf_raise',
  calf_raise: 'calf_raise',
  calfraise: 'calf_raise',
  카프_레이즈: 'calf_raise',
  카프레이즈: 'calf_raise',

  // Leg Extension (strictly scoped to dictionary leg-extension / 레그 익스텐션 only)
  leg_extension: 'leg_extension',
  legextension: 'leg_extension',
  레그_익스텐션: 'leg_extension',
  레그익스텐션: 'leg_extension',

  // Leg Curl (strictly scoped to dictionary leg-curl / 레그 컬 only)
  leg_curl: 'leg_curl',
  legcurl: 'leg_curl',
  레그_컬: 'leg_curl',
  레그컬: 'leg_curl',

  // Triceps Pushdown (strictly scoped to dictionary triceps-pushdown / 트라이셉스 푸쉬다운 only)
  triceps_pushdown: 'triceps_pushdown',
  tricepspushdown: 'triceps_pushdown',
  트라이셉스_푸쉬다운: 'triceps_pushdown',
  트라이셉스푸쉬다운: 'triceps_pushdown',

  // Chest Fly (strictly scoped to dictionary chest-fly / 펙덱 플라이 (Chest Fly) only)
  chest_fly: 'chest_fly',
  chestfly: 'chest_fly',
  펙덱_플라이: 'chest_fly',
  펙덱플라이: 'chest_fly',

  // Biceps Curl (strictly scoped to dictionary biceps-curl / 바벨 컬 (Biceps Curl) only)
  biceps_curl: 'biceps_curl',
  bicepscurl: 'biceps_curl',
  바벨_컬: 'biceps_curl',
  바벨컬: 'biceps_curl',

  // Dumbbell Hammer Curl (strictly scoped to dictionary dumbbell-hammer-curl / 해머 컬 (Hammer Curl) only)
  dumbbell_hammer_curl: 'dumbbell_hammer_curl',
  dumbbellhammercurl: 'dumbbell_hammer_curl',
  hammer_curl: 'dumbbell_hammer_curl',
  hammercurl: 'dumbbell_hammer_curl',
  해머_컬: 'dumbbell_hammer_curl',
  해머컬: 'dumbbell_hammer_curl',

  // Pull-Up (strictly scoped to dictionary pull-up / 풀업 (Pull-Up) only)
  pull_up: 'pull_up',
  pullup: 'pull_up',
  풀업: 'pull_up',

  // Lat Pulldown (strictly scoped to dictionary lat-pulldown / 랫 풀 다운 (Lat Pulldown) only)
  lat_pulldown: 'lat_pulldown',
  latpulldown: 'lat_pulldown',
  랫_풀_다운: 'lat_pulldown',
  랫풀다운: 'lat_pulldown',
});

// =========================================================================
// 3. Pure Lookup Function
// =========================================================================

/**
 * Retrieves the ExerciseMusculoskeletalProfile for a given exercise ID or name.
 *
 * Strict Taxonomy:
 * - 'supported': Matched one of the 6 canonical foundation exercises.
 * - 'unconfirmed-variation': Known distinct variant (e.g. chest-supported row, RDL, incline bench)
 *   that must not be collapsed into foundation lifts.
 * - 'unsupported': Unrecognized exercise, unknown modifier in parentheses, or outside the 6 foundation exercises.
 *   (NEVER returns empty muscle sets or zero burden).
 * - 'empty-input': Query string is empty or whitespace.
 */
export function getExerciseMusculoskeletalProfile(
  exerciseIdOrName: string
): ExerciseMusculoskeletalLookupResult {
  if (!exerciseIdOrName || !exerciseIdOrName.trim()) {
    return Object.freeze({
      status: 'empty-input',
      reason: '운동 식별자 또는 이름이 비어 있습니다.',
    });
  }

  const rawKey = exerciseIdOrName.trim();

  // 1. Detect parenthesized components BEFORE stripping or normalizing
  const parenMatch = rawKey.match(/^(.*?)\(([^)]+)\)(.*)$/);

  if (parenMatch) {
    const basePart = (parenMatch[1] + ' ' + parenMatch[3]).trim();
    const bracketContent = parenMatch[2].trim();
    const combinedContent = `${basePart} ${bracketContent}`.trim();

    // Check if the bracket content is a verified exact bilingual synonym for the exact same canonical profile first
    // (allows confirmed dictionary entries such as "시티드 케이블 로우 (Seated Cable Row)" without weakening substring variation guards)
    const normBase = normalizeKey(basePart);
    const normBracket = normalizeKey(bracketContent);
    const baseCanonicalId = ALIAS_TO_CANONICAL_ID[normBase];
    const bracketCanonicalId = ALIAS_TO_CANONICAL_ID[normBracket];

    if (
      baseCanonicalId &&
      bracketCanonicalId &&
      baseCanonicalId === bracketCanonicalId &&
      CANONICAL_EXERCISE_MUSCULOSKELETAL_PROFILES[baseCanonicalId]
    ) {
      // Confirmed exact bilingual synonym match (e.g., "벤치프레스 (Bench Press)", "시티드 케이블 로우 (Seated Cable Row)")
      return Object.freeze({
        status: 'supported',
        profile: CANONICAL_EXERCISE_MUSCULOSKELETAL_PROFILES[baseCanonicalId],
      });
    }

    // Check if bracket content, base part, or combined string indicates an unconfirmed variation
    const variationMatch =
      findVariationMatch(bracketContent) ||
      findVariationMatch(combinedContent) ||
      findVariationMatch(basePart);

    if (variationMatch) {
      return Object.freeze({
        status: 'unconfirmed-variation',
        queriedKey: rawKey,
        matchedBaseCandidate: variationMatch.matchedBaseCandidate,
        reason: variationMatch.reason,
      });
    }

    // If the bracket modifier cannot be verified as an identical bilingual alias,
    // do NOT arbitrarily assume or collapse it into the base lift. Return unsupported.
    return Object.freeze({
      status: 'unsupported',
      queriedKey: rawKey,
      reason: `운동 '${rawKey}'의 괄호 수식어 '${bracketContent}'은(는) 검증된 단순 한영 병기 표기가 아니며 기본 운동 프로필과 일치하지 않습니다. 기본 변형으로 임의 확정하지 않고 미지원 처리합니다.`,
    });
  }

  // 2. No parentheses: Check exact supported canonical ID or alias first
  // (exact equality only — never substring — so confirmed dictionary IDs like 'seated-row' work while variations remain quarantined)
  const normalized = normalizeKey(rawKey);
  const canonicalId = ALIAS_TO_CANONICAL_ID[normalized];
  if (canonicalId && CANONICAL_EXERCISE_MUSCULOSKELETAL_PROFILES[canonicalId]) {
    return Object.freeze({
      status: 'supported',
      profile: CANONICAL_EXERCISE_MUSCULOSKELETAL_PROFILES[canonicalId],
    });
  }

  // 3. Guard against unconfirmed variations
  const variationMatch = findVariationMatch(rawKey);
  if (variationMatch) {
    return Object.freeze({
      status: 'unconfirmed-variation',
      queriedKey: rawKey,
      matchedBaseCandidate: variationMatch.matchedBaseCandidate,
      reason: variationMatch.reason,
    });
  }

  // 4. Fallback to explicit unsupported status
  return Object.freeze({
    status: 'unsupported',
    queriedKey: rawKey,
    reason: `운동 '${rawKey}'은(는) 근골격계 관계표 지원 대상 종목(벤치프레스, OHP, 스쿼트, 데드리프트, 바벨 로우, 러닝, 밴드 풀업, 사이드 레터럴 레이즈, 시티드 케이블 로우, 카프 레이즈, 레그 익스텐션, 레그 컬, 트라이셉스 푸쉬다운, 펙덱 플라이, 바벨 컬, 해머 컬, 풀업, 랫 풀 다운)에 포함되지 않은 미지원 운동입니다. 부담 제로(부하 없음)로 해석할 수 없습니다.`,
  });
}
