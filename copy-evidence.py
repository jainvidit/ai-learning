# -*- coding: utf-8 -*-
# Throwaway helper: copy staged evidence docs from the worktree into the MAIN checkout's
# audit dir (ledger writes must land in the main checkout to be visible to the parent).
import io, os

wt = "C:\\Users\\jainv\\workplace\\ai-learning-app\\.claude\\worktrees\\agent-ad9cdcfddc53d1dfc"
dest = "C:\\Users\\jainv\\workplace\\ai-learning-app\\.program\\audits\\ROOT.1.1.1-verification"

pairs = [
    ("stage-dom-equivalence.md", "dom-equivalence.md"),
    ("stage-carryover.md", "carryover-to-beatrenderer.md"),
    ("stage-velite-dx.md", "velite-dx-assessment.md"),
]

for src, out in pairs:
    p = os.path.join(wt, src)
    if not os.path.exists(p):
        print("SKIP (missing):", src)
        continue
    body = io.open(p, encoding="utf-8").read()
    io.open(os.path.join(dest, out), "w", encoding="utf-8", newline="\n").write(body)
    print("copied:", src, "->", out)
