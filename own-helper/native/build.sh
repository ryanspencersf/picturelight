#!/bin/sh
# build.sh <folder holding upstream's native/> <output folder>
# Builds the credited upstream relay with only its package id changed, plus our start.c.
set -eu
here=$(cd "$(dirname "$0")" && pwd); up=$1; out=$2; work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work/app" "$work/prototype" "$out"
for f in app/lock.h app/stop-generation.h prototype/filter.h prototype/filter.c prototype/startup.h prototype/relay.c; do
  sed 's/com\.local\.nativehome/com.local.galleryhelper/g' "$up/$f" > "$work/$f"
done
cc="${ZIG:-zig} cc -target arm-linux-musleabi -Os -static -s"
$cc "$work/prototype/relay.c" "$work/prototype/filter.c" -o "$out/relay"
$cc "$here/start.c" -o "$out/start"
