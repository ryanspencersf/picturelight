#!/bin/bash
# Make the public copy again from the last commit of the private working project.   tools/publish.sh [project folder] [--with-logos] [--no-tests]
# It works in a temporary folder and touches this one only when everything has passed. It never pushes, and it never writes in the project.
# While this repository holds one commit and has no remote, it is replaced by a new first commit. After that, changes are only laid ready
# for a person to read and commit. Nothing of the project's own history ever comes along.
set -euo pipefail; cd "$(dirname "$0")/.."; HERE=$PWD; SRC=../tv-home; LOGOS=; TESTS=1
for a in "$@"; do case "$a" in --with-logos) LOGOS=--with-logos;; --no-tests) TESTS=;; --*) echo "Unknown: $a"; exit 1;; *) SRC=$a;; esac; done
SRC=$(cd "$SRC" && pwd); [ "$SRC" != "$HERE" ] || { echo "Give the working project, not this copy."; exit 1; }
no() { echo; echo "NOT MADE: $1. This folder has not changed."; exit 1; }
export REV=$(git -C "$SRC" rev-parse --short HEAD); WHEN=$(git -C "$SRC" log -1 --format=%ct "$REV")
ALLOW=${LOGOS:+--logos-allowed}; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; NEW=$TMP/copy
echo "1. Copy the last commit"; python3 -I tools/publish/make.py "$SRC" "$HERE" "$NEW" $LOGOS || no "the copy could not be made"
echo "2. Look for anything private"
node checks/private.js "$NEW" --owner="$SRC" $ALLOW || no "something private is in it"
# And prove that it would have been noticed: the owner's place, put in on purpose, must be found.
cp "$SRC/design/home-place.js" "$NEW/design/planted.js"; if node checks/private.js "$NEW" --owner="$SRC" $ALLOW > "$TMP/found"; then no "the search does not notice the owner's place"; fi
rm "$NEW/design/planted.js"; for k in place position; do grep -q "planted.js.*the owner's $k" "$TMP/found" || no "the search does not notice the owner's $k"; done; echo "  ok   it notices the owner's place when it is put there"
if [ -n "$TESTS" ]; then echo "3. Build and test the copy, by itself"; (cd "$NEW" && git init -q && checks/all.sh) || no "a check failed"; rm -rf "$NEW/.git"
  node checks/private.js "$NEW/out" --owner="$SRC" --built $ALLOW || no "something private is in the built Home"; else echo "3. Tests left out, as asked"; fi
rm -rf "$NEW/out"
echo "4. Put it here"
# Only files git knows are replaced. Your own packages, keys and photos, which it ignores, stay.
if [ -d .git ]; then git ls-files -z | while IFS= read -r -d '' f; do [ -e "$NEW/$f" ] || rm -f "$f"; done; fi
(cd "$NEW" && tar -cf - .) | tar -xf -
if [ ! -d .git ] || { [ "$(git rev-list --all --count)" -le 1 ] && [ -z "$(git remote)" ]; }; then
  rm -rf .git; git init -q -b main; git add -A
  # No name or address of a person until the owner chooses one: git commit --amend --reset-author
  export GIT_AUTHOR_NAME="${AUTHOR_NAME:-Picturelight}" GIT_AUTHOR_EMAIL="${AUTHOR_EMAIL:-noreply@example.invalid}" GIT_AUTHOR_DATE="$WHEN +0000" GIT_COMMITTER_DATE="$WHEN +0000"
  export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
  git commit -q -m "Picturelight: a Home screen for LG televisions

Co-Authored-By: Claude Code <noreply@anthropic.com>"
  node checks/private.js --owner="$SRC" $ALLOW || { echo "The commit holds something private. Do not publish it."; exit 1; }
  echo; echo "Made from $REV: one commit, $(git ls-files | wc -l | tr -d ' ') files, $(git log -1 --format=%h). Nothing was sent anywhere."
else git add -A; echo; echo "Laid ready from $REV. Read it with: git diff --cached    Then commit it yourself."; fi
