// DEV-only coach-plan fixtures. Not curriculum data, never shown in coach UI.
import { CURRICULUM_DRILLS } from "../curriculum/index.js";
import { buildSessionComposition, buildCoachSessionPlan } from "../engines/index.js";

/* ----------------------------------------------------------------------------
   7E.16 DEV-ONLY COACH PLAN TEST CASES
   Built from real sessionComposer output on real evidence — not hand-faked
   SessionComposition objects — so these exercise the real pipeline end to end.
---------------------------------------------------------------------------- */
export function cpDaysAgoIso(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}
export function cpMkEv(overrides) {
  return {
    id: "test",
    goalkeeperId: "gk_devtest_cp",
    conceptId: "test-concept",
    drillId: null,
    sessionId: null,
    timestamp: cpDaysAgoIso(1),
    phase: "out_of_possession",
    failureSource: null,
    actionResult: "success",
    actionQuality: "effective",
    confidence: "medium",
    coachNoteHi: null,
    observedLevel: null,
    source: "drill",
    ...overrides,
  };
}

export const CP_READY_POSITION_EVIDENCE = [1, 2, 3].map((i) =>
  cpMkEv({ id: `cp_ready_${i}`, conceptId: "ready-position", drillId: "gk-ready-01", observedLevel: 1, actionQuality: "effective", actionResult: "success" })
);
const CP_BASIC_HANDLING_POSITION_GAP = [1, 2].map((i) =>
  cpMkEv({ id: `cp_handling_${i}`, conceptId: "basic-handling", drillId: "gk-handling-01", observedLevel: 1, actionQuality: "ineffective", actionResult: "failure", failureSource: "position" })
);
const CP_ONE_V_ONE_INFO_GAP = [1, 2].map((i) =>
  cpMkEv({ id: `cp_1v1_${i}`, conceptId: "one-v-one", drillId: "gk-1v1-04", observedLevel: 5, actionQuality: "ineffective", actionResult: "failure", failureSource: "information" })
);
const CP_LOW_DIVING_EXEC_GAP = [1, 2].map((i) =>
  cpMkEv({ id: `cp_lowdive_${i}`, conceptId: "low-diving", drillId: "gk-lowdive-04", observedLevel: 5, actionQuality: "ineffective", actionResult: "failure", failureSource: "execution" })
);
const CP_PASSING_POOR_RESULT_GOOD_ACTION = [1, 2].map((i) =>
  cpMkEv({ id: `cp_pass_${i}`, conceptId: "passing-distribution", drillId: "gk-pass-04", observedLevel: 5, actionQuality: "effective", actionResult: "failure", failureSource: "execution" })
);
const CP_ANGLE_GOOD_RESULT_WEAK_ACTION = [1, 2].map((i) =>
  cpMkEv({ id: `cp_angle_${i}`, conceptId: "high-balls-crosses", drillId: "gk-cross-04", observedLevel: 5, actionQuality: "ineffective", actionResult: "success", failureSource: "position" })
);
const CP_READY_STABLE_L6 = [1, 2, 3].map((i) =>
  cpMkEv({ id: `cp_l6_${i}`, conceptId: "ready-position", drillId: "gk-ready-05", observedLevel: 6, source: "game_test", actionQuality: "effective", actionResult: "success" })
);

export function cpBuildPlan(request, evidenceList) {
  const composition = buildSessionComposition({ request, evidenceList, now: Date.now() });
  const plan = buildCoachSessionPlan({ composition, now: Date.now() });
  return { composition, plan };
}

