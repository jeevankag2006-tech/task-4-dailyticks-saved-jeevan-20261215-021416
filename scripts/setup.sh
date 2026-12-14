#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Bootstrap Expo only when missing, then align native dependencies using
# the installed SDK's own version table before installing the full project.
if [ ! -f node_modules/expo/bundledNativeModules.json ]; then
  backup=$(mktemp)
  cp package.json "$backup"
  trap 'cp "$backup" package.json; rm -f "$backup"' EXIT
  node -e 'const fs=require("fs"),p=require("./package.json");for(const k of Object.keys(p.dependencies))if(!["expo","react","react-native","expo-status-bar","react-native-safe-area-context"].includes(k))delete p.dependencies[k];fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
  npm install --no-audit --no-fund
  cp "$backup" package.json
  rm -f "$backup"
  trap - EXIT
fi
# Resolve wildcard versions without asking Expo CLI to inspect missing packages.
node <<'NODE'
const fs = require('fs');
const p = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const versions = require('./node_modules/expo/bundledNativeModules.json');
for (const name of Object.keys(p.dependencies)) {
  if (name !== 'expo' && typeof versions[name] === 'string') {
    p.dependencies[name] = versions[name];
  } else if (p.dependencies[name] === '*') {
    throw new Error('No SDK-compatible version found for ' + name);
  }
}
fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');
NODE
npm install --no-audit --no-fund
npx expo install --fix --npm
npm test
