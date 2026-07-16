import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS } from "../curriculum/index.js";
import { buildConceptDiagnostic } from "./diagnosticEngine.js";
import {
  buildProgressionRecommendation,
  getDrillsAtLevel,
  getNextAvailableLevel,
  getPreviousAvailableLevel,
} from "./progressionEngine.js";

/* ----------------------------------------------------------------------------
   7D. SESSION COMPOSITION ENGINE
   ----------------------------------------------------------------------------
   GOALKEEPER + AVAILABLE TIME + PROGRESSION RECOMMENDATIONS + CURRICULUM ->
   COHERENT GK SESSION PLAN. Reads diagnosticEngine (7B) and progressionEngine
   (7C) but duplicates none of their logic — every diagnosis/recommendation
   used here is computed by calling into those engines, never recomputed.
   Curriculum content (Section 4B) is read-only throughout.
---------------------------------------------------------------------------- */

/* ---- 7D.1 Types (JSDoc, same reasoning as Sections 3, 7B.1, 7C.1) ----

  SessionCompositionRequest: {
    goalkeeperId: string,
    durationMinutes: number,
    primaryConceptId: string | null,
    phaseFocus: string | null,
    maxConcepts: number,
    preferredDrillIds: string[],
    excludedDrillIds: string[],
    generatedAt: string,
  }

  SessionDrillBlock: {
    order: number,
    drillId: string,
    conceptId: string,
    sessionRole: string,
    level: number,
    durationMinutes: number,
    focusFailureSource: string | null,
    purposeHi: string,
    coachCueHi: string,
    reasonHi: string,
    sourceRecommendationAction: string | null,
  }

  SessionComposition: {
    id: string,
    goalkeeperId: string,
    durationMinutes: number,
    primaryConceptId: string | null,
    conceptIds: string[],
    phaseFocus: string | null,
    blocks: SessionDrillBlock[],
    totalPlannedMinutes: number,
    unallocatedMinutes: number,
    compositionConfidence: "low" | "medium" | "high",
    warnings: string[],
    progressionRecommendations: ProgressionRecommendation[],
    generatedAt: string,
  }
------------------------------------------------------------------------- */

/* ---- 7D.2 Request normalisation (pure, never mutates input) ---- */
export function normalizeSessionCompositionRequest(request) {
  const src = request || {};

  let durationMinutes = Number.isFinite(src.durationMinutes) ? src.durationMinutes : 60;
  durationMinutes = Math.min(120, Math.max(30, durationMinutes));

  let maxConcepts = Number.isFinite(src.maxConcepts) ? Math.trunc(src.maxConcepts) : 2;
  maxConcepts = Math.min(3, Math.max(1, maxConcepts));

  const excludedDrillIds = [...new Set(src.excludedDrillIds || [])];
  const preferredDrillIds = [...new Set(src.preferredDrillIds || [])].filter(
    (id) => !excludedDrillIds.includes(id) // excluded wins on conflict
  );

  return {
    goalkeeperId: src.goalkeeperId ?? null,
    durationMinutes,
    primaryConceptId: src.primaryConceptId ?? null,
    phaseFocus: src.phaseFocus ?? null,
    maxConcepts,
    preferredDrillIds,
    excludedDrillIds,
    generatedAt: src.generatedAt ?? new Date().toISOString(),
  };
}

/* ---- 7D.3 Session role order ---- */
export const SESSION_ROLE_ORDER = {
  activation: 1,
  "main-learning": 2,
  decision: 3,
  "game-test": 4,
};

export function getSessionRoleRank(sessionRole) {
  return SESSION_ROLE_ORDER[sessionRole] ?? 99;
}

/* ---- 7D.4 Drill duration helpers ---- */
export function getDrillDurationBounds(drill) {
  return { min: drill.duration.min, max: drill.duration.max };
}

export function getPreferredDrillDuration(drill) {
  return Math.round((drill.duration.min + drill.duration.max) / 2);
}

