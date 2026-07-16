import { CURRICULUM_DRILLS, PHASES, FAILURE_SOURCES, ACTION_RESULTS } from "../curriculum/index.js";
import {
  ACTION_QUALITY_VALUES,
  EVIDENCE_SOURCE_VALUES,
  EVIDENCE_CONFIDENCE_VALUES,
  computeFailureSourceScores,
  getDominantFailureSource,
  computeWeightedActionQualityScore,
  computeWeightedResultScore,
} from "./diagnosticEngine.js";
import { getPreferredDrillDuration } from "./sessionComposer.js";

/* ----------------------------------------------------------------------------
   7F. FIELD MODE, RAPID OBSERVATION CAPTURE & SESSION REFLECTION
   ----------------------------------------------------------------------------
   Field Mode is used mid-activity: SEE -> TAP -> WATCH AGAIN, not a reading
   screen. Default capture is exactly two taps (result + action quality);
   failure source and coach note stay optional and never pre-filled from a
   recommendation — a recommendation tells the coach what to watch, it does
   not prove what actually happened. RESULT and ACTION QUALITY stay separate
   fields throughout, same discipline as Section 7B.
---------------------------------------------------------------------------- */

/* ---- 7F.1 Types (JSDoc, same reasoning as prior sections) ----

  FieldSessionState: {
    sessionId: string,
    goalkeeperId: string,
    startedAt: string | null,
    currentBlockIndex: number,
    blockStartedAt: string | null,
    completedBlockIds: string[],
    observationIds: string[],
    status: "not_started" | "active" | "completed",
    lastObservationAt: string | null,
    endedAt: string | null,
  }

  QuickObservationDraft: {
    sessionId: string,
    goalkeeperId: string,
    conceptId: string,
    drillId: string,
    phase: string,
    observedLevel: number,
    source: string,
    actionResult: "success" | "partial" | "failure" | null,
    actionQuality: "effective" | "mixed" | "ineffective" | "not_judged" | null,
    failureSource: string | null,
    coachNoteHi: string | null,
    confidence: "low" | "medium" | "high",
  }

  SessionReflection: {
    id: string,
    sessionId: string,
    goalkeeperId: string,
    createdAt: string,
    hardestConceptId: string | null,
    mainFailureSource: string | null,
    actionVsResult: "action_better_than_result" | "result_better_than_action" | "roughly_matched" | "unclear",
    transferSeen: "yes" | "partly" | "no" | "not_judged",
    coachNoteHi: string | null,
    observationCount: number,
    completedBlockCount: number,
  }

  FieldCompatibleBlock (the common shape getFieldSessionBlocks normalises all
  three sources into — identical to CoachSessionBlockGuide, Section 7E.1):
  { order, drillId, conceptId, durationMinutes, role, titleHi, learningAimHi,
    watchForHi, interventionGuideHi, coachCueHi, coachQuestionsHi, easierHi,
    harderHi, progressionGateHi, focusFailureSource, diagnosticReasonHi }
------------------------------------------------------------------------- */

/* ---- 7F.2 Field session creation ---- */
export function createFieldSessionState({ sessionPlan, now }) {
  if (!sessionPlan || !sessionPlan.id) return null;
  if (!Array.isArray(sessionPlan.goalkeeperIds) || sessionPlan.goalkeeperIds.length === 0) return null;

  return {
    sessionId: sessionPlan.id,
    goalkeeperId: sessionPlan.goalkeeperIds[0],
    startedAt: null,
    currentBlockIndex: 0,
    blockStartedAt: null,
    completedBlockIds: [],
    observationIds: [],
    status: "not_started",
    lastObservationAt: null,
    endedAt: null,
  };
}

/* ---- 7F.3 Start field session ---- */
export function startFieldSession({ fieldSession, now }) {
  if (!fieldSession) return null;
  if (fieldSession.status === "completed") return { ...fieldSession };
  if (fieldSession.status === "active") return { ...fieldSession };

  const nowIso = new Date(now).toISOString();
  return {
    ...fieldSession,
    status: "active",
    startedAt: nowIso,
    blockStartedAt: nowIso,
  };
}

