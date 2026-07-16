import React, { createContext, useContext, useMemo } from "react";
import { createGoalkeeperRepository } from "./goalkeeperRepository.js";
import { createSessionRepository } from "./sessionRepository.js";
import { createProgressRepository } from "./progressRepository.js";
import { createObservationRepository } from "./observationRepository.js";
import { createCoachFlagRepository } from "./coachFlagRepository.js";
import { createEvidenceRepository } from "./evidenceRepository.js";
import { createFieldSessionRepository } from "./fieldSessionRepository.js";
import { createReflectionRepository } from "./reflectionRepository.js";

// IMPORTANT (migration §7): DEV fixture modules are never imported here.
// Every repository below starts from real (possibly empty) coach-facing
// seed data only — see each repository's own file for its seed rationale.
const RepositoryContext = createContext(null);

export function RepositoryProvider({ children }) {
  const repos = useMemo(
    () => ({
      goalkeeperRepository: createGoalkeeperRepository(),
      sessionRepository: createSessionRepository(),
      progressRepository: createProgressRepository(),
      observationRepository: createObservationRepository(),
      coachFlagRepository: createCoachFlagRepository(),
      evidenceRepository: createEvidenceRepository(),
      fieldSessionRepository: createFieldSessionRepository(),
      reflectionRepository: createReflectionRepository(),
    }),
    []
  );
  return <RepositoryContext.Provider value={repos}>{children}</RepositoryContext.Provider>;
}

export function useRepositories() {
  const ctx = useContext(RepositoryContext);
  if (!ctx) throw new Error("useRepositories must be used within RepositoryProvider");
  return ctx;
}
