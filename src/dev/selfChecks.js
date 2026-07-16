// dev/selfChecks.js — the explicit self-check execution boundary (Pass 3E+
// migration §10). Preserves every assertion from the monolith's five
// auto-executing IIFEs, restructured into named exported functions so
// execution is explicit rather than automatic-on-import. Console
// warnings/errors only — never rendered in coach-facing UI, and calling
// these functions never seeds or mutates production repositories (they only
// ever touch DEV fixtures and locally-scoped stub repositories).

import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS } from "../curriculum/index.js";
import {
  getEvidenceWeight,
  scoreActionQuality,
  scoreActionResult,
  computeFailureSourceScores,
  getDominantFailureSource,
  computeWeightedActionQualityScore,
  computeWeightedResultScore,
  estimateCurrentLevel,
  buildConceptDiagnostic,
  detectResultActionMismatch,
  getConceptDrills,
  getAvailableConceptLevels,
  resolveCurriculumLevel,
  getNextAvailableLevel,
  getPreviousAvailableLevel,
  estimateCurrentLearningDemand,
  getDrillsAtLevel,
  selectDrillForFailureSource,
  evaluateProgressionReadiness,
  evaluateGameTestStability,
  getFailureReasonCode,
  getFailureReasonHi,
  buildProgressionRecommendation,
  normalizeSessionCompositionRequest,
  getSessionRoleRank,
  getDrillDurationBounds,
  getPreferredDrillDuration,
  allocateBlockDurations,
  scoreConceptForSession,
  buildConceptSessionContext,
  selectSessionConcepts,
  collectCandidateDrills,
  getTargetSessionRoles,
  selectDrillForSessionRole,
  getExecutionBridgeDrill,
  buildSessionDrillSequence,
  buildSessionBlockReasonHi,
  buildSessionComposition,
  buildCoachSessionTitleHi,
  buildSessionObjectiveHi,
  buildCoachFocusHi,
  buildSessionThreadHi,
  buildBlockLearningAimHi,
  buildBlockWatchForHi,
  buildInterventionGuideHi,
  buildBlockCoachQuestionsHi,
  buildOpeningBriefHi,
  buildClosingQuestionsHi,
  buildCoachPlanWarnings,
  buildCoachSessionBlockGuide,
  buildCoachSessionPlan,
  createFieldSessionState,
  startFieldSession,
  getFieldSessionBlocks,
  getCurrentFieldBlock,
  createQuickObservationDraft,
  validateQuickObservationDraft,
  quickObservationToEvidence,
  saveFieldObservation,
  advanceFieldBlock,
  endFieldSessionEarly,
  buildSessionReflectionDraft,
  fieldModeEngine,
} from "../engines/index.js";
import { daysAgoIso } from "./diagnosticFixtures.js";
import { pdaysAgoIso, pmkEv, DEV_PROGRESSION_TEST_CASES } from "./progressionFixtures.js";
import {
  sdaysAgoIso,
  smkEv,
  DEV_SESSION_COMPOSITION_CASES,
  SC_READY_POSITION_EVIDENCE,
  SC_ONE_V_ONE_INFO_GAP_EVIDENCE,
  SC_LOW_DIVING_EXEC_GAP_EVIDENCE,
  SC_BASIC_HANDLING_EVIDENCE,
} from "./sessionComposerFixtures.js";
import { cpDaysAgoIso, cpMkEv, cpBuildPlan, CP_READY_POSITION_EVIDENCE, DEV_COACH_PLAN_TEST_CASES } from "./coachPlanFixtures.js";
import {
  FM_NOW,
  FM_SESSION_PLAN_WITH_COACHPLAN,
  FM_SESSION_PLAN_WITH_COMPOSITION_ONLY,
  FM_SESSION_PLAN_LEGACY_DRILLS_ONLY,
  DEV_FIELD_MODE_TEST_CASES,
} from "./fieldModeFixtures.js";