export function allocateBlockDurations({ drills, durationMinutes }) {
  // Work on a plain copy — never mutate the drills passed in.
  let working = drills.map((d) => ({ id: d.id, min: d.duration.min, max: d.duration.max, sessionRole: d.sessionRole }));
  const droppedDrillIds = [];

  // B. Drop from the end until minimum durations fit.
  while (working.length > 0 && working.reduce((sum, d) => sum + d.min, 0) > durationMinutes) {
    const removed = working.pop();
    droppedDrillIds.push(removed.id);
  }

  const allocations = working.map((d) => ({ drillId: d.id, durationMinutes: d.min }));
  let totalAllocatedMinutes = allocations.reduce((sum, a) => sum + a.durationMinutes, 0);
  let remaining = durationMinutes - totalAllocatedMinutes;

  // C. Distribute remaining minutes one at a time, priority: game-test,
  // decision, main-learning, activation; within a role, earlier order first.
  const rolePriority = { "game-test": 0, decision: 1, "main-learning": 2, activation: 3 };
  const fillOrder = working
    .map((d, idx) => idx)
    .sort((a, b) => {
      const pa = rolePriority[working[a].sessionRole] ?? 4;
      const pb = rolePriority[working[b].sessionRole] ?? 4;
      if (pa !== pb) return pa - pb;
      return a - b;
    });

  while (remaining > 0) {
    let allocatedThisRound = false;
    for (const idx of fillOrder) {
      if (remaining <= 0) break;
      if (allocations[idx].durationMinutes < working[idx].max) {
        allocations[idx].durationMinutes += 1;
        totalAllocatedMinutes += 1;
        remaining -= 1;
        allocatedThisRound = true;
      }
    }
    if (!allocatedThisRound) break; // every drill at its max
  }

  return {
    allocations,
    totalAllocatedMinutes,
    unallocatedMinutes: durationMinutes - totalAllocatedMinutes,
    droppedDrillIds,
  };
}

/* ---- 7D.5 Session concept priority ---- */
export function scoreConceptForSession({ concept, recommendation, diagnostic, phaseFocus, primaryConceptId }) {
  let score = 0;
  if (concept.id === primaryConceptId) score += 100;

  const actionScores = {
    step_back_level: 35,
    repeat_with_focus: 30,
    change_drill_same_level: 25,
    hold_collect_evidence: 20,
    progress_next_level: 18,
    game_test: 12,
  };
  score += actionScores[recommendation.recommendedAction] ?? 0;

  if (diagnostic.dominantFailureSource !== null) score += 15;

  if (diagnostic.confidence === "high") score += 10;
  else if (diagnostic.confidence === "medium") score += 5;

  if (phaseFocus !== null && (concept.phases || []).includes(phaseFocus)) score += 12;

  if (recommendation.reasonCode === "good_result_weak_action") score += 20;
  if (recommendation.reasonCode === "poor_result_good_action") score += 8;
  if (recommendation.reasonCode === "information_gap") score += 15;

  return score;
}

/* ---- 7D.6 Concept session context (wraps 7B/7C, duplicates nothing) ---- */
export function buildConceptSessionContext({ goalkeeperId, conceptId, evidenceList, now }) {
  const concept = CURRICULUM_CONCEPTS.find((c) => c.id === conceptId);
  const diagnostic = buildConceptDiagnostic({ goalkeeperId, conceptId, evidenceList, now });
  const recommendation = buildProgressionRecommendation({ goalkeeperId, conceptId, evidenceList, now });
  const priorityScore = scoreConceptForSession({
    concept,
    recommendation,
    diagnostic,
    phaseFocus: null,
    primaryConceptId: null,
  });
  return { concept, diagnostic, recommendation, priorityScore };
}