/* ---- 7F.4 Resolve field blocks (three-way fallback, curriculum-only content) ---- */
function resolveFieldBlockFromCompositionBlock(compBlock) {
  const drill = CURRICULUM_DRILLS.find((d) => d.id === compBlock.drillId);
  if (!drill) return null;
  return {
    order: compBlock.order,
    drillId: drill.id,
    conceptId: compBlock.conceptId,
    durationMinutes: compBlock.durationMinutes,
    role: compBlock.sessionRole,
    titleHi: drill.titleHi,
    learningAimHi: compBlock.purposeHi,
    watchForHi: drill.primaryObservationHi,
    interventionGuideHi: null, // only the coachPlan path (A) carries real intervention guidance
    coachCueHi: drill.coachCueHi,
    coachQuestionsHi: (drill.coachQuestionsHi || []).slice(0, 3),
    easierHi: drill.easierHi,
    harderHi: drill.harderHi,
    progressionGateHi: drill.progressionGate ? drill.progressionGate.descriptionHi : null,
    focusFailureSource: compBlock.focusFailureSource,
    diagnosticReasonHi: compBlock.reasonHi,
  };
}

function resolveFieldBlockFromLegacyDrillRef(drillRef, index) {
  const drill = CURRICULUM_DRILLS.find((d) => d.id === drillRef.drillId);
  if (!drill) return null;
  const durationMinutes =
    Number.isFinite(drillRef.plannedMinutes) && drillRef.plannedMinutes > 0
      ? drillRef.plannedMinutes
      : getPreferredDrillDuration(drill);
  return {
    order: index + 1,
    drillId: drill.id,
    conceptId: drill.conceptId,
    durationMinutes,
    role: drill.sessionRole,
    titleHi: drill.titleHi,
    learningAimHi: drill.purposeHi,
    watchForHi: drill.primaryObservationHi,
    interventionGuideHi: null,
    coachCueHi: drill.coachCueHi,
    coachQuestionsHi: (drill.coachQuestionsHi || []).slice(0, 3),
    easierHi: drill.easierHi,
    harderHi: drill.harderHi,
    progressionGateHi: drill.progressionGate ? drill.progressionGate.descriptionHi : null,
    focusFailureSource: null,
    diagnosticReasonHi: null,
  };
}

export function getFieldSessionBlocks(sessionPlan) {
  if (!sessionPlan) return [];

  if (sessionPlan.coachPlan && Array.isArray(sessionPlan.coachPlan.blocks) && sessionPlan.coachPlan.blocks.length > 0) {
    return sessionPlan.coachPlan.blocks; // already field-compatible — CoachSessionBlockGuide IS this shape
  }
  if (sessionPlan.composition && Array.isArray(sessionPlan.composition.blocks) && sessionPlan.composition.blocks.length > 0) {
    return sessionPlan.composition.blocks.map(resolveFieldBlockFromCompositionBlock).filter((b) => b !== null);
  }
  if (Array.isArray(sessionPlan.drills) && sessionPlan.drills.length > 0) {
    return sessionPlan.drills.map(resolveFieldBlockFromLegacyDrillRef).filter((b) => b !== null);
  }
  return [];
}

/* ---- 7F.5 Current field block ---- */
export function getCurrentFieldBlock({ sessionPlan, fieldSession }) {
  if (!fieldSession) return null;
  const blocks = getFieldSessionBlocks(sessionPlan);
  return blocks[fieldSession.currentBlockIndex] || null;
}

/* ---- 7F.6 Quick observation draft ---- */
export function createQuickObservationDraft({ sessionPlan, fieldSession, block }) {
  if (!sessionPlan || !fieldSession || !block) return null;
  const drill = CURRICULUM_DRILLS.find((d) => d.id === block.drillId);
  if (!drill) return null;

  const phaseFocus = sessionPlan.composition ? sessionPlan.composition.phaseFocus : null;
  const phase = phaseFocus && (drill.phases || []).includes(phaseFocus) ? phaseFocus : drill.phases[0];

  const source = block.role === "game-test" ? "game_test" : "drill";
  const confidence = block.role === "game-test" ? "medium" : "high";

  return {
    sessionId: sessionPlan.id,
    goalkeeperId: fieldSession.goalkeeperId,
    conceptId: block.conceptId,
    drillId: block.drillId,
    phase,
    observedLevel: drill.level,
    source,
    actionResult: null,
    actionQuality: null,
    failureSource: null, // never inferred from the recommendation — see module note above
    coachNoteHi: null,
    confidence,
  };
}

