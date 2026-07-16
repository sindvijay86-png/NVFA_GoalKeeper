import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS } from "../curriculum/index.js";
import { DIAGNOSTIC_FAILURE_SOURCE_HI } from "./diagnosticEngine.js";

/* ----------------------------------------------------------------------------
   7E. COACH SESSION PLAN
   ----------------------------------------------------------------------------
   SessionComposition (7D) answers "what drills belong in today's session?"
   This section answers "what is the coach trying to teach, what should they
   watch, when should they intervene, how do they move through it?" It only
   organises and summarises existing curriculum/diagnostic/recommendation
   information — no new coaching content is invented anywhere here.
---------------------------------------------------------------------------- */

/* ---- 7E.1 Types (JSDoc, same reasoning as prior sections) ----

  CoachSessionPlan: {
    id: string,
    sessionCompositionId: string,
    goalkeeperId: string,
    sessionTitleHi: string,
    sessionObjectiveHi: string,
    primaryConceptId: string | null,
    conceptIds: string[],
    durationMinutes: number,
    coachFocusHi: string,
    sessionThreadHi: string,
    blocks: CoachSessionBlockGuide[],
    openingBriefHi: string,
    closingQuestionsHi: string[],
    planWarnings: string[],
    generatedAt: string,
  }

  CoachSessionBlockGuide: {
    order: number,
    drillId: string,
    conceptId: string,
    durationMinutes: number,
    role: string,
    titleHi: string,
    learningAimHi: string,
    watchForHi: string,
    interventionGuideHi: string,
    coachCueHi: string,
    coachQuestionsHi: string[],
    easierHi: string,
    harderHi: string,
    progressionGateHi: string | null,
    focusFailureSource: string | null,
    diagnosticReasonHi: string | null,
  }
------------------------------------------------------------------------- */

/* ---- 7E.2 Session title ---- */
export function buildCoachSessionTitleHi({ composition }) {
  const validConceptIds = (composition.conceptIds || []).filter((id) => CURRICULUM_CONCEPTS.some((c) => c.id === id));

  if (composition.primaryConceptId) {
    const concept = CURRICULUM_CONCEPTS.find((c) => c.id === composition.primaryConceptId);
    if (concept) return `${concept.titleHi}: आज का GK Session`;
  }
  if (validConceptIds.length === 1) {
    const concept = CURRICULUM_CONCEPTS.find((c) => c.id === validConceptIds[0]);
    if (concept) return `${concept.titleHi}: आज का GK Session`;
  }
  if (validConceptIds.length > 1) return "GK Learning Session";
  return "आज का GK Session";
}

/* ---- 7E.3 Session objective ---- */
export function buildSessionObjectiveHi({ composition }) {
  const recs = composition.progressionRecommendations || [];
  const primaryRec = recs.find((r) => r.conceptId === composition.primaryConceptId);
  const rec = primaryRec || recs[0];
  if (!rec) return "आज का उद्देश्य selected GK concepts पर focused observation और learning है।";

  const concept = CURRICULUM_CONCEPTS.find((c) => c.id === rec.conceptId);
  const conceptTitle = concept ? concept.titleHi : "इस concept";

  if (rec.recommendedAction === "hold_collect_evidence") {
    return "आज का उद्देश्य Goalkeeper को इसी game picture में और observe करना है ताकि अगला coaching focus साफ़ हो सके।";
  }
  if (rec.recommendedAction === "repeat_with_focus") {
    if (rec.focusFailureSource) {
      return `आज का उद्देश्य ${conceptTitle} में ${DIAGNOSTIC_FAILURE_SOURCE_HI[rec.focusFailureSource]} पर focused काम करना है।`;
    }
    return `आज का उद्देश्य ${conceptTitle} की learning demand पर focused repetitions लेना है।`;
  }
  if (rec.recommendedAction === "change_drill_same_level") {
    return "आज का उद्देश्य उसी learning demand को नई picture में देखकर मुख्य दिक्कत साफ़ करना है।";
  }
  if (rec.recommendedAction === "progress_next_level") {
    return `आज का उद्देश्य ${conceptTitle} को अगली available learning demand में ले जाकर Action quality जाँचना है।`;
  }
  if (rec.recommendedAction === "step_back_level") {
    return "आज का उद्देश्य picture को सरल करके जरूरी information और learning cues फिर से साफ़ करना है।";
  }
  if (rec.recommendedAction === "game_test") {
    return "आज का उद्देश्य learning को Game context में देखकर transfer और stability जाँचना है।";
  }
  return "आज का उद्देश्य selected GK concepts पर focused observation और learning है।";
}

