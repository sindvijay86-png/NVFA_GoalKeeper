import { FAMILIES, LEVELS, FAILURE_SOURCES, PHASES } from "./constants.js";
import { CURRICULUM_CONCEPTS } from "./concepts.js";
import { CURRICULUM_DRILLS } from "./drills.js";
import { SAMPLE_CONCEPTS, SAMPLE_DRILLS } from "./sampleData.js";

/* ----------------------------------------------------------------------------
   5. CURRICULUM VALIDATION
   Only the checks that make sense against SAMPLE data at this stage. The full
   list from the spec (20 concepts / 100 drills / 5-per-concept / family
   coverage) applies once the real curriculum lands in Pass 2 — this function
   is written to already run those checks then, without changes.
---------------------------------------------------------------------------- */
export function validateCurriculum(concepts, drills, { strict = false } = {}) {
  const issues = [];
  const conceptIds = new Set(concepts.map((c) => c.id));
  const familyIds = new Set(FAMILIES.map((f) => f.id));
  const levelToMode = new Map(LEVELS.map((l) => [l.level, l.key]));
  const validFailureSources = new Set(FAILURE_SOURCES.map((f) => f.key));
  const validPhases = new Set(PHASES.map((p) => p.key));

  if (strict && concepts.length !== 20) issues.push(`Expected 20 concepts, found ${concepts.length}`);
  if (strict && drills.length !== 100) issues.push(`Expected 100 drills, found ${drills.length}`);

  // ID uniqueness — concepts
  const seenConceptIds = new Set();
  concepts.forEach((c) => {
    if (seenConceptIds.has(c.id)) issues.push(`Duplicate concept id "${c.id}"`);
    seenConceptIds.add(c.id);
  });

  // ID uniqueness — drills
  const seenDrillIds = new Set();
  drills.forEach((d) => {
    if (seenDrillIds.has(d.id)) issues.push(`Duplicate drill id "${d.id}"`);
    seenDrillIds.add(d.id);
  });

  concepts.forEach((c) => {
    // every concept belongs to exactly one family: familyId is a single
    // scalar field by schema, so this check (family exists) is what "exactly
    // one, and it's real" reduces to.
    if (!familyIds.has(c.familyId)) issues.push(`Concept ${c.id}: unknown familyId "${c.familyId}"`);
    const own = drills.filter((d) => d.conceptId === c.id);
    if (strict && own.length !== 5) issues.push(`Concept ${c.id}: expected 5 drills, found ${own.length}`);
    if (own.length === 0) issues.push(`Concept ${c.id}: no drills mapped`);
  });

  drills.forEach((d) => {
    if (!conceptIds.has(d.conceptId)) issues.push(`Drill ${d.id}: unknown conceptId "${d.conceptId}"`);

    if (!levelToMode.has(d.level)) {
      issues.push(`Drill ${d.id}: invalid level "${d.level}"`);
    } else if (levelToMode.get(d.level) !== d.learningMode) {
      // The real check: level N must carry level N's learningMode, not just
      // any valid mode. e.g. level 3 with learningMode "game_test" (level 6's
      // mode) previously passed this check by mistake — it no longer does.
      issues.push(
        `Drill ${d.id}: learningMode "${d.learningMode}" does not match level ${d.level} (expected "${levelToMode.get(
          d.level
        )}")`
      );
    }

    (d.failureSources || []).forEach((f) => {
      if (!validFailureSources.has(f)) issues.push(`Drill ${d.id}: invalid failureSource "${f}"`);
    });
    (d.phases || []).forEach((p) => {
      if (!validPhases.has(p)) issues.push(`Drill ${d.id}: invalid phase "${p}"`);
    });

    if (typeof d.minimumExposure !== "number" || d.minimumExposure <= 0)
      issues.push(`Drill ${d.id}: minimumExposure must be a positive number`);

    if (!d.expectedSessions || typeof d.expectedSessions.min !== "number" || d.expectedSessions.min <= 0)
      issues.push(`Drill ${d.id}: expectedSessions.min must be a positive number`);
    if (!d.expectedSessions || typeof d.expectedSessions.max !== "number" || d.expectedSessions.max <= 0)
      issues.push(`Drill ${d.id}: expectedSessions.max must be a positive number`);
    if (d.expectedSessions && d.expectedSessions.min > d.expectedSessions.max)
      issues.push(`Drill ${d.id}: expectedSessions.min must be <= expectedSessions.max`);

    if (!d.progressionGate) issues.push(`Drill ${d.id}: progressionGate missing`);
    else if (!d.progressionGate.descriptionHi) issues.push(`Drill ${d.id}: progressionGate missing Hindi description`);
  });

  const familyCoverage = new Map(FAMILIES.map((f) => [f.id, 0]));
  concepts.forEach((c) => familyCoverage.set(c.familyId, (familyCoverage.get(c.familyId) || 0) + 1));

  return { valid: issues.length === 0, issues, familyCoverage: Object.fromEntries(familyCoverage) };
}

// Silent self-check against both the sample data and the real production
// curriculum — proves the validator is wired up, never reaches the coach UI.
// Curriculum is now complete (20/100 as of Payload 5), so the strict check
// runs for real here, per the Payload 5 instruction.
export const CURRICULUM_VALIDATION_RESULT = validateCurriculum(CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, {
  strict: false,
});
export const CURRICULUM_STRICT_VALIDATION_RESULT = validateCurriculum(CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, {
  strict: true,
});
if (typeof console !== "undefined") {
  const sampleCheck = validateCurriculum(SAMPLE_CONCEPTS, SAMPLE_DRILLS, { strict: false });
  if (!sampleCheck.valid) console.warn("[NVFA GK Coach] sample data validation issues:", sampleCheck.issues);
  if (!CURRICULUM_VALIDATION_RESULT.valid)
    console.warn("[NVFA GK Coach] production curriculum validation issues:", CURRICULUM_VALIDATION_RESULT.issues);
  if (!CURRICULUM_STRICT_VALIDATION_RESULT.valid)
    console.warn("[NVFA GK Coach] STRICT validation issues:", CURRICULUM_STRICT_VALIDATION_RESULT.issues);
}
