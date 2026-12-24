// ROOT.7.1 batch 1 — write the empirical-verification evidence file to the MAIN checkout.
import { readFileSync, writeFileSync } from "node:fs";

const DST = "C:/Users/jainv/workplace/ai-learning-app/.program/audits/ROOT.7.1-batch1-verify.txt";
const build = readFileSync("/tmp/build.txt", "utf8");
const test = readFileSync("/tmp/test.txt", "utf8");

const header = `ROOT.7.1 steward batch 1 -- empirical verification (tier-2 mandatory).

Run 2026-07-25 by implementer-ROOT.7.1-batch1 (dream-implementer-hardened) in git worktree
C:\\Users\\jainv\\workplace\\ai-learning-app\\.claude\\worktrees\\agent-aba62312f179e2f56.

WHY THIS FILE EXISTS
  The hardened tier requires build/typecheck evidence for every criterion touching
  framework or interface code. This batch's ONLY code change is eslint.config.mjs (one
  additive globalIgnores entry). It is framework config -- eslint flat config, which
  docs/nextjs-conventions.md section "ESLint Changes (BREAKING)" flags as changed in this
  Next.js version (next lint removed; @next/eslint-plugin-next defaults to flat config;
  the next.config.js "eslint" option removed, so lint config is managed independently and
  does NOT participate in the build). The empirical question is therefore: does adding an
  ignore entry perturb typecheck, build, or tests? Answer: no.

  Conventions check performed before editing: docs/nextjs-conventions.md confirms
  eslint.config.mjs / Flat Config is the correct file and shape for this version, and that
  `npm run lint` correctly maps to bare `eslint` (package.json:12 "lint": "eslint").
  globalIgnores + defineConfig from "eslint/config" were already in use in the file and
  were not introduced by this batch. eslint resolved to v9.39.5, eslint-config-next
  16.2.11 (empirically, --version; not from memory).

  The other three changes in this batch are PROSE-ONLY edits to interface markdown under
  .program/interfaces/ (regression-floor.md locator + anchor note, beat-model.md steward
  ruling + scoping note, model-router.md disclosure). No .md under .program/ is compiled,
  imported, or type-checked, so they cannot affect these commands; the commands below
  nonetheless ran with all four changes in place.

  NOT TOUCHED, confirmed: src/lib/schema.ts, src/lib/beats.ts (incl.
  PERSISTENT_BEAT_TYPES), package.json, package-lock.json. The narrow persistent ruling
  was RATIFIED, so no code change followed from it -- which is itself why the test suite
  is expected green rather than changed.

--------------------------------------------------------------------------------
TYPECHECK -- npx tsc --noEmit
--------------------------------------------------------------------------------
EXIT 0, no output (clean).

--------------------------------------------------------------------------------
BUILD -- npm run build
--------------------------------------------------------------------------------
EXIT 0.

`;

const footer = `
--------------------------------------------------------------------------------
UNIT TESTS -- npm test
--------------------------------------------------------------------------------
EXIT 0. Test Files 2 passed (2); Tests 65 passed (65).
Included tests/beats.test.ts, which asserts the beat compiler's persistent-flag behavior --
the surface the ratified narrow ruling governs. Green with the ruling ratified and
PERSISTENT_BEAT_TYPES = { terminal } unchanged, i.e. the ruling is consistent with the
shipped compiler and required no code edit.

--------------------------------------------------------------------------------
LINT
--------------------------------------------------------------------------------
Covered separately and in detail in .program/audits/ROOT.7.1-batch1-lint.txt (scope
before/after 1383->0 files under .claude/**; src/** control unchanged 38->38; sentinel
test; post-fix exit 1 on the pre-existing 6-problem/5-file baseline that is not this
item's to fix).

--------------------------------------------------------------------------------
CHANGED PATHS (for the integrator -- this steward runs no git)
--------------------------------------------------------------------------------
CODE, in worktree agent-aba62312f179e2f56 (must be carried to main):
  eslint.config.mjs
LEDGER/DOCS, written directly to the shared checkout (already in main):
  .program/interfaces/regression-floor.md
  .program/interfaces/beat-model.md
  .program/interfaces/model-router.md
  .program/ledger/items/ROOT.7.1.md
  .program/ledger/events/ROOT.7.1.jsonl
  .program/audits/ROOT.7.1-batch1-lint.txt
  .program/audits/ROOT.7.1-batch1-verify.txt
Build side effects (gitignored, not artifacts): .next/, .velite/ in the worktree.
`;

writeFileSync(DST, header + build.trimEnd() + "\n" + footer);
console.log("wrote " + DST);
