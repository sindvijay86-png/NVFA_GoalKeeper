// ----------------------------------------------------------------------------
// PILOT PREPARATION — real coach-facing roster
// ----------------------------------------------------------------------------
// PILOT_GOALKEEPERS is prototype coach-facing roster data for the field pilot.
// It is not a persistent player database.
// Do not attach sensitive player information to this constant.
// Replace with a proper goalkeeper repository/backend model before production use.
//
// This is deliberately separate from DEV_SAMPLE_EVIDENCE and the other
// DEV_* fixtures (which keep using gk_roshni/gk_priya/gk_anjali as internal
// dev-only IDs, untouched, isolated to self-checks). Real pilot goalkeepers
// start with zero seeded evidence, zero seeded progress, zero seeded
// sessions — their coaching picture comes only from real Field Mode use.
export const PILOT_GOALKEEPERS = [
  { id: "pilot-gk-01", nameHi: "राज कुमारी" },
  { id: "pilot-gk-02", nameHi: "सीमा" },
  { id: "pilot-gk-03", nameHi: "जानू" },
  { id: "pilot-gk-04", nameHi: "खुशबू" },
  { id: "pilot-gk-05", nameHi: "सुष्मा" },
  { id: "pilot-gk-06", nameHi: "रेशू" },
  { id: "pilot-gk-07", nameHi: "मनीष" },
  { id: "pilot-gk-08", nameHi: "मयंक" },
  { id: "pilot-gk-09", nameHi: "विजय राज" },
  { id: "pilot-gk-10", nameHi: "देवेंद्र" },
  { id: "pilot-gk-11", nameHi: "प्रिया" },
];