/* ---- 7D.7 Select session concepts ---- */
export function selectSessionConcepts({ goalkeeperId, evidenceList, primaryConceptId, phaseFocus, maxConcepts, now }) {
  const contexts = CURRICULUM_CONCEPTS.map((c) => {
    const ctx = buildConceptSessionContext({ goalkeeperId, conceptId: c.id, evidenceList, now });
    return {
      ...ctx,
      priorityScore: scoreConceptForSession({
        concept: ctx.concept,
        recommendation: ctx.recommendation,
        diagnostic: ctx.diagnostic,
        phaseFocus,
        primaryConceptId,
      }),
    };
  });

  contexts.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.concept.id < b.concept.id ? -1 : a.concept.id > b.concept.id ? 1 : 0;
  });

  const validPrimary = primaryConceptId ? contexts.find((c) => c.concept.id === primaryConceptId) : null;
  const ordered = validPrimary
    ? [validPrimary, ...contexts.filter((c) => c.concept.id !== primaryConceptId)]
    : contexts;

  const selected = [];
  for (const ctx of ordered) {
    if (selected.length === 0) {
      selected.push(ctx);
      continue;
    }
    if (selected.length >= maxConcepts) break;

    const first = selected[0];
    const sharesPhase = (ctx.concept.phases || []).some((p) => (first.concept.phases || []).includes(p));
    const sharesFamily = ctx.concept.familyId === first.concept.familyId;
    const sharesFailure =
      ctx.diagnostic.dominantFailureSource !== null &&
      ctx.diagnostic.dominantFailureSource === first.diagnostic.dominantFailureSource;
    const sharesPhaseFocus =
      phaseFocus !== null &&
      (ctx.concept.phases || []).includes(phaseFocus) &&
      (first.concept.phases || []).includes(phaseFocus);

    if (sharesPhase || sharesFamily || sharesFailure || sharesPhaseFocus) {
      selected.push(ctx);
    }
    // else: not coherent with the anchor concept — skipped, not forced in.
  }

  return selected.slice(0, maxConcepts);
}

/* ---- 7D.8 Candidate drill collection ---- */
export function collectCandidateDrills({ selectedContexts, preferredDrillIds, excludedDrillIds, phaseFocus }) {
  const selectedConceptIds = selectedContexts.map((ctx) => ctx.concept.id);
  const seen = new Set();
  let candidates = [];

  const addDrill = (drillId) => {
    if (!drillId || seen.has(drillId)) return;
    const drill = CURRICULUM_DRILLS.find((d) => d.id === drillId);
    if (!drill) return;
    if (!selectedConceptIds.includes(drill.conceptId)) return;
    if ((excludedDrillIds || []).includes(drillId)) return;
    seen.add(drillId);
    candidates.push(drill);
  };

  selectedContexts.forEach((ctx) => {
    const rec = ctx.recommendation;
    addDrill(rec.recommendedDrillId);
    getDrillsAtLevel(ctx.concept.id, rec.recommendedLevel).forEach((d) => addDrill(d.id));
    getDrillsAtLevel(ctx.concept.id, rec.currentLearningDemand).forEach((d) => addDrill(d.id));

    const prevLevel = getPreviousAvailableLevel(ctx.concept.id, rec.currentLearningDemand);
    if (prevLevel !== null) getDrillsAtLevel(ctx.concept.id, prevLevel).forEach((d) => addDrill(d.id));

    const nextLevel = getNextAvailableLevel(ctx.concept.id, rec.currentLearningDemand);
    if (nextLevel !== null) getDrillsAtLevel(ctx.concept.id, nextLevel).forEach((d) => addDrill(d.id));

    getDrillsAtLevel(ctx.concept.id, 6).forEach((d) => addDrill(d.id)); // Level-6 game-test drill if available
  });

  // Preferred drills retained as candidates even if the rules above didn't
  // already surface them, as long as they're valid and belong to a
  // selected concept.
  (preferredDrillIds || []).forEach((id) => {
    const drill = CURRICULUM_DRILLS.find((d) => d.id === id);
    if (drill && selectedConceptIds.includes(drill.conceptId) && !(excludedDrillIds || []).includes(id)) {
      addDrill(id);
    }
  });

  // Soft phase preference only — never a hard filter that could leave a
  // selected concept with zero candidates.
  if (phaseFocus) {
    candidates = [...candidates].sort((a, b) => {
      const aMatch = (a.phases || []).includes(phaseFocus) ? 0 : 1;
      const bMatch = (b.phases || []).includes(phaseFocus) ? 0 : 1;
      return aMatch - bMatch;
    });
  }

  return candidates;
}

