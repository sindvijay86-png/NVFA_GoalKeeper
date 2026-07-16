import { makeInMemoryRepository } from "./createRepository.js";

export function createObservationRepository() {
  return makeInMemoryRepository([]);
}
