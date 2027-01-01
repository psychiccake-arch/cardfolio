#!/bin/sh
# Runs the tests at the same time: sh tests/run.sh <venv with playwright> [names]
V=$1; shift; D="$V/Lib/site-packages/playwright/driver"; export PW="$D/package"; O=$(mktemp -d); cd "$(dirname "$0")"
[ $# = 0 ] && set -- collection sync scan binder studio trade offline learn recover grade doubles teach pages
for t in "$@"; do (timeout 150 "$D/node.exe" $t.cjs > "$O/$t" 2>&1; echo $? > "$O/$t.rc") & done; wait
bad=0; for t in "$@"; do [ "$(cat "$O/$t.rc")" = 0 ] && tail -1 "$O/$t" || { bad=1; echo "== $t"; grep -v '^ok' "$O/$t"; }; [ -n "$SHOW" ] && cat "$O/$t"; done; rm -r "$O"; exit $bad
