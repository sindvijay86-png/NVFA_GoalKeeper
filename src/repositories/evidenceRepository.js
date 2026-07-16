import { makeInMemoryRepository } from "./createRepository.js";

// evidenceRepository needs two extra query methods beyond the base
// list/get/save/remove/subscribe shape (Pass 3A §12: list, get,
// listByGoalkeeper, listByConcept, save, remove — 6 required methods).
// Built on top of the same in-memory base rather than a separate
// implementation, so it stays consistent with the other repositories.
export function makeEvidenceRepository(initial = []) {
  const base = makeInMemoryRepository(initial);
  return {
    ...base,
    async listByGoalkeeper(goalkeeperId) {
      const all = await base.list();
      return all.filter((ev) => ev.goalkeeperId === goalkeeperId);
    },
    async listByConcept(goalkeeperId, conceptId) {
      const all = await base.list();
      return all.filter((ev) => ev.goalkeeperId === goalkeeperId && ev.conceptId === conceptId);
    },
  };
}

// MIGRATION NOTE (flagged per migration §26, not a silent behaviour change):
// the pre-migration monolith seeded this repository with DEV_SAMPLE_EVIDENCE
// directly in RepositoryProvider. This migration's own §7 explicitly
// forbids importing DEV fixture modules into RepositoryProvider.jsx, so the
// coach-facing evidence repository now starts empty here instead.
// This does NOT change observable coach-facing behaviour: DEV_SAMPLE_EVIDENCE
// is keyed to dev-only goalkeeper IDs (gk_roshni/gk_priya/gk_anjali) that
// are disjoint from PILOT_GOALKEEPERS (pilot-gk-01..11) — confirmed during
// pilot-roster preparation — so that seeded data was already unreachable
// through any coach-facing screen before this change. DEV_SAMPLE_EVIDENCE
// remains fully intact and used by dev/selfChecks.js.
export function createEvidenceRepository() {
  return makeEvidenceRepository([]);
}