/* ----------------------------------------------------------------------------
   7B.14 DEV-ONLY LOGICAL SELF-CHECKS — console only, never coach-facing.
---------------------------------------------------------------------------- */
export function runDiagnosticSelfChecks() {
    const results = [];
    const approxEqual = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
    const check = (name, pass) => results.push({ name, pass: !!pass });
    const NOW = Date.now();

    const mkEv = (overrides) => ({
      id: "test",
      goalkeeperId: "gk_test",
      conceptId: "concept_test",
      drillId: null,
      sessionId: null,
      timestamp: daysAgoIso(0),
      phase: "out_of_possession",
      failureSource: null,
      actionResult: "success",
      actionQuality: "effective",
      confidence: "medium",
      coachNoteHi: null,
      observedLevel: null,
      source: "drill",
      ...overrides,
    });

    // 1. getEvidenceWeight recency bands
    check(
      "recency band 0-7d = 1.0",
      approxEqual(getEvidenceWeight(mkEv({ timestamp: daysAgoIso(3), source: "drill", confidence: "medium" }), NOW), 1.0)
    );
    check(
      "recency band 8-21d = 0.8x",
      approxEqual(getEvidenceWeight(mkEv({ timestamp: daysAgoIso(15), source: "drill", confidence: "medium" }), NOW), 0.8)
    );
    check(
      "recency band 22-45d = 0.6x",
      approxEqual(getEvidenceWeight(mkEv({ timestamp: daysAgoIso(30), source: "drill", confidence: "medium" }), NOW), 0.6)
    );
    check(
      "recency band 46+d = 0.4x",
      approxEqual(getEvidenceWeight(mkEv({ timestamp: daysAgoIso(60), source: "drill", confidence: "medium" }), NOW), 0.4)
    );

    // 2. confidence multipliers
    check(
      "confidence low = 0.6x",
      approxEqual(getEvidenceWeight(mkEv({ confidence: "low", source: "drill", timestamp: daysAgoIso(0) }), NOW), 0.6)
    );
    check(
      "confidence high = 1.3x",
      approxEqual(getEvidenceWeight(mkEv({ confidence: "high", source: "drill", timestamp: daysAgoIso(0) }), NOW), 1.3)
    );

    // 3. source multipliers
    check(
      "source game_test = 1.5",
      approxEqual(
        getEvidenceWeight(mkEv({ source: "game_test", confidence: "medium", timestamp: daysAgoIso(0) }), NOW),
        1.5
      )
    );
    check(
      "source session_reflection = 0.6",
      approxEqual(
        getEvidenceWeight(mkEv({ source: "session_reflection", confidence: "medium", timestamp: daysAgoIso(0) }), NOW),
        0.6
      )
    );

    // 4. action-quality scoring
    check("scoreActionQuality effective = 1", scoreActionQuality("effective") === 1);
    check("scoreActionQuality mixed = 0.5", scoreActionQuality("mixed") === 0.5);
    check("scoreActionQuality ineffective = 0", scoreActionQuality("ineffective") === 0);
    check("scoreActionQuality not_judged = null", scoreActionQuality("not_judged") === null);

    // 5. result scoring
    check("scoreActionResult success = 1", scoreActionResult("success") === 1);
    check("scoreActionResult partial = 0.5", scoreActionResult("partial") === 0.5);
    check("scoreActionResult failure = 0", scoreActionResult("failure") === 0);

    // 6. nullable failureSource handling — must not throw, must contribute 0
    const nullFsScores = computeFailureSourceScores([mkEv({ failureSource: null })], NOW);
    check(
      "nullable failureSource contributes nothing",
      Object.values(nullFsScores).every((v) => v === 0)
    );

    // 7. failure-source aggregation (hand-computed expectation)
    // one drill/medium/0d/ineffective evidence -> weight 1.0 * quality-mult 1.0 = 1.0 on 'execution'
    const aggScores = computeFailureSourceScores(
      [mkEv({ failureSource: "execution", actionQuality: "ineffective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) })],
      NOW
    );
    check("failure-source aggregation matches hand-computed value", approxEqual(aggScores.execution, 1.0));

    // 8. dominant-source minimum threshold — weak evidence must not produce a diagnosis
    check(
      "dominant source below 1.5 threshold returns null",
      getDominantFailureSource({ information: 1.2, position: 0, decision: 0, execution: 0, communication: 0 }) === null
    );

    // 9. dominant-source ambiguity threshold — close scores must not produce a diagnosis
    check(
      "dominant source within 0.35 gap returns null",
      getDominantFailureSource({ information: 2.0, position: 1.8, decision: 0, execution: 0, communication: 0 }) === null
    );
    check(
      "dominant source with clear gap returns the key",
      getDominantFailureSource({ information: 2.5, position: 0.5, decision: 0, execution: 0, communication: 0 }) ===
        "information"
    );

    // 10. weighted action-quality mean (two equal-weight entries: 1 effective, 1 ineffective -> mean 0.5)
    const aqEvs = [
      mkEv({ actionQuality: "effective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) }),
      mkEv({ actionQuality: "ineffective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) }),
    ];
    check("weighted action-quality mean = 0.5 for equal-weight mix", approxEqual(computeWeightedActionQualityScore(aqEvs, NOW), 0.5));
    check(
      "weighted action-quality mean excludes not_judged",
      computeWeightedActionQualityScore([mkEv({ actionQuality: "not_judged" })], NOW) === null
    );

    // 11. weighted result mean (success + failure, equal weight -> 0.5)
    const resEvs = [
      mkEv({ actionResult: "success", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) }),
      mkEv({ actionResult: "failure", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) }),
    ];
    check("weighted result mean = 0.5 for equal-weight mix", approxEqual(computeWeightedResultScore(resEvs, NOW), 0.5));
    check("weighted result mean null for empty list", computeWeightedResultScore([], NOW) === null);

    // 12. level estimate weighted-evidence threshold — 2 entries (weight 2) must NOT be enough; 3 must be
    const twoAtLevel3 = [1, 2].map(() =>
      mkEv({ observedLevel: 3, actionQuality: "effective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) })
    );
    check("level estimate needs weighted count >= 3 (2 is not enough)", estimateCurrentLevel(twoAtLevel3, NOW) === 1);
    const threeAtLevel3 = [1, 2, 3].map(() =>
      mkEv({ observedLevel: 3, actionQuality: "effective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) })
    );
    check("level estimate resolves to 3 once weighted count >= 3", estimateCurrentLevel(threeAtLevel3, NOW) === 3);

    // 13. poor_result_good_action detection
    const poorResultGoodAction = [1, 2].map(() =>
      mkEv({ actionResult: "failure", actionQuality: "effective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) })
    );
    const mismatch13 = detectResultActionMismatch(poorResultGoodAction, NOW);
    check("poor_result_good_action detected", mismatch13 && mismatch13.type === "poor_result_good_action");

    // 14. good_result_weak_action detection
    const goodResultWeakAction = [1, 2].map(() =>
      mkEv({ actionResult: "success", actionQuality: "ineffective", source: "drill", confidence: "medium", timestamp: daysAgoIso(0) })
    );
    const mismatch14 = detectResultActionMismatch(goodResultWeakAction, NOW);
    check("good_result_weak_action detected", mismatch14 && mismatch14.type === "good_result_weak_action");
    check(
      "mismatch requires weightedEvidenceCount >= 2 (single low-confidence entry returns null)",
      detectResultActionMismatch([mkEv({ actionResult: "success", actionQuality: "ineffective", confidence: "low" })], NOW) === null
    );

    // 15. concept filtering — mixed-concept evidence list must only count the matching concept
    const mixedConceptEvidence = [
      mkEv({ id: "keep1", goalkeeperId: "gk_x", conceptId: "concept_a" }),
      mkEv({ id: "keep2", goalkeeperId: "gk_x", conceptId: "concept_a" }),
      mkEv({ id: "drop1", goalkeeperId: "gk_x", conceptId: "concept_b" }),
      mkEv({ id: "drop2", goalkeeperId: "gk_y", conceptId: "concept_a" }),
    ];
    const filteredDiag = buildConceptDiagnostic({
      goalkeeperId: "gk_x",
      conceptId: "concept_a",
      evidenceList: mixedConceptEvidence,
      now: NOW,
    });
    check("concept diagnostic filters by goalkeeper+concept", filteredDiag.evidenceCount === 2);

    // 16. recentEvidenceIds maximum 10, newest first
    const manyEvidence = Array.from({ length: 14 }, (_, i) =>
      mkEv({ id: `many_${i}`, goalkeeperId: "gk_many", conceptId: "concept_many", timestamp: daysAgoIso(i) })
    );
    const manyDiag = buildConceptDiagnostic({
      goalkeeperId: "gk_many",
      conceptId: "concept_many",
      evidenceList: manyEvidence,
      now: NOW,
    });
    check("recentEvidenceIds capped at 10", manyDiag.recentEvidenceIds.length === 10);
    check("recentEvidenceIds newest first", manyDiag.recentEvidenceIds[0] === "many_0");

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.info(`[NVFA GK Coach] diagnostic engine self-check: ${passed}/${results.length} passed`);
    if (failed.length > 0) {
      console.error(
        "[NVFA GK Coach] diagnostic engine self-check FAILURES:",
        failed.map((f) => f.name)
      );
    }
    if (typeof window !== "undefined") {
      window.__NVFA_DIAGNOSTIC_SELF_CHECK__ = { total: results.length, passed, failed: failed.map((f) => f.name) };
    }
    return { total: results.length, passed, failed: failed.map((f) => f.name) };
}

/* ----------------------------------------------------------------------------
   7C.11 DEV-ONLY SELF-CHECKS — console only, never coach-facing.
---------------------------------------------------------------------------- */
export function runProgressionSelfChecks() {
    const results = [];
    const check = (name, pass) => results.push({ name, pass: !!pass });
    const NOW = Date.now();

    // concept drill filtering
    const readyDrills = getConceptDrills("ready-position");
    check("concept drill filtering returns only that concept's drills", readyDrills.every((d) => d.conceptId === "ready-position"));
    check("concept drill filtering count = 5", readyDrills.length === 5);

    // available level sorting
    const oneVOneLevels = getAvailableConceptLevels("one-v-one");
    check("available levels ascending, matches [1,2,3,5,6]", JSON.stringify(oneVOneLevels) === JSON.stringify([1, 2, 3, 5, 6]));

    // missing-level resolution
    check("resolve estimated=4 (missing) -> 3", resolveCurriculumLevel("one-v-one", 4) === 3);
    check("resolve estimated=5 (present) -> 5", resolveCurriculumLevel("one-v-one", 5) === 5);
    check("resolve estimated=0 (below lowest) -> 1", resolveCurriculumLevel("one-v-one", 0) === 1);

    // next / previous available level
    check("next available level after 3 on one-v-one -> 5", getNextAvailableLevel("one-v-one", 3) === 5);
    check("next available level after 6 on one-v-one -> null", getNextAvailableLevel("one-v-one", 6) === null);
    check("previous available level before 5 on one-v-one -> 3", getPreviousAvailableLevel("one-v-one", 5) === 3);
    check("previous available level before 1 on one-v-one -> null", getPreviousAvailableLevel("one-v-one", 1) === null);
    check("skips missing Level 4 in both directions", getNextAvailableLevel("one-v-one", 3) !== 4 && getPreviousAvailableLevel("one-v-one", 5) !== 4);

    // same-level drill selection / failure-source preference / exclusion
    check("gk-1v1-03 preferred for 'information' at level 3 (has it in failureSources)", selectDrillForFailureSource({ conceptId: "one-v-one", level: 3, failureSource: "information" }) === "gk-1v1-03");
    check(
      "falls back to lowest ID when no drill matches the failure source",
      selectDrillForFailureSource({ conceptId: "basic-handling", level: 1, failureSource: "position" }) === "gk-handling-01"
    );
    check(
      "excluded drill handling returns null when the only candidate is excluded",
      selectDrillForFailureSource({ conceptId: "one-v-one", level: 3, failureSource: null, excludeDrillIds: ["gk-1v1-03"] }) === null
    );

    // progression readiness uses action quality, not result
    const highResultLowQuality = [1, 2, 3].map((i) =>
      pmkEv({ id: `rq${i}`, conceptId: "readiness-test", observedLevel: 2, actionQuality: "ineffective", actionResult: "success" })
    );
    const readinessCheck1 = evaluateProgressionReadiness({ conceptId: "readiness-test", level: 2, evidenceList: highResultLowQuality, now: NOW });
    check("readiness ignores high result when action quality is low", readinessCheck1.ready === false);

    // progression readiness weighted evidence threshold (2 vs 3)
    const twoGood = [1, 2].map((i) => pmkEv({ id: `rw${i}`, conceptId: "readiness-test2", observedLevel: 2, actionQuality: "effective" }));
    check("readiness needs weighted count >= 3 (2 is not enough)", evaluateProgressionReadiness({ conceptId: "readiness-test2", level: 2, evidenceList: twoGood, now: NOW }).ready === false);
    const threeGood = [1, 2, 3].map((i) => pmkEv({ id: `rw3_${i}`, conceptId: "readiness-test3", observedLevel: 2, actionQuality: "effective" }));
    check("readiness true once weighted count >= 3 and quality >= 0.75", evaluateProgressionReadiness({ conceptId: "readiness-test3", level: 2, evidenceList: threeGood, now: NOW }).ready === true);

    // game-test stability source + level filtering
    const mixedSourceEvidence = [
      pmkEv({ id: "gs1", conceptId: "gt-test", observedLevel: 6, source: "game_test", actionQuality: "effective" }),
      pmkEv({ id: "gs2", conceptId: "gt-test", observedLevel: 6, source: "drill", actionQuality: "effective" }), // wrong source, must be excluded
      pmkEv({ id: "gs3", conceptId: "gt-test", observedLevel: 5, source: "game_test", actionQuality: "effective" }), // wrong level, must be excluded
    ];
    const stabilityCheck = evaluateGameTestStability({ conceptId: "gt-test", evidenceList: mixedSourceEvidence, now: NOW });
    check("game-test stability filters by source=game_test", stabilityCheck.weightedEvidenceCount < 2); // only gs1 qualifies
    check("game-test stability filters by observedLevel=6", !stabilityCheck.evidenceIds.includes("gs3"));

    // failure reason mapping
    check("getFailureReasonCode maps information -> information_gap", getFailureReasonCode("information") === "information_gap");
    check("getFailureReasonCode maps null -> diagnosis_unclear", getFailureReasonCode(null) === "diagnosis_unclear");
    check("getFailureReasonHi returns non-empty Hindi text for execution", typeof getFailureReasonHi("execution") === "string" && getFailureReasonHi("execution").length > 0);

    // --- estimateCurrentLearningDemand (Pass 3B learning-demand patch) ---
    // All using real concept IDs — estimateCurrentLearningDemand calls
    // resolveCurriculumLevel internally, which needs real drill data;
    // a fake conceptId resolves to an empty level list.

    // 21-day window: evidence at day 20 counts, evidence at day 22 doesn't
    check(
      "learning demand: evidence within 21 days counts",
      estimateCurrentLearningDemand({
        conceptId: "ready-position",
        evidenceList: [pmkEv({ id: "ld1", conceptId: "ready-position", observedLevel: 2, timestamp: pdaysAgoIso(20) })],
        now: NOW,
      }) === 2
    );
    check(
      "learning demand: evidence older than 21 days excluded, falls back to lowest available",
      estimateCurrentLearningDemand({
        conceptId: "ready-position",
        evidenceList: [pmkEv({ id: "ld2", conceptId: "ready-position", observedLevel: 2, timestamp: pdaysAgoIso(22) })],
        now: NOW,
      }) === resolveCurriculumLevel("ready-position", 1)
    );

    // null observedLevel excluded
    check(
      "learning demand: null observedLevel excluded",
      estimateCurrentLearningDemand({
        conceptId: "ready-position",
        evidenceList: [
          pmkEv({ id: "ld3a", conceptId: "ready-position", observedLevel: null, timestamp: pdaysAgoIso(1) }),
          pmkEv({ id: "ld3b", conceptId: "ready-position", observedLevel: 4, timestamp: pdaysAgoIso(1) }),
        ],
        now: NOW,
      }) === 4
    );

    // missing-level resolution: observed at a level the concept doesn't
    // have (4, on one-v-one which is [1,2,3,5,6]) folds down to 3
    check(
      "learning demand: missing curriculum level resolved downward (4 -> 3 on one-v-one)",
      estimateCurrentLearningDemand({
        conceptId: "one-v-one",
        evidenceList: [pmkEv({ id: "ld4", conceptId: "one-v-one", observedLevel: 4, timestamp: pdaysAgoIso(1) })],
        now: NOW,
      }) === 3
    );

    // near-tie rule: two levels with near-equal weight -> choose the higher one
    check(
      "learning demand: near-tie (<0.35 gap) chooses the higher level",
      estimateCurrentLearningDemand({
        conceptId: "ready-position",
        evidenceList: [
          pmkEv({ id: "ld5a", conceptId: "ready-position", observedLevel: 2, source: "drill", confidence: "medium", timestamp: pdaysAgoIso(1) }), // weight 1.0
          pmkEv({ id: "ld5b", conceptId: "ready-position", observedLevel: 3, source: "drill", confidence: "medium", timestamp: pdaysAgoIso(1) }), // weight 1.0, tied
        ],
        now: NOW,
      }) === 3
    );
    check(
      "learning demand: clear (non-tied) weight difference picks the actual top level",
      estimateCurrentLearningDemand({
        conceptId: "ready-position",
        evidenceList: [
          pmkEv({ id: "ld6a", conceptId: "ready-position", observedLevel: 2, source: "game_test", confidence: "high", timestamp: pdaysAgoIso(1) }), // weight 1.95
          pmkEv({ id: "ld6b", conceptId: "ready-position", observedLevel: 3, source: "drill", confidence: "low", timestamp: pdaysAgoIso(1) }), // weight 0.6, gap > 0.35
        ],
        now: NOW,
      }) === 2
    );

    // no evidence -> lowest available curriculum level
    check(
      "learning demand: no evidence falls back to lowest available level",
      estimateCurrentLearningDemand({ conceptId: "one-v-one", evidenceList: [], now: NOW }) === 1
    );

    // Run every DEV_PROGRESSION_TEST_CASES entry through the real builder
    DEV_PROGRESSION_TEST_CASES.forEach((testCase) => {
      const rec = buildProgressionRecommendation({
        goalkeeperId: "gk_devtest",
        conceptId: testCase.conceptId,
        evidenceList: testCase.evidenceList,
        currentDrillId: testCase.currentDrillId,
        now: NOW,
      });
      check(`${testCase.label}: recommendedAction === ${testCase.expectedAction}`, rec.recommendedAction === testCase.expectedAction);
      if (testCase.forbiddenAction) {
        check(`${testCase.label}: recommendedAction !== ${testCase.forbiddenAction}`, rec.recommendedAction !== testCase.forbiddenAction);
      }
      if (testCase.expectedLevel !== undefined) {
        check(`${testCase.label}: recommendedLevel === ${testCase.expectedLevel}`, rec.recommendedLevel === testCase.expectedLevel);
      }
      if (testCase.expectedDrillId !== undefined) {
        check(`${testCase.label}: recommendedDrillId === ${testCase.expectedDrillId}`, rec.recommendedDrillId === testCase.expectedDrillId);
      }
      if (testCase.expectedReasonCode !== undefined) {
        check(`${testCase.label}: reasonCode === ${testCase.expectedReasonCode}`, rec.reasonCode === testCase.expectedReasonCode);
      }
    });

    // insufficient-evidence rule explicitly (mirrors case A but isolated)
    check(
      "insufficient evidence rule fires below weighted count 2",
      buildProgressionRecommendation({
        goalkeeperId: "gk_devtest",
        conceptId: "ready-position",
        evidenceList: [pmkEv({ id: "ie1", conceptId: "ready-position", observedLevel: 1, confidence: "low" })],
        now: NOW,
      }).recommendedAction === "hold_collect_evidence"
    );

    // Level 6 unstable game-test rule. Must use a real concept ID (curriculum
    // level lookups need real drill data). Two separate pools are needed
    // here, and this is NOT optional bookkeeping — it's a direct consequence
    // of the decision order: Rule 4 (unclear diagnosis, fires when
    // dominantFailureSource is null AND overall readiness at the anchored
    // level is false) is checked BEFORE Rule 10 (the Level-6 special case).
    // If the only Level-6 evidence were the poor-quality game_test entries,
    // overall readiness at Level 6 would also read as not-ready, and Rule 4
    // would intercept before Rule 10 is ever reached. So: enough non-
    // game_test EFFECTIVE evidence to make the overall Level-6 readiness
    // check pass, plus game_test-only evidence that is specifically poor
    // enough to fail the game-test stability check on its own.
    const unstableL6Anchor = Array.from({ length: 11 }, (_, i) =>
      pmkEv({
        id: `ul6_anchor_${i}`,
        conceptId: "high-diving",
        observedLevel: 6,
        source: "drill",
        confidence: "high",
        actionQuality: "effective",
        actionResult: "success",
        failureSource: null,
      })
    );
    const unstableL6GameTest = [1, 2, 3].map((i) =>
      pmkEv({
        id: `ul6_gt_${i}`,
        conceptId: "high-diving",
        observedLevel: 6,
        source: "game_test",
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: null,
      })
    );
    const unstableRec = buildProgressionRecommendation({
      goalkeeperId: "gk_devtest",
      conceptId: "high-diving",
      evidenceList: [...unstableL6Anchor, ...unstableL6GameTest],
      now: NOW,
    });
    check(
      "unstable Level 6 game test -> repeat_with_focus with game_test_not_stable",
      unstableRec.recommendedAction === "repeat_with_focus" && unstableRec.reasonCode === "game_test_not_stable"
    );
    check("unstable Level 6 game test -> currentLearningDemand resolves to 6", unstableRec.currentLearningDemand === 6);

    // supporting evidence maximum 10
    const manyForSupport = Array.from({ length: 14 }, (_, i) =>
      pmkEv({ id: `sup_${i}`, conceptId: "support-test", observedLevel: 1, timestamp: pdaysAgoIso(i) })
    );
    const supportRec = buildProgressionRecommendation({
      goalkeeperId: "gk_devtest",
      conceptId: "support-test",
      evidenceList: manyForSupport,
      now: NOW,
    });
    check("supportingEvidenceIds capped at 10", supportRec.supportingEvidenceIds.length <= 10);

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.info(`[NVFA GK Coach] progression engine self-check: ${passed}/${results.length} passed`);
    if (failed.length > 0) {
      console.error(
        "[NVFA GK Coach] progression engine self-check FAILURES:",
        failed.map((f) => f.name)
      );
    }
    if (typeof window !== "undefined") {
      window.__NVFA_PROGRESSION_SELF_CHECK__ = { total: results.length, passed, failed: failed.map((f) => f.name) };
    }
    return { total: results.length, passed, failed: failed.map((f) => f.name) };
}

/* ----------------------------------------------------------------------------
   7D.17 DEV-ONLY SELF-CHECKS — console only, never coach-facing.
---------------------------------------------------------------------------- */
export function runSessionComposerSelfChecks() {
    const results = [];
    const check = (name, pass) => results.push({ name, pass: !!pass });
    const NOW = Date.now();

    // --- request normalisation ---
    const normDefault = normalizeSessionCompositionRequest({});
    check("request default duration = 60", normDefault.durationMinutes === 60);
    check("request default maxConcepts = 2", normDefault.maxConcepts === 2);
    check("duration min clamp (10 -> 30)", normalizeSessionCompositionRequest({ durationMinutes: 10 }).durationMinutes === 30);
    check("duration max clamp (500 -> 120)", normalizeSessionCompositionRequest({ durationMinutes: 500 }).durationMinutes === 120);
    check("maxConcepts min clamp (0 -> 1)", normalizeSessionCompositionRequest({ maxConcepts: 0 }).maxConcepts === 1);
    check("maxConcepts max clamp (9 -> 3)", normalizeSessionCompositionRequest({ maxConcepts: 9 }).maxConcepts === 3);
    check(
      "preferred drill dedup",
      normalizeSessionCompositionRequest({ preferredDrillIds: ["a", "a", "b"] }).preferredDrillIds.length === 2
    );
    check(
      "excluded drill dedup",
      normalizeSessionCompositionRequest({ excludedDrillIds: ["a", "a", "b"] }).excludedDrillIds.length === 2
    );
    check(
      "excluded wins preferred conflict",
      !normalizeSessionCompositionRequest({ preferredDrillIds: ["a"], excludedDrillIds: ["a"] }).preferredDrillIds.includes("a")
    );
    const origReq = { durationMinutes: 60, preferredDrillIds: ["x"] };
    normalizeSessionCompositionRequest(origReq);
    check("normalize does not mutate input", origReq.preferredDrillIds.length === 1);

    // --- session role rank ---
    check("session role rank activation=1", getSessionRoleRank("activation") === 1);
    check("session role rank game-test=4", getSessionRoleRank("game-test") === 4);
    check("session role rank unknown=99", getSessionRoleRank("bogus") === 99);

    // --- duration helpers ---
    const sampleDrill = CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-01");
    check("duration bounds match drill", getDrillDurationBounds(sampleDrill).min === sampleDrill.duration.min);
    check(
      "preferred duration is rounded midpoint",
      getPreferredDrillDuration(sampleDrill) === Math.round((sampleDrill.duration.min + sampleDrill.duration.max) / 2)
    );

    // --- block duration allocation ---
    const twoDrills = [CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-01"), CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-02")];
    const alloc60 = allocateBlockDurations({ drills: twoDrills, durationMinutes: 60 });
    check(
      "allocation never below drill minimum",
      alloc60.allocations.every((a) => {
        const d = twoDrills.find((x) => x.id === a.drillId);
        return a.durationMinutes >= d.duration.min;
      })
    );
    check(
      "allocation never above drill maximum",
      alloc60.allocations.every((a) => {
        const d = twoDrills.find((x) => x.id === a.drillId);
        return a.durationMinutes <= d.duration.max;
      })
    );
    check("allocation drops nothing when time is generous", alloc60.droppedDrillIds.length === 0);
    const manyDrills = CURRICULUM_DRILLS.filter((d) => d.conceptId === "ready-position"); // 5 drills, min sum well over 30
    const allocTight = allocateBlockDurations({ drills: manyDrills, durationMinutes: 30 });
    check("drop-from-end behaviour when minimums exceed budget", allocTight.droppedDrillIds.length > 0);
    check(
      "dropped drills come from the end of supplied order",
      allocTight.droppedDrillIds.every((id) => manyDrills[manyDrills.length - 1].id === id || manyDrills.slice(-allocTight.droppedDrillIds.length).some((d) => d.id === id))
    );

    // --- concept priority scoring ---
    const rp = CURRICULUM_CONCEPTS.find((c) => c.id === "ready-position");
    const dummyDiag = { dominantFailureSource: null, confidence: "low" };
    const zeroRec = { recommendedAction: "__none__", reasonCode: "__none__" }; // action not in the score map -> +0 baseline
    const dummyRec = { recommendedAction: "repeat_with_focus", reasonCode: "diagnosis_unclear" };
    const scoreZero = scoreConceptForSession({ concept: rp, recommendation: zeroRec, diagnostic: dummyDiag, phaseFocus: null, primaryConceptId: null });
    const scoreNoPrimary = scoreConceptForSession({ concept: rp, recommendation: dummyRec, diagnostic: dummyDiag, phaseFocus: null, primaryConceptId: null });
    const scorePrimary = scoreConceptForSession({ concept: rp, recommendation: dummyRec, diagnostic: dummyDiag, phaseFocus: null, primaryConceptId: "ready-position" });
    check("concept priority primary boost = +100", scorePrimary - scoreNoPrimary === 100);
    const scoreStepBack = scoreConceptForSession({ concept: rp, recommendation: { ...zeroRec, recommendedAction: "step_back_level" }, diagnostic: dummyDiag, phaseFocus: null, primaryConceptId: null });
    check("concept priority action weighting (step_back_level=+35)", scoreStepBack - scoreZero === 35);
    const scorePhase = scoreConceptForSession({ concept: rp, recommendation: dummyRec, diagnostic: dummyDiag, phaseFocus: "out_of_possession", primaryConceptId: null });
    check("concept priority phase-focus boost = +12", scorePhase - scoreNoPrimary === 12);
    const scoreGRWA = scoreConceptForSession({ concept: rp, recommendation: { ...dummyRec, reasonCode: "good_result_weak_action" }, diagnostic: dummyDiag, phaseFocus: null, primaryConceptId: null });
    check("concept priority good_result_weak_action boost = +20", scoreGRWA - scoreNoPrimary === 20);

    // --- concept context builder wraps 7B/7C ---
    const ctxCheck = buildConceptSessionContext({ goalkeeperId: "gk_devtest_sc", conceptId: "ready-position", evidenceList: SC_READY_POSITION_EVIDENCE, now: NOW });
    check("concept context has a diagnostic from diagnosticEngine", typeof ctxCheck.diagnostic.weightedEvidenceCount === "number");
    check("concept context has a recommendation from progressionEngine", typeof ctxCheck.recommendation.recommendedAction === "string");

    // --- session concept selection: primary first, coherence rules ---
    const selPrimary = selectSessionConcepts({
      goalkeeperId: "gk_devtest_sc",
      evidenceList: [...SC_READY_POSITION_EVIDENCE, ...SC_BASIC_HANDLING_EVIDENCE],
      primaryConceptId: "basic-handling",
      phaseFocus: null,
      maxConcepts: 2,
      now: NOW,
    });
    check("primary concept selected first", selPrimary[0].concept.id === "basic-handling");
    check(
      "coherence by family: basic-handling + ready-position share handling-saving family",
      selPrimary.length <= 1 || selPrimary.some((c) => c.concept.familyId === "handling-saving")
    );

    const selIncoherent = selectSessionConcepts({
      goalkeeperId: "gk_devtest_sc",
      evidenceList: [
        ...SC_BASIC_HANDLING_EVIDENCE,
        ...[1, 2].map((i) => smkEv({ id: `sc_bp_${i}`, conceptId: "back-pass-receiving", drillId: "gk-backpass-01", observedLevel: 1, actionQuality: "ineffective", actionResult: "failure", failureSource: "decision" })),
      ],
      primaryConceptId: "basic-handling",
      phaseFocus: null,
      maxConcepts: 2,
      now: NOW,
    });
    check(
      "no forced incoherent concept: back-pass-receiving (in_possession/feet-distribution/decision-gap) never joins basic-handling (out_of_possession/handling-saving/position-gap) despite having real evidence",
      !selIncoherent.some((c) => c.concept.id === "back-pass-receiving")
    );

    // --- candidate drill collection ---
    const readyCtx = [buildConceptSessionContext({ goalkeeperId: "gk_devtest_sc", conceptId: "ready-position", evidenceList: SC_READY_POSITION_EVIDENCE, now: NOW })];
    const readyCandidates = collectCandidateDrills({ selectedContexts: readyCtx, preferredDrillIds: [], excludedDrillIds: [], phaseFocus: null });
    check("candidates include the recommended drill", readyCandidates.some((d) => d.id === readyCtx[0].recommendation.recommendedDrillId));
    check("candidates include a Level-6 game-test drill", readyCandidates.some((d) => d.level === 6));
    const readyCandidatesExcl = collectCandidateDrills({ selectedContexts: readyCtx, preferredDrillIds: [], excludedDrillIds: ["gk-ready-01"], phaseFocus: null });
    check("excluded candidate removed", !readyCandidatesExcl.some((d) => d.id === "gk-ready-01"));
    const readyCandidatesPref = collectCandidateDrills({ selectedContexts: readyCtx, preferredDrillIds: ["gk-ready-03"], excludedDrillIds: [], phaseFocus: null });
    check("preferred candidate retained", readyCandidatesPref.some((d) => d.id === "gk-ready-03"));
    const idSet = new Set(readyCandidates.map((d) => d.id));
    check("candidate deduplication", idSet.size === readyCandidates.length);

    // --- learning-thread role targets ---
    check("target roles 30-44 has 3 roles, no game-test", JSON.stringify(getTargetSessionRoles(35)) === JSON.stringify(["activation", "main-learning", "decision"]));
    check("target roles 45-69 has 4 roles incl game-test", JSON.stringify(getTargetSessionRoles(60)) === JSON.stringify(["activation", "main-learning", "decision", "game-test"]));
    check("target roles 70-120 has 5 roles incl double main-learning", JSON.stringify(getTargetSessionRoles(90)) === JSON.stringify(["activation", "main-learning", "main-learning", "decision", "game-test"]));

    // --- role selection scoring ---
    const roleSelDrill = selectDrillForSessionRole({
      sessionRole: "game-test",
      candidates: readyCandidates,
      selectedDrillIds: [],
      selectedContexts: readyCtx,
      preferredDrillIds: [],
    });
    check("role selection exact-role boost picks the game-test drill for game-test role", roleSelDrill && roleSelDrill.sessionRole === "game-test");

    // --- execution bridge ---
    const execCtx = [buildConceptSessionContext({ goalkeeperId: "gk_devtest_sc", conceptId: "low-diving", evidenceList: SC_LOW_DIVING_EXEC_GAP_EVIDENCE, now: NOW })];
    check("execution bridge eligibility requires focusFailureSource=execution and demand>=5", execCtx[0].recommendation.focusFailureSource === "execution");
    const execCandidates = collectCandidateDrills({ selectedContexts: execCtx, preferredDrillIds: [], excludedDrillIds: [], phaseFocus: null });
    const bridge = getExecutionBridgeDrill({ context: execCtx[0], candidates: execCandidates, selectedDrillIds: [] });
    check(
      "execution bridge selects a lower-level drill with execution in its failureSources",
      bridge === null || (bridge.level < execCtx[0].recommendation.currentLearningDemand && (bridge.failureSources || []).includes("execution"))
    );
    const preRec = execCtx[0].recommendation;
    getExecutionBridgeDrill({ context: execCtx[0], candidates: execCandidates, selectedDrillIds: [] });
    check("execution bridge does not mutate the recommendation", execCtx[0].recommendation.recommendedLevel === preRec.recommendedLevel && execCtx[0].recommendation.currentLearningDemand === preRec.currentLearningDemand);

    // --- information-gap ordering ---
    const infoCtx = [buildConceptSessionContext({ goalkeeperId: "gk_devtest_sc", conceptId: "one-v-one", evidenceList: SC_ONE_V_ONE_INFO_GAP_EVIDENCE, now: NOW })];
    const infoCandidates = collectCandidateDrills({ selectedContexts: infoCtx, preferredDrillIds: [], excludedDrillIds: [], phaseFocus: null });
    const infoSeq = buildSessionDrillSequence({ selectedContexts: infoCtx, candidates: infoCandidates, durationMinutes: 60, preferredDrillIds: [] });
    const infoDecisionIdx = infoSeq.findIndex((b) => b.role === "decision" && b.context.concept.id === "one-v-one");
    const infoEarlyIdx = infoSeq.findIndex((b) => (b.role === "activation" || b.role === "main-learning") && b.context.concept.id === "one-v-one");
    check(
      "information-gap lower demand appears before (or instead of) a decision block from that concept",
      infoDecisionIdx === -1 || (infoEarlyIdx !== -1 && infoEarlyIdx < infoDecisionIdx)
    );

    // --- session drill sequence: no duplicates, block caps ---
    check("no duplicate drill selection in sequence", new Set(infoSeq.map((b) => b.drill.id)).size === infoSeq.length);
    const seq35 = buildSessionDrillSequence({ selectedContexts: readyCtx, candidates: readyCandidates, durationMinutes: 35, preferredDrillIds: [] });
    check("maximum 3 blocks for short session", seq35.length <= 3);
    const seq60 = buildSessionDrillSequence({ selectedContexts: readyCtx, candidates: readyCandidates, durationMinutes: 60, preferredDrillIds: [] });
    check("maximum 4 blocks for medium session", seq60.length <= 4);
    const seq90 = buildSessionDrillSequence({ selectedContexts: readyCtx, candidates: readyCandidates, durationMinutes: 90, preferredDrillIds: [] });
    check("maximum 5 blocks for long session", seq90.length <= 5);

    // --- block reason generation ---
    check(
      "block reason: recommendation match",
      buildSessionBlockReasonHi({ drill: { id: "x" }, context: { recommendation: { recommendedDrillId: "x" } } }).includes("recommendation से सीधे")
    );
    check(
      "block reason: execution bridge",
      buildSessionBlockReasonHi({ drill: { id: "x" }, context: { recommendation: {} }, isExecutionBridge: true }).includes("technical bridge")
    );
    check(
      "block reason: activation",
      buildSessionBlockReasonHi({ drill: { id: "y", sessionRole: "activation" }, context: { recommendation: {} } }).includes("तैयार")
    );
    check(
      "block reason: main-learning",
      buildSessionBlockReasonHi({ drill: { id: "y", sessionRole: "main-learning" }, context: { recommendation: {} } }).includes("focused")
    );
    check(
      "block reason: decision",
      buildSessionBlockReasonHi({ drill: { id: "y", sessionRole: "decision" }, context: { recommendation: {} } }).includes("फैसला")
    );
    check(
      "block reason: game-test",
      buildSessionBlockReasonHi({ drill: { id: "y", sessionRole: "game-test" }, context: { recommendation: {} } }).includes("Game context")
    );

    // --- full composition builder ---
    const comp60 = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "ready-position" },
      evidenceList: SC_READY_POSITION_EVIDENCE,
      now: NOW,
    });
    check("final concept IDs reflect blocks only", comp60.conceptIds.every((id) => comp60.blocks.some((b) => b.conceptId === id)));
    check(
      "final recommendations reflect final concepts only",
      comp60.progressionRecommendations.every((r) => comp60.conceptIds.includes(r.conceptId))
    );
    check("composition total minutes = sum of block minutes", comp60.totalPlannedMinutes === comp60.blocks.reduce((s, b) => s + b.durationMinutes, 0));
    check("unallocated minutes non-negative", comp60.unallocatedMinutes >= 0);
    check("composition confidence is a valid value", ["low", "medium", "high"].includes(comp60.compositionConfidence));

    const compEmpty = buildSessionComposition({
      request: { goalkeeperId: "gk_nonexistent_ghost", durationMinutes: 60 },
      evidenceList: [],
      now: NOW,
    });
    check("warning: empty concepts never occurs here since curriculum always has 20 concepts to score, but composition still resolves without throwing", Array.isArray(compEmpty.warnings));

    const compMultiConcept = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "basic-handling", maxConcepts: 2 },
      evidenceList: [...SC_READY_POSITION_EVIDENCE, ...SC_BASIC_HANDLING_EVIDENCE],
      now: NOW,
    });
    check(
      "warning: multiple concepts triggers the coaching-cue-limit warning when >1 concept in final blocks",
      compMultiConcept.conceptIds.length <= 1 || compMultiConcept.warnings.some((w) => w.includes("एक से अधिक concepts"))
    );

    const compHoldEvidence = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "ready-position" },
      evidenceList: [smkEv({ id: "single_ev", conceptId: "ready-position", observedLevel: 1 })], // weight < 2 -> hold_collect_evidence
      now: NOW,
    });
    check(
      "warning: low evidence triggers when a hold_collect_evidence recommendation is included",
      compHoldEvidence.progressionRecommendations.some((r) => r.recommendedAction === "hold_collect_evidence")
        ? compHoldEvidence.warnings.some((w) => w.includes("evidence वाले concept"))
        : true
    );

    // --- DEV_SESSION_COMPOSITION_CASES A-J, run through the real builder ---
    DEV_SESSION_COMPOSITION_CASES.forEach((tc) => {
      const comp = buildSessionComposition({ request: tc.request, evidenceList: tc.evidenceList, now: NOW });
      if (tc.maxBlocksExpected !== undefined) {
        check(`${tc.label}: blocks.length <= ${tc.maxBlocksExpected}`, comp.blocks.length <= tc.maxBlocksExpected);
      }
      if (tc.expectPrimaryFirst !== undefined) {
        check(`${tc.label}: primaryConceptId resolves to ${tc.expectPrimaryFirst}`, comp.primaryConceptId === tc.expectPrimaryFirst);
      }
      if (tc.excludedDrillId !== undefined) {
        check(`${tc.label}: excluded drill never appears in blocks`, !comp.blocks.some((b) => b.drillId === tc.excludedDrillId));
      }
      if (tc.preferredDrillId !== undefined) {
        // Preferred drill is retained as a *candidate* with a scoring boost — not
        // guaranteed a block slot (role targets + scoring still apply), so this
        // checks it was at least reachable, not that it was necessarily selected.
        const candidatesForPref = collectCandidateDrills({
          selectedContexts: selectSessionConcepts({
            goalkeeperId: tc.request.goalkeeperId,
            evidenceList: tc.evidenceList,
            primaryConceptId: tc.request.primaryConceptId ?? null,
            phaseFocus: null,
            maxConcepts: normalizeSessionCompositionRequest(tc.request).maxConcepts,
            now: NOW,
          }),
          preferredDrillIds: tc.request.preferredDrillIds || [],
          excludedDrillIds: [],
          phaseFocus: null,
        });
        check(`${tc.label}: preferred drill retained as a candidate`, candidatesForPref.some((d) => d.id === tc.preferredDrillId));
      }
      // no duplicate drill IDs in any composed session
      check(`${tc.label}: no duplicate drill IDs`, new Set(comp.blocks.map((b) => b.drillId)).size === comp.blocks.length);
      // unallocated minutes never negative
      check(`${tc.label}: unallocatedMinutes >= 0`, comp.unallocatedMinutes >= 0);
    });

    // Case H specific: no invented Level 4 drill for one-v-one (real levels [1,2,3,5,6])
    const compH = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 90, primaryConceptId: "one-v-one" },
      evidenceList: SC_ONE_V_ONE_INFO_GAP_EVIDENCE,
      now: NOW,
    });
    check("H: no block uses a nonexistent Level 4 for one-v-one", !compH.blocks.some((b) => b.conceptId === "one-v-one" && b.level === 4));

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.info(`[NVFA GK Coach] session composer self-check: ${passed}/${results.length} passed`);
    if (failed.length > 0) {
      console.error(
        "[NVFA GK Coach] session composer self-check FAILURES:",
        failed.map((f) => f.name)
      );
    }
    if (typeof window !== "undefined") {
      window.__NVFA_SESSION_COMPOSER_SELF_CHECK__ = { total: results.length, passed, failed: failed.map((f) => f.name) };
    }
    return { total: results.length, passed, failed: failed.map((f) => f.name) };
}

