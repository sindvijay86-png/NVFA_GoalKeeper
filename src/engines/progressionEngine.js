import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS } from "../curriculum/index.js";
import {
  getEvidenceWeight,
  estimateCurrentLevel,
  buildConceptDiagnostic,
  detectResultActionMismatch,
  computeWeightedActionQualityScore,
  computeWeightedResultScore,
} from "./diagnosticEngine.js";

/* ----------------------------------------------------------------------------
   7C. PROGRESSION AND NEXT-ACTION ENGINE
   ----------------------------------------------------------------------------
   Answers: EVIDENCE -> DIAGNOSTIC -> CURRICULUM AVAILABILITY -> NEXT ACTION
   for one concept. Reads CURRICULUM_CONCEPTS/CURRICULUM_DRILLS (Section 4B)
   and the diagnostic engine (Section 7B) but never rewrites either. Curriculum
   availability is a hard constraint throughout: a concept that skips Level 4
   or 5 never gets an invented Level 4/5 recommendation — every level lookup
   goes through getAvailableConceptLevels, never a hardcoded 1-6 assumption.
---------------------------------------------------------------------------- */

/* ---- 7C.1 Types (JSDoc, same reasoning as Sections 3 and 7B.1) ----

  ProgressionRecommendation: {
    goalkeeperId: string,
    conceptId: string,

    diagnostic: ConceptDiagnosticSummary,

    // Three distinct questions, deliberately never collapsed into one value
    // (Pass 3B learning-demand patch):
    currentLevelEstimate: number,      // MASTERY: from diagnostic.estimateCurrentLevel, 1-6.
                                        // "What level has evidence of stable action quality?"
    currentLearningDemand: number,     // RECENT DEMAND: from estimateCurrentLearningDemand, 1-6.
                                        // "At what curriculum demand is the GK currently being
                                        // observed?" Does NOT imply mastery of that level.
    currentCurriculumLevel: number,    // ANCHOR: equals currentLearningDemand — the level this
                                        // recommendation actually starts from.

    recommendedAction: string,         // one of RECOMMENDED_ACTIONS
    recommendedLevel: number,
    recommendedDrillId: string | null,

    reasonCode: string,                // one of REASON_CODES
    reasonHi: string,

    focusFailureSource: string | null,
    confidence: "low" | "medium" | "high",

    supportingEvidenceIds: string[],   // max 10, from diagnostic.recentEvidenceIds
    generatedAt: string,               // ISO datetime
  }
------------------------------------------------------------------------- */

/* ---- 7C.2 Canonical values ---- */
export const RECOMMENDED_ACTIONS = [
  "hold_collect_evidence",
  "repeat_with_focus",
  "change_drill_same_level",
  "progress_next_level",
  "step_back_level",
  "game_test",
];

export const REASON_CODES = [
  "insufficient_evidence",
  "diagnosis_unclear",
  "information_gap",
  "position_gap",
  "decision_gap",
  "execution_gap",
  "communication_gap",
  "poor_result_good_action",
  "good_result_weak_action",
  "ready_to_progress",
  "ready_for_game_test",
  "game_test_not_stable",
];

// Hindi labels for the minimal UI addition (§12) only.
export const RECOMMENDED_ACTION_HI = {
  hold_collect_evidence: "और observe करें",
  repeat_with_focus: "इसी पर focused काम",
  change_drill_same_level: "इसी Level पर दूसरी picture",
  progress_next_level: "अगले Level पर जाएँ",
  step_back_level: "पिछली learning demand पर लौटें",
  game_test: "Game में monitor करें",
};

