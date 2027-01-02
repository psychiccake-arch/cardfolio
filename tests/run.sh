#!/bin/sh
# Runs the tests side by side, the ones that work the camera hardest in a second group, so they don't starve each other: sh tests/run.sh <venv with playwright> [names]
V=$1; shift; D="$V/Lib/site-packages/playwright/driver"; export PW="$D/package"; O=$(mktemp -d); cd "$(dirname "$0")"
[ $# = 0 ] && set -- collection sync scan binder studio trade offline learn recover grade doubles teach pages own slab foreign market dex
go() { (timeout 150 "$D/node.exe" $1.cjs > "$O/$1" 2>&1; echo $? > "$O/$1.rc") & }
heavy() { case $1 in grade|teach|pages|own|slab|foreign) return 0;; esac; return 1; }
for t in "$@"; do heavy $t || go $t; done; wait
n=0; for t in "$@"; do heavy $t && { go $t; n=$((n+1)); [ $n = 3 ] && wait; }; done; wait
bad=0; for t in "$@"; do [ "$(cat "$O/$t.rc")" = 0 ] && tail -1 "$O/$t" || { bad=1; echo "== $t"; grep -v '^ok' "$O/$t"; }; [ -n "$SHOW" ] && cat "$O/$t"; done; rm -r "$O"; exit $bad