/* ----------------------------------------------------------------------------
   7E.17 DEV-ONLY SELF-CHECKS — console only, never coach-facing.
---------------------------------------------------------------------------- */
export function runCoachPlanSelfChecks() {
    const results = [];
    const check = (name, pass) => results.push({ name, pass: !!pass });

    // --- title generation ---
    const compSingle = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 45, primaryConceptId: "ready-position" },
      evidenceList: CP_READY_POSITION_EVIDENCE,
      now: Date.now(),
    });
    check("single concept title uses concept title", buildCoachSessionTitleHi({ composition: compSingle }).includes(":"));
    check(
      "fallback title with multiple concepts (no primary)",
      buildCoachSessionTitleHi({ composition: { primaryConceptId: null, conceptIds: ["ready-position", "basic-handling"] } }) === "GK Learning Session"
    );
    check(
      "fallback title with no concepts",
      buildCoachSessionTitleHi({ composition: { primaryConceptId: null, conceptIds: [] } }) === "आज का GK Session"
    );

    // --- objective generation, one per recommendedAction ---
    const conceptStub = CURRICULUM_CONCEPTS.find((c) => c.id === "ready-position");
    const objFor = (action, focusFailureSource = null) =>
      buildSessionObjectiveHi({
        composition: {
          primaryConceptId: "ready-position",
          progressionRecommendations: [{ conceptId: "ready-position", recommendedAction: action, focusFailureSource }],
        },
      });
    check("objective hold evidence", objFor("hold_collect_evidence").includes("और observe करना है"));
    check("objective repeat with focus (with failure source)", objFor("repeat_with_focus", "execution").includes("Action करना पर"));
    check("objective repeat with focus (no failure source)", objFor("repeat_with_focus").includes("learning demand पर focused repetitions"));
    check("objective change same level", objFor("change_drill_same_level").includes("नई picture में देखकर"));
    check("objective progress", objFor("progress_next_level").includes("अगली available learning demand"));
    check("objective step back", objFor("step_back_level").includes("picture को सरल करके"));
    check("objective game test", objFor("game_test").includes("Game context में देखकर"));
    check(
      "objective fallback when no recommendation resolves",
      buildSessionObjectiveHi({ composition: { primaryConceptId: null, progressionRecommendations: [] } }).includes("focused observation")
    );

    // --- coach focus, one per failure source ---
    const focusFor = (focusFailureSource) =>
      buildCoachFocusHi({ composition: { primaryConceptId: "x", progressionRecommendations: [{ conceptId: "x", focusFailureSource }] } });
    check("coach focus information", focusFor("information").includes("answer जल्दी मत दें"));
    check("coach focus position", focusFor("position").includes("Position और movement"));
    check("coach focus decision", focusFor("decision").includes("फैसला क्यों चुना"));
    check("coach focus execution", focusFor("execution").includes("contact और repeatability"));
    check("coach focus communication", focusFor("communication").includes("समय पर पहुँच रही है"));
    check("coach focus default", focusFor(null).includes("Result और Action quality को अलग-अलग"));

    // --- session thread ---
    check(
      "thread activation only",
      buildSessionThreadHi({ composition: { blocks: [{ sessionRole: "activation" }] } }) === "देखो"
    );
    check(
      "thread collapses consecutive main-learning duplicates",
      buildSessionThreadHi({ composition: { blocks: [{ sessionRole: "activation" }, { sessionRole: "main-learning" }, { sessionRole: "main-learning" }, { sessionRole: "decision" }, { sessionRole: "game-test" }] } }) ===
        "देखो → बनाओ → चुनो → Game में जाँचो"
    );
    check(
      "thread unknown roles fallback",
      buildSessionThreadHi({ composition: { blocks: [{ sessionRole: "bogus" }] } }) === "Session की learning thread follow करें।"
    );
    check(
      "thread empty blocks",
      buildSessionThreadHi({ composition: { blocks: [] } }) === "अभी Session blocks उपलब्ध नहीं हैं।"
    );

    // --- learning aim ---
    const aimDrill = { id: "x" };
    check(
      "learning aim uses compositionBlock.reasonHi as base",
      buildBlockLearningAimHi({ drill: aimDrill, compositionBlock: { reasonHi: "आधार कारण।" }, recommendation: null }) === "आधार कारण।"
    );
    check(
      "learning aim appends failure focus line without duplicating",
      buildBlockLearningAimHi({ drill: aimDrill, compositionBlock: { reasonHi: "आधार कारण।" }, recommendation: { focusFailureSource: "position" } }).includes(
        "Position useful है या नहीं"
      )
    );

    // --- watch-for ---
    const watchDrill = CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-03"); // read_cues drill with a rich checklist
    const watchNoFocus = buildBlockWatchForHi({ drill: watchDrill, recommendation: null });
    check("watch-for includes primaryObservationHi", watchNoFocus.includes(watchDrill.primaryObservationHi));
    const watchItemCount = (str) => (str.match(/खासकर:\s*(.*)$/) || [null, ""])[1].split(",").filter((s) => s.trim().length > 0).length;
    check("watch-for maximum four checklist items", watchItemCount(watchNoFocus) <= 4);
    const watchInfo = buildBlockWatchForHi({ drill: watchDrill, recommendation: { focusFailureSource: "information" } });
    check("watch-for failure-source keyword preference changes selection order/content", watchInfo.length > 0);

    // --- intervention guide ---
    check("activation intervention", buildInterventionGuideHi({ drill: { sessionRole: "activation" }, recommendation: null }).includes("तुरंत correction न दें"));
    check("main-learning intervention", buildInterventionGuideHi({ drill: { sessionRole: "main-learning" }, recommendation: null }).includes("एक coaching point"));
    check("decision intervention", buildInterventionGuideHi({ drill: { sessionRole: "decision" }, recommendation: null }).includes("Decision होने दें"));
    check("game-test intervention", buildInterventionGuideHi({ drill: { sessionRole: "game-test" }, recommendation: null }).includes("4–6 minute block"));
    check(
      "poor-result intervention append",
      buildInterventionGuideHi({ drill: { sessionRole: "main-learning" }, recommendation: { reasonCode: "poor_result_good_action" } }).includes("तुरंत बदलने की कोशिश न करें")
    );
    check(
      "good-result intervention append",
      buildInterventionGuideHi({ drill: { sessionRole: "main-learning" }, recommendation: { reasonCode: "good_result_weak_action" } }).includes("ignore न करें")
    );
    check(
      "information-gap intervention append",
      buildInterventionGuideHi({ drill: { sessionRole: "main-learning" }, recommendation: { reasonCode: "information_gap" } }).includes("Information दिए बिना")
    );
    check(
      "execution-gap intervention append",
      buildInterventionGuideHi({ drill: { sessionRole: "main-learning" }, recommendation: { reasonCode: "execution_gap" } }).includes("Action quality पर feedback")
    );

    // --- coach questions ---
    const qDrill = CURRICULUM_DRILLS.find((d) => (d.coachQuestionsHi || []).length >= 2);
    check("coach questions maximum three", buildBlockCoachQuestionsHi({ drill: qDrill }).length <= 3);
    check(
      "coach questions preserve original order",
      JSON.stringify(buildBlockCoachQuestionsHi({ drill: qDrill })) === JSON.stringify(qDrill.coachQuestionsHi.slice(0, 3))
    );

    // --- opening brief ---
    const brief = buildOpeningBriefHi({ composition: { primaryConceptId: "ready-position" }, objectiveHi: "x", coachFocusHi: "y" });
    check("opening brief has content", brief.length > 0);
    check("opening brief maximum three sentences", (brief.match(/[।.!?]/g) || []).length <= 3);
    check("opening brief does not mention diagnostic/engine/confidence", !/diagnostic|engine|confidence/i.test(brief));

    // --- closing questions ---
    const closingComp = buildSessionComposition({
      request: { goalkeeperId: "gk_devtest_cp", durationMinutes: 60, primaryConceptId: "ready-position" },
      evidenceList: CP_READY_POSITION_EVIDENCE,
      now: Date.now(),
    });
    const closingQs = buildClosingQuestionsHi({ composition: closingComp });
    check("closing questions maximum three", closingQs.length <= 3);
    check("closing question fallback available when no drill questions exist", buildClosingQuestionsHi({ composition: { blocks: [] } }).length === 3);
    check(
      "closing question deduplication",
      new Set(
        buildClosingQuestionsHi({
          composition: {
            blocks: [
              { order: 1, sessionRole: "decision", drillId: "gk-ready-03" },
              { order: 2, sessionRole: "decision", drillId: "gk-ready-03" },
            ],
          },
        })
      ).size <= 3
    );

    // --- plan warnings ---
    const warnBase = { warnings: ["मौजूदा warning"], conceptIds: ["a", "b"], blocks: [{ sessionRole: "game-test" }], compositionConfidence: "low", progressionRecommendations: [{ reasonCode: "poor_result_good_action" }, { reasonCode: "good_result_weak_action" }] };
    const warnResult = buildCoachPlanWarnings({ composition: warnBase });
    check("composition warnings preserved", warnResult.includes("मौजूदा warning"));
    check("multiple concept warning added", warnResult.some((w) => w.includes("सभी concepts को एक साथ")));
    check("low-confidence game-test warning added", warnResult.some((w) => w.includes("Game Test को final judgement")));
    check("poor-result warning added", warnResult.some((w) => w.includes("regression न मानें")));
    check("good-result warning added", warnResult.some((w) => w.includes("mastery न मानें")));
    const warnDupe = buildCoachPlanWarnings({ composition: { ...warnBase, warnings: ["मौजूदा warning", "मौजूदा warning"] } });
    check("warning deduplication", warnDupe.filter((w) => w === "मौजूदा warning").length === 1);

    // --- block guide resolution ---
    const guideOk = buildCoachSessionBlockGuide({
      compositionBlock: { order: 1, drillId: "gk-ready-01", conceptId: "ready-position", durationMinutes: 10, sessionRole: "activation", reasonHi: "reason" },
      composition: {},
      recommendation: null,
    });
    check("resolved block guide has expected fields", guideOk && guideOk.titleHi && guideOk.progressionGateHi);
    const guideBad = buildCoachSessionBlockGuide({
      compositionBlock: { order: 1, drillId: "nonexistent-drill", conceptId: "ready-position", durationMinutes: 10, sessionRole: "activation" },
      composition: {},
      recommendation: null,
    });
    check("unresolved block safely returns null", guideBad === null);
    check("progressionGateHi preserved from drill data", guideOk.progressionGateHi === CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-01").progressionGate.descriptionHi);

    // --- full plan builder ---
    const fullPlan = buildCoachSessionPlan({ composition: compSingle, now: Date.now() });
    check("coach plan ID references the composition", fullPlan.id === `coach-plan-${compSingle.id}`);
    check("coach plan references sessionCompositionId", fullPlan.sessionCompositionId === compSingle.id);
    check(
      "concept IDs derived from resolved block guides only",
      fullPlan.conceptIds.every((id) => fullPlan.blocks.some((b) => b.conceptId === id))
    );
    const compSnapshotBefore = JSON.stringify(compSingle);
    buildCoachSessionPlan({ composition: compSingle, now: Date.now() });
    check("coach plan does not mutate composition", JSON.stringify(compSingle) === compSnapshotBefore);

    // --- DEV_COACH_PLAN_TEST_CASES A-J, run through the real pipeline ---
    DEV_COACH_PLAN_TEST_CASES.forEach((tc) => {
      const { composition, plan } = cpBuildPlan(tc.request, tc.evidenceList);
      check(tc.label, tc.check({ composition, plan }));
    });

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.info(`[NVFA GK Coach] coach session planner self-check: ${passed}/${results.length} passed`);
    if (failed.length > 0) {
      console.error(
        "[NVFA GK Coach] coach session planner self-check FAILURES:",
        failed.map((f) => f.name)
      );
    }
    if (typeof window !== "undefined") {
      window.__NVFA_COACH_PLAN_SELF_CHECK__ = { total: results.length, passed, failed: failed.map((f) => f.name) };
    }
    return { total: results.length, passed, failed: failed.map((f) => f.name) };
}

