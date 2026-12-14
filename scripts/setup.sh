#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Install the base Expo project, then use Expo's SDK-aware installer for native libraries.
if [ ! -d node_modules/expo ]; then
  backup=$(mktemp)
  cp package.json "$backup"
  trap 'cp "$backup" package.json; rm -f "$backup"' EXIT
  node -e 'const fs=require("fs"),p=require("./package.json");for(const k of Object.keys(p.dependencies))if(!["expo","react","react-native","expo-status-bar","react-native-safe-area-context"].includes(k))delete p.dependencies[k];fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
  npm install
  cp "$backup" package.json
  rm -f "$backup"
  trap - EXIT
fi
npx expo install --fix
npm install
