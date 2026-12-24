import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import {
  Curriculum,
  CurriculumSchema,
  CurriculumEntry,
  ModuleMeta,
  ModuleMetaSchema,
  Exercise,
  ExercisesFileSchema,
  LessonFrontmatter,
  LessonFrontmatterSchema,
  ProgressStore,
} from "./schema";

export const ROOT = process.cwd();
export const CONTENT_DIR = path.join(ROOT, "content");
export const MODULES_DIR = path.join(CONTENT_DIR, "modules");

// ---------- Build-time compiled MDX (REQ-CP-01) ----------
//
// MDX is compiled by Velite at BUILD time (see velite.config.ts) into
// `.velite/lessons.json`. Nothing here compiles MDX; the request path only reads
// already-compiled output. `next-mdx-remote` is gone.
//
// Why fs instead of `import ... from "../../.velite"`:
//   1. `.velite` is a dot-directory, so tsconfig's `**/*.ts` wildcards never include it
//      (TypeScript skips dot-prefixed directories in wildcard matching). A static import
//      would make `npx tsc --noEmit` and `npm run lint` HARD-FAIL on any checkout where
//      the generated output is absent — and it is absent by design, being gitignored.
//   2. Every other loader in this file already reads content from disk relative to
//      `process.cwd()`, so this stays idiomatic with the rest of the module.

export const VELITE_DIR = path.join(ROOT, ".velite");
export const COMPILED_LESSONS_PATH = path.join(VELITE_DIR, "lessons.json");

/**
 * One lesson as emitted by Velite. `code` is a compiled MDX **function body** (Velite's
 * default `outputFormat: 'function-body'`) — evaluated by the renderer, never compiled
 * in the request path.
 */
export type CompiledLesson = {
  id: string;
  title: string;
  minutes: number;
  objectives: string[];
  filePath: string;
  code: string;
  moduleId: string;
  lessonId: string;
  key: string;
};

let compiledLessonsCache: CompiledLesson[] | undefined;

/** All lessons compiled by Velite. Cached per process. */
export function loadCompiledLessons(): CompiledLesson[] {
  if (compiledLessonsCache) return compiledLessonsCache;
  if (!fs.existsSync(COMPILED_LESSONS_PATH)) {
    throw new Error(
      `Compiled lesson content is missing at ${COMPILED_LESSONS_PATH}. ` +
        `MDX is compiled at build time by Velite — run \`npm run content:build\` ` +
        `(or \`npm run build\`, which chains it) before serving.`
    );
  }
  const raw: unknown = JSON.parse(
    fs.readFileSync(COMPILED_LESSONS_PATH, "utf-8")
  );
  if (!Array.isArray(raw)) {
    throw new Error(
      `${COMPILED_LESSONS_PATH} is malformed: expected a JSON array of lessons.`
    );
  }
  compiledLessonsCache = raw as CompiledLesson[];
  return compiledLessonsCache;
}

/** The compiled lesson for a module/lesson pair, or undefined if not compiled. */
export function getCompiledLesson(
  moduleId: string,
  lessonId: string
): CompiledLesson | undefined {
  const key = lessonKey(moduleId, lessonId);
  return loadCompiledLessons().find((l) => l.key === key);
}

export function loadCurriculum(): Curriculum {
  const raw = JSON.parse(
    fs.readFileSync(path.join(CONTENT_DIR, "curriculum.json"), "utf-8")
  );
  return CurriculumSchema.parse(raw);
}

export function getModuleEntry(moduleId: string): CurriculumEntry | undefined {
  return loadCurriculum().modules.find((m) => m.id === moduleId);
}

export function loadModuleMeta(moduleId: string): ModuleMeta {
  const raw = JSON.parse(
    fs.readFileSync(path.join(MODULES_DIR, moduleId, "module.json"), "utf-8")
  );
  return ModuleMetaSchema.parse(raw);
}

