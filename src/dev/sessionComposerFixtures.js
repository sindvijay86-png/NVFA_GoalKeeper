// DEV-only session composer fixtures. Not curriculum data, never shown in coach UI.

/* ----------------------------------------------------------------------------
   7D.16 DEV-ONLY SESSION COMPOSITION CASES
   Not curriculum data. Real production concept/drill IDs and a synthetic
   goalkeeperId ("gk_devtest_sc"), same pattern as Sections 7B/7C.
---------------------------------------------------------------------------- */
export function sdaysAgoIso(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}
export function smkEv(overrides) {
  return {
    id: "test",
    goalkeeperId: "gk_devtest_sc",
    conceptId: "test-concept",
    drillId: null,
    sessionId: null,
    timestamp: sdaysAgoIso(1),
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

// Shared evidence: a few concepts with real, meaningful diagnostics so the
// composition cases exercise real progression recommendations rather than
// the empty/insufficient-evidence path throughout.
export const SC_READY_POSITION_EVIDENCE = [1, 2, 3].map((i) =>
  smkEv({ id: `sc_ready_${i}`, conceptId: "ready-position", drillId: "gk-ready-01", observedLevel: 1, actionQuality: "effective", actionResult: "success" })
);
export const SC_ONE_V_ONE_INFO_GAP_EVIDENCE = [1, 2].map((i) =>
  smkEv({
    id: `sc_1v1_${i}`,
    conceptId: "one-v-one",
    drillId: "gk-1v1-04",
    observedLevel: 5,
    actionQuality: "ineffective",
    actionResult: "failure",
    failureSource: "information",
  })
);
export const SC_LOW_DIVING_EXEC_GAP_EVIDENCE = [1, 2].map((i) =>
  smkEv({
    id: `sc_lowdive_${i}`,
    conceptId: "low-diving",
    drillId: "gk-lowdive-04",
    observedLevel: 5, // folds down to level 4 (low-diving's real levels are 1,2,3,4,6)
    actionQuality: "ineffective",
    actionResult: "failure",
    failureSource: "execution",
  })
);
export const SC_BASIC_HANDLING_EVIDENCE = [1, 2].map((i) =>
  smkEv({
    id: `sc_handling_${i}`,
    conceptId: "basic-handling",
    drillId: "gk-handling-01",
    observedLevel: 1,
    actionQuality: "ineffective",
    actionResult: "failure",
    failureSource: "position",
  })
);

export const DEV_SESSION_COMPOSITION_CASES = [
  // A. 60-minute default request -> max 4 blocks
  {
    label: "A. 60-minute default",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60 },
    evidenceList: SC_READY_POSITION_EVIDENCE,
    maxBlocksExpected: 4,
  },
  // B. 35-minute request -> max 3 blocks
  {
    label: "B. 35-minute request",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 35 },
    evidenceList: SC_READY_POSITION_EVIDENCE,
    maxBlocksExpected: 3,
  },
  // C. 90-minute request -> max 5 blocks
  {
    label: "C. 90-minute request",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 90 },
    evidenceList: SC_READY_POSITION_EVIDENCE,
    maxBlocksExpected: 5,
  },
  // D. primaryConceptId valid -> primary concept selected first
  {
    label: "D. primaryConceptId valid",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "basic-handling" },
    evidenceList: [...SC_READY_POSITION_EVIDENCE, ...SC_BASIC_HANDLING_EVIDENCE],
    expectPrimaryFirst: "basic-handling",
  },
  // E. two high-priority but incoherent concepts -> second not forced in
  {
    label: "E. incoherent concepts not forced together",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "basic-handling", maxConcepts: 2 },
    // basic-handling (handling-saving family, out_of_possession, position gap)
    // vs a Level-5 information-gap on a totally different family/phase set —
    // deliberately no shared phase/family/failure-source with basic-handling.
    evidenceList: [
      ...SC_BASIC_HANDLING_EVIDENCE,
      ...[1, 2].map((i) =>
        smkEv({
          id: `sc_pass_${i}`,
          conceptId: "passing-distribution",
          drillId: "gk-pass-04",
          observedLevel: 5,
          actionQuality: "ineffective",
          actionResult: "failure",
          failureSource: "decision",
        })
      ),
    ],
  },
  // F. execution gap at Level 5(->4) -> lower-level bridge can appear,
  // recommendation stays at the resolved demand level
  {
    label: "F. execution gap bridge",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "low-diving" },
    evidenceList: SC_LOW_DIVING_EXEC_GAP_EVIDENCE,
  },
  // G. information gap at Level 5 -> lower demand appears before decision drill
  {
    label: "G. information gap ordering",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 60, primaryConceptId: "one-v-one" },
    evidenceList: SC_ONE_V_ONE_INFO_GAP_EVIDENCE,
  },
  // H. concept with levels [1,2,3,5,6] -> no invented Level 4 drill
  {
    label: "H. no invented Level 4 (one-v-one)",
    request: { goalkeeperId: "gk_devtest_sc", durationMinutes: 90, primaryConceptId: "one-v-one" },
    evidenceList: SC_ONE_V_ONE_INFO_GAP_EVIDENCE,
  },
  // I. excluded drill -> never selected
  {
    label: "I. excluded drill never selected",
    request: {
      goalkeeperId: "gk_devtest_sc",
      durationMinutes: 60,
      primaryConceptId: "ready-position",
      excludedDrillIds: ["gk-ready-01"],
    },
    evidenceList: SC_READY_POSITION_EVIDENCE,
    excludedDrillId: "gk-ready-01",
  },
  // J. preferred valid drill -> retained as candidate, gets preference score
  {
    label: "J. preferred drill retained",
    request: {
      goalkeeperId: "gk_devtest_sc",
      durationMinutes: 60,
      primaryConceptId: "ready-position",
      preferredDrillIds: ["gk-ready-03"],
    },
    evidenceList: SC_READY_POSITION_EVIDENCE,
    preferredDrillId: "gk-ready-03",
  },
];
