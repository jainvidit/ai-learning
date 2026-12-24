import io, os

SRC = r'C:\Users\jainv\workplace\ai-learning-app\.claude\worktrees\agent-aa6fa42c34751a5cc\.evidence-stage'
DST = r'C:\Users\jainv\workplace\ai-learning-app\.program\audits\ROOT.1.1.1-verification'

os.makedirs(DST, exist_ok=True)
for name in sorted(os.listdir(SRC)):
    if not name.endswith('.md'):
        continue
    data = io.open(os.path.join(SRC, name), encoding='utf-8').read()
    io.open(os.path.join(DST, name), 'w', encoding='utf-8', newline='').write(data)
    print('wrote', name, len(data), 'bytes')
print('---- destination listing ----')
for name in sorted(os.listdir(DST)):
    print(name, os.path.getsize(os.path.join(DST, name)))