export const DEV_COACH_PLAN_TEST_CASES = [
  // A. single-concept session -> title uses concept title
  {
    label: "A. single-concept title",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 45, primaryConceptId: "ready-position" },
    evidenceList: CP_READY_POSITION_EVIDENCE,
    check: ({ plan }) => plan.sessionTitleHi.includes("तैयार स्थिति और Set होना"),
  },
  // B. multi-concept, long session -> thread collapses duplicate main-learning
  {
    label: "B. thread collapses duplicate main-learning",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 90, primaryConceptId: "ready-position" },
    evidenceList: CP_READY_POSITION_EVIDENCE,
    check: ({ plan }) => !plan.sessionThreadHi.includes("बनाओ → बनाओ"),
  },
  // C. information-gap -> coach focus tells coach not to give the answer early
  {
    label: "C. information-gap coach focus",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "one-v-one" },
    evidenceList: CP_ONE_V_ONE_INFO_GAP,
    check: ({ plan }) => plan.coachFocusHi.includes("answer जल्दी मत दें"),
  },
  // D. position-gap -> coach focus mentions Position before Action
  {
    label: "D. position-gap coach focus",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "basic-handling" },
    evidenceList: CP_BASIC_HANDLING_POSITION_GAP,
    check: ({ plan }) => plan.coachFocusHi.includes("Position और movement"),
  },
  // E. decision block -> intervention guide protects decision before answer
  // (ready-position's real levels are [1,2,3,4,6] — it has no Level-5 drill
  // at all, so it can never produce a literal role:'decision' block; one-v-one
  // genuinely has one at gk-1v1-04)
  {
    label: "E. decision intervention protects decision",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "one-v-one" },
    evidenceList: CP_ONE_V_ONE_INFO_GAP,
    check: ({ plan }) => plan.blocks.some((b) => b.role === "decision" && b.interventionGuideHi.includes("Action से पहले answer न दें")),
  },
  // F. execution-gap -> intervention guide protects correct decision from technical-result judgement
  {
    label: "F. execution-gap intervention protects decision from technical result",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "low-diving" },
    evidenceList: CP_LOW_DIVING_EXEC_GAP,
    check: ({ plan }) => plan.blocks.some((b) => b.interventionGuideHi.includes("Action quality पर feedback दें")),
  },
  // G. poor-result-good-action -> warning protects against regression
  {
    label: "G. poor-result-good-action warning",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "passing-distribution" },
    evidenceList: CP_PASSING_POOR_RESULT_GOOD_ACTION,
    check: ({ plan }) => plan.planWarnings.some((w) => w.includes("regression न मानें")),
  },
  // H. good-result-weak-action -> warning protects against false mastery
  {
    label: "H. good-result-weak-action warning",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "high-balls-crosses" },
    evidenceList: CP_ANGLE_GOOD_RESULT_WEAK_ACTION,
    check: ({ plan }) => plan.planWarnings.some((w) => w.includes("mastery न मानें")),
  },
  // I. low-confidence composition with a game-test block -> game-test warning added
  {
    label: "I. low-confidence game-test warning",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "ready-position" },
    evidenceList: CP_READY_POSITION_EVIDENCE, // weightedEvidenceCount modest -> not high confidence
    check: ({ plan, composition }) =>
      !composition.blocks.some((b) => b.sessionRole === "game-test") ||
      composition.compositionConfidence !== "low" ||
      plan.planWarnings.some((w) => w.includes("Game Test को final judgement")),
  },
  // J. closing questions -> maximum 3, game-test questions preferred
  {
    label: "J. closing questions capped at 3, game-test preferred",
    request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "ready-position" },
    evidenceList: CP_READY_POSITION_EVIDENCE,
    check: ({ plan, composition }) => {
      if (plan.closingQuestionsHi.length > 3) return false;
      const gameTestBlock = composition.blocks.find((b) => b.sessionRole === "game-test");
      if (!gameTestBlock) return true;
      const gtDrill = CURRICULUM_DRILLS.find((d) => d.id === gameTestBlock.drillId);
      if (!gtDrill || !gtDrill.coachQuestionsHi || gtDrill.coachQuestionsHi.length === 0) return true;
      return plan.closingQuestionsHi.includes(gtDrill.coachQuestionsHi[0]);
    },
  },
];
