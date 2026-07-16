import { makeInMemoryRepository } from "./createRepository.js";

// Pilot prep: starts empty on purpose. Real pilot goalkeepers begin with no
// invented coaching history; their progress emerges only from real Field
// Mode observations.
export function createProgressRepository() {
  return makeInMemoryRepository([]);
}
