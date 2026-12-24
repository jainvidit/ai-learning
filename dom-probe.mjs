// Throwaway probe: render the interim (Velite) path and the OLD (next-mdx-remote) path
// from the same lesson source and diff the resulting HTML. Proves whether
// LessonRenderer's DOM structure/selectors changed (regression floor RF-02/RF-11).
import { renderToStaticMarkup } from "react-dom/server";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { compile } from "@mdx-js/mdx";
import fs from "node:fs";
import matter from "gray-matter";

const LESSON_ID = process.env.PROBE_LESSON || "02-tokens";
const LESSON = `content/modules/01-how-llms-work/lessons/${LESSON_ID}/lesson.mdx`;

// --- the components map, copied verbatim from LessonRenderer.tsx (no JSX here) ---
const h = (tag, cls) => (props) => jsx(tag, { className: cls, ...props });
const mdxComponents = {
  h2: h("h2", "mt-10 border-b border-zinc-200 pb-2 text-2xl font-bold dark:border-zinc-800"),
  h3: h("h3", "mt-8 text-xl font-semibold"),
  p: h("p", "my-4 leading-7 text-zinc-700 dark:text-zinc-300"),
  ul: h("ul", "my-4 list-disc space-y-2 pl-6 text-zinc-700 dark:text-zinc-300"),
  ol: h("ol", "my-4 list-decimal space-y-2 pl-6 text-zinc-700 dark:text-zinc-300"),
  li: h("li", "leading-7"),
  code: h("code", "rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-700 dark:bg-zinc-800 dark:text-indigo-300"),
  pre: h("pre", "my-4 overflow-x-auto rounded-lg bg-zinc-900 p-4 text-sm text-zinc-100 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit"),
  blockquote: h("blockquote", "my-4 border-l-4 border-indigo-300 pl-4 italic text-zinc-600 dark:border-indigo-700 dark:text-zinc-400"),
  a: h("a", "font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-500 dark:text-indigo-400"),
  strong: h("strong", "font-semibold text-zinc-900 dark:text-zinc-100"),
  table: (props) =>
    jsx("div", {
      className: "my-4 overflow-x-auto",
      children: jsx("table", { className: "w-full border-collapse text-sm", ...props }),
    }),
  // Stand-ins for the real client components: identical in both runs, so any diff is
  // attributable to the MDX pipeline, not to these.
  Callout: (props) => jsx("div", { "data-c": "Callout", "data-kind": props.kind, children: props.children }),
  TokenVisualizer: () => jsx("div", { "data-c": "TokenVisualizer" }),
  NextWordGame: () => jsx("div", { "data-c": "NextWordGame" }),
  Exercise: (props) => jsx("div", { "data-c": "Exercise", "data-id": props.id }),
};

const { content } = matter(fs.readFileSync(LESSON, "utf-8"));

function runFunctionBody(code) {
  return new Function(code)({ Fragment, jsx, jsxs }).default;
}

// PATH A — the NEW interim path: read Velite's build-time-compiled output.
const velite = JSON.parse(fs.readFileSync(".velite/lessons.json", "utf-8"));
const lesson = velite.find((l) => l.key === `01-how-llms-work/${LESSON_ID}`);
const newHtml = renderToStaticMarkup(
  runFunctionBody(lesson.code)({ components: mdxComponents })
);

// PATH B — the OLD runtime path: compile the same MDX at "request time" the way
// next-mdx-remote/rsc does (@mdx-js/mdx function-body, its own compiler).
const oldCode = String(
  await compile(content, { outputFormat: "function-body", development: false })
);
const oldHtml = renderToStaticMarkup(
  runFunctionBody(oldCode)({ components: mdxComponents })
);

console.log("NEW length:", newHtml.length, "| OLD length:", oldHtml.length);
console.log("IDENTICAL:", newHtml === oldHtml);
if (newHtml !== oldHtml) {
  for (let i = 0; i < Math.max(newHtml.length, oldHtml.length); i++) {
    if (newHtml[i] !== oldHtml[i]) {
      console.log("first diff at", i);
      console.log("NEW:", JSON.stringify(newHtml.slice(i - 100, i + 200)));
      console.log("OLD:", JSON.stringify(oldHtml.slice(i - 100, i + 200)));
      break;
    }
  }
}
// Selector inventory: the tags/classes a regression test would target.
const inv = (s) => [...s.matchAll(/<(\w+)([^>]*)>/g)].map((m) => m[1] + (/class="([^"]*)"/.exec(m[2])?.[1] ? "." + /class="([^"]*)"/.exec(m[2])[1] : "")).join("\n");
fs.writeFileSync("dom-new.txt", inv(newHtml));
fs.writeFileSync("dom-old.txt", inv(oldHtml));
console.log("selector inventory identical:", inv(newHtml) === inv(oldHtml));
console.log("--- Exercise anchors in NEW ---");
console.log([...newHtml.matchAll(/data-c="Exercise" data-id="[^"]*"/g)].map((m) => m[0]).join("\n"));