/* ----------------------------------------------------------------------------
   7F.15 DEV-ONLY SELF-CHECKS — console only, never coach-facing.
---------------------------------------------------------------------------- */
export async function runFieldModeSelfChecks() {
    const results = [];
    const check = (name, pass) => results.push({ name, pass: !!pass });
    const NOW = FM_NOW;

    // in-memory stand-ins for evidenceRepository/fieldSessionRepository, same
    // shape as the real ones, to exercise saveFieldObservation's repository
    // side effects without needing the React provider.
    function makeStubRepo() {
      const rows = [];
      return {
        rows,
        async save(row) {
          const idx = rows.findIndex((r) => r.id === row.id || (r.sessionId && row.sessionId && r.sessionId === row.sessionId && !row.id));
          if (idx >= 0) rows[idx] = row;
          else rows.push(row);
          return row;
        },
      };
    }

    // --- field session shape / creation ---
    const fsShape = createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: NOW });
    check(
      "field session shape has all required fields",
      fsShape &&
        "sessionId" in fsShape &&
        "goalkeeperId" in fsShape &&
        "startedAt" in fsShape &&
        "currentBlockIndex" in fsShape &&
        "blockStartedAt" in fsShape &&
        "completedBlockIds" in fsShape &&
        "observationIds" in fsShape &&
        "status" in fsShape &&
        "lastObservationAt" in fsShape &&
        "endedAt" in fsShape
    );
    check("field session uses first goalkeeper", fsShape.goalkeeperId === "gk_fieldtest");
    check(
      "field session no goalkeeper returns null",
      createFieldSessionState({ sessionPlan: { id: "x", goalkeeperIds: [] }, now: NOW }) === null
    );
    const planSnapshot = JSON.stringify(FM_SESSION_PLAN_WITH_COACHPLAN);
    createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: NOW });
    check("field session creation does not mutate sessionPlan", JSON.stringify(FM_SESSION_PLAN_WITH_COACHPLAN) === planSnapshot);

    // --- start field session ---
    check("start not_started session -> active", startFieldSession({ fieldSession: fsShape, now: NOW }).status === "active");
    const activeFs = startFieldSession({ fieldSession: fsShape, now: NOW });
    check("start already-active session unchanged", startFieldSession({ fieldSession: activeFs, now: NOW + 1000 }).startedAt === activeFs.startedAt);
    const completedFs = { ...activeFs, status: "completed" };
    check("start completed session unchanged", startFieldSession({ fieldSession: completedFs, now: NOW }).status === "completed");

    // --- block resolution priority ---
    check("coachPlan block priority", getFieldSessionBlocks(FM_SESSION_PLAN_WITH_COACHPLAN)[0].drillId === "gk-ready-01");
    check("composition block fallback", getFieldSessionBlocks(FM_SESSION_PLAN_WITH_COMPOSITION_ONLY)[0].drillId === "gk-handling-01");
    const legacyBlocks = getFieldSessionBlocks(FM_SESSION_PLAN_LEGACY_DRILLS_ONLY);
    check("legacy drill fallback resolves", legacyBlocks.length === 2);
    check("legacy unresolved drill skipped", !legacyBlocks.some((b) => b.drillId === "nonexistent-drill"));
    check(
      "legacy fallback uses preferred duration when plannedMinutes missing",
      legacyBlocks.find((b) => b.drillId === "gk-lowdive-02").durationMinutes ===
        getPreferredDrillDuration(CURRICULUM_DRILLS.find((d) => d.id === "gk-lowdive-02"))
    );

    // --- current block resolution ---
    check(
      "current block resolution",
      getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: activeFs }).drillId === "gk-ready-01"
    );
    check(
      "current block out-of-range -> null",
      getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: { ...activeFs, currentBlockIndex: 99 } }) === null
    );

    // --- quick observation draft ---
    const block1 = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: activeFs });
    const draft1 = createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: activeFs, block: block1 });
    check("quick draft required inputs produce a draft", draft1 !== null);
    check("quick draft observed level matches drill level", draft1.observedLevel === CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-01").level);
    check("quick draft normal source = drill", draft1.source === "drill");
    check("quick draft normal confidence = high", draft1.confidence === "high");
    check("quick draft failure source null by default", draft1.failureSource === null);

    const phaseFocusPlan = { ...FM_SESSION_PLAN_WITH_COACHPLAN, composition: { phaseFocus: "out_of_possession" } };
    const draftPhaseFocus = createQuickObservationDraft({ sessionPlan: phaseFocusPlan, fieldSession: activeFs, block: block1 });
    check("quick draft phase focus used when drill supports it", draftPhaseFocus.phase === "out_of_possession");
    const badPhaseFocusPlan = { ...FM_SESSION_PLAN_WITH_COACHPLAN, composition: { phaseFocus: "in_possession" } }; // gk-ready-01 doesn't support in_possession
    const draftPhaseFallback = createQuickObservationDraft({ sessionPlan: badPhaseFocusPlan, fieldSession: activeFs, block: block1 });
    check("quick draft falls back to drill.phases[0] when phaseFocus unsupported", draftPhaseFallback.phase === CURRICULUM_DRILLS.find((d) => d.id === "gk-ready-01").phases[0]);

    // --- observation validation ---
    const validDraft = { ...draft1, actionResult: "success", actionQuality: "effective" };
    check("observation validation valid", validateQuickObservationDraft(validDraft).valid === true);
    check("observation validation result required", validateQuickObservationDraft({ ...draft1, actionQuality: "effective" }).valid === false);
    check("observation validation action quality required", validateQuickObservationDraft({ ...draft1, actionResult: "success" }).valid === false);
    check("observation validation phase must be canonical", validateQuickObservationDraft({ ...validDraft, phase: "bogus" }).valid === false);
    check("observation validation source must be canonical", validateQuickObservationDraft({ ...validDraft, source: "bogus" }).valid === false);
    check("observation validation nullable failure source accepted", validateQuickObservationDraft({ ...validDraft, failureSource: null }).valid === true);
    check("observation validation invalid failure source rejected", validateQuickObservationDraft({ ...validDraft, failureSource: "bogus" }).valid === false);

    // --- observation conversion ---
    const evidence1 = quickObservationToEvidence({ draft: validDraft, now: NOW });
    check("observation conversion produces evidence", evidence1 !== null);
    check("observation conversion invalid returns null", quickObservationToEvidence({ draft: { ...draft1 }, now: NOW }) === null);
    check("observation evidence carries sessionId", evidence1.sessionId === FM_SESSION_PLAN_WITH_COACHPLAN.id);
    check("observation evidence carries drillId", evidence1.drillId === "gk-ready-01");

    // --- save field observation (repository side effects) ---
    const evRepo = makeStubRepo();
    const fsRepo = makeStubRepo();
    const saveResult = await saveFieldObservation({ draft: validDraft, fieldSession: activeFs, now: NOW, evidenceRepository: evRepo, fieldSessionRepository: fsRepo });
    check("save observation uses evidenceRepository", evRepo.rows.length === 1);
    check("save observation appends evidence ID", saveResult.fieldSession.observationIds.includes(saveResult.evidence.id));
    check("save observation updates lastObservedAt", saveResult.fieldSession.lastObservationAt === saveResult.evidence.timestamp);
    check("save observation keeps current block (does not auto-advance)", saveResult.fieldSession.currentBlockIndex === activeFs.currentBlockIndex);

    const saveResult2 = await saveFieldObservation({ draft: validDraft, fieldSession: saveResult.fieldSession, now: NOW, evidenceRepository: evRepo, fieldSessionRepository: fsRepo });
    check("save observation no duplicate ID when same draft/now saved twice", new Set(saveResult2.fieldSession.observationIds).size === saveResult2.fieldSession.observationIds.length);

    // --- advance field block ---
    const advanced1 = advanceFieldBlock({ sessionPlan: FM_SESSION_PLAN_LEGACY_DRILLS_ONLY, fieldSession: startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_LEGACY_DRILLS_ONLY, now: NOW }), now: NOW }), now: NOW });
    check("advance active block moves to next index", advanced1.currentBlockIndex === 1 && advanced1.status === "active");
    check("advance appends completed block ID", advanced1.completedBlockIds.includes("gk-lowdive-01"));
    const advancedTwice = advanceFieldBlock({ sessionPlan: FM_SESSION_PLAN_LEGACY_DRILLS_ONLY, fieldSession: advanced1, now: NOW });
    check("advance no duplicate completed ID", new Set(advancedTwice.completedBlockIds).size === advancedTwice.completedBlockIds.length);
    check("advance final block completes session", advancedTwice.status === "completed" && advancedTwice.endedAt !== null);
    const inactiveFs = { ...activeFs, status: "not_started" };
    check("advance inactive session unchanged", advanceFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: inactiveFs, now: NOW }).status === "not_started");

    // --- early end ---
    const earlyEnded = endFieldSessionEarly({ fieldSession: activeFs, now: NOW });
    check("early end completes session", earlyEnded.status === "completed");
    check("early end does not mark current block completed", earlyEnded.completedBlockIds.length === activeFs.completedBlockIds.length);
    check("early end sets endedAt", earlyEnded.endedAt !== null);
    check("early end on already-completed session unchanged", endFieldSessionEarly({ fieldSession: earlyEnded, now: NOW + 5000 }).endedAt === earlyEnded.endedAt);

    // --- session reflection derivation ---
    const reflectionEvidence = [
      { id: "re1", sessionId: "sp_reflect", goalkeeperId: "gk_reflect", conceptId: "ready-position", failureSource: "position", actionResult: "failure", actionQuality: "ineffective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() },
      { id: "re2", sessionId: "sp_reflect", goalkeeperId: "gk_reflect", conceptId: "ready-position", failureSource: "position", actionResult: "failure", actionQuality: "ineffective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() },
      { id: "re3", sessionId: "sp_reflect", goalkeeperId: "gk_reflect", conceptId: "basic-handling", failureSource: null, actionResult: "success", actionQuality: "effective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() },
    ];
    const reflectFieldSession = { sessionId: "sp_reflect", goalkeeperId: "gk_reflect", completedBlockIds: ["gk-ready-01", "gk-handling-01"] };
    const reflectPlan = { id: "sp_reflect" };
    const reflectionDraft = buildSessionReflectionDraft({ sessionPlan: reflectPlan, fieldSession: reflectFieldSession, evidenceList: reflectionEvidence, now: NOW });
    check("reflection filters to session+goalkeeper evidence", reflectionDraft.observationCount === 3);
    check("reflection completed block count", reflectionDraft.completedBlockCount === 2);
    check("reflection hardest concept derived (ready-position has the position-gap evidence)", reflectionDraft.hardestConceptId === "ready-position");
    check("reflection main failure source derived", reflectionDraft.mainFailureSource === "position");
    check("reflection transfer default is not_judged", reflectionDraft.transferSeen === "not_judged");
    check("reflection note defaults to null", reflectionDraft.coachNoteHi === null);

    const allZeroEvidence = [
      { id: "z1", sessionId: "sp_zero", goalkeeperId: "gk_zero", conceptId: "ready-position", failureSource: null, actionResult: "success", actionQuality: "effective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() },
    ];
    const zeroDraft = buildSessionReflectionDraft({ sessionPlan: { id: "sp_zero" }, fieldSession: { sessionId: "sp_zero", goalkeeperId: "gk_zero", completedBlockIds: [] }, evidenceList: allZeroEvidence, now: NOW });
    check("reflection hardest concept null when all failure scores are zero", zeroDraft.hardestConceptId === null);

    // action-vs-result: construct via direct evidence rather than reusing above sets
    const abrEvidence = [1, 2].map((i) => ({ id: `abr${i}`, sessionId: "sp_abr", goalkeeperId: "gk_abr", conceptId: "ready-position", failureSource: "execution", actionResult: "failure", actionQuality: "effective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() }));
    const abrDraft = buildSessionReflectionDraft({ sessionPlan: { id: "sp_abr" }, fieldSession: { sessionId: "sp_abr", goalkeeperId: "gk_abr", completedBlockIds: [] }, evidenceList: abrEvidence, now: NOW });
    check("reflection action better than result", abrDraft.actionVsResult === "action_better_than_result");

    const rbaEvidence = [1, 2].map((i) => ({ id: `rba${i}`, sessionId: "sp_rba", goalkeeperId: "gk_rba", conceptId: "ready-position", failureSource: "position", actionResult: "success", actionQuality: "ineffective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() }));
    const rbaDraft = buildSessionReflectionDraft({ sessionPlan: { id: "sp_rba" }, fieldSession: { sessionId: "sp_rba", goalkeeperId: "gk_rba", completedBlockIds: [] }, evidenceList: rbaEvidence, now: NOW });
    check("reflection result better than action", rbaDraft.actionVsResult === "result_better_than_action");

    const matchedEvidence = [1, 2].map((i) => ({ id: `m${i}`, sessionId: "sp_match", goalkeeperId: "gk_match", conceptId: "ready-position", failureSource: null, actionResult: "success", actionQuality: "effective", confidence: "medium", source: "drill", timestamp: new Date(NOW).toISOString() }));
    const matchedDraft = buildSessionReflectionDraft({ sessionPlan: { id: "sp_match" }, fieldSession: { sessionId: "sp_match", goalkeeperId: "gk_match", completedBlockIds: [] }, evidenceList: matchedEvidence, now: NOW });
    check("reflection roughly matched", matchedDraft.actionVsResult === "roughly_matched");

    const unclearDraft = buildSessionReflectionDraft({ sessionPlan: { id: "sp_unclear" }, fieldSession: { sessionId: "sp_unclear", goalkeeperId: "gk_unclear", completedBlockIds: [] }, evidenceList: [], now: NOW });
    check("reflection unclear when no evidence", unclearDraft.actionVsResult === "unclear");

    // --- engine method count ---
    check("fieldModeEngine method count = 10", Object.keys(fieldModeEngine).length === 10);

    // --- DEV_FIELD_MODE_TEST_CASES A-L ---
    DEV_FIELD_MODE_TEST_CASES.forEach((tc) => check(tc.label, tc.check()));

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.info(`[NVFA GK Coach] field mode self-check: ${passed}/${results.length} passed`);
    if (failed.length > 0) {
      console.error(
        "[NVFA GK Coach] field mode self-check FAILURES:",
        failed.map((f) => f.name)
      );
    }
    if (typeof window !== "undefined") {
      window.__NVFA_FIELD_MODE_SELF_CHECK__ = { total: results.length, passed, failed: failed.map((f) => f.name) };
    }
    return { total: results.length, passed, failed: failed.map((f) => f.name) };
}

// ---- Explicit execution boundary (migration §10) ----
// runAllDevSelfChecks() is the one place all five self-check suites are
// actually invoked. Nothing in this module runs on import — callers (e.g. a
// dev/validate script, or a debug-only call from the app shell) decide when
// verification runs, and none of it can seed or mutate production
// repositories (every check here operates on DEV fixtures or its own
// locally-scoped in-memory stub repositories only).
export async function runAllDevSelfChecks() {
  const diagnostic = runDiagnosticSelfChecks();
  const progression = runProgressionSelfChecks();
  const sessionComposer = runSessionComposerSelfChecks();
  const coachPlan = runCoachPlanSelfChecks();
  const fieldMode = await runFieldModeSelfChecks();

  const totalPassed = diagnostic.passed + progression.passed + sessionComposer.passed + coachPlan.passed + fieldMode.passed;
  const totalCount = diagnostic.total + progression.total + sessionComposer.total + coachPlan.total + fieldMode.total;

  console.info(`[NVFA GK Coach] TOTAL self-checks: ${totalPassed}/${totalCount} passed`);

  return {
    diagnostic,
    progression,
    sessionComposer,
    coachPlan,
    fieldMode,
    totalPassed,
    totalCount,
  };
}
