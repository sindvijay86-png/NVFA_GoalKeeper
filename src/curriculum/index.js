// Curriculum package boundary — re-exports the public curriculum surface.
export { FAMILIES, LEVELS, FAILURE_SOURCES, ACTION_RESULTS, PHASES, NEXT_ACTIONS } from "./constants.js";
export { CURRICULUM_CONCEPTS } from "./concepts.js";
export { CURRICULUM_DRILLS } from "./drills.js";
export { SAMPLE_CONCEPTS, SAMPLE_DRILLS } from "./sampleData.js";
export { DRILL_DIAGRAMS } from "./drillDiagrams.js";
export {
  validateCurriculum,
  CURRICULUM_VALIDATION_RESULT,
  CURRICULUM_STRICT_VALIDATION_RESULT,
} from "./validator.js";