/* ---- 7E.4 Coach focus ---- */
const COACH_FOCUS_HI = {
  information: "Coach focus: GK को answer जल्दी मत दें। पहले देखें कि वह कौन-सी information देख रहा है और क्या miss कर रहा है।",
  position: "Coach focus: केवल final Action नहीं देखें। Action से पहले GK की Position और movement देखें।",
  decision: "Coach focus: Result से पहले पूछें कि GK ने कौन-सी picture पढ़ी और फैसला क्यों चुना।",
  execution: "Coach focus: Decision demand को कम किए बिना Action की quality, contact और repeatability देखें।",
  communication: "Coach focus: GK क्या बोल रहा है, किसे बोल रहा है और information समय पर पहुँच रही है या नहीं — यह देखें।",
};

export function buildCoachFocusHi({ composition }) {
  const recs = composition.progressionRecommendations || [];
  const primaryRec = recs.find((r) => r.conceptId === composition.primaryConceptId);

  let focusSource = primaryRec && primaryRec.focusFailureSource ? primaryRec.focusFailureSource : null;
  if (!focusSource) {
    const withFocus = recs.find((r) => r.focusFailureSource);
    focusSource = withFocus ? withFocus.focusFailureSource : null;
  }
  return COACH_FOCUS_HI[focusSource] ?? "Coach focus: Result और Action quality को अलग-अलग देखें। Goal या Save को अकेले judgement न बनाएँ।";
}

/* ---- 7E.5 Session thread ---- */
const SESSION_THREAD_HI = {
  activation: "देखो",
  "main-learning": "बनाओ",
  decision: "चुनो",
  "game-test": "Game में जाँचो",
};

export function buildSessionThreadHi({ composition }) {
  const blocks = composition.blocks || [];
  if (blocks.length === 0) return "अभी Session blocks उपलब्ध नहीं हैं।";

  const words = [];
  blocks.forEach((b) => {
    const word = SESSION_THREAD_HI[b.sessionRole];
    if (!word) return;
    if (words[words.length - 1] !== word) words.push(word); // collapse consecutive duplicates
  });

  if (words.length === 0) return "Session की learning thread follow करें।";
  return words.join(" → ");
}

/* ---- 7E.6 Block learning aim ---- */
const LEARNING_AIM_FOCUS_LINE = {
  information: "Focus: GK picture से जरूरी information ले रहा है या नहीं।",
  position: "Focus: Action से पहले Position useful है या नहीं।",
  decision: "Focus: GK available information से सही फैसला चुन रहा है या नहीं।",
  execution: "Focus: सही picture में Action clean और repeatable है या नहीं।",
  communication: "Focus: useful information सही player तक सही समय पर पहुँच रही है या नहीं।",
};

export function buildBlockLearningAimHi({ drill, compositionBlock, recommendation }) {
  const base =
    compositionBlock && compositionBlock.reasonHi ? compositionBlock.reasonHi : "Session की learning thread को जोड़ने के लिए।";
  const focusSource = recommendation ? recommendation.focusFailureSource : null;
  const focusLine = focusSource ? LEARNING_AIM_FOCUS_LINE[focusSource] : null;
  if (focusLine && !base.includes(focusLine)) {
    return `${base} ${focusLine}`;
  }
  return base;
}

/* ---- 7E.7 Watch-for generation ---- */
const WATCHFOR_KEYWORDS = {
  information: ["scan", "information", "cue", "pressure", "space", "runner", "flight", "ball", "picture", "opponent"],
  position: ["position", "angle", "distance", "line", "movement", "set", "balance", "body"],
  decision: ["decision", "option", "choice", "timing", "hold", "release", "attack", "stay"],
  execution: ["contact", "catch", "hands", "foot", "accuracy", "ball speed", "technique", "action", "delivery"],
  communication: ["call", "communication", "information", "player", "timing"],
};

