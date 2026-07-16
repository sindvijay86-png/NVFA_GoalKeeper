import { makeInMemoryRepository } from "./createRepository.js";

// reflectionRepository (Pass 3E §3) needs one extra query method beyond the
// base list/get/save/remove shape — listBySession — same wrapping pattern
// as makeEvidenceRepository. No pre-existing reflectionRepository or
// Reflection shape was found anywhere in the pre-migration file (confirmed
// by search before it was first added in Pass 3E), so there was nothing to
// preserve/extend — this was a clean addition, not an overwrite.
export function makeReflectionRepository(initial = []) {
  const base = makeInMemoryRepository(initial);
  return {
    ...base,
    async listBySession(sessionId) {
      const all = await base.list();
      return all.filter((r) => r.sessionId === sessionId);
    },
  };
}

export function createReflectionRepository() {
  return makeReflectionRepository([]);
}
