#!/bin/bash
# install.sh <package> <app id>
T="$(dirname "$0")/tv"; ST=/media/developer/temp/app-stage; WANT=$(shasum -a 256 "$1"|cut -d' ' -f1)
GOT=$("$T" "mkdir -p $ST; chmod 755 $ST; cat > $ST/a.ipk; chmod 644 $ST/a.ipk; sha256sum $ST/a.ipk" < "$1"|cut -d' ' -f1); [ "$GOT" = "$WANT" ] || { echo "upload did not match"; exit 1; }
"$T" "R=$ST/reply; : > \$R; sleep 170 </dev/null 2>/dev/null | luna-send-pub -i luna://com.webos.appInstallService/dev/install '{\"id\":\"$2\",\"ipkUrl\":\"$ST/a.ipk\",\"subscribe\":true}' > \$R 2>&1 & i=0; r=timeout; while [ \$i -lt 160 ]; do grep -qiE '\"state\" *: *\"(installed|success)\"' \$R && { r=INSTALLED; break; }; grep -qiE '\"returnValue\" *: *false|\"errorCode\"|fail' \$R && { r=FAILED; tail -c 500 \$R; break; }; sleep 1; i=\$((i+1)); done; kill %1 2>/dev/null; rm -rf $ST; echo \$r" </dev/null | tee /dev/stderr | grep -q INSTALLED