export function buildBlockWatchForHi({ drill, recommendation }) {
  const checklist = drill.observationChecklistHi || [];
  const focusSource = recommendation ? recommendation.focusFailureSource : null;

  let selected = [];
  if (focusSource && WATCHFOR_KEYWORDS[focusSource]) {
    const keywords = WATCHFOR_KEYWORDS[focusSource];
    selected = checklist
      .filter((item) => keywords.some((kw) => item.toLowerCase().includes(kw.toLowerCase())))
      .slice(0, 4);
  }
  if (selected.length < 4) {
    for (const item of checklist) {
      if (selected.length >= 4) break;
      if (!selected.includes(item)) selected.push(item);
    }
  }

  const primary = drill.primaryObservationHi;
  if (selected.length === 0) return `मुख्य observation: ${primary} देखें।`;
  return `मुख्य observation: ${primary} देखें। खासकर: ${selected.join(", ")}`;
}

/* ---- 7E.8 Intervention guide ---- */
const INTERVENTION_ROLE_HI = {
  activation: "पहले 2–3 repetitions observe करें। तुरंत correction न दें। फिर एक cue दें और दोबारा देखें।",
  "main-learning": "एक समय में एक coaching point रखें। 3–4 repetitions के बाद short feedback दें और GK को फिर कोशिश करने दें।",
  decision: "Action से पहले answer न दें। Decision होने दें। फिर पूछें कि GK ने क्या देखा और क्यों चुना।",
  "game-test": "Live play में command कम रखें। 4–6 minute block observe करें, फिर एक या दो questions पूछें और Game दोबारा शुरू करें।",
};
const INTERVENTION_REASON_APPEND = {
  poor_result_good_action: "खराब Result के कारण सही Action को तुरंत बदलने की कोशिश न करें।",
  good_result_weak_action: "अच्छे Result के कारण कमजोर Action को ignore न करें।",
  information_gap: "पहले GK से पूछें कि उसने क्या देखा। Information दिए बिना उसकी picture समझें।",
  execution_gap: "Decision सही हो तो decision बदलने के बजाय Action quality पर feedback दें।",
};

export function buildInterventionGuideHi({ drill, recommendation, blockOrder }) {
  let base = INTERVENTION_ROLE_HI[drill.sessionRole] || "Session की learning thread के अनुसार observe करें।";
  const reasonCode = recommendation ? recommendation.reasonCode : null;
  const append = reasonCode ? INTERVENTION_REASON_APPEND[reasonCode] : null;
  if (append) base = `${base} ${append}`;
  return base;
}

/* ---- 7E.9 Coach questions (verbatim from drill data, never rewritten) ---- */
export function buildBlockCoachQuestionsHi({ drill }) {
  return (drill.coachQuestionsHi || []).slice(0, 3);
}

/* ---- 7E.10 Opening brief ---- */
export function buildOpeningBriefHi({ composition, objectiveHi, coachFocusHi }) {
  const concept = composition.primaryConceptId ? CURRICULUM_CONCEPTS.find((c) => c.id === composition.primaryConceptId) : null;
  const topic = concept ? concept.titleHi : "आज की learning picture";
  const s1 = `आज हम ${topic} पर काम करेंगे।`;
  const s2 = "हर Action से पहले picture पढ़ने की कोशिश करो और जो देखा उसके आधार पर फैसला लो।";
  const s3 = "Result हर बार perfect होना जरूरी नहीं; हमें देखना है कि Action और फैसला कैसे बन रहे हैं।";
  return `${s1} ${s2} ${s3}`;
}

/* ---- 7E.11 Closing questions ---- */
const CLOSING_ROLE_PRIORITY = { "game-test": 0, decision: 1, "main-learning": 2, activation: 3 };
const CLOSING_QUESTIONS_FALLBACK = [
  "आज कौन-सी picture सबसे मुश्किल लगी?",
  "कहाँ फैसला सही था लेकिन Action मुश्किल हुई?",
  "अगले Session में किस चीज़ को फिर देखना चाहिए?",
];

export function buildClosingQuestionsHi({ composition }) {
  const blocksSorted = [...(composition.blocks || [])].sort((a, b) => {
    const pa = CLOSING_ROLE_PRIORITY[a.sessionRole] ?? 4;
    const pb = CLOSING_ROLE_PRIORITY[b.sessionRole] ?? 4;
    if (pa !== pb) return pa - pb;
    return a.order - b.order;
  });

  const collected = [];
  blocksSorted.forEach((b) => {
    const drill = CURRICULUM_DRILLS.find((d) => d.id === b.drillId);
    if (!drill) return;
    (drill.coachQuestionsHi || []).forEach((q) => {
      if (!collected.includes(q)) collected.push(q);
    });
  });

  if (collected.length === 0) return [...CLOSING_QUESTIONS_FALLBACK];
  return collected.slice(0, 3);
}

