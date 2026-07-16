import { FAILURE_SOURCES, ACTION_RESULTS, PHASES } from "../curriculum/index.js";

/* ----------------------------------------------------------------------------
   7B. EVIDENCE MODEL & DIAGNOSTIC ENGINE
   ----------------------------------------------------------------------------
   Sits between COACH OBSERVATION -> FAILURE SOURCE -> CONCEPT -> CURRENT
   LEVEL -> NEXT ACTION. Pure, isolated, testable — no React, no UI, no
   curriculum-content mutation. Does not replace progression gates; this is
   an estimate/diagnosis layer that reads evidence, not curriculum truth.

   Core principle enforced throughout: RESULT QUALITY and ACTION QUALITY are
   tracked as separate fields and never conflated. A drill can fail with a
   good decision (execution/bad luck) and succeed with a bad decision
   (position/luck) — the engine is built so that's representable and doesn't
   silently get flattened into "it worked" / "it didn't".
---------------------------------------------------------------------------- */

/* ---- 7B.1 Types (JSDoc — same reasoning as Section 3: no TS target here) ----

  ObservationEvidence: {
    id: string,
    goalkeeperId: string,
    conceptId: string,
    drillId: string | null,
    sessionId: string | null,
    timestamp: string,               // ISO datetime

    phase: string,                   // one of PHASES keys

    failureSource: string | null,    // one of the 5 real failure sources, or
                                      // null if no meaningful failure was
                                      // observed. Never "none" — nullable
                                      // instead of a fake value. This does
                                      // NOT change drill.failureSources,
                                      // which stays the existing 5-value set.

    actionResult: "success" | "partial" | "failure",
    actionQuality: "effective" | "mixed" | "ineffective" | "not_judged",
    confidence: "low" | "medium" | "high",

    coachNoteHi: string | null,
    observedLevel: number | null,    // 1-6, if this evidence is tied to a
                                      // specific curriculum level

    source: "drill" | "game_test" | "session_reflection" | "coach_flag",
  }

  ConceptDiagnosticSummary: {
    goalkeeperId: string,
    conceptId: string,

    evidenceCount: number,
    weightedEvidenceCount: number,

    dominantFailureSource: string | null,
    failureSourceScores: {
      information: number, position: number, decision: number,
      execution: number, communication: number
    },

    actionQualityScore: number | null,   // 0-1, weighted mean
    resultScore: number | null,          // 0-1, weighted mean

    currentLevelEstimate: number,        // 1-6, always resolves (never null)

    confidence: "low" | "medium" | "high",

    recentEvidenceIds: string[],         // max 10, newest first
    lastObservedAt: string | null,
  }
------------------------------------------------------------------------- */

/* ---- 7B.2 Canonical values for the evidence model ---- */
// failureSource for evidence reuses FAILURE_SOURCES (the 5 real values,
// Section 2) — deliberately NOT extended with "none"; absence is modelled by
// evidence.failureSource being null, not by a sixth fake canonical value.
export const ACTION_QUALITY_VALUES = ["effective", "mixed", "ineffective", "not_judged"];
export const EVIDENCE_CONFIDENCE_VALUES = ["low", "medium", "high"];
export const EVIDENCE_SOURCE_VALUES = ["drill", "game_test", "session_reflection", "coach_flag"];
// ACTION_RESULTS (Section 2) is reused as-is for evidence.actionResult.

// Hindi labels for THIS diagnostic display only (Pass 3A §16's exact wording
// — deliberately separate from FAILURE_SOURCES' existing .hi values used
// elsewhere in the app for drill-level failure-source display, which use
// longer coach-cue-style phrasing). Keeping these distinct avoids silently
// changing meaning of an already-shipped display.
export const DIAGNOSTIC_FAILURE_SOURCE_HI = {
  information: "जानकारी पढ़ना",
  position: "Position",
  decision: "फैसला",
  execution: "Action करना",
  communication: "Communication",
};

/* ---- 7B.3 Evidence weighting (pure) ---- */
const EVIDENCE_SOURCE_WEIGHTS = { drill: 1.0, game_test: 1.5, session_reflection: 0.6, coach_flag: 1.2 };
const EVIDENCE_CONFIDENCE_MULTIPLIERS = { low: 0.6, medium: 1.0, high: 1.3 };

