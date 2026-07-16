#!/usr/bin/env node
// scripts/build-artifact.mjs
//
// Regenerates the single-file chat-artifact bundle from src/. This is the
// ONLY way the generated artifact should ever be produced — never hand-edit
// the output file. Uses the esbuild binary bundled inside the globally
// installed `tsx` package (this sandbox has no network access, so this is
// the only bundler available — see the migration's environment-check note).
//
// Exact executable used:
//   /home/claude/.npm-global/lib/node_modules/tsx/node_modules/.bin/esbuild
//
// Bundling uses --jsx=preserve so the output keeps raw JSX syntax (the chat
// artifact viewer expects to see <div>...</div>, not pre-compiled jsx()
// calls). react/react-dom/lucide-react are marked --external since the
// artifact runtime supplies them; this means esbuild can't merge each
// source file's own "import ... from react" into one statement the way it
// would for a bundled internal module, so every file's own import survives
// with an auto-renamed alias (React2, React3, useState2, ChevronRight2...)
// whenever the same name is already taken by another bundled file. The
// consolidation step below collapses those into the single clean import
// per package that every other artifact in this project uses — but is
// careful to leave genuine, intentional source aliases (e.g. `Home as
// HomeIcon` in BottomNav.jsx) untouched, since those aren't collisions.
//
// Usage: node scripts/build-artifact.mjs [outputPath]
// Default output: /mnt/user-data/outputs/nvfa-gk-coach.jsx

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const ESBUILD = "/home/claude/.npm-global/lib/node_modules/tsx/node_modules/.bin/esbuild";
const ENTRY = path.join(REPO_ROOT, "src", "app", "App.jsx");
const OUTPUT = process.argv[2] || "/mnt/user-data/outputs/nvfa-gk-coach.jsx";
const TMP = `${OUTPUT}.tmp`;

const HEADER = `/* ============================================================================
   GENERATED FILE — DO NOT EDIT DIRECTLY.

   Source of truth: multi-file src/ architecture (this sandbox's /home/claude/src).
   Make changes in src/, run scripts/validate.mjs, then regenerate this file
   with: node scripts/build-artifact.mjs

   Built with esbuild (bundled inside the globally-installed "tsx" package —
   no network/npm-registry access in this environment, so no separate
   bundler install was possible or necessary):
     /home/claude/.npm-global/lib/node_modules/tsx/node_modules/.bin/esbuild
   ========================================================================= */

`;

if (!fs.existsSync(ESBUILD)) {
  console.error(`esbuild not found at expected path: ${ESBUILD}`);
  process.exit(1);
}

try {
  execFileSync(
    ESBUILD,
    [ENTRY, "--bundle", "--format=esm", "--jsx=preserve", "--charset=utf8", "--external:react", "--external:react-dom", "--external:lucide-react", `--outfile=${TMP}`],
    { stdio: "inherit" }
  );
} catch {
  console.error("Bundling failed — see esbuild output above.");
  process.exit(1);
}

let content = fs.readFileSync(TMP, "utf8");
fs.unlinkSync(TMP);

// ---- import consolidation ----
const reactImportRe = /import (\w+)(?:, \{ ([^}]+) \})? from "react";\n?/g;
const lucideImportRe = /import \{ ([^}]+) \} from "lucide-react";\n?/g;
const stripDigits = (s) => s.replace(/\d+$/, "");
const isCollisionRename = (alias, canonical) => alias !== canonical && stripDigits(alias) === canonical;

const replacements = {};
const finalReactNamed = {};
const finalLucide = {};

for (const m of content.matchAll(reactImportRe)) {
  const defaultAlias = m[1];
  if (defaultAlias !== "React") replacements[defaultAlias] = "React";
  const named = m[2];
  if (named) {
    for (let part of named.split(",")) {
      part = part.trim();
      const [canonical, alias] = part.includes(" as ") ? part.split(" as ").map((s) => s.trim()) : [part, part];
      if (alias === canonical) {
        finalReactNamed[canonical] ??= canonical;
      } else if (isCollisionRename(alias, canonical)) {
        replacements[alias] = canonical;
        finalReactNamed[canonical] ??= canonical;
      } else {
        finalReactNamed[canonical] = alias;
      }
    }
  }
}

for (const m of content.matchAll(lucideImportRe)) {
  for (let part of m[1].split(",")) {
    part = part.trim();
    const [canonical, alias] = part.includes(" as ") ? part.split(" as ").map((s) => s.trim()) : [part, part];
    if (alias === canonical) {
      finalLucide[canonical] ??= canonical;
    } else if (isCollisionRename(alias, canonical)) {
      replacements[alias] = canonical;
      finalLucide[canonical] ??= canonical;
    } else {
      finalLucide[canonical] = alias;
    }
  }
}

content = content.replace(reactImportRe, "").replace(lucideImportRe, "");

for (const [alias, canonical] of Object.entries(replacements)) {
  content = content.replace(new RegExp(`\\b${alias}\\b`, "g"), canonical);
}

const formatImport = (map) =>
  Object.keys(map)
    .sort()
    .map((canonical) => (map[canonical] === canonical ? canonical : `${canonical} as ${map[canonical]}`))
    .join(", ");

const reactImportLine = `import React, { ${formatImport(finalReactNamed)} } from "react";\n`;
const lucideImportLine = Object.keys(finalLucide).length ? `import { ${formatImport(finalLucide)} } from "lucide-react";\n` : "";

content = reactImportLine + lucideImportLine + "\n" + content.replace(/^\n+/, "");

fs.writeFileSync(OUTPUT, HEADER + content);
console.log(`Generated artifact: ${OUTPUT}`);
