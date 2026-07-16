// Engines package boundary — re-exports the public engine surface.
// Dependency direction preserved: curriculum -> diagnosticEngine ->
// progressionEngine -> sessionComposer -> coachSessionPlanner, with
// fieldModeEngine depending on curriculum + diagnosticEngine scoring helpers
// + sessionComposer's getPreferredDrillDuration only (the actual narrow set
// the current implementation uses — not the full conceptual chain).
export * from "./diagnosticEngine.js";
export * from "./progressionEngine.js";
export * from "./sessionComposer.js";
export * from "./coachSessionPlanner.js";
export * from "./fieldModeEngine.js";
