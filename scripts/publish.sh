#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p docs
# Preserve real checker output; for task 7, source may be published while actual evidence is pending.
if node check.mjs > docs/check-results.txt 2>&1; then cat docs/check-results.txt; else cat docs/check-results.txt; exit 1; fi
if [ -s demo/Demo.mp4 ]; then
  python3 - <<'EOF'
from pathlib import Path
p=Path('README.md'); s=p.read_text(); p.write_text('\n'.join('**Screen recording:** [Watch the Android demo](demo/Demo.mp4)' if l.startswith('**Screen recording:**') else l for l in s.splitlines())+'\n')
EOF
fi
gh auth status
if [ ! -d .git ]; then git init -b main; fi
git add .
if ! git diff --cached --quiet; then git commit -m 'Complete Workora Task 4 - Daily Ticks Saved'; fi
if git remote get-url origin >/dev/null 2>&1; then
  git push -u origin main
else
  gh repo create "task-4-dailyticks-saved-jeevan-$(date +%Y%m%d-%H%M%S)" --public --source=. --remote=origin --push --description "Workora Task 4: Save Data on the Phone | React Native and Expo"
fi
printf '\n===== TASK 4 SUBMISSION LINK =====\n'
gh repo view --json url -q .url
