// TEMPORARY verification probe for ROOT.1.1.1 — deleted after evidence capture.
// Renders the ACTUAL LessonRenderer through the ACTUAL loadLesson() to prove the
// interim renderer works and that sanitizeQuiz still strips answer keys (RF-02).
import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import LessonRenderer from "@/components/lesson/LessonRenderer";
import { loadLesson } from "@/lib/content";

const moduleId = "01-how-llms-work";
const lessonId = "02-tokens";

test("interim renderer: build-time code renders, legacy call style still works", () => {
  const { frontmatter, mdx, code, exercises } = loadLesson(moduleId, lessonId);
  console.log("PROBE loadLesson returns:", Object.keys({ frontmatter, mdx, code, exercises }).join(","));
  console.log("PROBE code is compiled function-body:", code.startsWith("const{Fragment"));
  console.log("PROBE raw mdx retained, length:", mdx.length);
  console.log("PROBE frontmatter.title:", frontmatter.title);

  const htmlNew = renderToStaticMarkup(
    React.createElement(LessonRenderer, { code, moduleId, lessonId, exercises })
  );
  // Exactly how src/app/learn/[moduleId]/[lessonId]/page.tsx calls it today (no `code`).
  const htmlLegacy = renderToStaticMarkup(
    React.createElement(LessonRenderer, { mdx, moduleId, lessonId, exercises })
  );

  console.log("PROBE html length:", htmlNew.length);
  console.log("PROBE legacy call style identical:", htmlNew === htmlLegacy);
  expect(htmlNew).toBe(htmlLegacy);
  expect(htmlNew.length).toBeGreaterThan(1000);

  // ---- RF-02: answer keys absent from the pre-submission render ----
  const leaked = ["correctOptionIds", "explanation"].filter((k) => htmlNew.includes(k));
  console.log("PROBE RF-02 leaked field names:", JSON.stringify(leaked));
  expect(leaked).toEqual([]);

  const quiz = exercises.find((e) => e.type === "quiz")!;
  const explanations = quiz.questions.map((q) => q.explanation).filter(Boolean) as string[];
  const leakedText = explanations.filter((e) => htmlNew.includes(e));
  console.log("PROBE quiz questions:", quiz.questions.length);
  console.log("PROBE leaked explanation TEXT count:", leakedText.length);
  expect(leakedText).toEqual([]);

  // ---- components map really ran: className fingerprints from mdxComponents ----
  const fingerprints = [
    'class="mt-10 border-b border-zinc-200 pb-2 text-2xl font-bold dark:border-zinc-800"',
    'class="my-4 leading-7 text-zinc-700 dark:text-zinc-300"',
    'class="my-4 list-disc space-y-2 pl-6 text-zinc-700 dark:text-zinc-300"',
    'class="font-semibold text-zinc-900 dark:text-zinc-100"',
    'class="leading-7"',
  ];
  for (const f of fingerprints) {
    console.log("PROBE fingerprint present:", htmlNew.includes(f), "<-", f.slice(0, 50));
    expect(htmlNew.includes(f)).toBe(true);
  }

  // ---- Exercise anchor resolved to the real Quiz component ----
  console.log("PROBE quiz UI rendered (form or button):", /<(form|button)/.test(htmlNew));
  // The prompt contains `"` which renderToStaticMarkup escapes to &quot; — compare escaped.
  const escape = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");
  for (const q of quiz.questions) {
    const found = htmlNew.includes(escape(q.prompt));
    console.log("PROBE question prompt rendered:", found, "<-", q.prompt.slice(0, 45));
    expect(found).toBe(true);
  }
  // Every option label reaches the client (they are not secrets); ids too.
  const allOptions = quiz.questions.flatMap((q) => q.options);
  const optionsRendered = allOptions.filter((o) => htmlNew.includes(escape(o.text))).length;
  console.log("PROBE options rendered:", optionsRendered, "/", allOptions.length);
  expect(optionsRendered).toBe(allOptions.length);
});

test("interim renderer: unknown lesson yields the warning callout, not a crash", () => {
  const html = renderToStaticMarkup(
    React.createElement(LessonRenderer, {
      moduleId: "nope",
      lessonId: "nope",
      exercises: [],
    })
  );
  console.log("PROBE missing-lesson fallback rendered:", html.includes("no build-time-compiled"));
  expect(html).toContain("no build-time-compiled");
});
