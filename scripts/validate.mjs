#!/usr/bin/env node
// scripts/validate.mjs — runs strict curriculum validation + all 311 DEV
// self-checks against the current src/ tree. Run this before regenerating
// the artifact any time src/ changes.

import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, validateCurriculum } from "../src/curriculum/index.js";
import { runAllDevSelfChecks } from "../src/dev/selfChecks.js";

console.log(`Production curriculum concepts: ${CURRICULUM_CONCEPTS.length}/20`);
console.log(`Production curriculum drills: ${CURRICULUM_DRILLS.length}/100`);

const strict = validateCurriculum(CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, { strict: true });
console.log(`Strict curriculum validation: ${strict.valid ? "PASS" : "FAIL"}`);
if (!strict.valid) {
  console.error(strict.issues);
  process.exit(1);
}

const result = await runAllDevSelfChecks();
console.log(`Total self-checks: ${result.totalPassed}/${result.totalCount}`);

if (result.totalPassed !== result.totalCount) {
  console.error("Some self-checks failed.");
  process.exit(1);
}

console.log("All validations passed.");