/* ---- 7C.3 Curriculum level availability helpers (pure) ---- */
export function getConceptDrills(conceptId) {
  return CURRICULUM_DRILLS.filter((d) => d.conceptId === conceptId).sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function getAvailableConceptLevels(conceptId) {
  const levels = new Set(getConceptDrills(conceptId).map((d) => d.level));
  return [...levels].sort((a, b) => a - b);
}

export function resolveCurriculumLevel(conceptId, estimatedLevel) {
  const levels = getAvailableConceptLevels(conceptId);
  if (levels.includes(estimatedLevel)) return estimatedLevel;
  const lowerLevels = levels.filter((l) => l < estimatedLevel);
  if (lowerLevels.length > 0) return Math.max(...lowerLevels);
  return Math.min(...levels); // no lower level available -> lowest available
}

export function getNextAvailableLevel(conceptId, currentLevel) {
  const levels = getAvailableConceptLevels(conceptId).filter((l) => l > currentLevel);
  return levels.length > 0 ? Math.min(...levels) : null;
}

export function getPreviousAvailableLevel(conceptId, currentLevel) {
  const levels = getAvailableConceptLevels(conceptId).filter((l) => l < currentLevel);
  return levels.length > 0 ? Math.max(...levels) : null;
}

/* ---- 7C.3B Learning-demand anchor (patch) ----
   Deliberately distinct from estimateCurrentLevel (Section 7B.9). That
   function answers "what level has stable, demonstrated action quality?" —
   a mastery estimate. This function answers a different question: "at what
   curriculum demand has the GK actually been observed recently?" It does
   NOT require actionQuality !== not_judged, and does NOT gate on quality at
   all — a recent Level-5 observation counts as Level-5 demand whether the
   action was great or terrible. This is what fixes the contradiction where
   a poor-result/good-action mismatch on fresh Level-5 evidence could get
   silently anchored back to Level 1 just because Level 5 hadn't yet cleared
   the mastery bar. */
export function estimateCurrentLearningDemand({ conceptId, evidenceList, now }) {
  const filtered = evidenceList.filter((ev) => ev.conceptId === conceptId && ev.observedLevel !== null);

  const recent = filtered.filter((ev) => {
    const ageMs = now - new Date(ev.timestamp).getTime();
    const ageDays = ageMs / (1000 * 60 * 60 * 24);
    return ageDays <= 21; // same age-calculation pattern as getEvidenceWeight's recency bands
  });

  if (recent.length === 0) return resolveCurriculumLevel(conceptId, 1);

  const weightByLevel = {};
  recent.forEach((ev) => {
    const resolvedLevel = resolveCurriculumLevel(conceptId, ev.observedLevel); // missing levels (e.g. 4) fold onto the nearest actual curriculum level below
    const w = getEvidenceWeight(ev, now);
    weightByLevel[resolvedLevel] = (weightByLevel[resolvedLevel] ?? 0) + w;
  });

  const entries = Object.entries(weightByLevel)
    .map(([level, weight]) => [Number(level), weight])
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 1) return entries[0][0];

  const [topLevel, topWeight] = entries[0];
  const [secondLevel, secondWeight] = entries[1];
  if (Math.abs(topWeight - secondWeight) < 0.35) {
    // Near-tie: the GK has genuinely been exposed to both demands recently —
    // don't silently collapse to the lower one.
    return Math.max(topLevel, secondLevel);
  }
  return topLevel;
}

/* ---- 7C.4 Drill selection at a level (pure) ---- */
export function getDrillsAtLevel(conceptId, level) {
  return CURRICULUM_DRILLS.filter((d) => d.conceptId === conceptId && d.level === level).sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  );
}

export function selectDrillForFailureSource({ conceptId, level, failureSource, excludeDrillIds = [] }) {
  const candidates = getDrillsAtLevel(conceptId, level).filter((d) => !excludeDrillIds.includes(d.id));
  if (candidates.length === 0) return null;

  if (failureSource) {
    const preferred = candidates
      .filter((d) => (d.failureSources || []).includes(failureSource))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (preferred.length > 0) return preferred[0].id;
  }
  // No preferred (or no failureSource given) -> lowest drill ID among all candidates.
  // Written generically: today's curriculum happens to have one drill per
  // level, but this does not assume that.
  return candidates[0].id;
}

/* ---- 7C.5 Progression gate evidence (pure) ----
   An evidence approximation of readiness — it does not claim to have
   automatically measured every drill's prose progressionGate (Section 4B).
   Deliberately ignores resultScore for the ready decision: progression is
   about action quality, result stays separately visible only. */
