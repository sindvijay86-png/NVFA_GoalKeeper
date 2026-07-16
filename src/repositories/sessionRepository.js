import { makeInMemoryRepository } from "./createRepository.js";

export function createSessionRepository() {
  return makeInMemoryRepository([]);
}
