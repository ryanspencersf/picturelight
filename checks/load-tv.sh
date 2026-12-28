#!/bin/bash
# What the TV is busy with, over eight seconds, as percent of one core (it has four).   checks/load-tv.sh
cd "$(dirname "$0")/.." || exit 1
tools/tv 'snap(){ cat /proc/[0-9]*/stat 2>/dev/null | sed "s/^\([0-9]*\) (\(.*\)) /\1|\2|/" | awk -F"|" "{split(\$3,f,\" \"); gsub(\" \",\"_\",\$2); print \$1, \$2, f[12]+f[13]}"; }; snap > /tmp/l1; sleep 8; snap > /tmp/l2; awk "NR==FNR{t[\$1]=\$3;next} (\$1 in t){d=(\$3-t[\$1])/8; s+=d; if(d>=3) printf \"%5.1f%% %s %s\n\", d, \$2, \$1} END{printf \"%5.1f%% everything\n\", s}" /tmp/l1 /tmp/l2 | sort -rn | head -10; rm -f /tmp/l1 /tmp/l2' </dev/null