/**
 * Load one lesson.
 *
 * `frontmatter` is still parsed with `LessonFrontmatterSchema` (the steward-owned
 * authoring contract in `src/lib/schema.ts`) so authored extension fields survive —
 * Velite's own collection schema strips unknown keys and is not a substitute for it.
 * Reading frontmatter is NOT MDX compilation.
 *
 * `mdx` is the raw MDX body, retained for callers that want the source (and for
 * back-compat). It is NOT what gets rendered any more.
 * `code` is the build-time-compiled MDX from Velite and IS what gets rendered.
 */
export function loadLesson(
  moduleId: string,
  lessonId: string
): {
  frontmatter: LessonFrontmatter;
  mdx: string;
  code: string;
  exercises: Exercise[];
} {
  const dir = path.join(MODULES_DIR, moduleId, "lessons", lessonId);
  const source = fs.readFileSync(path.join(dir, "lesson.mdx"), "utf-8");
  const { data, content } = matter(source);
  const frontmatter = LessonFrontmatterSchema.parse(data);
  const exercisesPath = path.join(dir, "exercises.json");
  const exercises = fs.existsSync(exercisesPath)
    ? ExercisesFileSchema.parse(
        JSON.parse(fs.readFileSync(exercisesPath, "utf-8"))
      )
    : [];
  const compiled = getCompiledLesson(moduleId, lessonId);
  if (!compiled) {
    throw new Error(
      `Lesson "${lessonKey(moduleId, lessonId)}" has no build-time-compiled MDX in ` +
        `${COMPILED_LESSONS_PATH}. Run \`npm run content:build\` after adding a lesson.`
    );
  }
  return { frontmatter, mdx: content, code: compiled.code, exercises };
}

export function getExercise(
  moduleId: string,
  lessonId: string,
  exerciseId: string
): Exercise | undefined {
  return loadLesson(moduleId, lessonId).exercises.find(
    (e) => e.id === exerciseId
  );
}

// ---------- Gating ----------

export function lessonKey(moduleId: string, lessonId: string): string {
  return `${moduleId}/${lessonId}`;
}

export function isLessonComplete(
  progress: ProgressStore,
  moduleId: string,
  lessonId: string
): boolean {
  return Boolean(progress.lessons[lessonKey(moduleId, lessonId)]?.completedAt);
}

export function isModuleComplete(
  progress: ProgressStore,
  moduleId: string
): boolean {
  const entry = getModuleEntry(moduleId);
  if (!entry || entry.status !== "built") return false;
  const meta = loadModuleMeta(moduleId);
  return meta.lessons.every((l) => isLessonComplete(progress, moduleId, l.id));
}

export function isModuleUnlocked(
  progress: ProgressStore,
  moduleId: string
): boolean {
  const entry = getModuleEntry(moduleId);
  if (!entry) return false;
  return entry.requires.every((req) => isModuleComplete(progress, req));
}

/** Lessons unlock sequentially within a module. */
export function isLessonUnlocked(
  progress: ProgressStore,
  moduleId: string,
  lessonId: string
): boolean {
  if (!isModuleUnlocked(progress, moduleId)) return false;
  const meta = loadModuleMeta(moduleId);
  const idx = meta.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) return false;
  return meta.lessons
    .slice(0, idx)
    .every((l) => isLessonComplete(progress, moduleId, l.id));
}

/** Check whether every exercise in a lesson is passed; if so the lesson is complete. */
export function allExercisesPassed(
  progress: ProgressStore,
  moduleId: string,
  lessonId: string
): boolean {
  const { exercises } = loadLesson(moduleId, lessonId);
  const lp = progress.lessons[lessonKey(moduleId, lessonId)];
  if (!lp) return exercises.length === 0;
  return exercises.every((ex) => lp.exercises[ex.id]?.status === "passed");
}

export function moduleCompletionPercent(
  progress: ProgressStore,
  moduleId: string
): number {
  const entry = getModuleEntry(moduleId);
  if (!entry || entry.status !== "built") return 0;
  const meta = loadModuleMeta(moduleId);
  if (meta.lessons.length === 0) return 0;
  const done = meta.lessons.filter((l) =>
    isLessonComplete(progress, moduleId, l.id)
  ).length;
  return Math.round((done / meta.lessons.length) * 100);
}