/* ---- 7F.7 Quick observation validation ---- */
export function validateQuickObservationDraft(draft) {
  const errors = [];
  if (!draft) return { valid: false, errors: ["draft missing"] };

  if (!draft.sessionId) errors.push("sessionId required");
  if (!draft.goalkeeperId) errors.push("goalkeeperId required");
  if (!draft.conceptId) errors.push("conceptId required");
  if (!draft.drillId) errors.push("drillId required");
  if (!PHASES.some((p) => p.key === draft.phase)) errors.push("phase must be canonical");
  if (!(Number.isInteger(draft.observedLevel) && draft.observedLevel >= 1 && draft.observedLevel <= 6)) {
    errors.push("observedLevel must be 1-6");
  }
  if (!EVIDENCE_SOURCE_VALUES.includes(draft.source)) errors.push("source must be a canonical ObservationEvidence source");
  if (draft.actionResult === null || draft.actionResult === undefined || !ACTION_RESULTS.some((r) => r.key === draft.actionResult)) {
    errors.push("actionResult is required and must be canonical");
  }
  if (
    draft.actionQuality === null ||
    draft.actionQuality === undefined ||
    !ACTION_QUALITY_VALUES.includes(draft.actionQuality)
  ) {
    errors.push("actionQuality is required and must be canonical");
  }
  if (draft.failureSource !== null && draft.failureSource !== undefined && !FAILURE_SOURCES.some((f) => f.key === draft.failureSource)) {
    errors.push("failureSource must be one of the five canonical sources, or null");
  }
  if (!EVIDENCE_CONFIDENCE_VALUES.includes(draft.confidence)) errors.push("confidence must be canonical");

  return { valid: errors.length === 0, errors };
}

/* ---- 7F.8 Convert quick observation to evidence ---- */
export function quickObservationToEvidence({ draft, now }) {
  const { valid } = validateQuickObservationDraft(draft);
  if (!valid) return null;

  return {
    id: `evidence-${draft.goalkeeperId}-${now}-${draft.drillId}`,
    goalkeeperId: draft.goalkeeperId,
    conceptId: draft.conceptId,
    drillId: draft.drillId,
    sessionId: draft.sessionId,
    timestamp: new Date(now).toISOString(),
    phase: draft.phase,
    failureSource: draft.failureSource ?? null,
    actionResult: draft.actionResult,
    actionQuality: draft.actionQuality,
    confidence: draft.confidence,
    coachNoteHi: draft.coachNoteHi ?? null,
    observedLevel: draft.observedLevel,
    source: draft.source,
  };
}

/* ---- 7F.9 Save field observation — the one function with repository side
   effects. Repositories are passed in explicitly (dependency injection)
   rather than imported as module singletons, since they're React-context-
   scoped (created per-provider in Section 6) — this keeps the function
   testable and keeps repository wiring entirely at the call site, same
   principle as every other engine in this file reading evidence lists
   passed in rather than fetching them itself. ---- */
export async function saveFieldObservation({ draft, fieldSession, now, evidenceRepository, fieldSessionRepository }) {
  const evidence = quickObservationToEvidence({ draft, now });
  if (!evidence) {
    return { saved: false, evidence: null, fieldSession };
  }

  await evidenceRepository.save(evidence);

  const observationIds = fieldSession.observationIds.includes(evidence.id)
    ? [...fieldSession.observationIds]
    : [...fieldSession.observationIds, evidence.id];

  const updatedFieldSession = {
    ...fieldSession,
    observationIds,
    lastObservationAt: evidence.timestamp,
  };

  await fieldSessionRepository.save(updatedFieldSession);

  return { saved: true, evidence, fieldSession: updatedFieldSession };
}