/* ---- 7D.9 Learning-thread role targets ---- */
export function getTargetSessionRoles(durationMinutes) {
  if (durationMinutes <= 44) return ["activation", "main-learning", "decision"];
  if (durationMinutes <= 69) return ["activation", "main-learning", "decision", "game-test"];
  return ["activation", "main-learning", "main-learning", "decision", "game-test"];
}

/* ---- 7D.10 Drill role selection ---- */
export function selectDrillForSessionRole({ sessionRole, candidates, selectedDrillIds, selectedContexts, preferredDrillIds }) {
  const first = selectedContexts[0];
  const pool = candidates.filter((d) => !selectedDrillIds.includes(d.id));
  if (pool.length === 0) return null;

  const scoreFor = (drill) => {
    let score = 0;
    if (drill.sessionRole === sessionRole) score += 50;

    const ctx = selectedContexts.find((c) => c.concept.id === drill.conceptId);
    const rec = ctx ? ctx.recommendation : null;

    if (rec && drill.id === rec.recommendedDrillId) score += 40;
    if (rec && drill.level === rec.recommendedLevel) score += 25;
    if (rec && drill.level === rec.currentLearningDemand) score += 15;
    if (rec && rec.focusFailureSource && (drill.failureSources || []).includes(rec.focusFailureSource)) score += 15;

    if (first && drill.conceptId === first.concept.id) score += 12;
    if ((preferredDrillIds || []).includes(drill.id)) score += 20;

    if (sessionRole === "activation") {
      if (drill.level === 1) score += 12;
      else if (drill.level === 2) score += 10;
      else if (drill.level === 3) score += 5;
    }
    if (sessionRole === "main-learning") {
      if (drill.level === 2) score += 8;
      else if (drill.level === 3) score += 12;
    }
    if (sessionRole === "decision") {
      if (drill.level === 5) score += 15;
      else if (drill.level === 3) score += 5;
    }
    if (sessionRole === "game-test") {
      if (drill.level === 6) score += 20;
    }
    return score;
  };

  const scored = pool.map((drill) => ({ drill, score: scoreFor(drill) }));
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ra = getSessionRoleRank(a.drill.sessionRole);
    const rb = getSessionRoleRank(b.drill.sessionRole);
    if (ra !== rb) return ra - rb;
    if (a.drill.level !== b.drill.level) return a.drill.level - b.drill.level;
    return a.drill.id < b.drill.id ? -1 : a.drill.id > b.drill.id ? 1 : 0;
  });

  return scored[0].drill;
}

/* ---- 7D.11 Execution-gap bridge rule ----
   A SESSION bridge only — never touches currentLevelEstimate,
   currentLearningDemand, recommendedLevel, or the progression
   recommendation itself. A GK may stay conceptually at Level 5 while
   briefly rehearsing a cleaner action at a lower level within one session. */
