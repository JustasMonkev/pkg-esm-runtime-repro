#!/usr/bin/env bash
# POC: packaged ESM apps crash at runtime when a bare import's package
# exports map is not require()-resolvable inside the snapshot.
# Two cases:
#   A. package with only an "import" exports condition
#      -> ERR_PACKAGE_PATH_NOT_EXPORTED at startup
#   B. package whose "require" exports condition points at an .mjs file
#      -> Cannot find module '...index.mjs' (snapshot renamed it to .js)
# Both work under plain node.
set -uo pipefail

WORK="$(mktemp -d)"
echo "==> working in $WORK"
cd "$WORK"

npm init -y >/dev/null 2>&1
npm install --no-audit --no-fund @yao-pkg/pkg >/dev/null 2>&1
PKG="$WORK/node_modules/.bin/pkg"
echo "==> pkg version: $("$PKG" --version)"
echo "==> node version: $(node --version)"

mkdir -p app/node_modules/esm-only app/node_modules/req-mjs
cd app

# Case A: ESM-only package, no require-reachable exports condition.
cat > node_modules/esm-only/package.json <<'JSON'
{"name":"esm-only","version":"1.0.0","exports":{".":{"import":"./index.mjs"}}}
JSON
echo 'export const a = "esm-only ok";' > node_modules/esm-only/index.mjs

# Case B: require condition resolves, but to an .mjs file.
cat > node_modules/req-mjs/package.json <<'JSON'
{"name":"req-mjs","version":"1.0.0","exports":{".":{"require":"./index.mjs","import":"./index.mjs"}}}
JSON
echo 'export const b = "req-mjs ok";' > node_modules/req-mjs/index.mjs

echo 'import { a } from "esm-only"; console.log(a);' > app-a.mjs
echo 'import { b } from "req-mjs";  console.log(b);' > app-b.mjs

for case in a b; do
  echo
  echo "===== case $case: plain node ====="
  node "app-$case.mjs"
  echo "===== case $case: packaged ====="
  "$PKG" -t node22 -o "packaged-$case" "app-$case.mjs" >/dev/null 2>&1
  "./packaged-$case" || echo "(exit $?)"
done
