#!/usr/bin/env bash
# Runs the logic checks in tools/checks/. Usage: bash tools/run_checks.sh
# Copies src/ to a temp folder, compiles the checks with the project's TypeScript, runs them with node.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -r "$root/src" "$tmp/src"
cp "$root"/tools/checks/*.test.ts "$tmp/"
ln -s "$root/node_modules" "$tmp/node_modules"
cd "$tmp"
"$root/node_modules/.bin/tsc" ./*.test.ts --outDir out --module commonjs --target es2020 --skipLibCheck --jsx react \
  2>&1 | grep -v "^src/\(screens\|components\|db\|theme\|i18n/index\)" || true
fail=0
for f in out/*.test.js; do node "$f" || fail=1; done
exit $fail