function getRecencyMultiplier(evidence, now) {
  const ageMs = now - new Date(evidence.timestamp).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  if (ageDays <= 7) return 1.0;
  if (ageDays <= 21) return 0.8;
  if (ageDays <= 45) return 0.6;
  return 0.4;
}

export function getEvidenceWeight(evidence, now) {
  const sourceWeight = EVIDENCE_SOURCE_WEIGHTS[evidence.source] ?? 0;
  const confidenceMultiplier = EVIDENCE_CONFIDENCE_MULTIPLIERS[evidence.confidence] ?? 0;
  const recencyMultiplier = getRecencyMultiplier(evidence, now);
  return sourceWeight * confidenceMultiplier * recencyMultiplier; // not rounded, per spec
}

/* ---- 7B.4 Action quality / result scoring (pure) ---- */
export function scoreActionQuality(actionQuality) {
  if (actionQuality === "effective") return 1;
  if (actionQuality === "mixed") return 0.5;
  if (actionQuality === "ineffective") return 0;
  return null; // not_judged
}

export function scoreActionResult(actionResult) {
  if (actionResult === "success") return 1;
  if (actionResult === "partial") return 0.5;
  return 0; // failure
}

/* ---- 7B.5 Failure-source diagnosis (pure) ---- */
const FAILURE_SOURCE_QUALITY_MULTIPLIER = { ineffective: 1.0, mixed: 0.6, effective: 0.2, not_judged: 0.5 };

export function computeFailureSourceScores(evidenceList, now) {
  const scores = { information: 0, position: 0, decision: 0, execution: 0, communication: 0 };
  evidenceList.forEach((ev) => {
    if (!ev.failureSource) return; // nullable — evidence with no observed failure contributes nothing
    const weight = getEvidenceWeight(ev, now);
    const qualityMultiplier = FAILURE_SOURCE_QUALITY_MULTIPLIER[ev.actionQuality] ?? 0;
    const contribution = weight * qualityMultiplier;
    // The coach's recorded failure source is taken as-is — the engine
    // aggregates it, it never infers or overrides which source applies.
    scores[ev.failureSource] = (scores[ev.failureSource] ?? 0) + contribution;
  });
  return scores;
}

/* ---- 7B.6 Dominant failure source (pure) ---- */
export function getDominantFailureSource(failureSourceScores) {
  const entries = Object.entries(failureSourceScores).sort((a, b) => b[1] - a[1]);
  const [topKey, topScore] = entries[0];
  const secondScore = entries[1] ? entries[1][1] : 0;
  if (topScore === 0) return null; // all scores zero
  if (topScore < 1.5) return null; // too weak to call a diagnosis
  if (topScore - secondScore < 0.35) return null; // too ambiguous to call
  return topKey;
}

/* ---- 7B.7 Weighted action-quality score (pure) ---- */
export function computeWeightedActionQualityScore(evidenceList, now) {
  const judgeable = evidenceList.filter((ev) => ev.actionQuality !== "not_judged");
  if (judgeable.length === 0) return null;
  let weightSum = 0;
  let weightedScoreSum = 0;
  judgeable.forEach((ev) => {
    const w = getEvidenceWeight(ev, now);
    weightSum += w;
    weightedScoreSum += w * scoreActionQuality(ev.actionQuality);
  });
  if (weightSum === 0) return null;
  return weightedScoreSum / weightSum;
}

/* ---- 7B.8 Weighted result score (pure) ---- */
export function computeWeightedResultScore(evidenceList, now) {
  if (evidenceList.length === 0) return null;
  let weightSum = 0;
  let weightedScoreSum = 0;
  evidenceList.forEach((ev) => {
    const w = getEvidenceWeight(ev, now);
    weightSum += w;
    weightedScoreSum += w * scoreActionResult(ev.actionResult);
  });
  if (weightSum === 0) return null;
  return weightedScoreSum / weightSum;
}

