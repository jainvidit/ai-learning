# -*- coding: utf-8 -*-
# Throwaway helper: copy captured command output into the MAIN-checkout audit dir.
import io, os

dest = os.path.join(
    "C:\\", "Users", "jainv", "workplace", "ai-learning-app",
    ".program", "audits", "ROOT.1.1.1-verification",
)
wt = "C:\\Users\\jainv\\workplace\\ai-learning-app\\.claude\\worktrees\\agent-ad9cdcfddc53d1dfc"


def read(p):
    try:
        return io.open(p, encoding="utf-8", errors="replace").read()
    except Exception as e:
        return "<<could not read %s: %s>>" % (p, e)


HDR = u"""# ROOT.1.1.1 -- {title}

Run 2026-07-25 by implementer-ROOT.1.1.1-gen0 in git worktree
`{wt}`
(npm-installed; `next-mdx-remote` uninstalled, `velite@0.4.0` devDependency).

Command: `{cmd}`
Exit code: {code}
{note}
```
{body}```
"""

LINT_NOTE = u"""
NOTE ON THE EXIT CODE: the 4 remaining errors are ALL PRE-EXISTING and in files this
item does not own (`.program/audits/probe-bedrock-basic.ts`,
`.program/audits/probe-bedrock-structured-outputs.ts`,
`sandbox/templates/demo-fix-greet/test.js`, `src/components/nav/ThemeToggle.tsx`).
Proof they pre-exist: the identical 4 errors reproduce in the MAIN checkout and in every
sibling worktree (`npx eslint -f json` in the main checkout attributes 1 error to each of
those 4 files per worktree). Files owned by ROOT.1.1.1 are clean:
`npx eslint velite.config.ts src/lib/content.ts src/components/lesson/LessonRenderer.tsx`
exits 0 with no output. One lint error WAS introduced during implementation and fixed:
`react-hooks/static-components` fired on mounting the compiled MDX component as
`<MdxContent/>` (a fresh component identity each render); resolved by invoking the
compiled `default` export directly (`renderCompiledMdx`).
"""

items = [
    ("build.md", u"npm run build", u"npm run build", "build-out.txt", u"0", u""),
    ("typecheck.md", u"npx tsc --noEmit", u"npx tsc --noEmit", "tsc-out.txt", u"0",
     u"\n(No output. `tsc` prints nothing on success; exit code 0 is the pass signal.)\n"),
    ("lint.md", u"npm run lint", u"npm run lint", "lint-out.txt", u"1 -- see note", LINT_NOTE),
    ("validate.md", u"npm run validate", u"npm run validate", "validate-out.txt", u"0", u""),
    ("unit-tests.md", u"npm test", u"npm test", "test-out.txt", u"0", u""),
]

for name, title, cmd, src, code, note in items:
    body = read(os.path.join(wt, src))
    if body.strip() == "":
        body = u"(no output on stdout/stderr)\n"
    if not body.endswith("\n"):
        body += "\n"
    out = HDR.format(title=title, wt=wt, cmd=cmd, code=code, note=note, body=body)
    io.open(os.path.join(dest, name), "w", encoding="utf-8", newline="\n").write(out)

print("wrote:", ", ".join(i[0] for i in items))
