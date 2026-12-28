#!/bin/bash
# Writes down what happens to the HDMI devices, and changes nothing: signal, picture, app in front and Home, with the time.
#   checks/hdmi-watch.sh [seconds, 600 if left out]      Use it with a real console that is on, before any release that touches inputs.
cd "$(dirname "$0")/.." || exit 1
tools/tv "D=/media/developer/apps/usr/palm/applications/com.local.nativehome/state; e=\$(( \$(date +%s) + ${1:-600} )); was=; echo start; while [ \$(date +%s) -lt \$e ]; do
 i=\$(luna-send-pub -n 1 luna://com.webos.service.eim/getAllInputStatus '{}' </dev/null 2>&1 | tr -d ' \n' | grep -oE '\"activate\":(true|false)[^}]*\"appId\":\"com.webos.app.hdmi[12]\"' | sed -E 's/\"activate\":(true|false).*hdmi([12]).*/\2=\1/' | tr '\n' ' ');
 v=\$(luna-send-pub -n 1 luna://com.webos.media/getForegroundAppInfo '{}' </dev/null 2>&1 | tr -d ' \n' | grep -oE '\"(appId|type|playState)\":\"[^\"]*\"' | cut -d: -f2 | tr -d '\"' | tr '\n' ' ');
 l=\$(grep -vE 'contract|gallery-apps|BACK' \$D/controller.log | tail -1 | cut -c9-130);
 now=\"on: \$i| picture: \$v| last: \$l\"; [ \"\$now\" != \"\$was\" ] && echo \"\$(date +%H:%M:%S) \$now\"; was=\$now; sleep 1; done" </dev/null
