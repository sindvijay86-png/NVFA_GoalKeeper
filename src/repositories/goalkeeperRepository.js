import { makeInMemoryRepository } from "./createRepository.js";
import { PILOT_GOALKEEPERS } from "../data/pilotGoalkeepers.js";

// Coach-facing goalkeeper repository — seeded from PILOT_GOALKEEPERS only.
export function createGoalkeeperRepository() {
  return makeInMemoryRepository(PILOT_GOALKEEPERS);
}
