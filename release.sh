#!/bin/bash
# The only way a new Home reaches the TV.   ./release.sh <version> "what changed"      ./release.sh back
# It builds, checks, tries it on the TV beside the real one, and installs it only if everything passes.
cd "$(dirname "$0")" || exit 1; ID=com.local.galleryhome; TRY=com.local.gallerylab
if [ "$1" = back ]; then P=$(ls -t releases/*.ipk | sed -n 2p); [ -n "$P" ] || { echo "No earlier release."; exit 1; }; echo "Going back to $P"; tools/install.sh "$P" $ID && touch "$P"; exit; fi
V=$1; NOTE=$2; [[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && -n "$NOTE" ]] || { echo 'usage: ./release.sh 1.2.3 "what changed"'; exit 1; }; [ ! -e "releases/home-$V.ipk" ] || { echo "$V exists already."; exit 1; }
no() { echo; echo "NOT RELEASED: $1. The Home on the TV has not changed."; exit 1; }
# Built from what has been committed, never from files someone is still editing, so nobody has to stop work for a release.
SNAP=$(mktemp -d); trap 'rm -rf "$SNAP"' EXIT; git archive "${FROM:-HEAD}" | tar -x -C "$SNAP" || no "could not read the last commit"; REV=$(git rev-parse --short "${FROM:-HEAD}"); echo "From commit $REV: $(git log -1 --format=%s "${FROM:-HEAD}")"
for p in photos design/home-place.js; do [ -e "$p" ] && cp -R "$p" "$SNAP/$p"; done # private, so never committed
# Photos the owner has not looked through yet (photos/held.json) stay off the TV until they have.
[ -e "$SNAP/photos/held.json" ] && python3 -I -c 'import json,sys;r=sys.argv[1]+"/removed.json";g=json.load(open(r));h=json.load(open(sys.argv[1]+"/photos/held.json"));json.dump(g+[x for x in h if x not in g],open(r,"w"))' "$SNAP"
echo "1. Build"; python3 -I "$SNAP/build-home.py" out $ID "$V" "Picturelight" || no "it does not build"; rm -rf tv-next; cp -R "$SNAP/out" tv-next
echo "2. Checks"; node checks/lint.js tv-next || no "a check failed"; node checks/words.js design tv-src || no "something people read sounds wrong"
echo "3. Behavior"; HELPER_IPK="$PWD/home-helper-0.11.22-original.ipk" node "$SNAP/checks/helper-live.js" > "$SNAP/h" 2>&1 || { grep -v "^  ok" "$SNAP/h" | tail -20; no "the helper does not behave"; }; node "$SNAP/checks/test-home.js" out | tee "$SNAP/t" | grep -vE '^  ok'; grep -q '^passed' "$SNAP/t" || no "a test failed"
node "$SNAP/checks/anything.js" "$SNAP/out" 120 | tee "$SNAP/a" | grep -vE '^  ok'; grep -q '^whole' "$SNAP/a" || no "pressing anything at random broke it"
if [ "$TRIAL" = 1 ]; then # only when the person whose TV it is asked to try it; it is then timed where it is
echo "4. A trial: installed without the speed check"; NOTE="$NOTE (trial: not timed before it went on)"
else
echo "4. On the TV, beside the real one"; python3 -I "$SNAP/build-home.py" try $TRY "$V" "Home (being tested)" >/dev/null && python3 -I "$SNAP/build-package.py" "$SNAP/try" "$SNAP/try.ipk" && tools/install.sh "$SNAP/try.ipk" $TRY 2>/dev/null || no "the test copy did not install"
node checks/perf-tv.js $TRY $ID || no "it is not quick enough"
fi
echo "5. Release"; mkdir -p releases; python3 -I "$SNAP/build-package.py" tv-next "releases/home-$V.ipk" && tools/install.sh "releases/home-$V.ipk" $ID 2>/dev/null || no "it did not install"
echo "- $(date +%F) **$V** $NOTE" >> CHANGELOG.md; git commit -q -m "Release $V: $NOTE

Built from $REV." -- CHANGELOG.md checks/perf-log.jsonl && git tag "v$V"; echo; echo "RELEASED $V. To undo: ./release.sh back"