export function evaluateProgressionReadiness({ conceptId, level, evidenceList, now }) {
  const filtered = evidenceList.filter(
    (ev) => ev.conceptId === conceptId && ev.observedLevel === level && ev.actionQuality !== "not_judged"
  );

  const weightedEvidenceCount = filtered.reduce((sum, ev) => sum + getEvidenceWeight(ev, now), 0);
  const actionQualityScore = computeWeightedActionQualityScore(filtered, now);
  const resultScore = computeWeightedResultScore(filtered, now);

  const ready = weightedEvidenceCount >= 3 && actionQualityScore !== null && actionQualityScore >= 0.75;

  const sortedNewestFirst = [...filtered].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    weightedEvidenceCount,
    actionQualityScore,
    resultScore,
    ready,
    evidenceIds: sortedNewestFirst.slice(0, 10).map((ev) => ev.id),
  };
}

/* ---- 7C.6 Game-test stability (pure) ---- */
export function evaluateGameTestStability({ conceptId, evidenceList, now }) {
  const filtered = evidenceList.filter(
    (ev) =>
      ev.conceptId === conceptId &&
      ev.source === "game_test" &&
      ev.observedLevel === 6 &&
      ev.actionQuality !== "not_judged"
  );

  const weightedEvidenceCount = filtered.reduce((sum, ev) => sum + getEvidenceWeight(ev, now), 0);
  const actionQualityScore = computeWeightedActionQualityScore(filtered, now);
  const resultScore = computeWeightedResultScore(filtered, now);

  const stable = weightedEvidenceCount >= 3 && actionQualityScore !== null && actionQualityScore >= 0.75;

  const sortedNewestFirst = [...filtered].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    weightedEvidenceCount,
    actionQualityScore,
    resultScore,
    stable,
    evidenceIds: sortedNewestFirst.slice(0, 10).map((ev) => ev.id),
  };
}

/* ---- 7C.7 Failure-source to reason mapping (pure) ---- */
export function getFailureReasonCode(failureSource) {
  const map = {
    information: "information_gap",
    position: "position_gap",
    decision: "decision_gap",
    execution: "execution_gap",
    communication: "communication_gap",
  };
  return map[failureSource] ?? "diagnosis_unclear";
}

export function getFailureReasonHi(failureSource) {
  const map = {
    information: "Goalkeeper को game picture से जरूरी जानकारी समय पर नहीं मिल रही।",
    position: "Goalkeeper की Position अगली action को मुश्किल बना रही है।",
    decision: "जानकारी मिलने के बाद सही फैसला consistently नहीं चुना जा रहा।",
    execution: "फैसला या picture ठीक हो सकती है, लेकिन Action consistently execute नहीं हो रही।",
    communication: "Goalkeeper useful information सही player तक सही समय पर consistently नहीं पहुँचा रहा।",
  };
  return map[failureSource] ?? "अभी evidence किसी एक मुख्य दिक्कत को साफ़ नहीं दिखा रहा।";
}

/* ---- 7C.8 Build progression recommendation (pure) — the decision order ----
   Rules are applied 1 -> 12, first match wins, exactly as specified. A
   dominant diagnosed failure source (rules 5-9) is deliberately checked
   before the Level-6 special case (rule 10) and before generic progression
   (rule 11) — this is intentional, not a bug: a concept doesn't get waved
   through to "ready" just because it happens to sit at Level 6 or has a
   high enough score if there's a clear, specific gap identified first. */
