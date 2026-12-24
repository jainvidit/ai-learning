import { defineCollection, defineConfig, s } from "velite";

/**
 * BUILD-TIME MDX COMPILATION (REQ-CP-01).
 *
 * Lesson MDX is compiled here, at build time, and emitted to `.velite/lessons.json`.
 * Nothing compiles MDX in the request path any more (`next-mdx-remote` is gone).
 *
 * WIRING NOTE (Next.js 16 / Turbopack): Turbopack is the default bundler for both
 * `next dev` and `next build` (docs/nextjs-conventions.md "Build System: Turbopack Now
 * Default"), and Velite ships no Turbopack integration — only a webpack/rollup-era
 * plugin path. So Velite is wired by SCRIPT CHAINING in package.json
 * (`velite build --clean && next build`), never by a bundler plugin.
 *
 * SCHEMA OWNERSHIP: this collection schema is deliberately NOT `src/lib/schema.ts`.
 * `schema.ts` is the steward-owned AUTHORING contract and stays the sole authority for
 * `npm run validate` and for the frontmatter that `src/lib/content.ts` hands to pages.
 * The schema below is only Velite's own compile-time gate: it asserts the four core
 * frontmatter fields exist so a malformed lesson fails the build loudly. Authored
 * extension fields (skillIds / tier / objectiveSkills, REQ-CP-03) are intentionally not
 * repeated here — Zod strips unknown keys, so they pass through the compile untouched
 * and reach pages via `schema.ts` instead. That keeps the two files from drifting.
 */
const lessons = defineCollection({
  name: "Lesson",
  pattern: "modules/*/lessons/*/lesson.mdx",
  schema: s
    .object({
      // Core lesson frontmatter (mirrors LessonFrontmatterSchema's required fields).
      id: s.string().min(1),
      title: s.string().min(1),
      minutes: s.number(),
      objectives: s.array(s.string()).min(1),
      // File path relative to `root`, used to derive the module/lesson identity.
      filePath: s.path(),
      // Compiled MDX. Velite's default `outputFormat` is 'function-body', so this is a
      // JS function body (a string), NOT raw MDX and NOT a path. `<Callout>`,
      // `<Exercise>`, `<TokenVisualizer>` and `<NextWordGame>` are left unresolved on
      // purpose: MDX resolves them from the `components` map supplied at render time,
      // which is how the interim renderer keeps the existing components map alive.
      code: s.mdx(),
    })
    .transform((data) => {
      // filePath looks like "modules/<moduleId>/lessons/<lessonId>/lesson".
      const segments = data.filePath.split("/");
      const moduleId = segments[1] ?? "";
      const lessonId = segments[3] ?? "";
      return {
        ...data,
        moduleId,
        lessonId,
        /** Matches `lessonKey()` in src/lib/content.ts. */
        key: `${moduleId}/${lessonId}`,
      };
    }),
});

export default defineConfig({
  root: "content",
  output: {
    data: ".velite",
    assets: "public/static",
    base: "/static/",
    name: "[name]-[hash:8].[ext]",
    clean: false,
  },
  collections: { lessons },
  // Fail the build on any schema violation instead of warning and emitting partial data.
  strict: true,
});