/* ---- 7F.10 Advance field block ---- */
export function advanceFieldBlock({ sessionPlan, fieldSession, now }) {
  if (!fieldSession) return null;
  if (fieldSession.status !== "active") return { ...fieldSession };

  const blocks = getFieldSessionBlocks(sessionPlan);
  const currentBlock = blocks[fieldSession.currentBlockIndex];
  const completedBlockIds =
    currentBlock && !fieldSession.completedBlockIds.includes(currentBlock.drillId)
      ? [...fieldSession.completedBlockIds, currentBlock.drillId]
      : [...fieldSession.completedBlockIds];

  const nowIso = new Date(now).toISOString();
  const nextIndex = fieldSession.currentBlockIndex + 1;

  if (nextIndex < blocks.length) {
    return { ...fieldSession, completedBlockIds, currentBlockIndex: nextIndex, blockStartedAt: nowIso, status: "active" };
  }
  return {
    ...fieldSession,
    completedBlockIds,
    currentBlockIndex: blocks.length,
    blockStartedAt: null,
    status: "completed",
    endedAt: nowIso,
  };
}

/* ---- 7F.11 End field session early ---- */
export function endFieldSessionEarly({ fieldSession, now }) {
  if (!fieldSession) return null;
  if (fieldSession.status === "completed") return { ...fieldSession };
  return {
    ...fieldSession,
    status: "completed",
    blockStartedAt: null,
    endedAt: new Date(now).toISOString(),
    // completedBlockIds deliberately untouched — ending early is not proof
    // the current block was completed.
  };
}

/* ---- 7F.12 Field Mode engine service object ---- */
export const fieldModeEngine = {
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
};

/* ---- 7F.13 Session reflection builder (own function, not part of
   fieldModeEngine's 10-method list — matches Section 23/14 exactly as
   specified: fieldModeEngine's expected method count is 10, and this isn't
   one of the ten named). ---- */
export function buildSessionReflectionDraft({ sessionPlan, fieldSession, evidenceList, now }) {
  const filtered = evidenceList.filter(
    (ev) => ev.sessionId === sessionPlan.id && ev.goalkeeperId === fieldSession.goalkeeperId
  );

  const conceptIds = [...new Set(filtered.map((ev) => ev.conceptId))];
  const conceptTotals = conceptIds
    .map((conceptId) => {
      const conceptEvidence = filtered.filter((ev) => ev.conceptId === conceptId);
      const scores = computeFailureSourceScores(conceptEvidence, now);
      const total = Object.values(scores).reduce((sum, v) => sum + v, 0);
      return { conceptId, total };
    })
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      return a.conceptId < b.conceptId ? -1 : a.conceptId > b.conceptId ? 1 : 0;
    });
  const hardestConceptId = conceptTotals.length > 0 && conceptTotals[0].total > 0 ? conceptTotals[0].conceptId : null;

  const overallScores = computeFailureSourceScores(filtered, now);
  const mainFailureSource = getDominantFailureSource(overallScores);

  const actionQualityScore = computeWeightedActionQualityScore(filtered, now);
  const resultScore = computeWeightedResultScore(filtered, now);
  let actionVsResult = "unclear";
  if (actionQualityScore !== null && resultScore !== null) {
    if (actionQualityScore - resultScore >= 0.2) actionVsResult = "action_better_than_result";
    else if (resultScore - actionQualityScore >= 0.2) actionVsResult = "result_better_than_action";
    else actionVsResult = "roughly_matched";
  }

  return {
    id: `reflection-${sessionPlan.id}-${now}`,
    sessionId: sessionPlan.id,
    goalkeeperId: fieldSession.goalkeeperId,
    createdAt: new Date(now).toISOString(),
    hardestConceptId,
    mainFailureSource,
    actionVsResult,
    transferSeen: "not_judged",
    coachNoteHi: null,
    observationCount: filtered.length,
    completedBlockCount: fieldSession.completedBlockIds.length,
  };
}