export function getExecutionBridgeDrill({ context, candidates, selectedDrillIds }) {
  if (context.recommendation.focusFailureSource !== "execution") return null;
  if (!(context.recommendation.currentLearningDemand >= 5)) return null;

  const pool = candidates.filter(
    (d) =>
      d.conceptId === context.concept.id &&
      !selectedDrillIds.includes(d.id) &&
      (d.failureSources || []).includes("execution") &&
      d.level < context.recommendation.currentLearningDemand
  );
  if (pool.length === 0) return null;

  pool.sort((a, b) => {
    if (a.level !== b.level) return b.level - a.level; // highest available lower level first
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return pool[0];
}

/* ---- 7D.12 Build session drill sequence ----
   Also implements the information-gap composition rule (Section 12 of the
   spec) inline: a decision-role drill from an information-gap concept is
   withheld until that concept has already appeared at an
   activation/main-learning role in this same sequence. This is a
   composition-order rule only — it never touches the progression
   recommendation itself. */
export function buildSessionDrillSequence({ selectedContexts, candidates, durationMinutes, preferredDrillIds }) {
  const roleTargets = getTargetSessionRoles(durationMinutes);
  const maxBlocks = durationMinutes <= 44 ? 3 : durationMinutes <= 69 ? 4 : 5;
  const first = selectedContexts[0];

  const selected = [];
  const selectedDrillIds = [];
  const conceptsWithEarlyBlock = new Set();

  // C. Execution bridge, if eligible, placed at the earliest slot.
  if (first) {
    const bridgeDrill = getExecutionBridgeDrill({ context: first, candidates, selectedDrillIds });
    if (bridgeDrill) {
      selected.push({ drill: bridgeDrill, role: bridgeDrill.sessionRole, context: first, isExecutionBridge: true });
      selectedDrillIds.push(bridgeDrill.id);
      if (bridgeDrill.sessionRole === "activation" || bridgeDrill.sessionRole === "main-learning") {
        conceptsWithEarlyBlock.add(first.concept.id);
      }
    }
  }

  const infoGapActive = !!(first && first.recommendation.reasonCode === "information_gap");

  // D. Fill remaining role targets.
  for (const role of roleTargets) {
    if (selected.length >= maxBlocks) break;

    let pool = candidates;
    if (role === "decision" && infoGapActive && !conceptsWithEarlyBlock.has(first.concept.id)) {
      pool = candidates.filter((d) => d.conceptId !== first.concept.id); // E. information-gap rule
    }

    const drill = selectDrillForSessionRole({
      sessionRole: role,
      candidates: pool,
      selectedDrillIds,
      selectedContexts,
      preferredDrillIds,
    });

    if (drill && !selectedDrillIds.includes(drill.id)) {
      // F. never select the same drill twice — enforced by the check above.
      const ctx = selectedContexts.find((c) => c.concept.id === drill.conceptId) || first;
      selected.push({ drill, role, context: ctx, isExecutionBridge: false });
      selectedDrillIds.push(drill.id);
      if (role === "activation" || role === "main-learning") {
        conceptsWithEarlyBlock.add(drill.conceptId);
      }
    }
  }

  // G. Maximum blocks.
  const capped = selected.slice(0, maxBlocks);

  // H. Sort into the intended learning-thread role order — pedagogical,
  // not numerical; never globally re-sorted by drill level.
  capped.sort((a, b) => getSessionRoleRank(a.role) - getSessionRoleRank(b.role));

  return capped;
}

/* ---- 7D.13 Block reason generation ---- */
export function buildSessionBlockReasonHi({ drill, context, blockOrder, isExecutionBridge = false }) {
  if (isExecutionBridge) {
    return "Concept की demand वही रखते हुए Action को साफ़ करने के लिए छोटा technical bridge।";
  }
  if (drill.id === context.recommendation.recommendedDrillId) {
    return "यह drill progression recommendation से सीधे चुनी गई है।";
  }
  if (drill.sessionRole === "activation") return "आज की learning picture को देखने और शरीर को तैयार करने के लिए।";
  if (drill.sessionRole === "main-learning") return "मुख्य learning demand पर focused repetitions के लिए।";
  if (drill.sessionRole === "decision") return "Pressure और changing picture में फैसला जाँचने के लिए।";
  if (drill.sessionRole === "game-test") return "Game context में learning transfer देखने के लिए।";
  return "Session की learning thread को जोड़ने के लिए।";
}

/* ---- 7D.14 Build session composition ---- */
export function buildSessionComposition({ request, evidenceList, now }) {
  const normalized = normalizeSessionCompositionRequest(request);
  const { goalkeeperId, durationMinutes, primaryConceptId, phaseFocus, maxConcepts, preferredDrillIds, excludedDrillIds, generatedAt } =
    normalized;
  const compositionId = `session-composition-${goalkeeperId}-${generatedAt}`;

  const emptyComposition = (warnings, fallbackPrimary) => ({
    id: compositionId,
    goalkeeperId,
    durationMinutes,
    primaryConceptId: fallbackPrimary ?? null,
    conceptIds: [],
    phaseFocus,
    blocks: [],
    totalPlannedMinutes: 0,
    unallocatedMinutes: durationMinutes,
    compositionConfidence: "low",
    warnings,
    progressionRecommendations: [],
    generatedAt,
  });

  const selectedContexts = selectSessionConcepts({
    goalkeeperId,
    evidenceList,
    primaryConceptId,
    phaseFocus,
    maxConcepts,
    now,
  });

  if (selectedContexts.length === 0) {
    return emptyComposition(["Session बनाने के लिए कोई valid concept नहीं मिला।"], null);
  }

  const candidates = collectCandidateDrills({ selectedContexts, preferredDrillIds, excludedDrillIds, phaseFocus });
  const sequence = buildSessionDrillSequence({ selectedContexts, candidates, durationMinutes, preferredDrillIds });

  if (sequence.length === 0) {
    return emptyComposition(["Available time में कोई drill safely fit नहीं हुई।"], selectedContexts[0].concept.id);
  }

  const allocation = allocateBlockDurations({ drills: sequence.map((b) => b.drill), durationMinutes });
  const droppedSet = new Set(allocation.droppedDrillIds);
  const finalSequence = sequence.filter((b) => !droppedSet.has(b.drill.id));

  const blocks = finalSequence.map((b, idx) => {
    const alloc = allocation.allocations.find((a) => a.drillId === b.drill.id);
    return {
      order: idx + 1,
      drillId: b.drill.id,
      conceptId: b.drill.conceptId,
      sessionRole: b.drill.sessionRole,
      level: b.drill.level,
      durationMinutes: alloc ? alloc.durationMinutes : b.drill.duration.min,
      focusFailureSource: b.context.recommendation.focusFailureSource,
      purposeHi: b.drill.purposeHi,
      coachCueHi: b.drill.coachCueHi,
      reasonHi: buildSessionBlockReasonHi({
        drill: b.drill,
        context: b.context,
        blockOrder: idx + 1,
        isExecutionBridge: b.isExecutionBridge,
      }),
      sourceRecommendationAction: b.context.recommendation.recommendedAction,
    };
  });

  const conceptIds = [];
  blocks.forEach((b) => {
    if (!conceptIds.includes(b.conceptId)) conceptIds.push(b.conceptId);
  });

  const resolvedPrimary = conceptIds.includes(primaryConceptId) ? primaryConceptId : conceptIds[0] ?? null;

  const progressionRecommendations = selectedContexts
    .filter((ctx) => conceptIds.includes(ctx.concept.id))
    .map((ctx) => ctx.recommendation);

  const totalPlannedMinutes = blocks.reduce((sum, b) => sum + b.durationMinutes, 0);
  const unallocatedMinutes = Math.max(0, durationMinutes - totalPlannedMinutes);

  let compositionConfidence = "low";
  if (progressionRecommendations.length > 0) {
    const confidences = progressionRecommendations.map((r) => r.confidence);
    if (confidences.every((c) => c === "high")) compositionConfidence = "high";
    else if (!confidences.includes("low")) compositionConfidence = "medium";
  }

  const warnings = [];
  if (unallocatedMinutes >= 10) {
    warnings.push("कुछ समय अभी unallocated है; coach warm-up, recovery या discussion जोड़ सकता है।");
  }
  if (progressionRecommendations.some((r) => r.recommendedAction === "hold_collect_evidence")) {
    warnings.push("कम evidence वाले concept शामिल हैं; इस session में observation महत्वपूर्ण है।");
  }
  if (conceptIds.length > 1) {
    warnings.push("Session में एक से अधिक concepts हैं; coaching cues को सीमित रखें।");
  }

  return {
    id: compositionId,
    goalkeeperId,
    durationMinutes,
    primaryConceptId: resolvedPrimary,
    conceptIds,
    phaseFocus,
    blocks,
    totalPlannedMinutes,
    unallocatedMinutes,
    compositionConfidence,
    warnings,
    progressionRecommendations,
    generatedAt,
  };
}

/* ---- 7D.15 Session composer service object ---- */
export const sessionComposer = {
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
};
