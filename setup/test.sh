#!/bin/bash
# Everything, against the pretend TV: about five minutes. One test: ./test.sh testWrongPassphrase
cd "$(dirname "$0")" || exit 1; [ -d /Applications/Xcode.app ] && export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
[ -e .build/packages/manifest.json ] || python3 packages/build.py .build/packages || exit 1
python3 packages/test_build.py .build/packages || exit 1
swift test ${1:+--filter "$1"} 2>&1 | grep -E "error:|passed \(|failed \(|Executed"; exit "${PIPESTATUS[0]}"
