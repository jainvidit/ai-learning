# ROOT.1.1.1 — DOM / selector equivalence proof (RF-02, RF-11 relevance)

Run 2026-07-25 by implementer-ROOT.1.1.1-gen0.

**Question answered:** does replacing runtime `next-mdx-remote` compilation with Velite
build-time compilation change the DOM structure or selectors that
`src/components/lesson/LessonRenderer.tsx` emits? Regression-floor rows **RF-02** and
**RF-11** anchor to this file, so the answer had to be established empirically, not argued.

**Verdict: NO. The rendered HTML is byte-identical for all 5 lessons in the tree.**

## Method 1 — pipeline A/B diff (throwaway probe `dom-probe.mjs`)

Rendered the *same* lesson source twice with an identical components map and diffed
`renderToStaticMarkup` output:

- **Path A (new):** read Velite's build-time output `.velite/lessons.json` -> `code` ->
  `new Function(code)({Fragment, jsx, jsxs}).default({components})`.
- **Path B (old):** compile the same MDX body at "request time" with `@mdx-js/mdx`
  `compile(content, { outputFormat: "function-body", development: false })` — the same
  compiler and output format `next-mdx-remote/rsc` uses — then render identically.

Interactive components (`Callout`, `TokenVisualizer`, `NextWordGame`, `Exercise`) were
replaced by identical marker stand-ins in BOTH runs, so any diff would be attributable to
the MDX pipeline itself rather than to client-component internals.

| Lesson | NEW length | OLD length | HTML identical | Selector inventory identical |
|---|---|---|---|---|
| `01-what-is-an-llm` | 8861 | 8861 | **true** | **true** |
| `02-tokens` | 7343 | 7343 | **true** | **true** |
| `03-training` | 8773 | 8773 | **true** | **true** |
| `04-hallucination` | 10154 | 10154 | **true** | **true** |
| `05-randomness` | 8181 | 8181 | **true** | **true** |

"Selector inventory" = the ordered list of every emitted tag plus its full `class`
attribute — i.e. exactly what a regression selector would target. Identical in all 5.

`<Exercise/>` anchors resolved correctly in every lesson: `quiz-what-is-llm`,
`quiz-tokens`, `quiz-training`, `playground-observe-hallucination`, `quiz-hallucination`,
`playground-observe-variance`, `quiz-randomness` — matching the 7 anchors that
`npm run validate` checks.

## Method 2 — render the REAL shipped renderer (throwaway vitest probe)

Method 1 used a copy of the components map. Method 2 imported the actual
`src/components/lesson/LessonRenderer.tsx` and the actual `loadLesson()` from
`src/lib/content.ts` (via vitest, because `tsx` cannot parse the `@xterm/xterm` CSS import
that the Terminal component pulls in). Observed output:

```
PROBE loadLesson returns: frontmatter,mdx,code,exercises
PROBE code is compiled function-body: true
PROBE raw mdx retained, length: 4649
PROBE frontmatter.title: Tokens: How AI Reads
PROBE html length: 18988
PROBE legacy call style identical: true
PROBE RF-02 leaked field names: []
PROBE quiz questions: 4
PROBE leaked explanation TEXT count: 0
PROBE fingerprint present: true <- class="mt-10 border-b border-zinc-200 pb-2 text-2x
PROBE fingerprint present: true <- class="my-4 leading-7 text-zinc-700 dark:text-zinc
PROBE fingerprint present: true <- class="my-4 list-disc space-y-2 pl-6 text-zinc-700
PROBE fingerprint present: true <- class="font-semibold text-zinc-900 dark:text-zinc-
PROBE fingerprint present: true <- class="leading-7"
PROBE quiz UI rendered (form or button): true
PROBE question prompt rendered: true <- What does an LLM actually "see" when it reads
PROBE question prompt rendered: true <- Why does a common word like "cat" become one
PROBE question prompt rendered: true <- Why might an AI incorrectly count the number
PROBE question prompt rendered: true <- What is the "context window"?
PROBE options rendered: 16 / 16
PROBE missing-lesson fallback rendered: true
Test Files  1 passed (1)   Tests  2 passed (2)
```

Notes on the two initially-failing assertions (both were probe-side bugs, not renderer
bugs, and are recorded here for honesty): the prompt-presence check first failed because
`renderToStaticMarkup` escapes `"` to `&quot;` and `'` to `&#x27;`; the probe's escape
helper was corrected to match. No renderer change was made in response.

**RF-02 specifically:** neither the field names `correctOptionIds` / `explanation` nor any
explanation's literal text appears anywhere in the pre-submission rendered HTML, while all
4 question prompts and all 16 option labels do. `sanitizeQuiz` is unmodified.

## No runtime MDX compilation remains in the request path (CP-01 scenario 2)

- `grep -rnE "next-mdx-remote|@mdx-js|MDXRemote|compile\(|evaluate\("` over `src/`
  returns only two hits, both of which are prose inside my own explanatory comments
  (`LessonRenderer.tsx:21`, `content.ts:25`). No call sites.
- `node_modules/next-mdx-remote` is **absent** after `npm uninstall next-mdx-remote`.
- No MDX compiler package appears in the built server output `.next/server/**`. The only
  regex hits in that tree are in `.js.map` sourcemaps and are the text of my own comments
  ("`next-mdx-remote` is removed from the dependen...", "`next-mdx-remote` is gone."), not
  compiler code.
- `velite` is a **devDependency**, never a runtime dependency
  (`deps has velite: false | devDeps has velite: true`), so the compiler cannot be in the
  request path by construction.
- What the request path does instead: read the prebuilt `.velite/lessons.json` and
  `new Function(code)` the already-compiled function body. That is evaluation of a
  build-time artifact, not compilation.

## Reproduce

The two probe files were deliberately deleted after evidence capture (they were scratch,
not shippable tests — ROOT.1.1.2 owns `src/lib/content.test.ts`). To reproduce, re-create
a probe that (a) reads `.velite/lessons.json`, (b) compiles the same MDX with `@mdx-js/mdx`
`outputFormat: "function-body"`, and (c) diffs `renderToStaticMarkup` of both with one
shared components map. `npm run content:build` must have run first.
