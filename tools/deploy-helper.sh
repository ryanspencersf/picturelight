#!/bin/bash
# deploy-helper.sh <helper.ipk> : stop the Home Helper with its own command, install, start it again.
cd "$(dirname "$0")/.." || exit 1; T=tools/tv; D=/media/developer/apps/usr/palm/applications/com.local.nativehome/state
# An idle TV asks for a screensaver every 130 seconds, and while the helper is off nobody answers, so LG's clock would come on.
# So wait for the quiet stretch just after it has asked. A TV that has not asked for five minutes is in use, or off.
$T "n=\$(date +%s); l=\$(grep gallery-saver-answer $D/controller.log | tail -1 | cut -c9-18); a=\$((n-\${l:-0})); if [ \$a -lt 300 ]; then i=0; while [ \$i -lt 140 ]; do n=\$(date +%s); l=\$(grep gallery-saver-answer $D/controller.log | tail -1 | cut -c9-18); a=\$((n-l)); [ \$a -ge 2 ] && [ \$a -lt 70 ] && break; sleep 1; i=\$((i+1)); done; echo \"the TV asked \$a seconds ago\"; fi" </dev/null
$T "echo '{\"cmd\":\"stop\"}' > $D/control.json; i=0; while [ \$i -lt 15 ]; do tail -1 $D/controller.log | grep -q controller-exit && break; sleep 1; i=\$((i+1)); done; echo '{}' > $D/control.json; tail -1 $D/controller.log | grep -q controller-exit" </dev/null || { echo "helper did not stop"; exit 1; }
tools/install.sh "$1" com.local.nativehome || echo "INSTALL FAILED; starting what is there"
$T "luna-send-pub -n 1 luna://com.webos.applicationManager/launch '{\"id\":\"com.local.nativehome\",\"params\":{\"nativeHomeStart\":true,\"nativeHomePanel\":true}}' </dev/null; sleep 14; tail -8 $D/controller.log | cut -c1-170; sha256sum ${D%/state}/native.js" </dev/null
