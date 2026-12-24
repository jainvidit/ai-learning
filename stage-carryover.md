# ROOT.1.1.1 — What carries over to ROOT.4.2's BeatRenderer (coupling #27)

Run 2026-07-25 by implementer-ROOT.1.1.1-gen0. This is the handoff record the item file
requires: exactly what the interim renderer preserves, so ROOT.4.2 can lift it verbatim
and the Phase 3 replacement does not silently drop a regression-floor behavior.

Source of truth: `src/components/lesson/LessonRenderer.tsx` (interim, this item).

---

## 1. The `mdxComponents` map — 15 entries, all classNames byte-identical to pre-Velite

Nothing in this map was edited. Verified by the DOM equivalence proof
(`dom-equivalence.md`): identical rendered HTML on all 5 lessons.

### 11 HTML element overrides

| Key | Renders | className (verbatim) |
|---|---|---|
| `h2` | `<h2>` | `mt-10 border-b border-zinc-200 pb-2 text-2xl font-bold dark:border-zinc-800` |
| `h3` | `<h3>` | `mt-8 text-xl font-semibold` |
| `p` | `<p>` | `my-4 leading-7 text-zinc-700 dark:text-zinc-300` |
| `ul` | `<ul>` | `my-4 list-disc space-y-2 pl-6 text-zinc-700 dark:text-zinc-300` |
| `ol` | `<ol>` | `my-4 list-decimal space-y-2 pl-6 text-zinc-700 dark:text-zinc-300` |
| `li` | `<li>` | `leading-7` |
| `code` | `<code>` | `rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-700 dark:bg-zinc-800 dark:text-indigo-300` |
| `pre` | `<pre>` | `my-4 overflow-x-auto rounded-lg bg-zinc-900 p-4 text-sm text-zinc-100 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit` |
| `blockquote` | `<blockquote>` | `my-4 border-l-4 border-indigo-300 pl-4 italic text-zinc-600 dark:border-indigo-700 dark:text-zinc-400` |
| `a` | `<a>` | `font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-500 dark:text-indigo-400` |
| `strong` | `<strong>` | `font-semibold text-zinc-900 dark:text-zinc-100` |

**`table` is structurally special — do not flatten it.** It is the only entry that emits a
WRAPPER element: `<div className="my-4 overflow-x-auto">` containing
`<table className="w-full border-collapse text-sm ...">`, where the table's className
carries descendant selectors styling `td`/`th` (borders, padding, `bg-zinc-50` headers,
`text-left font-semibold`, plus `dark:` variants). A BeatRenderer that maps `table`
directly to `<table>` loses both the horizontal-scroll wrapper and all cell styling.
(Note: no lesson in the current tree contains a markdown table, so this path is
**untested by content** today — it is preserved by code inspection, not by render proof.)

### 3 authored content components (referenced from MDX with NO import)

| Key | Source |
|---|---|
| `Callout` | `@/components/ui` (used with `kind="info"` / `kind="warning"`) |
| `TokenVisualizer` | `@/components/lesson/TokenVisualizer` |
| `NextWordGame` | `@/components/lesson/NextWordGame` |

Confirmed as the complete set of capitalized components appearing in `content/**`:
`Callout`, `Exercise`, `NextWordGame`, `TokenVisualizer` (grep over all lesson MDX).

### 1 closure component: `Exercise`

`Exercise` is declared INSIDE the renderer because it closes over `exercises`, `moduleId`
and `lessonId`. It resolves `<Exercise id="..."/>` against the lesson's exercise array and
dispatches on `exercise.type`:

| `exercise.type` | Renders | Props |
|---|---|---|
| `quiz` | `<Quiz>` | `moduleId`, `lessonId`, `exercise={sanitizeQuiz(exercise)}` |
| `playground` | `<Playground>` | `moduleId`, `lessonId`, `exercise` (whole) |
| `terminal` | `<Terminal>` | `moduleId`, `lessonId`, `exercise` (whole) |
| `challenge` | `<Challenge>` | `moduleId`, `lessonId`, `exercise` (whole) |

Unknown id -> `<Callout kind="warning">Exercise <code>{id}</code> not found in this
lesson.</Callout>`. **Only the `quiz` branch sanitizes** — the other three pass the whole
exercise object through, which is correct today but is the thing to re-examine if
playground/terminal/challenge ever gain secret-bearing fields.

---

## 2. `sanitizeQuiz` — exactly what it strips (RF-02)

Unmodified by this item. It is an allow-list rebuild, not a delete-list, which is why it
is safe against new schema fields: anything added to `QuizExercise` is dropped unless
explicitly re-listed. **ROOT.4.2 must keep the allow-list shape, not convert it to a
blocklist.**

**Kept (reaches the client):**
- exercise level: `type: "quiz"`, `id`, `title`, `passingScore`
- per question: `id`, `kind`, `prompt`
- per option: `id`, `text`

**Stripped (never reaches the client pre-submission):**
- `correctOptionIds` — the answer key, per question
- `explanation` — the teaching text, per question
- `misconception` — per-option distractor tag (REQ-CP-03); dropped as a side effect of the
  allow-list, since `options` is rebuilt as `{id, text}` only. Worth stating explicitly
  because it is a *newer* field that an author might expect to be available client-side.
- any other current or future `QuizExercise` field, incl. the REQ-CP-03 authoring
  extensions (`skillIds`, `tier`, `role`, `hintLadder`, `preconditions`, `produces`)

Empirically confirmed against the real renderer: `PROBE RF-02 leaked field names: []` and
`PROBE leaked explanation TEXT count: 0`, while all 4 prompts and 16/16 option labels
render. See `dom-equivalence.md`.

Per RF-02's own wording, the exercise-level `type`/`id`/`title`/`passingScore` are
legitimately present and are **not** secrets; and the POST `/api/quiz/submit` *response*
legitimately contains `correctOptionIds` (RF-04 territory, governed by the ADR-0006 note).

---

## 3. Renderer contract as it now stands (for ROOT.4.2's retirement step)

```
LessonRenderer({ code?, mdx?, moduleId, lessonId, exercises })
```

- `code` — build-time-compiled MDX (Velite `s.mdx()` function body). Preferred input.
- `mdx` — **deprecated**, accepted and ignored; retained ONLY so the existing call site in
  `src/app/learn/[moduleId]/[lessonId]/page.tsx` (owned by ROOT.4.2, not by this item)
  keeps type-checking unchanged.
- When `code` is omitted the renderer self-resolves it via
  `getCompiledLesson(moduleId, lessonId)`, so both call styles render identically
  (`PROBE legacy call style identical: true`).
- Missing compiled content degrades to a warning `Callout`, not a crash
  (`PROBE missing-lesson fallback rendered: true`).

When ROOT.4.2 retires this file it should also drop the deprecated `mdx` prop and the
`code`-optional fallback — both exist purely to avoid editing another item's file.

## 4. Also carried over: `src/lib/content.ts` additions ROOT.1.1.2 will build on

- `CompiledLesson` type, `loadCompiledLessons()`, `getCompiledLesson(moduleId, lessonId)`
- `loadLesson()` now returns `{ frontmatter, mdx, code, exercises }` — `mdx` (raw body)
  retained for back-compat; `code` is the compiled output. `frontmatter` is still parsed
  by the steward-owned `LessonFrontmatterSchema`, so REQ-CP-03 extension fields survive
  (Velite's own collection schema strips unknown keys and is deliberately NOT a substitute
  for `src/lib/schema.ts`).
- `lessonKey()`, `isModuleUnlocked()` and every gating function are untouched.