/* ---- 7E.12 Plan warnings ---- */
export function buildCoachPlanWarnings({ composition }) {
  const warnings = [...(composition.warnings || [])];

  if ((composition.conceptIds || []).length > 1) {
    warnings.push("हर block में एक मुख्य coaching focus रखें; सभी concepts को एक साथ coach न करें।");
  }
  const hasGameTestBlock = (composition.blocks || []).some((b) => b.sessionRole === "game-test");
  if (hasGameTestBlock && composition.compositionConfidence === "low") {
    warnings.push("Game Test को final judgement न मानें; evidence अभी कम है।");
  }
  const recs = composition.progressionRecommendations || [];
  if (recs.some((r) => r.reasonCode === "poor_result_good_action")) {
    warnings.push("कमजोर Result के कारण सही Action को regression न मानें।");
  }
  if (recs.some((r) => r.reasonCode === "good_result_weak_action")) {
    warnings.push("अच्छे Result के कारण कमजोर Action को mastery न मानें।");
  }

  return [...new Set(warnings)]; // exact-duplicate removal
}

/* ---- 7E.13 Build coach session block guide ---- */
export function buildCoachSessionBlockGuide({ compositionBlock, composition, recommendation }) {
  const drill = CURRICULUM_DRILLS.find((d) => d.id === compositionBlock.drillId);
  const concept = CURRICULUM_CONCEPTS.find((c) => c.id === compositionBlock.conceptId);
  if (!drill || !concept) return null; // unresolved drill/concept -> safely dropped, nothing invented

  return {
    order: compositionBlock.order,
    drillId: drill.id,
    conceptId: concept.id,
    durationMinutes: compositionBlock.durationMinutes,
    role: compositionBlock.sessionRole,
    titleHi: drill.titleHi,
    learningAimHi: buildBlockLearningAimHi({ drill, compositionBlock, recommendation }),
    watchForHi: buildBlockWatchForHi({ drill, recommendation }),
    interventionGuideHi: buildInterventionGuideHi({ drill, recommendation, blockOrder: compositionBlock.order }),
    coachCueHi: drill.coachCueHi,
    coachQuestionsHi: buildBlockCoachQuestionsHi({ drill }),
    easierHi: drill.easierHi,
    harderHi: drill.harderHi,
    progressionGateHi: drill.progressionGate ? drill.progressionGate.descriptionHi : null,
    focusFailureSource: recommendation ? recommendation.focusFailureSource : null,
    diagnosticReasonHi: recommendation ? recommendation.reasonHi : null,
  };
}

/* ---- 7E.14 Build coach session plan (never mutates composition) ---- */
export function buildCoachSessionPlan({ composition, now }) {
  const sessionTitleHi = buildCoachSessionTitleHi({ composition });
  const sessionObjectiveHi = buildSessionObjectiveHi({ composition });
  const coachFocusHi = buildCoachFocusHi({ composition });
  const sessionThreadHi = buildSessionThreadHi({ composition });

  const blocks = (composition.blocks || [])
    .map((b) => {
      const recommendation = (composition.progressionRecommendations || []).find((r) => r.conceptId === b.conceptId) || null;
      return buildCoachSessionBlockGuide({ compositionBlock: b, composition, recommendation });
    })
    .filter((g) => g !== null);

  const openingBriefHi = buildOpeningBriefHi({ composition, objectiveHi: sessionObjectiveHi, coachFocusHi });
  const closingQuestionsHi = buildClosingQuestionsHi({ composition });
  const planWarnings = buildCoachPlanWarnings({ composition });

  const conceptIds = [];
  blocks.forEach((g) => {
    if (!conceptIds.includes(g.conceptId)) conceptIds.push(g.conceptId);
  });

  return {
    id: `coach-plan-${composition.id}`,
    sessionCompositionId: composition.id,
    goalkeeperId: composition.goalkeeperId,
    sessionTitleHi,
    sessionObjectiveHi,
    primaryConceptId: composition.primaryConceptId,
    conceptIds,
    durationMinutes: composition.durationMinutes,
    coachFocusHi,
    sessionThreadHi,
    blocks,
    openingBriefHi,
    closingQuestionsHi,
    planWarnings,
    generatedAt: new Date(now).toISOString(),
  };
}

/* ---- 7E.15 Coach session planner service object ---- */
export const coachSessionPlanner = {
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
};
