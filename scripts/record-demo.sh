#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/Library/Android/sdk/platform-tools:$PATH"
command -v adb >/dev/null || { echo "Android platform-tools required"; exit 1; }
command -v scrcpy >/dev/null || brew install scrcpy
adb get-state
mkdir -p demo
if [ -e demo/Demo.mp4 ]; then mv demo/Demo.mp4 "${TMPDIR:-/tmp}/task-4-dailyticks-saved-jeevan-$(date +%s).mp4"; fi
printf '\nDemonstrate: %s\n' "Start with examples, add a habit, tick it, close and reopen the app, confirm persistence, then open Settings and cancel or confirm deletion of test data."
read -r -p 'Open the correct app, then press Enter to begin a 60-second recording. ' _
scrcpy --no-audio --max-size=1080 --max-fps=30 --time-limit=60 --record=demo/Demo.mp4
[ -s demo/Demo.mp4 ]
open demo/Demo.mp4
printf '\nReview the video before publishing.\n'
