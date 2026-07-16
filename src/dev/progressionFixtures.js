// DEV-only progression fixtures. Not curriculum data, never shown in coach UI.

/* ----------------------------------------------------------------------------
   7C.10 DEV-ONLY PROGRESSION TEST CASES
   Not curriculum data. Real production concept/drill IDs only. A synthetic
   goalkeeperId ("gk_devtest") is used since these are pure-function test
   fixtures, never registered in evidenceRepository or shown in the UI.
---------------------------------------------------------------------------- */
export function pdaysAgoIso(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}
export function pmkEv(overrides) {
  return {
    id: "test",
    goalkeeperId: "gk_devtest",
    conceptId: "test-concept",
    drillId: null,
    sessionId: null,
    timestamp: pdaysAgoIso(1),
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

export const DEV_PROGRESSION_TEST_CASES = [
  // A. Insufficient evidence -> hold_collect_evidence
  {
    label: "A. insufficient evidence",
    conceptId: "ready-position",
    currentDrillId: null,
    evidenceList: [pmkEv({ id: "pa1", conceptId: "ready-position", observedLevel: 1 })],
    expectedAction: "hold_collect_evidence",
  },

  // B. poor result + good action, recent Level-5 evidence -> repeat_with_focus
  // at Level 5 (never Level 1, per the learning-demand patch: mastery
  // estimate stays 1 since Level 5 hasn't cleared the mastery bar, but
  // recent *demand* is correctly read as 5).
  {
    label: "B. poor result + good action (Level 5 demand)",
    conceptId: "passing-distribution",
    currentDrillId: "gk-pass-04",
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `pb${i}`,
        conceptId: "passing-distribution",
        drillId: "gk-pass-04",
        observedLevel: 5,
        actionQuality: "effective",
        actionResult: "failure",
        failureSource: "execution",
      })
    ),
    expectedAction: "repeat_with_focus",
    expectedLevel: 5,
    forbiddenAction: "step_back_level",
  },

  // C. good result + weak action, recent Level-5 evidence -> repeat_with_focus
  // at Level 5 (not treated as mastery, not sent to Level 1 either).
  {
    label: "C. good result + weak action (Level 5 demand)",
    conceptId: "high-balls-crosses",
    currentDrillId: "gk-cross-04",
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `pc${i}`,
        conceptId: "high-balls-crosses",
        drillId: "gk-cross-04",
        observedLevel: 5,
        actionQuality: "ineffective",
        actionResult: "success",
        failureSource: "position",
      })
    ),
    expectedAction: "repeat_with_focus",
    expectedLevel: 5,
    forbiddenAction: "progress_next_level",
  },

  // D. unclear mixed diagnosis -> change_drill_same_level, or fallback
  // repeat if no alternate drill exists (real curriculum is 1 drill/level,
  // so this demonstrates the fallback path honestly rather than faking a
  // second drill that doesn't exist). Recent evidence is at Level 5, so the
  // learning-demand anchor correctly resolves currentCurriculumLevel to 5
  // (not 1) — and one-v-one has exactly one drill at Level 5 too
  // (gk-1v1-04), so the "no alternate drill" fallback is still what's
  // genuinely exercised here.
  {
    label: "D. unclear mixed diagnosis (Level 5 demand)",
    conceptId: "one-v-one",
    currentDrillId: "gk-1v1-04",
    evidenceList: [
      pmkEv({
        id: "pd1",
        conceptId: "one-v-one",
        drillId: "gk-1v1-04",
        observedLevel: 5,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "information",
      }),
      pmkEv({
        id: "pd2",
        conceptId: "one-v-one",
        drillId: "gk-1v1-04",
        observedLevel: 5,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "decision",
      }),
      pmkEv({
        id: "pd3",
        conceptId: "one-v-one",
        drillId: "gk-1v1-04",
        observedLevel: 5,
        actionQuality: "mixed",
        actionResult: "partial",
        failureSource: "execution",
      }),
    ],
    expectedAction: "repeat_with_focus", // fallback, since only 1 drill exists at Level 5
    expectedLevel: 5,
    expectedDrillId: "gk-1v1-04", // currentDrillId, since it's valid for this concept+level
  },

  // E. dominant information gap at Level 5 on a concept with available
  // levels [1,2,3,5,6] -> step_back_level -> Level 3 (not the nonexistent
  // 4). Simplified by the learning-demand patch: no longer need a large
  // "effective anchor" evidence block just to get the engine to recognise
  // Level 5 as the relevant demand — the information-gap evidence itself,
  // being recent, is now sufficient to anchor it there.
  {
    label: "E. information gap at Level 5, steps back to Level 3 not 4",
    conceptId: "one-v-one",
    currentDrillId: "gk-1v1-04",
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `pe${i}`,
        conceptId: "one-v-one",
        drillId: "gk-1v1-04",
        observedLevel: 5,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "information",
      })
    ),
    expectedAction: "step_back_level",
    expectedLevel: 3,
  },

  // F. dominant position gap -> repeat at the actual recent demand level
  {
    label: "F. position gap",
    conceptId: "basic-handling",
    currentDrillId: null,
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `pf${i}`,
        conceptId: "basic-handling",
        drillId: "gk-handling-01",
        observedLevel: 1,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "position",
      })
    ),
    expectedAction: "repeat_with_focus",
    expectedLevel: 1,
  },

  // G. dominant decision gap -> repeat at the actual recent demand level
  {
    label: "G. decision gap",
    conceptId: "one-v-one",
    currentDrillId: null,
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `pg${i}`,
        conceptId: "one-v-one",
        drillId: "gk-1v1-01",
        observedLevel: 1,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "decision",
      })
    ),
    expectedAction: "repeat_with_focus",
    expectedLevel: 1,
  },

  // H. dominant execution gap, recent Level-5 evidence -> repeat_with_focus
  // at Level 5, never a conceptual step-back merely for execution
  {
    label: "H. execution gap (Level 5 demand)",
    conceptId: "low-diving",
    currentDrillId: null,
    evidenceList: [1, 2].map((i) =>
      pmkEv({
        id: `ph${i}`,
        conceptId: "low-diving",
        drillId: "gk-lowdive-04",
        observedLevel: 4,
        actionQuality: "ineffective",
        actionResult: "failure",
        failureSource: "execution",
      })
    ),
    expectedAction: "repeat_with_focus",
    expectedLevel: 4,
    forbiddenAction: "step_back_level",
  },

  // I. ready at Level 3 on a concept with levels [1,2,3,5,6] ->
  // progress_next_level -> Level 5 (no dominant failure source faked)
  {
    label: "I. ready at Level 3, progresses to Level 5",
    conceptId: "one-v-one",
    currentDrillId: "gk-1v1-03",
    evidenceList: [1, 2, 3].map((i) =>
      pmkEv({
        id: `pi${i}`,
        conceptId: "one-v-one",
        drillId: "gk-1v1-03",
        observedLevel: 3,
        actionQuality: "effective",
        actionResult: "success",
        failureSource: null,
      })
    ),
    expectedAction: "progress_next_level",
    expectedLevel: 5,
  },

  // J. stable Level 6 game-test evidence -> game_test, ready_for_game_test
  {
    label: "J. stable Level 6 game-test",
    conceptId: "ready-position",
    currentDrillId: "gk-ready-05",
    evidenceList: [1, 2, 3].map((i) =>
      pmkEv({
        id: `pj${i}`,
        conceptId: "ready-position",
        drillId: "gk-ready-05",
        observedLevel: 6,
        actionQuality: "effective",
        actionResult: "success",
        failureSource: null,
        source: "game_test",
      })
    ),
    expectedAction: "game_test",
    expectedLevel: 6,
    expectedReasonCode: "ready_for_game_test",
  },
];
