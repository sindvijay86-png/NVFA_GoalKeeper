import { makeInMemoryRepository } from "./createRepository.js";

// fieldSessionRepository (Pass 3E §2) — base list/get/save/remove already
// satisfies the required 4/4 methods exactly, no extra methods needed.
export function createFieldSessionRepository() {
  return makeInMemoryRepository([]);
}
