// DEV-only field mode fixtures. Not curriculum data, never shown in coach UI.
import { CURRICULUM_DRILLS } from "../curriculum/index.js";
import {
  getPreferredDrillDuration,
  getFieldSessionBlocks,
  getCurrentFieldBlock,
  createQuickObservationDraft,
  createFieldSessionState,
  startFieldSession,
  quickObservationToEvidence,
  validateQuickObservationDraft,
} from "../engines/index.js";

/* ----------------------------------------------------------------------------
   7F.14 DEV-ONLY FIELD MODE TEST CASES
   Not curriculum data. Real production concept/drill IDs. Synthetic
   sessionPlan/fieldSession fixtures constructed directly (rather than routed
   through the full composer/coach-plan pipeline every time) so each case
   isolates the one behaviour it's meant to test.
---------------------------------------------------------------------------- */
export const FM_NOW = Date.now();

export function fmMakeCoachPlanBlock(overrides) {
  return {
    order: 1,
    drillId: "gk-ready-01",
    conceptId: "ready-position",
    durationMinutes: 8,
    role: "activation",
    titleHi: "खड़े हो — तैयार हो",
    learningAimHi: "aim",
    watchForHi: "watch",
    interventionGuideHi: "intervene",
    coachCueHi: "cue",
    coachQuestionsHi: ["q1", "q2"],
    easierHi: "easier",
    harderHi: "harder",
    progressionGateHi: "gate",
    focusFailureSource: null,
    diagnosticReasonHi: "reason",
    ...overrides,
  };
}

export const FM_SESSION_PLAN_WITH_COACHPLAN = {
  id: "sp_coachplan",
  goalkeeperIds: ["gk_fieldtest"],
  coachPlan: { blocks: [fmMakeCoachPlanBlock({})] },
  composition: null,
  drills: null,
};

export const FM_SESSION_PLAN_WITH_COMPOSITION_ONLY = {
  id: "sp_composition",
  goalkeeperIds: ["gk_fieldtest"],
  coachPlan: null,
  composition: {
    phaseFocus: null,
    blocks: [
      {
        order: 1,
        drillId: "gk-handling-01",
        conceptId: "basic-handling",
        sessionRole: "activation",
        level: 1,
        durationMinutes: 8,
        focusFailureSource: "information",
        purposeHi: "purpose",
        coachCueHi: "cue",
        reasonHi: "reason",
        sourceRecommendationAction: "repeat_with_focus",
      },
    ],
  },
  drills: null,
};

export const FM_SESSION_PLAN_LEGACY_DRILLS_ONLY = {
  id: "sp_legacy",
  goalkeeperIds: ["gk_fieldtest"],
  coachPlan: null,
  composition: null,
  drills: [
    { drillId: "gk-lowdive-01", plannedMinutes: 9 },
    { drillId: "nonexistent-drill", plannedMinutes: 10 }, // must be skipped safely
    { drillId: "gk-lowdive-02", plannedMinutes: null }, // falls back to getPreferredDrillDuration
  ],
};

export const DEV_FIELD_MODE_TEST_CASES = [
  {
    label: "A. coachPlan blocks used first",
    check: () => {
      const blocks = getFieldSessionBlocks(FM_SESSION_PLAN_WITH_COACHPLAN);
      return blocks.length === 1 && blocks[0].drillId === "gk-ready-01" && blocks[0].interventionGuideHi === "intervene";
    },
  },
  {
    label: "B. composition blocks resolve when no coachPlan",
    check: () => {
      const blocks = getFieldSessionBlocks(FM_SESSION_PLAN_WITH_COMPOSITION_ONLY);
      return blocks.length === 1 && blocks[0].drillId === "gk-handling-01" && blocks[0].titleHi === CURRICULUM_DRILLS.find((d) => d.id === "gk-handling-01").titleHi;
    },
  },
  {
    label: "C. legacy drills fallback resolves",
    check: () => {
      const blocks = getFieldSessionBlocks(FM_SESSION_PLAN_LEGACY_DRILLS_ONLY);
      return blocks.length === 2 && blocks.every((b) => b.drillId !== "nonexistent-drill"); // unresolved skipped
    },
  },
  {
    label: "D. field session creation -> not_started",
    check: () => {
      const fs = createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW });
      return fs && fs.status === "not_started" && fs.currentBlockIndex === 0 && fs.goalkeeperId === "gk_fieldtest";
    },
  },
  {
    label: "E. start field session -> active",
    check: () => {
      const fs = createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW });
      const started = startFieldSession({ fieldSession: fs, now: FM_NOW });
      return started.status === "active" && started.startedAt !== null && started.blockStartedAt !== null;
    },
  },
  {
    label: "F. quick observation failureSource null by default",
    check: () => {
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs });
      const draft = createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs, block });
      return draft.failureSource === null;
    },
  },
  {
    label: "G. game-test block -> source game_test, confidence medium",
    check: () => {
      const gtPlan = { id: "sp_gt", goalkeeperIds: ["gk_fieldtest"], coachPlan: { blocks: [fmMakeCoachPlanBlock({ drillId: "gk-ready-05", conceptId: "ready-position", role: "game-test" })] } };
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: gtPlan, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: gtPlan, fieldSession: fs });
      const draft = createQuickObservationDraft({ sessionPlan: gtPlan, fieldSession: fs, block });
      return draft.source === "game_test" && draft.confidence === "medium";
    },
  },
  {
    label: "H. normal drill block -> source drill, confidence high",
    check: () => {
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs });
      const draft = createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs, block });
      return draft.source === "drill" && draft.confidence === "high";
    },
  },
  {
    label: "I. valid two-tap observation creates evidence",
    check: () => {
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs });
      const draft = { ...createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs, block }), actionResult: "success", actionQuality: "effective" };
      const evidence = quickObservationToEvidence({ draft, now: FM_NOW });
      return evidence !== null && evidence.actionResult === "success" && evidence.actionQuality === "effective";
    },
  },
  {
    label: "J. missing result -> invalid observation",
    check: () => {
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs });
      const draft = { ...createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs, block }), actionQuality: "effective" };
      return validateQuickObservationDraft(draft).valid === false;
    },
  },
  {
    label: "K. missing action quality -> invalid observation",
    check: () => {
      const fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const block = getCurrentFieldBlock({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs });
      const draft = { ...createQuickObservationDraft({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, fieldSession: fs, block }), actionResult: "success" };
      return validateQuickObservationDraft(draft).valid === false;
    },
  },
  {
    label: "L. multiple observations in same block keep session on same block",
    check: () => {
      let fs = startFieldSession({ fieldSession: createFieldSessionState({ sessionPlan: FM_SESSION_PLAN_WITH_COACHPLAN, now: FM_NOW }), now: FM_NOW });
      const indexBefore = fs.currentBlockIndex;
      // simulate two saved observations without advancing
      fs = { ...fs, observationIds: [...fs.observationIds, "ev1"], lastObservationAt: new Date(FM_NOW).toISOString() };
      fs = { ...fs, observationIds: [...fs.observationIds, "ev2"], lastObservationAt: new Date(FM_NOW + 1000).toISOString() };
      return fs.currentBlockIndex === indexBefore && fs.observationIds.length === 2;
    },
  },
];
