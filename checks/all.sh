#!/bin/bash
# Everything that can be checked without a television, the long ones side by side.   checks/all.sh        HANDS=3 checks/all.sh on a small computer
# Needs Node 22, Python 3 with Pillow, and Google Chrome. The setup app has its own tests, on a Mac: setup/test.sh
cd "$(dirname "$0")/.." || exit 1; bad=0
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; n=0
# Quick ones first, one by one. The long ones side by side, each written out whole when it is done.
step() { echo; echo "$1"; shift; "$@" || { bad=1; echo "  FAILED: $*"; }; }
also() { n=$((n+1)); local f=$T/$n name=$1; shift; { s=$SECONDS; echo; echo "$name"; "$@" || { touch "$f.bad"; echo "  FAILED: $*"; }; echo "  $((SECONDS-s)) seconds"; } > "$f" 2>&1 & }
step "Private things" node checks/private.js
step "Build" python3 -I build-home.py out com.local.galleryhome 0.0.0 "Picturelight"
step "Code" node checks/lint.js out
step "Words" node checks/words.js design tv-src album setup docs README.md CREDITS.md ROADMAP.md COMPATIBILITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md
also "Home, against a pretend TV" node checks/test-home.js out
also "Lights" node lights/test.js
also "Family photos" node album/checks/test.js
also "The other helper" node --test own-helper/test/controller.test.js own-helper/test/files.test.js
wait; cat "$T"/[0-9]; ls "$T"/*.bad >/dev/null 2>&1 && bad=1
echo; [ $bad = 0 ] && echo "Everything passed." || echo "Something failed."; exit $bad