/* ---- 7B.9 Level estimation (pure) ----
   An estimate only — does not replace progression gates (Section 4B drill
   data) and does not infer levels a concept intentionally skips (Section
   4B's intentional 1/2/3/4/6 or 1/2/3/5/6 level sets are curriculum-layer
   facts; this function only ever looks at evidence actually present). */
export function estimateCurrentLevel(evidenceList, now) {
  const usable = evidenceList.filter((ev) => ev.observedLevel !== null && ev.actionQuality !== "not_judged");

  const byLevel = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  usable.forEach((ev) => {
    if (byLevel[ev.observedLevel]) byLevel[ev.observedLevel].push(ev);
  });

  function levelPasses(level) {
    const evs = byLevel[level];
    if (!evs || evs.length === 0) return false;
    let weightSum = 0;
    let weightedScoreSum = 0;
    evs.forEach((ev) => {
      const w = getEvidenceWeight(ev, now);
      weightSum += w; // weighted evidence count = sum of weights, not raw count
      weightedScoreSum += w * scoreActionQuality(ev.actionQuality);
    });
    if (weightSum < 3) return false;
    const score = weightSum === 0 ? 0 : weightedScoreSum / weightSum;
    return score >= 0.75;
  }

  for (let level = 6; level >= 2; level--) {
    if (levelPasses(level)) return level;
  }
  return 1;
}

/* ---- 7B.10 Concept diagnostic builder (pure) ---- */
export function buildConceptDiagnostic({ goalkeeperId, conceptId, evidenceList, now }) {
  const filtered = evidenceList.filter((ev) => ev.goalkeeperId === goalkeeperId && ev.conceptId === conceptId);

  const evidenceCount = filtered.length;
  const weightedEvidenceCount = filtered.reduce((sum, ev) => sum + getEvidenceWeight(ev, now), 0);

  const failureSourceScores = computeFailureSourceScores(filtered, now);
  const dominantFailureSource = getDominantFailureSource(failureSourceScores);
  const actionQualityScore = computeWeightedActionQualityScore(filtered, now);
  const resultScore = computeWeightedResultScore(filtered, now);
  const currentLevelEstimate = estimateCurrentLevel(filtered, now);

  let confidence = "low";
  if (weightedEvidenceCount >= 5) confidence = "high";
  else if (weightedEvidenceCount >= 2) confidence = "medium";

  const sortedNewestFirst = [...filtered].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  const recentEvidenceIds = sortedNewestFirst.slice(0, 10).map((ev) => ev.id);
  const lastObservedAt = sortedNewestFirst.length > 0 ? sortedNewestFirst[0].timestamp : null;

  return {
    goalkeeperId,
    conceptId,
    evidenceCount,
    weightedEvidenceCount,
    dominantFailureSource,
    failureSourceScores,
    actionQualityScore,
    resultScore,
    currentLevelEstimate,
    confidence,
    recentEvidenceIds,
    lastObservedAt,
  };
}

/* ---- 7B.11 Result-action mismatch signal (pure) ----
   A diagnostic signal, not a failure source — mismatch and failureSource
   are deliberately different concepts and never merged into one value. */
export function detectResultActionMismatch(evidenceList, now) {
  const weightedEvidenceCount = evidenceList.reduce((sum, ev) => sum + getEvidenceWeight(ev, now), 0);
  if (weightedEvidenceCount < 2) return null;

  const resultScore = computeWeightedResultScore(evidenceList, now);
  const actionQualityScore = computeWeightedActionQualityScore(evidenceList, now);
  if (resultScore === null || actionQualityScore === null) return null;

  let type = null;
  if (resultScore >= 0.7 && actionQualityScore <= 0.4) type = "good_result_weak_action";
  else if (resultScore <= 0.4 && actionQualityScore >= 0.7) type = "poor_result_good_action";
  if (!type) return null;

  const sortedNewestFirst = [...evidenceList].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    type,
    strength: Math.abs(resultScore - actionQualityScore),
    evidenceIds: sortedNewestFirst.slice(0, 10).map((ev) => ev.id),
  };
}

/* ---- 7B.12 Diagnostic engine service object ---- */
export const diagnosticEngine = {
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
};
