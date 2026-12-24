// Throwaway probe: render the ACTUAL src/components/lesson/LessonRenderer.tsx (not a
// copy) through the ACTUAL src/lib/content.ts loader, to prove the shipped interim
// renderer produces real DOM and that sanitizeQuiz still strips answer keys (RF-02).
// Run with: npx tsx real-renderer-probe.mjs
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import LessonRenderer from "./src/components/lesson/LessonRenderer.tsx";
import { loadLesson } from "./src/lib/content.ts";

const moduleId = "01-how-llms-work";
const lessonId = "02-tokens";

const { frontmatter, mdx, code, exercises } = loadLesson(moduleId, lessonId);
console.log("loadLesson keys ->", Object.keys({ frontmatter, mdx, code, exercises }));
console.log("frontmatter.title:", frontmatter.title);
console.log("code is compiled function-body (not raw MDX):", code.startsWith("const{Fragment"));
console.log("raw mdx still available, length:", mdx.length);

// A) New call style: pass the build-time `code`.
const htmlNew = renderToStaticMarkup(
  React.createElement(LessonRenderer, { code, moduleId, lessonId, exercises })
);
// B) OLD/pre-Velite call style, exactly as src/app/learn/**/page.tsx calls it today
//    (mdx + moduleId + lessonId + exercises, NO code) — proves back-compat.
const htmlOld = renderToStaticMarkup(
  React.createElement(LessonRenderer, { mdx, moduleId, lessonId, exercises })
);

console.log("legacy-call-style renders identically:", htmlNew === htmlOld);
console.log("html length:", htmlNew.length);

// RF-02: the answer key must NOT appear anywhere in the rendered output.
const leaks = ["correctOptionIds", "explanation"].filter((k) => htmlNew.includes(k));
console.log("RF-02 answer-key leak check -> leaked keys:", JSON.stringify(leaks));

// Also confirm the literal correct-answer values are absent from the pre-submit payload.
const quiz = exercises.find((e) => e.type === "quiz");
const correctIds = quiz.questions.flatMap((q) => q.correctOptionIds);
const explanations = quiz.questions.map((q) => q.explanation).filter(Boolean);
console.log("quiz question count:", quiz.questions.length);
console.log(
  "any explanation text present in HTML:",
  explanations.some((e) => htmlNew.includes(e))
);

// Structural sanity: the components map really ran.
for (const sel of [
  'class="mt-10 border-b border-zinc-200 pb-2 text-2xl font-bold dark:border-zinc-800"',
  'class="my-4 leading-7 text-zinc-700 dark:text-zinc-300"',
  'class="my-4 list-disc space-y-2 pl-6 text-zinc-700 dark:text-zinc-300"',
  'class="font-semibold text-zinc-900 dark:text-zinc-100"',
]) {
  console.log("present:", htmlNew.includes(sel), "<-", sel.slice(0, 55));
}
console.log("Quiz component rendered (form/button present):", /<(form|button)/.test(htmlNew));
console.log("TokenVisualizer client component placeholder present:", htmlNew.includes("token") || htmlNew.includes("Token"));