export function buildProgressionRecommendation({ goalkeeperId, conceptId, evidenceList, currentDrillId = null, now }) {
  // A. Diagnostic (Section 7B) — filters internally by goalkeeperId+conceptId.
  const diagnostic = buildConceptDiagnostic({ goalkeeperId, conceptId, evidenceList, now });

  // Pre-scoped evidence for the level/source-scoped helpers below, which
  // don't take goalkeeperId themselves (they're generic, reusable at any
  // scope the caller chooses) — this function is what does the scoping.
  const conceptEvidence = evidenceList.filter((ev) => ev.goalkeeperId === goalkeeperId && ev.conceptId === conceptId);

  // B. Mismatch signal (Section 7B).
  const mismatch = detectResultActionMismatch(conceptEvidence, now);

  // C. Mastery estimate (unchanged) — "what level has stable, demonstrated
  // action quality?" Preserved as its own field, never renamed or dropped.
  const currentLevelEstimate = diagnostic.currentLevelEstimate;

  // C2. Learning-demand anchor (patch) — "at what curriculum demand has the
  // GK actually been observed recently?" This, not the mastery estimate, is
  // what the recommendation anchors to — see 7C.3B for why the two must
  // stay separate (a fresh Level-5 mismatch shouldn't silently collapse to
  // Level 1 just because Level 5 hasn't cleared the mastery bar yet).
  const currentLearningDemand = estimateCurrentLearningDemand({ conceptId, evidenceList: conceptEvidence, now });
  const currentCurriculumLevel = currentLearningDemand;

  // D. Progression readiness at that anchored level.
  const readiness = evaluateProgressionReadiness({
    conceptId,
    level: currentCurriculumLevel,
    evidenceList: conceptEvidence,
    now,
  });

  const nowIso = new Date(now).toISOString();
  const supportingEvidenceIds = diagnostic.recentEvidenceIds.slice(0, 10);

  const finish = (fields) => ({
    goalkeeperId,
    conceptId,
    diagnostic,
    currentLevelEstimate,
    currentLearningDemand,
    currentCurriculumLevel,
    supportingEvidenceIds,
    generatedAt: nowIso,
    ...fields,
  });

  // RULE 1 — insufficient evidence
  if (diagnostic.weightedEvidenceCount < 2) {
    return finish({
      recommendedAction: "hold_collect_evidence",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: selectDrillForFailureSource({
        conceptId,
        level: currentCurriculumLevel,
        failureSource: null,
      }),
      reasonCode: "insufficient_evidence",
      reasonHi: "अभी evidence कम है। Goalkeeper को पीछे या आगे भेजने से पहले इसी concept पर और observe करें।",
      focusFailureSource: null,
      confidence: "low",
    });
  }

  // RULE 2 — poor result, good action (protect from result-only judgement)
  if (mismatch && mismatch.type === "poor_result_good_action") {
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: selectDrillForFailureSource({
        conceptId,
        level: currentCurriculumLevel,
        failureSource: diagnostic.dominantFailureSource,
      }),
      reasonCode: "poor_result_good_action",
      reasonHi: "Result खराब रहा, लेकिन Goalkeeper की Action quality अच्छी थी। केवल final result के कारण concept पीछे न ले जाएँ।",
      focusFailureSource: diagnostic.dominantFailureSource,
      confidence: diagnostic.confidence,
    });
  }

  // RULE 3 — good result, weak action (don't mistake luck for success)
  if (mismatch && mismatch.type === "good_result_weak_action") {
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: selectDrillForFailureSource({
        conceptId,
        level: currentCurriculumLevel,
        failureSource: diagnostic.dominantFailureSource,
      }),
      reasonCode: "good_result_weak_action",
      reasonHi: "Result अच्छा रहा, लेकिन Goalkeeper की Action quality कमजोर थी। इसे success मानकर आगे न बढ़ें।",
      focusFailureSource: diagnostic.dominantFailureSource,
      confidence: diagnostic.confidence,
    });
  }

  // RULE 4 — unclear / mixed diagnosis
  if (diagnostic.dominantFailureSource === null && readiness.ready === false) {
    const excludeIds = currentDrillId ? [currentDrillId] : [];
    const altDrillId = selectDrillForFailureSource({
      conceptId,
      level: currentCurriculumLevel,
      failureSource: null,
      excludeDrillIds: excludeIds,
    });
    if (altDrillId) {
      return finish({
        recommendedAction: "change_drill_same_level",
        recommendedLevel: currentCurriculumLevel,
        recommendedDrillId: altDrillId,
        reasonCode: "diagnosis_unclear",
        reasonHi: "Evidence mixed है। उसी learning demand को दूसरी picture में देखें ताकि मुख्य दिक्कत साफ़ हो सके।",
        focusFailureSource: null,
        confidence: diagnostic.confidence,
      });
    }
    // No different drill exists at this level -> fallback to repeat.
    const levelDrills = getDrillsAtLevel(conceptId, currentCurriculumLevel);
    const currentDrillValid = currentDrillId && levelDrills.some((d) => d.id === currentDrillId);
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: currentDrillValid ? currentDrillId : levelDrills[0]?.id ?? null,
      reasonCode: "diagnosis_unclear",
      reasonHi: "Evidence mixed है। उसी learning demand को दूसरी picture में देखें ताकि मुख्य दिक्कत साफ़ हो सके।",
      focusFailureSource: null,
      confidence: diagnostic.confidence,
    });
  }

  // RULE 5 — information gap (step back; more decision complexity is wrong move)
  if (diagnostic.dominantFailureSource === "information") {
    const prevLevel = getPreviousAvailableLevel(conceptId, currentCurriculumLevel);
    if (prevLevel !== null) {
      return finish({
        recommendedAction: "step_back_level",
        recommendedLevel: prevLevel,
        recommendedDrillId: selectDrillForFailureSource({ conceptId, level: prevLevel, failureSource: "information" }),
        reasonCode: "information_gap",
        reasonHi: getFailureReasonHi("information"),
        focusFailureSource: "information",
        confidence: diagnostic.confidence,
      });
    }
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: selectDrillForFailureSource({
        conceptId,
        level: currentCurriculumLevel,
        failureSource: "information",
      }),
      reasonCode: "information_gap",
      reasonHi: getFailureReasonHi("information"),
      focusFailureSource: "information",
      confidence: diagnostic.confidence,
    });
  }

  // RULES 6-9 — position / decision / execution / communication: hold at
  // current level, never an automatic conceptual step-back.
  if (["position", "decision", "execution", "communication"].includes(diagnostic.dominantFailureSource)) {
    const source = diagnostic.dominantFailureSource;
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: currentCurriculumLevel,
      recommendedDrillId: selectDrillForFailureSource({ conceptId, level: currentCurriculumLevel, failureSource: source }),
      reasonCode: getFailureReasonCode(source),
      reasonHi: getFailureReasonHi(source),
      focusFailureSource: source,
      confidence: diagnostic.confidence,
    });
  }

  // RULE 10 — Level 6 special case
  if (currentCurriculumLevel === 6) {
    const stability = evaluateGameTestStability({ conceptId, evidenceList: conceptEvidence, now });
    const lowestL6DrillId = getDrillsAtLevel(conceptId, 6)[0]?.id ?? null;
    if (stability.stable) {
      return finish({
        recommendedAction: "game_test",
        recommendedLevel: 6,
        recommendedDrillId: lowestL6DrillId,
        reasonCode: "ready_for_game_test",
        reasonHi: "Game Test evidence में Action quality stable है। Concept को game context में monitor करते रहें।",
        focusFailureSource: null,
        confidence: diagnostic.confidence,
      });
    }
    return finish({
      recommendedAction: "repeat_with_focus",
      recommendedLevel: 6,
      recommendedDrillId: lowestL6DrillId,
      reasonCode: "game_test_not_stable",
      reasonHi: "Game Test में Action quality अभी stable नहीं है। इसी game demand पर और evidence चाहिए।",
      focusFailureSource: diagnostic.dominantFailureSource,
      confidence: diagnostic.confidence,
    });
  }

  // RULE 11 — ready to progress
  if (readiness.ready === true) {
    const nextLevel = getNextAvailableLevel(conceptId, currentCurriculumLevel);
    if (nextLevel !== null) {
      return finish({
        recommendedAction: "progress_next_level",
        recommendedLevel: nextLevel,
        recommendedDrillId: selectDrillForFailureSource({ conceptId, level: nextLevel, failureSource: null }),
        reasonCode: "ready_to_progress",
        reasonHi: "Current learning demand पर Action quality stable है। अब अगले available curriculum level की picture दिखाएँ।",
        focusFailureSource: null,
        confidence: diagnostic.confidence,
      });
    }
  }

  // RULE 12 — fallback
  return finish({
    recommendedAction: "repeat_with_focus",
    recommendedLevel: currentCurriculumLevel,
    recommendedDrillId: selectDrillForFailureSource({
      conceptId,
      level: currentCurriculumLevel,
      failureSource: diagnostic.dominantFailureSource,
    }),
    reasonCode: "diagnosis_unclear",
    reasonHi: "अभी इसी learning demand पर और focused evidence चाहिए।",
    focusFailureSource: diagnostic.dominantFailureSource,
    confidence: diagnostic.confidence,
  });
}

/* ---- 7C.9 Progression engine service object ---- */
export const progressionEngine = {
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
};
